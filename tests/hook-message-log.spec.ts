import { describe, it, expect, mock } from 'bun:test';
import { createMessageLog, siteFromStack, type MessageLogDeps } from '@/hook/message-log';
import { publishMessage, readMessagingListeners, readMessagingSnapshot, messagingSource, type MessagingDeps } from '@/hook/messaging';
import { getByName, protoOf } from '@/hook/di';
import { createBindingOwners } from '@/hook/binding-owners';
import { walkControllers } from '@/hook/tree';
import type { AppRecord } from '@/hook/apps';
import type { Subscriptions } from '@/hook/subscribe-recorder';
import { createExcludeRules } from '@/hook/exclude-rules';
import { createOriginCapture, type OriginCapture } from '@/hook/origins';
import type { MessageLogSnapshot, MessagingApp, MessagingSnapshot } from '@/shared/types';

const iface = (friendlyName: string) => ({ $isInterface: true, friendlyName });
const IContainer = iface('IContainer');
const IEventAggregator = iface('IEventAggregator');

// Mirrors @aurelia/kernel's EventAggregator, including subscribeOnce going through subscribe
function classes(version: 1 | 2 = 2) {
  class Handler {
    constructor(public type: Function, public cb: Function) {}
    handle(message: unknown) {
      if (message instanceof this.type) this.cb(message);
    }
  }
  // aurelia-event-aggregator's Handler
  class V1Handler {
    constructor(public messageType: Function, public callback: Function) {}
    handle(message: unknown) {
      if (message instanceof this.messageType) this.callback(message);
    }
  }
  class Ea {
    eventLookup: Record<string, Function[]> = {};
    messageHandlers: Handler[] = [];
    publish(channel: any, message?: unknown) {
      if (typeof channel === 'string') for (const fn of (this.eventLookup[channel] ?? []).slice()) fn(message, channel);
      else for (const h of this.messageHandlers.slice()) h.handle(channel);
    }
    subscribe(channel: any, callback: Function) {
      let handler: any;
      let list: any[];
      if (typeof channel === 'string') {
        list = this.eventLookup[channel] ??= [];
        handler = callback;
      } else {
        handler = version === 1 ? new V1Handler(channel, callback) : new Handler(channel, callback);
        list = this.messageHandlers;
      }
      list.push(handler);
      return { dispose: () => list.splice(list.indexOf(handler), 1) };
    }
    subscribeOnce(channel: any, callback: Function) {
      const sub = this.subscribe(channel, (message: unknown, event: unknown) => {
        sub.dispose();
        callback(message, event);
      });
      return sub;
    }
  }
  return { Ea };
}

const APP_STACK = 'Error\n    at Ea.subscribe (eval at x (http://localhost:4173/hook.js:1:1), <anonymous>:1:1)\n    at http://localhost:4173/node_modules/.vite/deps/aurelia.js:10:2\n    at AboutPage.attached (http://localhost:4173/src/pages/about-page.ts?t=12:10:23)\n    at http://localhost:4173/src/main.ts:3:1';

function setup(stack = APP_STACK, version: 1 | 2 = 2, subscriptions?: Subscriptions, origins?: OriginCapture, exclude?: MessageLogDeps['exclude'], owner?: MessageLogDeps['owner']) {
  const { Ea } = classes(version);
  const ea = new Ea();
  const c: any = { parent: null };
  const map = new Map<unknown, any>([[IContainer, { $isResolver: true, _strategy: 0, _state: c }], [IEventAggregator, { $isResolver: true, _strategy: 0, _state: ea }]]);
  c.Xr = map;
  c.get = (key: unknown) => map.get(key)?._state;
  const v1 = { _resolvers: new Map<unknown, any>([[Ea, { strategy: 0, state: ea }]]), parent: null };
  const records: AppRecord[] = [{ aurelia: { root: { controller: null } }, container: version === 1 ? v1 : c, host: null, version }];
  let tap: ((ea: any, channel: unknown, message: unknown) => void) | null = null;
  const proto = Ea.prototype as any;
  const publish = proto.publish;
  proto.publish = function (this: any, channel: unknown, message: unknown) {
    tap?.(this, channel, message);
    return publish.apply(this, arguments as any);
  };
  let clock = 1000;
  const deps: MessageLogDeps = {
    getAppRecords: () => records,
    getByName,
    protoOf,
    sanitize: (value) => (value === undefined ? undefined : JSON.parse(JSON.stringify(value))),
    now: () => clock++,
    secret: () => null,
    stack: () => stack,
    subscriptions,
    origins,
    exclude,
    owner,
    tapPublish: mock((listener) => {
      tap = listener;
      return true;
    }),
  };
  const log = createMessageLog(deps);
  log.ensurePatched();
  const messagingDeps: MessagingDeps = { getByName, unparse: () => '', owners: createBindingOwners({ walk: walkControllers }), getInstanceId: () => 'aui-1', log, origins };
  const entries = () => (log.get() as MessageLogSnapshot).entries;
  return { ea, log, deps, records, messagingDeps, entries };
}

