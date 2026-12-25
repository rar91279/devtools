import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { getAppRecords, getApps } from '@/hook/apps';
import { importFresh } from './helpers';

const w = window as any;

function prehook(overrides: Record<string, unknown> = {}) {
  return { __au_devtools_prehook__: 1, apps: [], buffer: [], dropped: 0, version: null, emit() {}, redux: { connections: [], shim: null }, ...overrides } as any;
}

beforeEach(() => {
  jest.useFakeTimers();
  document.body.innerHTML = '';
  delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
});

afterEach(() => {
  // A hook left recording keeps its document listeners and would patch the next file's event aggregator first
  const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  hook?.configureTimeline?.({ recording: false });
  hook?.stopProfiling?.();
  hook?.configureMessageLog?.({ recording: false });
  jest.runOnlyPendingTimers();
  jest.clearAllTimers();
  jest.useRealTimers();
  delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
});

describe('hook index attaches to the pre-hook', () => {
  it('keeps the pre-hook object and marks it installed', async () => {
    const pre = prehook();
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = pre;
    await importFresh('@/hook/index.ts');
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__).toBe(pre);
    expect(pre.__au_devtools_installed__).toBe(__HOOK_BUILD__);
    expect(pre.__au_devtools_prehook__).toBe(1);
    expect(typeof pre.getApps).toBe('function');
    expect(typeof pre.getComponentTree).toBe('function');
    expect(pre.Aurelia).toBeUndefined();
  });

  it('installs a fresh hook when no pre-hook exists', async () => {
    const host = document.createElement('my-app') as any;
    host.$aurelia = { container: {} };
    document.body.appendChild(host);
    await importFresh('@/hook/index.ts');
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.__au_devtools_installed__).toBe(__HOOK_BUILD__);
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getApps()).toEqual([{ version: 2, host: 'my-app', startedAt: 0, router: false, stores: [], plugins: [] }]);
  });
});

describe('timeline router channels', () => {
  it('records a router publish on the app root IEventAggregator found by friendlyName', async () => {
    class EventAggregator {
      publish(_channel: string, _msg: unknown) {}
    }
    const ea = new EventAggregator();
    const IContainer = { friendlyName: 'IContainer' };
    const IEventAggregator = { friendlyName: 'IEventAggregator' };
    const map = new Map<unknown, any>([
      [IContainer, { $isResolver: true }],
      [IEventAggregator, { $isResolver: true, _strategy: 0, _state: ea }],
    ]);
    const container = { parent: null, r: map, get: (key: unknown) => map.get(key)?._state };
    const root = { controller: { vmKind: 'customElement', definition: { name: 'app' }, children: [] } };
    const pageLoad = { requestedUrl: location.href, finalUrl: location.href, t: 1 };
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [{ aurelia: { container, root }, host: null, startedAt: 1 }], version: 2, pageLoad });

    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.configureTimeline({ recording: true, layers: ['navigation'] });
    ea.publish('au:router:navigation-end', { id: 1 });

    expect(hook.getTimeline().rows.map((r: any) => r.title)).toEqual(['Page loaded at /', 'Navigated to /']);
  });

  it('applies setExcludeRules to the Timeline and the message log', async () => {
    class EventAggregator {
      eventLookup: Record<string, unknown[]> = {};
      publish(_channel: string, _msg: unknown) {}
    }
    const ea = new EventAggregator();
    const map = new Map<unknown, any>([
      [{ friendlyName: 'IContainer' }, { $isResolver: true }],
      [{ friendlyName: 'IEventAggregator' }, { $isResolver: true, _strategy: 0, _state: ea }],
    ]);
    const container = { parent: null, r: map, get: (key: unknown) => map.get(key)?._state };
    const root = { controller: { vmKind: 'customElement', definition: { name: 'app' }, children: [] } };
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [{ aurelia: { container, root }, host: null, startedAt: 1 }], version: 2 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    expect(hook.setExcludeRules([{ on: 'event', layer: 'event-bus', title: 'tick' }, { on: 'message', name: 'tock' }])).toBe(true);
    hook.configureTimeline({ recording: true, layers: ['event-bus'] });
    hook.configureMessageLog({ recording: true });
    for (const channel of ['tick', 'tock', 'saved']) ea.publish(channel, 1);

    expect(hook.getTimeline().rows.map((r: any) => r.title)).toEqual(['tock', 'saved']);
    expect(hook.getMessageLog().entries.map((e: any) => e.name)).toEqual(['tick', 'saved']);
  });
});

