import type { HookCallError, RecordOrigin, ReduxConnectionRecord, StoreActionRecord, StoreCommandResult, StoreSnapshot, UpdateCause } from '../shared/types';
import type { AppRecord } from './apps';
import { storeLabel, type PerformanceTrack } from './performance-track';
import { timelineClock, type Timeline } from './timeline';
import { v1Instance } from './v1';
import { diffStates, statePath } from '../shared/state-diff';
import { previewValue } from '../shared/value-preview';
import type { OriginCapture, OriginFields } from './origins';
import { errorOf, errorText } from './error-text';
import { isArray, isFunction, isString, ownDesc } from './natives';

// Public members only: @aurelia/state registerMiddleware, connectDevTools, getState, IStoreRegistry.getStore; aurelia-store registerMiddleware, state, initialState
type Store = any;

export interface StoreDeps {
  getAppRecords: () => AppRecord[];
  getByName: (container: unknown, name: string) => any;
  emit: (kind: 'store-action', record: StoreActionRecord) => void;
  bufferSize: () => number;
  sanitize: (value: unknown) => unknown;
  pre?: any;
  win?: any;
  now?: () => number;
  track?: PerformanceTrack;
  origins?: OriginCapture;
  cause?: () => UpdateCause | undefined;
}

export interface StoreInspector {
  getStoreSnapshot(name?: string): StoreSnapshot | HookCallError;
  getStoreState(name: string, index: number): unknown;
  storeRoot(name: string, index?: number): { root: unknown } | HookCallError;
  storeJumpTo(name: string, index: number): StoreCommandResult;
  storeReset(name: string): StoreCommandResult;
  storeDispatch(name: string, json: string, action?: string, origin?: RecordOrigin): StoreCommandResult;
  storeImport(name: string, json: string): StoreCommandResult;
  storeEditState(name: string, path: Array<string | number>, value: unknown): StoreCommandResult;
  storePin(name: string, path: Array<string | number> | null): StoreCommandResult;
  configureStoreLog(config: { recording?: boolean }): StoreCommandResult;
  /** Off until the user or an agent records again; unlike Pause this is no choice of the user */
  devtoolsClosed(): void;
  /** agent: also records again after DevTools closed */
  attachAll(agent?: boolean): void;
}

// The JSON text is the only copy of a past state; `parsed` caches the one state read or pushed last
interface Kept extends Omit<StoreActionRecord, 'state'> {
  json: string;
}

interface Entry {
  name: string;
  store: Store;
  records: Kept[];
  next: number;
  current: number;
  connection: ReduxConnectionRecord | null;
  pin: Array<string | number> | null;
  parsed?: { index: number; value: unknown };
}

const OWN_PREFIX = 'au-devtools:';
const PUSH_LIMIT = 65536;
const SNAPSHOT_TAIL = 50;
const DEFAULT_BUFFER = 500;
// String lengths, not encoded bytes: a guard against freezing the page, not an exact memory limit
const STATE_BUDGET = 8 * 1024 * 1024;
const DIFF_LIMIT = 1024 * 1024;
const PIN_PREVIEW_MAX = 80;
const MISSING = '–';

const unknownStore = (name: string): HookCallError => ({ error: `No store named "${name}"` });
const isStore = (value: any): boolean =>
  isFunction(value?.registerMiddleware) && isFunction(value.getState) && isFunction(value.dispatch);

// aurelia-store has no getState: its state is an rxjs BehaviorSubject, which replays the current value on subscribe
const isV1Store = (value: any): boolean =>
  isFunction(value.registerMiddleware) && isFunction(value.resetToState) && isFunction(value.state?.subscribe);
const isV1 = (store: Store): boolean => !isFunction(store.getState);

// aurelia-store keeps registered actions in a TypeScript-private Map<reducer, { type }>; there is no public list
function actionNamesOf(store: Store): string[] {
  return store.actions instanceof Map ? [...store.actions.values()].map((a: { type: string }) => a.type) : [];
}

// Own data properties only: a getter on the path gives MISSING instead of running
function pinnedPreview(state: unknown, path: ReadonlyArray<string | number>): string {
  try {
    let value = state;
    for (const key of path) {
      const own = typeof value === 'object' && value !== null ? ownDesc(value, key) : undefined;
      if (!own || !('value' in own)) return MISSING;
      value = own.value;
    }
    return previewValue(value).slice(0, PIN_PREVIEW_MAX);
  } catch {
    return MISSING;
  }
}

function stateOf(store: Store): unknown {
  if (!isV1(store)) return store.getState();
  let state: unknown;
  store.state.subscribe((value: unknown) => (state = value)).unsubscribe();
  return state;
}

