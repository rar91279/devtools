import { test, expect } from '@playwright/test';
import { connect, launchWithDevTools, targets, type Cdp } from '../helpers/devtools-cdp';

// Opt-in (STREAM_MEASURE=1): two tabs with DevTools; tab A streams (?soak, Track updates, Timeline recording), tab B is idle.
// Prints, per run, how many of A's batches reach B's panel and Elements pane, and the script time of B's panel, pane and
// the service worker per minute. The bar for #151 is in openspec stream-port-measure.
// All extension pages share one renderer thread, so TaskDuration cannot tell B from A: a CPU profile of that thread is
// split by script instead, and a sample counts for a page when a script of that page is on its stack.

const SECONDS = Number(process.env.STREAM_SECONDS ?? 60);
const RUNS = Number(process.env.STREAM_RUNS ?? 3);
const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192' },
  { name: 'Aurelia 1', url: 'http://localhost:4175' },
];
const VM = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel`;
const COUNT = `(globalThis.__streamCount ??= (globalThis.__streamSeen = [], chrome.runtime.onMessage.addListener((m) => { if (m?.type === 'au-devtools:events') { globalThis.__streamCount++; globalThis.__streamSeen.push(m); } }), 0), true)`;
// The messaging layer deserializes each delivery natively, outside any page script: parsing the same messages as JSON once
// in B's panel stands in for that cost. Bytes are the mean JSON size of a delivered batch.
const NATIVE = `(() => {
  const texts = globalThis.__streamSeen.map((m) => JSON.stringify(m));
  const start = performance.now();
  texts.forEach((text) => JSON.parse(text));
  return { ms: performance.now() - start, bytes: texts.reduce((sum, t) => sum + t.length, 0) / Math.max(1, texts.length) };
})()`;

type Target = { id: string; type: string; url: string; webSocketDebuggerUrl: string };

async function fresh(port: string, match: (t: Target) => boolean, known: Set<string>): Promise<Target> {
  let target: Target | undefined;
  await expect.poll(async () => (target = ((await targets(port)) as Target[]).find((t) => match(t) && !known.has(t.id))), { timeout: 15000 }).toBeTruthy();
  known.add(target!.id);
  return target!;
}

const isFrontend = (t: Target) => t.url.startsWith('devtools://');

async function show(frontend: Cdp, script: string) {
  await expect.poll(() => frontend.eval<boolean>(`(async () => {${script}})()`), { timeout: 15000 }).toBe(true);
}

const SHOW_PANE = `
  const SDK = await import('./core/sdk/sdk.js');
  const Common = await import('./core/common/common.js');
  const model = SDK.TargetManager.TargetManager.instance().models(SDK.DOMModel.DOMModel)[0];
  const doc = await model.requestDocument();
  await Common.Revealer.reveal(model.nodeForId(await model.querySelector(doc.id, 'body')));
  const Elements = await import('./panels/elements/elements.js');
  const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
  const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
  const id = pane.tabIds().find((tab) => !builtIn.includes(tab));
  if (id) pane.selectTab(id);
  return !!id;`;

const SHOW_PANEL = `
  const UI = await import('./ui/legacy/legacy.js');
  const view = UI.InspectorView.InspectorView.instance();
  const id = view.tabbedPane.tabIds().find((tab) => tab.endsWith('Aurelia'));
  if (id) await view.showPanel(id);
  return !!id;`;

async function ownScripts(cdp: Cdp): Promise<Set<string>> {
  const ids = new Set<string>();
  cdp.on('Debugger.scriptParsed', ({ scriptId }) => ids.add(scriptId));
  await cdp.send('Debugger.enable');
  return ids;
}

type Node = { id: number; parent?: number; children?: number[]; callFrame: { scriptId: string; functionName: string } };

// Script ms per page: samples whose stack holds one of the page's scripts; a null page takes every script sample.
// The last entry is the thread's busy time no page claimed: (program), GC and other pages, a ceiling for native dispatch.
function split(profile: { nodes: Node[]; samples: number[]; timeDeltas: number[] }, pages: Array<Set<string> | null>): number[] {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.nodes.forEach((n) => n.children?.forEach((c) => (byId.get(c)!.parent = n.id)));
  const owner = new Map<number, number>();
  const ownerOf = (id: number): number => {
    if (owner.has(id)) return owner.get(id)!;
    const node = byId.get(id)!;
    const own = pages.findIndex((ids) => (ids ? ids.has(node.callFrame.scriptId) : !['(idle)', '(root)'].includes(node.callFrame.functionName)));
    const result = own >= 0 && node.callFrame.scriptId !== '0' ? own : node.parent ? ownerOf(node.parent) : -1;
    owner.set(id, result);
    return result;
  };
  const us = [...pages.map(() => 0), 0];
  profile.samples.forEach((id, i) => {
    const page = ownerOf(id);
    if (page >= 0) us[page] += profile.timeDeltas[i];
    else if (byId.get(id)!.callFrame.functionName !== '(idle)') us[pages.length] += profile.timeDeltas[i];
  });
  return us.map((value) => value / 1000);
}

async function profile(cdp: Cdp) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1];

test.describe('Stream cost in a second DevTools window', () => {
  test.skip(!process.env.STREAM_MEASURE, 'opt-in: STREAM_MEASURE=1');
  test.setTimeout(RUNS * (SECONDS + 90) * 1000);

  for (const fixture of FIXTURES) test(`${fixture.name}: tab B's share of tab A's batches`, async () => {
    const runs: Array<Record<string, number>> = [];
    for (let run = 0; run < RUNS; run++) {
      const { context, port } = await launchWithDevTools();
      const open: Cdp[] = [];
      try {
        const known = new Set<string>();
        const tabB = context.pages()[0] ?? (await context.newPage());
        await tabB.goto(`${fixture.url}/`);
        await expect(tabB.locator('counter').first()).toBeVisible();
        const frontendB = await connect((await fresh(port, isFrontend, known)).webSocketDebuggerUrl);
        open.push(frontendB);
        await show(frontendB, SHOW_PANE);
        const paneB = await connect((await fresh(port, (t) => t.url.endsWith('/sidebar.html'), known)).webSocketDebuggerUrl);
        await show(frontendB, SHOW_PANEL);
        const panelB = await connect((await fresh(port, (t) => t.url.endsWith('/panel.html'), known)).webSocketDebuggerUrl);
        open.push(paneB, panelB);
        await expect.poll(() => panelB.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 15000 }).toBe(true);

        const tabA = await context.newPage();
        await tabA.goto(`${fixture.url}/?soak`);
        await expect(tabA.locator('counter').first()).toBeVisible();
        const frontendA = await connect((await fresh(port, isFrontend, known)).webSocketDebuggerUrl);
        open.push(frontendA);
        await show(frontendA, SHOW_PANEL);
        const panelA = await connect((await fresh(port, (t) => t.url.endsWith('/panel.html'), known)).webSocketDebuggerUrl);
        open.push(panelA);
        await expect.poll(() => panelA.eval<boolean>(`!!document.querySelector('panel-app')?.$au && !!${VM}.timelineTab`), { timeout: 15000 }).toBe(true);
        await panelA.eval(`(${VM}.applySetting('updateOutline', true), ${VM}.applySetting('updateHighlight', true), ${VM}.activeTab = 'timeline', document.querySelector('#panel-timeline .record-btn').click(), true)`);
        await expect.poll(() => tabA.evaluate(() => {
          const h = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
          return [h.configureTimeline().recording, h.getUpdateFlashes().length > 0];
        }), { timeout: 10000 }).toEqual([true, true]);

        const worker = ((await targets(port)) as Target[]).find((t) => t.type === 'service_worker' && t.url.includes('/build/background.js'));
        const sw = worker ? await connect(worker.webSocketDebuggerUrl) : undefined;
        if (sw) open.push(sw);
        const scripts = await Promise.all([panelB, paneB, panelA].map(ownScripts));
        for (const cdp of [panelB, paneB, panelA]) await cdp.eval(COUNT);
        if (sw) await sw.eval(COUNT);

        await profile(panelB);
        if (sw) await profile(sw);
        // the measured window: the CPU profile covers these seconds
        await tabA.waitForTimeout(SECONDS * 1000);
        const [b, pane, a, unclaimed] = split((await panelB.send('Profiler.stop')).result.profile, scripts);
        const swBusy = sw ? split((await sw.send('Profiler.stop')).result.profile, [null]).reduce((sum, ms) => sum + ms, 0) : NaN;
        const perMinute = (ms: number) => Math.round((ms * 600) / SECONDS) / 10;
        const native = await panelB.eval<{ ms: number; bytes: number }>(NATIVE);
        const counts = await Promise.all([panelB, paneB, panelA, ...(sw ? [sw] : [])].map((cdp) => cdp.eval<number>('globalThis.__streamCount')));
        const reading = {
          deliveriesB: Math.round(((counts[0] + counts[1]) * 60) / SECONDS),
          deliveriesA: Math.round((counts[2] * 60) / SECONDS),
          deliveriesSw: sw ? Math.round((counts[3] * 60) / SECONDS) : NaN,
          panelBMs: perMinute(b),
          paneBMs: perMinute(pane),
          panelAMs: perMinute(a),
          unclaimedMs: perMinute(unclaimed),
          swMs: perMinute(swBusy),
          parseProxyBMs: perMinute(native.ms * 2),
          batchBytes: Math.round(native.bytes),
          scriptsB: scripts[0].size + scripts[1].size,
        };
        console.log(`stream ${fixture.name} run ${run + 1} ${JSON.stringify(reading)}`);
        expect(reading.deliveriesA, 'tab A streams').toBeGreaterThan(0);
        expect(Number.isFinite(reading.panelBMs) && Number.isFinite(reading.paneBMs), 'B reports CPU time').toBe(true);
        runs.push(reading);
      } finally {
        open.forEach((cdp) => cdp.close());
        await context.close();
      }
    }
    const summary = Object.fromEntries(Object.keys(runs[0]).map((key) => [key, median(runs.map((r) => r[key]))]));
    console.log(`stream ${fixture.name} median ${JSON.stringify(summary)}`);
  });
});
