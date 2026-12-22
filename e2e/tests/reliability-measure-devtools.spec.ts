import { test, expect } from '@playwright/test';
import { connect, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Opt-in (RELIABILITY_MEASURE=1), run by QA; bars from openspec aurelia-detection "Measured detection time" and "Measured idle cost".
// Detection: on ?delayStart=5000, the time from the app's start event on the page to the first Components tree row in the panel.
// Idle: DevTools open on the Aurelia panel, the Elements pane shown once, the app left alone for IDLE_MINUTES (default 5).
// All extension pages share one renderer thread, so its CPU profile is split by script as stream-measure does; the hook is
// evaluated into the page without a URL, so the page's scripts without one count as the hook.

const IDLE_MINUTES = Number(process.env.IDLE_MINUTES ?? 5);
const BARS = { detectionMs: 1000, panelMsPerMinute: 300, paneMsPerMinute: 100, hookMsPerMinute: 50, heapGrowthMb: 2 };
const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192' },
  { name: 'Aurelia 1', url: 'http://localhost:4175' },
];

const STARTED = `addEventListener('au-started', () => (window.__auStartedAt ??= Date.now()), true);
addEventListener('aurelia-composed', () => (window.__auStartedAt ??= Date.now()), true);`;
const FIRST_ROW = `(globalThis.__firstRowAt ??= (globalThis.__rowTimer = setInterval(() => {
  if (!document.querySelector('#component-tree [role=treeitem]')) return;
  globalThis.__firstRowAt = Date.now();
  clearInterval(globalThis.__rowTimer);
}, 5), 0), true)`;

const SHOW_PANE = `(async () => {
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
  return !!id;
})()`;

type Target = { type: string; url: string; webSocketDebuggerUrl: string };
type Node = { id: number; parent?: number; children?: number[]; callFrame: { scriptId: string; functionName: string } };

async function scriptsOf(cdp: Cdp, keep: (url: string) => boolean = () => true): Promise<Set<string>> {
  const ids = new Set<string>();
  cdp.on('Debugger.scriptParsed', ({ scriptId, url }) => keep(url) && ids.add(scriptId));
  await cdp.send('Debugger.enable');
  return ids;
}

// Script ms per set of scripts: a sample counts for the first set with a script on its stack
function split(profile: { nodes: Node[]; samples: number[]; timeDeltas: number[] }, sets: Array<Set<string>>): number[] {
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.nodes.forEach((n) => n.children?.forEach((c) => (byId.get(c)!.parent = n.id)));
  const owner = new Map<number, number>();
  const ownerOf = (id: number): number => {
    if (owner.has(id)) return owner.get(id)!;
    const node = byId.get(id)!;
    const own = sets.findIndex((ids) => ids.has(node.callFrame.scriptId));
    const result = own >= 0 ? own : node.parent ? ownerOf(node.parent) : -1;
    owner.set(id, result);
    return result;
  };
  const us = sets.map(() => 0);
  profile.samples.forEach((id, i) => {
    const set = ownerOf(id);
    if (set >= 0) us[set] += profile.timeDeltas[i];
  });
  return us.map((value) => value / 1000);
}

async function startProfile(cdp: Cdp) {
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
  await cdp.send('Profiler.start');
}

async function heapMb(cdp: Cdp): Promise<number> {
  await cdp.send('HeapProfiler.collectGarbage');
  return (await cdp.send('Runtime.getHeapUsage')).result.usedSize / 2 ** 20;
}

async function find(port: string, match: (t: Target) => boolean): Promise<Target> {
  let target: Target | undefined;
  await expect.poll(async () => (target = ((await targets(port)) as Target[]).find(match)), { timeout: 15000 }).toBeTruthy();
  return target!;
}

test.describe('Reliability measurement', () => {
  test.skip(!process.env.RELIABILITY_MEASURE, 'opt-in: RELIABILITY_MEASURE=1');
  test.setTimeout((IDLE_MINUTES * 60 + 180) * 1000);

  for (const fixture of FIXTURES) test(`${fixture.name}: detection on a late start and the idle cost`, async () => {
    const { context, port } = await launchWithDevTools();
    const open: Cdp[] = [];
    try {
      await context.addInitScript({ content: STARTED });
      const app = context.pages()[0] ?? (await context.newPage());
      await app.goto(`${fixture.url}/?delayStart=5000`);
      const panel = await showPanel(port, 'Aurelia', '/panel.html');
      open.push(panel);
      await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 15000 }).toBe(true);
      await panel.eval(FIRST_ROW);
      await expect.poll(() => panel.eval<number>('globalThis.__firstRowAt'), { timeout: 20000 }).toBeGreaterThan(0);
      const startedAt = await app.evaluate(() => (window as any).__auStartedAt as number);
      const detectionMs = (await panel.eval<number>('globalThis.__firstRowAt')) - startedAt;

      const devtools = await connect((await find(port, (t) => t.url.startsWith('devtools://'))).webSocketDebuggerUrl);
      open.push(devtools);
      await expect.poll(() => devtools.eval<boolean>(SHOW_PANE), { timeout: 15000 }).toBe(true);
      const pane = await connect((await find(port, (t) => t.url.endsWith('/sidebar.html'))).webSocketDebuggerUrl);
      open.push(pane);
      await expect.poll(() => pane.eval<boolean>(`!!document.querySelector('sidebar-app')?.$au`), { timeout: 15000 }).toBe(true);
      await showPanel(port, 'Aurelia', '/panel.html').then((again) => again.close());
      const page = await connect((await find(port, (t) => t.type === 'page' && t.url.startsWith(fixture.url))).webSocketDebuggerUrl);
      open.push(page);

      const [panelScripts, paneScripts] = await Promise.all([scriptsOf(panel), scriptsOf(pane)]);
      const hookScripts = await scriptsOf(page, (url) => url === '');
      await startProfile(panel);
      await startProfile(page);
      // the measured idle window: the first minute, then the heap reading
      await app.waitForTimeout(60000);
      const heapAtOne = await heapMb(panel);
      // the measured idle window: the remaining minutes
      await app.waitForTimeout((IDLE_MINUTES - 1) * 60000);
      const heapAtEnd = await heapMb(panel);
      const [panelMs, paneMs] = split((await panel.send('Profiler.stop')).result.profile, [panelScripts, paneScripts]);
      const [hookMs] = split((await page.send('Profiler.stop')).result.profile, [hookScripts]);
      const perMinute = (ms: number) => Math.round((ms * 10) / IDLE_MINUTES) / 10;
      const reading = {
        detectionMs,
        panelMsPerMinute: perMinute(panelMs),
        paneMsPerMinute: perMinute(paneMs),
        hookMsPerMinute: perMinute(hookMs),
        heapGrowthMb: Math.round((heapAtEnd - heapAtOne) * 100) / 100,
        minutes: IDLE_MINUTES,
      };
      console.log(`reliability ${fixture.name} ${JSON.stringify(reading)}`);
      for (const [key, bar] of Object.entries(BARS)) expect.soft(reading[key as keyof typeof BARS], `${key} at most ${bar}`).toBeLessThanOrEqual(bar);
    } finally {
      open.forEach((cdp) => cdp.close());
      await context.close();
    }
  });
});
