import type { HookCallError, MessageLogConfig, MessageLogEntry, MessageLogSnapshot, MessagingListener, SourceSite } from '../shared/types';
import { previewValue, toJson } from '../shared/value-preview';
import type { AppRecord } from './apps';
import { methodOwner, wrapOnce } from './patch';
import type { PublishTap } from './timeline';
import { eventAggregatorOf, handlerCallback, handlerType } from './v1';

export interface MessageLogDeps {
  getAppRecords: () => AppRecord[];
  getByName: (container: any, name: string) => any;
  protoOf: (obj: unknown, ctorName: string) => any;
  sanitize: (value: unknown) => unknown;
  now: () => number;
  tapPublish: (listener: PublishTap | null) => boolean;
  stack?: () => string | undefined;
  capacity?: number;
}

interface Subscription {
  callback: unknown;
  site?: SourceSite;
  once?: true;
}

export type MessageLog = ReturnType<typeof createMessageLog>;

export const PRE_ATTACH_ONCE = 'subscribeOnce (registered before DevTools attached)';
export const PRE_ATTACH_REASON = 'Source unknown: subscribed before DevTools attached, so the callback inside subscribeOnce cannot be reached.';
export const BOUND_REASON = 'Source unknown: bound function';

const FRAME = /((?:https?|file):\/\/[^\s()]+):(\d+):(\d+)\)?\s*$/;
const FRAMEWORK_URL = /\/(?:@aurelia|aurelia-[\w-]+|node_modules)\/|^chrome-extension:/;
const isFramework = (name: string) => name.startsWith('au:') || name.startsWith('i18n:') || name.startsWith('router:navigation:');
const errorOf = (error: unknown): HookCallError => ({ error: error instanceof Error ? error.message : String(error) });

