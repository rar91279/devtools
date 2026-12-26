import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// An expanded Map or Set row follows the page: the panel compares it once a second, with no observer in the page.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const TOGGLE = (name: string) => `(document.querySelector(${js(`${INSPECTOR} button[aria-label="Toggle ${name}"]`)}).click(), true)`;
const ROW_TEXTS = `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`;
// Records every ask and every row that showed the changed mark
const SPY = `(() => {
  const host = ${VM}.debugHost;
  window.__asks = [];
  window.__marked = new Set();
  const ask = host.collectionStamps.bind(host);
  host.collectionStamps = (ids) => (window.__asks.push(ids), ask(ids));
  new MutationObserver(() => document.querySelectorAll(${js(`${INSPECTOR} .property-row.changed`)}).forEach((r) => window.__marked.add(r.textContent.replace(/\\s+/g, ' ').trim()))).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
  return true;
})()`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

async function expectRow(panel: Cdp, text: string) {
  await expect.poll(() => panel.eval<string[]>(ROW_TEXTS), { timeout: 2000, intervals: [100] }).toEqual(expect.arrayContaining([expect.stringContaining(text)]));
  await expect.poll(() => panel.eval<string[]>('[...window.__marked]'), { timeout: 2000, intervals: [100] }).toEqual(expect.arrayContaining([expect.stringContaining(text)]));
}

/** Page time of one compare of the asked ids: median of 7 batches of 100, since the page clock is coarse */
async function askCost(app: Page, ids: number[]) {
  return app.evaluate((asked) => {
    const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    const times: number[] = [];
    for (let run = 0; run < 7; run++) {
      const start = performance.now();
      for (let i = 0; i < 100; i++) hook.collectionStamps(asked);
      times.push((performance.now() - start) / 100);
    }
    return times.sort((a, b) => a - b)[3];
  }, ids);
}

test.describe('Live Map and Set rows in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('teams[0].roleCounts shows an added role within 2 s on Aurelia 2, and no ask runs once it is closed', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4192/?scopes');
    await expect(app.locator('.add-role')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'app');
    await panel.eval(SPY);
    await panel.eval(TOGGLE('teams'));
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(`${INSPECTOR} button[aria-label="Toggle 0"]`)})`)).toBe(true);
    await panel.eval(TOGGLE('0'));
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector(${js(`${INSPECTOR} button[aria-label="Toggle roleCounts"]`)})`)).toBe(true);
    expect(await panel.eval<number[][]>('window.__asks')).toEqual([]);
    await panel.eval(TOGGLE('roleCounts'));
    await expect.poll(() => panel.eval<number>('window.__asks.length')).toBeGreaterThan(0);

    for (const n of [2, 3, 4]) {
      await app.click('.add-role');
      await expectRow(panel, `"role${n}" => ${n}`);
    }
    await expect.poll(() => panel.eval<string[]>(ROW_TEXTS)).toEqual(expect.arrayContaining([expect.stringMatching(/^roleCounts ?: Map\(5\)/)]));
    const asked = (await panel.eval<number[][]>('window.__asks')).at(-1)!;
    const cost = await askCost(app, asked);
    console.log(`roleCounts compare in the page: ${cost.toFixed(3)} ms (median of 7 batches)`);
    expect(cost).toBeLessThan(5);

    await panel.eval(TOGGLE('roleCounts'));
    await expect.poll(() => panel.eval<number[]>('window.__asks.at(-1)')).toEqual([]);
    const count = await panel.eval<number>('window.__asks.length');
    // a check that an unwatched Map is asked for nothing: give a late ask time to show
    await app.waitForTimeout(3000);
    expect(await panel.eval<number>('window.__asks.length')).toBe(count);
    panel.close();
  });

  test('a Map and a Set on an Aurelia 1 page show each added entry within 2 s', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    await app.goto('http://localhost:4175/collections?collections');
    await expect(app.locator('.add-role')).toBeVisible();
    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await select(panel, 'collections-page');
    await panel.eval(SPY);
    await panel.eval(TOGGLE('roles'));
    await panel.eval(TOGGLE('tags'));
    await expect.poll(() => panel.eval<number[]>('window.__asks.at(-1)')).toHaveLength(2);

    for (const n of [1, 2, 3]) {
      await app.click('.add-role');
      await expectRow(panel, `"role${2 * n - 1}" => ${2 * n - 1}`);
      await app.click('.add-tag');
      await expectRow(panel, `"tag${2 * n}"`);
    }
    await expect.poll(() => panel.eval<string[]>(ROW_TEXTS)).toEqual(expect.arrayContaining([expect.stringMatching(/^roles ?: Map\(5\)/), expect.stringMatching(/^tags ?: Set\(4\)/)]));
    panel.close();
  });
});
