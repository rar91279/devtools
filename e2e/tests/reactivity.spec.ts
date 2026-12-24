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

async function idsOf(app: Page, name: string): Promise<string[]> {
  const tree = (await hook(app, 'getComponentTreeV2')) as any;
  const ids: string[] = [];
  const walk = (nodes: any[]) => nodes.forEach((node) => (node.name === name && ids.push(node.componentId), walk(node.children)));
  walk(tree.apps);
  return ids;
}

const chainOf = (result: any, property: string) => result.chains.find((c: any) => c.property === property);

test.describe('Data flow hook contract', () => {
  test('the production bundle has no _subs: the hook must not rely on it', () => {
    const files = readdirSync(PROD_ASSETS).filter((f) => f.endsWith('.js'));
    expect(files.length).toBeGreaterThan(0);
    for (const file of files) expect(readFileSync(path.join(PROD_ASSETS, file), 'utf8')).not.toContain('_subs');
  });

  for (const [build, url] of [['default build', 'http://localhost:4192/'], ['production build', PROD_URL]]) test(`Main Counter's value comes from app, reacts three times and goes to counter-badge (${build})`, async ({ context }) => {
    const app = await openApp(context, url);
    const id = await idOf(app, 'counter');
    const result = (await hook(app, 'getDataFlow', id)) as any;

    expect(result.chains.slice(0, 2).map((c: any) => c.property)).toEqual(['value', 'label']);
    const value = chainOf(result, 'value');
    expect(value).toMatchObject({ bindable: true, mode: 'twoWay', expression: 'counter' });
    expect(value.from).toEqual([expect.objectContaining({ componentName: 'app', property: 'counter', mode: 'twoWay', binding: 'value.two-way="counter"' })]);
    expect(value.reacts.map((l: any) => l.label)).toEqual(['valueChanged()', '@watch logValue()', 'get doubled']);
    expect(value.to).toEqual(expect.arrayContaining([
      expect.objectContaining({ componentName: 'counter-badge', property: 'count', mode: 'toView', listeners: ['countChanged()'] }),
      expect.objectContaining({ componentId: null, componentName: 'span', property: 'text', mode: 'toView' }),
    ]));
    expect(chainOf(result, 'parity').to).toEqual([expect.objectContaining({ componentName: 'counter-badge', property: 'parity', mode: 'fromView' })]);

    const template = (await hook(app, 'getTemplateSnapshot', id)) as any;
    expect(template.bindings.find((b: any) => b.target === 'parity')).toMatchObject({ mode: 'fromView', toComponent: true });
    expect(template.bindings.filter((b: any) => b.mode === 'default')).toEqual([]);
    await app.close();
  });

  for (const [build, url] of [['default build', 'http://localhost:4192/?scopes'], ['production build', `${PROD_URL}?scopes`]]) test(`Comes from follows repeat and with (${build})`, async ({ context }) => {
    const app = await openApp(context, url);
    const say = (hop: any) => [`${hop.componentName} · ${hop.property || hop.expression}`, hop.binding, hop.note].filter(Boolean).join('  ');
    const from = async (id: string, property: string) => chainOf(await hook(app, 'getDataFlow', id), property).from.map(say);

    const cards = await idsOf(app, 'user-card');
    expect(await from(cards[1], 'name')).toEqual(['app · user.name  name.bind="user.name"', 'app · users  repeat.for="user of users"  item 2 of 2']);

    const chips = await idsOf(app, 'role-chip');
    expect(chips).toHaveLength(6);
    expect(await from(chips[3], 'label')).toEqual([
      'app · role  label.bind="role"',
      'app · team.roleCounts  repeat.for="[role, n] of team.roleCounts"  key of item 2 of 3',
      'app · teams  repeat.for="team of teams"  item 2 of 2',
    ]);
    expect((await from(chips[3], 'count'))[1]).toBe('app · team.roleCounts  repeat.for="[role, n] of team.roleCounts"  item 2 of 3, key "admin"');
    expect(await from(chips[5], 'label')).toEqual(['app · name  label.bind="name"', 'app · selectedTeam  with.bind="selectedTeam"  read through with: selectedTeam.name']);
    await app.close();
  });

  for (const [build, url] of [['default build', 'http://localhost:4192/'], ['production build', PROD_URL]]) test(`app's users goes to the repeat and one step in to each user-card (${build})`, async ({ context }) => {
    const app = await openApp(context, url);
    const to = chainOf(await hook(app, 'getDataFlow', await idOf(app, 'app')), 'users').to;
    expect(to.map((h: any) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`, h.note ?? null])).toEqual([
      [0, 'repeat · user of users', null],
      [1, 'user-card · name', 'in each of 2 items'],
      [1, 'user-card · email', 'in each of 2 items'],
      [1, 'user-card · role', 'in each of 2 items'],
    ]);
    expect(to[0]).toMatchObject({ componentId: null, controller: true });
    await app.close();
  });

  test('getDataFlow stays within 50 ms for every fixture component', async ({ context }) => {
    const app = await openApp(context, `${PROD_URL}?stress&scopes`);
    const slowest = await app.evaluate(() => {
      const hook = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const ids: string[] = [];
      const walk = (nodes: any[]) => nodes.forEach((n) => (ids.push(n.componentId), walk(n.children)));
      walk(hook.getComponentTreeV2().apps);
      return Math.max(...ids.map((id) => {
        const start = performance.now();
        hook.getDataFlow(id);
        return performance.now() - start;
      }));
    });
    expect(slowest).toBeLessThan(50);
    await app.close();
  });

  test('service-scope lists the service path; static-badge has no chains; an unknown id is an error', async ({ context }) => {
    const app = await openApp(context);
    expect(chainOf(await hook(app, 'getDataFlow', await idOf(app, 'service-scope')), 'counter.count')).toBeTruthy();
    expect(await hook(app, 'getDataFlow', await idOf(app, 'static-badge'))).toEqual({ chains: [] });
    expect(await hook(app, 'getDataFlow', 'aui-999')).toEqual({ error: expect.any(String) });
    await app.close();
  });
});

async function openPanelOn(context: BrowserContext, extensionId: string) {
  const { app, panel } = await openBridgedPanel(context, extensionId, { url: PROD_URL, tab: 'components' });
  await panel.evaluate(() => {
    const w = window as any;
    const host = w.__vm.debugHost;
    const call = (method: string) => (...args: unknown[]) => w.__hookCall(method, args);
    Object.assign(host, {
      getTemplateSnapshot: call('getTemplateSnapshot'),
      getComputedProperties: call('getComputedProperties'),
      getEnhancedDISnapshot: call('getEnhancedDISnapshot'),
      selectComponentByKey: async (key: string) => {
        const info = await w.__hookCall('getComponentByKey', [key]);
        w.__vm.onElementPicked({ customElementInfo: info, customAttributesInfo: [] });
      },
    });
    w.__dataFlowCalls = 0;
    host.getDataFlow = (...args: unknown[]) => {
      w.__dataFlowCalls++;
      return w.__hookCall('getDataFlow', args);
    };
  });
  return { app, panel, calls: () => panel.evaluate(() => (window as any).__dataFlowCalls as number) };
}

const reactivity = (page: Page) => page.locator('section.reactivity');
const flowRow = (page: Page, property: string) => reactivity(page).locator(`[data-flow-property="${property}"]`);
const group = (page: Page, property: string, name: string) => flowRow(page, property).locator('.flow-group', { has: page.locator('dt', { hasText: name }) });

async function openInternals(page: Page) {
  const internals = page.locator('inspector-view [data-section="internals"]');
  if ((await internals.getAttribute('aria-expanded')) !== 'true') await internals.click();
}

async function select(panel: Page, name: string) {
  await panel.locator(`#panel-components [role="treeitem"][aria-label^="${name}"]`).first().click();
  await expect(panel.locator('inspector-view .component-name')).toHaveText(name);
}

async function expandReactivity(panel: Page) {
  const header = panel.locator('[data-section="reactivity"]');
  if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
}

test.describe('Reactivity section (panel, production build)', () => {
  test('sits after Updates, loads only once expanded and shows the empty text', async ({ context, extensionId }) => {
    const { app, panel, calls } = await openPanelOn(context, extensionId);
    await select(panel, 'counter');
    const header = panel.locator('[data-section="reactivity"]');
    await expect(header).toHaveAttribute('title', 'Where each value comes from and what it updates, as of the last change');
    const order = await panel.locator('inspector-view .section-header[data-section]').evaluateAll((els) => els.map((el) => el.getAttribute('data-section')));
    expect(order.indexOf('reactivity')).toBe(order.indexOf('updates') + 1);
    // a check that a collapsed section loads nothing: give a late read time to happen
    await panel.waitForTimeout(400);
    expect(await calls()).toBe(0);
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    await expect(flowRow(panel, 'value')).toBeVisible();
    expect(await calls()).toBe(1);

    await select(panel, 'static-badge');
    await expect(reactivity(panel).locator('.empty.small')).toHaveText('This component has no bound or observed properties.');
    await expect(reactivity(panel).locator('.section-count')).toHaveText('0');
    await app.close();
    await panel.close();
  });

  test("Main Counter's value row shows its chain, and a hop selects app with its counter row focused", async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await select(panel, 'counter');
    await expandReactivity(panel);

    const head = flowRow(panel, 'value').locator('.flow-head');
    await expect(head.locator('.flow-name')).toHaveText('value');
    await expect(head.locator('.flow-kind')).toHaveText('bindable');
    await expect(head.locator('.binding-mode')).toHaveText('twoWay');
    await expect(head.locator('.binding-mode')).toHaveAttribute('title', 'twoWay: parent ⇄ component');
    await expect(flowRow(panel, 'value').locator('dt')).toHaveText(['Comes from', 'Reacts here', 'Goes to']);
    await expect(group(panel, 'value', 'Comes from').locator('.flow-link')).toHaveText('app · counter');
    await expect(group(panel, 'value', 'Reacts here').locator('button')).toHaveText(['valueChanged()', '@watch logValue()', 'get doubled']);
    const badge = group(panel, 'value', 'Goes to').locator('.flow-hop', { hasText: 'counter-badge · count' });
    await expect(badge.locator('.binding-mode')).toHaveText('toView');
    await expect(badge.locator('.flow-reacts-note')).toHaveText('reacts: countChanged()');

    await group(panel, 'value', 'Comes from').locator('.flow-link').click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('app');
    await expect(flowRow(panel, 'counter').locator('.flow-head')).toHaveAttribute('aria-expanded', 'true');
    await expect(flowRow(panel, 'counter').locator('.flow-head')).toBeFocused();
    await app.close();
    await panel.close();
  });

  test("the second user-card's name comes from users[1] in one step, and the hop selects app with users focused", async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await panel.locator('#panel-components [role="treeitem"][aria-label^="user-card"]').nth(1).click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('user-card');
    await expandReactivity(panel);
    const head = flowRow(panel, 'name').locator('.flow-head');
    if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
    const hop = group(panel, 'name', 'Comes from').locator('.flow-hop');
    await expect(hop).toHaveCount(1);
    await expect(hop.locator('.flow-link')).toHaveText('app · users[1].name');
    await expect(hop.locator('.flow-link')).toHaveAccessibleName('app · users[1].name, repeat.for="user of users", item 2 of 2');
    await expect(hop.locator('.flow-binding')).toHaveText('name.bind="user.name"');
    await expect(hop.locator('.flow-note-item')).toHaveCount(0);
    await hop.locator('.flow-link').click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('app');
    await expect(flowRow(panel, 'users').locator('.flow-head')).toBeFocused();
    await app.close();
    await panel.close();
  });

  test("app's users goes to the repeat as plain text and to user-card · name one 12px step in", async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await select(panel, 'app');
    await expandReactivity(panel);
    const head = flowRow(panel, 'users').locator('.flow-head');
    if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
    const goesTo = group(panel, 'users', 'Goes to');
    const repeat = goesTo.locator('.flow-hop').first();
    await expect(repeat.locator('.flow-target')).toHaveText('repeat · user of users');
    await expect(repeat.locator('button')).toHaveCount(0);
    const name = goesTo.locator('.flow-hop', { hasText: 'user-card · name' });
    await expect(name.locator('.flow-note-item')).toHaveText('in each of 2 items');
    await expect(name.locator('.flow-reacts-note')).toHaveText(/^reacts: /);
    const [outer, inner] = await Promise.all([repeat.boundingBox(), name.boundingBox()]);
    expect(Math.round(inner!.x - outer!.x)).toBe(12);
    await name.locator('.flow-link').click();
    await expect(panel.locator('inspector-view .component-name')).toHaveText('user-card');
    await app.close();
    await panel.close();
  });

  test('spaces groups 8px apart and indents them 12px from the row name', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await select(panel, 'counter');
    await expandReactivity(panel);
    const head = flowRow(panel, 'value').locator('.flow-head');
    if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
    const from = await group(panel, 'value', 'Comes from').boundingBox();
    const reacts = await group(panel, 'value', 'Reacts here').boundingBox();
    const name = await head.locator('.flow-name').boundingBox();
    expect(Math.round(reacts!.y - (from!.y + from!.height))).toBe(8);
    expect(Math.round(from!.x - name!.x)).toBe(12);
    await app.close();
    await panel.close();
  });

  test('the Template section names modes the Aurelia way', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await select(panel, 'counter');
    await openInternals(panel);
    const header = panel.locator('[data-section="template"]');
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    const parity = panel.locator('.binding-row', { has: panel.locator('.binding-target', { hasText: /^parity$/ }) });
    await expect(parity.locator('.binding-mode')).toHaveText('fromView');
    await expect(parity.locator('.binding-mode')).toHaveAttribute('title', 'fromView: component → parent');
    const click = panel.locator('.binding-row', { has: panel.locator('.binding-target', { hasText: /^click$/ }) }).first();
    await expect(click.locator('.binding-kind')).toHaveText('event');
    await expect(click.locator('.binding-mode')).toHaveCount(0);
    await app.close();
    await panel.close();
  });

  test('template controller rows show their condition expression', async ({ context, extensionId }) => {
    const { app, panel } = await openPanelOn(context, extensionId);
    await select(panel, 'app');
    await openInternals(panel);
    const header = panel.locator('[data-section="template"]');
    if ((await header.getAttribute('aria-expanded')) !== 'true') await header.click();
    const row = panel.locator('.controller-row.if', { has: panel.locator('.controller-expr', { hasText: /^showPanel$/ }) });
    await expect(row.locator('.controller-type')).toHaveText('if');
    await expect(row.locator('.controller-state')).toHaveText(/^(active|inactive)$/);
    await expect(panel.locator('[role="treeitem"] .node-name', { hasText: 'showPanel' })).toHaveCount(0);
    await app.close();
    await panel.close();
  });
});

