import { listen } from './listen';
import type { RequestInfo } from '../shared/types';
import { findResolver } from './di';
import type { createPatches } from './vm-hooks';

/** The page globals the request wrappers patch: `window` in the hook, a fake in tests. */
export interface RequestPage {
  fetch?: (...args: any[]) => any;
  XMLHttpRequest?: { prototype: any };
  Response?: { prototype: any };
  PerformanceObserver?: new (callback: (list: { getEntries(): any[] }) => void) => { observe(options: object): void; disconnect(): void; takeRecords?(): any[] };
  location: { href: string };
}

type Via = RequestInfo['via'];
interface RequestSpan {
  start: number;
  end: number;
}

export interface RequestSink<S extends RequestSpan> {
  now(): number;
  open(label: string, request: RequestInfo): S | null;
  close(span: S): void;
  /** A body read of the span's response starts; the returned callback runs when it settles. */
  read(span: S): () => void;
}

interface Pending<S> {
  span: S;
  info: RequestInfo;
  url: string;
  at: number;
  /** A fetch or XHR call, or a client call whose captured fetch has been seen: joins an entry starting within JOIN_MS. */
  exact: boolean;
  entry?: any;
  settled?: true;
  /** Set only while it waits for its entry after settling. */
  settledAt?: number;
}

export const JOIN_MS = 5;
/** How long a settled request waits for its Resource Timing entry before it leaves the join list. */
export const JOIN_WAIT_MS = 5000;
const BODY_READS = ['json', 'text', 'arrayBuffer', 'blob', 'formData'];
const MAX_PATH = 80;
const ABSOLUTE = /^([a-z][a-z0-9+\-.]*:)?\/\//i;

const absolute = (url: string, base: string): string => {
  try {
    return new URL(url, base).href;
  } catch {
    return url;
  }
};

export function requestLabel(method: string, url: string): string {
  let path = url;
  try {
    const parsed = new URL(url);
    path = parsed.pathname + parsed.search;
  } catch {
    /* not a URL: shown as given */
  }
  return `${method} ${path.length > MAX_PATH ? `${path.slice(0, MAX_PATH - 1)}…` : path}`;
}

const methodOf = (input: any, init: any): string => String(init?.method ?? input?.method ?? 'GET').toUpperCase();
const urlOf = (input: any): string => (typeof input === 'string' || input instanceof URL ? String(input) : String(input?.url ?? ''));

/** The live HttpClient class: the key the app's first resolve registered, or the class IHttpClient aliases to. Never resolves anything. */
export function httpClientClass(container: any): any {
  const own = findResolver(container, 'HttpClient');
  const key = own && [...own.map].find(([, resolver]) => resolver === own.resolver)?.[0];
  if (typeof key === 'function') return key;
  const alias = findResolver(container, 'IHttpClient')?.resolver?._state;
  return typeof alias === 'function' && typeof alias.prototype?.fetch === 'function' ? alias : undefined;
}

