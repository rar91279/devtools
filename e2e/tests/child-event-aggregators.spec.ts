import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

const V2 = 'http://localhost:4173/';
const V1 = 'http://localhost:4175/';

const hook = (app: Page, method: string, ...args: unknown[]) =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

async function openApp(context: BrowserContext, url: string) {
  const app = await context.newPage();
  await app.goto(url);
  await waitForAureliaDetection(app);
  await injectHook(app);
  await expect(app.locator('service-scope .scope-ping')).toBeVisible();
  return app;
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

test.describe('Child event aggregators (hook)', () => {
  // MEASURE=1: the snapshot read on ?stress and the cost of 500 counter publishes while the Messaging log records
  test('measure the snapshot read and the recording cost', async ({ context }) => {
    test.skip(!process.env.MEASURE, 'measurement only');
    const app = await openApp(context, `${V2}?stress`);
    const reads: number[] = [];
    for (let i = 0; i < 7; i++) {
      reads.push(await app.evaluate(() => {
        const start = performance.now();
        (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMessagingSnapshot();
        return performance.now() - start;
      }));
    }
    await hook(app, 'configureMessageLog', { recording: true });
    const clicks: number[] = [];
    for (let i = 0; i < 7; i++) {
      clicks.push(await app.evaluate(() => {
        const button = document.querySelector('counter .increment') as HTMLElement;
        const start = performance.now();
        for (let n = 0; n < 500; n++) button.click();
        return performance.now() - start;
      }));
      await hook(app, 'clearMessageLog');
    }
    console.log(`snapshot read median ${median(reads).toFixed(2)} ms ${JSON.stringify(reads.map((r) => +r.toFixed(2)))}`);
    console.log(`500 recorded clicks median ${median(clicks).toFixed(1)} ms ${JSON.stringify(clicks.map((r) => +r.toFixed(1)))}`);
  });
});
