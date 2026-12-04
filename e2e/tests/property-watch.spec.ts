import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { openBridgedPanel, clickInPage } from '../helpers/panel-bridge';
import type { BrowserContext, Page } from '@playwright/test';

async function setup(page: Page, url: string) {
  await page.goto(url);
  await waitForAureliaDetection(page);
  await injectHook(page);
  return page.evaluate(() => {
    const w = window as any;
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.setStreaming(true);
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => {
      (ids[n.name] ??= []).push(n.componentId);
      visit(n.children);
    });
    visit(hook.getComponentTreeV2().apps);
    w.__vmOf = (id: string) => hook.getComponentHost(id).$au['au:resource:custom-element'].viewModel;
    return ids;
  });
}

const subsCount = (page: Page, id: string, prop: string) =>
  page.evaluate(([i, p]) => (window as any).__vmOf(i).$observers[p].subs.count, [id, prop]);

const setWatch = (page: Page, id: string, prop: string, state: { log: boolean; break: boolean }) =>
  page.evaluate(([i, p, s]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setPropertyWatch(i, p, s), [id, prop, state] as const);

for (const [build, url] of [['default build', 'http://localhost:4173/'], ['production build', 'http://localhost:4174/']]) {
  test.describe(`Property watch hook contract (${build})`, () => {
    test('a watch adds one subscriber to the observer and off removes it', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      const before = await subsCount(page, counterId, 'value');

      expect(await setWatch(page, counterId, 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(await setWatch(page, counterId, 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before + 1);

      expect(await setWatch(page, counterId, 'value', { log: false, break: false })).toEqual({ log: false, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before);
    });

    test('switching from Watch to Break keeps exactly one subscriber', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      const before = await subsCount(page, counterId, 'value');

      await setWatch(page, counterId, 'value', { log: true, break: false });
      expect(await setWatch(page, counterId, 'value', { log: false, break: true })).toEqual({ log: false, break: true });
      expect(await subsCount(page, counterId, 'value')).toBe(before + 1);
      expect(await setWatch(page, counterId, 'value', { log: false, break: false })).toEqual({ log: false, break: false });
      expect(await subsCount(page, counterId, 'value')).toBe(before);
    });

    test('an unobserved field is reported and left a data property', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];

      expect(await setWatch(page, counterId, 'note', { log: true, break: false })).toEqual({ error: 'note is not observed yet' });
      const descriptor = await page.evaluate((id) => {
        const d = Object.getOwnPropertyDescriptor((window as any).__vmOf(id), 'note');
        return { data: !!d && 'value' in d, getter: typeof d?.get };
      }, counterId);
      expect(descriptor).toEqual({ data: true, getter: 'undefined' });
    });

    test('snapshot rows carry the watch fields', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const counterId = ids.counter[0];
      await setWatch(page, counterId, 'value', { log: true, break: false });

      const rows = await page.evaluate(() => {
        const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const info = hook.getCustomElementInfo(document.querySelector('counter'), false).customElementInfo;
        const pick = (r: any) => ({ name: r.name, watchable: r.watchable, watch: r.watch, watchReason: r.watchReason });
        return [...info.bindables, ...info.properties].map(pick);
      });
      expect(rows).toContainEqual({ name: 'value', watchable: true, watch: { log: true, break: false }, watchReason: undefined });
      expect(rows).toContainEqual({
        name: 'note',
        watchable: false,
        watch: null,
        watchReason: 'note is not observed yet. Watch works once a binding reads it or it is @observable.',
      });
    });

    test('a detached component releases its watch', async ({ context }) => {
      const page = await context.newPage();
      const ids = await setup(page, url);
      const panelId = ids['toggled-panel'][0];
      await page.evaluate((id) => { (window as any).__panelVm = (window as any).__vmOf(id); }, panelId);

      expect(await setWatch(page, panelId, 'title', { log: true, break: false })).toEqual({ log: true, break: false });
      await page.click('.toggle-panel-btn');

      await expect.poll(() => page.evaluate(() => (window as any).__panelVm.$observers.title.subs.count), { timeout: 1000, intervals: [25] }).toBe(0);
      expect(await setWatch(page, panelId, 'title', { log: true, break: false })).toEqual({ error: 'Component is detached' });

      const logs: string[] = [];
      page.on('console', (m) => logs.push(m.text()));
      await page.evaluate(() => { (window as any).__panelVm.title = 'written after detach'; });
      await page.waitForTimeout(200);
      expect(logs.filter((l) => l.includes('[Aurelia DevTools]'))).toEqual([]);
    });
  });
}

