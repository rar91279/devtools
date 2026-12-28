import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { misplaced, sectionIndents } from '../helpers/indent';
import { clickInPage } from '../helpers/panel-bridge';

// The flag-only cost of the patches when not recording (AC3) is a unit test: tests/hook-timeline.spec.ts, "flag-only cost".

const ALL = ['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins'];

async function openApp(context: BrowserContext) {
  const app = await context.newPage();
  await app.goto('/');
  await waitForAureliaDetection(app);
  await injectHook(app);
  return app;
}

// Same bridge as panel-highlight: hook calls run on the real fixture page and pushed batches come back to the panel
async function openBridgedPanel(context: BrowserContext, extensionId: string, width = 1280) {
  const app = await openApp(context);
  const panel = await context.newPage();
  await panel.setViewportSize({ width, height: 720 });
  await panel.exposeFunction('__hookCall', (method: string, args: unknown[]) =>
    app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args }));
  await app.exposeFunction('__forwardBatch', (batch: { events: unknown[]; dropped: number }) =>
    panel.evaluate((b) => (window as any).__vm?.onHookEvents(b.events, b.dropped), batch));
  await app.evaluate(() => {
    window.addEventListener('message', (e) => {
      if (e.data?.source === 'aurelia-devtools-hook') void (window as any).__forwardBatch(e.data);
    });
    (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
  });

  await panel.goto(`chrome-extension://${extensionId}/panel.html`);
  await panel.waitForSelector('panel-app', { timeout: 10000 });
  await panel.evaluate(() => {
    const w = window as any;
    const vm = (document.querySelector('panel-app') as any).$au['au:resource:custom-element'].viewModel;
    const call = (method: string) => (...args: unknown[]) => w.__hookCall(method, args);
    w.__vm = vm;
    Object.assign(vm.debugHost, {
      getComponentTreeV2: call('getComponentTreeV2'),
      watchComponent: async () => false,
      unwatchComponent: async () => true,
      revealInElements: async () => true,
      highlight: async () => true,
      configureTimeline: call('configureTimeline'),
      getTimeline: call('getTimeline'),
      clearTimeline: call('clearTimeline'),
      selectComponentByKey: async () => undefined,
    });
    vm.status.state = 'detected';
  });
  await panel.waitForSelector('timeline-tab', { state: 'attached' });
  // Below 480px the tab bar collapses into a menu, so the tab is selected through the view model
  await panel.evaluate(() => ((window as any).__vm.activeTab = 'timeline'));
  return { app, panel };
}

// Clicks in the page itself: Playwright clicks on a background page wait for frames that never come
const clickIncrement = (app: Page, times = 1) =>
  app.evaluate((n) => {
    const button = document.querySelector('counter button.increment') as HTMLButtonElement;
    for (let i = 0; i < n; i++) button.click();
  }, times);

const timelinePanel = (panel: Page) => panel.locator('#panel-timeline');
const rows = (app: Page): Promise<any[]> => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline().rows);

