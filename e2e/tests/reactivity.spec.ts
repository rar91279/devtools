import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import { openBridgedPanel } from '../helpers/panel-bridge';

const PROD_URL = 'http://localhost:4174/';
const PROD_ASSETS = path.join(__dirname, '..', 'fixtures', 'aurelia-app', 'dist-prod', 'assets');

const hook = (app: Page, method: string, ...args: unknown[]) =>
  app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

async function openApp(context: BrowserContext, url = PROD_URL) {
  const app = await context.newPage();
  await app.goto(url);
  await waitForAureliaDetection(app);
  await injectHook(app);
  return app;
}

async function idOf(app: Page, name: string): Promise<string> {
  const tree = (await hook(app, 'getComponentTreeV2')) as any;
  const find = (nodes: any[]): string | undefined => {
    for (const node of nodes) {
      if (node.name === name) return node.componentId;
      const hit = find(node.children);
      if (hit) return hit;
    }
  };
  return find(tree.apps)!;
}

const nodeOf = (result: any, label: string) => result.nodes.find((n: any) => n.label === label);

test.describe('Reactivity hook contract', () => {
  test('the production bundle has no _subs: the hook must not rely on it', () => {
    const files = readdirSync(PROD_ASSETS).filter((f) => f.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(readFileSync(path.join(PROD_ASSETS, file), 'utf8')).not.toContain('_subs');
  });

  for (const [build, url] of [['default build', 'http://localhost:4173/'], ['production build', PROD_URL]]) test(`user-card lists name, initials, role and isAdmin with the Template binding id (${build})`, async ({ context }) => {
    const app = await openApp(context, url);
    const id = await idOf(app, 'user-card');
    const result = (await hook(app, 'getReactivity', id)) as any;

    const name = nodeOf(result, 'name');
    expect(name.usedBy).toEqual(expect.arrayContaining([
      { kind: 'get', label: 'initials', key: 'initials' },
      expect.objectContaining({ kind: 'interpolation', label: 'name' }),
    ]));
    expect(nodeOf(result, 'initials')).toMatchObject({ isGetter: true, reads: [{ kind: 'this', label: 'name', key: 'name' }] });
    expect(nodeOf(result, 'role').usedBy).toEqual(expect.arrayContaining([{ kind: 'get', label: 'isAdmin', key: 'isAdmin' }]));
    expect(nodeOf(result, 'isAdmin').usedBy).toEqual(expect.arrayContaining([expect.objectContaining({ kind: 'interpolation' })]));

    const template = (await hook(app, 'getTemplateSnapshot', id)) as any;
    const nameBinding = name.usedBy.find((e: any) => e.kind === 'interpolation');
    expect(nameBinding.bindingId).toBe(template.bindings.find((b: any) => b.expression === 'name').id);
    await app.close();
  });

  test('service-scope labels the service key by its binding path', async ({ context }) => {
    const app = await openApp(context);
    const result = (await hook(app, 'getReactivity', await idOf(app, 'service-scope'))) as any;
    expect(nodeOf(result, 'counter')).toBeTruthy();
    expect(nodeOf(result, 'counter.count').foreign).toEqual({ path: 'counter.count', classHint: expect.any(String) });
    await app.close();
  });

  test('static-badge has no nodes and an unknown id is an error', async ({ context }) => {
    const app = await openApp(context);
    expect(await hook(app, 'getReactivity', await idOf(app, 'static-badge'))).toEqual({ nodes: [] });
    expect(await hook(app, 'getReactivity', 'aui-999')).toEqual({ error: expect.any(String) });
    await app.close();
  });
});

async function openPanelOn(context: BrowserContext, extensionId: string) {
  const { app, panel } = await openBridgedPanel(context, extensionId, { url: PROD_URL, tab: 'components' });
  await panel.evaluate(() => {
    const w = window as any;
    const call = (method: string) => (...args: unknown[]) => w.__hookCall(method, args);
    Object.assign(w.__vm.debugHost, {
      getReactivity: call('getReactivity'),
      getTemplateSnapshot: call('getTemplateSnapshot'),
      selectComponentByKey: async (key: string) => {
        const info = await w.__hookCall('getComponentByKey', [key]);
        w.__vm.onElementPicked({ customElementInfo: info, customAttributesInfo: [] });
      },
    });
  });
  return { app, panel };
}

const reactivity = (page: Page) => page.locator('section.reactivity');
const reactivityRow = (page: Page, id: string) => reactivity(page).locator(`[id="tree-${id}"]`);

async function openInternals(page: Page) {
  const internals = page.locator('inspector-view [data-section="internals"]');
  if ((await internals.getAttribute('aria-expanded')) !== 'true') await internals.click();
}

async function selectAndExpand(panel: Page, name: string) {
  await panel.locator(`#panel-components [role="treeitem"][aria-label^="${name}"]`).first().click();
  await expect(panel.locator('inspector-view .component-name')).toHaveText(name);
  await openInternals(panel);
  const header = panel.locator('[data-section="reactivity"]');
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
}

test.describe('Reactivity section (panel, production build)', () => {
  test('lists user-card dependencies, the service path and the empty state', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await selectAndExpand(panel, 'user-card');
    await expect(reactivityRow(panel, 'name')).toHaveAttribute('aria-label', 'name, 2 used by');
    await expect(reactivityRow(panel, 'name:usedBy:initials')).toBeVisible();
    await expect(reactivityRow(panel, 'initials')).toHaveAttribute('aria-label', 'initials, getter, 1 read, 1 used by');
    await expect(reactivityRow(panel, 'initials:reads:name')).toBeVisible();

    await selectAndExpand(panel, 'service-scope');
    await expect(reactivity(panel).locator('[role="treeitem"][aria-level="1"] .node-name', { hasText: /^counter\.count$/ })).toBeVisible();

    await selectAndExpand(panel, 'static-badge');
    await expect(reactivity(panel).locator('.empty.small')).toHaveText('This component has no getters that depend on observed values.');
    await expect(reactivity(panel).locator('.section-count')).toHaveText('0');
    await app.close();
    await panel.close();
  });

  test('a single click selects, a double click or Alt+Enter jumps to the Template binding', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await selectAndExpand(panel, 'user-card');
    const templateHeader = panel.locator('[data-section="template"]');
    if ((await templateHeader.getAttribute('aria-expanded')) === 'true') await templateHeader.click();
    const entry = reactivity(panel).locator('[id^="tree-initials:usedBy:binding-"]');

    await entry.click();
    await expect(entry).toHaveAttribute('aria-selected', 'true');
    await expect(templateHeader).toHaveAttribute('aria-expanded', 'false');

    await entry.dblclick();
    await expect(templateHeader).toHaveAttribute('aria-expanded', 'true');
    const bindingId = (await entry.getAttribute('id'))!.split(':').at(-1)!;
    await expect.poll(() => panel.evaluate(() => document.activeElement?.getAttribute('data-binding-id'))).toBe(bindingId);

    await templateHeader.click();
    await reactivity(panel).locator('[data-section="reactivity"]').focus();
    await panel.keyboard.press('Tab');
    await expect(reactivity(panel).getByRole('button', { name: 'List', exact: true })).toBeFocused();
    await panel.keyboard.press('Tab');
    await panel.keyboard.press('Tab');
    await expect(entry).toBeFocused();
    await panel.keyboard.press('Home');
    await expect(reactivityRow(panel, 'email')).toBeFocused();
    for (let i = 0; i < 12 && !(await entry.evaluate((el) => el === document.activeElement)); i++) await panel.keyboard.press('ArrowDown');
    await expect(entry).toBeFocused();
    await panel.keyboard.press('Alt+Enter');
    await expect.poll(() => panel.evaluate(() => document.activeElement?.closest('[data-binding-id]')?.getAttribute('data-binding-id'))).toBe(bindingId);
    await app.close();
    await panel.close();
  });
});

