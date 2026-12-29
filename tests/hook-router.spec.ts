import { describe, it, expect, mock } from 'bun:test';
import { componentRoute, findRouter, getRouteSource, getRouterSnapshot, installRouterTap, installRouterTaps, load, pageLoadNavigation, routerLoad, testRoute, type SnapshotDeps } from '@/hook/router';
import { v1RoutedComponents } from '@/hook/router-v1';
import { getAppRecords } from '@/hook/apps';
import { createComponentExtras } from '@/hook/component-extras';
import { createPatches } from '@/hook/vm-hooks';
import type { RouteNodeInfo, RouterSnapshot } from '@/shared/types';
import { v1Pipeline } from './helpers';

function iface(friendlyName: string) {
  return { $isInterface: true, friendlyName };
}

const IContainer = iface('IContainer');
const IRouter = iface('IRouter');
const IRouteContext = iface('IRouteContext');
const ICurrentRoute = iface('ICurrentRoute');
const IEventAggregator = iface('IEventAggregator');

const resolver = (state: unknown) => ({ $isResolver: true, _strategy: 0, _state: state });

function fakeContainer(entries: Array<[unknown, unknown]>, parent: any = null) {
  const c: any = { parent };
  const map = new Map<unknown, any>([[IContainer, resolver(c)]]);
  for (const [key, value] of entries) map.set(key, resolver(value));
  c._r = map;
  c.get = (key: unknown) => map.get(key)?._state;
  return c;
}

const v2 = (container: any) => ({ aurelia: {}, container, host: null, version: 2 as const });
const v1 = () => ({ aurelia: {}, container: null, host: null, version: 1 as const });

const META = (Symbol as any).metadata ?? Symbol.for('Symbol.metadata');

function routerFixture(options: { currentRoute?: unknown; isNavigating?: boolean } = {}) {
  class HomePage {}
  (HomePage as any)[META] = { 'au:resource:custom-element': { name: 'home-page' } };
  class AboutPage {
    static $au = { type: 'custom-element', name: 'about-page' };
  }
  class UserDetail {
    static $au = { type: 'custom-element', name: 'user-detail' };
    unloading() {}
    canLoad() {}
  }
  class MultiPage {
    static $au = { type: 'custom-element', name: 'multi-page' };
  }
  class AuditHooks {
    canUnload() {}
    loading() {}
  }
  class OtherHooks {
    loading() {}
  }
  const audit = { instance: new AuditHooks() };
  const lookup = { loading: [audit, { instance: new OtherHooks() }], canUnload: [audit] };
  const appDef = { name: 'my-app' };
  const userDef = { name: 'user-detail', Type: UserDetail };
  const config = (path: string | string[], component: unknown, extra: Record<string, unknown> = {}) => ({
    id: Array.isArray(path) ? path[0] : path,
    path: Array.isArray(path) ? path : [path],
    component,
    title: null,
    data: {},
    viewport: 'default',
    transitionPlan: null,
    caseSensitive: false,
    nav: true,
    redirectTo: null,
    fallback: null,
    routes: [],
    ...extra,
  });
  const lazyFactory = mock(() => Promise.resolve({ ReportPage: class {} }));
  const lazyResolve = mock(() => lazyFactory());
  const lazyRoute = { id: 'lazy', path: ['lazy'], title: 'Lazy', data: {}, nav: false, redirectTo: null, _resolve: lazyResolve };
  const raw = [
    { path: '', component: HomePage, title: 'Home' },
    { path: 'about', component: AboutPage, title: 'About' },
    { path: 'users/:id', component: UserDetail, title: 'User' },
    { path: 'later', component: Promise.resolve({}) },
    { path: 'lazy', component: lazyFactory, viewport: 'side', caseSensitive: true, transitionPlan: 'invoke-lifecycles' },
    { path: 'old', redirectTo: 'about' },
    { path: ['multi', 'm2'], component: () => Promise.resolve({}) },
  ];
  const rootCtx = {
    routeConfigContext: {
      config: config('', null, { routes: raw }),
      childRoutes: [
        config('', HomePage, { title: 'Home', id: 'home' }),
        config('about', AboutPage, { title: 'About', data: { nav: true } }),
        config('users/:id', UserDetail, { title: 'User', data: { section: 'users' } }),
        Promise.resolve(config('later', HomePage)),
        lazyRoute,
        config('old', null, { redirectTo: 'about' }),
        config(['multi', 'm2'], MultiPage),
      ],
    },
  };
  const userCtx = { routeConfigContext: { config: config('users/:id', UserDetail, { transitionPlan: 'replace' }), childRoutes: [] } };
  const userNode = {
    path: 'users/:id',
    finalPath: 'users/2',
    params: { id: '2' },
    queryParams: new URLSearchParams('tab=posts'),
    data: { section: 'users', fn: () => 1 },
    title: (node: any) => `User ${node.params.id}`,
    component: userDef,
    children: [],
    context: userCtx,
  };
  const rootNode = {
    path: '',
    finalPath: '',
    params: {},
    queryParams: new URLSearchParams('tab=posts'),
    data: {},
    title: null,
    component: appDef,
    children: [userNode],
    context: rootCtx,
  };
  const router = {
    routeTree: { root: rootNode },
    isNavigating: options.isNavigating ?? false,
    currentTr: { finalInstructions: { toPath: () => 'users/2' } },
    load: mock((_path: string) => Promise.resolve(true)),
  };
  const entries: Array<[unknown, unknown]> = [[IRouter, router]];
  if (options.currentRoute) entries.push([ICurrentRoute, options.currentRoute]);
  const container = fakeContainer(entries);
  const appController = { vmKind: 'customElement', definition: appDef, lifecycleHooks: lookup, container: fakeContainer([[IRouteContext, rootCtx]], container) };
  const decoy = { vmKind: 'customElement', definition: userDef, lifecycleHooks: {}, container: fakeContainer([[IRouteContext, {}]]) };
  const userController = { vmKind: 'customElement', definition: userDef, lifecycleHooks: lookup, container: fakeContainer([], fakeContainer([[IRouteContext, userCtx]])) };
  const ids = new Map<unknown, string>([[appController, 'aui-1'], [decoy, 'aui-2'], [userController, 'aui-3']]);
  const deps: SnapshotDeps = {
    controllers: () => [appController, decoy, userController],
    getInstanceId: (c) => ids.get(c)!,
    sanitize: (value) => JSON.parse(JSON.stringify(value)),
    win: { location: { pathname: '/users/2', search: '?tab=posts', hash: '' }, document: { title: 'Fixture' } },
  };
  return { router, container, deps, rootNode, userNode, rootCtx, userCtx, UserDetail, AuditHooks, OtherHooks, audit, lazyFactory, lazyResolve };
}

const snapshotOf = (records: any[], deps: SnapshotDeps) => getRouterSnapshot(records, deps) as RouterSnapshot;
const childByPath = (node: RouteNodeInfo, path: string) => node.children.find((c) => c.path === path)!;

describe('findRouter', () => {
  it('returns the router when IRouter has a routeTree', () => {
    const { router, container } = routerFixture();
    expect(findRouter([v2(container)])).toEqual({ router, container });
  });

  it('reports unsupported for an IRouter without routeTree (router-direct)', () => {
    const container = fakeContainer([[IRouter, { load() {} }]]);
    expect(findRouter([v2(container)])).toEqual({ status: 'unsupported' });
  });

  it('reports no-router for an Aurelia 1 app without a router', () => {
    expect(findRouter([v1()])).toEqual({ status: 'no-router' });
  });

  it('finds the router of a v2 record next to a v1 record', () => {
    const { router, container } = routerFixture();
    expect(findRouter([v1(), v2(container)])).toEqual({ router, container });
  });

  it('reports no-router when no app has IRouter', () => {
    expect(findRouter([v2(fakeContainer([]))])).toEqual({ status: 'no-router' });
  });

  it('reports no-router for an empty list', () => {
    expect(findRouter([])).toEqual({ status: 'no-router' });
  });

  it('finds a router in the second record', () => {
    const { router, container } = routerFixture();
    expect(findRouter([v2(fakeContainer([])), v2(container)])).toEqual({ router, container });
  });
});

