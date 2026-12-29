import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { clickInPage, openBridgedPanel } from '../helpers/panel-bridge';

const PROD_URL = 'http://localhost:4174/';
const SETTING = 'Track updates';
const PLUS = 'counter button.increment';

interface Flash { componentId: string; name: string; count: number; className: string; rect: { x: number; y: number; width: number; height: number } }

const hook = (app: Page, method: string, ...args: unknown[]) =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });
const flashes = (app: Page): Promise<Flash[]> => hook(app, 'getUpdateFlashes') as Promise<Flash[]>;
const counterRect = (app: Page) =>
  app.evaluate(() => {
    const r = document.querySelector('counter')!.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  });
const counterHostState = (app: Page) =>
  app.evaluate(() => {
    const el = document.querySelector('counter') as HTMLElement;
    return { className: el.className, style: el.getAttribute('style'), attributes: [...el.attributes].map((a) => `${a.name}=${a.value}`) };
  });

/** Resolves after the page drew its next frame, which is when the hook would draw a box for the updates before it */
const nextFrame = (app: Page) => app.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

async function openApp(context: BrowserContext, url = '/') {
  const app = await context.newPage();
  await app.goto(url);
  await waitForAureliaDetection(app);
  await injectHook(app);
  return app;
}

async function expectCounterFlash(app: Page) {
  expect(await hook(app, 'enableUpdateHighlight', true)).toEqual({ enabled: true, status: 'ok' });
  await clickInPage(app, PLUS);
  // Main Counter binds value two-way, so app's binding writes back too
  await expect.poll(async () => (await flashes(app)).map((f) => f.name).sort()).toEqual(['app', 'counter']);
  const flash = (await flashes(app)).find((f) => f.name === 'counter')!;
  const host = await counterRect(app);
  for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(flash.rect[key] - host[key])).toBeLessThanOrEqual(1);
  const names = Object.fromEntries((await hook(app, 'getComponentTreeV2') as any).apps.flatMap(function walk(n: any): [string, string][] {
    return [[n.componentId, n.name], ...n.children.flatMap(walk)];
  }));
  const counted = Object.keys(await hook(app, 'getUpdateCounts') as Record<string, number>).map((id) => names[id]);
  expect(counted.sort()).toEqual(['app', 'counter']);
  await expect.poll(() => flashes(app)).toEqual([]);
}

const settingsCheckbox = async (page: Page) => {
  await page.getByRole('button', { name: 'Settings' }).click();
  return page.getByRole('region', { name: 'Settings' }).getByRole('checkbox', { name: SETTING });
};

const counterRow = (panel: Page) => panel.locator('[role=treeitem]').filter({ has: panel.locator('.node-name', { hasText: /^counter$/ }) }).first();

