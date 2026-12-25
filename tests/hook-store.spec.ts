import { describe, it, expect, beforeEach, afterEach, spyOn, mock } from 'bun:test';
import { createStoreInspector, timelineBufferSize, type StoreDeps } from '@/hook/store';
import * as stateDiff from '@/shared/state-diff';
import { createTimeline, timelineClock } from '@/hook/timeline';
import { createPerformanceTrack } from '@/hook/performance-track';
import { createOriginCapture, type OriginCapture } from '@/hook/origins';
import { importFresh } from './helpers';
import type { StoreActionRecord, StoreSnapshot } from '@/shared/types';

const w = window as any;

type Handler = (state: any, action: any) => any;

// Mirrors @aurelia/state rc.2: 'before'/'after' middlewares, a store-owned devtools listener and _setState without middlewares
class Store {
  readonly middlewares = new Map<(state: any, action: unknown) => unknown, 'before' | 'after'>();
  state: any;
  constructor(readonly initial: any, readonly handler: Handler, readonly getDevTools: () => any = () => w.__REDUX_DEVTOOLS_EXTENSION__) {
    this.state = initial;
  }
  registerMiddleware(fn: (state: any, action: unknown) => unknown, placement: 'before' | 'after') {
    this.middlewares.set(fn, placement);
  }
  getState() {
    return this.state;
  }
  private run(placement: 'before' | 'after', state: any, action: unknown): any {
    for (const [fn, where] of this.middlewares) {
      if (where !== placement) continue;
      try {
        const result = fn(state, action);
        if (result === false) return false;
        if (result != null) state = result;
      } catch {
        // rc.2 logs and keeps the current state
      }
    }
    return state;
  }
  dispatch(action: unknown) {
    const before = this.run('before', this.state, action);
    if (before === false) return;
    const after = this.run('after', this.handler(before, action), action);
    if (after !== false) this.state = after;
  }
  connectDevTools(options: any) {
    const extension = this.getDevTools();
    if (extension == null) throw new Error('Devtools extension is not available');
    const devTools = extension.connect(options);
    devTools.init(this.initial);
    devTools.subscribe((message: any) => {
      if (message.type !== 'DISPATCH') return;
      if (message.payload.type === 'JUMP_TO_STATE') this.state = JSON.parse(message.state);
      if (message.payload.type === 'RESET') {
        devTools.init(this.initial);
        this.state = this.initial;
      }
    });
  }
}

const reducer: Handler = (state, action) => {
  if (action?.type === 'increment') return { ...state, count: state.count + 1 };
  if (action?.type === 'addItem') return { ...state, items: [...state.items, action.text] };
  return state;
};

const initial = () => ({ count: 0, items: [] as string[] });

function fakeRegistry(stores: Record<string, Store>) {
  return { storesByName: new Map(Object.entries(stores)), getStore: (name: string) => stores[name] };
}

function fakeShim() {
  const connections: any[] = [];
  const shim = {
    connect: mock((options: any) => {
      const record: any = { name: options?.name, listeners: [] };
      connections.push(record);
      return {
        init: (state: unknown) => (record.initialState = state),
        subscribe: (listener: unknown) => record.listeners.push(listener),
        send: () => undefined,
      };
    }),
  };
  return { pre: { redux: { connections, shim } }, shim, connections };
}

interface Setup {
  stores?: Record<string, Store>;
  registry?: unknown;
  records?: any[];
  shim?: boolean;
  bufferSize?: () => number;
  sanitize?: (value: unknown) => unknown;
  defaultClock?: boolean;
  origins?: OriginCapture;
}

function setup(options: Setup = {}) {
  const stores = options.stores ?? { default: new Store(initial(), reducer) };
  const registry = options.registry === undefined ? fakeRegistry(stores) : options.registry;
  const container = { IStoreRegistry: registry };
  const records = options.records ?? [{ aurelia: {}, container, host: null, version: 2 }];
  const shim = options.shim === false ? null : fakeShim();
  if (shim) w.__REDUX_DEVTOOLS_EXTENSION__ = shim.shim;
  let clock = 1000;
  const emit = mock();
  const perf = { measure: mock((_name: string, _options?: any) => undefined as any), clearMeasures: mock((_name?: string) => undefined), now: () => clock };
  const track = createPerformanceTrack({ perf });
  const deps: StoreDeps = {
    getAppRecords: () => records,
    getByName: mock((c: any, name: string) => c?.[name]),
    emit,
    bufferSize: options.bufferSize ?? (() => 500),
    sanitize: options.sanitize ?? ((value) => JSON.parse(JSON.stringify(value))),
    pre: shim?.pre ?? null,
    win: w,
    now: options.defaultClock ? undefined : () => (clock += 10),
    track,
    origins: options.origins,
  };
  const inspector = createStoreInspector(deps);
  const snapshot = (name?: string) => inspector.getStoreSnapshot(name) as StoreSnapshot;
  return { inspector, deps, stores, store: stores.default, shim, emit, snapshot, records, container, perf, track };
}

const types = (snap: StoreSnapshot) => snap.actions.map((a) => (a.action as any).type);

beforeEach(() => {
  delete w.__REDUX_DEVTOOLS_EXTENSION__;
});

afterEach(() => {
  delete w.__REDUX_DEVTOOLS_EXTENSION__;
});

describe('recording again after DevTools closed', () => {
  const paused = (snapshot: () => StoreSnapshot) => snapshot().paused;

  it('starts again for an agent, which finds the store before it is read', () => {
    const { inspector, store, snapshot } = setup();
    inspector.devtoolsClosed();
    expect(paused(snapshot)).toBe(true);
    store.dispatch({ type: 'increment' });
    inspector.attachAll(true);
    expect(paused(snapshot)).toBeUndefined();
    store.dispatch({ type: 'increment' });
    expect(types(snapshot()).filter((type) => type === 'increment')).toHaveLength(1);
  });

  it('stays paused when the user paused it', () => {
    const { inspector, snapshot } = setup();
    inspector.configureStoreLog({ recording: false });
    inspector.attachAll(true);
    expect(paused(snapshot)).toBe(true);
    inspector.devtoolsClosed();
    inspector.attachAll(true);
    expect(paused(snapshot)).toBe(true);
  });
});