const treeIds = (app: Page) =>
  app.evaluate(() => {
    const ids: Record<string, string[]> = {};
    const visit = (nodes: any[]) => nodes.forEach((n) => ((ids[n.name] ??= []).push(n.componentId), visit(n.children)));
    visit((window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2().apps);
    return ids;
  });

async function openPanel(context: BrowserContext, extensionId: string) {
  const { app, panel } = await openBridgedPanel(context, extensionId);
  await panel.evaluate(() => {
    const w = window as any;
    w.__vm.debugHost.selectComponentByKey = (key: string) =>
      w.__hookCall('getComponentByKey', [key]).then((info: unknown) => w.__vm.onElementPicked(info ? { customElementInfo: info, customAttributesInfo: [] } : null));
  });
  await panel.waitForSelector('[role=tree][aria-label=Components] [role=treeitem]');
  return { app, panel, ids: await treeIds(app) };
}

async function openSidebar(context: BrowserContext, extensionId: string, width: number) {
  const app = await context.newPage();
  await app.goto('/');
  await waitForAureliaDetection(app);
  await injectHook(app);
  const sidebar = await context.newPage();
  await sidebar.setViewportSize({ width, height: 600 });
  await sidebar.exposeFunction('__evalOnApp', (code: string) => app.evaluate((c) => (0, eval)(c), code).catch(() => undefined));
  await sidebar.goto(`chrome-extension://${extensionId}/sidebar.html`);
  await sidebar.waitForSelector('sidebar-app', { timeout: 10000 });
  await sidebar.evaluate(() => {
    const w = window as any;
    w.__vm = (document.querySelector('sidebar-app') as any).$au['au:resource:custom-element'].viewModel;
    w.chrome.devtools = {
      inspectedWindow: { eval: (code: string, cb?: (r: unknown) => void) => void w.__evalOnApp(code).then((r: unknown) => cb?.(r)) },
    };
    w.__vm.detectionState = 'detected';
  });
  const ids = await treeIds(app);
  await sidebar.evaluate((id) => (window as any).__vm.onComponentPicked(id), ids.counter[0]);
  await expect(sidebar.locator('inspector-view .component-name')).toHaveText('counter');
  return { app, sidebar, ids };
}

const propertyRow = (page: Page, name: string) => page.locator('inspector-view .property-row', { has: page.locator('.property-name', { hasText: new RegExp(`^${name}$`) }) }).first();
const opacity = (locator: ReturnType<Page['locator']>) => locator.evaluate((el) => getComputedStyle(el).opacity);

test.describe('Watch toggles in the inspector (panel bridge)', () => {
  test('the value row toggles Watch in the panel; inactive toggles show on hover and focus only', async ({ context, extensionId }) => {
    const { app, panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    const value = propertyRow(panel, 'value');
    const watch = value.getByRole('button', { name: 'Watch value' });
    await expect(watch).toHaveAttribute('aria-pressed', 'false');
    await expect(watch).toHaveAttribute('title', 'Log changes of value to the page console (W)');
    await expect(value.getByRole('button', { name: 'Break when value changes' })).toHaveCount(1);

    await panel.mouse.move(1, 1);
    expect(await opacity(watch)).toBe('0');
    await value.hover();
    expect(await opacity(watch)).toBe('1');
    await panel.mouse.move(1, 1);
    await value.focus();
    await panel.keyboard.press('ArrowDown');
    await panel.keyboard.press('ArrowUp');
    expect(await opacity(watch)).toBe('1');

    await watch.click();
    await expect(watch).toHaveAttribute('aria-pressed', 'true');
    await panel.mouse.move(1, 1);
    await value.blur();
    expect(await opacity(watch)).toBe('1');
    await expect(panel.locator('.section-header', { hasText: 'Bindables' }).locator('.watched-count')).toHaveAttribute('title', '1 watched');
    await expect(panel.locator('[role=status][aria-live=polite]')).toHaveText('Watching counter.value. Changes are logged in the page console.');
    expect(await app.evaluate((id) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentHost(id).$au['au:resource:custom-element'].viewModel.$observers.value.subs.count, ids.counter[0])).toBeGreaterThan(1);

    const note = propertyRow(panel, 'note').getByRole('button', { name: 'Watch note' });
    await expect(note).toHaveAttribute('aria-disabled', 'true');
    await expect(note).toHaveAttribute('title', /^note is not observed yet/);
  });

  test('watch state survives reselection, the header reads "1 watched" and the count disappears when off', async ({ context, extensionId }) => {
    const { panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    const watch = propertyRow(panel, 'value').getByRole('button', { name: 'Watch value' });
    await watch.click();
    await expect(watch).toHaveAttribute('aria-pressed', 'true');
    const count = panel.locator('.section-header', { hasText: 'Bindables' }).locator('.watched-count');
    await expect(count.locator('.watched-long')).toHaveText('1 watched');

    await panel.locator(`#tree-${ids['toggled-panel'][0]}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('toggled-panel');
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('counter');
    await expect(watch).toHaveAttribute('aria-pressed', 'true');
    await expect(count).toHaveCount(1);

    await watch.click();
    await expect(watch).toHaveAttribute('aria-pressed', 'false');
    await expect(panel.locator('.watched-count')).toHaveCount(0);
  });

  test('clicking or keying an unavailable toggle makes no hook call', async ({ context, extensionId }) => {
    const { app, panel, ids } = await openPanel(context, extensionId);
    await app.evaluate(() => {
      const w = window as any;
      const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const original = hook.setPropertyWatch;
      w.__watchCalls = 0;
      hook.setPropertyWatch = (...args: unknown[]) => (w.__watchCalls++, original.apply(hook, args));
    });
    await panel.locator(`#tree-${ids.counter[0]}`).click();
    const row = propertyRow(panel, 'note');
    const watch = row.getByRole('button', { name: 'Watch note' });
    await expect(watch).toHaveAttribute('aria-disabled', 'true');
    await watch.click({ force: true });
    await row.focus();
    await panel.keyboard.press('w');
    await panel.keyboard.press('b');
    await panel.waitForTimeout(300);
    await expect(watch).toHaveAttribute('aria-pressed', 'false');
    await expect(row.getByRole('button', { name: 'Break when note changes' })).toHaveAttribute('aria-pressed', 'false');
    expect(await app.evaluate(() => (window as any).__watchCalls)).toBe(0);
  });

  test('detaching a watched component shows unavailable toggles and announces the stop', async ({ context, extensionId }) => {
    const { app, panel, ids } = await openPanel(context, extensionId);
    await panel.locator(`#tree-${ids['toggled-panel'][0]}`).click();
    const watch = propertyRow(panel, 'title').getByRole('button', { name: 'Watch title' });
    await watch.click();
    await expect(watch).toHaveAttribute('aria-pressed', 'true');

    await clickInPage(app, '.toggle-panel-btn');
    await expect(panel.getByText('Component was detached', { exact: true })).toBeVisible();
    await expect(watch).toHaveAttribute('aria-pressed', 'false');
    await expect(watch).toHaveAttribute('aria-disabled', 'true');
    await expect(watch).toHaveAttribute('title', 'Component was detached');
    await expect(panel.locator('.watched-count')).toHaveCount(0);
    await expect(panel.locator('[role=status][aria-live=polite]')).toHaveText('Stopped 1 watches on toggled-panel: component was detached.');
  });

  test('the Elements sidebar renders the same toggles and fits a 230px pane', async ({ context, extensionId }) => {
    const { sidebar } = await openSidebar(context, extensionId, 230);
    const value = propertyRow(sidebar, 'value');
    const watch = value.getByRole('button', { name: 'Watch value' });
    await expect(value.getByRole('button', { name: 'Break when value changes' })).toHaveCount(1);
    await watch.click();
    await expect(watch).toHaveAttribute('aria-pressed', 'true');

    const count = sidebar.locator('.section-header', { hasText: 'Bindables' }).locator('.watched-count');
    await expect(count).toHaveAttribute('title', '1 watched');
    await expect(count.locator('.watched-short')).toBeVisible();
    await expect(count.locator('.watched-short')).toHaveText('1 watch');
    await expect(count.locator('.watched-long')).toBeHidden();
    expect(await sidebar.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