test.describe('Timeline tab', () => {
  test('AC1: record, clear, filter and the six layer toggles are reachable by role', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    // This bridge has no getApps, which tells the panel that the page has a store
    await panel.evaluate(() => ((window as any).__vm.hasStore = true));
    const tab = timelinePanel(panel);
    await expect(tab.getByRole('button', { name: 'Record', exact: true })).toHaveAttribute('aria-pressed', 'false');
    await expect(tab.getByRole('button', { name: 'Clear timeline' })).toBeVisible();
    await expect(tab.getByRole('searchbox', { name: 'Filter events' })).toBeVisible();
    const layers = tab.getByRole('toolbar', { name: 'Types' });
    await expect(layers.getByRole('button')).toHaveText(['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings', 'Store']);
    for (const name of ['DOM events', 'Messages', 'Navigation', 'Errors', 'Warnings', 'Store']) {
      await expect(layers.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
    }
    await expect(tab.locator('.timeline-count')).toHaveCount(0);
    const record = tab.locator('button.record-btn');
    await expect(record).toHaveText('Record');
    await record.click();
    await expect(record).toHaveText('Stop');
    await expect(record).toHaveAttribute('aria-pressed', 'true');
    await record.click();
    await expect(record).toHaveText('Record');
    await app.close();
    await panel.close();
  });

  test('a layer list saved before Warnings existed keeps Warnings on and its own choice', async ({ context, extensionId }) => {
    await context.addInitScript(() => {
      if (location.protocol === 'chrome-extension:' && !localStorage.getItem('au-devtools.timeline.layers-off')) {
        localStorage.setItem('au-devtools.timeline.layers', JSON.stringify(['events', 'navigation', 'errors']));
      }
    });
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const layers = timelinePanel(panel).getByRole('toolbar', { name: 'Types' });
    await expect(layers.getByRole('button', { name: 'Warnings', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(layers.getByRole('button', { name: 'Messages', exact: true })).toHaveAttribute('aria-pressed', 'false');
    expect(await panel.evaluate(() => [localStorage.getItem('au-devtools.timeline.layers-off'), localStorage.getItem('au-devtools.timeline.layers')])).toEqual(['["event-bus"]', null]);
    await app.close();
    await panel.close();
  });

  test('Warn twice gives one Warnings row ending in (2 times), with its count, app frame, stack and component', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const tab = timelinePanel(panel);
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await expect(tab.locator('button.record-btn')).toHaveText('Stop');
    await app.evaluate(() => (document.querySelector('button.warn-btn') as HTMLButtonElement).click());
    const warnings = tab.locator('.timeline-row.layer-warnings');
    await expect(warnings).toHaveCount(1);
    await expect(warnings.locator('.timeline-title')).toHaveText('Fixture warning: check (2 times)');
    await expect(warnings.locator('.timeline-tag')).toHaveText('Warning');
    await expect(warnings.locator('.timeline-component')).toHaveText('app');
    await warnings.click();
    await expect(tab.getByRole('region', { name: 'Details' })).not.toContainText('Printed');
    await expect(tab.getByRole('region', { name: 'Details' }).locator('.timeline-component-link')).toHaveText('Select in Components');
    await expect(tab.getByRole('button', { name: /^Open \S+:\d+ in Sources$/ })).toBeVisible();
    await expect(tab.locator('ol.stack-trace')).toContainText('warnTwice');
    await panel.locator('#tab-problems').click();
    await expect(panel.locator('#panel-problems .problem-main')).toHaveText(['Fixture warning: check (2 times)']);
    await app.close();
    await panel.close();
  });

  test('AC2: a counter click is recorded with its component on the production build', async ({ context }) => {
    const app = await openApp(context);
    await app.evaluate((layers) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: true, layers, bufferSize: 500 }), ALL);
    await app.locator('counter button.increment').first().click();

    await expect.poll(async () => (await rows(app)).some((r) => r.layer === 'events' && r.title === 'click' && r.componentName === 'counter')).toBe(true);
    const all = await rows(app);
    const click = all.find((r) => r.layer === 'events' && r.title === 'click')!;
    expect(click.detail.target).toBe('button.increment');
    const ids = await app.evaluate(() => {
      const h = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const out: string[] = [];
      const visit = (nodes: any[]) => nodes.forEach((n) => (out.push(n.componentId), visit(n.children)));
      visit(h.getComponentTreeV2().apps);
      return out;
    });
    expect(ids).toContain(click.componentId);
    expect(all.some((r) => r.layer === 'event-bus' && r.title === 'counter:changed')).toBe(true);
    await app.close();
  });

  test('a click.dispatch on a store button is recorded as an events row', async ({ context }) => {
    const app = await openApp(context);
    await app.evaluate((layers) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: true, layers, bufferSize: 500 }), ALL);
    await app.locator('.store-add-btn').click();
    await expect.poll(async () => (await rows(app)).find((r) => r.detail?.target === 'button.store-add-btn')).toMatchObject({
      layer: 'events',
      title: 'click',
      componentName: 'store-panel',
    });
    await app.close();
  });

  test('AC2: the panel row shows the click, its detail and links to the component', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const tab = timelinePanel(panel);
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await expect(tab.getByRole('button', { name: 'Stop', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await clickIncrement(app);

    const option = tab.getByRole('option', { name: /DOM events, click → increment\(\), counter, <?[\d.,]+ ms$/ }).first();
    await expect(option).toBeVisible();
    await option.click();
    const detail = tab.getByRole('region', { name: 'Details' });
    await expect(detail).toContainText('type');
    await expect(detail).toContainText('button.increment');
    await expect(detail.locator('.detail-name')).toHaveText('click → increment()');
    await expect(detail.locator('dl.facts dt').filter({ hasText: 'Handler' })).toHaveCount(0);
    await expect(detail).toContainText('isTrusted');
    expect(misplaced(await panel.evaluate(sectionIndents('#panel-timeline')))).toEqual([]);

    await detail.getByRole('button', { name: 'Select in Components' }).click();
    await expect(panel.getByRole('tab', { name: 'Components' })).toHaveAttribute('aria-selected', 'true');
    const treeitem = panel.getByRole('treeitem', { name: /counter/ }).first();
    await expect(treeitem).toHaveAttribute('aria-selected', 'true');
    await expect(treeitem).toBeFocused();
    await app.close();
    await panel.close();
  });

  test('AC3: patches reach prototypes through instances, not globals', async ({ context }) => {
    const app = await openApp(context);
    await app.evaluate((layers) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: true, layers }), ALL);
    expect(await app.evaluate(() => (window as any).ListenerBinding)).toBeUndefined();
    expect(await app.evaluate(() => EventTarget.prototype.addEventListener.toString())).toContain('[native code]');
    expect(await app.evaluate(() => 'startInteractionRecording' in (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__)).toBe(false);
    await app.close();
  });

  test('AC4: the hook buffer defaults to 500, clamps to 50 and drops the oldest events', async ({ context }) => {
    const app = await openApp(context);
    const hook = (method: string, ...args: unknown[]) =>
      app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });
    expect(await hook('configureTimeline')).toEqual({ recording: false, layers: ALL, bufferSize: 500 });
    expect(await hook('configureTimeline', { recording: true, layers: ['events'], bufferSize: 10 }))
      .toEqual({ recording: true, layers: ['events'], bufferSize: 50 });
    await clickIncrement(app, 60);
    const snapshot = await hook('getTimeline');
    expect(snapshot.rows).toHaveLength(50);
    expect(snapshot.dropped).toBe(10);
    expect(snapshot.rows[0].seq).toBe(11);
    expect(snapshot.rows.at(-1).seq).toBe(60);
    await app.close();
  });

  test('AC1: filter, layer toggles and clear work on recorded fixture events', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const tab = timelinePanel(panel);
    const options = tab.getByRole('option');
    await expect(tab.getByRole('button', { name: 'Clear timeline' })).toBeDisabled();
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await clickIncrement(app);
    await expect(tab.getByRole('option', { name: /DOM events, click → increment\(\), counter, <?[\d.,]+ ms$/ })).toHaveCount(1);
    await expect(tab.getByRole('option', { name: /Messages, counter:changed/ })).toHaveCount(1);

    const filter = tab.getByRole('searchbox', { name: 'Filter events' });
    await filter.fill('chang');
    await expect(options).toHaveCount(1);
    await expect(options.first()).toHaveAccessibleName(/counter:changed/);
    await filter.fill('nothing-matches');
    await expect(tab.getByText('No events of the selected types match "nothing-matches".')).toBeVisible();
    await tab.getByRole('button', { name: 'Clear filter' }).click();
    await expect(filter).toHaveValue('');

    const busChip = tab.getByRole('toolbar', { name: 'Types' }).getByRole('button', { name: /^Messages/ });
    await busChip.click();
    await expect(busChip).toHaveAttribute('aria-pressed', 'false');
    await expect(tab.getByRole('option', { name: /Messages,/ })).toHaveCount(0);
    await expect(tab.getByRole('option', { name: /DOM events, click → increment\(\), counter, <?[\d.,]+ ms$/ })).toHaveCount(1);
    await expect.poll(() => app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().layers)).not.toContain('event-bus');

    await tab.getByRole('button', { name: 'Clear timeline' }).click();
    await expect(options).toHaveCount(0);
    await expect(tab.getByRole('button', { name: 'Stop', exact: true })).toHaveAttribute('aria-pressed', 'true');
    expect(await rows(app)).toHaveLength(0);
    expect(await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline().recording)).toBe(true);
    await app.close();
    await panel.close();
  });

  test('names a click after its handler, says when it threw, and the filter finds the handler', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const tab = timelinePanel(panel);
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await clickIncrement(app);
    await clickInPage(app, '.throw-btn');
    const names = tab.locator('.timeline-row.layer-events .timeline-title');
    await expect(names).toHaveText(['click → throwError(): handler threw', 'click → increment()']);

    // no row has this text in its type, component or target
    await tab.getByRole('searchbox', { name: 'Filter events' }).fill('throwerror(');
    await expect(names).toHaveText(['click → throwError(): handler threw']);
    await app.close();
    await panel.close();
  });

  test('chip counts follow the text filter and the duration column has a header', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const tab = timelinePanel(panel);
    const layers = tab.getByRole('toolbar', { name: 'Types' });
    await expect(tab.locator('.timeline-header .timeline-duration')).toHaveText('Duration');
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await clickIncrement(app, 3);
    await expect(tab.getByRole('option', { name: /DOM events, click → increment\(\), counter/ })).toHaveCount(3);
    const eventsChip = layers.getByRole('button', { name: /^DOM events/ });
    await expect(layers.getByRole('button', { name: /^Messages/ })).toHaveText(/^Messages [1-9]/);

    await tab.getByRole('searchbox', { name: 'Filter events' }).fill('click');
    await expect(tab.getByRole('option')).toHaveCount(3);
    await expect(eventsChip).toHaveText('DOM events 3');
    const brackets = (pseudo: string) => eventsChip.locator('.chip-count').evaluate((el, name) => getComputedStyle(el, name).content, pseudo);
    expect([await brackets('::before'), await brackets('::after')]).toEqual(['"(" / ""', '")" / ""']);
    await expect(eventsChip).toHaveAttribute('title', /3 shown with the current filter$/);
    await expect(layers.getByRole('button', { name: /^Messages/ })).toHaveText('Messages');
    await app.close();
    await panel.close();
  });

  test('the .* toggle filters by regular expression and an invalid pattern hides nothing', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const tab = timelinePanel(panel);
    const options = tab.getByRole('option');
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await clickIncrement(app);
    await expect(tab.getByRole('option', { name: /Messages, counter:changed/ })).toHaveCount(1);
    const total = await options.count();

    const filter = tab.getByRole('searchbox', { name: 'Filter events' });
    const toggle = tab.getByRole('button', { name: 'Use regular expression' });
    await filter.fill('^click$|changed');
    await expect(options).toHaveCount(0);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(options).toHaveCount(2);
    await filter.fill('click(');
    await expect(filter).toHaveAttribute('aria-invalid', 'true');
    await expect(filter).toHaveAttribute('title', 'Invalid regular expression');
    await expect(options).toHaveCount(total);
    expect(await panel.evaluate(() => localStorage.getItem('au-devtools.filter-regex.timeline'))).toBe('true');
    await app.close();
    await panel.close();
  });

  test('AC4: the panel caps its list and shows the dropped notice', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    await panel.evaluate(() => (window as any).__vm.applySetting('bufferSize', 50));
    const tab = timelinePanel(panel);
    await tab.getByRole('toolbar', { name: 'Types' }).getByRole('button', { name: 'Messages', exact: true }).click();
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await clickIncrement(app, 60);
    await expect(tab.getByText('Showing the last 50 events. Older ones were dropped.')).toBeVisible();
    await expect(tab.getByRole('button', { name: 'Change limit' })).toBeVisible();
    await app.close();
    await panel.close();
  });

  test('newest row on top: new rows keep the scrolled-down view in place and "Show N new" goes back to the top', async ({ context, extensionId }) => {
    const { app, panel } = await openBridgedPanel(context, extensionId);
    const tab = timelinePanel(panel);
    const list = tab.locator('.timeline-list');
    await tab.getByRole('toolbar', { name: 'Types' }).getByRole('button', { name: 'Messages', exact: true }).click();
    await tab.getByRole('button', { name: 'Record', exact: true }).click();
    await clickIncrement(app, 60);
    await expect.poll(() => tab.getByRole('option').count()).toBeGreaterThanOrEqual(60);

    await list.evaluate((el) => (el.scrollTop = 300));
    const topRowAt300 = () => list.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return (document.elementFromPoint(box.left + 40, box.top + 60) as HTMLElement).closest('[role=option]')!.id;
    });
    const before = await topRowAt300();
    await clickIncrement(app, 3);
    const pill = tab.getByRole('button', { name: 'Show 3 new events' });
    await expect(pill).toBeVisible();
    expect(await topRowAt300()).toBe(before);
    const [pillBox, listBox] = [await pill.boundingBox(), await list.boundingBox()];
    expect(pillBox!.y - listBox!.y).toBeLessThan(listBox!.height / 2);

    const newestId = (await rows(app)).at(-1).id;
    await pill.click();
    await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBe(0);
    await expect(tab.getByRole('option').first()).toHaveAttribute('id', new RegExp(`${newestId}$`));
    await app.close();
    await panel.close();
  });

  test('navigation: the Home and About links each record a start and end row', async ({ context }) => {
    const app = await openApp(context);
    await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: true, layers: ['navigation'], bufferSize: 500 }));
    await app.locator('a.nav-about').click();
    await expect(app).toHaveURL(/\/about$/);
    await app.locator('a.nav-home').click();
    await expect(app).toHaveURL(/\/$/);
    await expect.poll(async () => (await rows(app)).filter((r) => r.title.startsWith('Navigated to')).length).toBe(2);
    await app.close();
  });

  test('a stored lifecycle layer is ignored and adding a user records no activate row', async ({ context }) => {
    const app = await openApp(context);
    const config = await app.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.configureTimeline({ recording: true, layers: ['lifecycle', 'event-bus'] }));
    expect(config.layers).toEqual(['event-bus']);
    await app.getByRole('button', { name: 'Add User' }).click();
    await expect(app.locator('user-card')).not.toHaveCount(0);
    expect((await rows(app)).filter((r) => r.title === 'activate')).toEqual([]);
    await app.close();
  });

  for (const width of [600, 400, 380]) {
    test(`narrow layout at ${width}px has no horizontal scroll`, async ({ context, extensionId }) => {
      const { app, panel } = await openBridgedPanel(context, extensionId, width);
      const tab = timelinePanel(panel);
      const toolbar = tab.locator('.timeline-toolbar');
      await expect(toolbar.getByText('Record', { exact: true })).toBeVisible();
      await expect(toolbar.getByText('Clear', { exact: true })).toBeVisible();
      await tab.getByRole('button', { name: 'Record', exact: true }).click();
      await expect(toolbar.getByText('Stop', { exact: true })).toBeVisible();
      await clickIncrement(app);
      const option = tab.getByRole('option', { name: /DOM events, click → increment\(\), counter, <?[\d.,]+ ms$/ }).first();
      await expect(option).toBeVisible();
      await option.click();

      const list = await tab.locator('.timeline-list').boundingBox();
      const detail = await tab.getByRole('region', { name: 'Details' }).boundingBox();
      expect(detail!.y).toBeGreaterThanOrEqual(list!.y + list!.height - 1);
      if (width === 380) {
        await expect(option.locator('.timeline-component')).toBeHidden();
        const time = option.locator('.timeline-time');
        const full = await time.getAttribute('title');
        await expect(option.locator('.timeline-time-short')).toHaveText(full!.slice(6));
        await expect(option.locator('.timeline-time-full')).toBeHidden();
      }
      const overflow = await tab.locator('.timeline-tab').evaluate((el) => el.scrollWidth <= el.clientWidth);
      expect(overflow).toBe(true);
      await app.close();
      await panel.close();
    });
  }
});