const SRC = { url: 'http://localhost:4173/src/pages/about-page.ts?t=12', line: 10, column: 23 };

class CounterChanged {
  constructor(public value: number) {}
}
function onCounterChanged() {}

describe('recording for an agent', () => {
  it("keeps the user's paused messages when the agent's fill the log", () => {
    const { ea, log } = setup();
    log.configure({ recording: true });
    for (let n = 0; n < 20; n++) ea.publish('user', n);
    log.configure({ recording: false });
    log.follow(true);
    for (let n = 0; n < 510; n++) ea.publish('agent', n);
    const user = log.get() as MessageLogSnapshot;
    expect([user.entries.length, user.dropped, log.payload(1), log.json(20)]).toEqual([20, 0, { root: 0 }, '19']);
    const agent = (log.get(0, true) as MessageLogSnapshot).entries.filter((entry) => entry.agent);
    expect([agent.length, agent[0].payload, agent.at(-1)!.payload]).toEqual([500, 10, 509]);
    expect(log.payload(21)).toEqual({ error: 'not-found' });
  });

  const all = (log: ReturnType<typeof setup>['log']) => log.get(0, true) as MessageLogSnapshot;

  it('records beside a paused log and leaves the panel, its counts and its notices as they are', () => {
    const { ea, log, deps, entries } = setup();
    deps.emit = mock();
    expect(log.follow(true)).toBe(false);
    ea.publish('saved', { n: 1 });
    expect(all(log)).toMatchObject({ recording: true, entries: [{ name: 'saved' }] });
    expect(log.get()).toMatchObject({ recording: false, entries: [] });
    expect(log.statsFor(0).size).toBe(0);
    expect(deps.emit).not.toHaveBeenCalled();
    log.configure({ recording: true });
    ea.publish('shown');
    expect(entries().map(({ name }) => name)).toEqual(['shown']);
    expect(deps.emit).toHaveBeenCalledTimes(1);
  });

  it('ends only its own part, and takes the publish tap off with the last one', () => {
    const { ea, log, deps } = setup();
    log.configure({ recording: true });
    log.follow(true);
    expect(log.follow(false)).toBe(true);
    ea.publish('user');
    expect(all(log).entries.map(({ name }) => name)).toEqual(['user']);
    log.follow(true);
    log.configure({ recording: false });
    ea.publish('agent');
    expect(all(log).entries.map(({ name }) => name)).toEqual(['user', 'agent']);
    log.follow(false);
    ea.publish('nobody');
    expect(all(log).entries).toHaveLength(2);
    expect((deps.tapPublish as any).mock.calls.at(-1)).toEqual([null]);
  });
});

describe('siteFromStack', () => {
  it('returns the first frame outside the framework, the hook and node_modules', () => {
    expect(siteFromStack(APP_STACK)).toEqual({ url: 'http://localhost:4173/src/pages/about-page.ts?t=12', line: 10, column: 23 });
  });

  it('skips @aurelia, aurelia-* and extension frames and returns undefined when nothing is left', () => {
    const stack = 'Error\n    at a (http://x/@aurelia/kernel/dist/index.mjs:1:1)\n    at b (http://x/aurelia-event-aggregator/dist/index.js:2:2)\n    at c (chrome-extension://abc/build/hook.js:3:3)';
    expect(siteFromStack(stack)).toBeUndefined();
    expect(siteFromStack(undefined)).toBeUndefined();
  });
});

