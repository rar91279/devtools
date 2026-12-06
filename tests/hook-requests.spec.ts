import { describe, it, expect } from 'bun:test';
import { DI, Registration } from '@aurelia/kernel';
import { HttpClient, IFetchFn, IHttpClient } from '@aurelia/fetch-client';
import { createProfiler } from '@/hook/profiler';
import { httpClientClass, requestLabel, type RequestPage } from '@/hook/requests';
import type { ProfileSnapshotV3, WaterfallSpan } from '@/shared/types';

const deferred = <T = unknown>() => {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};
const flush = () => new Promise((r) => setTimeout(r, 0));

const entry = (name: string, startTime: number, more: Record<string, number | string> = {}) => ({
  name,
  initiatorType: 'fetch',
  startTime,
  domainLookupStart: startTime + 1,
  connectEnd: startTime + 3,
  requestStart: startTime + 4,
  responseStart: startTime + 10,
  responseEnd: startTime + 12,
  ...more,
});

class FakeXhr {
  status = 0;
  listeners: Array<() => void> = [];
  open(_method: string, _url: string) {}
  send() {}
  addEventListener(_type: string, fn: () => void) {
    this.listeners.push(fn);
  }
  finish(status: number) {
    this.status = status;
    for (const fn of this.listeners) fn();
  }
}

function setup(containerFor: (page: RequestPage) => unknown = () => null) {
  let t = 100;
  let timers: Array<{ at: number; fn: () => void }> = [];
  const calls: Array<{ input: unknown; done: ReturnType<typeof deferred<{ status: number }>> }> = [];
  const observers: Array<(list: { getEntries(): unknown[] }) => void> = [];
  const queued: unknown[] = [];
  const originalFetch = (input: unknown) => {
    const done = deferred<{ status: number }>();
    calls.push({ input, done });
    return done.promise;
  };
  const originalSend = FakeXhr.prototype.send;
  class FakeObserver {
    constructor(public cb: (list: { getEntries(): unknown[] }) => void) {
      observers.push(cb);
    }
    observe() {}
    disconnect() {
      observers.splice(observers.indexOf(this.cb), 1);
    }
    takeRecords() {
      return queued.splice(0);
    }
  }
  const page: RequestPage = { fetch: originalFetch, XMLHttpRequest: FakeXhr, PerformanceObserver: FakeObserver as any, location: { href: 'http://app.test/users/1' } };
  class Controller {
    definition = { name: 'user-detail' };
    parent = null;
    constructor(public viewModel: any = {}) {
      viewModel.$controller = this;
    }
  }
  class Root {
    container = containerFor(page);
    static $el() {
      return { container: root.container };
    }
  }
  const root = new Root();
  const profiler = createProfiler({
    now: () => t,
    setTimeout: (fn, ms) => timers.push({ at: t + ms, fn }),
    isV1: () => false,
    getInstanceId: () => 'aui-1',
    componentOf: () => null,
    roots: () => [root],
    page,
  });
  const advance = (ms: number) => {
    const until = t + ms;
    for (;;) {
      const due = timers.filter((x) => x.at <= until).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      timers = timers.filter((x) => x !== due);
      t = Math.max(t, due.at);
      due.fn();
    }
    t = until;
  };
  const controller = new Controller();
  const hook = <T>(label: string, body: () => T): T => profiler.run('router-hook', label, controller, body, null, []);
  const deliver = (...entries: unknown[]) => observers.forEach((cb) => cb({ getEntries: () => entries }));
  const stop = () => profiler.stop() as ProfileSnapshotV3;
  const requests = (snap: ProfileSnapshotV3): WaterfallSpan[] => [...snap.activities.flatMap((a) => a.spans), ...snap.otherRequests].filter((s) => s.kind === 'request');
  return {
    profiler, page, calls, container: root.container as any, createComponent: () => Root.$el(), deliver, queued, stop, requests, hook, advance, originalFetch, originalSend, observers,
    tick: (ms: number) => (t += ms),
    now: () => t,
  };
}

