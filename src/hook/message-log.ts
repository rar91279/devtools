import type { HookCallError, MessageLogConfig, MessageLogEntry, MessageLogSnapshot, MessagingListener, SourceSite, UpdateCause } from '../shared/types';
import { appFrame, parseStack } from '../shared/stack';
import { previewValue, toJson } from '../shared/value-preview';
import type { AppRecord } from './apps';
import { methodOwner } from './patch';
import { recordSubscriptions, type Subscriptions } from './subscribe-recorder';
import type { PublishTap } from './timeline';
import type { OriginCapture } from './origins';
import type { OwnInstance } from './services';
import type { ExcludeRules } from './exclude-rules';
import { eventAggregatorOf, handlerCallback, handlerType } from './v1';
import { errorOf } from './error-text';
import { isArray, isFunction, isObject, isString } from './natives';

export interface MessageLogDeps {
  getAppRecords: () => AppRecord[];
  getByName: (container: any, name: string) => any;
  protoOf: (obj: unknown, ctorName: string) => any;
  sanitize: (value: unknown) => unknown;
  now: () => number;
  tapPublish: (listener: PublishTap | null) => boolean;
  stack?: () => string | undefined;
  /** Subscriptions the pre-hook recorded from page start, shared so startup subscribeOnce callbacks can be opened. */
  subscriptions?: Subscriptions;
  origins?: OriginCapture;
  capacity?: number;
  weakRef?: (value: object) => { deref(): object | undefined };
  /** One notice per read: a burst of publishes costs one stream event and one panel pull. */
  emit?: (kind: 'message-logged', payload: { seq: number }) => void;
  /** The stream throws events away while off; the notice flag must stay clear then, or no later notice is sent. */
  isStreaming?: () => boolean;
  /** Event aggregators already held by component containers; read once per aggregator the log has not seen */
  childAggregators?: () => OwnInstance[];
  exclude?: Pick<ExcludeRules, 'message'>;
  cause?: () => UpdateCause | undefined;
  /** The element whose lifecycle runs at subscribe time */
  owner?: () => { componentId?: string; componentName?: string };
}

interface Place { appIndex: number; containerId?: string; owner?: string }

export type MessageLog = ReturnType<typeof createMessageLog>;

export const PRE_ATTACH_ONCE = 'subscribeOnce (made before recording started)';
export const PRE_ATTACH_REASON = 'Source unknown: this subscribeOnce was made before AureliaDevTools could record it. Reload the page to record it from the start.';
export const BOUND_REASON = 'Source unknown: bound function';

export const isFramework = (name: string) => name.startsWith('au:') || name.startsWith('i18n:') || name.startsWith('router:navigation:');
const GONE = 'The payload is no longer in memory';

/** Where the first frame in app code is */
export function siteFromStack(stack: string | undefined, ownUrl?: string): SourceSite | undefined {
  return appFrame(stack, ownUrl)?.site ?? undefined;
}

const siteLabel = (site: SourceSite) => `${site.url.split(/[?#]/)[0].split('/').pop()}:${site.line}`;

// The kernel's subscribeOnce wrapper `(message, event) => { sub.dispose(); callback(message, event); }`; `dispose` survives minification
function isOnceWrapper(fn: Function): boolean {
  if (fn.name) return false;
  try {
    const source = Function.prototype.toString.call(fn);
    return source.length < 200 && /\.dispose\(\)/.test(source);
  } catch {
    return false;
  }
}

const STATS_CAP = 1000;

