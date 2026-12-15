import { describe, it, expect, beforeEach, afterEach, spyOn, mock, jest, type Mock } from 'bun:test';
import { existsSync, statSync } from 'fs';
import { resolve } from 'path';
import { importFresh } from './helpers';

const w = window as any;
const OPT_OUT_GLOBALS = ['__AURELIA_DEVTOOLS_DISABLED__', '__AURELIA_DEVTOOLS_DISABLE__', 'AURELIA_DEVTOOLS_DISABLE'];
const DETECTION_GLOBALS = ['__AURELIA_DEVTOOLS_DETECTED_VERSION__', '__AURELIA_DEVTOOLS_DETECTION_STATE__'];

let postSpy: Mock<any>;

const hook = () => w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
const loadPrehook = () => importFresh('@/prehook/prehook.ts');
const posted = () => postSpy.mock.calls.map(([data]: any[]) => data).filter((d) => d?.source === 'aurelia-devtools-prehook');
const postedTypes = () => posted().map((d) => d.type);

function startApp(aurelia: unknown = { container: {} }, tag = 'my-app') {
  const host = document.createElement(tag);
  document.body.appendChild(host);
  host.dispatchEvent(new CustomEvent('au-started', { detail: aurelia, bubbles: true }));
  return { host, aurelia };
}

function clearPageState() {
  for (const key of [...OPT_OUT_GLOBALS, ...DETECTION_GLOBALS, '__AURELIA_DEVTOOLS_GLOBAL_HOOK__', '__REDUX_DEVTOOLS_EXTENSION__']) {
    delete w[key];
  }
  document.head.innerHTML = '';
  document.body.innerHTML = '';
  document.documentElement.removeAttribute('data-aurelia-devtools');
}

beforeEach(() => {
  clearPageState();
  postSpy = spyOn(window, 'postMessage').mockImplementation(() => {});
});

afterEach(() => {
  // Any pre-hook still listening tears itself down on the next event once opted out
  w.__AURELIA_DEVTOOLS_DISABLED__ = true;
  document.dispatchEvent(new CustomEvent('au-started', { detail: null }));
  postSpy.mockRestore();
  clearPageState();
});