describe('subscriber names', () => {
  it('names a named callback, an arrow by its subscribe site, and a bound function', () => {
    const { ea, records, messagingDeps } = setup();
    ea.subscribe('a', onCounterChanged);
    ea.subscribe('a', () => undefined);
    ea.subscribe('a', onCounterChanged.bind(null));
    expect(readMessagingListeners(records, messagingDeps, 0, 'channel', 'a')).toEqual({
      opaque: false,
      rows: [
        { label: 'onCounterChanged', site: 'about-page.ts:10', src: SRC },
        { label: 'about-page.ts:10', site: 'about-page.ts:10', src: SRC },
        { label: 'onCounterChanged', bound: true, site: 'about-page.ts:10', src: SRC },
      ],
    });
  });

  it('unwraps subscribeOnce to the real callback and marks it once', () => {
    const { ea, records, messagingDeps } = setup();
    ea.subscribeOnce('wizard:step', onCounterChanged);
    expect(readMessagingListeners(records, messagingDeps, 0, 'channel', 'wizard:step')).toEqual({ opaque: false, rows: [{ label: 'onCounterChanged', once: true, site: 'about-page.ts:10', src: SRC }] });
    expect(messagingSource(records, messagingDeps, 0, 'channel', 'wizard:step', 0)).toBe(onCounterChanged);
  });

  it('opens a subscribeOnce the pre-hook recorded before the hook attached', () => {
    const { Ea } = classes();
    const early = new Ea();
    early.subscribeOnce('wizard:step', onCounterChanged);
    const wrapper = early.eventLookup['wizard:step'][0];
    const subscriptions: Subscriptions = new WeakMap([[wrapper, { callback: onCounterChanged, stack: APP_STACK, once: true as const }]]);
    const { ea, records, messagingDeps } = setup(APP_STACK, 2, subscriptions);
    ea.eventLookup['wizard:step'] = early.eventLookup['wizard:step'];
    expect(readMessagingListeners(records, messagingDeps, 0, 'channel', 'wizard:step')).toEqual({ opaque: false, rows: [{ label: 'onCounterChanged', once: true, site: 'about-page.ts:10', src: SRC }] });
    expect(messagingSource(records, messagingDeps, 0, 'channel', 'wizard:step', 0)).toBe(onCounterChanged);
  });

  it('labels a subscribeOnce wrapper made before recording started and refuses to open it', () => {
    const { Ea } = classes();
    const early = new Ea();
    early.subscribeOnce('wizard:step', onCounterChanged);
    const { ea, records, messagingDeps } = setup();
    ea.eventLookup['wizard:step'] = early.eventLookup['wizard:step'];
    const row = (readMessagingListeners(records, messagingDeps, 0, 'channel', 'wizard:step') as any).rows[0];
    expect(row).toEqual({ label: 'subscribeOnce (made before recording started)', sourceless: 'Source unknown: this subscribeOnce was made before AureliaDevTools could record it. Reload the page to record it from the start.' });
    expect(messagingSource(records, messagingDeps, 0, 'channel', 'wizard:step', 0)).toEqual({ error: row.sourceless });
  });

  it('falls back to "anonymous function" without a site, and refuses a bound function without one', () => {
    const { ea, records, messagingDeps } = setup('Error');
    ea.subscribe('a', () => undefined);
    ea.subscribe('a', onCounterChanged.bind(null));
    expect((readMessagingListeners(records, messagingDeps, 0, 'channel', 'a') as any).rows).toEqual([
      { label: 'anonymous function' },
      { label: 'onCounterChanged', bound: true, sourceless: 'Source unknown: bound function' },
    ]);
    expect(messagingSource(records, messagingDeps, 0, 'channel', 'a', 1)).toEqual({ error: 'Source unknown: bound function' });
  });

  it('opens the subscribe site of a bound function', () => {
    const { ea, records, messagingDeps } = setup();
    ea.subscribe(CounterChanged, onCounterChanged.bind(null));
    expect(messagingSource(records, messagingDeps, 0, 'type', 'CounterChanged', 0)).toEqual({ url: 'http://localhost:4173/src/pages/about-page.ts?t=12', line: 10, column: 23 });
  });
});

