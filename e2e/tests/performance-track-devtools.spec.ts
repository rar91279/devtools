import { test, expect, type BrowserContext, type Page } from '@playwright/test';
import { stable } from '../helpers/stable';
import { blockIdePorts, builtVersion, connect, frontend, launchWithDevTools, showPanel, targets, type Cdp } from '../helpers/devtools-cdp';

// Real DevTools path: only devtools.ts re-installs the hook after a reload and applies the stored setting to it,
// and only the real DevTools page holds the lifetime port whose close turns the track off.

const PROD_URL = 'http://localhost:4174/';
const CHECKBOX = `[...document.querySelectorAll('#settings-page label')].find((l) => l.textContent.includes('Show Aurelia in the Performance panel'))?.querySelector('input')`;

const trackState = (app: Page) =>
  app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.configurePerformanceTrack?.() ?? null);

// Installed as an init script so it sees every measure from the first line of the page, before the hook exists
const observeFromStart = (app: Page) =>
  app.addInitScript(() => {
    const w = window as any;
    w.__auPerf = [];
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as PerformanceMeasure[]) {
        if ((e.detail as any)?.devtools?.trackGroup === 'Aurelia') w.__auPerf.push({ name: e.name, track: (e.detail as any).devtools.track });
      }
    }).observe({ type: 'measure' });
  });

const entries = (app: Page): Promise<Array<{ name: string; track: string }>> => app.evaluate(() => (window as any).__auPerf);
const clickIncrement = (app: Page) => app.evaluate(() => (document.querySelector('counter button.increment') as HTMLButtonElement).click());
const announced = (panel: Cdp) => panel.eval<string>(`document.querySelector('[role=status]')?.textContent.trim() ?? ''`);
const toggle = (panel: Cdp) => panel.eval(`(${CHECKBOX}.click(), true)`);
const stored = (panel: Cdp) => panel.eval<string | null>(`localStorage.getItem('au-devtools.performanceTrack')`);

// Counts the calls that set the flag (not the reads) on every hook object the page gets, from its first line
const countApplies = (app: Page) =>
  app.addInitScript(() => {
    const w = window as any;
    w.__auApplies = [];
    const wrap = (v: any) => {
      if (v?.configurePerformanceTrack && !v.__auCounted) {
        const original = v.configurePerformanceTrack;
        v.configurePerformanceTrack = function (...args: unknown[]) {
          if (args.length) w.__auApplies.push(JSON.stringify(args[0]));
          return original.apply(this, args);
        };
        v.__auCounted = true;
      }
      return v;
    };
    let hook = wrap(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__);
    Object.defineProperty(w, '__AURELIA_DEVTOOLS_GLOBAL_HOOK__', { configurable: true, get: () => hook, set: (v) => { hook = wrap(v); } });
  });
const applies = (app: Page): Promise<string[]> => app.evaluate(() => (window as any).__auApplies);

async function openSidebarSettings(port: string): Promise<Cdp> {
  const devtools = await frontend(port);
  await expect.poll(() => devtools.eval<boolean>(`(async () => {
    const SDK = await import('./core/sdk/sdk.js');
    const Common = await import('./core/common/common.js');
    const model = SDK.TargetManager.TargetManager.instance().models(SDK.DOMModel.DOMModel)[0];
    const doc = await model.requestDocument();
    await Common.Revealer.reveal(model.nodeForId(await model.querySelector(doc.id, 'counter')));
    return true;
  })()`)).toBe(true);
  // The extension pane is the one Elements sidebar tab that is not built in
  await expect.poll(() => devtools.eval<number>(`(async () => {
    const Elements = await import('./panels/elements/elements.js');
    const pane = Elements.ElementsPanel.ElementsPanel.instance().sidebarPaneView.tabbedPane();
    const builtIn = ['styles', 'computed', 'elements.layout', 'elements.event-listeners', 'elements.dom-breakpoints', 'elements.dom-properties', 'accessibility.view'];
    const ids = pane.tabIds().filter((id) => !builtIn.includes(id));
    if (ids.length) pane.selectTab(ids[0]);
    return ids.length;
  })()`), { timeout: 10000 }).toBe(1);
  devtools.close();
  let target: { webSocketDebuggerUrl: string } | undefined;
  await expect.poll(async () => (target = (await targets(port)).find((t) => t.url.endsWith('/sidebar.html')))).toBeTruthy();
  const sidebar = await blockIdePorts(await connect(target!.webSocketDebuggerUrl));
  await expect.poll(() => sidebar.eval<boolean>(`!!document.querySelector('sidebar-app')?.$au`), { timeout: 10000 }).toBe(true);
  await sidebar.eval(`(${CHECKBOX} || document.querySelector('button[aria-label="Settings"]').click(), true)`);
  await expect.poll(() => sidebar.eval<boolean>(`!!${CHECKBOX}`)).toBe(true);
  return sidebar;
}