test.describe('Reactivity graph view (panel, production build)', () => {
  const vertex = (page: Page, id: string) => reactivity(page).locator(`[data-vertex="${id}"]`);
  const focusedVertex = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('data-vertex') ?? null);

  test('draws the name, initials and binding chain, walks it with the keyboard and opens the binding', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await selectAndExpand(panel, 'user-card');
    const templateHeader = panel.locator('[data-section="template"]');
    if ((await templateHeader.getAttribute('aria-expanded')) === 'true') await templateHeader.click();
    const graphButton = reactivity(panel).getByRole('button', { name: 'Graph', exact: true });
    await graphButton.click();
    await expect(graphButton).toHaveAttribute('aria-pressed', 'true');
    await expect(reactivity(panel).getByRole('group', { name: 'Reactive dependencies graph' })).toBeVisible();
    await expect(reactivity(panel).locator('tree-view')).toBeHidden();

    await expect(vertex(panel, 'n:initials')).toHaveAttribute('aria-label', 'initials, getter, 1 read, 1 used by');
    await expect(vertex(panel, 'n:initials').locator('.graph-kind')).toHaveText('get');
    const edge = reactivity(panel).locator('[data-edge^="n:initials>b:"]');
    await expect(edge).toHaveCount(1);
    const bindingVertex = (await edge.getAttribute('data-edge'))!.split('>')[1];
    const binding = vertex(panel, bindingVertex);
    await expect(binding).toHaveAttribute('aria-label', /^initials, /);
    const x = (el: typeof binding) => el.evaluate((node) => Number(node.getAttribute('x')));
    expect(await x(vertex(panel, 'n:name'))).toBeLessThan(await x(vertex(panel, 'n:initials')));
    expect(await x(vertex(panel, 'n:initials'))).toBeLessThan(await x(binding));
    await expect(reactivity(panel).locator('[data-edge="n:name>n:initials"]')).toHaveCount(1);

    await vertex(panel, 'n:name').focus();
    await panel.keyboard.press('ArrowRight');
    expect(await focusedVertex(panel)).toBe('n:initials');
    await expect(vertex(panel, 'n:name')).toHaveClass(/related/);
    await panel.keyboard.press('ArrowRight');
    expect(await focusedVertex(panel)).toBe(bindingVertex);

    await binding.dblclick();
    await expect(templateHeader).toHaveAttribute('aria-expanded', 'true');
    await expect.poll(() => panel.evaluate(() => document.activeElement?.getAttribute('data-binding-id'))).toBe(bindingVertex.slice(2));
    await expect.poll(() => panel.evaluate(() => localStorage.getItem('au-devtools.reactivity.view'))).toBe('graph');
    await app.close();
    await panel.close();
  });
});

