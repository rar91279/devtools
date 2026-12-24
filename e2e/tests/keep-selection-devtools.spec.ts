import { test, expect, type BrowserContext } from '@playwright/test';
import { inspectInElements, launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// After F5 the Components tab selects the same component again, found by its path of names in the new tree; ids may repeat, so the announcement proves the restore ran

const CARDS = `[...document.querySelectorAll('#panel-components [role=treeitem]')].filter((r) => r.querySelector('.node-name').textContent.trim() === 'user-card')`;
const SELECTED = `${CARDS}.findIndex((r) => r.getAttribute('aria-selected') === 'true')`;
// Records every inspector notice shown while the page reloads, since the finding note lasts only until the new tree arrives
const WATCH_NOTICES = `(() => {
  window.__notices = [];
  const pane = document.querySelector('#panel-components .inspector-pane');
  new MutationObserver(() => {
    for (const el of pane.querySelectorAll('.inspector-note, .stale-header .notice-title')) {
      const text = el.textContent.trim();
      if (!window.__notices.includes(text)) window.__notices.push(text);
    }
  }).observe(pane, { childList: true, subtree: true, characterData: true });
  return true;
})()`;
const ANNOUNCED = `document.querySelector('[role=status][aria-live]').textContent.trim()`;

for (const [version, url] of [['Aurelia 2', ''], ['Aurelia 1', 'http://localhost:4175/']] as const) {
  test.describe(`Selection after a reload in real DevTools (${version})`, () => {
    let context: BrowserContext;
    let port: string;

    test.beforeEach(async () => {
      ({ context, port } = await launchWithDevTools());
    });

    test.afterEach(async () => {
      await context.close();
    });

    test('an Elements pick after a tree choice moves the tree selection and is kept by a reload', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || `${baseURL}/`);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      let panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(`${CARDS}.length`), { timeout: 15000 }).toBeGreaterThan(1);
      await panel.eval(`(${CARDS}[0].querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<number>(SELECTED)).toBe(0);
      panel.close();

      const elements = await inspectInElements(port, 'user-card ~ user-card');
      panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(SELECTED), { timeout: 10000 }).toBe(1);

      await app.reload();
      await expect.poll(() => panel.eval<string>(ANNOUNCED), { timeout: 10000 }).toBe('Selected user-card again after the page reloaded.');
      expect(await panel.eval<number>(SELECTED)).toBe(1);
      panel.close();
      elements.close();
    });

    test('an Elements pick of the earlier card after a tree choice moves the tree back to it', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || `${baseURL}/`);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      const pick = async (selector: string) => (await inspectInElements(port, selector)).close();
      await pick('user-card');
      let panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(SELECTED), { timeout: 15000 }).toBe(0);
      await panel.eval(`(${CARDS}[1].querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<number>(SELECTED)).toBe(1);
      panel.close();

      // Elements still selects the first card, and Chrome reports no change for a node it already selects
      await pick('body');
      await pick('user-card');
      panel = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(SELECTED), { timeout: 10000 }).toBe(0);
      panel.close();
    });

    test('a reload keeps the second user-card selected', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || `${baseURL}/`);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      const panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(`${CARDS}.length`), { timeout: 15000 }).toBeGreaterThan(1);
      await panel.eval(`(${CARDS}[1].querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<number>(SELECTED)).toBe(1);

      await panel.eval(WATCH_NOTICES);
      await app.reload();
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      await expect.poll(() => panel.eval<string>(ANNOUNCED), { timeout: 5000 }).toBe('Selected user-card again after the page reloaded.');
      expect(await panel.eval<number>(SELECTED)).toBe(1);
      expect(await panel.eval<string | null>(`document.querySelector('#panel-components .inspector-note')?.textContent ?? null`)).toBeNull();
      expect(await panel.eval<string[]>('window.__notices')).toEqual(['Finding user-card on the reloaded page…']);
      // DevTools selects an element of the new document itself, on a slow page (SLOW=4) after the restore
      await new Promise((resolve) => setTimeout(resolve, 3000));
      expect(await panel.eval<number>(SELECTED)).toBe(1);
      panel.close();
    });

    test('a reload without the added third user-card selects its parent and says so', async ({ baseURL }) => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url || `${baseURL}/`);
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      await app.click('.add-user-btn');
      await expect(app.locator('user-card').nth(2)).toBeVisible();
      const panel: Cdp = await showPanel(port, 'Aurelia', '/panel.html');
      await expect.poll(() => panel.eval<number>(`${CARDS}.length`), { timeout: 15000 }).toBe(3);
      const parent = await panel.eval<string>(`(() => {
        const rows = [...document.querySelectorAll('#panel-components [role=treeitem]')];
        const card = ${CARDS}[2];
        const level = Number(card.getAttribute('aria-level'));
        return rows.slice(0, rows.indexOf(card)).reverse().find((r) => Number(r.getAttribute('aria-level')) === level - 1).querySelector('.node-name').textContent.trim();
      })()`);
      await panel.eval(`(${CARDS}[2].querySelector('.node-name').click(), true)`);
      await expect.poll(() => panel.eval<number>(SELECTED)).toBe(2);

      await panel.eval(WATCH_NOTICES);
      await app.reload();
      await expect(app.locator('user-card').nth(1)).toBeVisible();
      const note = `user-card is not on the reloaded page. Selected its parent ${parent}.`;
      await expect.poll(() => panel.eval<string | null>(`document.querySelector('#panel-components .inspector-note')?.textContent.trim() ?? null`), { timeout: 10000 }).toBe(note);
      expect(await panel.eval<string>(ANNOUNCED)).toBe(note);
      expect(await panel.eval<string>(`document.querySelector('#panel-components [role=treeitem][aria-selected=true] .node-name').textContent.trim()`)).toBe(parent);
      expect(await panel.eval<string[]>('window.__notices')).toEqual(['Finding user-card on the reloaded page…', note]);
      panel.close();
    });
  });
}