test.describe('Update highlighting', () => {
  test('a counter click flashes counter only, on its host rect, for about 600 ms', async ({ context }) => {
    const app = await openApp(context);
    await expectCounterFlash(app);
    await app.close();
  });

  test('a modal dialog that opens later gets the flashes above it', async ({ context }) => {
    const app = await openApp(context);
    await hook(app, 'enableUpdateHighlight', true);
    await clickInPage(app, PLUS);
    await expect.poll(async () => (await flashes(app)).length).toBeGreaterThan(0);
    await app.evaluate(() => {
      const w = window as any;
      w.__shown = 0;
      document.querySelector('au-devtools-updates')!.addEventListener('beforetoggle', (event) => {
        if ((event as ToggleEvent).newState === 'open') w.__shown++;
      });
      document.body.appendChild(document.createElement('dialog')).showModal();
    });
    const shown = () => app.evaluate(() => (window as any).__shown as number);
    await clickInPage(app, PLUS);
    await expect.poll(shown).toBe(1);
    await clickInPage(app, PLUS);
    await nextFrame(app);
    expect(await shown()).toBe(1);
    expect(await app.evaluate(() => {
      const host = document.querySelector('au-devtools-updates')!;
      return [host.parentElement!.localName, host.matches(':popover-open')];
    })).toEqual(['html', true]);
    await app.close();
  });

  test('works on the production (mangled) build', async ({ context }) => {
    const app = await openApp(context, PROD_URL);
    await expectCounterFlash(app);
    await app.close();
  });

  test('enabling on an idle page and toggling an if adds no flash and no count', async ({ context }) => {
    const app = await openApp(context);
    await hook(app, 'enableUpdateHighlight', true);
    // The fixture starts with the panel shown: hide it, then show it again
    await clickInPage(app, 'button.toggle-panel-btn');
    await app.waitForSelector('toggled-panel', { state: 'detached' });
    await clickInPage(app, 'button.toggle-panel-btn');
    await app.waitForSelector('toggled-panel', { state: 'attached' });
    await nextFrame(app);
    expect(await flashes(app)).toEqual([]);
    expect(await hook(app, 'getUpdateCounts')).toEqual({});
    await app.close();
  });

  test('with the setting off a click draws nothing and adds no host element', async ({ context }) => {
    const app = await openApp(context);
    await clickInPage(app, PLUS);
    await nextFrame(app);
    expect(await flashes(app)).toEqual([]);
    expect(await app.locator('au-devtools-updates').count()).toBe(0);
    await app.close();
  });

  test('the settings dialog shows the checkbox with its hint and shortcut', async ({ context, extensionId }) => {
    const page = await context.newPage();
    await page.goto(`chrome-extension://${extensionId}/panel.html`);
    await page.waitForSelector('panel-app', { timeout: 10000 });
    const checkbox = await settingsCheckbox(page);
    await expect(checkbox).not.toBeChecked();
    await expect(checkbox).toHaveAttribute('aria-keyshortcuts', 'Alt+U');
    await expect(checkbox).toHaveAccessibleDescription(/^Counts updates in the tree/);
    const boxes = page.getByRole('region', { name: 'Settings' }).getByRole('checkbox');
    await expect(boxes.nth(1)).toHaveAccessibleName('Highlight on hover');
    const outline = boxes.nth(8);
    await expect(boxes.nth(7)).toHaveAccessibleName(SETTING);
    await expect(outline).toHaveAccessibleName('Outline updates on the page');
    await expect(outline).not.toBeChecked();
    await expect(outline).toBeDisabled();
    await expect(outline).toHaveAccessibleDescription('Outlines a component on the page when it updates.');
    await page.close();
  });

  test('tree counts, single-click on the badge, and Clear counts', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    await panel.waitForSelector('[role=tree][aria-label=Components] [role=treeitem]');
    const before = await counterHostState(app);
    await expect(panel.getByRole('button', { name: 'Clear counts' })).toHaveCount(0);
    const checkbox = await settingsCheckbox(panel);
    await checkbox.check();
    await panel.keyboard.press('Escape');
    await expect.poll(() => hook(app, 'getUpdateCounts')).toEqual({});

    const clear = panel.getByRole('button', { name: 'Clear counts' });
    await expect(clear).toHaveAttribute('aria-disabled', 'true');
    const row = counterRow(panel);
    await clickInPage(app, PLUS);
    // Each click updates three counter bindings: the value text, its doubled title and counter-badge's count
    await expect(row.locator('.node-kind.count')).toHaveText('3 updates');
    await clickInPage(app, PLUS);
    await expect(row.locator('.node-kind.count')).toHaveText('6 updates');
    await expect(row).toHaveAttribute('aria-label', /updated 6 times/);

    await row.locator('.node-kind.count').click();
    await expect(row).toHaveAttribute('aria-selected', 'true');
    await expect(row.locator('.node-kind.count')).toHaveText('6 updates');

    await expect(clear).not.toHaveAttribute('aria-disabled', 'true');
    await clear.click();
    await expect(panel.locator('.node-kind.count')).toHaveCount(0);
    expect(await hook(app, 'getUpdateCounts')).toEqual({});
    await expect(clear).toHaveAttribute('aria-disabled', 'true');
    expect(await counterHostState(app)).toEqual(before);
    await app.close();
    await panel.close();
  });
});

const FIXTURES = [
  { name: 'Aurelia 2', url: 'http://localhost:4192/', version: 2 as const },
  { name: 'Aurelia 1', url: 'http://localhost:4175/', version: 1 as const },
];
const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