describe('prehook install', () => {
  it('creates the global with the pre-hook marker', async () => {
    await loadPrehook();
    expect(hook().__au_devtools_prehook__).toBe(1);
    expect(hook().__au_devtools_installed__).toBeUndefined();
    expect(hook().apps).toEqual([]);
    expect(hook().version).toBeNull();
  });

  it('does not replace an existing global or add listeners', async () => {
    const existing = { mine: true };
    w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = existing;
    await loadPrehook();
    expect(hook()).toBe(existing);
    startApp();
    expect(existing).toEqual({ mine: true });
    expect(postedTypes()).toEqual([]);
  });

  it('records an app from au-started with its detail and host', async () => {
    await loadPrehook();
    const { host, aurelia } = startApp();
    expect(hook().apps).toHaveLength(1);
    expect(hook().apps[0].aurelia).toBe(aurelia);
    expect(hook().apps[0].host).toBe(host);
    expect(hook().apps[0].startedAt).toBeGreaterThan(0);
    expect(hook().version).toBe(2);
    expect(hook().buffer.map((e: any) => e.kind)).toEqual(['app-started']);
  });

  it('lets go of the app on au-stopped and buffers app-stopped', async () => {
    await loadPrehook();
    const { host, aurelia } = startApp();
    host.dispatchEvent(new CustomEvent('au-stopped', { detail: aurelia, bubbles: true }));
    expect(hook().apps).toEqual([]);
    expect(hook().buffer.map((e: any) => e.kind)).toEqual(['app-started', 'app-stopped']);
    expect(hook().buffer[1].payload).toEqual({ appIndex: 0 });
  });

  it('keeps no app after 50 start and stop cycles and keeps the apps still running', async () => {
    await loadPrehook();
    const running = startApp({ container: {} }, 'main-app');
    for (let i = 0; i < 50; i++) {
      const { host, aurelia } = startApp({ container: {} }, 'widget-app');
      host.dispatchEvent(new CustomEvent('au-stopped', { detail: aurelia, bubbles: true }));
    }
    expect(hook().apps.map((app: any) => app.aurelia === running.aurelia)).toEqual([true]);
  });

  it('reports version 1 on aurelia-composed without an app entry', async () => {
    await loadPrehook();
    document.dispatchEvent(new Event('aurelia-composed'));
    expect(hook().version).toBe(1);
    expect(hook().apps).toEqual([]);
    expect(w.__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(1);
  });

  it('sets the MAIN-world detection globals on detection', async () => {
    await loadPrehook();
    startApp();
    expect(w.__AURELIA_DEVTOOLS_DETECTED_VERSION__).toBe(2);
    expect(w.__AURELIA_DEVTOOLS_DETECTION_STATE__).toBe('detected');
  });
});

describe('prehook page load', () => {
  const start = location.href;

  afterEach(() => history.replaceState(null, '', start));

  it('records the requested URL and the URL the app settled on after a redirect', async () => {
    history.replaceState(null, '', '/old-users');
    await loadPrehook();
    history.replaceState(null, '', '/users/1');
    const before = Date.now();
    startApp();
    expect(hook().pageLoad).toEqual({ requestedUrl: new URL('/old-users', start).href, finalUrl: new URL('/users/1', start).href, t: expect.any(Number) });
    expect(hook().pageLoad.t).toBeGreaterThanOrEqual(before);
  });

  it('keeps the first app start only', async () => {
    await loadPrehook();
    startApp();
    const first = hook().pageLoad;
    history.replaceState(null, '', '/later');
    startApp();
    expect(hook().pageLoad).toBe(first);
  });

  it('records an Aurelia 1 page load on aurelia-composed', async () => {
    history.replaceState(null, '', '/a');
    await loadPrehook();
    document.dispatchEvent(new Event('aurelia-composed'));
    expect(hook().pageLoad).toMatchObject({ requestedUrl: new URL('/a', start).href, finalUrl: new URL('/a', start).href });
  });

  it('has no page load before an app starts', async () => {
    await loadPrehook();
    expect(hook().pageLoad).toBeUndefined();
  });
});

describe('prehook ring buffer', () => {
  it('keeps 12 events in order with no drops', async () => {
    await loadPrehook();
    for (let i = 0; i < 12; i++) hook().emit('app-started', { i });
    expect(hook().buffer).toHaveLength(12);
    expect(hook().buffer.map((e: any) => e.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(hook().dropped).toBe(0);
  });

  it('holds 200 events and counts drops on overflow', async () => {
    await loadPrehook();
    for (let i = 0; i < 237; i++) hook().emit('app-started', { i });
    expect(hook().buffer).toHaveLength(200);
    expect(hook().buffer[0].seq).toBe(38);
    expect(hook().dropped).toBe(37);
  });
});

describe('prehook messages and opt-out', () => {
  it('posts ready once after install and detected on detection', async () => {
    await loadPrehook();
    expect(postedTypes()).toEqual(['ready']);
    startApp();
    startApp();
    expect(postedTypes()).toEqual(['ready', 'detected']);
    expect(posted()[1]).toEqual({ source: 'aurelia-devtools-prehook', type: 'detected', version: 2 });
  });

  it('stops at document_start when already opted out', async () => {
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    await loadPrehook();
    expect(hook()).toBeUndefined();
    startApp();
    expect(postedTypes()).toEqual(['disabled']);
    expect(w.__AURELIA_DEVTOOLS_DETECTION_STATE__).toBe('disabled');
  });

  const optOuts: Array<[string, () => void]> = [
    ['global flag', () => { w.__AURELIA_DEVTOOLS_DISABLED__ = true; }],
    ['meta tag', () => {
      const meta = document.createElement('meta');
      meta.setAttribute('name', 'aurelia-devtools');
      meta.setAttribute('content', 'disable');
      document.head.appendChild(meta);
    }],
    ['html attribute', () => document.documentElement.setAttribute('data-aurelia-devtools', 'off')],
  ];

  for (const [label, optOut] of optOuts) {
    it(`tears down at DOMContentLoaded on ${label} opt-out`, async () => {
      await loadPrehook();
      optOut();
      document.dispatchEvent(new Event('DOMContentLoaded'));
      expect(hook()).toBeUndefined();
      expect(w.__AURELIA_DEVTOOLS_DETECTION_STATE__).toBe('disabled');
      startApp();
      expect(hook()).toBeUndefined();
      expect(postedTypes()).toEqual(['ready', 'disabled']);
    });
  }

  it('tears down on the first au-started after opt-out and never posts detected', async () => {
    await loadPrehook();
    const pre = hook();
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    startApp();
    expect(hook()).toBeUndefined();
    expect(pre.apps).toEqual([]);
    expect(postedTypes()).toEqual(['ready', 'disabled']);
  });
});

describe('prehook redux shim', () => {
  const ext = () => w.__REDUX_DEVTOOLS_EXTENSION__;

  function fakeRealExtension() {
    const realConnection = { init: mock(), subscribe: mock(() => mock()), send: mock(), unsubscribe: mock(), error: mock() };
    const real: any = mock(() => 'real-enhancer');
    real.connect = mock(() => realConnection);
    real.open = mock(function (this: unknown) { return this; });
    return { real, realConnection };
  }

  it('records connect, init and subscribe without a real extension', async () => {
    await loadPrehook();
    const state = { count: 1 };
    const listener = () => {};
    const connection = ext().connect({ name: 'default' });
    connection.init(state);
    connection.subscribe(listener);
    expect(hook().redux.connections).toHaveLength(1);
    expect(hook().redux.connections[0]).toMatchObject({ name: 'default', initialState: state, listeners: [listener] });
  });

  it('removes a listener on unsubscribe', async () => {
    await loadPrehook();
    const connection = ext().connect({ name: 'default' });
    const unsubscribe = connection.subscribe(() => {});
    unsubscribe();
    expect(hook().redux.connections[0].listeners).toEqual([]);
  });

  it('is callable without a real extension and returns an identity enhancer', async () => {
    await loadPrehook();
    const next = () => {};
    const enhancer = w.__REDUX_DEVTOOLS_EXTENSION__ && w.__REDUX_DEVTOOLS_EXTENSION__();
    expect(typeof enhancer).toBe('function');
    expect(enhancer(next)).toBe(next);
  });

  it('forwards the enhancer call and members to a real extension', async () => {
    const { real } = fakeRealExtension();
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    await loadPrehook();
    const options = { name: 'x' };
    expect(ext()(options)).toBe('real-enhancer');
    expect(real).toHaveBeenCalledTimes(1);
    expect(real).toHaveBeenCalledWith(options);
    expect(ext().open()).toBe(real);
    expect(real.open).toHaveBeenCalledTimes(1);
  });

  it('chains connect to a real extension present before the pre-hook', async () => {
    const { real, realConnection } = fakeRealExtension();
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    await loadPrehook();
    const connection = ext().connect({ name: 'default' });
    connection.init({ a: 1 });
    expect(real.connect).toHaveBeenCalledWith({ name: 'default' });
    expect(realConnection.init).toHaveBeenCalledWith({ a: 1 });
    expect(hook().redux.connections[0].name).toBe('default');
  });

  it('chains connect to a real extension assigned after the pre-hook', async () => {
    await loadPrehook();
    const { real } = fakeRealExtension();
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    ext().connect({ name: 'late' });
    expect(real.connect).toHaveBeenCalledWith({ name: 'late' });
    expect(hook().redux.connections.map((c: any) => c.name)).toEqual(['late']);
  });

  it('exposes the shim as redux.shim', async () => {
    await loadPrehook();
    expect(ext()).toBe(hook().redux.shim);
  });

  it('allows a later defineProperty on the key', async () => {
    await loadPrehook();
    const replacement = { replaced: true };
    expect(() => Object.defineProperty(window, '__REDUX_DEVTOOLS_EXTENSION__', { value: replacement, configurable: true })).not.toThrow();
    expect(ext()).toBe(replacement);
  });

  it('restores the original descriptor on teardown', async () => {
    const original = { original: true };
    Object.defineProperty(window, '__REDUX_DEVTOOLS_EXTENSION__', { value: original, configurable: true, writable: true, enumerable: false });
    const before = Object.getOwnPropertyDescriptor(window, '__REDUX_DEVTOOLS_EXTENSION__');
    await loadPrehook();
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));
    expect(Object.getOwnPropertyDescriptor(window, '__REDUX_DEVTOOLS_EXTENSION__')).toEqual(before);
  });

  it('removes the property on teardown when it was absent', async () => {
    await loadPrehook();
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));
    expect(Object.getOwnPropertyDescriptor(window, '__REDUX_DEVTOOLS_EXTENSION__')).toBeUndefined();
  });

  it('keeps a real extension assigned after the pre-hook on teardown', async () => {
    await loadPrehook();
    const { real } = fakeRealExtension();
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));
    expect(w.__REDUX_DEVTOOLS_EXTENSION__).toBe(real);
  });

  it('does not retain sent actions or states', async () => {
    await loadPrehook();
    const connection = ext().connect({ name: 'default' });
    for (let i = 0; i < 1000; i++) connection.send({ type: 'tick', i }, { i });
    const record = hook().redux.connections[0];
    const allowed = ['name', 'initialState', 'listeners', 'real'];
    expect(Object.keys(record).every((key) => allowed.includes(key))).toBe(true);
    expect(JSON.stringify(record)).not.toContain('tick');
  });

  it('records but never forwards an own connection', async () => {
    const { real, realConnection } = fakeRealExtension();
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    await loadPrehook();
    const state = { s: 1 };
    const listener = () => {};
    const connection = ext().connect({ name: 'au-devtools:default', __auDevtoolsOwn: true });
    connection.init(state);
    connection.subscribe(listener);
    connection.send({ type: 'a' }, state);
    expect(real.connect).not.toHaveBeenCalled();
    expect(realConnection.init).not.toHaveBeenCalled();
    expect(realConnection.send).not.toHaveBeenCalled();
    expect(hook().redux.connections[0]).toMatchObject({ name: 'au-devtools:default', initialState: state, listeners: [listener] });
  });

  it('still forwards an app connection', async () => {
    const { real, realConnection } = fakeRealExtension();
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    await loadPrehook();
    const listener = () => {};
    const connection = ext().connect({ name: 'default' });
    connection.init({ s: 1 });
    connection.subscribe(listener);
    connection.send({ type: 'a' }, { s: 2 });
    expect(real.connect).toHaveBeenCalledWith({ name: 'default' });
    expect(realConnection.init).toHaveBeenCalledWith({ s: 1 });
    expect(realConnection.subscribe).toHaveBeenCalledWith(listener);
    expect(realConnection.send).toHaveBeenCalledWith({ type: 'a' }, { s: 2 });
  });
});