describe('store discovery', () => {
  it('lists the default store', () => {
    const { snapshot } = setup();
    const snap = snapshot();
    expect(snap.status).toBe('ok');
    expect(snap.stores).toEqual([{ name: 'default', source: 'state' }]);
    expect(snap.store).toBe('default');
  });

  it('lists named stores and picks default first', () => {
    const { snapshot } = setup({ stores: { cart: new Store({ n: 1 }, reducer), default: new Store(initial(), reducer) } });
    const snap = snapshot();
    expect(snap.stores.map((s) => s.name)).toEqual(['cart', 'default']);
    expect(snap.store).toBe('default');
    expect(snapshot('cart').state).toEqual({ n: 1 });
  });

  it('falls back to the first store when there is no default', () => {
    const { snapshot } = setup({ stores: { cart: new Store({ n: 1 }, reducer) } });
    expect(snapshot().store).toBe('cart');
  });

  it('returns status none without a registry', () => {
    const { snapshot } = setup({ registry: null });
    expect(snapshot()).toMatchObject({ status: 'none', stores: [], actions: [] });
  });

  it('returns status none on a v1 page', () => {
    const { snapshot } = setup({ records: [{ aurelia: {}, container: null, host: null, version: 1 }] });
    expect(snapshot().status).toBe('none');
  });

  it('reads the registry from record.container', () => {
    const { snapshot, deps, container } = setup();
    snapshot();
    expect(deps.getByName).toHaveBeenCalledWith(container, 'IStoreRegistry');
  });

  it('returns an error for an unknown store name', () => {
    const { inspector } = setup();
    expect(inspector.getStoreSnapshot('missing')).toEqual({ error: 'No store named "missing"' });
  });

  it('falls back to getStore("default") when the registry has no store Map', () => {
    const store = new Store(initial(), reducer);
    const { snapshot } = setup({ registry: { other: new Map([['x', 1]]), getStore: (name: string) => (name === 'default' ? store : undefined) } });
    expect(snapshot().stores).toEqual([{ name: 'default', source: 'state' }]);
  });

  it('never throws when discovery fails', () => {
    const { inspector } = setup({ registry: { getStore: () => { throw new Error('boom'); } } });
    expect((inspector.getStoreSnapshot() as StoreSnapshot).status).toBe('none');
  });
});

describe('store action log', () => {
  it('times actions on the Timeline clock when no clock is given', () => {
    const now = spyOn(performance, 'now').mockReturnValue(250);
    try {
      const { inspector, store } = setup({ defaultClock: true });
      store.dispatch({ type: 'increment' });
      const snap = inspector.getStoreSnapshot() as StoreSnapshot;
      expect(snap.actions.at(-1)!.t).toBe(timelineClock());
      expect(timelineClock()).toBe(performance.timeOrigin + 250);
    } finally {
      now.mockRestore();
    }
  });

  it('starts with @init and logs actions with ascending indices and times', () => {
    const { snapshot, store } = setup();
    const first = snapshot();
    expect(first.actions).toHaveLength(1);
    expect(first.actions[0]).toMatchObject({ store: 'default', index: 0, action: { type: '@init' }, state: { count: 0, items: [] } });
    expect(first.currentIndex).toBe(0);
    expect(first.timeTravel).toBe(true);
    store.dispatch({ type: 'increment' });
    store.dispatch({ type: 'addItem', text: 'a' });
    const snap = snapshot();
    expect(types(snap)).toEqual(['@init', 'increment', 'addItem']);
    expect(snap.actions.map((a) => a.index)).toEqual([0, 1, 2]);
    expect(snap.actions[1].t).toBeLessThan(snap.actions[2].t);
    expect(snap.actions[2].state).toEqual(store.getState());
    expect(snap.currentIndex).toBe(2);
    expect(snap.state).toEqual({ count: 1, items: ['a'] });
  });

  it('counts the changed paths against the state the action started from', () => {
    const { snapshot, store, inspector } = setup();
    snapshot();
    store.dispatch({ type: 'increment' });
    store.dispatch({ type: 'addItem', text: 'a' });
    inspector.storeJumpTo('default', 1);
    store.dispatch({ type: 'addItem', text: 'b' });
    const snap = snapshot();
    expect(snap.actions[0]).not.toHaveProperty('changes');
    expect(snap.actions.slice(1).map((a) => [a.prev, a.changes])).toEqual([[0, 1], [1, 1], [1, 1]]);
  });

  it('records a deep copy of the state', () => {
    const shared = { list: [1] };
    const store = new Store({ shared }, (state) => state);
    const { snapshot } = setup({ stores: { default: store } });
    snapshot();
    store.dispatch({ type: 'noop' });
    shared.list.push(2);
    expect(snapshot().actions[1].state).toEqual({ shared: { list: [1] } });
  });

  it('logs a no-op action', () => {
    const { snapshot, store } = setup();
    snapshot();
    store.dispatch({ type: 'unknown' });
    expect(types(snapshot())).toEqual(['@init', 'unknown']);
  });

  it('adds nothing when a before-middleware rejects the action', () => {
    const { snapshot, store } = setup();
    store.registerMiddleware(() => false, 'before');
    snapshot();
    store.dispatch({ type: 'increment' });
    expect(snapshot().actions).toHaveLength(1);
  });

  it('adds @attached when the state changed before the hook attached', () => {
    const { snapshot, store } = setup();
    store.dispatch({ type: 'increment' });
    const snap = snapshot();
    expect(types(snap)).toEqual(['@init', '@attached']);
    expect(snap.actions[1]).toMatchObject({ index: 1, state: { count: 1, items: [] } });
    expect(snap.currentIndex).toBe(1);
  });

  it('attaches once', () => {
    const { snapshot, store, shim } = setup();
    const spy = spyOn(store, 'registerMiddleware');
    snapshot();
    snapshot();
    expect(spy).toHaveBeenCalledTimes(1);
    expect(shim!.shim.connect).toHaveBeenCalledTimes(1);
  });

  it('keeps the app dispatch working when cloning throws', () => {
    const cyclic: any = { count: 5 };
    cyclic.self = cyclic;
    const store = new Store(initial(), () => cyclic);
    const { snapshot } = setup({ stores: { default: store }, sanitize: () => { throw new Error('nope'); } });
    snapshot();
    const middleware = [...store.middlewares.keys()][0];
    expect(middleware(cyclic, { type: 'x' })).toBeUndefined();
    store.dispatch({ type: 'x' });
    expect(store.getState()).toBe(cyclic);
  });

  it('uses the sanitizer for states JSON cannot copy', () => {
    const cyclic: any = { count: 5 };
    cyclic.self = cyclic;
    const store = new Store(initial(), () => cyclic);
    const { snapshot } = setup({ stores: { default: store }, sanitize: (value: any) => ({ count: value.count, self: '[Circular]' }) });
    snapshot();
    store.dispatch({ type: 'x' });
    expect(snapshot().actions[1].state).toEqual({ count: 5, self: '[Circular]' });
  });
});