async function openFixture(context: BrowserContext, fixture: (typeof FIXTURES)[number]) {
  const app = await context.newPage();
  await app.goto(fixture.url);
  await waitForAureliaDetection(app, fixture.version);
  await injectHook(app);
  await expect(app.locator(PLUS).first()).toBeVisible();
  return app;
}

test('Aurelia 1: a plain repeat row added while tracking counts its updates on the component around it', async ({ context }) => {
  const app = await context.newPage();
  await app.goto('http://localhost:4175/?stress');
  await waitForAureliaDetection(app, 1);
  await injectHook(app);
  await expect(app.locator('last-item')).toBeAttached();
  expect(await hook(app, 'enableUpdateHighlight', true)).toMatchObject({ enabled: true });
  await clickInPage(app, '.add-plain-row-btn');
  await clickInPage(app, '.add-plain-row-btn');
  await expect(app.locator('.plain-rows li')).toHaveCount(2);
  const appId = (await hook(app, 'getComponentTreeV2') as any).apps[0].componentId;
  const before = ((await hook(app, 'getUpdateCounts')) as Record<string, number>)[appId] ?? 0;
  await clickInPage(app, '.rename-plain-rows-btn');
  await expect.poll(async () => ((await hook(app, 'getUpdateCounts')) as Record<string, number>)[appId] ?? 0).toBe(before + 2);
  await app.close();
});

