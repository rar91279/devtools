import { test, expect, type BrowserContext } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// The shown values follow the page: the panel reads them once a second, open rows included, with no observer in the page.

const js = JSON.stringify;
const INSPECTOR = '#panel-components inspector-view';
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const COMPONENT_ID = (name: string) =>
  `[...document.querySelectorAll('[role=treeitem][id^="tree-aui-"]')].find((r) => r.querySelector('.node-name').textContent.trim() === ${js(name)})?.id.slice(5)`;
const TOGGLE = (name: string) => `(document.querySelector(${js(`${INSPECTOR} button[aria-label="Toggle ${name}"]`)}).click(), true)`;
const ROW_TEXTS = `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].map((r) => r.textContent.replace(/\\s+/g, ' ').trim())`;
// Records every read (the open Properties rows it asks for, and its answer) and every row that showed the changed mark
const SPY = `(() => {
  const host = ${VM}.debugHost;
  window.__reads = [];
  window.__asked = 0;
  window.__marked = new Set();
  const read = host.readShownValues.bind(host);
  host.readShownValues = async (key, ask) => {
    window.__asked++;
    const answer = await read(key, ask);
    window.__reads.push({ open: JSON.stringify(ask.element.properties), ms: answer?.ms });
    return answer;
  };
  new MutationObserver(() => document.querySelectorAll(${js(`${INSPECTOR} .property-row.changed`)}).forEach((r) => window.__marked.add(r.textContent.replace(/\\s+/g, ' ').trim()))).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], childList: true });
  return true;
})()`;

async function select(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<string>(COMPONENT_ID(name)), { timeout: 10000 }).toBeTruthy();
  const id = await panel.eval<string>(COMPONENT_ID(name));
  await panel.eval(`(document.getElementById(${js(`tree-${id}`)}).querySelector('.node-name').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('${INSPECTOR}:not(:has(.loading-bar)) .component-name')?.textContent.trim()`)).toBe(name);
}

const lastOpen = (panel: Cdp) => panel.eval<string>('window.__reads.at(-1)?.open ?? ""');

/** Page time of the reads so far: the median */
async function readCost(panel: Cdp) {
  const times = (await panel.eval<Array<number | null>>('window.__reads.map((r) => r.ms)')).filter((ms): ms is number => typeof ms === 'number');
  return times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
}

const ROW = (name: string) => `[...document.querySelectorAll(${js(`${INSPECTOR} .property-row`)})].find((r) => r.textContent.replace(/\\s+/g, ' ').trim().startsWith(${js(name)}))`;
const EDITOR = `document.querySelector('${INSPECTOR} .property-editor')`;
const COMPUTED_OPEN = `document.querySelector('${INSPECTOR} [data-section="computed"]').getAttribute('aria-expanded')`;
const expectShown = (panel: Cdp, text: RegExp) =>
  expect.poll(() => panel.eval<string[]>(ROW_TEXTS), { timeout: 2000, intervals: [100] }).toEqual(expect.arrayContaining([expect.stringMatching(text)]));

async function expectRow(panel: Cdp, text: string) {
  await expect.poll(() => panel.eval<string[]>(ROW_TEXTS), { timeout: 2000, intervals: [100] }).toEqual(expect.arrayContaining([expect.stringContaining(text)]));
  await expect.poll(() => panel.eval<string[]>('[...window.__marked]'), { timeout: 2000, intervals: [100] }).toEqual(expect.arrayContaining([expect.stringContaining(text)]));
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

  test('teams[0].roleCounts shows an added role within 2 s on Aurelia 2, and is not read once it is closed', async () => {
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
    await panel.eval(TOGGLE('roleCounts'));
    await expect.poll(() => lastOpen(panel)).toContain('roleCounts');

    for (const n of [2, 3, 4]) {
      await app.click('.add-role');
      await expectRow(panel, `"role${n}" => ${n}`);
    }
    await expect.poll(() => panel.eval<string[]>(ROW_TEXTS)).toEqual(expect.arrayContaining([expect.stringMatching(/^roleCounts ?: Map\(5\)/)]));
    const cost = await readCost(panel);
    console.log(`read of app with roleCounts open in the page: ${cost.toFixed(3)} ms (median)`);
    expect(cost).toBeLessThan(8);

    await panel.eval(TOGGLE('roleCounts'));
    await expect.poll(() => lastOpen(panel)).toBe('[["teams",[["0",[]]]]]');

    await panel.eval(`(${VM}.activeTab = 'timeline', true)`);
    // a read that was open when the tab changed may still be counted
    await app.waitForTimeout(500);
    const count = await panel.eval<number>('window.__asked');
    // a check that a hidden inspector asks nothing: give a late read time to show
    await app.waitForTimeout(3000);
    expect(await panel.eval<number>('window.__asked')).toBe(count);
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
    await expect.poll(() => lastOpen(panel)).toMatch(/roles.*tags|tags.*roles/);

    for (const n of [1, 2, 3]) {
      await app.click('.add-role');
      await expectRow(panel, `"role${2 * n - 1}" => ${2 * n - 1}`);
      await app.click('.add-tag');
      await expectRow(panel, `"tag${2 * n}"`);
    }
    await expect.poll(() => panel.eval<string[]>(ROW_TEXTS)).toEqual(expect.arrayContaining([expect.stringMatching(/^roles ?: Map\(5\)/), expect.stringMatching(/^tags ?: Set\(4\)/)]));
    panel.close();
  });

  for (const { version, url, counter } of [
    { version: 2, url: 'http://localhost:4192/', counter: `document.querySelector('counter').$au['au:resource:custom-element'].viewModel` },
    { version: 1, url: 'http://localhost:4175/', counter: `document.querySelector('counter').au.controller.viewModel` },
  ]) {
    test(`values changed only in the page show within 2 s, and an open field keeps its text, on Aurelia ${version}`, async () => {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(url);
      await expect(app.locator('counter').first()).toBeVisible();
      const inPage = (code: string) => app.evaluate(`(() => { const counter = ${counter}; ${code}; })()`);
      await inPage(`counter.order = { status: 'new' }`);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      await select(panel, 'counter');
      await panel.eval(SPY);
      if ((await panel.eval<string>(COMPUTED_OPEN)) === 'false') await panel.eval(`(document.querySelector('${INSPECTOR} [data-section="computed"]').click(), true)`);
      await panel.eval(TOGGLE('order'));
      await expect.poll(() => lastOpen(panel)).toContain('order');

      await inPage(`counter.value = 1; counter.note = 'from the page'; counter.order.status = 'paid'`);
      await expectShown(panel, /^value\b.*: 1\b/);
      await expectShown(panel, /^doubled\b.*: 2\b/);
      await expectShown(panel, /^note ?: .*from the page/);
      await expectShown(panel, /^order ?: \{status: "paid"\}/);
      await expectShown(panel, /^status ?: .*paid/);

      await panel.eval(`(${ROW('note')}.querySelector('.property-value').click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${EDITOR}`)).toBe(true);
      await panel.eval(`(() => { const e = ${EDITOR}; e.value = 'typed'; e.dispatchEvent(new Event('input', { bubbles: true })); return true; })()`);
      await inPage(`counter.note = 'later'; counter.value = 3`);
      await expectShown(panel, /^doubled\b.*: 6\b/);
      expect(await panel.eval<string>(`${EDITOR}.value`)).toBe('typed');
      await panel.eval(`(${EDITOR}.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), true)`);
      await expectShown(panel, /^note ?: .*later/);
      panel.close();
    });
  }
});
