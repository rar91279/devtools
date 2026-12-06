import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { LeakReport } from '../../src/shared/types';

// The hook's leak check against real Aurelia 2 with a CDP garbage collection in place of queryObjects.
// Steps, reasons and restore rules are unit tests: tests/hook-leaks.spec.ts.

const hookCall = <T>(page: Page, method: string, ...args: unknown[]): Promise<T> =>
  page.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

async function check(page: Page, roundTrip: () => Promise<void>): Promise<LeakReport> {
  const cdp = await page.context().newCDPSession(page);
  expect(await hookCall(page, 'startLeakCheck')).toEqual({ step: 'first-trip' });
  await roundTrip();
  expect(await hookCall(page, 'nextLeakCheck')).toEqual({ step: 'second-trip' });
  await roundTrip();
  await cdp.send('HeapProfiler.collectGarbage');
  return hookCall<LeakReport>(page, 'finishLeakCheck', true);
}

test.describe('Leak check hook on Aurelia 2', () => {
  test('finds the leaky panel with its listener and subscription and restores the wrappers', async ({ context }) => {
    const app = await context.newPage();
    await app.goto('http://localhost:4173/?leak');
    await waitForAureliaDetection(app);
    await injectHook(app);
    await expect(app.locator('.leaky-panel')).toBeVisible();
    const toggleTwice = async () => {
      await app.click('.toggle-leaky');
      await expect(app.locator('.leaky-panel')).toHaveCount(0);
      await app.click('.toggle-leaky');
      await expect(app.locator('.leaky-panel')).toBeVisible();
    };
    const report = await check(app, toggleTwice);
    expect(report.gc).toBe('full');
    expect(report.leaked).toEqual([
      expect.objectContaining({
        name: 'leaky-panel',
        count: 1,
        reasons: [
          { kind: 'listener', target: 'window', type: 'resize', hook: 'attached' },
          { kind: 'message', channel: 'leaky:ping', hook: 'binding' },
        ],
      }),
    ]);
    expect(report.after!.messageSubscribers! - report.before!.messageSubscribers!).toBe(1);
    expect(await app.evaluate(() => EventTarget.prototype.addEventListener.toString().includes('[native code]'))).toBe(true);
    expect(await app.evaluate(() => window.setInterval.toString().includes('[native code]'))).toBe(true);
  });

  test('reports nothing for the cached toggled panel and a route round trip', async ({ context }) => {
    const app = await context.newPage();
    await app.goto('http://localhost:4173/');
    await waitForAureliaDetection(app);
    await injectHook(app);
    const report = await check(app, async () => {
      await app.click('.toggle-panel-btn');
      await app.click('.toggle-panel-btn');
      await hookCall(app, 'routerLoad', 'users/1');
      await expect(app.locator('p.user-detail')).toHaveText('User 1');
      await app.evaluate(() => history.back());
      await expect(app.locator('.home-page')).toBeVisible();
    });
    expect(report.leaked).toEqual([]);
  });
});
