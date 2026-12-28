import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Preserve log keeps the Store log across a reload under a divider, in the real DevTools panel.
// STORE_KEEP_MEASURE=1 prints the panel heap after 20 reloads with 50 dispatches each on the Aurelia 1 fixture;
// STORE_KEEP=on ticks the option first (the measurement runs on a build without it, too).

const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const STORE = `document.querySelector('#panel-store')`;
const rows = (panel: Cdp) =>
  panel.eval<string[]>(`[...${STORE}.querySelectorAll('.store-window > *')].map((el) => el.classList.contains('store-divider') ? 'divider' : el.querySelector('.store-label')?.textContent.trim() ?? el.textContent.trim())`);
const labels = (panel: Cdp) => panel.eval<string[]>(`[...${STORE}.querySelectorAll('.store-label')].map((el) => el.textContent.trim())`);
const KEEP = `${STORE}.querySelector('input[aria-label="Preserve log"]')`;

async function openStore(app: Page, port: string, url: string): Promise<Cdp> {
  await app.goto(url);
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
  await panel.eval(`(${VM}.activeTab = 'store', true)`);
  await expect.poll(() => labels(panel), { timeout: 10000 }).toContain('@init');
  return panel;
}

const keepOnReload = (panel: Cdp) => panel.eval(`(${KEEP}.click(), ${KEEP}.checked)`);

test.describe('Keep the Store log on reload in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('Aurelia 1 reload: the two earlier rows, the divider and the new row; an earlier row shows its changes and cannot be jumped to', async () => {
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openStore(app, port, 'http://localhost:4175/');
    expect(await keepOnReload(panel)).toBe(true);
    await app.locator('.toggle-filter-btn').click();
    await app.locator('.toggle-filter-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['toggleFilter', 'toggleFilter', '@init']);

    await app.reload();
    await expect.poll(() => rows(panel), { timeout: 10000 }).toEqual(['@init', 'divider', 'toggleFilter', 'toggleFilter', '@init']);
    await app.locator('.toggle-filter-btn').click();
    await expect.poll(() => rows(panel)).toEqual(['toggleFilter', '@init', 'divider', 'toggleFilter', 'toggleFilter', '@init']);
    expect(await panel.eval<string>(`${STORE}.querySelector('.store-divider').textContent.trim()`)).toMatch(/^Page reloaded at \d\d:\d\d:\d\d$/);

    // Earlier row selected
    await panel.eval(`(${STORE}.querySelectorAll('[role=option]')[2].click(), true)`);
    await expect.poll(() => panel.eval<string>(`${STORE}.querySelector('.detail-name').textContent.trim()`)).toBe('State after #2 toggleFilter, before the reload');
    expect(await panel.eval<string>(`${STORE}.querySelectorAll('[role=option]')[2].title`)).toBe('From before the reload');
    await expect.poll(() => panel.eval<string[]>(`[...${STORE}.querySelectorAll('.store-change-path')].map((el) => el.textContent.trim())`)).toEqual(['filter:']);
    expect(await panel.eval(`(() => { const b = ${STORE}.querySelector('.store-jump'); return [b.getAttribute('aria-disabled'), b.title]; })()`)).toEqual(['true', 'From before the reload']);
    panel.close();
  });

  test('Aurelia 2 reload keeps the earlier rows under the divider', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openStore(app, port, baseURL!);
    expect(await keepOnReload(panel)).toBe(true);
    await app.locator('.store-add-btn').click();
    await app.locator('.store-add-btn').click();
    await expect.poll(() => labels(panel)).toEqual(['addItem', 'addItem', '@init']);

    await app.reload();
    await expect(app.locator('.store-count')).toHaveText('0');
    await expect.poll(() => rows(panel), { timeout: 10000 }).toEqual(['@init', 'divider', 'addItem', 'addItem', '@init']);
    await app.locator('.store-increment-btn').click();
    await expect.poll(() => rows(panel)).toEqual(['increment', '@init', 'divider', 'addItem', 'addItem', '@init']);
    await panel.eval(`(${STORE}.querySelectorAll('[role=option]')[2].click(), true)`);
    await expect.poll(() => panel.eval(`(() => { const b = ${STORE}.querySelector('.store-jump'); return b && [b.getAttribute('aria-disabled'), b.title]; })()`)).toEqual(['true', 'From before the reload']);
    panel.close();
  });

  test('Aurelia 2 second store: the picker keeps the store across a reload, with its earlier row', async ({ baseURL }) => {
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openStore(app, port, `${baseURL}?cart`);
    const PICKER = `${STORE}.querySelector('.store-picker select')`;
    await panel.eval(`(() => { const s = ${PICKER}; s.value = 'cart'; s.dispatchEvent(new Event('change')); return true; })()`);
    await expect.poll(() => panel.eval<string>(`${PICKER}.value`)).toBe('cart');
    expect(await keepOnReload(panel)).toBe(true);
    await panel.eval(`(${STORE}.querySelector('button[aria-label="Dispatch an action"]').click(), true)`);
    await panel.eval(`(() => { const t = ${STORE}.querySelector('#store-dispatch-input'); t.value = '{"type":"addLine"}'; t.dispatchEvent(new Event('input')); ${STORE}.querySelector('.messaging-publish-send').click(); return true; })()`);
    await expect.poll(() => labels(panel)).toEqual(['addLine', '@init']);

    await app.reload();
    await expect.poll(() => rows(panel), { timeout: 10000 }).toEqual(['@init', 'divider', 'addLine', '@init']);
    expect(await panel.eval<string>(`${PICKER}.value`)).toBe('cart');
    expect(await panel.eval<string>(`${STORE}.querySelector('.store-divider').textContent.trim()`)).toMatch(/^Page reloaded at \d\d:\d\d:\d\d$/);
    panel.close();
  });

  test('panel heap after 20 reloads with 50 dispatches each (Aurelia 1)', async () => {
    test.skip(!process.env.STORE_KEEP_MEASURE, 'opt-in: STORE_KEEP_MEASURE=1');
    test.setTimeout(600_000);
    const app = context.pages()[0] ?? (await context.newPage());
    const panel = await openStore(app, port, 'http://localhost:4175/');
    if (process.env.STORE_KEEP === 'on') expect(await keepOnReload(panel)).toBe(true);
    for (let page = 0; page < 20; page++) {
      if (page) await app.reload();
      await expect.poll(() => app.evaluate(() => !!(document.body as any).aurelia?.root?.viewModel?.store), { timeout: 10000 }).toBe(true);
      await expect.poll(() => panel.eval<number>(`${VM}.activeTab === 'store' && ${STORE}.querySelectorAll('.store-label').length`), { timeout: 10000 }).toBeGreaterThan(0);
      await app.evaluate(async () => {
        const store = (document.body as any).aurelia.root.viewModel.store;
        for (let i = 0; i < 50; i++) await store.dispatch('toggleFilter');
      });
      await expect.poll(() => panel.eval<boolean>(`${STORE}.querySelectorAll('.store-label')[0]?.textContent.trim() === 'toggleFilter'`)).toBe(true);
    }
    await panel.eval(`new Promise((r) => setTimeout(r, 1000))`);
    await panel.send('HeapProfiler.collectGarbage');
    const heap = (await panel.send('Runtime.getHeapUsage'))?.result?.usedSize ?? 0;
    const shown = await panel.eval<number>(`${STORE}.querySelectorAll('[role=option]').length`);
    console.log(`STORE_KEEP=${process.env.STORE_KEEP ?? 'off'} panel heap ${(heap / 1048576).toFixed(2)} MB, rendered rows ${shown}`);
    panel.close();
  });
});
