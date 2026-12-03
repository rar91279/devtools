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
    ]);
    expect((await snapshot(page)).current).toMatchObject({ path: 'users/1', url: expect.stringMatching(/\/users\/1$/) });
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
    expect((await pushed(page, 'navigation')).find((e) => e.channel === 'au:router:navigation-cancel').instructions).toBe('nope');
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
    expect(errors).toEqual([]);
    await page.close();
  });

  test('navigation events are pushed while Timeline recording is off', async ({ context }) => {
    const page = await openApp(context, '/');
    await collectPushed(page);
    await page.evaluate(() => (document.querySelector('a.nav-about') as HTMLElement).click());
    await expect(page).toHaveURL(/\/about$/);
    await expect.poll(async () => (await pushed(page, 'navigation')).map((e) => e.channel)).toEqual([
      'au:router:navigation-start',
      'au:router:navigation-end',
    ]);
    const [start, end] = await pushed(page, 'navigation');
    expect(start.id).toBe(end.id);
    expect(start.instructions).toContain('about');
    expect((await hookCall(page, 'getTimeline')).rows).toEqual([]);
    await page.close();
  });

  test('with Timeline recording on, one start and one end row per navigation', async ({ context }) => {
    const page = await openApp(context, '/');
    await collectPushed(page);
    await hookCall(page, 'configureTimeline', { recording: true, layers: ['navigation'], bufferSize: 500 });
    await page.evaluate(() => (document.querySelector('a.nav-about') as HTMLElement).click());
    await expect(page).toHaveURL(/\/about$/);
    await expect.poll(async () => (await pushed(page, 'navigation')).length).toBe(2);
    const titles = (await hookCall(page, 'getTimeline')).rows.filter((r: any) => r.layer === 'navigation').map((r: any) => r.title);
    expect(titles.filter((t: string) => t === 'navigation-start')).toHaveLength(1);
    expect(titles.filter((t: string) => t === 'navigation-end')).toHaveLength(1);
    await page.close();
  });
});