// Mirrors the constructor and subscribeOnce of @aurelia/kernel's and aurelia-event-aggregator's EventAggregator
function EventAggregator(this: any) {
  this.eventLookup = {};
  this.messageHandlers = [];
}
const eaProto = EventAggregator.prototype as any;
const originalSubscribe = function (this: any, channel: string, callback: Function) {
  (this.eventLookup[channel] ??= []).push(callback);
  return { dispose: () => this.eventLookup[channel].splice(this.eventLookup[channel].indexOf(callback), 1) };
};
const originalSubscribeOnce = function (this: any, channel: string, callback: Function) {
  const sub = this.subscribe(channel, (message: unknown, event: unknown) => {
    sub.dispose();
    callback(message, event);
  });
  return sub;
};

describe('prehook subscription recording', () => {
  beforeEach(() => {
    for (const key of Object.getOwnPropertySymbols(eaProto)) delete eaProto[key];
    eaProto.subscribe = originalSubscribe;
    eaProto.subscribeOnce = originalSubscribeOnce;
  });

  it('records the real callback of a subscribeOnce made right after the event aggregator is constructed', async () => {
    await loadPrehook();
    const ea = new (EventAggregator as any)();
    function onStep() {}
    ea.subscribeOnce('wizard:step', onStep);
    const wrapper = ea.eventLookup['wizard:step'][0];
    expect(wrapper).not.toBe(onStep);
    expect(hook().subscriptions.get(wrapper)).toMatchObject({ callback: onStep, once: true });
    expect(typeof hook().subscriptions.get(wrapper).stack).toBe('string');
    expect(Object.keys(ea)).toEqual(['eventLookup', 'messageHandlers']);
  });

  it('leaves other objects that set eventLookup alone', async () => {
    await loadPrehook();
    const plain: any = {};
    plain.eventLookup = 1;
    expect(Object.getOwnPropertyDescriptor(plain, 'eventLookup')).toEqual({ value: 1, writable: true, enumerable: true, configurable: true });
    expect(Object.getOwnPropertySymbols(Object.prototype)).toEqual([]);
    expect(({} as any).eventLookup).toBeUndefined();
  });

  it('removes the trap when the page opts out', async () => {
    await loadPrehook();
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));
    expect(Object.getOwnPropertyDescriptor(Object.prototype, 'eventLookup')).toBeUndefined();
    new (EventAggregator as any)();
    expect(eaProto.subscribe).toBe(originalSubscribe);
  });

  it('installs no trap on an opted-out page', async () => {
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    await loadPrehook();
    expect(Object.getOwnPropertyDescriptor(Object.prototype, 'eventLookup')).toBeUndefined();
  });
});