describe('bounded store log', () => {
  function realTimeline() {
    return createTimeline({
      getAppRecords: () => [],
      walkControllers: function* () {},
      getInstanceId: () => 'x',
      sanitize: (v) => v,
      emit: () => undefined,
      protoOf: () => undefined,
      getByName: () => undefined,
      now: () => 0,
      setTimeout: () => undefined,
    });
  }

  it('reads 500 when the timeline was never configured', () => {
    expect(timelineBufferSize(realTimeline())()).toBe(500);
  });

  it('keeps @init and the newest actions within the timeline buffer size', () => {
    const timeline = realTimeline();
    timeline.configure({ bufferSize: 50 });
    const { snapshot, store, inspector } = setup({ bufferSize: timelineBufferSize(timeline) });
    snapshot();
    for (let i = 0; i < 52; i++) store.dispatch({ type: 'increment' });
    const snap = snapshot();
    expect(snap.actions).toHaveLength(50);
    expect(snap.actions[0].index).toBe(0);
    expect(snap.actions[1].index).toBe(4);
    expect(snap.actions[49].index).toBe(52);
    expect(inspector.getStoreState('default', 2)).toEqual({ error: 'not-kept' });
    expect(inspector.getStoreState('default', 10)).toEqual({ count: 10, items: [] });
  });

  it('sends full states only for @init, the current record and the last 50', () => {
    const { snapshot, store, inspector } = setup();
    snapshot();
    for (let i = 0; i < 60; i++) store.dispatch({ type: 'increment' });
    expect(inspector.storeJumpTo('default', 3)).toEqual({ ok: true });
    const snap = snapshot();
    const withState = snap.actions.filter((a) => 'state' in a).map((a) => a.index);
    expect(withState).toEqual([0, 3, ...Array.from({ length: 50 }, (_, i) => i + 11)]);
    expect(snap.actions.find((a) => a.index === 5)).toMatchObject({ stateOmitted: true });
    expect(snap.actions.find((a) => a.index === 5)).not.toHaveProperty('state');
  });

  it('returns an error for getStoreState on an unknown store', () => {
    const { inspector } = setup();
    expect(inspector.getStoreState('nope', 0)).toEqual({ error: 'No store named "nope"' });
  });
});

describe('store-action push', () => {
  it('emits one store-action per recorded action', () => {
    const { snapshot, store, emit } = setup();
    snapshot();
    store.dispatch({ type: 'increment' });
    expect(emit).toHaveBeenCalledTimes(1);
    const [kind, record] = emit.mock.calls[0] as [string, StoreActionRecord];
    expect(kind).toBe('store-action');
    expect(record).toMatchObject({ store: 'default', index: 1, action: { type: 'increment' }, state: { count: 1, items: [] } });
    expect(typeof record.t).toBe('number');
  });

  it('omits states over 64 KB and serves them through getStoreState', () => {
    const big = 'x'.repeat(70_000);
    const store = new Store({ text: '' }, () => ({ text: big }));
    const { snapshot, emit, inspector } = setup({ stores: { default: store } });
    snapshot();
    store.dispatch({ type: 'grow' });
    const record = emit.mock.calls[0][1] as StoreActionRecord;
    expect(record.stateOmitted).toBe(true);
    expect(record).not.toHaveProperty('state');
    expect(inspector.getStoreState('default', 1)).toEqual({ text: big });
  });
});

describe('own connection and time travel', () => {
  it('connects through the shim with an own, reserved name', () => {
    const { snapshot, shim } = setup();
    snapshot();
    expect(shim!.shim.connect).toHaveBeenCalledWith({ name: 'au-devtools:default', __auDevtoolsOwn: true });
  });

  it('jumps without adding a record and continues from the jumped state', () => {
    const { snapshot, store, inspector } = setup();
    snapshot();
    store.dispatch({ type: 'increment' });
    store.dispatch({ type: 'addItem', text: 'a' });
    expect(inspector.storeJumpTo('default', 1)).toEqual({ ok: true });
    let snap = snapshot();
    expect(store.getState()).toEqual({ count: 1, items: [] });
    expect(snap.currentIndex).toBe(1);
    expect(snap.actions).toHaveLength(3);
    store.dispatch({ type: 'increment' });
    snap = snapshot();
    expect(snap.actions[3]).toMatchObject({ index: 3, state: { count: 2, items: [] } });
    expect(snap.currentIndex).toBe(3);
  });

  it('refuses to jump to a dropped index', () => {
    const { snapshot, store, inspector } = setup();
    snapshot();
    store.dispatch({ type: 'increment' });
    expect(inspector.storeJumpTo('default', 9)).toEqual({ error: 'not-kept' });
    expect(store.getState()).toEqual({ count: 1, items: [] });
  });

  it('resets to the initial state and keeps the log', () => {
    const { snapshot, store, inspector } = setup();
    snapshot();
    store.dispatch({ type: 'increment' });
    store.dispatch({ type: 'increment' });
    expect(inspector.storeReset('default')).toEqual({ ok: true });
    const snap = snapshot();
    expect(store.getState()).toEqual({ count: 0, items: [] });
    expect(snap.currentIndex).toBe(0);
    expect(snap.actions).toHaveLength(3);
  });

  it('ignores app connections under other names and survives 200 later connections', () => {
    const { snapshot, store, inspector, shim } = setup();
    shim!.shim.connect({ name: 'default' }).subscribe(() => { throw new Error('app listener'); });
    snapshot();
    store.dispatch({ type: 'increment' });
    for (let i = 0; i < 200; i++) shim!.shim.connect({ name: `other-${i}` });
    shim!.connections.splice(0, shim!.connections.length - 200);
    expect(inspector.storeJumpTo('default', 0)).toEqual({ ok: true });
    expect(store.getState()).toEqual({ count: 0, items: [] });
  });

  it('turns time travel off without the shim', () => {
    const { snapshot, store, inspector } = setup({ shim: false });
    store.dispatch({ type: 'increment' });
    const snap = snapshot();
    expect(snap.timeTravel).toBe(false);
    expect(snap.actions).toEqual([{ store: 'default', index: 0, t: expect.any(Number), action: { type: '@attached' }, state: { count: 1, items: [] } }]);
    expect(snap.currentIndex).toBe(0);
    store.dispatch({ type: 'increment' });
    expect(snapshot().actions[1].index).toBe(1);
    expect(inspector.storeReset('default')).toEqual({ error: 'time-travel-unavailable' });
    expect(inspector.storeJumpTo('default', 0)).toEqual({ error: 'time-travel-unavailable' });
  });

  it('never calls a real extension without the pre-hook', () => {
    const realConnect = mock(() => ({ init: mock(), subscribe: mock(), send: mock() }));
    const { snapshot, store } = setup({ shim: false });
    w.__REDUX_DEVTOOLS_EXTENSION__ = { connect: realConnect };
    const connectDevTools = spyOn(store, 'connectDevTools');
    const snap = snapshot();
    expect(realConnect).not.toHaveBeenCalled();
    expect(connectDevTools).not.toHaveBeenCalled();
    expect(snap.timeTravel).toBe(false);
    expect(types(snap)).toEqual(['@attached']);
  });

  it('falls back to @attached when connecting throws', () => {
    const store = new Store(initial(), reducer, () => null);
    const { snapshot } = setup({ stores: { default: store } });
    const snap = snapshot();
    expect(snap.timeTravel).toBe(false);
    expect(types(snap)).toEqual(['@attached']);
  });

  it('never throws from the commands', () => {
    const { inspector } = setup();
    expect(inspector.storeJumpTo('missing', 0)).toEqual({ error: 'No store named "missing"' });
    expect(inspector.storeReset('missing')).toEqual({ error: 'No store named "missing"' });
  });
});