describe('message log', () => {
  it('records nothing until recording is on', () => {
    const { ea, log, entries, deps } = setup();
    ea.publish('a', 1);
    expect(entries()).toEqual([]);
    expect(log.configure({ recording: true })).toEqual({ recording: true });
    expect(deps.tapPublish).toHaveBeenLastCalledWith(expect.any(Function));
    log.configure({ recording: false });
    expect(deps.tapPublish).toHaveBeenLastCalledWith(null);
  });

  it('sends one message-logged notice per read, and none while recording is off', () => {
    const { ea, log, deps } = setup();
    const emit = mock();
    deps.emit = emit;
    ea.publish('a', 0);
    expect(emit).not.toHaveBeenCalled();
    log.configure({ recording: true });
    for (let i = 1; i <= 100; i++) ea.publish('a', i);
    expect(emit.mock.calls).toEqual([['message-logged', { seq: 1 }]]);
    log.get(0);
    ea.publish('a', 101);
    expect(emit.mock.calls).toEqual([['message-logged', { seq: 1 }], ['message-logged', { seq: 101 }]]);
  });

  it('sends no notice while streaming is off, so the first publish after it is turned on still sends one', () => {
    const { ea, log, deps } = setup();
    const emit = mock();
    let streaming = false;
    deps.emit = emit;
    deps.isStreaming = () => streaming;
    log.configure({ recording: true });
    ea.publish('a', 1);
    expect(emit).not.toHaveBeenCalled();
    streaming = true;
    ea.publish('a', 2);
    expect(emit.mock.calls).toEqual([['message-logged', { seq: 2 }]]);
  });

  it('logs channel, payload preview and the subscribers it was delivered to', () => {
    const { ea, log, entries } = setup();
    ea.subscribe('counter:changed', onCounterChanged);
    ea.subscribeOnce('counter:changed', () => undefined);
    log.configure({ recording: true });
    ea.publish('counter:changed', { label: 'A', value: 5 });
    expect(entries()).toEqual([
      {
        seq: 1,
        t: 1000,
        appIndex: 0,
        name: 'counter:changed',
        group: 'channel',
        framework: false,
        preview: '{label: "A", value: 5}',
        payload: { label: 'A', value: 5 },
        delivered: [{ label: 'onCounterChanged', site: 'about-page.ts:10', src: SRC }, { label: 'about-page.ts:10', site: 'about-page.ts:10', src: SRC, once: true }],
      },
    ]);
  });

  it('Subscribe in attached: the Received by row names the owner and keeps the full subscribe site', () => {
    let owner: object = { componentId: 'aui-7', componentName: 'user-card' };
    const { ea, log, entries } = setup(APP_STACK, 2, undefined, undefined, undefined, () => owner);
    ea.subscribe('user:saved', onCounterChanged);
    owner = {};
    ea.subscribe('user:saved', () => undefined);
    log.configure({ recording: true });
    ea.publish('user:saved', 1);
    expect(entries()[0].delivered).toEqual([
      { label: 'onCounterChanged', site: 'about-page.ts:10', src: SRC, ownerId: 'aui-7', ownerName: 'user-card' },
      { label: 'about-page.ts:10', site: 'about-page.ts:10', src: SRC },
    ]);
  });

  it('replaces the owner wrapper of the shared map when the hook installs again', () => {
    const map: Subscriptions = new WeakMap();
    const stale = mock(() => ({ componentId: 'aui-1', componentName: 'old' }));
    setup(APP_STACK, 2, map, undefined, undefined, stale);
    setup(APP_STACK, 2, map, undefined, undefined, () => ({ componentId: 'aui-2', componentName: 'new' }));
    const fn = () => undefined;
    map.set(fn, {} as any);
    expect(stale).not.toHaveBeenCalled();
    expect(map.get(fn)).toMatchObject({ componentId: 'aui-2' });
  });

  it('logs a class message by class name, a publish nobody hears, and framework channels', () => {
    const { ea, log, entries } = setup();
    ea.subscribe(CounterChanged, onCounterChanged);
    log.configure({ recording: true });
    ea.publish(new CounterChanged(2));
    ea.publish('nobody', 'x');
    ea.publish('au:router:navigation-end', {});
    expect(entries().map(({ name, group, preview, framework, delivered }) => ({ name, group, preview, framework, n: delivered.length }))).toEqual([
      { name: 'CounterChanged', group: 'type', preview: 'CounterChanged {value: 2}', framework: false, n: 1 },
      { name: 'nobody', group: 'channel', preview: '"x"', framework: false, n: 0 },
      { name: 'au:router:navigation-end', group: 'channel', preview: '{}', framework: true, n: 0 },
    ]);
  });

  it('returns entries after a seq, caps the buffer and clears', () => {
    const { ea, log } = setup();
    log.configure({ recording: true });
    for (let i = 0; i < 505; i++) ea.publish('c', i);
    const all = log.get() as MessageLogSnapshot;
    expect(all.entries).toHaveLength(500);
    expect(all.dropped).toBe(5);
    expect((log.get(504) as MessageLogSnapshot).entries.map((e) => e.seq)).toEqual([505]);
    log.clear();
    expect((log.get() as MessageLogSnapshot).entries).toEqual([]);
  });

  it('caps publish stats at 1000 names, least recently published first, and clears them', () => {
    const { ea, log } = setup();
    log.configure({ recording: true });
    for (let i = 0; i <= 1000; i++) ea.publish(`n${i}`, i);
    let keys = [...log.statsFor(0).keys()];
    expect(keys).toHaveLength(1000);
    expect(keys.includes('channel:n0')).toBe(false);
    ea.publish('n1', 1);
    ea.publish('fresh', 1);
    keys = [...log.statsFor(0).keys()];
    expect(keys.includes('channel:n1')).toBe(true);
    expect(keys.includes('channel:n2')).toBe(false);
    expect(log.statsFor(0).get('channel:n1')?.published).toBe(2);
    log.clear();
    expect(log.statsFor(0).size).toBe(0);
  });

  it('keeps the raw payload for the console and as JSON', () => {
    const { ea, log } = setup();
    log.configure({ recording: true });
    const payload = { when: new Map([['a', 1]]) };
    ea.publish('c', payload);
    expect(log.payload(1)).toEqual({ root: payload });
    expect(log.payload(9)).toEqual({ error: 'not-found' });
    expect(log.json(1)).toBe('{\n  "when": {\n    "a": 1\n  }\n}');
  });

  it('holds object payloads weakly, so a logged router instruction does not keep a removed page in memory', () => {
    const { Ea } = classes();
    const ea = new Ea();
    const refs: Array<{ value: object | undefined }> = [];
    const c: any = { parent: null, Xr: new Map<unknown, any>([[IEventAggregator, { $isResolver: true, _strategy: 0, _state: ea }]]) };
    c.get = (key: unknown) => c.Xr.get(key)?._state;
    let tap: any = null;
    const publish = (Ea.prototype as any).publish;
    (Ea.prototype as any).publish = function (this: any, ...args: unknown[]) {
      tap?.(this, args[0], args[1]);
      return publish.apply(this, args);
    };
    const log = createMessageLog({
      getAppRecords: () => [{ aurelia: { root: { controller: null } }, container: c, host: null, version: 2 }],
      getByName,
      protoOf,
      sanitize: () => null,
      now: () => 1,
      secret: () => null,
      tapPublish: (listener) => ((tap = listener), true),
      weakRef: (value) => {
        const ref = { value: value as object | undefined, deref: () => ref.value };
        refs.push(ref);
        return ref as any;
      },
    });
    log.configure({ recording: true });
    const instruction = { component: { viewModel: {} } };
    ea.publish('router:navigation:success', instruction);
    ea.publish('count', 3);
    (Ea.prototype as any).publish = publish;
    expect(refs).toHaveLength(1);
    expect(log.payload(1)).toEqual({ root: instruction });
    expect(log.payload(2)).toEqual({ root: 3 });
    refs[0].value = undefined;
    expect(log.payload(1)).toEqual({ error: 'not-found' });
    expect(log.json(1)).toEqual({ error: 'The payload is no longer in memory' });
  });

  it('adds publish counts to the snapshot, also for channels nobody subscribes to', () => {
    const { ea, log, records, messagingDeps } = setup();
    ea.subscribe('a', onCounterChanged);
    ea.subscribe(CounterChanged, onCounterChanged);
    log.configure({ recording: true });
    ea.publish('a');
    ea.publish('a');
    ea.publish('lonely');
    ea.publish(new CounterChanged(1));
    const app = (readMessagingSnapshot(records, messagingDeps) as MessagingSnapshot).apps[0] as MessagingApp;
    expect(app.channels).toEqual([
      { name: 'a', count: 1, framework: false, opaque: false, published: 2, lastT: 1001 },
      { name: 'lonely', count: 0, framework: false, opaque: false, published: 1, lastT: 1002 },
    ]);
    expect(app.types).toEqual([{ name: 'CounterChanged', count: 1, published: 1, lastT: 1003 }]);
  });
});