test.describe('Update rate outline', () => {
  for (const fixture of FIXTURES) {
    test(`12 quick counter clicks make the counter flash hotter on ${fixture.name}`, async ({ context }) => {
      const app = await openFixture(context, fixture);
      expect(await hook(app, 'enableUpdateHighlight', true)).toMatchObject({ enabled: true });
      // a click per task: Aurelia 1 batches the writes of clicks in one task into one update
      await app.evaluate(async (selector) => {
        const button = document.querySelector(selector) as HTMLElement;
        for (let n = 0; n < 12; n++) {
          button.click();
          await new Promise((resolve) => setTimeout(resolve));
        }
      }, PLUS);
      await expect.poll(async () => (await flashes(app)).find((f) => f.name === 'counter')?.className).toBe('box hotter');
      await app.close();
    });

    test(`sort:updates lists counter first after 5 clicks on ${fixture.name}`, async ({ context, extensionId }) => {
      const { app, panel } = await openBridgedPanel(context, extensionId, { url: fixture.url, version: fixture.version });
      await panel.waitForSelector('[role=tree][aria-label=Components] [role=treeitem]');
      const checkbox = await settingsCheckbox(panel);
      await checkbox.check();
      await panel.keyboard.press('Escape');
      await expect.poll(() => hook(app, 'getUpdateCounts')).toEqual({});
      for (let n = 0; n < 5; n++) await clickInPage(app, PLUS);
      await expect(counterRow(panel).locator('.node-kind.count')).toHaveText(/^\d+ updates$/);
      await panel.locator('components-tab .tree-search input').fill('sort:updates');
      const rows = panel.locator('[role=tree][aria-label=Components] [role=treeitem]');
      await expect(rows.first().locator('.node-name')).toHaveText('counter');
      await expect(rows.first()).toHaveAttribute('aria-level', '1');
      await expect(panel.getByText(/No components match/)).toHaveCount(0);
      await app.close();
      await panel.close();
    });

    test(`Updates track entry carries the old and new count on ${fixture.name}`, async ({ context }) => {
      const app = await openFixture(context, fixture);
      await app.evaluate(() => {
        const w = window as any;
        w.__auPerf = [];
        new PerformanceObserver((list) => {
          for (const e of list.getEntries() as PerformanceMeasure[]) w.__auPerf.push({ name: e.name, detail: e.detail });
        }).observe({ type: 'measure' });
      });
      await hook(app, 'configurePerformanceTrack', { enabled: true });
      expect(await hook(app, 'enableUpdateHighlight', true)).toMatchObject({ enabled: true });
      const updates = () => app.evaluate(() => ((window as any).__auPerf as Array<{ name: string; detail: any }>).filter((e) => e.detail?.devtools?.track === 'Updates' && e.name.startsWith('counter ×')));
      // the first write since tracking started takes its old value from the page
      await clickInPage(app, PLUS);
      await expect.poll(async () => (await updates()).length).toBeGreaterThan(0);
      const entry = (await updates()).at(-1)!;
      const properties = Object.fromEntries(entry.detail.devtools.properties as [string, string][]);
      expect(properties.component).toBe('counter');
      expect(Object.values(properties).some((v) => /^\d+ → \d+$/.test(v))).toBe(true);
      await hook(app, 'configurePerformanceTrack', { enabled: false });
      await app.close();
    });

    test(`a cleared number field has no old value, and its text goes from 3 to NaN on ${fixture.name}`, async ({ context }) => {
      const app = await context.newPage();
      await app.goto(`${fixture.url}number?number`);
      await waitForAureliaDetection(app, fixture.version);
      await injectHook(app);
      await expect(app.locator('.amount-text')).toHaveText('3');
      expect(await hook(app, 'enableUpdateHighlight', true)).toMatchObject({ enabled: true });
      await app.locator('.amount').fill('');
      await expect(app.locator('.amount-text')).toHaveText('NaN');
      const updates = await app.evaluate(() => {
        const devtools = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const nodes = (list: any[]): any[] => list.flatMap((n) => [n, ...nodes(n.children)]);
        const id = nodes(devtools.getComponentTreeV2().apps).find((n) => n.name === 'number-page').componentId;
        return devtools.getRecentUpdates(id).updates.map(({ target, previous, value }: any) => [target, previous ?? null, value]);
      });
      expect(updates).toContainEqual(['text', '3', 'NaN']);
      expect(updates).toContainEqual(['input.valueAsNumber', null, 'NaN']);
      expect(updates).not.toContainEqual([expect.anything(), 'NaN', 'NaN']);
      await app.close();
    });

    test(`outline labels show the write time while the Profiler records on ${fixture.name}`, async ({ context }) => {
      const app = await openFixture(context, fixture);
      // the outline lives in a closed shadow root: open it for the test before the host is made
      await app.evaluate(() => {
        const attach = Element.prototype.attachShadow;
        Element.prototype.attachShadow = function (init) {
          return attach.call(this, { ...init, mode: 'open' });
        };
      });
      expect(await hook(app, 'enableUpdateHighlight', true)).toMatchObject({ enabled: true });
      await hook(app, 'startProfiling');
      await clickInPage(app, PLUS);
      const labels = () => app.evaluate(() => [...(document.querySelector('au-devtools-updates')?.shadowRoot?.querySelectorAll('.label') ?? [])].map((l) => l.textContent ?? ''));
      await expect.poll(async () => (await labels()).some((l) => /^counter ×\d+( · (?!0\.0 )\d+\.\d ms)?$/.test(l))).toBe(true);
      await hook(app, 'stopProfiling');
      await app.close();
    });

    // MEASURE=1: 500 counter clicks with Track updates on, each followed by its flash frame; median of 7
    test(`measure the update-flash cost on ${fixture.name}`, async ({ context }) => {
      test.skip(!process.env.MEASURE, 'measurement only');
      const app = await openFixture(context, fixture);
      const draws: number[] = [];
      for (let i = 0; i < 7; i++) {
        await hook(app, 'enableUpdateHighlight', true);
        draws.push(await app.evaluate(async (selector) => {
          const frames: FrameRequestCallback[] = [];
          const orig = window.requestAnimationFrame;
          window.requestAnimationFrame = (fn) => frames.push(fn);
          const tick = () => new Promise((resolve) => {
            const channel = new MessageChannel();
            channel.port1.onmessage = resolve;
            channel.port2.postMessage(0);
          });
          const button = document.querySelector(selector) as HTMLElement;
          let spent = 0;
          for (let n = 0; n < 500; n++) {
            button.click();
            await tick();
            const start = performance.now();
            for (const fn of frames.splice(0)) fn(start);
            spent += performance.now() - start;
          }
          window.requestAnimationFrame = orig;
          return spent;
        }, PLUS));
        await hook(app, 'enableUpdateHighlight', false);
      }
      console.log(`${fixture.name} 500 flash frames median ${median(draws).toFixed(1)} ms ${JSON.stringify(draws.map((r) => +r.toFixed(1)))}`);
      await app.close();
    });
  }
});