describe('performance track on the hook', () => {
  function v2App() {
    class EventAggregator {
      eventLookup: Record<string, unknown[]> = {};
      publish(_channel: string, _msg: unknown) {}
    }
    const ea = new EventAggregator();
    const IContainer = { friendlyName: 'IContainer' };
    const IEventAggregator = { friendlyName: 'IEventAggregator' };
    const map = new Map<unknown, any>([
      [IContainer, { $isResolver: true }],
      [IEventAggregator, { $isResolver: true, _strategy: 0, _state: ea }],
    ]);
    const container = { parent: null, r: map, get: (key: unknown) => map.get(key)?._state };
    const root = { controller: { vmKind: 'customElement', definition: { name: 'app' }, children: [] } };
    return { ea, app: { aurelia: { container, root }, host: null, startedAt: 1 } };
  }

  it('exposes configurePerformanceTrack and round-trips the flag', async () => {
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [v2App().app], version: 2 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    expect(hook.configurePerformanceTrack()).toEqual({ enabled: false, version: 2 });
    expect(hook.configurePerformanceTrack({ enabled: true })).toEqual({ enabled: true, version: 2 });
    expect(hook.configurePerformanceTrack()).toEqual({ enabled: true, version: 2 });
    expect(hook.configurePerformanceTrack({ enabled: false })).toEqual({ enabled: false, version: 2 });
  });

  it('turns the track off when DevTools closes and emits nothing afterwards', async () => {
    const { ea, app } = v2App();
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [app], version: 2 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.configurePerformanceTrack({ enabled: true });
    const closed = { source: 'aurelia-devtools-content', type: 'devtools-closed' };
    window.dispatchEvent(new MessageEvent('message', { data: closed, source: {} as any }));
    expect(hook.configurePerformanceTrack()).toMatchObject({ enabled: true });
    window.dispatchEvent(new MessageEvent('message', { data: closed, source: window }));
    expect(hook.configurePerformanceTrack()).toEqual({ enabled: false, version: 2 });
    const measure = performance.measure;
    let calls = 0;
    (performance as any).measure = () => {
      calls++;
    };
    try {
      ea.publish('counter:changed', { value: 1 });
    } finally {
      (performance as any).measure = measure;
    }
    expect(calls).toBe(0);
  });

  it('applies a flag set before the app starts once au-started fires', async () => {
    const pre = prehook();
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = pre;
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    expect(hook.configurePerformanceTrack({ enabled: true })).toEqual({ enabled: true, version: null });
    const { ea, app } = v2App();
    pre.apps.push(app);
    pre.version = 2;
    document.dispatchEvent(new CustomEvent('au-started', { bubbles: true }));
    const names: string[] = [];
    const observed = performance.measure;
    (performance as any).measure = (name: string, options: unknown) => {
      names.push(name);
      return observed.call(performance, name, options as any);
    };
    try {
      ea.publish('counter:changed', { value: 1 });
    } finally {
      (performance as any).measure = observed;
    }
    expect(names).toEqual(['counter:changed']);
  });
});

