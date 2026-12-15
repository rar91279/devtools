import type { Page } from '@playwright/test';
import { test } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192/', version: 2 },
  { name: 'Aurelia 1', url: 'http://localhost:4175/', version: 1 },
];

const hook = <T>(app: Page, method: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

test.describe('Profiler requests on the track (hook)', () => {
  for (const fixture of FIXTURES) {
    // MEASURE=1: 500 counter clicks while the Profiler records, with and without the Performance track, median of 7
    test(`measure the recording cost on ${fixture.name}`, async ({ context }) => {
      test.skip(!process.env.MEASURE, 'measurement only');
      const app = await context.newPage();
      await app.goto(fixture.url);
      await waitForAureliaDetection(app, fixture.version);
      await injectHook(app);
      await app.locator('counter .increment').first().waitFor();
      for (const trackOn of [false, true]) {
        await hook(app, 'configurePerformanceTrack', { enabled: trackOn });
        const clicks: number[] = [];
        for (let i = 0; i < 7; i++) {
          await hook(app, 'startProfiling');
          clicks.push(await app.evaluate(() => {
            const button = document.querySelector('counter .increment') as HTMLElement;
            const start = performance.now();
            for (let n = 0; n < 500; n++) button.click();
            return performance.now() - start;
          }));
          await hook(app, 'stopProfiling');
        }
        console.log(`${fixture.name} track ${trackOn ? 'on' : 'off'}: 500 recorded clicks median ${median(clicks).toFixed(1)} ms ${JSON.stringify(clicks.map((r) => +r.toFixed(1)))}`);
      }
    });
  }
});