test.describe('Reactivity section placement, loading and open (panel, production build)', () => {
  async function countReactivityCalls(panel: Page) {
    await panel.evaluate(() => {
      const w = window as any;
      const host = w.__vm.debugHost;
      const original = host.getReactivity;
      for (const m of ['getComputedProperties', 'getEnhancedDISnapshot']) host[m] = (...args: unknown[]) => w.__hookCall(m, args);
      w.__reactivityCalls = 0;
      host.getReactivity = (...args: unknown[]) => {
        w.__reactivityCalls++;
        return original(...args);
      };
      w.__reveals = [];
      host.revealInElements = async (id: string) => {
        w.__reveals.push(id);
        return true;
      };
    });
    return () => panel.evaluate(() => (window as any).__reactivityCalls as number);
  }

  test('sits after Computed and before the DI section, and loads only once expanded', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    const calls = await countReactivityCalls(panel);
    const header = panel.locator('[data-section="reactivity"]');

    await panel.locator('#panel-components [role="treeitem"][aria-label^="user-card"]').first().click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('user-card');
    await openInternals(panel);
    await expect(header).toHaveAttribute('aria-expanded', 'false');
    await expect(header).toHaveText(/Reactivity/);
    await expect(header).toHaveAttribute('title', 'Dependencies as of the last evaluation');
    await expect(panel.locator('[data-section="dependencies"]')).toBeVisible();
    await expect(panel.locator('[data-section="computed"]')).toBeVisible();
    const order = await panel.locator('inspector-view .section-header[data-section]').evaluateAll((els) => els.map((el) => el.getAttribute('data-section')));
    const at = order.indexOf('reactivity');
    expect(order.indexOf('computed')).toBe(at - 1);
    expect(order.indexOf('dependencies')).toBe(at + 1);

    await panel.waitForTimeout(400);
    expect(await calls()).toBe(0);
    await header.click();
    await expect(reactivityRow(panel, 'name')).toBeVisible();
    expect(await calls()).toBe(1);

    await panel.locator('#panel-components [role="treeitem"][aria-label^="static-badge"]').first().click();
    await expect(reactivity(panel).locator('.empty.small')).toHaveText('This component has no getters that depend on observed values.');
    expect(await calls()).toBe(2);
    await app.close();
    await panel.close();
  });

  test('opening a getter entry focuses and expands its node; the service class badge is muted and titled', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await selectAndExpand(panel, 'user-card');
    const initials = reactivityRow(panel, 'initials');
    await initials.locator('.node-name').first().click();
    await panel.keyboard.press('ArrowLeft');
    await expect(initials).toHaveAttribute('aria-expanded', 'false');

    const entry = reactivityRow(panel, 'name:usedBy:initials');
    await expect(entry).toHaveAttribute('aria-keyshortcuts', 'Alt+Enter');
    await entry.dblclick();
    await expect(initials).toBeFocused();
    await expect(initials).toHaveAttribute('aria-expanded', 'true');

    await selectAndExpand(panel, 'service-scope');
    const foreign = reactivity(panel).locator('[role="treeitem"][aria-level="1"]', { has: panel.locator('.node-name', { hasText: /^counter\.count$/ }) });
    await expect(foreign).toBeVisible();
    const classBadges = foreign.locator('.node-kind[title="Class name in this build (may be minified)"]');
    for (const badge of await classBadges.all()) await expect(badge).toHaveClass(/\bmuted\b/);
    await app.close();
    await panel.close();
  });

  test('Alt+Enter in the component search box opens nothing', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await countReactivityCalls(panel);
    await selectAndExpand(panel, 'user-card');
    const templateHeader = panel.locator('[data-section="template"]');
    const before = (await templateHeader.getAttribute('aria-expanded'))!;
    const search = panel.locator('#panel-components .tree-search');
    await search.focus();
    await panel.keyboard.press('Alt+Enter');
    await panel.waitForTimeout(300);
    expect(await panel.evaluate(() => (window as any).__reveals)).toEqual([]);
    await expect(templateHeader).toHaveAttribute('aria-expanded', before);
    await expect(search).toBeFocused();
    await app.close();
    await panel.close();
  });
});

