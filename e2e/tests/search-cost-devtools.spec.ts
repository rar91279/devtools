import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, type Cdp } from '../helpers/devtools-cdp';

// Repeating one Components search on 1,000 components in one real DevTools panel stays as fast as the first.
// Time is the search's own work up to layout, not the next frame, so frame timing does not blur it.
// SEARCH_COST_MEASURE=1 also prints the baseline numbers and the heap snapshot growth by constructor.

const TAB = `document.querySelector('panel-app').$au['au:resource:custom-element'].viewModel.componentsTab`;

const SEARCH = (text: string) => `(async () => {
  const tab = ${TAB};
  const start = performance.now();
  tab.filter = ${JSON.stringify(text)};
  await Promise.resolve();
  void document.querySelector('#component-tree').getBoundingClientRect();
  const took = performance.now() - start;
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve)));
  return took;
})()`;

async function series(panel: Cdp, count: number): Promise<number[]> {
  const times: number[] = [];
  for (let i = 0; i < count; i++) {
    times.push(await panel.eval<number>(SEARCH('user')));
    await panel.eval<number>(SEARCH(''));
  }
  return times;
}

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4173' },
  { name: 'Aurelia 1', url: 'http://localhost:4175' },
];

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function heapCounts(panel: Cdp): Promise<Map<string, number>> {
  await panel.send('HeapProfiler.enable');
  await panel.send('HeapProfiler.collectGarbage');
  let json = '';
  panel.on('HeapProfiler.addHeapSnapshotChunk', ({ chunk }) => (json += chunk));
  await panel.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false });
  const snapshot = JSON.parse(json);
  const fields: string[] = snapshot.snapshot.meta.node_fields;
  const width = fields.length;
  const nameAt = fields.indexOf('name');
  const counts = new Map<string, number>();
  for (let i = 0; i < snapshot.nodes.length; i += width) {
    const name = snapshot.strings[snapshot.nodes[i + nameAt]];
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  return counts;
}

async function heapUsed(panel: Cdp): Promise<number> {
  await panel.send('HeapProfiler.collectGarbage');
  return (await panel.send('Runtime.getHeapUsage')).result.usedSize;
}

for (const fixture of FIXTURES) test.describe(`${fixture.name}: Components search cost in real DevTools`, () => {
  let context: BrowserContext;
  let port: string;
  let app: Page;
  let panel: Cdp;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
    app = context.pages()[0] ?? (await context.newPage());
    await app.goto(`${fixture.url}/?many=1000`);
    await expect(app.locator('last-item')).toBeAttached();
    panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<number>(`${TAB}?.componentTreeCount ?? 0`), { timeout: 15000 }).toBeGreaterThan(1000);
  });

  test.afterEach(async () => {
    panel.close();
    await context.close();
  });

  test('Seven searches: the last ones stay as fast as the first ones, all well under the old cost', async () => {
    const times = await series(panel, 7);
    expect(await panel.eval<number>(`(${TAB}.filter = 'user', ${TAB}.treeView.matchCount)`)).toBeGreaterThan(0);
    const shown = times.map(Math.round).join(', ');
    expect(median(times.slice(4)), shown).toBeLessThanOrEqual(median(times.slice(0, 3)) * 2 + 10);
    expect(median(times), shown).toBeLessThan(60);
  });

  test('measure: sort:updates with counts on every row', async () => {
    test.skip(!process.env.SEARCH_COST_MEASURE);
    await panel.eval(`(() => {
      const tab = ${TAB};
      tab.shell.updateHighlight = true;
      tab.applyCounts(Object.fromEntries([...tab.parents.keys()].map((id, i) => [id, (i % 17) + 1])), []);
      return true;
    })()`);
    for (const query of ['sort:updates', 'is:updated']) {
      for (let run = 1; run <= 3; run++) {
        const times: number[] = [];
        for (let i = 0; i < 7; i++) {
          times.push(await panel.eval<number>(SEARCH(query)));
          await panel.eval<number>(SEARCH(''));
        }
        console.log(`${query} run ${run}: median ${median(times).toFixed(1)} ms`, times.map(Math.round).join(', '));
      }
    }
  });

  test('measure: series, single search, heap growth', async () => {
    test.skip(!process.env.SEARCH_COST_MEASURE);
    test.setTimeout(600000);
    for (let run = 1; run <= 3; run++) console.log(`series ${run}:`, (await series(panel, 7)).map(Math.round).join(', '));
    const singles = (await series(panel, 9)).slice(2);
    console.log('single user search, median of 7:', Math.round(median(singles)));

    await series(panel, 1);
    const after1 = await heapCounts(panel);
    await series(panel, 6);
    const after7 = await heapCounts(panel);
    const grown = [...after7].map(([name, n]) => [name, n - (after1.get(name) ?? 0)] as const).filter(([, d]) => d > 50).sort((a, b) => b[1] - a[1]).slice(0, 20);
    console.log('grown after 6 more searches:', JSON.stringify(grown));
    await series(panel, 43);
    console.log('heap used after 50+ searches (MB):', ((await heapUsed(panel)) / 1e6).toFixed(2));
  });
});