describe('coexistence with a real Redux DevTools extension', () => {
  function fakeRealExtension() {
    const listeners: Array<(message: unknown) => void> = [];
    const connection = { init: mock(), subscribe: mock((l: (message: unknown) => void) => listeners.push(l)), send: mock() };
    const real: any = mock(() => (next: unknown) => next);
    real.connect = mock(() => connection);
    return { real, connection, listeners };
  }

  async function withPrehook(realBefore: boolean) {
    delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    const fake = fakeRealExtension();
    if (realBefore) w.__REDUX_DEVTOOLS_EXTENSION__ = fake.real;
    spyOn(window, 'postMessage').mockImplementation(() => {});
    await importFresh('@/prehook/prehook.ts');
    const pre = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    if (!realBefore) w.__REDUX_DEVTOOLS_EXTENSION__ = fake.real;
    const store = new Store(initial(), reducer);
    store.connectDevTools({ name: 'app' });
    const container = { IStoreRegistry: fakeRegistry({ default: store }) };
    const inspector = createStoreInspector({
      getAppRecords: () => [{ aurelia: {}, container, host: null, version: 2 }],
      getByName: (c: any, name: string) => c?.[name],
      emit: () => undefined,
      bufferSize: () => 500,
      sanitize: (v) => v,
      pre,
      win: w,
    });
    return { ...fake, store, inspector };
  }

  afterEach(() => {
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));
    delete w.__AURELIA_DEVTOOLS_DISABLED__;
    delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  });

  for (const realBefore of [true, false]) {
    it(`forwards only the app connection (real extension ${realBefore ? 'before' : 'after'} the shim)`, async () => {
      const { real, connection, store, inspector } = await withPrehook(realBefore);
      (inspector.getStoreSnapshot() as StoreSnapshot).actions;
      expect(real.connect).toHaveBeenCalledTimes(1);
      expect(real.connect).toHaveBeenCalledWith({ name: 'app' });
      expect(connection.init).toHaveBeenCalledWith({ count: 0, items: [] });
      store.dispatch({ type: 'increment' });
      expect(inspector.storeJumpTo('default', 0)).toEqual({ ok: true });
      expect(store.getState()).toEqual({ count: 0, items: [] });
    });
  }

  it('a jump from the real extension changes the state without a record', async () => {
    const { listeners, store, inspector } = await withPrehook(true);
    inspector.getStoreSnapshot();
    store.dispatch({ type: 'increment' });
    listeners[0]({ type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: JSON.stringify({ count: 7, items: [] }) });
    const snap = inspector.getStoreSnapshot() as StoreSnapshot;
    expect(snap.actions).toHaveLength(2);
    expect(snap.currentIndex).toBe(1);
    expect(snap.state).toEqual({ count: 7, items: [] });
  });
});

describe('store recorder cost', () => {
  it('stringifies each state once and stays fast', () => {
    const payload = 'y'.repeat(10_000);
    const store = new Store({ payload, n: 0 }, (state) => ({ ...state, n: state.n + 1 }));
    const { snapshot } = setup({ stores: { default: store } });
    snapshot();
    const stringify = spyOn(JSON, 'stringify');
    const started = performance.now();
    for (let i = 0; i < 1000; i++) store.dispatch({ type: 'tick' });
    const elapsed = performance.now() - started;
    const calls = stringify.mock.calls.length;
    stringify.mockRestore();
    console.info(`store recorder: 1000 dispatches of a 10 KB state in ${elapsed.toFixed(0)} ms`);
    expect(calls).toBe(2000);
    expect(elapsed).toBeLessThan(2000);
  });
});

describe('store console log root', () => {
  it('resolves the live current state and the kept state of a past record', () => {
    const { snapshot, store, inspector } = setup();
    snapshot();
    store.dispatch({ type: 'increment' });
    store.dispatch({ type: 'increment' });

    expect((inspector.storeRoot('default') as { root: unknown }).root).toBe(store.getState());
    expect(inspector.storeRoot('default', 1)).toEqual({ root: { count: 1, items: [] } });
    expect(inspector.storeRoot('default', 99)).toEqual({ error: 'not-found' });
    expect(inspector.storeRoot('nope')).toEqual({ error: 'not-found' });
  });

  it('resolves the current state before the Store tab attached', () => {
    const { store, inspector } = setup();

    expect((inspector.storeRoot('default') as { root: unknown }).root).toBe(store.getState());
  });
});

describe('performance track: store dispatch', () => {
  const measures = (perf: any) =>
    perf.measure.mock.calls.map(([name, options]: [string, any]) => ({ name, start: options.start, end: options.end, ...options.detail.devtools }));

  it('emits a Store entry for a sync dispatch with the store name and action type only', () => {
    const s = setup();
    s.inspector.attachAll();
    s.track.on = true;
    s.store.dispatch({ type: 'increment', secret: 'payload' });
    expect(measures(s.perf)).toEqual([
      expect.objectContaining({
        name: 'increment',
        track: 'Store',
        color: 'tertiary',
        tooltipText: 'dispatch increment',
        properties: [['store', 'default'], ['action', 'increment']],
      }),
    ]);
    expect(JSON.stringify(s.perf.measure.mock.calls)).not.toMatch(/payload|count/);
    expect(s.store.getState().count).toBe(1);
  });

  it('ends an async dispatch when its promise settles', async () => {
    const s = setup();
    let settle!: () => void;
    const promise = new Promise<void>((res) => (settle = res));
    (s.store as any).dispatch = (_action: unknown) => promise;
    s.inspector.attachAll();
    s.track.on = true;
    const start = s.track.now();
    expect((s.store as any).dispatch({ type: 'increment' })).toBe(promise);
    expect(s.perf.measure).not.toHaveBeenCalled();
    s.deps.now!();
    settle();
    await promise;
    await Promise.resolve();
    const [m] = measures(s.perf);
    expect(m).toMatchObject({ name: 'increment', track: 'Store', start });
    expect(m.end).toBeGreaterThan(start);
  });

  it('measures nothing while the flag is off', () => {
    const s = setup();
    s.inspector.attachAll();
    s.store.dispatch({ type: 'increment' });
    expect(s.perf.measure).not.toHaveBeenCalled();
    expect(s.store.getState().count).toBe(1);
  });

  it('attaches every store once through attachAll', () => {
    const s = setup();
    s.inspector.attachAll();
    s.inspector.attachAll();
    s.track.on = true;
    s.store.dispatch({ type: 'increment' });
    expect(s.perf.measure).toHaveBeenCalledTimes(1);
  });
});