async function openSettings(port: string): Promise<Cdp> {
  const panel = await showPanel(port, 'Aurelia', '/panel.html');
  await expect.poll(() => panel.eval<boolean>(`!!document.querySelector('panel-app')?.$au`), { timeout: 10000 }).toBe(true);
  await panel.eval(`(${CHECKBOX} || document.querySelector('button[aria-label="Settings"]').click(), true)`);
  await expect.poll(() => panel.eval<boolean>(`!!${CHECKBOX}`)).toBe(true);
  return panel;
}

test.describe('Performance track in real DevTools (production build)', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  test('applies on toggle, survives a reload, turns off from the panel and stops when DevTools closes', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await app.goto(PROD_URL);
    await expect(app.locator('counter').first()).toBeVisible();

    const panel = await openSettings(port);
    await expect.poll(() => panel.eval<string[]>(`[...document.querySelectorAll('.settings-about > span')].map((s) => s.textContent.trim())`))
      .toEqual([`Aurelia DevTools ${builtVersion()}`, 'Unofficial fork - original by Aurelia Team', 'Aurelia 2 on this page', 'User guide · Aurelia home page · Aurelia docs']);
    expect(await panel.eval<string[][]>(`[...document.querySelectorAll('.settings-about a')].map((a) => [a.getAttribute('href'), a.target])`)).toEqual([
      ['https://github.com/aurelia/devtools', '_blank'],
      ['https://github.com/aurelia/devtools/blob/main/docs/user-guide.md', '_blank'],
      ['https://aurelia.io', '_blank'],
      ['https://docs.aurelia.io', '_blank'],
    ]);
    await toggle(panel);
    await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: 2 });
    await expect.poll(() => announced(panel)).toBe('Aurelia performance track on');
    expect(await stored(panel)).toBe('true');
    panel.close();

    await observeFromStart(app);
    await app.reload();
    await expect(app.locator('counter').first()).toBeVisible();
    await expect.poll(() => trackState(app), { timeout: 10000 }).toEqual({ enabled: true, version: 2 });

    await clickIncrement(app);
    await expect.poll(async () => (await entries(app)).find((e) => e.track === 'Events')?.name).toBe('click → increment()');
    // Known limit: the first activation runs before devtools.ts evaluates the hook, so it has no entry
    expect((await entries(app)).some((e) => e.name === 'app activate')).toBe(false);

    const again = await openSettings(port);
    await expect.poll(() => again.eval<boolean>(`${CHECKBOX}.checked`)).toBe(true);
    await toggle(again);
    await expect.poll(() => trackState(app)).toEqual({ enabled: false, version: 2 });
    await expect.poll(() => announced(again)).toBe('Aurelia performance track off');
    expect(await stored(again)).toBe('false');
    await app.evaluate(() => ((window as any).__auPerf = []));
    await clickIncrement(app);
    // a check that the track writes nothing while off: give a late entry time to show
    await app.waitForTimeout(200);
    expect(await entries(app)).toEqual([]);

    await toggle(again);
    await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: 2 });
    again.close();

    const devtools = (await targets(port)).find((t) => t.url.startsWith('devtools://')) as unknown as { id: string };
    await fetch(`http://127.0.0.1:${port}/json/close/${devtools.id}`);
    await expect.poll(() => trackState(app), { timeout: 10000 }).toEqual({ enabled: false, version: 2 });

    await app.evaluate(() => ((window as any).__auPerf = []));
    await clickIncrement(app);
    // a check that the track writes nothing while off: give a late entry time to show
    await app.waitForTimeout(200);
    expect(await entries(app)).toEqual([]);
  });

  test('the panel and the sidebar stay in sync and the flag is applied once per hook install', async () => {
    const app: Page = context.pages()[0] ?? (await context.newPage());
    await countApplies(app);
    await app.goto(PROD_URL);
    await expect(app.locator('counter').first()).toBeVisible();

    const sidebar = await openSidebarSettings(port);
    const sidebarChecked = () => sidebar.eval<boolean>(`${CHECKBOX}.checked`);
    expect(await sidebarChecked()).toBe(false);
    const panel = await openSettings(port);
    const panelChecked = () => panel.eval<boolean>(`${CHECKBOX}.checked`);
    await expect.poll(() => trackState(app)).toEqual({ enabled: false, version: 2 });
    await app.evaluate(() => ((window as any).__auApplies = []));

    await toggle(panel);
    await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: 2 });
    await expect.poll(sidebarChecked).toBe(true);
    // The panel sends on toggle and devtools.ts applies the storage change; the sidebar only follows and sends nothing
    await expect.poll(() => applies(app), { timeout: 10000 }).toEqual(['{"enabled":true}', '{"enabled":true}']);
    expect(await stable(() => applies(app), { settle: 500 })).toEqual(['{"enabled":true}', '{"enabled":true}']);

    await toggle(sidebar);
    await expect.poll(() => trackState(app)).toEqual({ enabled: false, version: 2 });
    await expect.poll(panelChecked).toBe(false);
    expect(await stored(panel)).toBe('false');

    await toggle(panel);
    await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: 2 });
    await expect.poll(sidebarChecked).toBe(true);

    await app.reload();
    await expect(app.locator('counter').first()).toBeVisible();
    await expect.poll(() => trackState(app), { timeout: 10000 }).toEqual({ enabled: true, version: 2 });
    // Navigation and a reconnecting surface may both re-apply the stored value; headless Chrome often sees both
    await expect.poll(async () => (await applies(app)).length, { timeout: 10000 }).toBeGreaterThan(0);
    const afterReload = await stable(() => applies(app), { settle: 1000 });
    expect(afterReload.length).toBeGreaterThan(0);
    expect(new Set(afterReload)).toEqual(new Set(['{"enabled":true}']));
    expect(await sidebarChecked()).toBe(true);
    expect(await panelChecked()).toBe(true);
    panel.close();
    sidebar.close();
  });
});

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192/', version: 2, routerHook: 'user-detail loading', request: 'GET /users/1.json' },
  { name: 'Aurelia 1', url: 'http://localhost:4175/', version: 1, routerHook: 'user-detail activate', request: 'GET /api/users/1' },
];

