import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, openPanelReady, PANEL_VM, type Cdp } from '../helpers/devtools-cdp';

// Every list and value works with the same keys: arrows, Home, End and PgDn select, Enter goes to the details and Esc back,
// → and ← open and close values, ↓ opens a menu, and no key changes the page

const KEYS: Record<string, number> = { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35, PageDown: 34, PageUp: 33, Enter: 13, Escape: 27 };

async function press(cdp: Cdp, key: string) {
  const base = { key, code: key, windowsVirtualKeyCode: KEYS[key] };
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', ...base });
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base });
}

const FOCUSED_OPTION = `(() => { const el = document.activeElement; const list = el?.closest('[role="listbox"]'); return list && el.getAttribute('aria-selected') === 'true' ? [...list.querySelectorAll('[role="option"]')].indexOf(el) : -1; })()`;
const LOG_ROWS = `document.querySelectorAll('#panel-store [role="option"]')`;
const STATE = `document.querySelector('#panel-store .store-pane[tabindex="-1"]')`;
const OPEN_VALUE = `document.activeElement?.querySelector('.disclosure')?.getAttribute('aria-expanded') ?? ''`;

test.describe('List and value keys in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const v of [
    { version: 2, url: 'http://localhost:4192/', button: '.store-add-btn', shown: '.store-items' },
    { version: 1, url: 'http://localhost:4175/', button: '.add-todo-btn', shown: 'span.store-state' },
  ]) {
    test(`the Store log, its state and the values work by keyboard only on Aurelia ${v.version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(v.url);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${PANEL_VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<number>(`${LOG_ROWS}.length`)).toBe(1);
      await app.locator(v.button).click();
      await app.locator(v.button).click();
      await expect.poll(() => panel.eval<number>(`${LOG_ROWS}.length`)).toBe(3);
      const shown = await app.locator(v.shown).textContent();

      await panel.eval(`(${LOG_ROWS}[0].focus(), true)`);
      for (const [key, row] of [['ArrowDown', 1], ['End', 2], ['Home', 0], ['PageDown', 2], ['PageUp', 0]] as const) {
        await press(panel, key);
        await expect.poll(() => panel.eval<number>(FOCUSED_OPTION), { message: key }).toBe(row);
      }
      await press(panel, 'Enter');
      await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${STATE}`)).toBe(true);

      await panel.eval(`(${STATE}.querySelector('.property-row:has(.disclosure)').focus(), true)`);
      await expect.poll(() => panel.eval<string>(OPEN_VALUE)).toBe('false');
      const name = await panel.eval<string>(`document.activeElement.querySelector('.property-name').textContent`);
      await press(panel, 'ArrowRight');
      await expect.poll(() => panel.eval<string>(OPEN_VALUE)).toBe('true');
      await press(panel, 'ArrowRight');
      await expect.poll(() => panel.eval<string>(`document.activeElement.querySelector('.property-name').textContent`)).not.toBe(name);
      await press(panel, 'ArrowLeft');
      await expect.poll(() => panel.eval<string>(`document.activeElement.querySelector('.property-name').textContent`)).toBe(name);
      await press(panel, 'ArrowLeft');
      await expect.poll(() => panel.eval<string>(OPEN_VALUE)).toBe('false');

      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<number>(FOCUSED_OPTION)).toBe(0);
      expect(await app.locator(v.shown).textContent()).toBe(shown);
      panel.close();
    });

    test(`the arrow key opens More actions, and Clear search gives the cursor back on Aurelia ${v.version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(v.url);
      const panel = await openPanelReady(port, app);
      await panel.eval(`(${PANEL_VM}.activeTab = 'components', true)`);
      const counter = `[...document.querySelectorAll('#component-tree [role="treeitem"]')].find((el) => el.getAttribute('aria-label').startsWith('counter'))`;
      await expect.poll(() => panel.eval<boolean>(`!!${counter}`), { timeout: 10000 }).toBe(true);
      await panel.eval(`(${counter}.click(), true)`);
      const more = `document.querySelector('#panel-components inspector-view .more-actions > button')`;
      await expect.poll(() => panel.eval<boolean>(`!!${more}`)).toBe(true);
      await panel.eval(`(${more}.focus(), true)`);
      await press(panel, 'ArrowDown');
      await expect.poll(() => panel.eval<string>(`document.activeElement?.getAttribute('role') ?? ''`)).toBe('menuitem');
      await press(panel, 'Escape');
      await expect.poll(() => panel.eval<boolean>(`document.activeElement === ${more}`)).toBe(true);

      const field = `document.querySelector('#panel-components input[type="search"], #panel-components search-row input')`;
      await panel.eval(`(${field}.value = 'zzz', ${field}.dispatchEvent(new Event('input', { bubbles: true })), true)`);
      const clear = `[...document.querySelectorAll('#panel-components .empty button')].find((b) => b.textContent.trim() === 'Clear search' && b.offsetParent)`;
      await expect.poll(() => panel.eval<boolean>(`!!${clear}`)).toBe(true);
      await panel.eval(`(${clear}.click(), true)`);
      await expect.poll(() => panel.eval<unknown[]>(`[${field}.value, document.activeElement === ${field}]`)).toEqual(['', true]);
      panel.close();
    });
  }
});