// Mirrors aurelia-store 2.0.1: connects to the Redux DevTools global in its constructor, middlewares get (state, originalState, settings, action), no getState
class V1Store {
  readonly middlewares = new Map<(...args: any[]) => unknown, string>();
  private value: any;
  readonly state = {
    subscribe: (fn: (value: any) => void) => {
      fn(this.value);
      return { unsubscribe: () => undefined };
    },
  };
  constructor(readonly initialState: any) {
    this.value = initialState;
    const extension = w.__REDUX_DEVTOOLS_EXTENSION__;
    if (!extension) return;
    const devTools = extension.connect(undefined);
    devTools.init(initialState);
    devTools.subscribe((message: any) => {
      if (message.type !== 'DISPATCH') return;
      if (message.payload.type === 'JUMP_TO_STATE') this.resetToState(JSON.parse(message.state));
      if (message.payload.type === 'RESET') this.resetToState(this.initialState);
    });
  }
  registerMiddleware(fn: (...args: any[]) => unknown, placement: string) {
    this.middlewares.set(fn, placement);
  }
  resetToState(state: any) {
    this.value = state;
  }
  current() {
    return this.value;
  }
  readonly actions = new Map<(state: any, ...params: any[]) => any, { type: string }>();
  registerAction(name: string, reducer: (state: any, ...params: any[]) => any) {
    this.actions.set(reducer, { type: name });
  }
  dispatch(action: string | ((state: any, ...params: any[]) => any), ...params: any[]) {
    const reducer = typeof action === 'string' ? [...this.actions].find(([, a]) => a.type === action)![0] : action;
    this.queueDispatch([{ reducer, params }]);
  }
  queueDispatch(actions: { reducer: (state: any, ...params: any[]) => any; params: any[] }[]) {
    const [{ reducer, params }] = actions;
    let next = reducer(this.value, ...params);
    const calling = { name: reducer.name, params, pipedActions: [{ name: reducer.name, params }] };
    for (const [fn, placement] of this.middlewares) {
      if (placement === 'after') next = fn(next, this.value, undefined, calling) || next;
    }
    this.value = next;
  }
}

function increment(state: any, by = 1) {
  return { ...state, count: state.count + by };
}

function setupV1(options: { shim?: boolean; origins?: OriginCapture; initial?: any } = {}) {
  const shim = options.shim === false ? null : fakeShim();
  if (shim) w.__REDUX_DEVTOOLS_EXTENSION__ = shim.shim;
  const store = new V1Store(options.initial ?? { count: 0 });
  const container = { _resolvers: new Map<unknown, any>([[V1Store, { strategy: 0, state: store }]]) };
  const emit = mock();
  const inspector = createStoreInspector({
    getAppRecords: () => [{ aurelia: {}, container, host: null, version: 1 }],
    getByName: () => undefined,
    emit,
    bufferSize: () => 500,
    sanitize: (value) => value,
    pre: shim?.pre ?? null,
    win: w,
    origins: options.origins,
  });
  return { store, inspector, emit, snapshot: () => inspector.getStoreSnapshot() as StoreSnapshot };
}

describe('aurelia-store on Aurelia 1', () => {
  it('lists the store registered in the app container', () => {
    const { snapshot } = setupV1();
    const snap = snapshot();
    expect(snap).toMatchObject({ status: 'ok', store: 'default', state: { count: 0 } });
    expect(snap.stores).toEqual([{ name: 'default', source: 'store-v1' }]);
  });

  it('logs dispatched actions by name with the resulting state', () => {
    const { snapshot, store, emit } = setupV1();
    snapshot();
    store.dispatch(increment, 2);
    const snap = snapshot();
    expect(snap.actions.map((a) => a.action)).toEqual([{ type: '@init' }, { name: 'increment', params: [2], pipedActions: [{ name: 'increment', params: [2] }] }]);
    expect(snap.actions[1].state).toEqual({ count: 2 });
    expect(snap.state).toEqual({ count: 2 });
    expect(emit).toHaveBeenCalledWith('store-action', expect.objectContaining({ index: 1, state: { count: 2 } }));
  });

  it('time travels through the connection the store made to the shim', () => {
    const { snapshot, store, inspector } = setupV1();
    snapshot();
    store.dispatch(increment, 1);
    store.dispatch(increment, 1);
    expect(snapshot().timeTravel).toBe(true);
    expect(inspector.storeJumpTo('default', 1)).toEqual({ ok: true });
    expect(store.current()).toEqual({ count: 1 });
    expect(inspector.storeReset('default')).toEqual({ ok: true });
    expect(store.current()).toEqual({ count: 0 });
  });

  it('records without time travel when the store started before the shim', () => {
    const { snapshot, inspector } = setupV1({ shim: false });
    const snap = snapshot();
    expect(snap.timeTravel).toBe(false);
    expect(snap.actions[0].action).toEqual({ type: '@attached' });
    expect(inspector.storeReset('default')).toEqual({ error: 'time-travel-unavailable' });
  });
});

describe('dispatch from the panel', () => {
  it('dispatches the parsed action on @aurelia/state', () => {
    const { inspector, store, snapshot } = setup();
    snapshot();
    const dispatch = spyOn(store, 'dispatch');
    expect(inspector.storeDispatch('default', '{ "type": "increment" }')).toEqual({ ok: true });
    expect(dispatch).toHaveBeenCalledWith({ type: 'increment' });
    expect(store.getState().count).toBe(1);
    expect(types(snapshot())).toEqual(['@init', 'increment']);
  });

  it('dispatches nothing for invalid JSON', () => {
    const { inspector, store } = setup();
    const dispatch = spyOn(store, 'dispatch');
    expect(inspector.storeDispatch('default', '{ type')).toMatchObject({ error: expect.stringMatching(/^Invalid JSON: /) });
    expect(dispatch).not.toHaveBeenCalled();
  });

  it('reports a throwing action and an unknown store', () => {
    const store = new Store(initial(), () => {
      throw new Error('boom');
    });
    const { inspector } = setup({ stores: { default: store } });
    expect(inspector.storeDispatch('default', '{ "type": "x" }')).toEqual({ error: 'boom' });
    expect(inspector.storeDispatch('missing', '{}')).toEqual({ error: 'No store named "missing"' });
  });

  it('calls dispatch(name, ...args) on aurelia-store and lists the registered actions', () => {
    const { inspector, store, snapshot } = setupV1();
    store.registerAction('increment', increment);
    expect(snapshot().actionNames).toEqual(['increment']);
    const dispatch = spyOn(store, 'dispatch');
    expect(inspector.storeDispatch('default', '[3]', 'increment')).toEqual({ ok: true });
    expect(dispatch).toHaveBeenCalledWith('increment', 3);
    expect(store.current()).toEqual({ count: 3 });
  });

  it('refuses arguments that are not an array and unknown aurelia-store actions', () => {
    const { inspector, store, snapshot } = setupV1();
    store.registerAction('increment', increment);
    snapshot();
    const dispatch = spyOn(store, 'dispatch');
    expect(inspector.storeDispatch('default', '{}', 'increment')).toEqual({ error: 'Arguments must be a JSON array' });
    expect(inspector.storeDispatch('default', '[]', 'nope')).toEqual({ error: 'Unknown action "nope"' });
    expect(dispatch).not.toHaveBeenCalled();
  });
});

