import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, realKey, PANEL_VM } from '../helpers/devtools-cdp';

// A key presses the button that is shown: Ctrl+E records, Ctrl+L clears, Alt+C selects in Components, in every tab and with the focus anywhere but in a text field

const TIMELINE_ROWS = `[...document.querySelectorAll('#panel-timeline [role="option"]')]`;
const CLICK_ROW = `${TIMELINE_ROWS}.find((row) => row.querySelector('.timeline-component')?.textContent.trim() === 'counter' && row.querySelector('.timeline-title').textContent.includes('increment'))`;
const RECORD = (tab: string) => `document.querySelector('#panel-${tab} button[aria-keyshortcuts="Control+E"]')`;
const PRESSED = (tab: string) => `${RECORD(tab)}?.getAttribute('aria-pressed') ?? ''`;

test.describe('Keys that press a button in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const v of [
    { version: 2, url: 'http://localhost:4192/', add: '.store-add-btn', i18n: 'http://localhost:4192/?plugins' },
    { version: 1, url: 'http://localhost:4175/', add: '.add-todo-btn', i18n: 'http://localhost:4175/plugin-demo?plugin' },
  ]) {
    test(`Ctrl+E, Alt+C and Ctrl+L work from the tab bar on Aurelia ${v.version}, Alt+C not while typing`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(v.url);
      const panel = await openPanelReady(port, app);
      const show = async (tab: string) => {
        await panel.eval(`(${PANEL_VM}.activeTab = '${tab}', true)`);
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-${tab}:not([hidden])')`)).toBe(true);
      };
      const activeTab = () => panel.eval<string>(`${PANEL_VM}.activeTab`);

      await show('timeline');
      const timelineTab = `document.querySelector('#tab-timeline')`;
      await realKey(panel, 'KeyE', 'e', 2, { target: timelineTab });
      await expect.poll(() => panel.eval<string>(PRESSED('timeline'))).toBe('true');
      // dispatched: on Linux a real click gives the window focus to the page, and the panel cannot take it back for the next key
      await app.locator('counter button.increment').first().dispatchEvent('click');
      await expect.poll(() => panel.eval<boolean>(`!!${CLICK_ROW}`)).toBe(true);
      await panel.eval(`(${CLICK_ROW}.click(), true)`);
      const select = `document.querySelector('#panel-timeline .detail-actions button[aria-keyshortcuts="Alt+C"]')`;
      await expect.poll(() => panel.eval<string>(`${select}?.title ?? ''`)).toBe('Select counter in Components (Alt+C)');

      await realKey(panel, 'KeyC', 'c', 1, { target: `document.querySelector('#panel-timeline input[aria-label="Filter events"]')` });
      expect(await activeTab()).toBe('timeline');
      await realKey(panel, 'KeyC', 'c', 1, { target: timelineTab });
      await expect.poll(activeTab).toBe('components');
      await expect.poll(() => panel.eval<string>(`document.querySelector('#component-tree [role="treeitem"][aria-selected="true"]')?.getAttribute('aria-label') ?? ''`)).toMatch(/^counter/);

      await show('timeline');
      await realKey(panel, 'KeyE', 'e', 2, { target: timelineTab });
      await expect.poll(() => panel.eval<string>(PRESSED('timeline'))).toBe('false');
      await realKey(panel, 'KeyL', 'l', 2, { target: timelineTab });
      await expect.poll(() => panel.eval<number>(`${TIMELINE_ROWS}.length`)).toBe(0);

      await show('store');
      const actions = `[...document.querySelectorAll('#panel-store [role="option"] .store-label')].map((label) => label.textContent.trim())`;
      await expect.poll(() => panel.eval<number>(`${actions}.length`)).toBe(1);
      await app.locator(v.add).dispatchEvent('click');
      await expect.poll(() => panel.eval<number>(`${actions}.length`)).toBe(2);
      await realKey(panel, 'KeyL', 'l', 2, { target: `document.querySelector('#tab-store')` });
      await expect.poll(() => panel.eval<string[]>(actions)).toEqual(['@cleared']);
      panel.close();
    });

    test(`Ctrl+E records and stops in the Missing view of i18n on Aurelia ${v.version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(v.i18n);
      const panel = await openPanelReady(port, app);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#tab-i18n')`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${PANEL_VM}.activeTab = 'i18n', true)`);
      const missing = `document.querySelector('#panel-i18n #tab-missing')`;
      await expect.poll(() => panel.eval<boolean>(`!!${missing}`)).toBe(true);
      await panel.eval(`(${missing}.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`${RECORD('i18n')}?.disabled ?? true`)).toBe(false);
      await realKey(panel, 'KeyE', 'e', 2, { target: missing });
      await expect.poll(() => panel.eval<string>(PRESSED('i18n'))).toBe('true');
      await realKey(panel, 'KeyE', 'e', 2, { target: missing });
      await expect.poll(() => panel.eval<string>(PRESSED('i18n'))).toBe('false');
      panel.close();
    });
  }
});