describe('message log subscriber rows', () => {
  it('parses each subscription stack once over many publishes', () => {
    const subscriptions: Subscriptions = new WeakMap();
    const { ea, log, entries } = setup(APP_STACK, 2, subscriptions);
    const callbacks = [onCounterChanged, () => undefined, () => undefined, onCounterChanged.bind(null), () => undefined];
    let reads = 0;
    for (const fn of callbacks) {
      ea.subscribe('tick', fn);
      Object.defineProperty(subscriptions.get(fn)!, 'stack', { get: () => (reads++, APP_STACK) });
    }
    log.configure({ recording: true });
    for (let i = 0; i < 100; i++) ea.publish('tick', i);
    expect(reads).toBe(5);
    const rows = entries().map((entry) => entry.delivered);
    expect(rows.length).toBe(100);
    expect(rows[99]).toEqual(rows[0]);
    expect(rows[0]).toEqual([
      { label: 'onCounterChanged', site: 'about-page.ts:10', src: SRC },
      { label: 'about-page.ts:10', site: 'about-page.ts:10', src: SRC },
      { label: 'about-page.ts:10', site: 'about-page.ts:10', src: SRC },
      { label: 'onCounterChanged', bound: true, site: 'about-page.ts:10', src: SRC },
      { label: 'about-page.ts:10', site: 'about-page.ts:10', src: SRC },
    ]);
    expect(rows[1][0] === rows[0][0]).toBe(false);
  });
});