/** fetch, XMLHttpRequest and HttpClient.fetch wrappers plus the Resource Timing join, for one recording. */
export function createRequests<S extends RequestSpan>(patches: ReturnType<typeof createPatches>, page: RequestPage, sink: RequestSink<S>) {
  let pending: Pending<S>[] = [];
  const xhrs = new WeakMap<object, { method: string; url: string }>();
  let observer: { disconnect(): void; takeRecords?(): any[] } | null = null;
  let client: any;
  let bodies = new WeakMap<object, S>();

  const read = (orig: (...args: any[]) => any, self: any, args: any[]): any => {
    const span = bodies.get(self);
    if (!span) return orig.apply(self, args);
    bodies.delete(self);
    const done = sink.read(span);
    let result: any;
    try {
      result = orig.apply(self, args);
    } catch (error) {
      done();
      throw error;
    }
    if (typeof result?.then === 'function') result.then(done, done);
    else done();
    return result;
  };

  const applyEntry = (item: Pending<S>, entry: any): void => {
    item.entry = entry;
    item.span.end = entry.responseEnd;
    item.info.endsAt = 'response-end';
    item.info.timing =
      entry.requestStart > 0
        ? { connect: entry.connectEnd - entry.domainLookupStart, waitingForServer: entry.responseStart - entry.requestStart, download: entry.responseEnd - entry.responseStart }
        : 'hidden';
  };

  // Checked when requests happen, not on a timer, so an idle page is never woken
  const prune = (): void => {
    const cutoff = sink.now() - JOIN_WAIT_MS;
    if (pending.some((p) => p.settledAt! < cutoff)) pending = pending.filter((p) => !(p.settledAt! < cutoff));
  };

  const join = (entries: any[]): void => {
    prune();
    for (const entry of entries) {
      if (entry.initiatorType !== 'fetch' && entry.initiatorType !== 'xmlhttprequest') continue;
      const item = pending.find((p) => !p.entry && p.url === entry.name && (p.exact ? Math.abs(entry.startTime - p.at) <= JOIN_MS : entry.startTime >= p.at));
      if (!item) continue;
      applyEntry(item, entry);
      if (item.settled) pending.splice(pending.indexOf(item), 1);
    }
  };

  const begin = (method: string, url: string, via: Via, exact = true): Pending<S> | null => {
    const info: RequestInfo = { method, url, via, endsAt: 'headers' };
    const span = sink.open(requestLabel(method, url), info);
    if (!span) return null;
    const item: Pending<S> = { span, info, url, at: span.start, exact };
    pending.push(item);
    return item;
  };

  const settle = (item: Pending<S> | null, outcome: { status?: unknown; failed?: boolean }): void => {
    if (!item || item.settled) return;
    prune();
    item.settled = true;
    if (typeof outcome.status === 'number' && outcome.status > 0) item.info.status = outcome.status;
    if (outcome.failed) item.info.failed = true;
    sink.close(item.span);
    if (item.entry) {
      item.span.end = item.entry.responseEnd;
      pending.splice(pending.indexOf(item), 1);
    } else item.settledAt = sink.now();
  };

  const track = (item: Pending<S> | null, call: () => any): any => {
    let result: any;
    try {
      result = call();
    } catch (error) {
      settle(item, { failed: true });
      throw error;
    }
    if (item && typeof result?.then === 'function') {
      result.then(
        (response: any) => {
          if (response && typeof response === 'object') bodies.set(response, item.span);
          settle(item, { status: response?.status });
        },
        (reason: any) => settle(item, { status: reason?.status, failed: true }),
      );
    } else settle(item, { status: result?.status });
    return result;
  };

  const wrapClient = (container: any): void => {
    if (client) return;
    const type = httpClientClass(container);
    if (!type) return;
    client = type;
    patches.wrap(type.prototype, 'fetch', (orig, self, args) => {
      const [input, init] = args;
      const raw = urlOf(input);
      const url = absolute(typeof input === 'string' && !ABSOLUTE.test(raw) ? (self?.baseUrl ?? '') + raw : raw, page.location.href);
      return track(begin(methodOf(input, init), url, 'http-client', false), () => orig.apply(self, args));
    });
  };

  return {
    install(): void {
      if (typeof page.fetch === 'function') {
        patches.wrap(page, 'fetch', (orig, self, args) => {
          const url = absolute(urlOf(args[0]), page.location.href);
          const client = pending.find((p) => p.info.via === 'http-client' && !p.exact && !p.settled && p.url === url);
          if (client) {
            client.exact = true;
            client.at = sink.now();
            return orig.apply(self, args);
          }
          return track(begin(methodOf(args[0], args[1]), url, 'fetch'), () => orig.apply(self, args));
        });
      }
      const xhr = page.XMLHttpRequest?.prototype;
      if (xhr) {
        patches.wrap(xhr, 'open', (orig, self, args) => {
          xhrs.set(self, { method: String(args[0] ?? 'GET').toUpperCase(), url: absolute(String(args[1] ?? ''), page.location.href) });
          return orig.apply(self, args);
        });
        patches.wrap(xhr, 'send', (orig, self, args) => {
          const call = xhrs.get(self);
          const item = call ? begin(call.method, call.url, 'xhr') : null;
          if (item) listen(self, 'loadend', () => settle(item, { status: self.status, failed: !self.status }), { once: true });
          try {
            return orig.apply(self, args);
          } catch (error) {
            settle(item, { failed: true });
            throw error;
          }
        });
      }
      const body = page.Response?.prototype;
      if (body) for (const key of BODY_READS) patches.wrap(body, key, read);
      if (page.PerformanceObserver) {
        try {
          observer?.disconnect();
          const created = new page.PerformanceObserver((list) => join(list.getEntries()));
          created.observe({ type: 'resource' });
          observer = created;
        } catch {
          observer = null;
        }
      }
    },

    wrapClient,

    /** Joins the entries still queued and stops observing; the wrappers go with the profiler's restore. */
    uninstall(): void {
      if (observer) {
        join(observer.takeRecords?.() ?? []);
        observer.disconnect();
      }
      observer = null;
      pending = [];
      bodies = new WeakMap();
      client = undefined;
    },
  };
}
