import fs from 'fs';
import path from 'path';
import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { waitForAureliaDetection } from '../helpers/extension-utils';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// HOOK_MEASURE=1 prints hook.js, hook-plugins.js and hook-agents.js bytes, install time, page heap, Data flow time, tree read, size and Components first rows at ?many=5000, recording cost (Track updates with the outline on and off, Record creations) and Reload and profile time on both fixtures; HOOK_FILE measures another hook.js build.
// RELOAD_REPEAT=n runs only Aurelia 1 and repeats its Reload and profile step n times, logging the panel state on every poll.
// PROFILE_REPEAT=n runs the click loops and Reload and profile n times per fixture, logging the panel state after every step.

const HOOK_PATH = process.env.HOOK_FILE ?? path.join(__dirname, '..', '..', 'dist', 'build', 'hook.js');
const HOOK_BYTE_BAR = 260000;
const PLUGINS_PATH = path.join(path.dirname(HOOK_PATH), 'hook-plugins.js');
const PLUGINS_BYTE_BAR = 20000;
const AGENTS_PATH = path.join(path.dirname(HOOK_PATH), 'hook-agents.js');
const AGENTS_BYTE_BAR = 30000;

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192/', version: 2 },
  { name: 'Aurelia 1', url: 'http://localhost:4175/', version: 1 },
];

const RELOAD_REPEAT = Number(process.env.RELOAD_REPEAT) || 0;
const PROFILE_REPEAT = Number(process.env.PROFILE_REPEAT) || 1;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const round = (values: number[]) => JSON.stringify(values.map((v) => +v.toFixed(2)));