test.describe('Profiler spans on the Performance track in real DevTools', () => {
  let context: BrowserContext;
  let port: string;

  test.beforeEach(async () => {
    ({ context, port } = await launchWithDevTools());
  });

  test.afterEach(async () => {
    await context.close();
  });

  for (const fixture of FIXTURES) {
    test(`writes the user-detail router hook and request while the Profiler records on ${fixture.name}`, async () => {
      const app: Page = context.pages()[0] ?? (await context.newPage());
      await app.goto(fixture.url);
      await expect(app.locator('counter').first()).toBeVisible();
      const panel = await openSettings(port);
      await toggle(panel);
      await expect.poll(() => trackState(app)).toEqual({ enabled: true, version: fixture.version });
      panel.close();
      await app.evaluate(() => {
        const w = window as any;
        w.__auPerf = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as PerformanceMeasure[]) {
            const devtools = (e.detail as any)?.devtools;
            if (devtools?.trackGroup === 'Aurelia') w.__auPerf.push({ name: e.name, track: devtools.track, properties: Object.fromEntries(devtools.properties) });
          }
        }).observe({ type: 'measure' });
      });
      const hook = (method: string) => app.evaluate((m) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](), method);

      await hook('startProfiling');
      await app.locator('a.nav-user').click();
      await expect(app.locator('p.user-detail')).toHaveText('User 1');
      await expect.poll(async () => (await entries(app)).find((e) => e.track === 'Requests')).toMatchObject({
        name: fixture.request,
        properties: { method: 'GET', status: '200', 'started by': fixture.routerHook, read: expect.stringMatching(/^\d+\.\d ms$/) },
      });
      expect(await entries(app)).toContainEqual(expect.objectContaining({ name: fixture.routerHook, track: 'Router' }));
      await hook('stopProfiling');

      await app.evaluate(() => ((window as any).__auPerf = []));
      await app.locator('a.nav-about').click();
      await expect(app).toHaveURL(/\/about$/);
      await app.locator('a.nav-user').click();
      await expect(app.locator('p.user-detail')).toHaveText('User 1');
      await expect.poll(async () => (await entries(app)).some((e) => e.track === 'Router')).toBe(true);
      const after = await entries(app);
      expect(after.filter((e) => e.track === 'Requests' || (e.track === 'Router' && e.name === fixture.routerHook))).toEqual([]);
    });
  }
});
