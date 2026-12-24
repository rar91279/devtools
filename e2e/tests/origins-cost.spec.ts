import fs from 'fs';
import path from 'path';
import { test, expect } from '../helpers/extension-fixture';
import { waitForAureliaDetection } from '../helpers/extension-utils';
import { createOriginsBench, ORIGINS_CASES, ORIGINS_HEAD, originsRow, type OriginsBench } from '../helpers/origins-bench';

// ORIGINS_BENCH=1 prints the cost of Record origins per publish and dispatch and the memory of full logs, for docs/team/record-origins-cost.md. Run it alone on the machine.

const HOOK_PATH = path.join(__dirname, '..', '..', 'dist', 'build', 'hook.js');
const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192/', version: 2 },
  { name: 'Aurelia 1', url: 'http://localhost:4175/', version: 1 },
];

type BenchWindow = typeof window & { __originsBench: OriginsBench };

for (const fixture of FIXTURES) {
  test(`measure Record origins on ${fixture.name}`, async ({ context }) => {
    test.skip(!process.env.ORIGINS_BENCH, 'measurement only');
    test.setTimeout(600000);
    const page = await context.newPage();
    await page.goto(fixture.url);
    await waitForAureliaDetection(page, fixture.version);
    if (fixture.version === 2) await expect(page.locator('store-panel')).toBeAttached();
    await page.evaluate(({ hookSource, benchSource, version }) => {
      (0, eval)(hookSource);
      const all = [...document.querySelectorAll('*')] as any[];
      const store = version === 1
        ? all.find((el) => el.aurelia?.root).aurelia.root.viewModel.store
        : (document.querySelector('store-panel') as any).$au['au:resource:custom-element'].viewModel.store;
      const target = {
        hook: (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__,
        ea: (window as any).__fixtureEa,
        dispatch: () => (version === 1 ? store.dispatch('toggleFilter') : store.dispatch({ type: 'increment' })),
        listen: () => {
          if (version === 1) {
            const subscription = store.state.subscribe(() => undefined);
            return () => subscription.unsubscribe();
          }
          const subscriber = { handleStateChange: () => undefined };
          store.subscribe(subscriber);
          return () => store.unsubscribe(subscriber);
        },
      };
      (window as any).__originsBench = (0, eval)(`(${benchSource})`)(target);
    }, { hookSource: fs.readFileSync(HOOK_PATH, 'utf8'), benchSource: createOriginsBench.toString(), version: fixture.version });

    const rows: string[] = [];
    for (const one of ORIGINS_CASES) rows.push(originsRow(fixture.version, one, await page.evaluate((c) => (window as BenchWindow).__originsBench.time(c), one)));

    const cdp = await context.newCDPSession(page);
    const fill = async (on: boolean) => {
      const logs = await page.evaluate((value) => (window as BenchWindow).__originsBench.fill(value), on);
      await cdp.send('HeapProfiler.collectGarbage');
      return { ...logs, heap: (await cdp.send('Runtime.getHeapUsage')).usedSize };
    };
    const off = await fill(false);
    const on = await fill(true);
    console.log([ORIGINS_HEAD, ...rows, `${fixture.name} full logs: ${JSON.stringify({ off, on })}, heap +${((on.heap - off.heap) / 1024).toFixed(0)} KB`].join('\n'));
    expect([off.messageChars, off.actionChars]).toEqual([0, 0]);
    expect(on.messageChars).toBeGreaterThan(0);
    expect(on.actionChars).toBeGreaterThan(0);
    await page.close();
  });
}