test.describe('Built page hook', () => {
  test('is under the byte bar and installs the hook global in a blank page', async ({ context }) => {
    expect(fs.statSync(HOOK_PATH).size).toBeLessThanOrEqual(HOOK_BYTE_BAR);
    const page = await context.newPage();
    await page.setContent('<!DOCTYPE html><title>blank</title>');
    const before = await page.evaluate(() => Object.keys(window));
    await page.addScriptTag({ path: HOOK_PATH });
    expect(await page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.__au_devtools_installed__)).toMatch(/^[0-9a-f]{8}$/);
    const added = await page.evaluate((keys) => Object.keys(window).filter((key) => !keys.includes(key)), before);
    expect(added.filter((key) => !key.startsWith('__AURELIA_DEVTOOLS_'))).toEqual([]);
    await page.close();
  });

  test('the on-demand plugin script is under its byte bar, adds no global and installs once', async ({ context }) => {
    expect(fs.statSync(PLUGINS_PATH).size).toBeLessThanOrEqual(PLUGINS_BYTE_BAR);
    const page = await context.newPage();
    await page.setContent('<!DOCTYPE html><title>blank</title>');
    await page.addScriptTag({ path: HOOK_PATH });
    const before = await page.evaluate(() => Object.keys(window));
    await page.addScriptTag({ path: PLUGINS_PATH });
    expect(await page.evaluate(() => Object.keys(window))).toEqual(before);
    const installed = await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      return hook.__au_plugins__ === hook.__au_devtools_installed__ && typeof hook.i18nMissing === 'function';
    });
    expect(installed).toBe(true);
    await page.addScriptTag({ path: PLUGINS_PATH });
    expect(await page.evaluate(() => Object.keys(window))).toEqual(before);
    await page.close();
  });

  test('the judgement script of the agent tools is under its byte bar, adds no global and gives the hook its answers', async ({ context }) => {
    expect(fs.statSync(AGENTS_PATH).size).toBeLessThanOrEqual(AGENTS_BYTE_BAR);
    const page = await context.newPage();
    await page.setContent('<!DOCTYPE html><title>blank</title>');
    await page.addScriptTag({ path: HOOK_PATH });
    const before = await page.evaluate(() => Object.keys(window));
    await page.addScriptTag({ path: AGENTS_PATH });
    expect(await page.evaluate(() => Object.keys(window))).toEqual(before);
    expect(await page.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      return hook.__au_agents__ === hook.__au_devtools_installed__;
    })).toBe(true);
    await page.close();
  });

  test('measure install time and page heap', async ({ context }) => {
    test.skip(!process.env.HOOK_MEASURE, 'measurement only');
    test.setTimeout(300000);
    const source = fs.readFileSync(HOOK_PATH, 'utf8');
    console.log(`hook.js ${source.length} bytes, hook-plugins.js ${fs.statSync(PLUGINS_PATH).size} bytes${fs.existsSync(AGENTS_PATH) ? `, hook-agents.js ${fs.statSync(AGENTS_PATH).size} bytes` : ''}`);
    for (const fixture of FIXTURES) {
      const installs: number[] = [];
      const heaps: number[] = [];
      for (let i = 0; i < 7; i++) {
        const page = await context.newPage();
        await page.goto(fixture.url);
        await waitForAureliaDetection(page, fixture.version);
        const cdp = await context.newCDPSession(page);
        installs.push(await page.evaluate((src) => {
          const start = performance.now();
          (0, eval)(src);
          return performance.now() - start;
        }, source));
        await cdp.send('HeapProfiler.collectGarbage');
        heaps.push((await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576);
        await page.close();
      }
      console.log(`${fixture.name} install median ${median(installs).toFixed(2)} ms ${round(installs)}, heap after install median ${median(heaps).toFixed(2)} MB ${round(heaps)}`);
    }
  });

  test('measure tree read and inspectAurelia with a view-model on 1000 components', async ({ context }) => {
    test.skip(!process.env.HOOK_MEASURE, 'measurement only');
    test.setTimeout(300000);
    const source = fs.readFileSync(HOOK_PATH, 'utf8');
    for (const fixture of FIXTURES) {
      const page = await context.newPage();
      await page.goto(`${fixture.url}?many=1000`);
      await waitForAureliaDetection(page, fixture.version);
      await expect(page.locator('last-item')).toBeAttached();
      const { tree, inspect, header } = await page.evaluate((src) => {
        (0, eval)(src);
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const time = (fn: () => void) => {
          const start = performance.now();
          fn();
          return performance.now() - start;
        };
        const tree = Array.from({ length: 7 }, () => time(() => hook.getComponentTreeV2()));
        // an object without $controller goes through findByViewModel, which walked every id before the view-model map
        const inspect = Array.from({ length: 7 }, () => time(() => { for (let n = 0; n < 100; n++) (window as any).inspectAurelia({}); }));
        const entry = ((window as any).devtoolsFormatters ?? []).find((f: any) => f.__auDevtoolsFormatter);
        const objects = Array.from({ length: 100000 }, (_, n) => ({ n }));
        const header = entry ? Array.from({ length: 7 }, () => time(() => objects.forEach((o) => entry.header(o)))) : [];
        return { tree, inspect, header };
      }, source);
      console.log(`${fixture.name} many=1000 tree read median ${median(tree).toFixed(2)} ms ${round(tree)}, 100 x inspectAurelia({}) median ${median(inspect).toFixed(2)} ms ${round(inspect)}`);
      if (header.length) console.log(`formatter header on 100000 plain objects median ${median(header).toFixed(2)} ms ${round(header)}`);
      await page.close();
    }
  });
});