describe('message log on Aurelia 1', () => {
  it('patches the v1 event aggregator and logs channel and class messages with named subscribers', () => {
    const { ea, log, entries, records, messagingDeps } = setup(APP_STACK, 1);
    log.configure({ recording: true });
    ea.subscribe('counter:changed', onCounterChanged);
    ea.subscribe(CounterChanged, onCounterChanged);
    ea.subscribeOnce('about:ready', onCounterChanged);
    ea.publish('counter:changed', 2);
    ea.publish(new CounterChanged(3));
    expect(entries().map((e) => [e.name, e.group, e.delivered.map((d) => d.label)])).toEqual([
      ['counter:changed', 'channel', ['onCounterChanged']],
      ['CounterChanged', 'type', ['onCounterChanged']],
    ]);
    expect(readMessagingListeners(records, messagingDeps, 0, 'channel', 'about:ready')).toEqual({ opaque: false, rows: [{ label: 'onCounterChanged', once: true, site: 'about-page.ts:10', src: SRC }] });
  });
});

describe('siteFromStack with the hook URL', () => {
  it('skips frames of the hook script itself', () => {
    const stack = 'Error\n    at Ea.subscribe (http://localhost:4173/hook.js:1:500)\n    at About.attached (http://localhost:4173/assets/index.js:9:7)';
    expect(siteFromStack(stack, 'http://localhost:4173/hook.js')).toEqual({ url: 'http://localhost:4173/assets/index.js', line: 9, column: 7 });
  });
});

describe('publish origins', () => {
  const PUBLISH_STACK = ['Error', '    at record (<anonymous>:1:1)', '    at Counter.increment (http://localhost:4173/src/components/counter.ts:12:13)'].join('\n');

  it('keeps the publisher stack while on', () => {
    const origins = createOriginCapture({ stack: () => PUBLISH_STACK });
    origins.set(true);
    const { ea, log, entries } = setup(APP_STACK, 2, undefined, origins);
    log.configure({ recording: true });
    ea.publish('counter:changed', { value: 1 });
    expect(entries()[0].stack).toBe('at Counter.increment (http://localhost:4173/src/components/counter.ts:12:13)');
  });

  it('takes no stack while off', () => {
    const stack = mock(() => PUBLISH_STACK);
    const { ea, log, entries } = setup(APP_STACK, 2, undefined, createOriginCapture({ stack }));
    log.configure({ recording: true });
    ea.publish('counter:changed', { value: 1 });
    expect(entries()[0]).not.toHaveProperty('stack');
    expect(stack).not.toHaveBeenCalled();
  });

  it('marks the Messaging tab Publish instead of a stack', () => {
    const origins = createOriginCapture({ stack: () => PUBLISH_STACK });
    origins.set(true);
    const { log, entries, records, messagingDeps } = setup(APP_STACK, 2, undefined, origins);
    log.configure({ recording: true });
    expect(publishMessage(records, messagingDeps, 0, 'counter:changed', '{"value": 2}')).toEqual({ ok: true });
    expect(entries()[0]).toMatchObject({ origin: 'messaging-tab' });
    expect(entries()[0]).not.toHaveProperty('stack');
    publishMessage(records, messagingDeps, 0, 'counter:changed', '1', undefined, 'agent');
    expect(entries()[1]).toMatchObject({ origin: 'agent' });
  });
});

