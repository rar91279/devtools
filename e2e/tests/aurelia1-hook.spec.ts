import type { Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { getExtensionPopup, getTabPopup, injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { ComponentNode, ComponentTreeSnapshot, MessagingSnapshot, RouterSnapshot, ServiceRegistration, StoreSnapshot } from '../../src/shared/types';

// Hook-level checks against the Aurelia 1 fixture (e2e/fixtures/aurelia1-app, a webpack build of aurelia-framework 1.4)

const V1_URL = 'http://localhost:4175/';

const hook = (page: Page, method: string, ...args: unknown[]) =>
  page.evaluate(([m, a]) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m as string](...(a as unknown[])), [method, args] as const);

const flatten = (nodes: ComponentNode[]): ComponentNode[] => nodes.flatMap((n) => [n, ...flatten(n.children)]);
const tree = async (page: Page) => flatten(((await hook(page, 'getComponentTreeV2')) as ComponentTreeSnapshot).apps);
const idOf = async (page: Page, name: string) => (await tree(page)).find((n) => n.name === name)!.componentId;

async function openV1(page: Page) {
  await page.goto(V1_URL);
  await waitForAureliaDetection(page, 1);
  await expect(page.locator('counter').first()).toBeVisible();
  await injectHook(page);
}

test.describe('Aurelia 1 hook', () => {
  test('detects version 1, records the body app and sets the v1 popup', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    expect(await hook(page, 'getApps')).toEqual([expect.objectContaining({ version: 1, host: 'body' })]);
    await expect.poll(() => getTabPopup(context, page.url()), { timeout: 5000 }).toContain('popups/enabled-v1.html');
  });

  test('popup copy names Aurelia 1 and points to the Aurelia panel', async ({ context, extensionId }) => {
    const popup = await getExtensionPopup(context, extensionId, 'popups/enabled-v1.html');
    await expect(popup.locator('h3')).toHaveText('Aurelia 1 detected on this page.');
    await expect(popup.locator('p')).toHaveText('Open DevTools (F12, or Cmd+Option+I on macOS) and select the Aurelia panel. The Elements panel also has an Aurelia pane.');
  });

  test('the tree walks the view controllers: containerless plain-note gets the badge, template controllers are rows', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const snapshot = (await hook(page, 'getComponentTreeV2')) as ComponentTreeSnapshot;
    expect(snapshot.version).toBe(1);
    const nodes = flatten(snapshot.apps);
    const names = nodes.map((n) => n.name);
    expect(names).toEqual(expect.arrayContaining(['router-view', 'counter', 'user-card', 'nav-bar', 'highlight']));
    expect(nodes.find((n) => n.name === 'highlight')!.kind).toBe('custom-attribute');
    expect(names).not.toContain('message-log');
    expect(nodes.filter((n) => n.containerless).map((n) => n.name)).toEqual(['plain-note']);
    const repeat = nodes.find((n) => n.name === 'repeat')!;
    expect([repeat.kind, repeat.children.map((n) => n.name)]).toEqual(['template-controller', ['user-card', 'user-card']]);
    expect(nodes.filter((n) => n.inShadowRoot).map((n) => n.name)).toEqual(['shadow-child']);

    await page.locator('a.nav-about').click();
    await expect(page.locator('message-log')).toBeVisible();
    const about = (await tree(page)).map((n) => n.name);
    expect(about).toEqual(expect.arrayContaining(['counter', 'message-log']));
  });

  test('the tree has the app root at the top', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const snapshot = (await hook(page, 'getComponentTreeV2')) as ComponentTreeSnapshot;
    expect(snapshot.apps.map((n) => n.name)).toEqual(['app']);
  });

  test('highlight spans the containerless plain-note content and Reveal lands on its first element', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const id = await idOf(page, 'plain-note');
    expect(await hook(page, 'highlight', { componentId: id })).toBe(true);
    const overlay = page.locator('au-devtools-overlay');
    await expect(overlay).toHaveAttribute('data-component', 'plain-note');
    const box = (await overlay.boundingBox())!;
    expect(box.height).toBeGreaterThan(0);
    expect(await page.evaluate((cid) => {
      const host = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentHost(cid);
      return host?.nodeType === 1 && host.closest('section.extras') !== null;
    }, id)).toBe(true);
    await hook(page, 'selectConsoleReference', id);
    expect(await page.evaluate(() => (window as any).$au0?.text)).toBe('Containerless note');
    expect(await idOf(page, 'plain-note')).toBe(id);
  });

  test("Comes from of the second user-card's name names app and adds the users repeat hop, never ?", async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const cards = (await tree(page)).filter((n) => n.name === 'user-card');
    const flow = (await hook(page, 'getDataFlow', cards[1].componentId)) as any;
    const from = flow.chains.find((c: any) => c.property === 'name').from;
    expect(from.map((h: any) => [h.componentName, h.property || h.expression, h.binding, h.note ?? null])).toEqual([
      ['app', 'user.name', 'name.bind="user.name"', null],
      ['app', 'users', 'repeat.for="user of users"', `item 2 of ${cards.length}`],
    ]);
  });

  test("app's users goes to the repeat and the with, and one step in to each", async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const nodes = await tree(page);
    const flow = (await hook(page, 'getDataFlow', nodes.find((n) => n.name === 'app')!.componentId)) as any;
    const count = nodes.filter((n) => n.name === 'user-card').length;
    expect(flow.chains.find((c: any) => c.property === 'users').to.map((h: any) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`, h.note ?? null])).toEqual([
      [0, 'repeat · user of users', null],
      [1, 'user-card · name', `in each of ${count} items`],
      [1, 'user-card · email', `in each of ${count} items`],
      [1, 'user-card · role', `in each of ${count} items`],
      [0, 'with · users[0]', null],
      [1, 'div · text', null],
    ]);
  });

  test('tree ids stay stable across snapshots', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const ids = async () => (await tree(page)).map((n) => `${n.name}:${n.componentId}`);
    expect(await ids()).toEqual(await ids());
  });

  test('highlight outlines the counter host and getComponentHost returns it for Reveal', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const id = await idOf(page, 'counter');
    expect(await hook(page, 'highlight', { componentId: id })).toBe(true);
    const overlay = page.locator('au-devtools-overlay');
    await expect(overlay).toHaveAttribute('data-component', 'counter');
    const box = (await overlay.boundingBox())!;
    const host = await page.locator('counter').first().evaluate((el) => el.getBoundingClientRect().toJSON());
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(Math.abs(box[key] - host[key])).toBeLessThanOrEqual(1);
    expect(await page.evaluate((cid) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentHost(cid)?.tagName, id)).toBe('COUNTER');
  });

  test('Router, Services and Messaging read the v1 app; update highlighting attaches', async ({ context }) => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openV1(page);
    const snapshot = (await hook(page, 'getRouterSnapshot')) as RouterSnapshot;
    expect(snapshot).toMatchObject({ status: 'ok', version: 1, current: { path: '' } });
    expect(snapshot.tree!.children.map((n) => [n.path, n.active, n.config.redirectTo ?? null])).toEqual([
      ['', true, null], ['home', false, null], ['about', false, null], ['users/:id', false, null], ['reports', false, null], ['order', false, null], ['old-users', false, 'users/1'],
    ]);

    const rows = (await hook(page, 'listRegistrations', 'root:0')) as ServiceRegistration[];
    const life = (name: string) => rows.find((r) => r.name === name);
    expect(life('AuthService')).toMatchObject({ lifetime: 'singleton', origin: 'app' });
    expect(life('ApiClient')).toMatchObject({ lifetime: 'transient', origin: 'app' });
    expect(life('IAppConfig')).toMatchObject({ lifetime: 'instance', origin: 'app' });
    expect(life('IClock')).toMatchObject({ lifetime: 'callback', origin: 'app' });
    expect(life('ISettings')).toMatchObject({ lifetime: 'alias', aliasOf: 'IAppConfig' });
    expect(life('IGreeter')).toMatchObject({ lifetime: 'array', count: 2 });
    expect(life('EventAggregator')).toMatchObject({ origin: 'framework' });
    expect(((await hook(page, 'listContainers')) as Array<{ label: string }>).map((c) => c.label)).toEqual(expect.arrayContaining(['Root container', 'di-modes']));

    await page.locator('a.nav-about').click();
    await page.locator('counter button.increment').first().click();
    await expect(page.locator('message-log')).toContainText('counter:changed 1');
    const app = ((await hook(page, 'getMessagingSnapshot')) as MessagingSnapshot).apps[0];
    expect(app.version).toBe(1);
    expect(app.channels).toContainEqual(expect.objectContaining({ name: 'counter:changed', count: 1, framework: false }));
    expect(app.types).toContainEqual({ name: 'CounterChanged', count: 1 });
    expect(await hook(page, 'getMessagingListeners', 0, 'channel', 'counter:changed')).toMatchObject({ rows: [{ label: 'onCounterChanged' }] });
    expect(await hook(page, 'enableUpdateHighlight', true)).toEqual({ enabled: true, status: 'ok' });
    expect(errors).toEqual([]);
  });

  test('a failed navigation is recorded as an error with its route', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    expect(await hook(page, 'routerLoad', '/users/fail')).toBe(true);
    await expect.poll(async () => ((await hook(page, 'getErrors')) as Array<{ message: string }>).find((e) => e.message.includes('User fail')), { timeout: 5000 }).toMatchObject({ source: 'navigation', route: '/users/fail' });
  });

  test('the timeline keeps Events, Event bus and Navigation and records clicks, publishes, router navigations and an app pushState', async ({ context }) => {
    const page = await context.newPage();
    await openV1(page);
    const config = (await hook(page, 'configureTimeline', { recording: true, layers: ['events', 'event-bus', 'lifecycle', 'navigation'], bufferSize: 500 })) as { layers: string[] };
    expect(config.layers).toEqual(['events', 'event-bus', 'navigation']);
    const rows = async () => ((await hook(page, 'getTimeline')) as { rows: Array<{ layer: string; title: string; componentName?: string; detail?: Record<string, string> }> }).rows;

    await page.locator('counter button.increment').first().click();
    await page.locator('a.nav-about').click();
    await expect(page).toHaveURL(/\/about$/);
    await expect.poll(async () => (await rows()).map((r) => r.title)).toContain('Navigated to /about');
    // History changes stay suppressed until the task after the navigation completes
    await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 50)));
    await page.evaluate(() => history.pushState({}, '', '/about?tab=2'));
    await expect.poll(async () => (await rows()).map((r) => r.title)).toContain('pushState');
    expect((await rows()).filter((r) => r.title === 'pushState')).toHaveLength(1);
    expect(new Set((await rows()).map((r) => r.layer))).toEqual(new Set(['events', 'navigation', 'event-bus']));
    expect((await rows()).filter((r) => r.layer === 'events').map((r) => [r.title, r.detail?.handler, r.componentName])).toEqual([['click', 'increment()', 'counter']]);
    expect((await rows()).map((r) => r.title)).toContain('counter:changed');
  });

  test('the Store reads aurelia-store: actions by name, state, jump and reset through the Redux DevTools shim', async ({ context }) => {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await openV1(page);
    const snapshot = () => hook(page, 'getStoreSnapshot') as Promise<StoreSnapshot>;
    expect(await snapshot()).toMatchObject({ status: 'ok', store: 'default', stores: [{ name: 'default', source: 'store-v1' }], timeTravel: true });

    await page.locator('.add-todo-btn').click();
    await page.locator('.toggle-filter-btn').click();
    await expect(page.locator('.store-state')).toHaveText('1 todos, filter open');
    await expect.poll(async () => (await snapshot()).actions.map((a) => (a.action as any).type ?? (a.action as any).name))
      .toEqual(['@init', 'addTodo', 'toggleFilter']);
    expect((await snapshot()).state).toEqual({ todos: [{ id: 1, text: 'Todo 1' }], filter: 'open' });

    expect(await hook(page, 'storeJumpTo', 'default', 1)).toEqual({ ok: true });
    await expect(page.locator('.store-state')).toHaveText('1 todos, filter all');
    expect(await hook(page, 'storeReset', 'default')).toEqual({ ok: true });
    await expect(page.locator('.store-state')).toHaveText('0 todos, filter all');
    expect(errors).toEqual([]);
  });
});
