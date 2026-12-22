import { test, expect, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Opt-in (SOAK=1, bun run e2e:soak): ten minutes on each fixture's page that publishes, dispatches and updates every 50 ms.
// Run once at each round's QA. The caps mirror src/hook/profiler.ts, src/hook/interactions.ts and src/panel/tabs/messaging-tab.ts.

const MINUTES = Number(process.env.SOAK_MINUTES ?? 10);
const MESSAGE_CAP = 500;
const MAX_ACTIVITIES = 500;
const MAX_SPANS = 20000;
const MAX_INTERACTIONS = 100;
const MAX_MEASURES = 1000;
const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192' },
  { name: 'Aurelia 1', url: 'http://localhost:4175' },
];
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;

interface Reading {
  minute: number;
  staleRows: number;
  refreshMs: number;
  treeRows: number;
  hookTimeline: number;
  hookBuffer: number;
  panelTimeline: number;
  panelBuffer: number;
  messages: number;
  activities: number;
  spans: number;
  measures: number;
  pageHeap: number | null;
  panelHeap: number | null;
}

const hook = (app: Page) => app.evaluate(() => {
  const h = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  const status = h.getProfilingStatus();
  return {
    hookTimeline: h.getTimeline().rows.length as number,
    hookBuffer: h.configureTimeline().bufferSize as number,
    activities: status.activities as number,
    spans: status.spans as number,
    measures: performance.getEntriesByType('measure').length,
  };
});

// Heap after a full collection: a plain usedJSHeapSize reading rises and falls with garbage not yet collected
async function heapAfterGc(send: (method: string) => Promise<any>): Promise<number | null> {
  await send('HeapProfiler.collectGarbage');
  return (await send('Runtime.getHeapUsage'))?.usedSize ?? null;
}

const panelState = (panel: Cdp) => panel.eval<{ panelTimeline: number; panelBuffer: number; messages: number }>(`({
  panelTimeline: ${VM}.timelineTab.items.length,
  panelBuffer: ${VM}.timelineTab.bufferSize,
  messages: ${VM}.messagingTab.messages.length,
})`);

// Clears the tree, then times the same load the Components Refresh button runs until its rows are back on screen.
// Only a new snapshot brings rows back: update-count ticks rebuild the rows from the cleared snapshot.
const refresh = (panel: Cdp) => panel.eval<{ staleRows: number; refreshMs: number; treeRows: number }>(`(async () => {
  const tab = ${VM}.componentsTab;
  const frame = () => new Promise((r) => requestAnimationFrame(r));
  const rows = () => document.querySelectorAll('#panel-components [role=treeitem]').length;
  ${VM}.activeTab = 'components';
  tab.snapshot = null;
  tab.items = [];
  const cleared = performance.now();
  while (rows() > 0 && performance.now() - cleared < 5000) await frame();
  const staleRows = rows();
  const start = performance.now();
  await tab.loadComponentTree();
  while (rows() === 0 && performance.now() - start < 5000) await frame();
  return { staleRows, refreshMs: Math.round(performance.now() - start), treeRows: rows() };
})()`);

type Heaps = Pick<Reading, 'pageHeap' | 'panelHeap'>;
const lower = (a: number | null, b: number | null) => (a && b ? Math.min(a, b) : a || b);