describe('getAppRecords', () => {
  it('returns pre-hook v2 apps with their root container', () => {
    const container = { id: 'root' };
    const host = document.createElement('app');
    const pre = prehook({ apps: [{ aurelia: { container }, host, startedAt: 5 }], version: 2 });
    expect(getAppRecords(window, pre)).toEqual([{ aurelia: { container }, container, host, version: 2 }]);
  });

  it('skips stopped apps', () => {
    const pre = prehook({
      apps: [
        { aurelia: { container: 1 }, host: null, startedAt: 1, stopped: true },
        { aurelia: { container: 2 }, host: null, startedAt: 2 },
      ],
      version: 2,
    });
    expect(getAppRecords(window, pre).map((r) => r.container)).toEqual([2]);
  });

  it('falls back to the $aurelia scan without a pre-hook', () => {
    const host = document.createElement('my-app') as any;
    host.$aurelia = { container: { id: 'scanned' } };
    document.body.appendChild(host);
    expect(getAppRecords(window, undefined)).toEqual([{ aurelia: host.$aurelia, container: { id: 'scanned' }, host, version: 2 }]);
  });

  it('takes a root controller without start as a version 2 app', () => {
    const host = document.createElement('ssr-app') as any;
    const container = { id: 'hydrated' };
    const controller = { parent: null, host, container };
    host.$au = { 'au:resource:custom-element': controller };
    document.body.appendChild(host);
    const records = getAppRecords(window, prehook({ version: 2 }));
    expect(records.length).toBe(1);
    expect(records[0].host === host).toBe(true);
    expect(records[0].version).toBe(2);
    expect(records[0].container === container).toBe(true);
    expect(records[0].aurelia.root.controller === controller).toBe(true);
    expect(records[0].aurelia.root.host === host).toBe(true);
    expect(records[0].aurelia.container === container).toBe(true);
  });

  it('takes no parentless root (an open dialog) as an app when the scan found a started app', () => {
    const app = document.createElement('my-app') as any;
    app.$aurelia = { container: { id: 'scanned' } };
    const dialog = document.createElement('my-dialog') as any;
    dialog.$au = { 'au:resource:custom-element': { parent: null, host: dialog, container: {} } };
    document.body.append(app, dialog);
    expect(getAppRecords(window, undefined).map((record) => record.host)).toEqual([app]);
  });

  it('takes no child controllers of a root without start as apps', () => {
    const host = document.createElement('ssr-app') as any;
    const root = { parent: null, host, container: {} };
    host.$au = { 'au:resource:custom-element': root };
    const child = document.createElement('ssr-child') as any;
    child.$au = { 'au:resource:custom-element': { parent: root, host: child, container: {} } };
    const moved = document.createElement('div') as any;
    moved.$au = { 'au:resource:custom-element': { parent: null, host: document.createElement('div'), container: {} } };
    host.append(child, moved);
    document.body.appendChild(host);
    expect(getAppRecords(window, undefined).map((r) => r.host?.tagName)).toEqual(['SSR-APP']);
  });

  it('takes no root controller without start when an app started', () => {
    const host = document.createElement('ssr-app') as any;
    host.$au = { 'au:resource:custom-element': { parent: null, host, container: {} } };
    document.body.appendChild(host);
    const pre = prehook({ apps: [{ aurelia: { container: {} }, host: null, startedAt: 1 }], version: 2 });
    expect(getAppRecords(window, pre).length).toBe(1);
    expect(getAppRecords(window, pre)[0].host).toBeNull();
  });

  it('returns a v1 record from a host aurelia property', () => {
    const host = document.createElement('div') as any;
    host.aurelia = { root: {}, container: { id: 'v1' } };
    document.body.appendChild(host);
    expect(getAppRecords(window, prehook({ version: 1 }))).toEqual([{ aurelia: host.aurelia, container: { id: 'v1' }, host, version: 1 }]);
  });

  it('returns one bare v1 record when the pre-hook saw v1 and nothing is scanned', () => {
    expect(getAppRecords(window, prehook({ version: 1 }))).toEqual([{ aurelia: null, container: null, host: null, version: 1 }]);
  });
});

