import type { BrowserContext, Page } from '@playwright/test';
import { test, expect } from '../helpers/extension-fixture';
import { injectHook, waitForAureliaDetection } from '../helpers/extension-utils';
import type { ComponentNode, RouteNodeInfo, RouterSnapshot } from '../../src/shared/types';

async function openApp(context: BrowserContext, url: string) {
  const page = await context.newPage();
  await page.goto(url);
  await waitForAureliaDetection(page);
  await injectHook(page);
  return page;
}

const snapshot = (page: Page) =>
  page.evaluate(() => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getRouterSnapshot()) as Promise<RouterSnapshot>;

const hookCall = (page: Page, method: string, ...args: unknown[]) =>
  page.evaluate(({ m, a }) => (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__[m](...a), { m: method, a: args });

const find = (node: RouteNodeInfo, path: string): RouteNodeInfo | undefined =>
  node.path === path ? node : node.children.map((c) => find(c, path)).find(Boolean);

// Collects pushed hook events in the page; streaming is what devtools.ts would turn on
async function collectPushed(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__pushed = [];
    window.addEventListener('message', (e) => {
      if (e.data?.source === 'aurelia-devtools-hook') w.__pushed.push(...e.data.events);
    });
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.setStreaming(true);
  });
}

const pushed = (page: Page, kind: string): Promise<any[]> =>
  page.evaluate((k) => (window as any).__pushed.filter((e: any) => e.kind === k).map((e: any) => e.payload), kind);

const navigate = (page: Page, path: string) => hookCall(page, 'routerLoad', path);