describe('import a state', () => {
  it('sets the parsed state through the jump handler and logs an @import row', () => {
    const { inspector, store, snapshot } = setup();
    snapshot();
    store.dispatch({ type: 'increment' });
    expect(inspector.storeImport('default', '{ "count": 5, "items": ["a"] }')).toEqual({ ok: true });
    expect(store.getState()).toEqual({ count: 5, items: ['a'] });
    const snap = snapshot();
    expect(types(snap)).toEqual(['@init', 'increment', '@import']);
    expect(snap.actions[2]).toMatchObject({ prev: 1, changes: 2, state: { count: 5, items: ['a'] } });
    expect(snap.currentIndex).toBe(2);
  });

  it('changes nothing for invalid JSON or without time travel', () => {
    const { inspector, store, snapshot } = setup();
    snapshot();
    expect(inspector.storeImport('default', '{ count')).toMatchObject({ error: expect.stringMatching(/^Invalid JSON: /) });
    expect(store.getState()).toEqual(initial());
    expect(types(snapshot())).toEqual(['@init']);
    const off = setup({ shim: false });
    off.snapshot();
    expect(off.inspector.storeImport('default', '{}')).toEqual({ error: 'time-travel-unavailable' });
  });

  it('imports on aurelia-store through its own connection', () => {
    const { inspector, store, snapshot } = setupV1();
    snapshot();
    expect(inspector.storeImport('default', '{ "count": 9 }')).toEqual({ ok: true });
    expect(store.current()).toEqual({ count: 9 });
  });
});

describe('dispatch origins', () => {
  const APP_STACK = ['Error', '    at hook (<anonymous>:1:1)', '    at StorePanel.addFromCode (http://localhost:4173/src/components/store-panel.ts:9:16)'].join('\n');
  const capture = (stack = () => APP_STACK) => createOriginCapture({ stack });

  it('keeps the app caller stack on each action while on, without hook frames', () => {
    const origins = capture();
    origins.set(true);
    const { snapshot, store, emit } = setup({ origins });
    snapshot();
    store.dispatch({ type: 'increment' });
    const record = snapshot().actions[1];
    expect(record.stack).toBe('at StorePanel.addFromCode (http://localhost:4173/src/components/store-panel.ts:9:16)');
    expect(record.origin).toBeUndefined();
    expect(emit).toHaveBeenCalledWith('store-action', expect.objectContaining({ index: 1, stack: record.stack }));
  });

  it('takes no stack while off', () => {
    const stack = mock(() => APP_STACK);
    const { snapshot, store } = setup({ origins: capture(stack) });
    snapshot();
    store.dispatch({ type: 'increment' });
    expect(snapshot().actions[1]).not.toHaveProperty('stack');
    expect(stack).not.toHaveBeenCalled();
  });

  it('takes no stack while the log is paused, on Aurelia 1 and 2', () => {
    const stack = mock(() => APP_STACK);
    const origins = capture(stack);
    origins.set(true);
    const v2 = setup({ origins });
    v2.snapshot();
    v2.inspector.configureStoreLog({ recording: false });
    v2.store.dispatch({ type: 'increment' });
    const v1 = setupV1({ origins });
    v1.store.registerAction('increment', increment);
    v1.snapshot();
    v1.inspector.configureStoreLog({ recording: false });
    v1.store.dispatch(increment, 1);
    expect([v2.store.getState().count, v1.store.current().count, stack.mock.calls.length]).toEqual([1, 1, 0]);

    v2.inspector.configureStoreLog({ recording: true });
    v2.store.dispatch({ type: 'increment' });
    v1.inspector.configureStoreLog({ recording: true });
    v1.store.dispatch(increment, 1);
    expect([v2, v1].map(({ snapshot }) => snapshot().actions.at(-1)!.stack)).toEqual([expect.stringContaining('store-panel.ts'), expect.stringContaining('store-panel.ts')]);
  });

  it('marks the Store tab Dispatch instead of a stack', () => {
    const origins = capture();
    origins.set(true);
    const { inspector, snapshot } = setup({ origins });
    snapshot();
    expect(inspector.storeDispatch('default', '{ "type": "increment" }')).toEqual({ ok: true });
    expect(snapshot().actions[1]).toMatchObject({ origin: 'store-tab' });
    expect(snapshot().actions[1]).not.toHaveProperty('stack');
    inspector.storeDispatch('default', '{ "type": "increment" }', undefined, 'agent');
    expect(snapshot().actions[2]).toMatchObject({ origin: 'agent' });
  });

  it('pairs each aurelia-store action with its own dispatch call', () => {
    const origins = capture();
    origins.set(true);
    const { inspector, snapshot, store } = setupV1({ origins });
    store.registerAction('increment', increment);
    snapshot();
    store.dispatch(increment, 1);
    inspector.storeDispatch('default', '[2]', 'increment');
    const [, app, own] = snapshot().actions;
    expect(app.stack).toContain('store-panel.ts');
    expect(own).toMatchObject({ origin: 'store-tab' });
    expect(own).not.toHaveProperty('stack');
  });

  it('stays within 0.05 ms per dispatch while on', () => {
    const origins = createOriginCapture({});
    origins.set(true);
    const store = new Store({ n: 0 }, (state) => ({ n: state.n + 1 }));
    const { snapshot } = setup({ stores: { default: store }, origins });
    snapshot();
    const tick = () => {
      for (let i = 0; i < 1000; i++) store.dispatch({ type: 'tick' });
    };
    origins.set(false);
    let started = performance.now();
    tick();
    const off = performance.now() - started;
    origins.set(true);
    started = performance.now();
    tick();
    const on = performance.now() - started;
    console.info(`origins: 1000 dispatches in ${off.toFixed(1)} ms off, ${on.toFixed(1)} ms on`);
    expect((on - off) / 1000).toBeLessThan(0.05);
  });
});