describe('prehook stands down on pages without Aurelia', () => {
  const trapped = () => Object.getOwnPropertyDescriptor(Object.prototype, 'eventLookup');
  const loadAndWait = () => {
    window.dispatchEvent(new Event('load'));
    jest.advanceTimersByTime(3000);
  };

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('removes the trap and the redux shim 3 s after load', async () => {
    await loadPrehook();
    window.dispatchEvent(new Event('load'));
    jest.advanceTimersByTime(2999);
    expect(trapped()).toBeDefined();
    jest.advanceTimersByTime(1);
    expect(trapped()).toBeUndefined();
    expect('__REDUX_DEVTOOLS_EXTENSION__' in window).toBe(false);
    expect(hook().__au_devtools_prehook__).toBe(1);
  });

  it('keeps a real redux extension and its earlier connection', async () => {
    await loadPrehook();
    const connection = w.__REDUX_DEVTOOLS_EXTENSION__.connect({ name: 'early' });
    const realConnection = { send: mock() };
    const real: any = { connect: mock(() => realConnection) };
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    const late = w.__REDUX_DEVTOOLS_EXTENSION__.connect({ name: 'late' });
    loadAndWait();
    expect(w.__REDUX_DEVTOOLS_EXTENSION__ === real).toBe(true);
    late.send({ type: 'a' }, 1);
    expect(realConnection.send).toHaveBeenCalledWith({ type: 'a' }, 1);
    expect(connection.send({ type: 'b' })).toBeUndefined();
  });

  it('keeps everything on an Aurelia page', async () => {
    await loadPrehook();
    startApp();
    loadAndWait();
    expect(trapped()).toBeDefined();
    expect(w.__REDUX_DEVTOOLS_EXTENSION__ === hook().redux.shim).toBe(true);
  });

  it('keeps everything once an event aggregator was created', async () => {
    await loadPrehook();
    new (EventAggregator as any)();
    loadAndWait();
    expect(trapped()).toBeDefined();
    expect(w.__REDUX_DEVTOOLS_EXTENSION__ === hook().redux.shim).toBe(true);
  });

  it('keeps a redux global the page set after standing down when it tears down later', async () => {
    await loadPrehook();
    loadAndWait();
    const own = { own: true };
    w.__REDUX_DEVTOOLS_EXTENSION__ = own;
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));
    expect(hook()).toBeUndefined();
    expect(w.__REDUX_DEVTOOLS_EXTENSION__ === own).toBe(true);
    expect(trapped()).toBeUndefined();
  });

  it('still detects an app that starts after standing down', async () => {
    await loadPrehook();
    loadAndWait();
    startApp();
    expect(posted().at(-1)).toEqual({ source: 'aurelia-devtools-prehook', type: 'detected', version: 2 });
    expect(hook().apps).toHaveLength(1);
  });

  it('does nothing after an opt-out teardown', async () => {
    await loadPrehook();
    w.__AURELIA_DEVTOOLS_DISABLED__ = true;
    document.dispatchEvent(new Event('DOMContentLoaded'));
    const real = { late: true };
    w.__REDUX_DEVTOOLS_EXTENSION__ = real;
    loadAndWait();
    expect(w.__REDUX_DEVTOOLS_EXTENSION__ === real).toBe(true);
  });
});

describe('prehook build size', () => {
  const built = resolve(import.meta.dir, '../dist/build/prehook.js');
  it.skipIf(!existsSync(built))('dist/build/prehook.js is at most 3940 bytes', () => {
    expect(statSync(built).size).toBeLessThanOrEqual(3940);
  });
});