function check(r: Reading, lowest: Heaps) {
  expect(r.staleRows, `minute ${r.minute}: rows left after clearing the tree`).toBe(0);
  expect(r.treeRows, `minute ${r.minute}: tree rows after Refresh`).toBeGreaterThan(0);
  expect(r.refreshMs, `minute ${r.minute}: Components refresh ms`).toBeLessThanOrEqual(2000);
  expect(r.hookTimeline, `minute ${r.minute}: Timeline buffer (page)`).toBeLessThanOrEqual(r.hookBuffer);
  expect(r.panelTimeline, `minute ${r.minute}: Timeline buffer (panel)`).toBeLessThanOrEqual(r.panelBuffer);
  expect(r.messages, `minute ${r.minute}: Messaging log`).toBeLessThanOrEqual(MESSAGE_CAP);
  expect(r.activities, `minute ${r.minute}: profiler activities`).toBeLessThanOrEqual(MAX_ACTIVITIES);
  expect(r.spans, `minute ${r.minute}: profiler spans`).toBeLessThanOrEqual(MAX_SPANS);
  expect(r.measures, `minute ${r.minute}: Performance track measures`).toBeLessThan(MAX_MEASURES);
  if (r.pageHeap && lowest.pageHeap) expect(r.pageHeap, `minute ${r.minute}: page JS heap`).toBeLessThanOrEqual(lowest.pageHeap * 2);
  if (r.panelHeap && lowest.panelHeap) expect(r.panelHeap, `minute ${r.minute}: panel JS heap`).toBeLessThanOrEqual(lowest.panelHeap * 2);
}

test.describe('Soak check in real DevTools', () => {
  test.skip(!process.env.SOAK, 'opt-in: SOAK=1 (bun run e2e:soak)');
  test.setTimeout(MINUTES * 60_000 + 120_000);

  for (const fixture of FIXTURES) test(`${fixture.name}: stays within the caps and answers a refresh every minute`, async () => {
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${fixture.url}/?soak`);
      await expect(app.locator('counter').first()).toBeVisible();

      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      const pageCdp = await app.context().newCDPSession(app);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab && !!${VM}.messagingTab`), { timeout: 15000 }).toBe(true);
      await panel.eval(`(${VM}.applySetting('updateOutline', true), ${VM}.applySetting('updateHighlight', true), ${VM}.applySetting('performanceTrack', true), true)`);
      await panel.eval(`(${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
      await panel.eval(`(${VM}.activeTab = 'profiler', document.querySelector('#panel-profiler .record-btn').click(), true)`);
      await expect.poll(() => app.evaluate(() => {
        const h = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        return [h.configureTimeline().recording, h.getProfilingStatus().recording, h.configurePerformanceTrack().enabled, h.getUpdateFlashes().length > 0];
      }), { timeout: 10000 }).toEqual([true, true, true, true]);
      await panel.eval(`(${VM}.activeTab = 'store', true)`);
      await expect.poll(() => panel.eval<number>(`document.querySelectorAll('#panel-store .store-label').length`), { timeout: 10000 }).toBeGreaterThan(0);

      const readings: Reading[] = [];
      const lowest: Heaps = { pageHeap: null, panelHeap: null };
      for (let minute = 1; minute <= MINUTES; minute++) {
        await panel.eval(`(${VM}.activeTab = 'messaging', ${VM}.messagingTab.subTab = 'messages', true)`);
        // the measured soak window: about a minute of the app running before each reading
        await app.waitForTimeout(55_000);
        const shown = await panelState(panel);
        const answered = await refresh(panel);
        const pageHeap = await heapAfterGc((method) => pageCdp.send(method as 'Runtime.getHeapUsage'));
        const panelHeap = await heapAfterGc(async (method) => (await panel.send(method)).result);
        const reading: Reading = { minute, ...answered, ...shown, ...(await hook(app)), pageHeap, panelHeap };
        readings.push(reading);
        console.log(`soak ${fixture.name} ${JSON.stringify(reading)}`);
        lowest.pageHeap = lower(lowest.pageHeap, reading.pageHeap);
        lowest.panelHeap = lower(lowest.panelHeap, reading.panelHeap);
        check(reading, lowest);
      }

      await panel.eval(`(${VM}.activeTab = 'profiler', document.querySelector('#panel-profiler .record-btn.recording')?.click(), true)`);
      await expect.poll(() => panel.eval<boolean>(`!!${VM}.profilerTab.profile`), { timeout: 15000 }).toBe(true);
      const interactions = await panel.eval<number>(`${VM}.profilerTab.profile.interactions?.length ?? 0`);
      console.log(`soak ${fixture.name} interactions ${interactions}`);
      expect(interactions, 'interactions').toBeLessThanOrEqual(MAX_INTERACTIONS);
      panel.close();
    } finally {
      await context.close();
    }
  });
});