describe('store state budget', () => {
  it('keeps one string per record and parses a past state only when it is read', () => {
    const { snapshot, store, inspector, emit } = setup();
    snapshot();
    for (let i = 0; i < 10; i++) store.dispatch({ type: 'increment' });
    const emitted = emit.mock.calls.map((c) => c[1] as StoreActionRecord);
    expect(emitted.map((r) => r.changes)).toEqual(Array(10).fill(1));
    expect(emitted[9].state).toEqual({ count: 10, items: [] });
    const parse = spyOn(JSON, 'parse');
    const first = inspector.getStoreState('default', 3);
    const again = (inspector.storeRoot('default', 3) as { root: unknown }).root;
    const calls = parse.mock.calls.length;
    parse.mockRestore();
    expect(first).toEqual({ count: 3, items: [] });
    expect(again).toEqual({ count: 3, items: [] });
    expect(calls).toBe(1);
    expect(inspector.storeJumpTo('default', 2)).toEqual({ ok: true });
    expect(store.getState()).toEqual({ count: 2, items: [] });
  });

  it('keeps at most 8 MiB of state JSON, with row 0 and the newest record', () => {
    const size = 1024 * 1024 + 1 - JSON.stringify({ text: '', n: 0 }).length;
    const text = 'z'.repeat(size);
    const store = new Store({ text, n: 0 }, (state) => ({ ...state, n: (state.n + 1) % 10 }));
    const { snapshot, inspector } = setup({ stores: { default: store } });
    snapshot();
    for (let i = 0; i < 20; i++) store.dispatch({ type: 'tick' });
    const actions = snapshot().actions;
    const kept = actions.filter((a) => !a.stateDropped);
    expect(actions).toHaveLength(21);
    expect(actions[0].stateDropped).toBeUndefined();
    expect(actions[20].stateDropped).toBeUndefined();
    expect(actions[1].stateDropped).toBe(true);
    expect(actions[1]).not.toHaveProperty('state');
    expect(kept.length * (1024 * 1024 + 1)).toBeLessThanOrEqual(8 * 1024 * 1024 + 1024 * 1024 + 1);
    expect(inspector.getStoreState('default', 1)).toEqual({ error: 'not-kept' });
    expect(inspector.storeJumpTo('default', 1)).toEqual({ error: 'not-kept' });
    expect(inspector.storeRoot('default', 1)).toEqual({ error: 'not-found' });
  });

  it('does not compare states over 1 MiB', () => {
    const big = 'q'.repeat(2 * 1024 * 1024);
    const store = new Store({ text: '' }, () => ({ text: big }));
    const { snapshot, emit } = setup({ stores: { default: store } });
    snapshot();
    const diff = spyOn(stateDiff, 'diffStates');
    store.dispatch({ type: 'grow' });
    const calls = diff.mock.calls.length;
    diff.mockRestore();
    const record = emit.mock.calls[0][1] as StoreActionRecord;
    expect(calls).toBe(0);
    expect(record.tooLarge).toBe(true);
    expect(record).not.toHaveProperty('changes');
  });
});

describe('pause recording actions', () => {
  it('copies and logs nothing while paused', () => {
    const { snapshot, store, inspector, emit } = setup();
    snapshot();
    expect(inspector.configureStoreLog({ recording: false })).toEqual({ ok: true });
    const stringify = spyOn(JSON, 'stringify');
    for (let i = 0; i < 3; i++) store.dispatch({ type: 'increment' });
    const calls = stringify.mock.calls.length;
    stringify.mockRestore();
    expect(calls).toBe(0);
    inspector.configureStoreLog({ recording: true });
    store.dispatch({ type: 'increment' });
    expect(emit).toHaveBeenCalledTimes(1);
    const snap = snapshot();
    expect(snap.actions).toHaveLength(2);
    expect(snap.actions[1].state).toEqual({ count: 4, items: [] });
  });

  it('pauses aurelia-store too', () => {
    const { snapshot, store, inspector, emit } = setupV1();
    snapshot();
    inspector.configureStoreLog({ recording: false });
    store.dispatch(increment, 1);
    store.dispatch(increment, 1);
    inspector.configureStoreLog({ recording: true });
    store.dispatch(increment, 1);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(snapshot().actions).toHaveLength(2);
  });
});

describe('edit the current state', () => {
  const userStore = () => new Store({ count: 0, user: { name: 'Bo', tags: ['a'] }, items: [{ done: false }] }, reducer);

  it('sets the leaf through the jump handler and logs an @edit row that becomes current', () => {
    const { inspector, store, snapshot, shim } = setup({ stores: { default: userStore() } });
    snapshot();
    const listener = mock(shim!.connections[0].listeners[0] as (message: any) => void);
    shim!.connections[0].listeners[0] = listener;
    expect(inspector.storeEditState('default', ['user', 'name'], 'Ann')).toEqual({ ok: true });
    expect(listener).toHaveBeenCalledTimes(1);
    expect(JSON.parse(listener.mock.calls[0][0].state).user.name).toBe('Ann');
    expect(listener.mock.calls[0][0].payload).toEqual({ type: 'JUMP_TO_STATE' });
    expect(store.getState().user.name).toBe('Ann');
    const snap = snapshot();
    expect(snap.actions.at(-1)).toMatchObject({ action: { type: '@edit', path: 'user.name', value: 'Ann' }, changes: 1 });
    expect(snap.currentIndex).toBe(snap.actions.at(-1)!.index);
  });

  it('names array steps with brackets and still records while paused', () => {
    const { inspector, store, snapshot } = setup({ stores: { default: userStore() } });
    snapshot();
    inspector.configureStoreLog({ recording: false });
    expect(inspector.storeEditState('default', ['items', 0, 'done'], true)).toEqual({ ok: true });
    expect(store.getState().items[0].done).toBe(true);
    expect(snapshot().actions.at(-1)!.action).toEqual({ type: '@edit', path: 'items[0].done', value: true });
  });

  it('refuses a missing step, an object target and a store without time travel, and changes nothing', () => {
    const { inspector, store, snapshot, shim } = setup({ stores: { default: userStore() } });
    snapshot();
    const listener = mock();
    shim!.connections[0].listeners[0] = listener;
    expect(inspector.storeEditState('default', ['user', 'age'], 1)).toEqual({ error: 'The value at user.age is no longer there' });
    expect(inspector.storeEditState('default', ['nope', 'x'], 1)).toEqual({ error: 'The value at nope.x is no longer there' });
    expect(inspector.storeEditState('default', ['user'], 1)).toEqual({ error: 'This value cannot be changed here' });
    expect(inspector.storeEditState('default', ['user', 'tags'], 1)).toEqual({ error: 'This value cannot be changed here' });
    expect(listener).not.toHaveBeenCalled();
    expect(store.getState().user).toEqual({ name: 'Bo', tags: ['a'] });
    expect(types(snapshot())).toEqual(['@init']);
    const off = setup({ shim: false });
    off.snapshot();
    expect(off.inspector.storeEditState('default', ['count'], 1)).toEqual({ error: 'time-travel-unavailable' });
  });

  it('never throws', () => {
    const { inspector, snapshot, shim } = setup();
    snapshot();
    shim!.connections[0].listeners[0] = () => {
      throw new Error('boom');
    };
    expect(inspector.storeEditState('default', ['count'], 1)).toEqual({ error: 'boom' });
    expect(inspector.storeEditState('default', null as any, 1)).toMatchObject({ error: expect.any(String) });
  });

  it('edits aurelia-store through its own connection', () => {
    const { inspector, store, snapshot } = setupV1();
    snapshot();
    expect(inspector.storeEditState('default', ['count'], 7)).toEqual({ ok: true });
    expect(store.current()).toEqual({ count: 7 });
  });
});