/** The first stack frame in app code: frames of the hook (eval, no URL), Aurelia packages and node_modules are skipped. */
export function siteFromStack(stack: string | undefined, ownUrl?: string): SourceSite | undefined {
  for (const line of String(stack ?? '').split('\n')) {
    const match = FRAME.exec(line);
    if (match && match[1] !== ownUrl && !FRAMEWORK_URL.test(match[1])) return { url: match[1], line: Number(match[2]), column: Number(match[3]) };
  }
  return undefined;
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

export function createMessageLog(deps: MessageLogDeps) {
  const capacity = deps.capacity ?? 500;
  const stack = deps.stack ?? (() => new Error().stack);
  // When the hook itself was loaded from a URL (a script tag), its own frames must not count as the subscribe site
  const ownUrl = FRAME.exec(String(new Error().stack).split('\n')[1] ?? '')?.[1];
  const subscriptions = new WeakMap<Function, Subscription>();
  const eaIndex = new WeakMap<object, number>();
  const stats = new Map<string, { published: number; lastT: number }>();
  let entries: MessageLogEntry[] = [];
  const payloads = new Map<number, unknown>();
  let recording = false;
  let seq = 0;
  let dropped = 0;
  let pendingOnce: Subscription | null = null;

  const patch = (proto: any) => {
    wrapOnce(proto, 'subscribe', (orig) => function (this: any, _channel: unknown, callback: unknown) {
      const info = pendingOnce ?? { callback, site: siteFromStack(stack(), ownUrl) };
      pendingOnce = null;
      if (typeof callback === 'function') subscriptions.set(callback, info);
      return orig.apply(this, arguments as any);
    });
    wrapOnce(proto, 'subscribeOnce', (orig) => function (this: any, _channel: unknown, callback: unknown) {
      pendingOnce = { callback, site: siteFromStack(stack(), ownUrl), once: true };
      try {
        return orig.apply(this, arguments as any);
      } finally {
        pendingOnce = null;
      }
    });
  };

  const describe = (fn: unknown): MessagingListener => {
    const info = typeof fn === 'function' ? subscriptions.get(fn) : undefined;
    const callback = info ? info.callback : fn;
    const raw = typeof callback === 'function' ? callback.name : '';
    const bound = raw.startsWith('bound ');
    const name = bound ? raw.slice(6) : raw;
    const site = info?.site ? siteLabel(info.site) : undefined;
    const early = !info && typeof fn === 'function' && isOnceWrapper(fn);
    const row: MessagingListener = { label: name || site || (early ? PRE_ATTACH_ONCE : 'anonymous function') };
    if (bound) row.bound = true;
    if (site) row.site = site;
    if (info?.once) row.once = true;
    if (early) row.sourceless = PRE_ATTACH_REASON;
    else if (bound && !site) row.sourceless = BOUND_REASON;
    return row;
  };

  /** What Open in Sources should reveal: the real callback, the subscribe site of a bound one, or why neither works. */
  const source = (fn: unknown): Function | SourceSite | HookCallError => {
    const info = typeof fn === 'function' ? subscriptions.get(fn) : undefined;
    const row = describe(fn);
    if (row.sourceless) return { error: row.sourceless };
    if (row.bound && info?.site) return info.site;
    const callback = info ? info.callback : fn;
    return typeof callback === 'function' ? callback : { error: 'gone' };
  };

  const callbackOf = (fn: unknown): unknown => (typeof fn === 'function' ? subscriptions.get(fn)?.callback ?? fn : fn);

  const appIndexOf = (ea: object): number => {
    if (!eaIndex.has(ea)) ensurePatched();
    return eaIndex.get(ea) ?? 0;
  };

  const record: PublishTap = (ea, channel, message) => {
    const isString = typeof channel === 'string';
    const handlers: unknown[] = isString
      ? (ea.eventLookup?.[channel] ?? []).slice()
      : (Array.isArray(ea.messageHandlers) ? ea.messageHandlers : []).filter((h: any) => typeof handlerType(h) === 'function' && channel instanceof (handlerType(h) as Function)).map(handlerCallback);
    const name = isString ? channel : String((channel as any)?.constructor?.name || 'anonymous class');
    const payload = isString ? message : channel;
    const appIndex = appIndexOf(ea);
    const t = deps.now();
    const group = isString ? 'channel' : 'type';
    const key = `${appIndex}:${group}:${name}`;
    const stat = stats.get(key) ?? { published: 0, lastT: 0 };
    stats.set(key, { published: stat.published + 1, lastT: t });
    const entry: MessageLogEntry = {
      seq: ++seq,
      t,
      appIndex,
      name,
      group,
      framework: isString && isFramework(name),
      preview: previewValue(payload),
      payload: deps.sanitize(payload),
      delivered: handlers.map((fn) => {
        const { sourceless: _, ...row } = describe(fn);
        return row;
      }),
    };
    entries.push(entry);
    payloads.set(entry.seq, payload);
    while (entries.length > capacity) {
      payloads.delete(entries.shift()!.seq);
      dropped++;
    }
  };

  function ensurePatched(): void {
    deps.getAppRecords().forEach((app, index) => {
      let ea: any;
      try {
        ea = eventAggregatorOf(app, deps.getByName);
      } catch {
        return;
      }
      if (!ea || typeof ea !== 'object') return;
      eaIndex.set(ea, index);
      const proto = deps.protoOf(ea, 'EventAggregator') ?? methodOwner(ea, 'subscribe');
      if (proto) patch(proto);
    });
    if (recording) deps.tapPublish(record);
  }

  return {
    ensurePatched,
    describe,
    source,
    callbackOf,
    configure(config?: Partial<MessageLogConfig>): MessageLogConfig | HookCallError {
      try {
        if (typeof config?.recording === 'boolean' && config.recording !== recording) {
          recording = config.recording;
          deps.tapPublish(recording ? record : null);
          if (recording) ensurePatched();
        }
        return { recording };
      } catch (error) {
        return errorOf(error);
      }
    },
    get(sinceSeq?: number): MessageLogSnapshot | HookCallError {
      const since = Number(sinceSeq) || 0;
      return { entries: entries.filter((entry) => entry.seq > since), recording, dropped };
    },
    clear(): true {
      entries = [];
      payloads.clear();
      dropped = 0;
      return true;
    },
    payload(seq: number): { root: unknown } | HookCallError {
      return payloads.has(seq) ? { root: payloads.get(seq) } : { error: 'not-found' };
    },
    json(seq: number): string | HookCallError {
      try {
        return payloads.has(seq) ? toJson(payloads.get(seq)) : { error: 'not-found' };
      } catch (error) {
        return errorOf(error);
      }
    },
    /** Publish counts per `group:name` for one app, since recording started. */
    statsFor(appIndex: number): Map<string, { published: number; lastT: number }> {
      const prefix = `${appIndex}:`;
      return new Map([...stats].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => [key.slice(prefix.length), value]));
    },
  };
}