describe('getRouterSnapshot', () => {
  it('maps the active node fields', () => {
    const { container, deps } = routerFixture();
    const snapshot = snapshotOf([v2(container)], deps);
    expect(snapshot.status).toBe('ok');
    const user = childByPath(snapshot.tree!, 'users/:id');
    expect(user).toMatchObject({
      path: 'users/:id',
      finalPath: 'users/2',
      component: 'user-detail',
      params: { id: '2' },
      queryParams: { tab: 'posts' },
      data: { section: 'users' },
      title: 'User 2',
      active: true,
    });
    expect(snapshot.tree).toMatchObject({ path: '', component: 'my-app', active: true, queryParams: { tab: 'posts' } });
  });

  it('fills params into a pattern finalPath (rc.2 stores the route pattern)', () => {
    const { container, deps, userNode } = routerFixture();
    userNode.finalPath = 'users/:id';
    expect(childByPath(snapshotOf([v2(container)], deps).tree!, 'users/:id').finalPath).toBe('users/2');
  });

  it('drops the residue suffix the router adds to a route with child routes', () => {
    const { container, deps, userNode } = routerFixture();
    userNode.path = 'users/:id/*$$residue';
    userNode.finalPath = 'users/:id/*$$residue';
    const root = snapshotOf([v2(container)], deps).tree!;
    expect(root.children.filter((c) => c.path.startsWith('users')).map((c) => [c.id, c.path, c.finalPath, c.active])).toEqual([['//users/:id', 'users/:id', 'users/2', true]]);
  });

  it('turns a throwing title function into null', () => {
    const { container, deps, userNode } = routerFixture();
    userNode.title = () => {
      throw new Error('no title');
    };
    expect(childByPath(snapshotOf([v2(container)], deps).tree!, 'users/:id').title).toBeNull();
  });

  it('lists configured routes that are not active as inactive leaves', () => {
    const { container, deps } = routerFixture();
    const root = snapshotOf([v2(container)], deps).tree!;
    expect(root.children.map((c) => [c.path, c.active])).toEqual([
      ['users/:id', true],
      ['', false],
      ['about', false],
      ['(lazy)', false],
      ['lazy', false],
      ['old', false],
      ['multi', false],
    ]);
    expect(childByPath(root, 'about')).toEqual({
      id: '//about',
      path: 'about',
      finalPath: '',
      component: 'about-page',
      params: {},
      queryParams: {},
      data: { nav: true },
      title: 'About',
      active: false,
      children: [],
      config: { viewport: 'default', transitionPlan: 'replace', caseSensitive: false, nav: true },
      lazy: false,
      hooks: [
        { name: 'loading', owner: 'AuditHooks', source: 'lifecycle' },
        { name: 'loading', owner: 'OtherHooks', source: 'lifecycle' },
        { name: 'canUnload', owner: 'AuditHooks', source: 'lifecycle' },
      ],
    });
    expect(childByPath(root, '').component).toBe('home-page');
    expect(root.children.filter((c) => !c.component).map((c) => c.path)).toEqual(['(lazy)', 'lazy', 'old']);
  });

  it('gives every node a stable id across snapshots', () => {
    const { container, deps } = routerFixture();
    const ids = (node: RouteNodeInfo): string[] => [node.id, ...node.children.flatMap(ids)];
    const first = ids(snapshotOf([v2(container)], deps).tree!);
    expect(first.slice(0, 2)).toEqual(['/', '//users/:id']);
    expect(ids(snapshotOf([v2(container)], deps).tree!)).toEqual(first);
  });

  it('mirrors isNavigating', () => {
    const idle = routerFixture();
    expect(snapshotOf([v2(idle.container)], idle.deps).isNavigating).toBe(false);
    const busy = routerFixture({ isNavigating: true });
    expect(snapshotOf([v2(busy.container)], busy.deps).isNavigating).toBe(true);
  });

  it('takes current from ICurrentRoute when it holds a path', () => {
    const { container, deps } = routerFixture({ currentRoute: { path: 'users/1', url: '/users/1', title: 'User 1' } });
    expect(snapshotOf([v2(container)], deps).current).toEqual({ path: 'users/1', url: '/users/1', title: 'User 1' });
  });

  it('makes a base-relative ICurrentRoute url absolute', () => {
    const { container, deps } = routerFixture({ currentRoute: { path: 'users/1', url: 'users/1?tab=a', title: '' } });
    expect(snapshotOf([v2(container)], deps).current).toEqual({ path: 'users/1', url: '/users/1?tab=a', title: null });
  });

  it('falls back to the current transition and location without ICurrentRoute', () => {
    const { container, deps } = routerFixture();
    expect(snapshotOf([v2(container)], deps).current).toEqual({ path: 'users/2', url: '/users/2?tab=posts', title: 'Fixture' });
  });

  it('falls back when ICurrentRoute has an empty path', () => {
    const { container, deps } = routerFixture({ currentRoute: { path: '', url: '', title: '' } });
    expect(snapshotOf([v2(container)], deps).current!.path).toBe('users/2');
  });

  it('links active nodes to the controller with the same definition and route context', () => {
    const { container, deps } = routerFixture();
    const root = snapshotOf([v2(container)], deps).tree!;
    expect(root.componentId).toBe('aui-1');
    expect(childByPath(root, 'users/:id').componentId).toBe('aui-3');
    expect(childByPath(root, 'about').componentId).toBeUndefined();
  });

  it('returns { error } when routeTree throws', () => {
    const { router, container, deps } = routerFixture();
    Object.defineProperty(router, 'routeTree', {
      get() {
        throw new Error('no route context');
      },
    });
    expect(getRouterSnapshot([v2(container)], deps)).toEqual({ error: 'no route context' });
  });

  it('reports no-router and unsupported without a tree', () => {
    const { deps } = routerFixture();
    expect(getRouterSnapshot([v2(fakeContainer([]))], deps)).toEqual({ status: 'no-router', current: null, tree: null, isNavigating: false });
    expect(getRouterSnapshot([v1()], deps)).toEqual({ status: 'no-router', current: null, tree: null, isNavigating: false });
  });

  it('survives a JSON round trip unchanged', () => {
    const { container, deps } = routerFixture();
    const snapshot = snapshotOf([v2(container)], deps);
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });
});