describe('request wrappers', () => {
  it('records a fetch inside a running hook as in that hook and restores fetch at stop', async () => {
    const s = setup();
    s.profiler.start();
    const response = s.hook('loading', () => s.page.fetch!('/users/1.json'));
    s.tick(20);
    s.calls[0].done.resolve({ status: 200 });
    await response;
    await flush();
    const snap = s.stop();
    const loading = snap.activities[0].spans.find((x) => x.label === 'loading')!;
    expect(s.requests(snap)).toEqual([
      { id: 2, parent: loading.id, kind: 'request', label: 'GET /users/1.json', start: 100, end: 120, request: { method: 'GET', url: 'http://app.test/users/1.json', via: 'fetch', endsAt: 'headers', status: 200, by: { spanId: loading.id, how: 'in' } } },
    ]);
    expect(s.page.fetch).toBe(s.originalFetch);
    expect(s.observers).toHaveLength(0);
  });

  it('keeps a fetch wrapper the app added after ours and does no work through ours after stop', () => {
    const s = setup();
    s.profiler.start();
    const ours = s.page.fetch!;
    const theirs = (...args: unknown[]) => ours(...args);
    s.page.fetch = theirs;
    s.stop();
    expect(s.page.fetch).toBe(theirs);
    s.profiler.start();
    s.page.fetch!('/a');
    expect(s.requests(s.stop())).toHaveLength(1);
    theirs('/b');
    expect(s.calls).toHaveLength(2);
  });

  it('records XHR method, URL and status and marks a network error failed', () => {
    const s = setup();
    s.profiler.start();
    const ok = new FakeXhr();
    ok.open('post', '/api/save');
    ok.send();
    s.tick(5);
    ok.finish(201);
    const broken = new FakeXhr();
    broken.open('GET', 'http://other.test/x?y=1');
    broken.send();
    broken.finish(0);
    const [saved, failed] = s.requests(s.stop());
    expect(saved).toMatchObject({ label: 'POST /api/save', start: 100, end: 105, request: { method: 'POST', url: 'http://app.test/api/save', via: 'xhr', status: 201 } });
    expect(saved.request!.failed).toBeUndefined();
    expect(failed).toMatchObject({ label: 'GET /x?y=1', request: { failed: true } });
    expect(FakeXhr.prototype.send).toBe(s.originalSend);
  });

  it('marks a rejected fetch failed and passes the rejection through', async () => {
    const s = setup();
    s.profiler.start();
    const result = s.page.fetch!('/down');
    s.calls[0].done.reject(new TypeError('Failed to fetch'));
    await expect(result).rejects.toThrow('Failed to fetch');
    expect(s.requests(s.stop())[0].request).toMatchObject({ failed: true });
  });

  it('shortens a long path to 80 characters', () => {
    const label = requestLabel('GET', `http://app.test/${'a'.repeat(100)}`);
    expect(label.length).toBe('GET '.length + 80);
    expect(label.endsWith('…')).toBe(true);
  });
});

describe('request timing', () => {
  it('ends a joined request at responseEnd with its three phases', async () => {
    const s = setup();
    s.profiler.start();
    const response = s.page.fetch!('/users/1.json');
    s.deliver(entry('http://app.test/users/1.json', 101), entry('http://app.test/users/1.json', 90));
    s.tick(15);
    s.calls[0].done.resolve({ status: 200 });
    await response;
    await flush();
    expect(s.requests(s.stop())[0]).toMatchObject({ start: 100, end: 113, request: { endsAt: 'response-end', timing: { connect: 2, waitingForServer: 6, download: 2 } } });
  });

  it('joins an entry that arrives after the response and one queued at stop', async () => {
    const s = setup();
    s.profiler.start();
    const first = s.page.fetch!('/a');
    const second = s.page.fetch!('/b');
    s.calls[0].done.resolve({ status: 200 });
    s.calls[1].done.resolve({ status: 200 });
    await Promise.all([first, second]);
    s.deliver(entry('http://app.test/a', 100.3));
    s.queued.push(entry('http://app.test/b', 100.2));
    const [a, b] = s.requests(s.stop());
    expect(a.request!.endsAt).toBe('response-end');
    expect(b.end).toBeCloseTo(112.2);
  });

  it('marks a cross-origin entry without timing details hidden', async () => {
    const s = setup();
    s.profiler.start();
    s.page.fetch!('http://cdn.test/x.json');
    s.deliver(entry('http://cdn.test/x.json', 100.2, { requestStart: 0, responseStart: 0, domainLookupStart: 0, connectEnd: 0, responseEnd: 140 }));
    expect(s.requests(s.stop())[0]).toMatchObject({ end: 140, request: { timing: 'hidden', endsAt: 'response-end' } });
  });

  it('ends an unjoined request when its response settles', async () => {
    const s = setup();
    s.profiler.start();
    const response = s.page.fetch!('/opaque');
    s.deliver(entry('http://app.test/opaque', 120));
    s.tick(30);
    s.calls[0].done.resolve({ status: 200 });
    await response;
    await flush();
    expect(s.requests(s.stop())[0]).toMatchObject({ end: 130, request: { endsAt: 'headers' } });
  });
});

