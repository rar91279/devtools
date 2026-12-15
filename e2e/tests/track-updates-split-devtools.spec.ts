import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { countTreeChanges, waitForRow } from '../helpers/row-wait';
import { connect, connectSidebar, frontend, inspectInElements, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Round 51 items 2 and 3 in real DevTools: the Updates notice's Turn on works and shows its result on all three surfaces,
// its button sits on the text line, and Outline updates off keeps the counts without drawing on the page.

const js = JSON.stringify;
const ROW = (name: string) => `[...document.querySelectorAll('#panel-components [role=treeitem]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})`;
const PANEL_VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

const INCREMENT = `(() => {
  for (const el of document.querySelectorAll('*')) {
    const vm = el.$au?.['au:resource:custom-element']?.viewModel ?? el.au?.controller?.viewModel ?? el.aurelia?.root?.viewModel;
    if (vm && typeof vm.increment === 'function' && 'counter' in vm) return vm.increment;
  }
  return null;
})()`;

const updatesText = (scope: string) => `document.querySelector('${scope} .recent-updates')?.textContent.replace(/\\s+/g, ' ').trim() ?? ''`;
const expandUpdates = (scope: string) => `(() => {
  const header = document.querySelector('${scope} [data-section="updates"]');
  if (!header) return false;
  if (header.getAttribute('aria-expanded') !== 'true') header.click();
  return true;
})()`;
// Distance between the centre of the Turn on button and the centre of the notice's text line
const misalignment = (scope: string) => `(() => {
  const p = document.querySelector('${scope} .recent-updates .updates-off');
  const box = p.querySelector('button').getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(p.firstChild);
  const text = range.getBoundingClientRect();
  return Math.abs((box.top + box.bottom) / 2 - (text.top + text.bottom) / 2);
})()`;
const turnOn = (scope: string) => `(document.querySelector('${scope} .recent-updates button[aria-label="Turn on Track updates"]').click(), true)`;
const RESULT = /^(No updates yet\. They appear here when a binding of this component writes to the page\.|\d\d:\d\d:\d\d\.\d{3} .+)/;

async function openPanel(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 10000 }).toBe(true);
  await countTreeChanges(panel);
  return panel;
}

async function selectInPanel(panel: Cdp, name: string) {
  await waitForRow(panel, name);
  await panel.eval(`(${ROW(name)}.querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-components inspector-view .component-name')?.textContent.trim()`)).toBe(name);
}