describe('route details (config, lazy, hooks)', () => {
  const rootOf = (f: ReturnType<typeof routerFixture>) => snapshotOf([v2(f.container)], f.deps).tree!;

  it('reports the effective config with defaults and omits unset optional keys', () => {
    const root = rootOf(routerFixture());
    expect(childByPath(root, 'users/:id').config).toEqual({ viewport: 'default', transitionPlan: 'replace', caseSensitive: false, nav: true });
    expect(childByPath(root, '').config.id).toBe('home');
    expect('id' in childByPath(root, 'about').config).toBe(false);
    expect(childByPath(root, 'old').config).toMatchObject({ redirectTo: 'about' });
    expect('redirectTo' in childByPath(root, 'about').config).toBe(false);
  });

  it('falls back to the viewport default and replace, not the app-wide router transition plan', () => {
    const f = routerFixture();
    f.userCtx.routeConfigContext.config.viewport = '';
    f.userCtx.routeConfigContext.config.transitionPlan = null as any;
    (f.router as any).options = { transitionPlan: 'invoke-lifecycles' };
    expect(childByPath(rootOf(f), 'users/:id').config).toMatchObject({ viewport: 'default', transitionPlan: 'replace' });
  });

  it('labels a function fallback and a function transition plan', () => {
    const f = routerFixture();
    Object.assign(f.userCtx.routeConfigContext.config, { fallback: function notFound() {}, transitionPlan: () => 'replace' });
    const snapshot = snapshotOf([v2(f.container)], f.deps);
    const config = childByPath(snapshot.tree!, 'users/:id').config;
    expect(config.fallback).toBe('ƒ notFound');
    expect(config.transitionPlan).toBe('ƒ');
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });

  it('flags lazy routes from the raw configuration', () => {
    const root = rootOf(routerFixture());
    expect(['', 'about', 'users/:id', 'old'].map((p) => childByPath(root, p).lazy)).toEqual([false, false, false, false]);
    expect(childByPath(root, '(lazy)').lazy).toBe(true);
    expect(childByPath(root, 'lazy').lazy).toBe(true);
  });

  it('keeps lazy after the lazy route was replaced by its config, matching any path of a multi-path entry', () => {
    const multi = childByPath(rootOf(routerFixture()), 'multi');
    expect(multi).toMatchObject({ lazy: true, component: 'multi-page' });
    expect(multi.hooks).toEqual(expect.any(Array));
  });

  it('shows an unloaded lazy route with its configured path and never calls its factory', () => {
    const f = routerFixture();
    const lazy = childByPath(rootOf(f), 'lazy');
    expect(lazy).toMatchObject({ id: '//lazy', component: null, hooks: null, lazy: true, title: 'Lazy', active: false });
    expect(lazy.config).toEqual({ viewport: 'side', transitionPlan: 'invoke-lifecycles', caseSensitive: true, nav: false });
    expect(f.lazyFactory).not.toHaveBeenCalled();
    expect(f.lazyResolve).not.toHaveBeenCalled();
  });

  it('keeps a pending promise entry as (lazy) with no hooks', () => {
    expect(childByPath(rootOf(routerFixture()), '(lazy)')).toMatchObject({ component: null, hooks: null, lazy: true });
  });

  it('lists component hooks in lifecycle order, then lifecycle hooks', () => {
    expect(childByPath(rootOf(routerFixture()), 'users/:id').hooks).toEqual([
      { name: 'canLoad', owner: 'user-detail', source: 'component' },
      { name: 'unloading', owner: 'user-detail', source: 'component' },
      { name: 'loading', owner: 'AuditHooks', source: 'lifecycle' },
      { name: 'loading', owner: 'OtherHooks', source: 'lifecycle' },
      { name: 'canUnload', owner: 'AuditHooks', source: 'lifecycle' },
    ]);
  });

  it('uses the parent controller lookup for inactive eager routes', () => {
    const f = routerFixture();
    const controllers = [...f.deps.controllers()] as any[];
    controllers[0].lifecycleHooks = { loaded: [{ instance: new f.OtherHooks() }] };
    expect(childByPath(rootOf(f), 'about').hooks).toEqual([{ name: 'loaded', owner: 'OtherHooks', source: 'lifecycle' }]);
  });

  it('gives a redirect route no hooks and no component', () => {
    expect(childByPath(rootOf(routerFixture()), 'old')).toMatchObject({ component: null, lazy: false, hooks: [] });
  });

  it('reports a throwing hook read on that node only', () => {
    const f = routerFixture();
    Object.defineProperty(f.UserDetail.prototype, 'canLoad', {
      get() {
        throw new Error('bad getter');
      },
    });
    const snapshot = snapshotOf([v2(f.container)], f.deps);
    expect(snapshot.status).toBe('ok');
    const user = childByPath(snapshot.tree!, 'users/:id');
    expect(user).toMatchObject({ hooksError: 'bad getter', hooks: [] });
    expect(user.config.viewport).toBe('default');
    expect(childByPath(snapshot.tree!, 'about').hooksError).toBeUndefined();
  });

  it('reports a throwing config read with default config', () => {
    const f = routerFixture();
    Object.defineProperty(f.userCtx.routeConfigContext.config, 'viewport', {
      get() {
        throw new Error('bad config');
      },
    });
    const user = childByPath(rootOf(f), 'users/:id');
    expect(user).toMatchObject({ configError: 'bad config', config: { viewport: 'default', transitionPlan: 'replace', caseSensitive: false, nav: true } });
  });
});

describe('getRouteSource', () => {
  const source = (f: ReturnType<typeof routerFixture>, id: string, target?: unknown) => getRouteSource([v2(f.container)], f.deps, id, target);

  it('returns the component class without a target', () => {
    const f = routerFixture();
    expect(source(f, '//users/:id')).toBe(f.UserDetail);
  });

  it('returns the component hook at an index', () => {
    const f = routerFixture();
    expect(source(f, '//users/:id', 0)).toBe(f.UserDetail.prototype.canLoad);
  });

  it('returns the original component hook while the profiler wraps it', () => {
    const f = routerFixture();
    const original = f.UserDetail.prototype.canLoad;
    const patches = createPatches();
    patches.wrapHooks(new f.UserDetail(), (orig, self, args) => orig.apply(self, args));
    expect(source(f, '//users/:id', 0)).toBe(original);
    patches.restore();
  });

  it('returns the lifecycle instance method at a lifecycle index', () => {
    const f = routerFixture();
    expect(source(f, '//users/:id', 2)).toBe(f.audit.instance.loading);
    expect(source(f, '//users/:id', 4)).toBe(f.audit.instance.canUnload);
  });

  it('returns the fallback function', () => {
    const f = routerFixture();
    const notFound = function notFound() {};
    Object.assign(f.userCtx.routeConfigContext.config, { fallback: notFound });
    expect(source(f, '//users/:id', 'fallback')).toBe(notFound);
  });

  it('returns the class of an inactive resolved route', () => {
    const f = routerFixture();
    expect((source(f, '//about') as any).$au.name).toBe('about-page');
  });

  it('refuses an unloaded lazy route without calling its factory', () => {
    const f = routerFixture();
    expect(source(f, '//lazy')).toEqual({ error: 'Component is not loaded yet' });
    expect(f.lazyFactory).not.toHaveBeenCalled();
    expect(f.lazyResolve).not.toHaveBeenCalled();
  });

  it('returns { error } for an unknown id, an out-of-range index, a missing fallback, a redirect and a throwing router', () => {
    const f = routerFixture();
    expect(source(f, '/nope')).toEqual({ error: expect.any(String) });
    expect(source(f, '//users/:id', 9)).toEqual({ error: expect.any(String) });
    expect(source(f, '//users/:id', 'fallback')).toEqual({ error: expect.any(String) });
    expect(source(f, '//old')).toEqual({ error: expect.any(String) });
    Object.defineProperty(f.router, 'routeTree', {
      get() {
        throw new Error('boom');
      },
    });
    expect(source(f, '//users/:id')).toEqual({ error: 'boom' });
  });

  it('returns { error } without a router', () => {
    const f = routerFixture();
    expect(getRouteSource([v2(fakeContainer([]))], f.deps, '/')).toEqual({ error: expect.any(String) });
  });
});

function fakeEa() {
  const handlers: Record<string, Array<(message: unknown) => void>> = {};
  return {
    handlers,
    subscribe: mock((channel: string, fn: (message: unknown) => void) => {
      (handlers[channel] ??= []).push(fn);
      return { dispose() {} };
    }),
    publish(channel: string, message: unknown) {
      for (const fn of handlers[channel] ?? []) fn(message);
    },
  };
}

const tree = (path: string) => ({ toPath: () => path });