export function createMessageLog(deps: MessageLogDeps) {
  const capacity = deps.capacity ?? 500;
  const stack = deps.stack ?? (() => new Error().stack);
  // When the hook itself was loaded from a URL (a script tag), its own frames must not count as the subscribe site
  const ownUrl = parseStack(new Error().stack)[0]?.site?.url;
  const subscriptions: Subscriptions = deps.subscriptions ?? new WeakMap();
  // The pre-hook's subscribe patch comes first and is never replaced, so the owner joins at the map both recorders write
  const owner = deps.owner;
  if (owner) {
    // The native set, so a hook installed again replaces the wrapper instead of stacking on it
    subscriptions.set = (fn, info) => WeakMap.prototype.set.call(subscriptions, fn, Object.assign(info, owner()));
  }
  const places = new WeakMap<object, Place>();
  // Aggregators outside every app and container, looked up again at most once per log read or app start: a router publishes before its app has a record
  let misses = new WeakSet<object>();
  const stats = new Map<string, { published: number; lastT: number }>();
  let entries: MessageLogEntry[] = [];
  // How many entries the user's log and an agent's recording have
  let counts = [0, 0];
  // Objects are held weakly: router payloads carry the navigation instruction, which holds every page component it created
  const payloads = new Map<number, { ref?: { deref(): object | undefined }; value?: unknown }>();
  const weakRef = deps.weakRef ?? ((value: object) => new WeakRef(value));
  const hold = (value: unknown) => (isObject(value) ? { ref: weakRef(value) } : { value });
  const live = (seq: number): { root: unknown } | null => {
    const held = payloads.get(seq);
    if (!held) return null;
    if (!held.ref) return { root: held.value };
    const root = held.ref.deref();
    return root === undefined ? null : { root };
  };
  // the user's log and an agent's recording each want the messages; what only the agent wanted stays out of the panel, whose Pause then stays true
  let recording = false;
  let agent = false;
  let tapped = false;
  let seq = 0;
  let dropped = 0;
  let noticePending = false;

  const describe = (fn: unknown): MessagingListener => {
    const info = isFunction(fn) ? subscriptions.get(fn) : undefined;
    const callback = info ? info.callback : fn;
    const raw = isFunction(callback) ? callback.name : '';
    const bound = raw.startsWith('bound ');
    const name = bound ? raw.slice(6) : raw;
    const at = info && siteFromStack(info.stack, ownUrl);
    const site = at ? siteLabel(at) : undefined;
    const early = !info && isFunction(fn) && isOnceWrapper(fn);
    const row: MessagingListener = { label: name || site || (early ? PRE_ATTACH_ONCE : 'anonymous function') };
    if (bound) row.bound = true;
    if (site) row.site = site, row.src = at;
    if (info?.componentId) row.ownerId = info.componentId, row.ownerName = info.componentName;
    if (info?.once) row.once = true;
    if (early) row.sourceless = PRE_ATTACH_REASON;
    else if (bound && !site) row.sourceless = BOUND_REASON;
    return row;
  };

  // A subscription's row never changes, so its stack is parsed once, not on every publish
  const deliveredRows = new WeakMap<object, MessagingListener>();
  const delivered = (fn: unknown): MessagingListener => {
    let row = isFunction(fn) ? deliveredRows.get(fn) : undefined;
    if (!row) {
      const { sourceless: _, ...described } = describe(fn);
      row = described;
      if (isFunction(fn)) deliveredRows.set(fn, row);
    }
    return { ...row };
  };

  /** What Open in Sources should reveal: the real callback, the subscribe site of a bound one, or why neither works. */
  const source = (fn: unknown): Function | SourceSite | HookCallError => {
    const info = isFunction(fn) ? subscriptions.get(fn) : undefined;
    const row = describe(fn);
    if (row.sourceless) return { error: row.sourceless };
    const at = info && siteFromStack(info.stack, ownUrl);
    if (row.bound && at) return at;
    const callback = info ? info.callback : fn;
    return isFunction(callback) ? callback : { error: 'gone' };
  };

  const callbackOf = (fn: unknown): unknown => (isFunction(fn) ? subscriptions.get(fn)?.callback ?? fn : fn);

  let own: OwnInstance[] | null = null;
  const childAggregators = (): OwnInstance[] => (own ??= deps.childAggregators?.() ?? []);

  const placeOf = (ea: object): Place | null => {
    const known = places.get(ea);
    if (known || misses.has(ea)) return known ?? null;
    ensurePatched();
    const fill = () => {
      for (const { appIndex, containerId, owner, instance } of childAggregators()) if (!places.has(instance)) places.set(instance, { appIndex, containerId, owner });
      return places.get(ea);
    };
    // A cached list may predate the aggregator's container, so a miss on it drops it and the next fill reads it fresh
    const place = (own && fill()) || ((own = null), fill());
    if (place) return place;
    misses.add(ea);
    return null;
  };

  const record: PublishTap = (ea, channel, message) => {
    const byName = isString(channel);
    const name = byName ? channel : String((channel as any)?.constructor?.name || 'anonymous class');
    if (deps.exclude?.message(name)) return;
    const handlers: unknown[] = byName
      ? (ea.eventLookup?.[channel] ?? []).slice()
      : (isArray(ea.messageHandlers) ? ea.messageHandlers : []).filter((h: any) => isFunction(handlerType(h)) && channel instanceof (handlerType(h) as Function)).map(handlerCallback);
    const payload = byName ? message : channel;
    const place = placeOf(ea);
    const appIndex = place?.appIndex ?? 0;
    const t = deps.now();
    const group = byName ? 'channel' : 'type';
    const key = `${appIndex}:${place ? place.containerId ?? '' : '?'}:${group}:${name}`;
    const stat = stats.get(key) ?? { published: 0, lastT: 0 };
    // Re-inserted, so the map's order is publish recency and the first key is the least recent
    if (recording) {
      stats.delete(key);
      stats.set(key, { published: stat.published + 1, lastT: t });
      if (stats.size > STATS_CAP) stats.delete(stats.keys().next().value!);
    }
    const cause = deps.cause?.();
    const entry: MessageLogEntry = {
      seq: ++seq,
      t,
      appIndex,
      name,
      group,
      framework: byName && isFramework(name),
      preview: previewValue(payload),
      payload: deps.sanitize(payload),
      delivered: handlers.map(delivered),
      ...(place?.containerId && { containerId: place.containerId, owner: place.owner }),
      ...(!place && { unregistered: true as const }),
      ...deps.origins?.take(),
      ...(cause && { cause }),
      ...(!recording && { agent: true as const }),
    };
    entries.push(entry);
    payloads.set(entry.seq, hold(payload));
    // each kind has its own room, so an agent's recording never pushes out what the user paused to look at
    if (++counts[+recording] > capacity) {
      counts[+recording]--;
      const [oldest] = entries.splice(entries.findIndex((other) => other.agent === entry.agent), 1);
      payloads.delete(oldest.seq);
      if (recording) dropped++;
    }
    if (recording && !noticePending && deps.emit && deps.isStreaming?.() !== false) {
      noticePending = true;
      deps.emit('message-logged', { seq: entry.seq });
    }
  };

  function ensurePatched(): void {
    misses = new WeakSet();
    deps.getAppRecords().forEach((app, index) => {
      let ea: any;
      try {
        ea = eventAggregatorOf(app, deps.getByName);
      } catch {
        return;
      }
      if (!ea || typeof ea !== 'object') return;
      places.set(ea, { appIndex: index });
      const proto = deps.protoOf(ea, 'EventAggregator') ?? methodOwner(ea, 'subscribe');
      if (proto) recordSubscriptions(proto, subscriptions, stack);
    });
    if (tapped) deps.tapPublish(record);
  }

  function syncTap(): void {
    if (tapped === (recording || agent)) return;
    tapped = !tapped;
    deps.tapPublish(tapped ? record : null);
    if (tapped) ensurePatched();
  }

  return {
    ensurePatched,
    childAggregators,
    treeChanged(): void {
      own = null;
      misses = new WeakSet();
    },
    describe,
    source,
    callbackOf,
    configure(config?: Partial<MessageLogConfig>): MessageLogConfig | HookCallError {
      try {
        if (typeof config?.recording === 'boolean') recording = config.recording;
        syncTap();
        return { recording };
      } catch (error) {
        return errorOf(error);
      }
    },
    /** Records for an agent beside the user's own log; answers whether it did before */
    follow(on: boolean): boolean {
      const was = agent;
      agent = on;
      syncTap();
      return was;
    },
    /** all: also what only an agent recorded */
    get(sinceSeq?: number, all?: boolean): MessageLogSnapshot | HookCallError {
      const since = Number(sinceSeq) || 0;
      if (!all) noticePending = false;
      return { entries: entries.filter((entry) => entry.seq > since && (all || !entry.agent)), recording: all ? tapped : recording, dropped };
    },
    clear(): true {
      entries = [];
      counts = [0, 0];
      payloads.clear();
      stats.clear();
      dropped = 0;
      return true;
    },
    payload(seq: number): { root: unknown } | HookCallError {
      return live(seq) ?? { error: 'not-found' };
    },
    json(seq: number): string | HookCallError {
      try {
        if (!payloads.has(seq)) return { error: 'not-found' };
        const held = live(seq);
        return held ? toJson(held.root) : { error: GONE };
      } catch (error) {
        return errorOf(error);
      }
    },
    /** Publish counts per `group:name` for one app's root aggregator, or the one containerId holds, since recording started. */
    statsFor(appIndex: number, containerId = ''): Map<string, { published: number; lastT: number }> {
      const prefix = `${appIndex}:${containerId}:`;
      return new Map([...stats].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => [key.slice(prefix.length), value]));
    },
  };
}