describe('child aggregator messages in the log', () => {
  function onScopePing() {}
  const childSetup = () => {
    const base = setup();
    const child = new (base.ea.constructor as any)();
    child.subscribe('scope:ping', onScopePing);
    const childAggregators = mock(() => [{ appIndex: 0, containerId: 'aui-7', owner: 'service-scope', instance: child }]);
    base.deps.childAggregators = childAggregators;
    base.messagingDeps.childAggregators = childAggregators;
    base.log.configure({ recording: true });
    return { ...base, child, childAggregators };
  };

  it('files a child publish under its container and owner, counted on the child and not on the root', () => {
    const { ea, child, entries, records, messagingDeps } = childSetup();
    ea.subscribe('scope:ping', onCounterChanged);
    child.publish('scope:ping', {});
    expect(entries()[0]).toMatchObject({ appIndex: 0, name: 'scope:ping', containerId: 'aui-7', owner: 'service-scope', delivered: [{ label: 'onScopePing' }] });
    const app = (readMessagingSnapshot(records, messagingDeps) as MessagingSnapshot).apps[0] as MessagingApp;
    expect((app.channels as any[]).find((c) => c.name === 'scope:ping')).toEqual({ name: 'scope:ping', count: 1, framework: false, opaque: false });
    expect(app.aggregators?.[0].channels).toEqual([{ name: 'scope:ping', count: 1, framework: false, opaque: false, published: 1, lastT: 1000 }]);
  });

  it('looks an unknown aggregator up once and remembers it', () => {
    const { child, deps, childAggregators } = childSetup();
    const getAppRecords = mock(deps.getAppRecords);
    deps.getAppRecords = getAppRecords;
    child.publish('scope:ping', {});
    child.publish('scope:ping', {});
    expect(childAggregators).toHaveBeenCalledTimes(1);
    expect(getAppRecords).toHaveBeenCalledTimes(1);
  });

  it('remembers a miss and labels an aggregator outside every container as unregistered', () => {
    const { ea, entries, childAggregators } = childSetup();
    const stray = new (ea.constructor as any)();
    stray.publish('stray', 1);
    stray.publish('stray', 2);
    expect(childAggregators).toHaveBeenCalledTimes(1);
    expect(entries().map((e) => [e.name, e.unregistered, e.containerId])).toEqual([['stray', true, undefined], ['stray', true, undefined]]);
  });

  // A router publishes during the first navigation, before its app has a record
  const lateApp = () => {
    const base = childSetup();
    const late = new (base.ea.constructor as any)();
    const c: any = { parent: null };
    c.Xr = new Map<unknown, any>([[IContainer, { $isResolver: true, _strategy: 0, _state: c }], [IEventAggregator, { $isResolver: true, _strategy: 0, _state: late }]]);
    c.get = (key: unknown) => c.Xr.get(key)?._state;
    const start = () => base.records.push({ aurelia: { root: { controller: null } }, container: c, host: null, version: 2 });
    return { ...base, late, start };
  };
  const rows = (log: { get(): unknown }) => (log.get() as MessageLogSnapshot).entries.map((e) => [e.name, e.appIndex, e.unregistered]);

  it('keeps a miss across log reads until the app starts', () => {
    const { late, start, log } = lateApp();
    late.publish('router:early', 1);
    start();
    late.publish('router:early', 2);
    expect(rows(log)).toEqual([['router:early', 0, true], ['router:early', 0, true]]);
    late.publish('router:still', 3);
    expect(rows(log).slice(2)).toEqual([['router:still', 0, true]]);
  });

  it('looks a miss up again when an app starts', () => {
    const { late, start, log } = lateApp();
    late.publish('router:early', 1);
    start();
    log.ensurePatched();
    late.publish('router:late', 2);
    expect(rows(log)).toEqual([['router:early', 0, true], ['router:late', 1, undefined]]);
  });
});