test.describe('Router hook (getRouterSnapshot, routerLoad, navigation events)', () => {
  test('snapshot of /users/2?tab=posts on the production build', async ({ context }) => {
    const page = await openApp(context, '/users/2?tab=posts');
    await expect(page.locator('p.user-detail')).toHaveText('User 2');
    const result = await snapshot(page);
    expect(result.status).toBe('ok');
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    expect(result.isNavigating).toBe(false);
    expect(result.current!.path).toBe('users/2');
    const user = find(result.tree!, 'users/:id')!;
    expect(user).toMatchObject({ finalPath: 'users/2', params: { id: '2' }, queryParams: { tab: 'posts' }, component: 'user-detail', active: true });
    await page.close();
  });

  test('configured siblings are inactive', async ({ context }) => {
    const page = await openApp(context, '/users/1');
    await expect(page.locator('p.user-detail')).toHaveText('User 1');
    const root = (await snapshot(page)).tree!;
    expect(root.children.map((c) => [c.path, c.active])).toEqual([
      ['users/:id', true],
      ['', false],
      ['about', false],
      ['reports', false],
      ['order', false],
      ['old-users', false],
    ]);
    expect((await snapshot(page)).current).toMatchObject({ path: 'users/1', url: expect.stringMatching(/\/users\/1$/) });
    await page.close();
  });

  test('config and hooks of users/:id', async ({ context }) => {
    const page = await openApp(context, '/users/2');
    await expect(page.locator('p.user-detail')).toHaveText('User 2');
    const auditName = await page.evaluate(() => (window as any).__fixtureServiceNames.AuditHooks);
    const user = find((await snapshot(page)).tree!, 'users/:id')!;
    expect(user.config).toMatchObject({ viewport: 'default', transitionPlan: expect.any(String), caseSensitive: false, nav: true });
    expect('redirectTo' in user.config).toBe(false);
    expect(user.lazy).toBe(false);
    expect(user.hooks).toContainEqual({ name: 'canLoad', owner: 'user-detail', source: 'component' });
    expect(user.hooks).toContainEqual({ name: 'loading', owner: auditName, source: 'lifecycle' });
    expect(find((await snapshot(page)).tree!, 'about')).toMatchObject({ lazy: false, hooks: expect.any(Array) });
    await page.close();
  });

  // @aurelia/router rc.2 calls a component factory while configuring, so the fixture's lazy route is already resolved before a visit
  test('the lazy reports route stays lazy before and after a visit', async ({ context }) => {
    const page = await openApp(context, '/users/1');
    await expect(page.locator('p.user-detail')).toBeVisible();
    expect(find((await snapshot(page)).tree!, 'reports')).toMatchObject({ lazy: true, active: false });
    expect(await navigate(page, 'reports')).toBe(true);
    await expect(page.locator('p.report-page')).toHaveText('Reports');
    expect(find((await snapshot(page)).tree!, 'reports')).toMatchObject({ lazy: true, active: true, component: 'report-page' });
    await page.close();
  });

  test('the old-users redirect route', async ({ context }) => {
    const page = await openApp(context, '/users/1');
    await expect(page.locator('p.user-detail')).toBeVisible();
    expect(find((await snapshot(page)).tree!, 'old-users')).toMatchObject({ config: { redirectTo: 'users/1' }, component: null, lazy: false, hooks: [] });
    expect(await hookCall(page, 'getRouteSource', '//old-users')).toEqual({ error: expect.any(String) });
    await page.close();
  });

  test('getRouteSource returns the routed component class and its canLoad', async ({ context }) => {
    const page = await openApp(context, '/users/1');
    await expect(page.locator('p.user-detail')).toBeVisible();
    const user = find((await snapshot(page)).tree!, 'users/:id')!;
    const canLoad = user.hooks!.findIndex((h) => h.name === 'canLoad' && h.source === 'component');
    const same = await page.evaluate(
      ({ id, componentId, index }) => {
        const h = (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        const Type = h.getRouteSource(id);
        return { type: Type === h.getComponentType(componentId), hook: h.getRouteSource(id, index) === Type.prototype.canLoad };
      },
      { id: user.id, componentId: user.componentId!, index: canLoad },
    );
    expect(same).toEqual({ type: true, hook: true });
    expect(await hookCall(page, 'getRouteSource', '/nope')).toEqual({ error: expect.any(String) });
    await page.close();
  });

  test('componentId of an active route matches the component tree', async ({ context }) => {
    const page = await openApp(context, '/users/1');
    await expect(page.locator('p.user-detail')).toBeVisible();
    const id = find((await snapshot(page)).tree!, 'users/:id')!.componentId;
    expect(id).toMatch(/^aui-\d+$/);
    const nodes: ComponentNode[] = [];
    const visit = (list: ComponentNode[]) => list.forEach((n) => (nodes.push(n), visit(n.children)));
    visit((await hookCall(page, 'getComponentTreeV2')).apps);
    expect(nodes.find((n) => n.componentId === id)?.name).toBe('user-detail');
    await page.close();
  });

  test('?noRouter reports no-router', async ({ context }) => {
    const page = await openApp(context, '/?noRouter');
    expect(await snapshot(page)).toEqual({ status: 'no-router', current: null, tree: null, isNavigating: false });
    expect(await navigate(page, '/users')).toEqual({ error: 'no-router' });
    await page.close();
  });

  test('routerLoad navigates the page', async ({ context }) => {
    const page = await openApp(context, '/');
    expect(await navigate(page, '/users/2')).toBe(true);
    await expect(page).toHaveURL(/\/users\/2$/);
    expect(await navigate(page, '')).toEqual({ error: expect.any(String) });
    await page.close();
  });

  test('routerLoad of an unknown route pushes a cancel event and no page error', async ({ context }) => {
    const page = await openApp(context, '/');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await collectPushed(page);
    expect(await navigate(page, '/nope')).toBe(true);
    await expect.poll(async () => (await pushed(page, 'navigation')).map((e) => e.channel)).toContain('au:router:navigation-cancel');
    expect((await pushed(page, 'navigation')).find((e) => e.channel === 'au:router:navigation-cancel')).toMatchObject({ instructions: 'nope', reason: 'guardsResult is true' });
    expect(errors).toEqual([]);
    await page.close();
  });

  test('a navigation whose component fails to load pushes an error event and no page error', async ({ context }) => {
    const page = await openApp(context, '/');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await collectPushed(page);
    expect(await navigate(page, '/users/fail')).toBe(true);
    await expect.poll(async () => (await pushed(page, 'navigation')).map((e) => e.channel)).toContain('au:router:navigation-error');
    const error = (await pushed(page, 'navigation')).find((e) => e.channel === 'au:router:navigation-error');
    expect(error.error).toContain('User fail could not be loaded');
    expect((await hookCall(page, 'getErrors')).find((e: any) => e.message.includes('User fail'))).toMatchObject({ source: 'navigation', route: '/users/fail' });
    expect(errors).toEqual([]);
    await page.close();
  });

  test('navigation events are pushed while Timeline recording is off', async ({ context }) => {
    const page = await openApp(context, '/');
    await collectPushed(page);
    await page.evaluate(() => (document.querySelector('a.nav-about') as HTMLElement).click());
    await expect(page).toHaveURL(/\/about$/);
    await expect.poll(async () => (await pushed(page, 'navigation')).map((e) => e.channel)).toEqual([
      'page-load',
      'au:router:navigation-start',
      'au:router:navigation-end',
    ]);
    const [, start, end] = await pushed(page, 'navigation');
    expect(start.id).toBe(end.id);
    expect(start.instructions).toContain('about');
    expect((await hookCall(page, 'getTimeline')).rows).toEqual([]);
    await page.close();
  });

  test('a typed URL that redirects is the first navigation of the page, also for a late hook', async ({ context }) => {
    const page = await openApp(context, '/old-users');
    await expect(page).toHaveURL(/\/users\/1$/);
    await collectPushed(page);
    await expect.poll(async () => (await pushed(page, 'navigation'))[0]).toEqual({
      channel: 'page-load', id: null, instructions: '/users/1', trigger: 'page load', redirectedFrom: '/old-users',
    });
    await hookCall(page, 'configureTimeline', { recording: true, layers: ['navigation'], bufferSize: 500 });
    const rows = (await hookCall(page, 'getTimeline')).rows;
    expect(rows.map((r: any) => r.title)).toEqual(['Page loaded at /old-users → /users/1']);
    expect(rows[0].detail).toEqual({ instructions: '/users/1', trigger: 'page load', redirectedFrom: '/old-users' });
    await page.close();
  });

  test('with Timeline recording on, one start and one end row per navigation', async ({ context }) => {
    const page = await openApp(context, '/');
    await collectPushed(page);
    await hookCall(page, 'configureTimeline', { recording: true, layers: ['navigation'], bufferSize: 500 });
    await page.evaluate(() => (document.querySelector('a.nav-about') as HTMLElement).click());
    await expect(page).toHaveURL(/\/about$/);
    await expect.poll(async () => (await pushed(page, 'navigation')).length).toBe(3);
    const titles = (await hookCall(page, 'getTimeline')).rows.filter((r: any) => r.layer === 'navigation').map((r: any) => r.title);
    expect(titles.filter((t: string) => t === 'Navigating to /about')).toHaveLength(1);
    expect(titles.filter((t: string) => t === 'Navigated to /about')).toHaveLength(1);
    await page.close();
  });
});
