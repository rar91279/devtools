import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { duration, rankComponents } from '../../src/shared/profile';
import type { ProfileSnapshotV3 } from '../../src/shared/types';

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192/', version: 2 },
  { name: 'Aurelia 1', url: 'http://localhost:4175/', version: 1 },
];

const hook = <T>(app: Page, method: string, ...args: unknown[]): Promise<T> =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

test.describe('Profiler own update time (hook)', () => {
  for (const fixture of FIXTURES) {
    test(`counts the updates inside profile-card's activation once on ${fixture.name}`, async ({ context }) => {
      const app = await context.newPage();
      await app.goto(`${fixture.url}?profile`);
      await waitForAureliaDetection(app, fixture.version);
      await injectHook(app);
      await hook(app, 'startProfiling');
      await app.locator('.profile-card-btn').click();
      await expect(app.locator('ul.profile-card li')).toHaveCount(1000);
      const snap = await hook<ProfileSnapshotV3>(app, 'stopProfiling');
      const isCard = (s: { kind: string; name?: string }) => s.kind === 'activate' && s.name === 'profile-card';
      const activity = snap.activities.find((a) => a.spans.some(isCard))!;
      const act = activity.spans.find(isCard)!;
      const row = rankComponents([activity], false).find((r) => r.componentId === act.componentId)!;
      console.log(`${fixture.name}: activation ${duration(act).toFixed(2)} ms, ownUpdates ${act.ownUpdates?.toFixed(2)} ms, own ${row.own.toFixed(2)} ms, updates ${row.update.toFixed(2)} ms`);
      // Ranked also counts the template rows before the activation; updates the runtime ran after it are not inside it
      const own = activity.spans.filter((s) => s.componentId === act.componentId || s.name === 'profile-card');
      const inside = own.reduce((sum, s) => sum + (s.ownUpdates ?? 0), 0);
      const templates = own.filter((s) => (s.kind === 'compile' || s.kind === 'render') && s.parent === null).reduce((sum, s) => sum + duration(s), 0);
      expect(act.ownUpdates).toBeGreaterThan(0);
      expect(row.update).toBeGreaterThanOrEqual(inside);
      expect(Math.abs(row.own + inside - templates - duration(act))).toBeLessThan(1);
    });

    test(`ranks the child that worked in an update of app before app on ${fixture.name}`, async ({ context }) => {
      const app = await context.newPage();
      await app.goto(`${fixture.url}?profile`);
      await waitForAureliaDetection(app, fixture.version);
      await injectHook(app);
      await hook(app, 'startProfiling');
      await app.locator('.profile-card-btn').click();
      await expect(app.locator('ul.profile-card li')).toHaveCount(1000);
      const snap = await hook<ProfileSnapshotV3>(app, 'stopProfiling');
      const activity = snap.activities.find((a) => a.spans.some((s) => s.kind === 'activate' && s.name === 'profile-card'))!;
      const update = activity.spans.find((s) => s.kind === 'update' && s.name === 'app');
      const ranked = rankComponents([activity], true);
      console.log(`${fixture.name}: activity ${duration(activity).toFixed(2)} ms, ${ranked.map((r) => `${r.name} ${r.total.toFixed(2)}`).join(', ')}`);
      expect(ranked[0].name).toBe('profile-card');
      // Aurelia 1 records no update of app here: the if attaches the card in the click itself
      expect(!!update).toBe(fixture.version === 2);
      if (update) expect(ranked.find((r) => r.name === 'app')!.total).toBeLessThan(duration(update));
      expect(ranked.reduce((sum, r) => sum + r.total, 0)).toBeLessThanOrEqual(duration(activity) + 0.01);
    });

    // MEASURE=1: 500 counter clicks while the Profiler records, median of 7
    test(`measure the recording cost on ${fixture.name}`, async ({ context }) => {
      test.skip(!process.env.MEASURE, 'measurement only');
      const app = await context.newPage();
      await app.goto(fixture.url);
      await waitForAureliaDetection(app, fixture.version);
      await injectHook(app);
      await expect(app.locator('counter .increment').first()).toBeVisible();
      const clicks: number[] = [];
      const stops: number[] = [];
      for (let i = 0; i < 7; i++) {
        await hook(app, 'startProfiling');
        clicks.push(await app.evaluate(() => {
          const button = document.querySelector('counter .increment') as HTMLElement;
          const start = performance.now();
          for (let n = 0; n < 500; n++) button.click();
          return performance.now() - start;
        }));
        stops.push(await app.evaluate(() => {
          const start = performance.now();
          (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.stopProfiling();
          return performance.now() - start;
        }));
      }
      console.log(`${fixture.name} 500 recorded clicks median ${median(clicks).toFixed(1)} ms ${JSON.stringify(clicks.map((r) => +r.toFixed(1)))}`);
      console.log(`${fixture.name} stop median ${median(stops).toFixed(2)} ms ${JSON.stringify(stops.map((r) => +r.toFixed(2)))}`);
    });
  }
});
