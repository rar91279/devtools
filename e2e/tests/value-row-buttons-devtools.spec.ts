import { test, expect, type BrowserContext, type ConsoleMessage } from '@playwright/test';
import { chooseRowAction, launchWithDevTools, openInternals, openPanelReady, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Every value row has Copy and then More actions at its right end, and a right-click opens that menu.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const ROW = (scope: string, name: string) => `[...document.querySelectorAll(${js(`${scope} .property-row`)})].find((r) => r.querySelector('.property-name').textContent.trim() === ${js(name)})`;
const LABELS = (row: string) => `[...${row}.querySelectorAll('button:not(.disclosure):not(.property-name)')].map((b) => b.getAttribute('aria-label'))`;
const MENU = `[...document.querySelectorAll('.row-menu [role^=menuitem]')].map((item) => item.textContent.trim())`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function rightClick(panel: Cdp, element: string) {
  await panel.eval(`(window.__prevented = null, window.addEventListener('contextmenu', (e) => { window.__prevented = e.defaultPrevented; e.preventDefault(); }, { once: true }), true)`);
  const { x, y } = await panel.eval<{ x: number; y: number }>(`(() => { const e = ${element}; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return { x: r.left + Math.min(8, r.width / 2), y: r.top + r.height / 2 }; })()`);
  for (const type of ['mousePressed', 'mouseReleased']) await panel.send('Input.dispatchMouseEvent', { type, x, y, button: 'right', clickCount: 1 });
  await expect.poll(() => panel.eval<boolean | null>('window.__prevented')).not.toBeNull();
  return panel.eval<boolean>('window.__prevented');
}

test.describe('Buttons on value rows in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const { version, url } of [
    { version: 2, url: 'http://localhost:4174/' },
    { version: 1, url: 'http://localhost:4175/' },
  ]) {
    test(`Computed rows have Sources, Editor, Copy and the menu in this order on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('user-card').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'user-card');
      await panel.eval(openInternals(INSPECTOR));
      const initials = ROW(`${INSPECTOR} .computed-row`, 'initials');
      await expect.poll(() => panel.eval<boolean>(`!!${initials}`)).toBe(true);
      await panel.eval(`(${initials}.querySelector('.computed-read')?.click(), true)`);
      const pair = ['Open initials in Sources', 'Open initials in editor'];
      await expect.poll(() => panel.eval<string[]>(LABELS(initials))).toEqual([...pair, 'Copy initials', 'More actions for initials']);
      expect(await panel.eval<boolean>(`!!${initials}.querySelector('.property-value.editable')`)).toBe(false);
      const unread = `[...document.querySelectorAll(${js(`${INSPECTOR} .computed-row .property-row`)})].find((r) => r.querySelector('.computed-read'))`;
      expect((await panel.eval<string[]>(LABELS(unread))).filter((label) => label.startsWith('Copy'))).toEqual([]);
      expect(await panel.eval<string>(`getComputedStyle(${unread}.querySelector('.nav-sources')).opacity`)).toBe('0');
      await panel.eval(`(${unread}.focus(), true)`);
      expect(await panel.eval<string>(`getComputedStyle(${unread}.querySelector('.nav-sources')).opacity`)).toBe('1');
      panel.close();
    });

    test(`a right-click opens the menu of a value row, not in a field or on selected text, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'counter');
      const value = ROW(INSPECTOR, 'value');
      await expect.poll(() => panel.eval<boolean>(`!!${value}`)).toBe(true);
      const text = `${value}.querySelector('.property-value')`;

      expect(await rightClick(panel, text)).toBe(true);
      await expect.poll(() => panel.eval<string[]>(MENU)).toEqual(['Log to console', 'Edit value', 'Log changes to console', 'Pause when it changes']);
      await expect.poll(() => panel.eval<string>(`document.activeElement.textContent.trim()`)).toBe('Log to console');
      await panel.eval(`([...${value}.querySelectorAll('[role=menuitem]')].find((item) => item.textContent.trim() === 'Edit value').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${value}.querySelector('.property-editor')`)).toBe(true);
      expect(await rightClick(panel, `${value}.querySelector('.property-editor')`)).toBe(false);
      expect(await panel.eval<string[]>(MENU)).toEqual([]);
      await panel.eval(`(document.querySelector('.property-editor').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${text}`)).toBe(true);

      await panel.eval(`(getSelection().selectAllChildren(${text}), true)`);
      expect(await rightClick(panel, text)).toBe(false);
      expect(await panel.eval<string[]>(MENU)).toEqual([]);
      panel.close();
    });

    test(`the rows of a message payload are logged from their menu on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      const logs: ConsoleMessage[] = [];
      app.on('console', (message) => message.text().includes('[Aurelia DevTools]') && logs.push(message));
      await app.goto(url);
      await expect(app.locator('counter .increment').first()).toBeVisible();
      const panel = await openPanelReady(port, app, ['getMessageLog']);
      await panel.eval(`(${VM}.activeTab = 'messaging', true)`);
      await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessageLog().recording as boolean), { timeout: 10000 }).toBe(true);
      await app.locator('counter .increment').first().click();
      const message = `[...document.querySelectorAll('#panel-messaging .messaging-log [role="option"]')].find((el) => el.querySelector('.messaging-message-name').textContent === 'counter:changed')`;
      await expect.poll(() => panel.eval<boolean>(`!!${message}`)).toBe(true);
      await panel.eval(`(${message}.click(), true)`);
      const value = ROW('#panel-messaging', 'value');
      await expect.poll(() => panel.eval<string[]>(`${value} ? ${LABELS(value)} : []`)).toEqual(['Copy value', 'More actions for value']);
      await panel.eval(chooseRowAction(value, 'Log to console'));
      await expect.poll(() => logs.length).toBe(1);
      expect(logs[0].text()).toContain('counter:changed payload.value');
      panel.close();
    });
  }
});
