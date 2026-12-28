import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { frontend, launchWithDevTools, realKey, showPanel, targets, SELECTED_PANEL, type Cdp } from '../helpers/devtools-cdp';

// Real DevTools path: Alt+U goes through the panel's own key handling and inspectedWindow.eval, and only the
// real DevTools page holds the lifetime port whose close turns flashing off in the page.

const flashNames = (app: Page): Promise<string[]> =>
  app.evaluate(() => ((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.getUpdateFlashes?.() ?? []).map((f: { name: string }) => f.name));
const clickIncrement = (app: Page) => app.evaluate(() => (document.querySelector('counter button.increment') as HTMLButtonElement).click());
/** Resolves after the page drew its next frame, which is when the hook draws the boxes of the updates before it */
const nextFrame = (app: Page) => app.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
/** Clicks once the earlier boxes have faded, so the names are this click's; a poll retries while one still shows */
const flashesAfterSettledClick = async (app: Page) => {
  if ((await flashNames(app)).length) return ['an earlier box is still fading'];
  await clickIncrement(app);
  await nextFrame(app);
  return flashNames(app);
};

async function pressAltU(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!document.querySelector('[role=tab]')`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.applySetting('updateOutline', true), true)`);
  // The live region is shared, so a Store announcement can replace ours before a poll reads it
  await panel.eval(`(window.__said = [], new MutationObserver(() => window.__said.push(document.querySelector('[role=status]').textContent.trim())).observe(document.querySelector('[role=status]'), { childList: true, characterData: true, subtree: true }), true)`);
  await panel.eval(`(document.querySelector('[role=tab]').focus(), true)`);
  await realKey(panel, 'KeyU', 'u');
  return panel;
}

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const COUNTER_ID = `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === 'counter')?.id.slice(5)`;
const UPDATES = `document.querySelector('${INSPECTOR} .recent-updates')`;