test('measure tr cost with the i18n Missing recording off and on', async ({ context }) => {
  test.skip(!process.env.HOOK_MEASURE, 'measurement only');
  test.setTimeout(120000);
  const source = `${fs.readFileSync(HOOK_PATH, 'utf8')}
${fs.readFileSync(PLUGINS_PATH, 'utf8')}`;
  const pages = [
    { name: 'Aurelia 2', url: 'http://localhost:4192/?plugins', version: 2, key: 'forms.title' },
    { name: 'Aurelia 1', url: 'http://localhost:4175/plugin-demo?plugin', version: 1, key: 'greeting' },
  ];
  for (const fixture of pages) {
    const page = await context.newPage();
    await page.goto(fixture.url);
    await waitForAureliaDetection(page, fixture.version);
    await page.waitForFunction(() => !!(window as any).__fixtureI18n);
    const times = await page.evaluate(({ src, key }) => {
      (0, eval)(src);
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const i18n = (window as any).__fixtureI18n;
      const run = () => {
        const start = performance.now();
        for (let i = 0; i < 1000; i++) i18n.tr(key);
        return performance.now() - start;
      };
      const off: number[] = [];
      const on: number[] = [];
      for (let i = 0; i < 7; i++) off.push(run());
      hook.i18nRecord(true);
      const watching = Object.hasOwn(i18n, 'tr');
      for (let i = 0; i < 7; i++) on.push(run());
      hook.i18nRecord(false);
      return { off, on, watching };
    }, { src: source, key: fixture.key });
    expect(times.watching).toBe(true);
    console.log(`${fixture.name} 1000 tr calls: recording off median ${median(times.off).toFixed(2)} ms ${round(times.off)}, on median ${median(times.on).toFixed(2)} ms ${round(times.on)}`);
    await page.close();
  }
});

test('measure Data flow on 1000 components', async ({ context }) => {
  test.skip(!process.env.HOOK_MEASURE, 'measurement only');
  test.setTimeout(300000);
  const source = fs.readFileSync(HOOK_PATH, 'utf8');
  for (const fixture of FIXTURES) {
    const page = await context.newPage();
    await page.goto(`${fixture.url}?many=1000`);
    await waitForAureliaDetection(page, fixture.version);
    await expect(page.locator('last-item')).toBeAttached();
    const runs = await page.evaluate((src) => {
      (0, eval)(src);
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const flatten = (nodes: any[]): any[] => nodes.flatMap((n) => [n, ...flatten(n.children)]);
      const nodes = flatten(hook.getComponentTreeV2().apps);
      return Object.fromEntries(['app', 'many-items'].map((name) => {
        const id = nodes.find((n) => n.name === name).componentId;
        return [name, Array.from({ length: 7 }, () => {
          const start = performance.now();
          hook.getDataFlow(id);
          return performance.now() - start;
        })];
      }));
    }, source);
    for (const [name, times] of Object.entries(runs)) console.log(`${fixture.name} many=1000 Data flow ${name} median ${median(times).toFixed(2)} ms ${round(times)}`);
    await page.close();
  }
});