describe('pinned state path', () => {
  const last = (snap: StoreSnapshot) => snap.actions[snap.actions.length - 1];

  it('Pinned preview: stores the path value on each new aurelia-store record', () => {
    const { inspector, store, snapshot, emit } = setupV1({ initial: { count: 0, cart: { total: 0 } } });
    snapshot();
    expect(inspector.storePin('default', ['cart', 'total'])).toEqual({ ok: true });
    store.dispatch((state: any, total: number) => ({ ...state, cart: { total } }), 42);
    expect(last(snapshot()).pinned).toBe('42');
    expect(emit).toHaveBeenLastCalledWith('store-action', expect.objectContaining({ pinned: '42' }));
    expect(snapshot().pin).toEqual(['cart', 'total']);
  });

  it('Pinned preview: the same on @aurelia/state, cut at 80 characters', () => {
    const { inspector, store, snapshot } = setup();
    snapshot();
    inspector.storePin('default', ['items', 0]);
    store.dispatch({ type: 'addItem', text: 'x'.repeat(200) });
    const preview = last(snapshot()).pinned!;
    expect(preview.length).toBeLessThanOrEqual(80);
    expect(preview.startsWith('"xxx')).toBe(true);
  });

  it('Missing path: a missing step gives –', () => {
    const { inspector, store, snapshot } = setupV1();
    snapshot();
    inspector.storePin('default', ['cart', 'total']);
    store.dispatch(increment, 1);
    expect(last(snapshot()).pinned).toBe('–');
  });

  it('No pin, no read: a record without a pin has no pinned value', () => {
    const { store, snapshot } = setupV1();
    snapshot();
    store.dispatch(increment, 1);
    expect(last(snapshot()).pinned).toBeUndefined();
  });

  it('reads the pinned path from the copy, so a getter in the page state runs no more often than without a pin', () => {
    let reads = 0;
    const withGetter = (count: number) => ({
      count,
      get cart() {
        reads++;
        return { total: count };
      },
    });
    const store = new Store(withGetter(0), (state, action) => (action?.type === 'increment' ? withGetter(state.count + 1) : state));
    const { inspector, snapshot } = setup({ stores: { default: store } });
    snapshot();
    reads = 0;
    store.dispatch({ type: 'increment' });
    const unpinned = reads;
    inspector.storePin('default', ['cart', 'total']);
    reads = 0;
    store.dispatch({ type: 'increment' });
    expect(reads).toBe(unpinned);
    expect(last(snapshot()).pinned).toBe('2');
  });

  it('Kept and dropped records: setting a pin fills kept records and marks dropped ones not kept', () => {
    const blob = 'b'.repeat(2.5 * 1024 * 1024);
    const { inspector, store, snapshot } = setupV1({ initial: { count: 0, blob } });
    snapshot();
    for (let i = 0; i < 3; i++) store.dispatch(increment, 1);
    expect(snapshot().actions.map((a) => !!a.stateDropped)).toEqual([false, true, false, false]);
    expect(inspector.storePin('default', ['count'])).toEqual({ ok: true });
    expect(snapshot().actions.map((a) => a.pinned)).toEqual(['0', null, '2', '3']);
  });

  it('Unpin: clears every pinned value and reads nothing on the next action', () => {
    const { inspector, store, snapshot } = setupV1();
    snapshot();
    inspector.storePin('default', ['count']);
    store.dispatch(increment, 1);
    expect(inspector.storePin('default', null)).toEqual({ ok: true });
    store.dispatch(increment, 1);
    const snap = snapshot();
    expect(snap.actions.some((a) => a.pinned !== undefined)).toBe(false);
    expect(snap.pin).toBeUndefined();
  });

  it('refuses an unknown store and a path that is not a list of keys', () => {
    const { inspector, snapshot } = setupV1();
    snapshot();
    expect(inspector.storePin('nope', ['count'])).toEqual({ error: 'No store named "nope"' });
    expect(inspector.storePin('default', 'count' as any)).toMatchObject({ error: expect.any(String) });
  });
});

describe('store attach is all or nothing', () => {
  it('attaches and records a store whose state holds a BigInt', async () => {
    const { sanitizeForTransport } = await import('@/hook/sanitize');
    const store = new Store({ total: 10n }, (state, action: any) => (action?.type === 'add' ? { total: state.total + 1n } : state));
    const { inspector, snapshot } = setup({ stores: { default: store }, shim: false, sanitize: sanitizeForTransport });
    inspector.attachAll();
    store.dispatch({ type: 'add' });
    const snap = snapshot();
    expect(types(snap)).toEqual(['@attached', 'add']);
    expect(snap.state).toEqual({ total: '11n' });
  });

  it('attaches again on the next discovery when the first attach throws', () => {
    const store = new Store(initial(), reducer);
    let reads = 0;
    const getState = store.getState.bind(store);
    store.getState = () => {
      if (reads++ === 0) throw new Error('not ready');
      return getState();
    };
    const { inspector, snapshot } = setup({ stores: { default: store }, shim: false });
    inspector.attachAll();
    inspector.attachAll();
    store.dispatch({ type: 'increment' });
    expect(types(snapshot())).toEqual(['@attached', 'increment']);
    expect(store.middlewares.size).toBe(1);
  });
});

describe('action causes', () => {
  const click = { rowId: 'tl-7', label: 'click button.add' };

  it('keeps the held Timeline cause on an app action', () => {
    const { snapshot, store, deps, emit } = setup();
    deps.cause = () => click;
    snapshot();
    store.dispatch({ type: 'increment' });
    expect(snapshot().actions[1].cause).toEqual(click);
    expect(emit).toHaveBeenCalledWith('store-action', expect.objectContaining({ index: 1, cause: click }));
  });

  it('gives the hook rows no cause', () => {
    const { inspector, snapshot, deps } = setup({ stores: { default: new Store({ count: 0, user: { name: 'Bo' } }, reducer) } });
    deps.cause = () => click;
    snapshot();
    inspector.storeEditState('default', ['user', 'name'], 'Ann');
    const actions = snapshot().actions;
    expect(actions.map((a) => (a.action as any).type)).toEqual(['@init', '@edit']);
    expect(actions.some((a) => 'cause' in a)).toBe(false);
  });

  it('leaves the cause out when none is held', () => {
    const { snapshot, store, deps } = setup();
    deps.cause = () => undefined;
    snapshot();
    store.dispatch({ type: 'increment' });
    expect(snapshot().actions[1]).not.toHaveProperty('cause');
  });
});
