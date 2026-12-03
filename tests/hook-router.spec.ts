import { describe, it, expect, mock } from 'bun:test';
import { findRouter, getRouterSnapshot, installRouterTap, installRouterTaps, load, routerLoad, type SnapshotDeps } from '@/hook/router';
import { getAppRecords } from '@/hook/apps';
import type { RouteNodeInfo, RouterSnapshot } from '@/shared/types';

function iface(friendlyName: string) {
  return { $isInterface: true, friendlyName };
}

const IContainer = iface('IContainer');
const IRouter = iface('IRouter');
const IRouteContext = iface('IRouteContext');
const ICurrentRoute = iface('ICurrentRoute');
const IEventAggregator = iface('IEventAggregator');

const resolver = (state: unknown) => ({ $isResolver: true, _state: state });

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
  class UserDetail {}
  const appDef = { name: 'my-app' };
  const userDef = { name: 'user-detail', Type: UserDetail };
  const config = (path: string, component: unknown, extra: { title?: unknown; data?: unknown } = {}) => ({
    id: path,
    path: [path],
    component,
    title: extra.title ?? null,
    data: extra.data ?? {},
  });
  const lazyRoute = { path: ['lazy'] };
  const rootCtx = {
    routeConfigContext: {
      childRoutes: [
        config('', HomePage, { title: 'Home' }),
        config('about', AboutPage, { title: 'About', data: { nav: true } }),
        config('users/:id', UserDetail, { title: 'User', data: { section: 'users' } }),
        Promise.resolve(config('later', HomePage)),
        lazyRoute,
      ],
    },
  };
  const userCtx = { routeConfigContext: { childRoutes: [] } };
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
  const appController = { vmKind: 'customElement', definition: appDef, container: fakeContainer([[IRouteContext, rootCtx]], container) };
  const decoy = { vmKind: 'customElement', definition: userDef, container: fakeContainer([[IRouteContext, {}]]) };
  const userController = { vmKind: 'customElement', definition: userDef, container: fakeContainer([], fakeContainer([[IRouteContext, userCtx]])) };
  const ids = new Map<unknown, string>([[appController, 'aui-1'], [decoy, 'aui-2'], [userController, 'aui-3']]);
  const deps: SnapshotDeps = {
    controllers: () => [appController, decoy, userController],
    getInstanceId: (c) => ids.get(c)!,
    sanitize: (value) => JSON.parse(JSON.stringify(value)),
    win: { location: { pathname: '/users/2', search: '?tab=posts', hash: '' }, document: { title: 'Fixture' } },
  };
  return { router, container, deps, rootNode, userNode };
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

  it('reports unsupported for only Aurelia 1 records', () => {
    expect(findRouter([v1()])).toEqual({ status: 'unsupported' });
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
      ['(lazy)', false],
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
    });
    expect(childByPath(root, '').component).toBe('home-page');
    expect(root.children.filter((c) => c.path === '(lazy)').map((c) => c.component)).toEqual([null, null]);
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
    expect(getRouterSnapshot([v1()], deps)).toEqual({ status: 'unsupported', current: null, tree: null, isNavigating: false });
  });

  it('survives a JSON round trip unchanged', () => {
    const { container, deps } = routerFixture();
    const snapshot = snapshotOf([v2(container)], deps);
    expect(JSON.parse(JSON.stringify(snapshot))).toEqual(snapshot);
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
    ea.publish(CHANNELS[2], { id: 8, instructions: tree('admin'), reason: 'guard' });
    ea.publish(CHANNELS[3], { id: 9, instructions: 'nope', error: new Error('no route') });
    expect(emit.mock.calls).toEqual([
      ['navigation', { channel: CHANNELS[0], id: 7, instructions: 'users/2', trigger: 'api' }],
      ['navigation', { channel: CHANNELS[1], id: 7, instructions: 'users/2', trigger: null }],
      ['navigation', { channel: CHANNELS[2], id: 8, instructions: 'admin', trigger: null }],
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

  it('skips Aurelia 1 records and subscribes once across calls', () => {
    const ea = fakeEa();
    const container = fakeContainer([[IEventAggregator, ea]]);
    const records = [{ ...v1(), container }, v2(container)];
    installRouterTaps(records, mock());
    installRouterTaps(records, mock());
    expect(ea.subscribe).toHaveBeenCalledTimes(4);
    const onlyV1 = fakeEa();
    installRouterTaps([{ ...v1(), container: fakeContainer([[IEventAggregator, onlyV1]]) }], mock());
    expect(onlyV1.subscribe).not.toHaveBeenCalled();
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

  it('returns false without a router', () => {
    expect(load(null, '/about')).toBe(false);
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
    expect(routerLoad([v2(fakeContainer([]))], '/about')).toBe(false);
    expect(routerLoad([v1()], '/about')).toBe(false);
  });
});