test.describe('Built page hook in real DevTools', () => {
  test('measure recording cost and Reload and profile', async () => {
    test.skip(!process.env.HOOK_MEASURE, 'measurement only');
    test.setTimeout(600000);
    const { context, port } = await launchWithDevTools();
    try {
      const app = context.pages()[0] ?? (await context.newPage());
      for (let run = 0; run < PROFILE_REPEAT; run++) for (const fixture of RELOAD_REPEAT ? FIXTURES.filter((f) => f.version === 1) : FIXTURES) {
        await app.goto(fixture.url);
        await waitForAureliaDetection(app, fixture.version);
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`)).toBe(true);
        await expect(app.locator('counter .increment').first()).toBeVisible();
        // EXCLUDE_RULES=10 measures with that many exclude rules that match no row
        const excludeRules = Number(process.env.EXCLUDE_RULES ?? 0);
        if (excludeRules) await app.evaluate((n) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setExcludeRules(Array.from({ length: n }, (_, i) => (i % 2 ? { on: 'component', name: `none-${i}` } : { on: 'event', layer: 'events', title: `none-${i}` }))), excludeRules);
        const clicks = (page: Page) => page.evaluate(() => {
          const button = document.querySelector('counter .increment') as HTMLElement;
          const start = performance.now();
          for (let n = 0; n < 500; n++) button.click();
          return performance.now() - start;
        });
        const sevenClicks = async () => {
          const runs: number[] = [];
          for (let i = 0; i < 7; i++) runs.push(await clicks(app));
          return runs;
        };
        const toggle = async (tab: string) => {
          const button = `document.querySelector('#panel-${tab} .record-btn')`;
          const pressed = await panel.eval<string>(`${button}.getAttribute('aria-pressed')`);
          await panel.eval(`(${button}.click(), true)`);
          // a click before the page answered the last one would start a second recording instead of stopping
          await expect.poll(() => panel.eval<string>(`${button}.getAttribute('aria-pressed')`)).not.toBe(pressed);
          await expectOneProfiler(panel, `${fixture.name} run ${run} toggle ${tab}`);
        };
        const showTab = (tab: string) => panel.eval(`([...document.querySelectorAll('[role=tab]')].find((t) => t.textContent.trim() === ${JSON.stringify(tab)}).click(), true)`);
        const idle = await sevenClicks();
        await showTab('Timeline');
        await toggle('timeline');
        const timeline = await sevenClicks();
        await toggle('timeline');
        await showTab('Profiler');
        await toggle('profiler');
        const profiler = await sevenClicks();
        await toggle('profiler');
        const setting = (name: string, on: boolean) => panel.eval(`(document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.applySetting(${JSON.stringify(name)}, ${on}), true)`);
        await setting('performanceTrack', true);
        await toggle('profiler');
        const track = await sevenClicks();
        await toggle('profiler');
        await setting('performanceTrack', false);
        await setting('updateOutline', true);
        await setting('updateHighlight', true);
        const updates = await sevenClicks();
        await setting('updateOutline', false);
        const noOutline = await sevenClicks();
        await setting('updateHighlight', false);
        await showTab('Memory');
        await toggle('memory');
        const creations = await sevenClicks();
        await toggle('memory');
        // the counter click creates nothing, so 20 added users show the cost of a sampled creation
        const addUsers = () => app.evaluate(async () => {
          const button = document.querySelector('.add-user-btn') as HTMLElement;
          const start = performance.now();
          for (let n = 0; n < 20; n++) button.click();
          // Aurelia 1 renders the rows in a microtask
          await new Promise((resolve) => setTimeout(resolve, 0));
          return performance.now() - start;
        });
        const [addIdle, addRecording]: number[][] = [[], []];
        for (let i = 0; i < 3; i++) {
          addIdle.push(await addUsers());
          await toggle('memory');
          addRecording.push(await addUsers());
          await toggle('memory');
        }
        console.log(`${fixture.name} 20 added users median idle ${median(addIdle).toFixed(1)} ${round(addIdle)}, Record creations ${median(addRecording).toFixed(1)} ${round(addRecording)} ms`);
        console.log(`${fixture.name} 500 clicks median idle ${median(idle).toFixed(1)} ${round(idle)}, Timeline ${median(timeline).toFixed(1)} ${round(timeline)}, Profiler ${median(profiler).toFixed(1)} ${round(profiler)}, Profiler and track ${median(track).toFixed(1)} ${round(track)}, Track updates ${median(updates).toFixed(1)} ${round(updates)}, Track updates without outline ${median(noOutline).toFixed(1)} ${round(noOutline)}, Record creations ${median(creations).toFixed(1)} ${round(creations)} ms`);
        // the Profiler counts activities only while its tab is shown
        await showTab('Profiler');
        const reloads: number[] = [];
        for (let i = 0; i < (RELOAD_REPEAT || 5); i++) reloads.push(await reloadAndProfile(panel, `${fixture.name} run ${run} reload ${i}`));
        console.log(`${fixture.name} Reload and profile to first activity median ${median(reloads).toFixed(0)} ms ${round(reloads)}`);
        panel.close();
      }
    } finally {
      await context.close();
    }
  });

  // large-tree-spike bounds: slow when the read median is over 100 ms, the tree over 2 MB or the first rows over 1,000 ms
  test('measure tree read, tree size and Components first rows on 5000 components', async () => {
    test.skip(!process.env.HOOK_MEASURE, 'measurement only');
    test.setTimeout(600000);
    for (const fixture of FIXTURES) {
      const { context, port } = await launchWithDevTools();
      try {
        const app = context.pages()[0] ?? (await context.newPage());
        await app.goto(`${fixture.url}?many=5000`);
        await waitForAureliaDetection(app, fixture.version);
        await expect(app.locator('last-item')).toBeAttached({ timeout: 60000 });
        const start = Date.now();
        const panel = await showPanel(port, 'Aurelia', '/panel.html');
        await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('#panel-components .tree-node')`), { timeout: 60000, intervals: [10] }).toBe(true);
        const firstRows = Date.now() - start;
        const { reads, size } = await app.evaluate(() => {
          const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
          const reads = Array.from({ length: 7 }, () => {
            const begin = performance.now();
            hook.getComponentTreeV2();
            return performance.now() - begin;
          });
          return { reads, size: JSON.stringify(hook.getComponentTreeV2()).length };
        });
        const slow = median(reads) > 100 || size > 2 * 1024 * 1024 || firstRows > 1000;
        console.log(`${fixture.name} many=5000 tree read median ${median(reads).toFixed(2)} ms ${round(reads)}, serialised ${(size / 1048576).toFixed(2)} MB, Components first rows ${firstRows} ms: ${slow ? 'slow' : 'not slow'}`);
        panel.close();
      } finally {
        await context.close();
      }
    }
  });
});

