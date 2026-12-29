import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';

const PROD_URL = 'http://localhost:4174/';
const SETTING = 'Show Aurelia in the Performance panel';

interface Entry {
  name: string;
  start: number;
  end: number;
  detail: { devtools?: { dataType: string; trackGroup: string; track: string; color: string; tooltipText: string; properties: [string, string][] } } | null;
}

// Entries are cleared as soon as they are created, so only an observer installed before acting sees them
const observe = (app: Page) =>
  app.evaluate(() => {
    const w = window as any;
    w.__auPerf = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceMeasure[]) w.__auPerf.push({ name: e.name, start: e.startTime, end: e.startTime + e.duration, detail: e.detail });
    }).observe({ type: 'measure' });
  });

const aureliaEntries = (app: Page): Promise<Entry[]> =>
  app.evaluate(() => ((window as any).__auPerf as Entry[]).filter((e) => e.detail?.devtools?.trackGroup === 'Aurelia'));

const hook = (app: Page, method: string, ...args: unknown[]) =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

// Clicks in the page itself: Playwright clicks on a background page wait for frames that never come
const clickInPage = (app: Page, selector: string, times = 1) =>
  app.evaluate(({ s, n }) => {
    const el = document.querySelector(s) as HTMLElement;
    for (let i = 0; i < n; i++) el.click();
  }, { s: selector, n: times });

async function openApp(context: BrowserContext) {
  const app = await context.newPage();
  await app.goto(PROD_URL);
  await waitForAureliaDetection(app);
  await injectHook(app);
  await observe(app);
  return app;
}

async function openTrackedApp(context: BrowserContext) {
  const app = await openApp(context);
  expect(await hook(app, 'configurePerformanceTrack', { enabled: true })).toEqual({ enabled: true, version: 2 });
  return app;
}

async function openBridgedPanel(context: BrowserContext, extensionId: string) {
  const app = await openApp(context);
  const panel = await context.newPage();
  await panel.exposeFunction('__hookCall', (method: string, args: unknown[]) =>
    app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args }));
  await panel.goto(`chrome-extension://${extensionId}/panel.html`);
  await panel.waitForSelector('panel-app', { timeout: 10000 });
  await panel.evaluate(() => {
    const w = window as any;
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    vm.debugHost.configurePerformanceTrack = (...args: unknown[]) => w.__hookCall('configurePerformanceTrack', args);
  });
  return { app, panel };
}

const settingsCheckbox = async (page: Page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  return page.getByRole('region', { name: 'Settings' }).getByRole('checkbox', { name: SETTING });
};

