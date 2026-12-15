// MAIN-world document_start pre-hook. It runs on every page and frame, so it
// stays tiny, never throws and never logs. Its only patch is EventAggregator's
// subscribe pair, so startup subscribeOnce callbacks can be opened later; it
// stands down 3 s after load when the page shows no Aurelia.
import { recordSubscriptions, trapEventAggregators } from '../hook/subscribe-recorder';
import { applyDevtoolsOptOutState } from '../shared/devtools-optout';
import type { PreHook, PreHookApp, ReduxConnectionRecord } from '../shared/types';

const MAX = 200;
const REDUX_KEY = '__REDUX_DEVTOOLS_EXTENSION__';
const HOOK_KEY = '__AURELIA_DEVTOOLS_GLOBAL_HOOK__';

(() => {
  try {
    const w = window as any;
    const post = (type: string, extra?: object) => w.postMessage({ source: 'aurelia-devtools-prehook', type, ...extra }, '*');

    if (applyDevtoolsOptOutState(w)) return post('disabled');
    if (w[HOOK_KEY]) return;

    let seq = 0;
    const requestedUrl = location.href;
    const connections: ReduxConnectionRecord[] = [];
    const hook: PreHook = {
      __au_devtools_prehook__: 1,
      apps: [],
      buffer: [],
      dropped: 0,
      version: null,
      emit(kind, payload) {
        hook.buffer.push({ kind, seq: ++seq, t: Date.now(), payload });
        if (hook.buffer.length > MAX) {
          hook.buffer.shift();
          hook.dropped++;
        }
      },
      redux: { connections, shim: null },
      subscriptions: new WeakMap(),
    };
    w[HOOK_KEY] = hook;
    let keep = 0;
    const untrap = trapEventAggregators((proto) => (keep = 1, recordSubscriptions(proto, hook.subscriptions, () => new Error().stack)));

    const originalRedux = Object.getOwnPropertyDescriptor(w, REDUX_KEY);
    let real: any = w[REDUX_KEY];
    const initialReal = real;

    const connect = (options?: any) => {
      const realConnection = options?.__auDevtoolsOwn === true ? undefined : real?.connect?.(options);
      const record: ReduxConnectionRecord = { name: options?.name, listeners: [] };
      if (realConnection) record.real = realConnection;
      connections.push(record);
      if (connections.length > MAX) connections.shift();
      return {
        init(state: unknown, ...rest: unknown[]) {
          record.initialState = state;
          return realConnection?.init?.(state, ...rest);
        },
        subscribe(listener: (message: unknown) => void) {
          record.listeners.push(listener);
          const realUnsubscribe = realConnection?.subscribe?.(listener);
          return () => {
            const index = record.listeners.indexOf(listener);
            if (index > -1) record.listeners.splice(index, 1);
            if (typeof realUnsubscribe === 'function') realUnsubscribe();
          };
        },
        send: (...args: unknown[]) => realConnection?.send?.(...args),
        unsubscribe: (...args: unknown[]) => realConnection?.unsubscribe?.(...args),
        error: (...args: unknown[]) => realConnection?.error?.(...args),
      };
    };

    const shim = new Proxy((...args: unknown[]) => (real ? real(...args) : (next: unknown) => next), {
      get(_target, key) {
        if (key === 'connect') return connect;
        const value = real?.[key];
        return typeof value === 'function' ? value.bind(real) : value;
      },
    });
    hook.redux.shim = shim;
    Object.defineProperty(w, REDUX_KEY, {
      configurable: true,
      enumerable: !!originalRedux?.enumerable,
      get: () => shim,
      set: (value) => { real = value; },
    });

    const detected = (version: 1 | 2) => {
      w.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = version;
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      // Routers finish the first navigation, redirects included, before the app reports it started
      hook.pageLoad ??= { requestedUrl, finalUrl: location.href, t: Date.now() };
      if (hook.version === version) return;
      hook.version = version;
      post('detected', { version });
    };

    const handlers: Record<string, (event: any) => void> = {
      'au-started'(event) {
        const app: PreHookApp = { aurelia: event.detail, host: event.target, startedAt: Date.now() };
        hook.emit('app-started', { appIndex: hook.apps.push(app) - 1 });
        detected(2);
      },
      'au-stopped'(event) {
        // Dropped, not marked: a page that starts and stops widgets would otherwise keep every app alive
        const appIndex = hook.apps.findIndex((app) => app.aurelia === event.detail);
        if (appIndex > -1) hook.apps.splice(appIndex, 1);
        hook.emit('app-stopped', { appIndex });
      },
      'aurelia-composed'() {
        detected(1);
      },
      DOMContentLoaded() {},
    };

    // keep: 1 once an event aggregator exists, 2 once quiet ran; a second run would put back a stale Redux global
    const quiet = () => {
      if (keep > 1) return;
      keep = 2;
      untrap();
      if (originalRedux) Object.defineProperty(w, REDUX_KEY, originalRedux);
      else delete w[REDUX_KEY];
      // Keep a real extension assigned through the shim's setter after install
      if (real !== initialReal) try { w[REDUX_KEY] = real; } catch {}
    };

    const teardown = () => {
      quiet();
      for (const type in handlers) document.removeEventListener(type, listener, true);
      delete w[HOOK_KEY];
      post('disabled');
    };

    const listener = (event: Event) => {
      try {
        if (applyDevtoolsOptOutState(w)) return teardown();
        handlers[event.type](event);
      } catch {}
    };

    for (const type in handlers) document.addEventListener(type, listener, true);
    // Pages without Aurelia get the prototype and the Redux global back; the listeners stay for late apps
    w.addEventListener('load', () => setTimeout(() => {
      if (!hook.version && !keep) quiet();
    }, 3000));
    post('ready');
  } catch {}
})();