const PANEL_STATE = `(() => {
  const button = document.querySelector('#panel-profiler .record-btn');
  const shell = document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel;
  const panels = [...document.querySelectorAll('#panel-profiler')].map((p) => ({ text: p.querySelector('.record-btn')?.textContent.trim() ?? null, hidden: p.hidden, connected: p.isConnected }));
  return JSON.stringify({ profilers: panels.length, panels, button: !!button, text: button?.textContent.trim() ?? null, fileOnly: shell.fileOnly, detection: shell.status.state, tab: shell.profilerTab && { recording: shell.profilerTab.recording, liveText: shell.profilerTab.liveText, activities: shell.profilerTab.profile?.activities.length ?? null }, notice: shell.status.notice, status: document.querySelector('#panel-profiler [role=status]')?.textContent.trim() ?? null });
})()`;

async function expectOneProfiler(panel: Cdp, step: string): Promise<void> {
  const state = await panel.eval<string>(PANEL_STATE);
  if (PROFILE_REPEAT > 1 || JSON.parse(state).profilers !== 1) console.log(`${step} ${Date.now()} ${state}`);
  expect(JSON.parse(state).profilers, `${step}: ${state}`).toBe(1);
}

async function reloadAndProfile(panel: Cdp, index: string): Promise<number> {
  const record = `document.querySelector('#panel-profiler .record-btn')`;
  await expect.poll(async () => {
    const state = await panel.eval<string>(PANEL_STATE);
    if (RELOAD_REPEAT || !state.includes('"text":"Record"')) console.log(`reload ${index} ${Date.now()} ${state}`);
    return JSON.parse(state).text;
  }, { message: `reload ${index}: the record button never showed Record` }).toBe('Record');
  const start = Date.now();
  await panel.eval(`(document.querySelector('#panel-profiler button[aria-label="Reload and profile"]').click(), true)`);
  await expect.poll(() => panel.eval<string>(`document.querySelector('#panel-profiler [role=status]').textContent`), { timeout: 15000, intervals: [20] }).toMatch(/Recording… \d+ s, [1-9]\d* activit/)
    .catch(async (error) => {
      console.log(`${index} never recorded ${Date.now()} ${await panel.eval<string>(PANEL_STATE)}`);
      throw error;
    });
  const elapsed = Date.now() - start;
  await expectOneProfiler(panel, `${index} recording`);
  await panel.eval(`(${record}.click(), true)`);
  await expectOneProfiler(panel, `${index} stopped`);
  return elapsed;
}