test.describe('Performance track', () => {
  for (const surface of ['panel.html', 'sidebar.html']) {
    test(`the setting is visible and off by default in ${surface}`, async ({ context, extensionId }) => {
      const page = await context.newPage();
      await page.goto(`chrome-extension://${extensionId}/${surface}`);
      await page.waitForSelector(surface === 'panel.html' ? 'panel-app' : 'sidebar-app', { timeout: 10000 });
      const checkbox = await settingsCheckbox(page);
      await expect(checkbox).toBeVisible();
      await expect(checkbox).not.toBeChecked();
      await expect(checkbox).toHaveAccessibleDescription(/Show custom tracks/);
      const boxes = page.getByRole('region', { name: 'Settings' }).getByRole('checkbox');
      const tree = ['Hide template controllers (if, repeat, with…)', 'Hide custom attributes', 'Hide framework elements (router-view, au-viewport, au-compose, au-slot)', 'Hide components whose name matches', 'Show hidden (cached) components'];
      const AGENTS = 'Let AI agents change the app';
      const recording = ['Track updates', 'Outline updates on the page', SETTING];
      const order = surface === 'panel.html'
        ? ['Follow Elements selection', 'Highlight on hover', ...tree, ...recording, 'Record where actions and messages come from', AGENTS]
        : ['Follow Elements selection', 'Highlight on hover', ...recording, AGENTS];
      await expect(boxes).toHaveCount(order.length);
      for (const [i, name] of order.entries()) await expect(boxes.nth(i)).toHaveAccessibleName(name);
      await expect(page.getByRole('region', { name: 'Settings' }).locator('.setting-help')).toHaveCount(0);
      await page.close();
    });
  }

  test('toggling the checkbox in the panel enables the hook', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const checkbox = await settingsCheckbox(panel);
    await checkbox.check();
    await expect.poll(() => hook(app, 'configurePerformanceTrack')).toEqual({ enabled: true, version: 2 });
    await expect(checkbox).toBeChecked();
    expect(await panel.evaluate(() => localStorage.getItem('au-devtools.performanceTrack'))).toBe('true');
    await clickInPage(app, 'counter button.increment');
    await expect.poll(async () => (await aureliaEntries(app)).map((e) => e.name)).toContain('click → increment()');
    await app.close();
    await panel.close();
  });

  test('a counter click gives an Events entry and a zero-width Messages entry', async ({ context }) => {
    const app = await openTrackedApp(context);
    await clickInPage(app, 'counter button.increment');
    await expect.poll(async () => (await aureliaEntries(app)).length).toBeGreaterThanOrEqual(2);
    const entries = await aureliaEntries(app);
    const click = entries.find((e) => e.name === 'click → increment()')!;
    expect(click.detail!.devtools).toMatchObject({ dataType: 'track-entry', trackGroup: 'Aurelia', track: 'Events', color: 'primary' });
    expect(click.end).toBeGreaterThanOrEqual(click.start);
    const clickProps = Object.fromEntries(click.detail!.devtools!.properties);
    expect(clickProps).toMatchObject({ handler: 'increment()', component: 'counter' });
    expect(clickProps.target).toBeTruthy();
    expect(click.detail!.devtools!.tooltipText).toBe(`click on ${clickProps.target}`);
    const message = entries.find((e) => e.name === 'counter:changed')!;
    expect(message.detail!.devtools).toMatchObject({ track: 'Messages', color: 'tertiary-light' });
    expect(Object.fromEntries(message.detail!.devtools!.properties)).toMatchObject({ channel: 'counter:changed', subscribers: expect.stringMatching(/^\d+$/) });
    expect(message.end).toBe(message.start);
    for (const e of entries) {
      for (const [, value] of e.detail!.devtools!.properties) expect(typeof value).toBe('string');
    }
    await app.close();
  });

  test('navigating to /about gives a Router entry and component entries', async ({ context }) => {
    const app = await openTrackedApp(context);
    await clickInPage(app, 'a.nav-about');
    await expect.poll(async () => (await aureliaEntries(app)).map((e) => e.name)).toEqual(expect.arrayContaining(['/about', 'about-page activate', 'home-page deactivate']));
    const entries = await aureliaEntries(app);
    const router = entries.find((e) => e.name === '/about')!;
    expect(router.detail!.devtools).toMatchObject({ track: 'Router', color: 'secondary' });
    expect(Object.fromEntries(router.detail!.devtools!.properties)).toMatchObject({ result: 'end', instructions: expect.stringContaining('about') });
    const activate = entries.find((e) => e.name === 'about-page activate')!;
    expect(activate.detail!.devtools).toMatchObject({ track: 'Components', color: 'primary-dark' });
    expect(Object.fromEntries(activate.detail!.devtools!.properties)).toMatchObject({ component: 'about-page', hook: 'activate', id: expect.stringMatching(/^aui-\d+$/) });
    expect(entries.find((e) => e.name === 'home-page deactivate')!.detail!.devtools).toMatchObject({ track: 'Components', color: 'primary-light' });
    await app.close();
  });

  test('the failing route gives an error-coloured entry ending with ✕', async ({ context }) => {
    const app = await openTrackedApp(context);
    await hook(app, 'routerLoad', '/users/fail');
    await expect.poll(async () => (await aureliaEntries(app)).find((e) => e.detail!.devtools!.track === 'Router')?.name).toBe('/users/fail ✕');
    const entry = (await aureliaEntries(app)).find((e) => e.detail!.devtools!.track === 'Router')!;
    expect(entry.detail!.devtools!.color).toBe('error');
    await app.close();
  });

  test('Store increment gives a Store entry with no state', async ({ context }) => {
    const app = await openTrackedApp(context);
    await clickInPage(app, '.store-increment-btn');
    await expect.poll(async () => (await aureliaEntries(app)).find((e) => e.detail!.devtools!.track === 'Store')?.name).toBe('increment');
    const entry = (await aureliaEntries(app)).find((e) => e.detail!.devtools!.track === 'Store')!;
    expect(entry.detail!.devtools!.color).toBe('tertiary');
    expect(entry.detail!.devtools!.properties).toEqual([['store', 'default'], ['action', 'increment']]);
    await expect.poll(async () => (await aureliaEntries(app)).find((e) => e.detail!.devtools!.track === 'Events')?.name).toBe('click → dispatch increment');
    await app.close();
  });

  test('measures are cleared at once', async ({ context }) => {
    const app = await openTrackedApp(context);
    await clickInPage(app, 'counter button.increment', 50);
    await expect.poll(async () => (await aureliaEntries(app)).filter((e) => e.name === 'click → increment()').length).toBe(50);
    const kept = await app.evaluate(() =>
      (performance.getEntriesByType('measure') as PerformanceMeasure[]).filter((e) => (e.detail as any)?.devtools?.trackGroup === 'Aurelia').length);
    expect(kept).toBe(0);
    await app.close();
  });

  test('with the setting off the observer sees no Aurelia entry', async ({ context }) => {
    const app = await openApp(context);
    expect(await hook(app, 'configurePerformanceTrack')).toEqual({ enabled: false, version: 2 });
    await clickInPage(app, 'counter button.increment');
    await clickInPage(app, '.store-increment-btn');
    await clickInPage(app, 'a.nav-about');
    await expect.poll(() => app.evaluate(() => location.pathname)).toBe('/about');
    expect(await aureliaEntries(app)).toEqual([]);
    await app.close();
  });
});
