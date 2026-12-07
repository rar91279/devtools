import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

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
      panel.close();
    });
  });
}