test.describe('Update highlighting in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Alt+U in the panel turns flashing on and closing DevTools turns it off', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();

    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 10000 }).toBe(true);
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('[role=tab]')`)).toBe(true);
    await panel.eval(`(document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.applySetting('updateOutline', true), true)`);
    // The live region is shared, so a Store announcement can replace ours before the poll reads it
    await panel.eval(`(window.__said = [], new MutationObserver(() => window.__said.push(document.querySelector('[role=status]').textContent.trim())).observe(document.querySelector('[role=status]'), { childList: true, characterData: true, subtree: true }), true)`);
    await panel.eval(`(document.querySelector('[role=tab]').focus(), true)`);
    await realKey(panel, 'KeyU', 'u');
    await expect.poll(() => panel.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).toBe('true');
    await expect.poll(() => panel.eval<string[]>(`window.__said`)).toContain('Track updates on');

    await expect.poll(async () => {
      await clickIncrement(app);
      return flashNames(app);
    }, { timeout: 10000 }).toContain('counter');
    panel.close();

    const devtools = (await targets(port)).find((t) => t.url.startsWith('devtools://')) as unknown as { id: string };
    await fetch(`http://127.0.0.1:${port}/json/close/${devtools.id}`);
    await expect.poll(() => flashesAfterSettledClick(app), { timeout: 10000 }).toEqual([]);
  });

  test('Updates says tracking is off, turns it on in place, names the binding that wrote, and the count badge names the last update', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');

    await expect.poll(() => panel.eval<string>(COUNTER_ID), { timeout: 10000 }).toBeTruthy();
    const id = await panel.eval<string>(COUNTER_ID);
    await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
    const header = `document.querySelector('${INSPECTOR} [data-section="updates"]')`;
    await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR} .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('counter');
    await expect.poll(() => panel.eval<string>(`${header}?.getAttribute('aria-expanded')`), { timeout: 10000 }).toBe('false');
    expect(await panel.eval<string>(`${header}.textContent.replace(/\\s+/g, ' ').trim()`)).toBe('Updates off');
    await panel.eval(`(${header}.click(), true)`);
    await expect.poll(() => panel.eval<string>(`${UPDATES}?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`)).toBe('Track updates is off. Turn it on, then repeat the action. Turn on');
    await panel.eval(`(document.querySelector('${INSPECTOR} .recent-updates button[aria-label="Turn on Track updates"]').click(), true)`);
    await expect.poll(() => panel.eval<string>(`${UPDATES}?.textContent ?? ''`)).toContain('Repeat the action to see its updates.');

    await expect.poll(async () => {
      await clickIncrement(app);
      return panel.eval<string[]>(`[...document.querySelectorAll('${INSPECTOR} .recent-update')].map((row) => row.textContent.replace(/\\s+/g, ' ').trim().replace(/(\\d+ → )?\\d+$/, ''))`);
    }, { timeout: 10000 }).toContain('value in text: ');
    expect(await panel.eval<string>(`${UPDATES}.textContent`)).toContain('click → increment()');
    expect(await panel.eval<string>(`${UPDATES}.textContent`)).not.toContain('Record the Timeline');
    const time = await panel.eval<string>(`document.querySelector('${INSPECTOR} .recent-update-head time').textContent`);
    expect(time).toMatch(/^\d\d:\d\d:\d\d\.\d{3}$/);
    await expect.poll(() => panel.eval<string>(`document.querySelector(${js(`#tree-${id} .node-kind.count`)})?.getAttribute('title') ?? ''`)).toMatch(/^Updated \d+ times?\. Last: (value in \S+: (\d+ → )?\d+|doubled in span\.title: ("Doubled: \d+" → )?"Doubled: \d+") after click button\.increment/);
    panel.close();
  });

  test('showing the panel again with Components selected keeps the Alt+U announcement over the Store tab load', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();

    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    const vm = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(${vm}.activeTab = 'store', true)`);
    await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-store .store-label').length`)).toBeGreaterThan(0);
    await panel.eval(`(${vm}.activeTab = 'components', true)`);
    panel.close();

    const said = await pressAltU(port);
    await expect.poll(() => said.eval<string[]>(`window.__said`)).toContain('Track updates on');
    (await showPanel(port, 'console', '/panel.html')).close();
    (await showPanel(port, 'Aurelia', '/panel.html')).close();
    // the Store tab re-reads its snapshot on show; give it time to (not) announce
    await said.eval(`new Promise((r) => setTimeout(() => r(true), 1500))`);
    expect(await said.eval<string[]>(`window.__said.filter((text) => / actions$/.test(text))`)).toEqual([]);
    expect(await said.eval<string>(`document.querySelector('[role=status]').textContent.trim()`)).toBe('Track updates on');
    said.close();
  });

  test('flashing continues with the Console panel shown and after a reload, and Alt+U turns it off', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/');
    await expect(app.locator('counter').first()).toBeVisible();

    const panel = await pressAltU(port);
    await expect.poll(() => panel.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).toBe('true');
    panel.close();

    const devtools = await frontend(port);
    await devtools.eval(`(async () => {
      const UI = await import('./ui/legacy/legacy.js');
      await UI.InspectorView.InspectorView.instance().showPanel('console');
      return true;
    })()`);
    await expect.poll(() => devtools.eval<string>(SELECTED_PANEL)).toBe('console');
    devtools.close();
    await expect.poll(() => flashesAfterSettledClick(app).then((names) => names.sort()), { timeout: 10000 }).toEqual(['app', 'counter']);

    await app.reload();
    await expect(app.locator('counter').first()).toBeVisible();
    await expect.poll(() => flashesAfterSettledClick(app).then((names) => names.sort()), { timeout: 10000 }).toEqual(['app', 'counter']);

    const again = await pressAltU(port);
    await expect.poll(() => again.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).toBe('false');
    await expect.poll(() => again.eval<string[]>(`window.__said`)).toContain('Track updates off');
    again.close();
    await expect.poll(() => flashesAfterSettledClick(app), { timeout: 10000 }).toEqual([]);
  });

  for (const [name, url] of [['Aurelia 1', 'http://localhost:4175/'], ['Aurelia 2', 'http://localhost:4192/']]) {
    test(`${name}: Option+U and Option+P typed in Find component reach the field and toggle nothing`, async () => {
      const app: Page = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const FIND = `document.querySelector('#panel-components input[placeholder="Find component"]')`;
      await expect.poll(() => panel.eval<boolean>(`!!${FIND}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${FIND}.focus(), true)`);
      for (const [code, text] of [['KeyU', '¨'], ['KeyP', 'π']]) {
        const keyCode = code.charCodeAt(3);
        await panel.send('Input.dispatchKeyEvent', { type: 'keyDown', modifiers: 1, code, key: text, text, windowsVirtualKeyCode: keyCode });
        await panel.send('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 1, code, key: text, windowsVirtualKeyCode: keyCode });
      }
      await expect.poll(() => panel.eval<string>(`${FIND}.value`)).toBe('¨π');
      expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).toBeNull();
      expect(await panel.eval<boolean>(`!!document.querySelector('.picker-strip')`)).toBe(false);
      panel.close();
    });
  }
});