test.describe('Reactivity section (narrow sidebar)', () => {
  test('stacks the group labels at 220px without horizontal scroll and ignores a stored Graph view', async ({ context, extensionId }) => {
    const app = await openApp(context);
    const id = await idOf(app, 'counter');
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
      for (const m of ['getDataFlow', 'getTemplateSnapshot', 'getLifecycleHooks', 'getComputedProperties', 'getEnhancedDISnapshot', 'getRouteInfo', 'getSlotInfo']) vm.debugHost[m] = call(m);
      vm.debugHost.watchComponent = async () => false;
      vm.status.state = 'detected';
      vm.onElementPicked({ customElementInfo: await w.__hookCall('getComponentByKey', [componentId]), customAttributesInfo: [] });
    }, id);
    await sidebar.locator('[data-section="reactivity"]').click();
    const from = group(sidebar, 'value', 'Comes from');
    await expect(from.locator('.flow-link')).toHaveText('app · counter');
    const [label, hop] = await Promise.all([from.locator('dt').boundingBox(), from.locator('dd').first().boundingBox()]);
    expect(hop!.y).toBeGreaterThan(label!.y);
    await expect(reactivity(sidebar).locator('reactivity-graph-view, .reactivity-switch')).toHaveCount(0);
    expect(await reactivity(sidebar).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await app.close();
    await sidebar.close();
  });
});