/** The Timeline buffer size, read without touching the page (no argument to configure would scan the DOM). */
export const timelineBufferSize = (timeline: Pick<Timeline, 'get'>) => (): number => {
  const snapshot = timeline.get(Number.POSITIVE_INFINITY);
  return 'config' in snapshot ? snapshot.config.bufferSize : DEFAULT_BUFFER;
};

function storesOf(registry: any): Array<[string, Store]> {
  for (const value of Object.values(registry)) {
    if (value instanceof Map && value.size && [...value.values()].every(isStore)) return [...value] as Array<[string, Store]>;
  }
  try {
    const store = registry.getStore('default');
    return isStore(store) ? [['default', store]] : [];
  } catch {
    return [];
  }
}

export function appStores(record: AppRecord, getByName: StoreDeps['getByName']): Array<[string, Store]> {
  if (record.version === 1) {
    const store = v1Instance(record.container, isV1Store);
    return store ? [['default', store]] : [];
  }
  const registry = getByName(record.container, 'IStoreRegistry');
  return registry ? storesOf(registry) : [];
}

export function createStoreInspector(deps: StoreDeps): StoreInspector {
  const entries = new Map<string, Entry>();
  const attached = new WeakSet<object>();
  const now = deps.now ?? timelineClock;
  // Keyed by the action object (@aurelia/state) or the params array aurelia-store hands its middlewares as pipedActions[0].params
  const originOf = new WeakMap<object, OriginFields>();
  let recording = true;
  let closed = false;

  const copy = (value: unknown): { json: string; value: unknown } => {
    try {
      const json = JSON.stringify(value) ?? 'null';
      return { json, value: JSON.parse(json) };
    } catch {
      const value2 = deps.sanitize(value);
      return { json: JSON.stringify(value2) ?? 'null', value: value2 };
    }
  };

  function discover(): Array<[string, Store]> {
    const found: Array<[string, Store]> = [];
    for (const record of deps.getAppRecords()) {
      for (const [name, store] of appStores(record, deps.getByName)) if (!found.some(([n]) => n === name)) found.push([name, store]);
    }
    return found;
  }

  // Only behind the pre-hook shim: a real extension must never see a connection made by this hook
  function connect(name: string, store: Store): ReduxConnectionRecord | null {
    const redux = deps.pre?.redux;
    const win = deps.win ?? globalThis.window;
    if (!redux || win?.__REDUX_DEVTOOLS_EXTENSION__ !== redux.shim) return null;
    // aurelia-store connected itself in its constructor and kept no public handle to the connection
    if (isV1(store)) return [...redux.connections].reverse().find((c: ReduxConnectionRecord) => c.initialState === store.initialState && c.listeners.length) ?? null;
    try {
      store.connectDevTools({ name: OWN_PREFIX + name, __auDevtoolsOwn: true });
    } catch {
      return null;
    }
    // Kept by reference, so the shim's 200-record cap cannot drop it
    const record = [...redux.connections].reverse().find((c: ReduxConnectionRecord) => c.name === OWN_PREFIX + name);
    return record?.listeners.length ? record : null;
  }

  function keptState(entry: Entry, record: Kept): unknown {
    if (entry.parsed?.index !== record.index) entry.parsed = { index: record.index, value: JSON.parse(record.json) };
    return entry.parsed.value;
  }

  function push(entry: Entry, action: unknown, state: unknown, origin?: OriginFields, cause?: UpdateCause): StoreActionRecord & Kept {
    const { json, value } = copy(state);
    const from = entry.records.find((r) => r.index === entry.current);
    // pinned always sits in the literal, so pinning adds no record shape to the per-push scans over the buffer
    const pinned = entry.pin ? pinnedPreview(value, entry.pin) : undefined;
    const record: Kept = { store: entry.name, index: entry.next++, t: now(), action: copy(action).value, json, pinned, ...origin, ...(cause && { cause }) };
    if (from) {
      record.prev = from.index;
      if (from.json === json) record.changes = 0;
      else if (json.length > DIFF_LIMIT || from.json.length > DIFF_LIMIT) record.tooLarge = true;
      else record.changes = diffStates(keptState(entry, from), value).total;
    }
    entry.records.push(record);
    entry.current = record.index;
    entry.parsed = { index: record.index, value };
    const max = deps.bufferSize();
    if (entry.records.length > max) entry.records.splice(1, entry.records.length - max);
    keepWithinBudget(entry);
    return { ...record, state: value };
  }

  // Row 0 and the current record (the newest one, or the one jumped to) always keep their state
  function keepWithinBudget(entry: Entry): void {
    let kept = entry.records.reduce((sum, r) => sum + r.json.length, 0);
    for (const r of entry.records.slice(1)) {
      if (kept <= STATE_BUDGET) return;
      if (r.stateDropped || r.index === entry.current) continue;
      kept -= r.json.length;
      r.json = '';
      r.stateDropped = true;
    }
  }

  function attach(name: string, store: Store): void {
    if (attached.has(store)) return;
    const entry: Entry = { name, store, records: [], next: 0, current: 0, connection: connect(name, store), pin: null };
    if (entry.connection) {
      const first = push(entry, { type: '@init' }, entry.connection.initialState);
      if (copy(stateOf(store)).json !== first.json) push(entry, { type: '@attached' }, stateOf(store));
    } else {
      push(entry, { type: '@attached' }, stateOf(store));
    }
    attached.add(store);
    entries.set(name, entry);
    if (deps.track) trackDispatch(name, store, deps.track);
    if (deps.origins) tapOrigins(store, deps.origins);
    const record = (state: unknown, action: unknown) => {
      if (!recording) return undefined;
      try {
        const key = originKey(store, action);
        const { json, ...kept } = push(entry, action, state, key && originOf.get(key), deps.cause?.());
        deps.emit('store-action', json.length > PUSH_LIMIT ? omitState(kept) : kept);
      } catch {
        // never break the app's dispatch
      }
      return undefined;
    };
    store.registerMiddleware(isV1(store) ? (state: unknown, _original: unknown, _settings: unknown, action: unknown) => record(state, action) : record, 'after');
  }

  const isObject = (value: unknown): value is object => typeof value === 'object' && value !== null;
  const originKey = (store: Store, action: any): object | undefined => {
    const key = isV1(store) ? action?.pipedActions?.[0]?.params : action;
    return isObject(key) ? key : undefined;
  };

  // Runs inside the caller; aurelia-store queues actions, so its stack is taken in queueDispatch, which dispatch and pipe both call
  function tapOrigins(store: Store, origins: OriginCapture): void {
    const v1 = isV1(store);
    const method = v1 ? 'queueDispatch' : 'dispatch';
    const orig = store[method];
    if (!isFunction(orig)) return;
    store[method] = function (this: unknown, first: any) {
      const key = v1 ? first?.[0]?.params : first;
      if (recording && isObject(key)) {
        const origin = origins.take();
        if (origin) originOf.set(key, origin);
      }
      return orig.apply(this, arguments as any);
    };
  }

  // The instance's own dispatch: @aurelia/state stays untouched and mangled builds keep the public name
  function trackDispatch(name: string, store: Store, track: PerformanceTrack): void {
    const orig = store.dispatch;
    store.dispatch = function (this: unknown, action: unknown) {
      if (!track.on) return orig.apply(this, arguments as any);
      const label = storeLabel(action);
      const start = track.now();
      const end = () =>
        track.span('Store', label, start, track.now(), { color: 'tertiary', tooltip: `dispatch ${label}`, properties: { store: name, action: label } });
      let result: any;
      try {
        result = orig.apply(this, arguments as any);
      } catch (error) {
        end();
        throw error;
      }
      if (result && isFunction(result.then)) result.then(end, end);
      else end();
      return result;
    };
  }

  const omitState = ({ state: _state, ...rest }: StoreActionRecord): StoreActionRecord => ({ ...rest, stateOmitted: true });

  function view(entry: Entry): StoreActionRecord[] {
    const tailFrom = entry.records.length - SNAPSHOT_TAIL;
    return entry.records.map(({ json: _json, ...record }, i) => {
      if (record.stateDropped) return record;
      return i === 0 || i >= tailFrom || record.index === entry.current ? { ...record, state: keptState(entry, entry.records[i]) } : { ...record, stateOmitted: true };
    });
  }

  function command(name: string, run: (entry: Entry, listener: (message: unknown) => void) => StoreCommandResult): StoreCommandResult {
    try {
      const entry = entries.get(name);
      if (!entry) return unknownStore(name);
      if (!entry.connection) return { error: 'time-travel-unavailable' };
      return run(entry, entry.connection.listeners[0]);
    } catch (error) {
      return errorOf(error);
    }
  }

  return {
    attachAll(agent) {
      if (agent && closed) recording = !(closed = false);
      try {
        for (const [n, store] of discover()) attach(n, store);
      } catch {
        // discovery failures only mean no Store entries
      }
    },
    getStoreSnapshot(name) {
      try {
        let stores: Array<[string, Store]> = [];
        try {
          stores = discover();
        } catch {
          stores = [];
        }
        if (!stores.length) return { status: 'none', stores: [], state: null, actions: [], currentIndex: 0, timeTravel: false };
        const chosen = name ?? (stores.some(([n]) => n === 'default') ? 'default' : stores[0][0]);
        const found = stores.find(([n]) => n === chosen);
        if (!found) return unknownStore(chosen);
        for (const [n, store] of stores) attach(n, store);
        const entry = entries.get(chosen)!;
        return {
          status: 'ok',
          stores: stores.map(([n, s]) => ({ name: n, source: isV1(s) ? ('store-v1' as const) : ('state' as const) })),
          store: chosen,
          state: copy(stateOf(found[1])).value,
          actions: view(entry),
          currentIndex: entry.current,
          timeTravel: !!entry.connection,
          ...(!recording && { paused: true as const }),
          ...(entry.pin ? { pin: entry.pin } : {}),
          ...(isV1(found[1]) ? { actionNames: actionNamesOf(found[1]) } : {}),
        };
      } catch (error) {
        return errorOf(error);
      }
    },
    getStoreState(name, index) {
      const entry = entries.get(name);
      if (!entry) return unknownStore(name);
      const record = entry.records.find((r) => r.index === Number(index));
      return record && !record.stateDropped ? keptState(entry, record) : { error: 'not-kept' };
    },
    storeRoot(name, index) {
      if (index !== undefined) {
        const entry = entries.get(name);
        const record = entry?.records.find((r) => r.index === Number(index));
        return entry && record && !record.stateDropped ? { root: keptState(entry, record) } : { error: 'not-found' };
      }
      const found = discover().find(([n]) => n === name);
      return found ? { root: stateOf(found[1]) } : { error: 'not-found' };
    },
    storeJumpTo(name, index) {
      return command(name, (entry, listener) => {
        const record = entry.records.find((r) => r.index === Number(index));
        if (!record || record.stateDropped) return { error: 'not-kept' };
        listener({ type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: record.json });
        entry.current = record.index;
        return { ok: true };
      });
    },
    storeDispatch(name, json, action, origin = 'store-tab') {
      let parsed: unknown;
      try {
        parsed = JSON.parse(json);
      } catch (error) {
        return { error: `Invalid JSON: ${errorText(error)}` };
      }
      try {
        const store = discover().find(([n]) => n === name)?.[1];
        if (!store) return unknownStore(name);
        const own = <T>(call: () => T): T => (deps.origins ? deps.origins.runAs(origin, call) : call());
        let result: any;
        if (isV1(store)) {
          if (!isArray(parsed)) return { error: 'Arguments must be a JSON array' };
          if (!actionNamesOf(store).includes(String(action))) return { error: `Unknown action "${action}"` };
          const args = parsed;
          result = own(() => store.dispatch(action, ...args));
        } else {
          result = own(() => store.dispatch(parsed));
        }
        // the store already logs a failed async action; the panel call must not add an unhandled rejection
        if (isFunction(result?.catch)) result.catch(() => undefined);
        return { ok: true };
      } catch (error) {
        return errorOf(error);
      }
    },
    storeImport(name, json) {
      let state: unknown;
      try {
        state = JSON.parse(json);
      } catch (error) {
        return { error: `Invalid JSON: ${errorText(error)}` };
      }
      return command(name, (entry, listener) => {
        listener({ type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: JSON.stringify(state) });
        push(entry, { type: '@import' }, state);
        return { ok: true };
      });
    },
    storeEditState(name, path, value) {
      return command(name, (entry, listener) => {
        const text = statePath(path);
        const state = copy(stateOf(entry.store)).value;
        let target: any = state;
        for (const key of path.slice(0, -1)) target = isObject(target) && Object.hasOwn(target, key) ? (target as any)[key] : undefined;
        const leaf = path.at(-1)!;
        if (!path.length || !isObject(target) || !Object.hasOwn(target, leaf)) return { error: `The value at ${text} is no longer there` };
        if (isObject(target[leaf])) return { error: 'This value cannot be changed here' };
        target[leaf] = value;
        listener({ type: 'DISPATCH', payload: { type: 'JUMP_TO_STATE' }, state: JSON.stringify(state) });
        push(entry, { type: '@edit', path: text, value }, state);
        return { ok: true };
      });
    },
    storePin(name, path) {
      const entry = entries.get(name);
      if (!entry) return unknownStore(name);
      if (path !== null && !(isArray(path) && path.every((key) => isString(key) || typeof key === 'number'))) return { error: 'The path must be a list of keys' };
      entry.pin = path && [...path];
      for (const record of entry.records) {
        if (!path) record.pinned = undefined;
        else record.pinned = record.stateDropped ? null : pinnedPreview(keptState(entry, record), path);
      }
      return { ok: true };
    },
    configureStoreLog(config) {
      if (typeof config?.recording === 'boolean') {
        recording = config.recording;
        closed = false;
      }
      return { ok: true };
    },
    devtoolsClosed() {
      if (recording) closed = !(recording = false);
    },
    storeReset(name) {
      return command(name, (entry, listener) => {
        listener({ type: 'DISPATCH', payload: { type: 'RESET' }, state: '' });
        entry.current = 0;
        return { ok: true };
      });
    },
  };
}