describe('request attribution and activities', () => {
  it('names the one waiting hook as probably', async () => {
    const s = setup();
    s.profiler.start();
    const gate = deferred();
    const loading = s.hook('loading', async () => {
      await gate.promise;
      return s.page.fetch!('/later');
    });
    gate.resolve(undefined);
    await flush();
    s.calls[0].done.resolve({ status: 200 });
    await loading;
    const snap = s.stop();
    const hook = snap.activities[0].spans.find((x) => x.label === 'loading')!;
    expect(s.requests(snap)[0].request!.by).toEqual({ spanId: hook.id, how: 'probably' });
  });

  it('gives no owner when two hooks are waiting', async () => {
    const s = setup();
    s.profiler.start();
    const gate = deferred();
    s.hook('loading', () => gate.promise);
    s.hook('canLoad', () => gate.promise);
    s.page.fetch!('/which');
    const snap = s.stop();
    expect(s.requests(snap)[0].request!.by).toBeUndefined();
    expect(s.requests(snap)[0].parent).toBeNull();
  });

  it('puts a 50 ms poll into Other requests without opening an activity', async () => {
    const s = setup();
    s.profiler.start();
    for (let i = 0; i < 20; i++) {
      const response = s.page.fetch!('/poll');
      s.tick(10);
      s.calls[i].done.resolve({ status: 200 });
      await response;
      s.advance(40);
    }
    const snap = s.stop();
    expect(snap.activities).toHaveLength(0);
    expect(snap.otherRequests).toHaveLength(20);
    expect(snap.otherRequests[0]).toMatchObject({ parent: null, label: 'GET /poll' });
  });

  it('keeps the activity open while an owned request is in flight and adds a free one as a top-level row', async () => {
    const s = setup();
    s.profiler.start();
    s.hook('loading', () => {
      s.page.fetch!('/slow');
    });
    s.page.fetch!('/poll');
    s.advance(300);
    s.calls[0].done.resolve({ status: 200 });
    await flush();
    s.advance(200);
    const snap = s.stop();
    expect(snap.activities).toHaveLength(1);
    expect(snap.activities[0].end).toBe(400);
    const poll = snap.activities[0].spans.find((x) => x.label === 'GET /poll')!;
    expect(poll.parent).toBeNull();
    expect(snap.otherRequests).toHaveLength(0);
  });
});

describe('HttpClient requests', () => {
  const withClient = (page: RequestPage) => {
    const container = DI.createContainer();
    container.register(Registration.callback(IFetchFn, () => page.fetch));
    return container;
  };
  const slowInterceptor = (tick: (ms: number) => void) => ({
    request: async (request: Request) => {
      await flush();
      tick(30);
      return request;
    },
  });

  it('finds the registered HttpClient class without resolving it', () => {
    const container = DI.createContainer();
    expect(httpClientClass(container)).toBeUndefined();
    expect(container.has(HttpClient, true)).toBe(false);
    container.register(Registration.instance(IFetchFn, () => Promise.resolve()));
    container.get(IHttpClient);
    expect(httpClientClass(container)).toBe(HttpClient);
  });

  it('merges the captured fetch into one client span and joins the entry at the real fetch after a 30 ms interceptor', async () => {
    const s = setup(withClient);
    const original = HttpClient.prototype.fetch;
    s.profiler.start();
    const client = s.container.get(IHttpClient) as HttpClient;
    s.createComponent();
    expect(HttpClient.prototype.fetch).not.toBe(original);
    client.configure((c) => c.withBaseUrl('http://app.test/api/').withInterceptor(slowInterceptor(s.tick)));
    const response = client.fetch('users/1.json');
    await flush();
    await flush();
    expect(s.calls).toHaveLength(1);
    s.deliver(entry('http://app.test/api/users/1.json', 100.2), entry('http://app.test/api/users/1.json', 130.2));
    s.calls[0].done.resolve(new Response('{}', { status: 200 }) as any);
    await response;
    await flush();
    const snap = s.stop();
    expect(s.requests(snap)).toHaveLength(1);
    expect(snap.otherRequests[0]).toMatchObject({ label: 'GET /api/users/1.json', start: 100, request: { via: 'http-client', url: 'http://app.test/api/users/1.json', status: 200, endsAt: 'response-end' } });
    expect(snap.otherRequests[0].end).toBeCloseTo(142.2);
    expect(HttpClient.prototype.fetch).toBe(original);
  });

  it('joins the first entry after the call when the client holds the original fetch', async () => {
    const s = setup(withClient);
    const client = s.container.get(IHttpClient) as HttpClient;
    client.configure((c) => c.withBaseUrl('http://app.test/api/').withInterceptor(slowInterceptor(s.tick)));
    s.profiler.start();
    const response = client.fetch('users/2.json');
    await flush();
    await flush();
    s.deliver(entry('http://app.test/api/users/2.json', 95), entry('http://app.test/api/users/2.json', 130.4));
    s.calls[0].done.resolve(new Response('{}', { status: 200 }) as any);
    await response;
    const [span] = s.requests(s.stop());
    expect(span.request).toMatchObject({ via: 'http-client', endsAt: 'response-end' });
    expect(span.end).toBeCloseTo(142.4);
  });
});
