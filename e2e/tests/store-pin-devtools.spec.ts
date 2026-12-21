import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// A pinned state path shows its value on every Store log row, in the real DevTools panel.
// STORE_PIN_MEASURE=1 prints the page's dispatch cost on the Aurelia 1 fixture with and without a pin.

const js = JSON.stringify;
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const STORE = `document.querySelector('#panel-store')`;
const labels = (panel: Cdp) => panel.eval<string[]>(`[...${STORE}.querySelectorAll('.store-label')].map((el) => el.textContent.trim())`);
const pinned = (panel: Cdp) => panel.eval<string[]>(`[...${STORE}.querySelectorAll('.store-row')].map((el) => el.querySelector('.store-pinned')?.textContent.trim() ?? '')`);
const chip = (panel: Cdp) => panel.eval<string | null>(`${STORE}.querySelector('.store-pin-chip .store-pin-path')?.textContent.trim() ?? null`);
const stateRow = (name: string) =>
  `[...${STORE}.querySelectorAll('property-list .property-row')].find((r) => r.querySelector('.property-name').textContent.trim() === ${js(name)})`;

async function openStore(app: Page, port: string, url: string): Promise<Cdp> {
  await app.goto(url);
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'store', true)`);
  await expect.poll(() => labels(panel), { timeout: 10000 }).toContain('@init');
  return panel;
}

async function pin(panel: Cdp, name: string) {
  await expect.poll(() => panel.eval<boolean>(`!!${stateRow(name)}`)).toBe(true);
  await panel.eval(`(async () => {
    ${stateRow(name)}.querySelector('button[aria-label^="More actions for "]').click();
    const find = () => document.querySelector(${js(`#panel-store [role=menu] [aria-label="Pin ${name} in the log"]`)});
    for (let i = 0; i < 40 && !find(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
    find().click();
    return true;
  })()`);
  await expect.poll(() => chip(panel)).toBe(name);
  await expect.poll(() => panel.eval<string | null>(`${STORE}.querySelector('.store-columns .store-col-pinned')?.textContent.trim() ?? null`)).toBe(name);
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

// aurelia-store queues its actions, so awaiting each dispatch times the whole pipeline, the hook's middleware included
const DISPATCHES = `(async () => {
  const store = document.body.aurelia.root.viewModel.store;
  const start = performance.now();
  for (let i = 0; i < 500; i++) await store.dispatch('toggleFilter');
  return performance.now() - start;
})()`;

test.describe('Pinned Store path in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 1 values per action: the two new rows show the two filter values', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openStore(app, port, 'http://localhost:4175/');
    await pin(panel, 'filter');
    await expect.poll(() => pinned(panel)).toEqual(['"all"']);
    await app.locator('.toggle-filter-btn').click();
    await app.locator('.toggle-filter-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['toggleFilter', 'toggleFilter', '@init']);
    await expect.poll(() => pinned(panel)).toEqual(['"all"', '"open"', '"all"']);
    expect(await panel.eval<string>(`${STORE}.querySelector('[role=option]').getAttribute('aria-label')`)).toContain('toggleFilter, 1 change, filter "all"');
    panel.close();
  });

  test('Reopen DevTools: the pin of this site comes back and new rows show its value', async () => {
    const first = context.pages()[0] ?? (await context.newPage());
    let panel = await openStore(first, port, 'http://localhost:4175/');
    await pin(panel, 'filter');
    panel.close();

    // closing the tab closes its DevTools; the new tab opens a fresh DevTools window
    const second = await context.newPage();
    await first.close();
    panel = await openStore(second, port, 'http://localhost:4175/');
    await expect.poll(() => chip(panel), { timeout: 10000 }).toBe('filter');
    await second.locator('.toggle-filter-btn').click();
    await expect.poll(() => pinned(panel)).toEqual(['"open"', '"all"']);
    await panel.eval(`(${STORE}.querySelector('.store-pin-chip button[aria-label="Unpin filter"]').click(), true)`);
    await expect.poll(() => chip(panel)).toBe(null);
    await expect.poll(() => pinned(panel)).toEqual(['', '']);
    panel.close();
  });

  test('Aurelia 2 values per action: the two new rows show the two count values', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openStore(app, port, 'http://localhost:4192/');
    await pin(panel, 'count');
    await app.locator('.store-increment-btn').click();
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['increment', 'increment', '@init']);
    await expect.poll(() => pinned(panel)).toEqual(['2', '1', '0']);
    panel.close();
  });

  test('dispatch cost with and without a pin (measure)', async () => {
    test.skip(!process.env.STORE_PIN_MEASURE);
    test.setTimeout(600000);
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openStore(app, port, 'http://localhost:4175/');
    const series = async () => {
      const times: number[] = [];
      for (let i = 0; i < 9; i++) times.push(await app.evaluate(DISPATCHES));
      return median(times.slice(2));
    };
    const canPin = await panel.eval<boolean>(`!!${STORE}.querySelector('property-list')?.$au['au:resource:custom-element'].viewModel.pin`);
    const hookPin = (path: string[] | null) => app.evaluate((p) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.storePin('default', p), path);
    for (let run = 1; run <= 3; run++) {
      if (canPin) await hookPin(null);
      const off = await series();
      let on = NaN;
      if (canPin) {
        await hookPin(['filter']);
        on = await series();
      }
      console.log(`run ${run}: no pin ${off.toFixed(1)} ms, pin ${on.toFixed(1)} ms per 500 dispatches`);
    }
    panel.close();
  });
});