async function showSourcesPane(port: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const UI = await import('./ui/legacy/legacy.js');
    await UI.InspectorView.InspectorView.instance().showPanel('sources');
    const Sources = await import('./panels/sources/sources.js');
    const tabs = Sources.SourcesPanel.SourcesPanel.instance().extensionSidebarPanesContainer?.tabbedPane?.();
    if (!tabs?.tabIds().includes('aurelia')) return false;
    tabs.selectTab('aurelia');
    return true;
  })()`), { timeout: 10000 }).toBe(true);
  devtools.close();
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sources.html')))).toBeTruthy();
  const pane = await connect(target!.webSocketDebuggerUrl);
  await expect.poll(() => pane.eval<boolean>(`!!document.querySelector('sources-app')?.$au`), { timeout: 10000 }).toBe(true);
  return pane;
}

async function pageConnection(port: string, url: string): Promise<Cdp> {
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url === url))).toBeTruthy();
  const page = await connect(target!.webSocketDebuggerUrl);
  await page.send('Debugger.enable');
  return page;
}

async function expectTurnOn(surface: Cdp, scope: string) {
  await expect.poll(() => surface.eval<boolean>(expandUpdates(scope)), { timeout: 10000 }).toBe(true);
  await expect.poll(() => surface.eval<string>(updatesText(scope)), { timeout: 10000 }).toBe('Track updates is off. Turn on');
  expect(await surface.eval<number>(misalignment(scope))).toBeLessThanOrEqual(2);
  await surface.eval(turnOn(scope));
  await expect.poll(() => surface.eval<string>(updatesText(scope)), { timeout: 10000 }).toMatch(RESULT);
  expect(await surface.eval<string | null>(`localStorage.getItem('au-devtools.updateHighlight')`)).toBe('true');
}

test.describe('Track updates split in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  async function open(url: string): Promise<Page> {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto(url);
    await expect(app.locator('counter').first()).toBeVisible();
    return app;
  }

  for (const [name, url] of [['Aurelia 2', 'http://localhost:4192/'], ['Aurelia 1', 'http://localhost:4175/']]) {
    test(`Turn on shows its result in the panel, the Elements pane and the Sources pane at a pause, on one line, on ${name}`, async () => {
      await open(url);
      const panel = await openPanel(port);
      await selectInPanel(panel, 'user-card');
      await expectTurnOn(panel, '#panel-components inspector-view');
      await panel.eval(`(${PANEL_VM}.applySetting('updateHighlight', false), true)`);
      panel.close();

      const devtools = await inspectInElements(port, 'user-card');
      devtools.close();
      const sidebar = await connectSidebar(port);
      await expect.poll(() => sidebar.eval<string>(`document.querySelector('sidebar-app inspector-view .component-name')?.textContent.trim()`), { timeout: 10000 }).toBe('user-card');
      await expect.poll(() => sidebar.eval<boolean>(`!document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel.updateHighlight`)).toBe(true);
      await expectTurnOn(sidebar, 'sidebar-app inspector-view');
      await sidebar.eval(`(document.querySelector('sidebar-app').$au['au:resource:custom-element'].viewModel.applySetting('updateHighlight', false), true)`);
      sidebar.close();

      const page = await pageConnection(port, url);
      const { result } = await page.send('Runtime.evaluate', { expression: INCREMENT });
      expect(result.result.objectId).toBeTruthy();
      await page.send('Debugger.setBreakpointOnFunctionCall', { objectId: result.result.objectId });
      const paused = new Promise<void>((resolve) => page.on('Debugger.paused', () => resolve()));
      void page.send('Runtime.evaluate', { expression: `document.querySelector('.increment-btn').click()`, userGesture: true });
      await paused;
      const pane = await showSourcesPane(port);
      await expect.poll(() => pane.eval<string>(`document.querySelector('sources-app inspector-view .component-name')?.textContent.trim() ?? ''`), { timeout: 10000 }).toBe('user-card');
      await expect.poll(() => pane.eval<boolean>(`!document.querySelector('sources-app').$au['au:resource:custom-element'].viewModel.updateHighlight`)).toBe(true);
      await expectTurnOn(pane, 'sources-app inspector-view');
      await page.send('Debugger.resume');
      page.close();
      pane.close();
    });

    test(`Outline updates off keeps counting without drawing on the page on ${name}`, async () => {
      const app = await open(url);
      const panel = await openPanel(port);
      await panel.eval(`(${PANEL_VM}.applySetting('updateOutline', false), ${PANEL_VM}.applySetting('updateHighlight', true), true)`);
      await waitForRow(panel, 'counter');
      const id = await panel.eval<string>(`${ROW('counter')}.id`);
      const count = () => panel.eval<number>(`Number(document.getElementById(${js(id)})?.querySelector('.node-kind.count')?.getAttribute('title')?.match(/^Updated (\\d+)/)?.[1] ?? 0)`);
      await expect.poll(async () => {
        await app.locator('counter button.increment').first().click();
        return count();
      }, { timeout: 10000 }).toBeGreaterThan(0);
      const before = await count();
      await app.locator('counter button.increment').first().click();
      await expect.poll(count).toBeGreaterThan(before);
      expect(await app.evaluate(() => document.querySelectorAll('au-devtools-updates').length)).toBe(0);
      expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getUpdateFlashes())).toEqual([]);
      expect(await panel.eval<string | null>(`localStorage.getItem('au-devtools.updateOutline')`)).toBe('false');
      panel.close();
    });
  }
});