describe('getApps', () => {
  it('maps records to JSON summaries', () => {
    const host = document.createElement('app');
    const aurelia = { container: {} };
    const pre = prehook({ apps: [{ aurelia, host, startedAt: 42 }], version: 2 });
    const apps = getApps(window, pre);
    expect(apps).toEqual([{ version: 2, host: 'app', startedAt: 42 }]);
    expect(JSON.parse(JSON.stringify(apps))).toEqual(apps);
  });

  it('adds the router, store names and plugins per app on the installed hook', async () => {
    const singleton = (name: string, value: unknown) => [{ friendlyName: name }, { $isResolver: true, _strategy: 0, _state: value }] as const;
    const isStore = { registerMiddleware() {}, getState() {}, dispatch() {} };
    const first = new Map<unknown, any>([
      [{ friendlyName: 'IContainer' }, { $isResolver: true }],
      singleton('IRouter', { routeTree: {} }),
      singleton('IStoreRegistry', { getStore: () => isStore }),
    ]);
    const second = new Map<unknown, any>([[{ friendlyName: 'IContainer' }, { $isResolver: true }]]);
    const direct = new Map<unknown, any>([[{ friendlyName: 'IContainer' }, { $isResolver: true }], singleton('IRouter', { load() {} })]);
    const app = (r: Map<unknown, any>) => ({ aurelia: { container: { parent: null, r } }, host: null, startedAt: 1 });
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [app(first), app(second), app(direct)], version: 2 });
    await importFresh('@/hook/index.ts');
    const apps = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getApps();
    expect(apps.map((a: any) => [a.router, a.stores, a.plugins])).toEqual([[true, ['default'], []], [false, [], []], [true, [], []]]);
  });

  it('names the root instance of each started app on the installed hook', async () => {
    const started = { aurelia: { container: {}, root: { controller: { definition: { name: 'app' } } } }, host: null, startedAt: 1 };
    const pending = { aurelia: { container: {} }, host: null, startedAt: 2 };
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [pending, started], version: 2 });
    await importFresh('@/hook/index.ts');
    const [first, second] = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getApps();
    expect(first.rootId).toBeUndefined();
    expect(second.rootId).toMatch(/^aui-\d+$/);
  });

  it('marks an app whose root controller has an SSR manifest as hydrated on the installed hook', async () => {
    const host = document.createElement('ssr-app') as any;
    host.$au = { 'au:resource:custom-element': { parent: null, host, container: {}, definition: { name: 'ssr-app' }, ssrScope: { name: 'ssr-app', children: [] } } };
    const plain = document.createElement('my-app') as any;
    plain.$aurelia = { container: {}, root: { controller: { definition: { name: 'my-app' } } } };
    document.body.append(host);
    await importFresh('@/hook/index.ts');
    const [app] = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getApps();
    expect(app.hydrated).toBe(true);
    expect(app.rootId).toMatch(/^aui-\d+$/);
    host.remove();
    document.body.append(plain);
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getApps()[0].hydrated).toBeUndefined();
  });

  it('maps the bare v1 record to an empty host', () => {
    expect(getApps(window, prehook({ version: 1 }))).toEqual([{ version: 1, host: '', startedAt: 0 }]);
  });
});

describe('store methods', () => {
  const STORE_METHODS = ['getStoreSnapshot', 'getStoreState', 'storeJumpTo', 'storeReset'];

  it('exist only once the full hook is installed and connect nothing until the first snapshot', async () => {
    const shim = {};
    const pre = prehook({ redux: { connections: [], shim } });
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = pre;
    for (const method of STORE_METHODS) expect(pre[method]).toBeUndefined();
    await importFresh('@/hook/index.ts');
    for (const method of STORE_METHODS) expect(typeof pre[method]).toBe('function');
    expect(pre.redux.connections).toEqual([]);
    expect(pre.getStoreSnapshot()).toMatchObject({ status: 'none' });
  });
});

describe('update highlighting on the hook', () => {
  function v2App() {
    class Ctl {
      vmKind = 'customElement';
      definition = { name: 'app' };
      children: unknown[] = [];
      state = 2;
      bindings: unknown[] = [];
    }
    class Binding {
      constructor(public owner: Ctl) {}
      updateTarget(_v: unknown) {}
    }
    const controller = new Ctl();
    const binding = new Binding(controller);
    controller.bindings = [binding];
    const container = { parent: null, r: new Map(), get: () => undefined };
    return { binding, app: { aurelia: { container, root: { controller } }, host: null, startedAt: 1 } };
  }

  it('counts updates and stops when DevTools closes', async () => {
    const { binding, app } = v2App();
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [app], version: 2 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    expect(hook.enableUpdateHighlight(true)).toEqual({ enabled: true, status: 'ok' });
    binding.updateTarget(1);
    expect(Object.values(hook.getUpdateCounts())).toEqual([1]);
    const closed = { source: 'aurelia-devtools-content', type: 'devtools-closed' };
    window.dispatchEvent(new MessageEvent('message', { data: closed, source: {} as any }));
    expect(Object.values(hook.getUpdateCounts())).toEqual([1]);
    window.dispatchEvent(new MessageEvent('message', { data: closed, source: window }));
    expect(hook.getUpdateCounts()).toEqual({});
    binding.updateTarget(2);
    expect(hook.getUpdateCounts()).toEqual({});
    expect(hook.getUpdateFlashes()).toEqual([]);
  });

  it('clears counts', async () => {
    const { binding, app } = v2App();
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [app], version: 2 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.enableUpdateHighlight(true);
    binding.updateTarget(1);
    expect(hook.clearUpdateCounts()).toBe(true);
    expect(hook.getUpdateCounts()).toEqual({});
    hook.enableUpdateHighlight(false);
  });
});