describe('installRouterTap', () => {
  const CHANNELS = ['start', 'end', 'cancel', 'error'].map((kind) => `au:router:navigation-${kind}`);

  it('pushes one navigation event per router channel', () => {
    const ea = fakeEa();
    const emit = mock();
    expect(installRouterTap(fakeContainer([[IEventAggregator, ea]]), emit)).toBe(true);
    ea.publish(CHANNELS[0], { id: 7, instructions: tree('users/2'), trigger: 'api' });
    ea.publish(CHANNELS[1], { id: 7, instructions: tree('users/2'), finalInstructions: tree('users/2') });
    ea.publish(CHANNELS[2], { id: 8, instructions: tree('admin'), reason: 'guardsResult is false' });
    ea.publish(CHANNELS[3], { id: 9, instructions: 'nope', error: new Error('no route') });
    expect(emit.mock.calls).toEqual([
      ['navigation', { channel: CHANNELS[0], id: 7, instructions: 'users/2', trigger: 'api' }],
      ['navigation', { channel: CHANNELS[1], id: 7, instructions: 'users/2', trigger: null }],
      ['navigation', { channel: CHANNELS[2], id: 8, instructions: 'admin', trigger: null, reason: 'guardsResult is false' }],
      ['navigation', { channel: CHANNELS[3], id: 9, instructions: 'nope', trigger: null, error: 'no route' }],
    ]);
  });

  it.each([
    ['an Error', new Error('boom'), 'boom'],
    ['a string', 'plain', 'plain'],
    ['an object', { code: 42 }, '{"code":42}'],
  ])('turns %s error into a message string', (_name, error, message) => {
    const ea = fakeEa();
    const emit = mock();
    installRouterTap(fakeContainer([[IEventAggregator, ea]]), emit);
    ea.publish('au:router:navigation-error', { id: 1, instructions: tree('x'), error });
    expect(emit.mock.calls[0][1].error).toBe(message);
  });

  it('passes the reason of a cancel event only, and none when the router gives none', () => {
    const ea = fakeEa();
    const emit = mock();
    installRouterTap(fakeContainer([[IEventAggregator, ea]]), emit);
    ea.publish(CHANNELS[1], { id: 1, instructions: tree('a'), reason: 'guardsResult is true' });
    ea.publish(CHANNELS[2], { id: 2, instructions: tree('b') });
    expect(emit.mock.calls.map(([, event]) => 'reason' in event)).toEqual([false, false]);
  });

  it('hands the raw navigation error to onError', () => {
    const ea = fakeEa();
    const onError = mock();
    const error = new Error('AUR3401: no route');
    installRouterTap(fakeContainer([[IEventAggregator, ea]]), mock(), onError);
    ea.publish('au:router:navigation-end', { id: 1, instructions: tree('x') });
    ea.publish('au:router:navigation-error', { id: 2, instructions: tree('x'), error });
    expect(onError.mock.calls).toEqual([[error, '/x']]);
  });

  it('hands onError the route of a navigation whose lazy import failed', () => {
    const ea = fakeEa();
    const onError = mock();
    const error = new TypeError('Failed to fetch dynamically imported module: http://localhost/src/pages/user-page.ts');
    installRouterTap(fakeContainer([[IEventAggregator, ea]]), mock(), onError);
    ea.publish('au:router:navigation-error', { id: 3, instructions: tree('users/1'), error });
    expect(onError.mock.calls).toEqual([[error, '/users/1']]);
  });

  it('subscribes once when installed twice', () => {
    const ea = fakeEa();
    const container = fakeContainer([[IEventAggregator, ea]]);
    const emit = mock();
    installRouterTap(container, emit);
    installRouterTap(container, emit);
    expect(ea.subscribe).toHaveBeenCalledTimes(4);
    ea.publish('au:router:navigation-start', { id: 1, instructions: tree('a') });
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('only emits and never publishes or writes elsewhere', () => {
    const ea = fakeEa();
    const publish = spyOnPublish(ea);
    const emit = mock();
    installRouterTap(fakeContainer([[IEventAggregator, ea]]), emit);
    ea.publish('au:router:navigation-end', { id: 1, instructions: tree('a') });
    expect(publish).toHaveBeenCalledTimes(1);
    expect(emit.mock.calls.map((call) => call[0])).toEqual(['navigation']);
  });

  it('returns false without an event aggregator', () => {
    expect(installRouterTap(fakeContainer([]), mock())).toBe(false);
  });

  it('marks a navigation-end whose final instructions differ as redirected', () => {
    const ea = fakeEa();
    const emit = mock();
    installRouterTap(fakeContainer([[IEventAggregator, ea]]), emit);
    ea.publish('au:router:navigation-end', { id: 4, instructions: tree('old-users'), finalInstructions: tree('users/1') });
    expect(emit.mock.calls[0][1]).toEqual({ channel: 'au:router:navigation-end', id: 4, instructions: 'users/1', trigger: null, redirectedFrom: '/old-users' });
  });
});

function spyOnPublish(ea: ReturnType<typeof fakeEa>) {
  const original = ea.publish.bind(ea);
  const publish = mock(original);
  ea.publish = publish;
  return publish;
}

describe('installRouterTaps', () => {
  it('taps an app found by the $aurelia scan without a pre-hook', () => {
    const ea = fakeEa();
    const host: any = document.createElement('div');
    host.$aurelia = { container: fakeContainer([[IEventAggregator, ea]]) };
    document.body.appendChild(host);
    try {
      const emit = mock();
      installRouterTaps(getAppRecords(window, undefined), emit);
      ea.publish('au:router:navigation-start', { id: 3, instructions: tree('about'), trigger: 'popstate' });
      expect(emit).toHaveBeenCalledWith('navigation', { channel: 'au:router:navigation-start', id: 3, instructions: 'about', trigger: 'popstate' });
    } finally {
      host.remove();
    }
  });

  it('subscribes once across calls', () => {
    const ea = fakeEa();
    const container = fakeContainer([[IEventAggregator, ea]]);
    const records = [v2(container)];
    installRouterTaps(records, mock());
    installRouterTaps(records, mock());
    expect(ea.subscribe).toHaveBeenCalledTimes(4);
  });
});

describe('load', () => {
  it('starts a navigation for a non-empty path', () => {
    const { router } = routerFixture();
    expect(load(router, '/users/2')).toBe(true);
    expect(router.load).toHaveBeenCalledWith('/users/2');
  });

  it.each([[''], ['   '], [42], [null]])('rejects %p without navigating', (path) => {
    const { router } = routerFixture();
    expect(load(router, path)).toEqual({ error: expect.any(String) });
    expect(router.load).not.toHaveBeenCalled();
  });

  it('answers no-router without a router', () => {
    expect(load(null, '/about')).toEqual({ error: 'no-router' });
  });

  it('swallows a rejected navigation', async () => {
    const { router } = routerFixture();
    router.load.mockImplementation(() => Promise.reject(new Error('AUR3401')));
    const unhandled = mock();
    process.on('unhandledRejection', unhandled);
    try {
      expect(load(router, '/nope')).toBe(true);
      await new Promise((resolve) => setTimeout(resolve, 10));
      expect(unhandled).not.toHaveBeenCalled();
    } finally {
      process.off('unhandledRejection', unhandled);
    }
  });

  it('routerLoad finds the router from the app records', () => {
    const { router, container } = routerFixture();
    expect(routerLoad([v2(container)], '/about')).toBe(true);
    expect(router.load).toHaveBeenCalledWith('/about');
    expect(routerLoad([v2(fakeContainer([]))], '/about')).toEqual({ error: 'no-router' });
    expect(routerLoad([v1()], '/about')).toEqual({ error: 'no-router' });
  });
});

describe('pageLoadNavigation', () => {
  it('names a page load that a redirect route moved', () => {
    expect(pageLoadNavigation({ requestedUrl: 'http://x/old-users', finalUrl: 'http://x/users/1', t: 5 }))
      .toEqual({ channel: 'page-load', id: null, instructions: '/users/1', trigger: 'page load', redirectedFrom: '/old-users' });
  });

  it('keeps query and hash and has no redirect when the URL did not change', () => {
    expect(pageLoadNavigation({ requestedUrl: 'http://x/#/users/1?a=1', finalUrl: 'http://x/#/users/1?a=1', t: 5 }))
      .toEqual({ channel: 'page-load', id: null, instructions: '/#/users/1?a=1', trigger: 'page load' });
  });
});

// aurelia-router's AppRouter, found by shape in the v1 container (a _resolvers Map of StrategyResolver {strategy, state})
function v1RouterFixture(options: { isNavigating?: boolean } = {}) {
  const routes = [
    { route: '', name: 'home', title: 'Home', moduleId: 'pages/home-page', nav: true },
    { route: 'home', name: 'home', title: 'Home', moduleId: 'pages/home-page', nav: true },
    { route: 'about', name: 'about', title: 'About', moduleId: 'pages/about-page', nav: true, settings: { icon: 'i' } },
    { route: 'users/:id', name: 'user', title: 'User', moduleId: 'pages/user-detail' },
    { route: 'old-users', redirect: 'users/1' },
  ];
  const lookup: Record<string, Function[]> = {};
  const ea = {
    eventLookup: lookup,
    messageHandlers: [],
    publish: (channel: string, data: unknown) => (lookup[channel] ?? []).forEach((fn) => fn(data, channel)),
    subscribe: mock((channel: string, fn: Function) => void (lookup[channel] ??= []).push(fn)),
  };
  const router: any = {
    routes,
    viewPorts: { default: {} },
    isNavigating: !!options.isNavigating,
    title: 'Fixture',
    currentInstruction: { fragment: '/users/1', queryString: 'tab=a', params: { id: '1' }, queryParams: { tab: 'a' }, config: routes[3], viewPortInstructions: { default: {} as any } },
    navigate: mock(() => Promise.resolve(true)),
  };
  const container = { _resolvers: new Map<unknown, any>([[class Router {}, { strategy: 0, state: router }], [class EventAggregator {}, { strategy: 0, state: ea }]]), parent: null };
  const record = { aurelia: {}, container, host: null, version: 1 as const };
  const win = { location: { pathname: '/users/1', search: '?tab=a', hash: '' }, document: { title: 'User' } };
  const deps: SnapshotDeps = { controllers: () => [], getInstanceId: () => 'aui-1', sanitize: (v) => v, win };
  return { router, ea, record, deps, routes };
}

describe('Aurelia 1 router', () => {
  it('finds the AppRouter by shape', () => {
    const { router, record } = v1RouterFixture();
    expect(findRouter([record])).toEqual({ router, container: record.container });
  });

  it('snapshots the configured routes, the current route and a redirect', () => {
    const { record, deps } = v1RouterFixture({ isNavigating: true });
    const snapshot = getRouterSnapshot([record], deps) as RouterSnapshot;
    expect(snapshot.status).toBe('ok');
    expect(snapshot.version).toBe(1);
    expect(snapshot.isNavigating).toBe(true);
    expect(snapshot.current).toEqual({ path: 'users/1?tab=a', url: '/users/1?tab=a', title: 'User' });
    const tree = snapshot.tree!;
    expect([tree.id, tree.path, tree.active, tree.title]).toEqual(['/', '', true, 'Fixture']);
    expect(tree.children.map((n) => [n.id, n.path, n.component, n.active, n.finalPath, n.config.redirectTo ?? null])).toEqual([
      ['//', '', 'pages/home-page', false, '', null],
      ['//home', 'home', 'pages/home-page', false, '', null],
      ['//about', 'about', 'pages/about-page', false, '', null],
      ['//users/:id', 'users/:id', 'pages/user-detail', true, 'users/1', null],
      ['//old-users', 'old-users', null, false, '', 'users/1'],
    ]);
    const user = tree.children[3];
    expect([user.params, user.queryParams, user.title, user.config.nav, user.lazy]).toEqual([{ id: '1' }, { tab: 'a' }, 'User', false, false]);
    expect(tree.children[2].data).toEqual({ icon: 'i' });
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
  });

  it('nests a child router under the active route through its viewport instruction', () => {
    const { record, deps, router } = v1RouterFixture();
    const child: any = { routes: [{ route: 'profile', name: 'profile', moduleId: 'pages/profile' }], viewPorts: { default: {} }, navigate() {}, currentInstruction: { fragment: 'profile', params: {}, queryParams: {}, viewPortInstructions: {} } };
    child.currentInstruction.config = child.routes[0];
    router.currentInstruction.viewPortInstructions.default.childRouter = child;
    const tree = (getRouterSnapshot([record], deps) as RouterSnapshot).tree!;
    expect(tree.children[3].children.map((n) => [n.id, n.active, n.finalPath])).toEqual([['//users/:id/profile', true, 'profile']]);
  });

  it('keeps a route active when the instruction holds its child-route clone, without the wildcard param', () => {
    const { record, deps, router } = v1RouterFixture();
    const child: any = { routes: [{ route: 'profile', name: 'profile', moduleId: 'pages/profile' }], viewPorts: { default: {} }, navigate() {}, currentInstruction: { fragment: 'profile', params: {}, queryParams: {}, viewPortInstructions: {} } };
    child.currentInstruction.config = child.routes[0];
    router.currentInstruction.config = { ...router.routes[3], route: 'users/:id/*childRoute', hasChildRouter: true };
    router.currentInstruction.params = { id: '1', childRoute: 'profile' };
    router.currentInstruction.viewPortInstructions.default.childRouter = child;
    const user = (getRouterSnapshot([record], deps) as RouterSnapshot).tree!.children[3];
    expect([user.active, user.params, user.children.map((n) => [n.id, n.active])]).toEqual([true, { id: '1' }, [['//users/:id/profile', true]]]);
  });

  it('gives active routes the id of their viewport controller, on the app router and on a child router', () => {
    const { record, deps, router } = v1RouterFixture();
    const userController = { viewModel: {} };
    const profileController = { viewModel: {} };
    const ids = new Map<unknown, string>([[userController, 'aui-7'], [profileController, 'aui-8']]);
    const child: any = { routes: [{ route: 'profile', moduleId: 'pages/profile' }, { route: 'posts', moduleId: 'pages/posts' }], viewPorts: { default: {} }, navigate() {}, currentInstruction: { fragment: 'profile', params: {}, queryParams: {}, viewPortInstructions: { default: { controller: profileController } } } };
    child.currentInstruction.config = child.routes[0];
    Object.assign(router.currentInstruction.viewPortInstructions.default, { controller: userController, childRouter: child });
    const tree = (getRouterSnapshot([record], { ...deps, getInstanceId: (c) => ids.get(c)! }) as RouterSnapshot).tree!;
    const user = tree.children[3];
    expect(user.componentId).toBe('aui-7');
    expect(user.children.map((n) => n.componentId)).toEqual(['aui-8', undefined]);
    expect(tree.children.filter((n) => !n.active).map((n) => 'componentId' in n)).toEqual([false, false, false, false]);
  });

  it('finds the component of a page that the router kept by its view-model', () => {
    const { record, deps, router } = v1RouterFixture();
    const viewModel = {};
    const kept: any = { behavior: { elementName: 'user-detail' }, viewModel, container: {}, view: null };
    const root: any = { behavior: { elementName: 'app' }, viewModel: {}, container: record.container, view: { controllers: [kept] } };
    (record.aurelia as any).root = root;
    router.currentInstruction.viewPortInstructions.default = { strategy: 'no-change', component: { viewModel } };
    const tree = (getRouterSnapshot([record], { ...deps, getInstanceId: (c) => (c === kept ? 'aui-7' : 'aui-1') }) as RouterSnapshot).tree!;
    expect(tree.children[3].componentId).toBe('aui-7');
    expect(v1RoutedComponents(root, router.currentInstruction).map(({ name }) => name)).toEqual(['app', 'user-detail']);
  });

  it('leaves an active route without an id while its controller does not exist yet', () => {
    const { record, deps } = v1RouterFixture();
    expect('componentId' in (getRouterSnapshot([record], deps) as RouterSnapshot).tree!.children[3]).toBe(false);
  });

  describe('route of a component (extractRouteInfo)', () => {
    function routed(viewModel: Record<string, unknown>) {
      const f = v1RouterFixture();
      const controller = { viewModel };
      f.router.currentInstruction.queryString = '';
      f.router.currentInstruction.fragment = 'users/1';
      f.router.currentInstruction.viewPortInstructions.default.controller = controller;
      const host: any = document.createElement('div');
      host.aurelia = { root: {}, container: f.record.container };
      document.body.appendChild(host);
      const deps = { ...f.deps, getInstanceId: (c: unknown) => (c === controller ? 'aui-7' : 'aui-1') };
      const extras = createComponentExtras({ detectControllerVersion: () => 1, formatPreview: (v) => v, getInstanceId: deps.getInstanceId, pre: { version: 1, apps: [] }, routerDeps: deps, setValueOnDebugInfo: (d) => d });
      const info = extras.extractRouteInfo(controller);
      host.remove();
      return info;
    }

    it('takes the path and params from the router tree when the view-model has no routeConfig', () => {
      const info = routed({});
      expect([info?.currentRoute, info?.params]).toEqual(['/users/1', [{ name: 'id', value: '1' }]]);
    });

    it('keeps a routeConfig the app set', () => {
      expect(routed({ routeConfig: { route: 'users/:id' } })?.currentRoute).toBe('users/:id');
    });
  });

  it('marks only the matching route of an array config active', () => {
    const { record, deps, router } = v1RouterFixture();
    router.currentInstruction.config = router.routes[1];
    const tree = (getRouterSnapshot([record], deps) as RouterSnapshot).tree!;
    expect(tree.children.map((n) => n.active)).toEqual([false, true, false, false, false]);
  });

  describe('hooks and sources', () => {
    class AuthorizeStep {
      run(_: unknown, next: () => unknown) {
        return next();
      }
    }
    class ScrollStep {
      run(_: unknown, next: () => unknown) {
        return next();
      }
    }
    class UserDetail {
      canActivate() {
        return true;
      }
      activate() {}
    }
    const slot = (slotName: string, steps: unknown[]) => ({ slotName, steps });

    function withHooks() {
      const f = v1RouterFixture();
      const loadModule = mock();
      f.router.container = { get: mock() };
      f.router.loader = { loadModule };
      f.router.pipelineProvider = {
        steps: [class BuildNavigationPlan {}, slot('authorize', [AuthorizeStep]), slot('preActivate', []), slot('preRender', []), slot('postRender', [new ScrollStep()])],
      };
      f.router.currentInstruction.viewPortInstructions.default.component = { viewModel: new UserDetail() };
      return { ...f, loadModule };
    }

    it('lists the pipeline steps on the root in pipeline order', () => {
      const { record, deps } = withHooks();
      const tree = (getRouterSnapshot([record], deps) as RouterSnapshot).tree!;
      expect(tree.hooks).toEqual([
        { name: 'authorize', owner: 'AuthorizeStep', source: 'pipeline' },
        { name: 'postRender', owner: 'ScrollStep', source: 'pipeline' },
      ]);
    });

    it('lists no hooks on the root when the router has no steps', () => {
      const { record, deps } = v1RouterFixture();
      expect((getRouterSnapshot([record], deps) as RouterSnapshot).tree!.hooks).toEqual([]);
    });

    it('lists the implemented hooks of the active view-model and leaves inactive routes without hooks', () => {
      const { record, deps, router, loadModule } = withHooks();
      const tree = (getRouterSnapshot([record], deps) as RouterSnapshot).tree!;
      expect(tree.children[3].hooks).toEqual([
        { name: 'canActivate', owner: 'UserDetail', source: 'component' },
        { name: 'activate', owner: 'UserDetail', source: 'component' },
      ]);
      expect(tree.children.filter((n) => !n.active).map((n) => n.hooks)).toEqual([null, null, null, null]);
      expect(loadModule).not.toHaveBeenCalled();
      expect(router.container.get).not.toHaveBeenCalled();
    });

    it('serves the active class, a hook and a step run as sources', () => {
      const { record, deps } = withHooks();
      expect(getRouteSource([record], deps, '//users/:id')).toBe(UserDetail);
      expect(getRouteSource([record], deps, '//users/:id', 1)).toBe(UserDetail.prototype.activate);
      expect(getRouteSource([record], deps, '/', 0)).toBe(AuthorizeStep.prototype.run);
      expect(getRouteSource([record], deps, '/', 1)).toBe(ScrollStep.prototype.run);
    });

    it('refuses inactive, redirect and unknown routes', () => {
      const { record, deps } = withHooks();
      expect(getRouteSource([record], deps, '//about')).toEqual({ error: 'Component is not loaded yet' });
      expect(getRouteSource([record], deps, '//old-users')).toEqual({ error: 'Redirect routes have no component' });
      expect(getRouteSource([record], deps, '//nope')).toEqual({ error: 'Route //nope not found' });
      expect(getRouteSource([record], deps, '//users/:id', 9)).toEqual({ error: 'Hook 9 not found' });
    });

    describe('root route component', () => {
      class App {}
      class Shell {}

      it('names the root after the app root controller that holds the router view-model', () => {
        const { record, deps, router } = withHooks();
        const app = new App();
        router.container.viewModel = app;
        (record.aurelia as any).root = { behavior: { elementName: 'app' }, viewModel: app };
        expect((getRouterSnapshot([record], deps) as RouterSnapshot).tree!.component).toBe('app');
        expect(getRouteSource([record], deps, '/')).toBe(App);
        expect(getRouteSource([record], deps, '/', 0)).toBe(AuthorizeStep.prototype.run);
      });

      it('names the root after the view-model class when no app root holds it', () => {
        const { record, deps, router } = withHooks();
        router.container.viewModel = new Shell();
        (record.aurelia as any).root = { behavior: { elementName: 'app' }, viewModel: new App() };
        expect((getRouterSnapshot([record], deps) as RouterSnapshot).tree!.component).toBe('Shell');
        expect(getRouteSource([record], deps, '/')).toBe(Shell);
      });

      it('keeps the root without a component when the router has no view-model', () => {
        const { record, deps } = withHooks();
        expect((getRouterSnapshot([record], deps) as RouterSnapshot).tree!.component).toBeNull();
        expect(getRouteSource([record], deps, '/')).toEqual({ error: 'Component class not found' });
      });
    });
  });

  it('navigates with router.navigate', () => {
    const { record, router } = v1RouterFixture();
    expect(routerLoad([record], '/about')).toBe(true);
    expect(router.navigate).toHaveBeenCalledWith('/about');
  });

  it('turns router:navigation:* publishes into Router History events with ids', () => {
    const { record, ea } = v1RouterFixture();
    const emit = mock();
    installRouterTaps([record], emit);
    installRouterTaps([record], emit);
    const instruction = { fragment: '/about', queryString: '' };
    ea.publish('router:navigation:processing', { instruction });
    ea.publish('router:navigation:success', { instruction, result: { completed: true } });
    ea.publish('router:navigation:complete', { instruction });
    const other = { fragment: '/nope', queryString: 'x=1' };
    ea.publish('router:navigation:processing', { instruction: other });
    ea.publish('router:navigation:error', { instruction: other, result: { output: new Error('no route') } });
    ea.publish('router:navigation:canceled', { instruction: other, result: {} });
    const events = emit.mock.calls.map(([, e]) => e);
    const [first, second] = [events[0].id, events[2].id];
    expect(second).toBe(first + 1);
    expect(events).toEqual([
      { channel: 'au:router:navigation-start', id: first, instructions: 'about', trigger: null },
      { channel: 'au:router:navigation-end', id: first, instructions: 'about', trigger: null },
      { channel: 'au:router:navigation-start', id: second, instructions: 'nope?x=1', trigger: null },
      { channel: 'au:router:navigation-error', id: second, instructions: 'nope?x=1', trigger: null, error: 'no route' },
      { channel: 'au:router:navigation-cancel', id: second, instructions: 'nope?x=1', trigger: null },
    ]);
  });

  it('hands the raw v1 navigation error to onError', () => {
    const { record, ea } = v1RouterFixture();
    const onError = mock();
    const error = new Error('no route');
    installRouterTaps([record], mock(), onError);
    ea.publish('router:navigation:success', { instruction: { fragment: 'a' }, result: {} });
    ea.publish('router:navigation:error', { instruction: { fragment: 'b' }, result: { output: error } });
    ea.publish('router:navigation:error', { instruction: { fragment: 'users/1', queryString: '' }, result: { output: error } });
    expect(onError.mock.calls).toEqual([[error, '/b'], [error, '/users/1']]);
  });

  it('gives a v1 navigation the trigger the router read at processing: popstate for Back or Forward, api otherwise, none for the first', () => {
    const { record, ea, router } = v1RouterFixture();
    const emit = mock();
    installRouterTaps([record], emit);
    const navigate = (fragment: string, flags: Record<string, boolean>) => {
      const instruction = { fragment, queryString: '', router };
      Object.assign(router, flags);
      ea.publish('router:navigation:processing', { instruction });
      Object.assign(router, { isNavigatingFirst: false, isNavigatingBack: false, isNavigatingForward: false });
      router.currentInstruction = instruction;
      ea.publish('router:navigation:success', { instruction, result: { completed: true } });
    };
    navigate('home', { isNavigatingFirst: true });
    navigate('about', {});
    navigate('home', { isNavigatingBack: true });
    navigate('about', { isNavigatingForward: true });
    expect(emit.mock.calls.map(([, e]) => [e.channel.slice(21), e.instructions, e.trigger])).toEqual([
      ['start', 'home', null],
      ['end', 'home', null],
      ['start', 'about', 'api'],
      ['end', 'about', 'api'],
      ['start', 'home', 'popstate'],
      ['end', 'home', 'popstate'],
      ['start', 'about', 'popstate'],
      ['end', 'about', 'popstate'],
    ]);
  });

  // tests/hook-v1-guard.spec.ts has the cases with aurelia-router itself, where the packages of the fixture are installed
  it.each([
    ['canceled', 4, 'canActivate of InvoiceList'],
    ['canceled', 3, 'authorize of RoleStep'],
    ['canceled', 1, 'canDeactivate of Home'],
    ['canceled', 2, undefined],
    ['canceled', 5, undefined],
    ['error', 4, undefined],
  ])('gives a v1 navigation that ends as %s at step %i the guard %p', async (outcome, last, guard) => {
    const { record, ea, router } = v1RouterFixture();
    class RoleStep {}
    class Home {
      canDeactivate() {}
    }
    class InvoiceList {
      canActivate() {}
    }
    const slot = (slotName: string, steps: unknown[] = []) => ({ slotName, steps });
    const ran: number[] = [];
    router.pipelineProvider = {
      steps: [class {}, class {}, class {}, slot('authorize', [RoleStep]), class {}, slot('preActivate', [class {}]), class {}, class {}, slot('preRender'), class {}, slot('postRender')],
      createPipeline: () => v1Pipeline(Array.from({ length: 9 }, (_, i) => (_instruction, next) => (ran.push(i), i < last ? next() : { completed: false }))),
    };
    const emit = mock();
    installRouterTaps([record], emit);
    const instruction = { fragment: 'invoices', router, plan: { default: { strategy: 'replace', prevComponent: { viewModel: new Home() } } }, viewPortInstructions: { default: { component: { viewModel: new InvoiceList() } } } };
    ea.publish('router:navigation:processing', { instruction });
    const result = await router.pipelineProvider.createPipeline(true).run(instruction);
    ea.publish(`router:navigation:${outcome}`, { instruction, result });
    expect(ran).toHaveLength(last + 1);
    expect(emit.mock.calls.at(-1)![1].guard).toBe(guard);
  });

  it.each([
    ['success', [{ completed: true }], 'authorize of RoleStep'],
    ['success', [{ completed: true }, { completed: true }], undefined],
    ['canceled', [{ completed: false }], 'authorize of RoleStep'],
  ])('names the v1 guard behind a redirect that ends as %s after %j', async (outcome, later, guard) => {
    const { record, ea, router } = v1RouterFixture();
    class RoleStep {}
    const results: any[] = [{ completed: false, output: { navigate() {} } }, ...later];
    router.pipelineProvider = {
      steps: [0, 0, 0, { slotName: 'authorize', steps: [RoleStep] }, 0, { slotName: 'preActivate' }],
      createPipeline: () => v1Pipeline(Array.from({ length: 4 }, (_, i) => (_instruction, next) => (i < 3 ? next() : results.shift()))),
    };
    const emit = mock();
    installRouterTaps([record], emit);
    const instruction = { fragment: 'invoices', router, plan: {} };
    ea.publish('router:navigation:processing', { instruction });
    let result: unknown;
    while (results.length) result = await router.pipelineProvider.createPipeline(true).run(instruction);
    if (outcome === 'success') router.currentInstruction = { fragment: 'orders' };
    ea.publish(`router:navigation:${outcome}`, { instruction, result });
    expect(emit.mock.calls.at(-1)![1].guard).toBe(guard);
  });

  it('marks a v1 navigation that the router redirected to another instruction', () => {
    const { record, ea, router } = v1RouterFixture();
    const emit = mock();
    installRouterTaps([record], emit);
    const instruction = { fragment: 'old-users', queryString: '', router };
    ea.publish('router:navigation:processing', { instruction });
    router.currentInstruction = { fragment: 'users/1', queryString: '' };
    ea.publish('router:navigation:success', { instruction, result: { completed: true } });
    expect(emit.mock.calls.map(([, e]) => e)[1]).toEqual({ channel: 'au:router:navigation-end', id: expect.any(Number), instructions: 'users/1', trigger: 'api', redirectedFrom: '/old-users' });
  });
});

describe('testRoute', () => {
  // @aurelia/router: RouteConfigContext.recognize returns one $RecognizedRoute per level
  function v2Fixture(options: { fallback?: unknown } = {}) {
    const configs: Record<string, any> = {
      'users/:id': { path: 'users/:id' },
      'old-users': { path: 'old-users', redirectTo: 'users/1' },
    };
    const recognize = mock((path: string) => {
      if (path === 'users/2') return [{ route: { endpoint: { route: { path: 'users/:id', handler: configs['users/:id'] } }, params: { id: '2', $$residue: null } }, residue: null }];
      if (path === 'old-users') return [{ route: { endpoint: { route: { path: 'old-users', handler: configs['old-users'] } }, params: {} }, residue: null }];
      if (path === 'users/2/posts') return [{ route: { endpoint: { route: { path: 'users/:id/*$$residue', handler: configs['users/:id'] } }, params: { id: '2', $$residue: 'posts' } }, residue: 'posts' }];
      // Unknown paths land on the residue route the router adds for child routing
      return [{ route: { endpoint: { route: { path: '/*$$residue', handler: {} } }, params: { $$residue: path } }, residue: path }];
    });
    const router = { routeTree: { root: { context: { routeConfigContext: { recognize, config: { fallback: options.fallback } } } } }, load: mock() };
    const container = fakeContainer([[IRouter, router]]);
    return { router, recognize, record: v2(container) };
  }

  it('matches a v2 path with params and query and never navigates', () => {
    const { router, recognize, record } = v2Fixture();
    expect(testRoute([record], '/users/2?tab=info')).toEqual({ route: 'users/:id', params: { id: '2' }, query: { tab: 'info' } });
    expect(recognize).toHaveBeenCalledWith('users/2');
    expect(router.load).not.toHaveBeenCalled();
  });

  it('names the route of a v2 path whose rest is left for a child router', () => {
    const { record } = v2Fixture();
    expect(testRoute([record], '/users/2/posts')).toEqual({ route: 'users/:id', params: { id: '2' }, query: {}, rest: 'posts' });
  });

  it('reports a v2 redirect target', () => {
    const { record } = v2Fixture();
    expect(testRoute([record], 'old-users')).toEqual({ route: 'old-users', params: {}, query: {}, redirectTo: 'users/1' });
  });

  it('reports no match, with the fallback when one is configured', () => {
    expect(testRoute([v2Fixture().record], '/foo')).toEqual({ route: null, params: {}, query: {} });
    expect(testRoute([v2Fixture({ fallback: 'not-found' }).record], '/foo')).toEqual({ route: null, params: {}, query: {}, fallback: 'not-found' });
  });

  it('matches through the aurelia-router recognizers, child routes included, without navigating', () => {
    const { router, record } = v1RouterFixture();
    const users = { route: 'users/:id' };
    const childOf = { route: 'reports/*childRoute', redirect: undefined };
    router._recognizer = { recognize: (path: string) => (path === 'users/2' ? [{ handler: users, params: { id: '2' } }] : undefined) };
    router._childRecognizer = { recognize: (path: string) => (path === 'reports/q1' ? [{ handler: childOf, params: { childRoute: 'q1' } }] : undefined) };
    expect(testRoute([record], '/users/2?tab=info')).toEqual({ route: 'users/:id', params: { id: '2' }, query: { tab: 'info' } });
    expect(testRoute([record], 'reports/q1')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q1' });
    expect(testRoute([record], 'nope')).toEqual({ route: null, params: {}, query: {} });
    expect(router.navigate).not.toHaveBeenCalled();
  });

  // aurelia-router: on reports/q1 the current instruction holds the /*childRoute clone and its viewport the child router
  function v1Nested(childRoutes: Record<string, { handler: any; params: Record<string, string> }> = { q1: { handler: { route: ':quarter' }, params: { quarter: 'q1' } } }) {
    const f = v1RouterFixture();
    const reports = { route: 'reports' };
    const clone = { route: 'reports/*childRoute', hasChildRouter: true };
    f.router._recognizer = { recognize: (path: string) => (path === 'reports' ? [{ handler: reports, params: {} }] : undefined) };
    f.router._childRecognizer = { recognize: (path: string) => (path.startsWith('reports/') ? [{ handler: clone, params: { childRoute: path.slice(8) } }] : undefined) };
    const child: any = {
      routes: [],
      viewPorts: { default: {} },
      currentInstruction: null,
      navigate: mock(() => Promise.resolve(true)),
      _recognizer: { recognize: (path: string) => (childRoutes[path] ? [childRoutes[path]] : undefined) },
      _childRecognizer: { recognize: () => undefined },
    };
    f.router.currentInstruction = { fragment: 'reports/q1', params: { childRoute: 'q1' }, queryParams: {}, config: clone, viewPortInstructions: { default: { childRouter: child } } };
    return { ...f, child, reports, clone };
  }

  it('asks the open child router for the rest of a v1 path without navigating', () => {
    const { record, router, child } = v1Nested();
    expect(testRoute([record], '/reports/q1')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q1', child: { route: ':quarter', params: { quarter: 'q1' }, query: {} } });
    expect(testRoute([record], '/reports/q9')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q9', child: { route: null, params: {}, query: {} } });
    expect(router.navigate).not.toHaveBeenCalled();
    expect(child.navigate).not.toHaveBeenCalled();
  });

  it('asks the child router when the parent route is open on its own path', () => {
    const { record, router, reports } = v1Nested();
    router.currentInstruction.config = reports;
    expect(testRoute([record], 'reports/q1')).toMatchObject({ route: 'reports', child: { route: ':quarter' } });
  });

  it('reports a redirect of the v1 child router', () => {
    const { record } = v1Nested({ old: { handler: { route: 'old', redirect: 'q4' }, params: {} } });
    expect(testRoute([record], 'reports/old')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'old', child: { route: 'old', params: {}, query: {}, redirectTo: 'q4' } });
  });

  it('leaves the rest unchecked when the v1 route is open without a child router', () => {
    const { record, router } = v1Nested();
    router.currentInstruction.viewPortInstructions = { default: {} };
    expect(testRoute([record], 'reports/q1')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q1' });
  });

  // @aurelia/router: the open reports node's RouteContext holds the child RouteConfigContext with the :quarter recognizer
  function v2Nested(childRecognize: (path: string) => any = (path) => (/^q\d$/.test(path) ? [{ route: { endpoint: { route: { path: ':quarter', handler: {} } }, params: { quarter: path } }, residue: null }] : null)) {
    const recognize = mock((path: string) => {
      if (path === 'reports') return [{ route: { endpoint: { route: { path: 'reports', handler: {} } }, params: {} }, residue: null }];
      if (path.startsWith('reports/')) return [{ route: { endpoint: { route: { path: 'reports/*$$residue', handler: {} } }, params: { $$residue: path.slice(8) } }, residue: path.slice(8) }];
      return null;
    });
    const child = { recognize: mock(childRecognize), config: {} };
    const reports = { path: 'reports', context: { routeConfigContext: child }, children: [] };
    const router = { routeTree: { root: { context: { routeConfigContext: { recognize, config: {} } }, children: [reports] } }, load: mock() };
    return { router, child, reports, record: v2(fakeContainer([[IRouter, router]])) };
  }

  it('asks the open v2 route node for the rest of the path without loading', () => {
    const { record, router, child } = v2Nested();
    expect(testRoute([record], '/reports/q2')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q2', child: { route: ':quarter', params: { quarter: 'q2' }, query: {} } });
    expect(testRoute([record], '/reports/q9x')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q9x', child: { route: null, params: {}, query: {} } });
    expect(child.recognize).toHaveBeenCalledWith('q2');
    expect(router.load).not.toHaveBeenCalled();
  });

  it('leaves the rest unchecked when the v2 route is not open', () => {
    const { record, router, child } = v2Nested();
    router.routeTree.root.children = [];
    expect(testRoute([record], 'reports/q2')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q2' });
    expect(child.recognize).not.toHaveBeenCalled();
  });

  it('asks the empty child context of an open v2 route without child routes', () => {
    const { record, child } = v2Nested(() => null);
    expect(testRoute([record], 'reports/x')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'x', child: { route: null, params: {}, query: {} } });
    expect(child.recognize).toHaveBeenCalledWith('x');
  });

  it('reports a redirect and an error of the v2 child level without throwing', () => {
    const redirect = v2Nested(() => [{ route: { endpoint: { route: { path: 'old', handler: { redirectTo: 'q4' } } }, params: {} }, residue: null }]);
    expect(testRoute([redirect.record], 'reports/old')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'old', child: { route: 'old', params: {}, query: {}, redirectTo: 'q4' } });
    const failing = v2Nested(() => {
      throw new Error('boom');
    });
    expect(testRoute([failing.record], 'reports/q2')).toEqual({ route: 'reports', params: {}, query: {}, rest: 'q2', child: { route: null, params: {}, query: {}, error: 'boom' } });
  });

  it('rejects an empty path and a page without a router', () => {
    expect(testRoute([v2Fixture().record], '  ')).toEqual({ error: 'Path must be a non-empty string' });
    expect(testRoute([v2(fakeContainer([]))], '/a')).toEqual({ error: 'No router found' });
  });
});

describe('componentRoute', () => {
  const node = (id: string, extra: Partial<RouteNodeInfo> = {}): RouteNodeInfo =>
    ({ id, path: id, finalPath: '', component: null, params: {}, queryParams: {}, data: {}, title: null, active: false, children: [], config: {}, lazy: false, hooks: [], ...extra }) as RouteNodeInfo;
  const snapshot = (tree: RouteNodeInfo): RouterSnapshot => ({ status: 'ok', current: { path: 'users/2', url: '/users/2', title: '' }, tree, isNavigating: false });

  it('finds the path and params of the route node that renders the component', () => {
    const users = node('//users/:id', { active: true, componentId: 'aui-17', finalPath: 'users/2', params: { id: '2' } });
    const tree = node('/', { componentId: 'aui-1', children: [node('//about'), users] });
    expect(componentRoute(snapshot(tree), 'aui-17')).toEqual({ path: '/users/2', params: [{ name: 'id', value: '2' }] });
    expect(componentRoute(snapshot(tree), 'aui-99')).toBeNull();
    expect(componentRoute({ error: 'boom' }, 'aui-17')).toBeNull();
  });
});
