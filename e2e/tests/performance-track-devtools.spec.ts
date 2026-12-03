import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { launchWithDevTools, showPanel, targets } from '../helpers/devtools-cdp';

// Real DevTools path: only devtools.ts re-installs the hook after a reload and applies the stored setting to it,
// and only the real DevTools page holds the lifetime port whose close turns the track off.

const PROD_URL = 'http://localhost:4174/';
const CHECKBOX = `[...document.querySelectorAll('[role=dialog] label')].find((l) => l.textContent.includes('Show Aurelia in the Performance panel'))?.querySelector('input')`;

const trackState = (app: Page) =>
  app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.configurePerformanceTrack?.() ?? null);

const observe = (app: Page) =>
  app.evaluate(() => {
    const w = window as any;
    w.__auPerf = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceMeasure[]) {
        if ((e.detail as any)?.devtools?.trackGroup === 'Aurelia') w.__auPerf.push({ name: e.name, track: (e.detail as any).devtools.track });
      }
    }).observe({ type: 'measure', buffered: true });
  });

const entries = (app: Page): Promise<Array<{ name: string; track: string }>> => app.evaluate(() => (window as any).__auPerf);
const clickIncrement = (app: Page) => app.evaluate(() => (document.querySelector('counter button.increment') as HTMLButtonElement).click());

test.describe('Performance track in real DevTools (production build)', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('survives a reload of the inspected page and stops when DevTools closes', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('counter').first()).toBeVisible();

    const panel = await showPanel(port, 'Aurelia', '/panel.html');
    await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 10000 }).toBe(true);
    await panel.eval(`(document.querySelector('button[aria-label="Settings"]').click(), true)`);
    await expect.poll(() => panel.eval<boolean>(`!!${CHECKBOX}`)).toBe(true);
    await panel.eval(`(${CHECKBOX}.click(), true)`);
    await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: 2 });
    expect(await panel.eval<string>(`localStorage.getItem('au-devtools.performanceTrack')`)).toBe('true');
    panel.close();

    await app.reload();
    await observe(app);
    await expect(app.locator('counter').first()).toBeVisible();
    await expect.poll(() => trackState(app), { timeout: 10000 }).toEqual({ enabled: true, version: 2 });

    await clickIncrement(app);
    await expect.poll(async () => (await entries(app)).find((e) => e.track === 'Events')?.name).toBe('click → increment()');
    // Known limit: the first activation runs before devtools.ts evaluates the hook, so it has no entry
    expect((await entries(app)).some((e) => e.name === 'app activate')).toBe(false);

    const devtools = (await targets(port)).find((t) => t.url.startsWith('devtools://')) as unknown as { id: string };
    await fetch(`http://127.0.0.1:${port}/json/close/${devtools.id}`);
    await expect.poll(() => trackState(app), { timeout: 10000 }).toEqual({ enabled: false, version: 2 });

    await app.evaluate(() => ((window as any).__auPerf = []));
    await clickIncrement(app);
    await app.waitForTimeout(200);
    expect(await entries(app)).toEqual([]);
  });
});