describe('closing DevTools stops message and store recording', () => {
  it('turns the message log and the store log off', async () => {
    class Store {
      readonly middlewares = new Map<(state: any, action: unknown) => unknown, string>();
      state: any = { count: 0 };
      registerMiddleware(fn: (state: any, action: unknown) => unknown, placement: string) {
        this.middlewares.set(fn, placement);
      }
      getState() {
        return this.state;
      }
      dispatch(action: unknown) {
        const next = { count: this.state.count + 1 };
        for (const [fn, where] of this.middlewares) if (where === 'after') fn(next, action);
        this.state = next;
      }
    }
    const store = new Store();
    const registry = { storesByName: new Map([['default', store]]), getStore: () => store };
    const map = new Map<unknown, any>([
      [{ friendlyName: 'IContainer' }, { $isResolver: true }],
      [{ friendlyName: 'IStoreRegistry' }, { $isResolver: true, _strategy: 0, _state: registry }],
    ]);
    const container = { parent: null, r: map, get: (key: unknown) => map.get(key)?._state };
    const root = { controller: { vmKind: 'customElement', definition: { name: 'app' }, children: [] } };
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [{ aurelia: { container, root }, host: null, startedAt: 1 }], version: 2 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.configureMessageLog({ recording: true });
    expect(hook.getStoreSnapshot().status).toBe('ok');
    store.dispatch({ type: 'increment' });
    expect(hook.getStoreSnapshot().actions.length).toBe(2);

    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
    store.dispatch({ type: 'increment' });

    expect(hook.getMessageLog().recording).toBe(false);
    expect(hook.getStoreSnapshot().actions.length).toBe(2);
  });
});

describe('errors on the hook', () => {
  function v2App(fail: unknown) {
    class Controller {
      vmKind = 'customElement';
      definition = { name: 'widget' };
      children = [];
      activate() {
        return Promise.reject(fail);
      }
    }
    const controller = new Controller();
    const container = { parent: null, r: new Map(), get: () => undefined };
    return { controller, app: { aurelia: { container, root: { controller } }, host: null, startedAt: 1 } };
  }

  it('records a rejecting activate with its component from install on, and as a Timeline row while recording', async () => {
    const error = new Error('AUR0000: fixture failure');
    const { controller, app } = v2App(error);
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ apps: [app], version: 2 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    hook.configureTimeline({ recording: true, layers: ['errors'] });
    await expect(controller.activate()).rejects.toBe(error);
    await Promise.resolve();
    const [entry] = hook.getErrors();
    expect(entry).toMatchObject({ message: 'AUR0000: fixture failure', code: 'AUR0000', source: 'lifecycle', componentName: 'widget' });
    expect(hook.getErrorCounts()).toEqual({ [entry.componentId]: 1 });
    expect(hook.getErrors(entry.componentId)).toHaveLength(1);
    expect(hook.getTimeline().rows.map((r: any) => [r.layer, r.title])).toEqual([['errors', 'AUR0000: fixture failure']]);
    expect(hook.clearErrors(entry.componentId)).toBe(true);
    expect(hook.getErrorCounts()).toEqual({});
  });

  it('records an Aurelia 1 attached throw with the element name from install on', async () => {
    const error = new Error('Fixture attached failure');
    class Controller {
      constructor(public behavior: Record<string, string>, public viewModel: any) {}
      bind() {}
      attached() {
        this.viewModel.attached?.();
      }
      detached() {}
      unbind() {}
    }
    const host = document.createElement('div') as any;
    host.aurelia = { root: new Controller({ elementName: 'app' }, {}), container: { parent: null, _resolvers: new Map() } };
    document.body.appendChild(host);
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook({ version: 1 });
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    const panel = new Controller({ elementName: 'failing-panel' }, { attached: () => { throw error; } });
    expect(() => panel.attached()).toThrow(error);
    const [entry] = hook.getErrors();
    expect(entry).toMatchObject({ message: 'Fixture attached failure', source: 'lifecycle', componentName: 'failing-panel' });
    expect(typeof entry.componentId).toBe('string');
  });

  it('records a window error event', async () => {
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook();
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    window.dispatchEvent(Object.assign(new Event('error'), { error: new Error('thrown in a handler') }));
    expect(hook.getErrors().map((e: any) => [e.source, e.message])).toEqual([['error', 'thrown in a handler']]);
  });
});