for (const version of [2, 1] as const) describe(`own aggregator cache, Aurelia ${version}`, () => {
  function onScopePing() {}
  const cacheSetup = () => {
    const base = setup(APP_STACK, version);
    const child = new (base.ea.constructor as any)();
    child.subscribe('scope:ping', onScopePing);
    const listed: any[] = [];
    const childAggregators = mock(() => listed.slice());
    base.deps.childAggregators = childAggregators;
    base.messagingDeps.childAggregators = base.log.childAggregators;
    base.log.configure({ recording: true });
    const list = () => listed.push({ appIndex: 0, containerId: 'aui-7', owner: 'service-scope', instance: child });
    return { ...base, child, childAggregators, list };
  };
  const snapshot = (records: AppRecord[], messagingDeps: MessagingDeps, log: { ensurePatched(): void }) => {
    log.ensurePatched();
    return (readMessagingSnapshot(records, messagingDeps) as MessagingSnapshot).apps[0] as MessagingApp;
  };

  it('walks the component containers once for 20 snapshot reads with new messages between them', () => {
    const { ea, log, records, messagingDeps, childAggregators, list } = cacheSetup();
    list();
    for (let i = 0; i < 20; i++) {
      ea.publish('tick', i);
      snapshot(records, messagingDeps, log);
      log.get();
    }
    expect(childAggregators).toHaveBeenCalledTimes(1);
  });

  it('walks once for an aggregator outside every container while log reads and publishes alternate', () => {
    const { ea, log, childAggregators } = cacheSetup();
    const stray = new (ea.constructor as any)();
    for (let i = 0; i < 20; i++) {
      stray.publish('stray', i);
      log.get();
    }
    expect(childAggregators).toHaveBeenCalledTimes(1);
  });

  it('files a child that published before the tree listed it under its container after a tree change', () => {
    const { child, log, entries, list } = cacheSetup();
    child.publish('scope:ping', 1);
    list();
    log.treeChanged();
    child.publish('scope:ping', 2);
    expect(entries().map((e) => e.containerId)).toEqual([undefined, 'aui-7']);
  });

  it('reads the child list fresh once when a child created after the cached read publishes', () => {
    const { child, log, records, messagingDeps, entries, childAggregators, list } = cacheSetup();
    snapshot(records, messagingDeps, log);
    list();
    child.publish('scope:ping', 1);
    expect(entries().map((e) => [e.containerId, e.unregistered])).toEqual([['aui-7', undefined]]);
    expect(log.statsFor(0, 'aui-7').get('channel:scope:ping')?.published).toBe(1);
    expect(childAggregators).toHaveBeenCalledTimes(2);
  });

  it('reads fresh only once for an aggregator outside every container after a cached read', () => {
    const { ea, log, records, messagingDeps, childAggregators } = cacheSetup();
    snapshot(records, messagingDeps, log);
    const stray = new (ea.constructor as any)();
    stray.publish('stray', 1);
    stray.publish('stray', 2);
    expect(childAggregators).toHaveBeenCalledTimes(2);
  });

  it('lists a newly instantiated aggregator after a tree change', () => {
    const { log, records, messagingDeps, list } = cacheSetup();
    expect(snapshot(records, messagingDeps, log).aggregators).toBeUndefined();
    list();
    expect(snapshot(records, messagingDeps, log).aggregators).toBeUndefined();
    log.treeChanged();
    expect(snapshot(records, messagingDeps, log).aggregators?.map((a) => a.containerId)).toEqual(['aui-7']);
  });
});

describe('message log exclude rules', () => {
  it('Excluded channel: a message rule keeps the channel out of the log and its publish count', () => {
    for (const version of [2, 1] as const) {
      const exclude = createExcludeRules();
      exclude.set([{ on: 'message', name: 'tick' }, { on: 'message', name: 'CounterChanged' }]);
      const { ea, log, entries } = setup(APP_STACK, version, undefined, undefined, exclude);
      log.configure({ recording: true });
      ea.publish('tick', 1);
      ea.publish('user:saved', 2);
      ea.publish(new CounterChanged(1));
      expect(entries().map((e) => e.name)).toEqual(['user:saved']);
      expect(log.statsFor(0).has('channel:tick')).toBe(false);
      expect(log.statsFor(0).has('type:CounterChanged')).toBe(false);
      expect(log.statsFor(0).get('channel:user:saved')?.published).toBe(1);
    }
  });
});

describe('message causes', () => {
  it('keeps the held Timeline cause on the entry', () => {
    const { ea, log, deps, entries } = setup();
    let held: { rowId: string; label: string } | undefined = { rowId: 'tl-3', label: 'click button.save' };
    deps.cause = () => held;
    log.configure({ recording: true });
    ea.publish('users:added', {});
    held = undefined;
    ea.publish('users:removed', {});
    expect(entries()[0].cause).toEqual({ rowId: 'tl-3', label: 'click button.save' });
    expect(entries()[1]).not.toHaveProperty('cause');
  });
});