test.describe('Reactivity section (narrow sidebar)', () => {
  test('shows compact counts at 220px without horizontal scroll, and the list even when the graph is stored', async ({ context, extensionId }) => {
    const app = await openApp(context);
    const id = await idOf(app, 'user-card');
    const sidebar = await context.newPage();
    await sidebar.setViewportSize({ width: 220, height: 700 });
    await sidebar.exposeFunction('__hookCall', (method: string, args: unknown[]) =>
      app.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args }));
    await sidebar.addInitScript(() => localStorage.setItem('au-devtools.reactivity.view', 'graph'));
    await sidebar.goto(`chrome-extension://${extensionId}/sidebar.html`);
    await sidebar.waitForSelector('sidebar-app');
    await sidebar.evaluate(async (componentId) => {
      const w = window as any;
      const vm = (document.querySelector('sidebar-app') as any).$au['au:resource:custom-element'].viewModel;
      const call = (method: string) => (...args: unknown[]) => w.__hookCall(method, args);
      for (const m of ['getReactivity', 'getTemplateSnapshot', 'getLifecycleHooks', 'getComputedProperties', 'getEnhancedDISnapshot', 'getRouteInfo', 'getSlotInfo']) vm.debugHost[m] = call(m);
      vm.debugHost.watchComponent = async () => false;
      vm.detectionState = 'detected';
      vm.onElementPicked({ customElementInfo: await w.__hookCall('getComponentByKey', [componentId]), customAttributesInfo: [] });
    }, id);
    await openInternals(sidebar);
    await sidebar.locator('[data-section="reactivity"]').click();
    const initials = reactivityRow(sidebar, 'initials');
    await expect(initials.locator('.node-kind.compact-count')).toHaveText('1·1');
    await expect(initials.locator('.node-kind.compact-count')).toBeVisible();
    await expect(initials.locator('.node-kind.full-count').first()).toBeHidden();
    await expect(reactivity(sidebar).locator('.reactivity-switch')).toBeHidden();
    await expect(reactivity(sidebar).locator('reactivity-graph-view')).toBeHidden();
    await expect(reactivity(sidebar).locator('tree-view')).toBeVisible();
    const fits = await reactivity(sidebar).evaluate((el) => el.scrollWidth <= el.clientWidth);
    expect(fits).toBe(true);
    await app.close();
    await sidebar.close();
  });
});