describe('record from startup', () => {
  afterEach(() => {
    delete w.__AURELIA_DEVTOOLS_RECORD_ON_START__;
    for (const key of ['$au', '$aurelia', 'aurelia']) delete (Node.prototype as any)[key];
  });

  it('starts the timeline and the message log on install when armed, and clears the flag', async () => {
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook();
    w.__AURELIA_DEVTOOLS_RECORD_ON_START__ = { layers: ['lifecycle', 'errors'], bufferSize: 800 };
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    expect(hook.getTimeline().config).toEqual({ recording: true, layers: ['errors'], bufferSize: 800 });
    expect(hook.getMessageLog().recording).toBe(true);
    expect(hook.getProfilingStatus().recording).toBe(false);
    expect(w.__AURELIA_DEVTOOLS_RECORD_ON_START__).toBeUndefined();
  });

  it('profiles the first activate of an app that starts after install, without starting the timeline', async () => {
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook();
    w.__AURELIA_DEVTOOLS_RECORD_ON_START__ = { profile: true };
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    expect(hook.getProfilingStatus().recording).toBe(true);
    expect(hook.getTimeline().config.recording).toBe(false);
    class Controller {
      vmKind = 'customElement';
      definition = { name: 'my-app' };
      activate() {}
    }
    const host = document.createElement('my-app') as any;
    const ref: any = {};
    host.$au ??= ref;
    const root = new Controller();
    ref['au:resource:custom-element'] = root;
    host.$aurelia = {};
    root.activate();
    expect(Object.getOwnPropertyDescriptor(Node.prototype, '$au')).toBeUndefined();
    const profile = hook.stopProfiling();
    expect(profile.activities.map((a: any) => [a.trigger.text, a.spans.map((s: any) => [s.kind, s.name])])).toEqual([['my-app activate', [['activate', 'my-app']]]]);
  });

  it('is the agent\'s when armed for one: Profiler and Timeline run, the user\'s message log does not', async () => {
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook();
    w.__AURELIA_DEVTOOLS_RECORD_ON_START__ = { profile: true, agent: true };
    await importFresh('@/hook/index.ts');
    const hook = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    const recording = () => [hook.getProfilingStatus().recording, hook.getTimeline().config.recording];
    expect(recording()).toEqual([true, true]);
    expect(hook.getTimeline().config.agent).toBe(true);
    expect([hook.getMessageLog(0).recording, hook.getMessageLog(0, true).recording]).toEqual([false, true]);
    hook.stopProfiling();
    expect(recording()).toEqual([false, false]);
    expect(hook.getMessageLog(0, true).recording).toBe(false);

    hook.provideAgentRecording('[]');
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
    expect(hook.getAgentRecording()).toBeUndefined();
  });

  it('does not record when not armed', async () => {
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook();
    await importFresh('@/hook/index.ts');
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline().config.recording).toBe(false);
    expect(Object.getOwnPropertyDescriptor(Node.prototype, '$au')).toBeUndefined();
  });

  it('installs once when the hook source runs twice', async () => {
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = prehook();
    await importFresh('@/hook/index.ts');
    const first = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline;
    await importFresh('@/hook/index.ts');
    expect(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getTimeline).toBe(first);
  });
});
