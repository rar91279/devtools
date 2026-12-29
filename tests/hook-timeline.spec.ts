import { describe, it, expect, mock, spyOn } from 'bun:test';
import { createTimeline, pageStillLoading, TimelineDeps } from '@/hook/timeline';
import { createExcludeRules } from '@/hook/exclude-rules';
import { protoOf } from '@/hook/di';
import { createPerformanceTrack } from '@/hook/performance-track';
import { createProfiler } from '@/hook/profiler';
import { sanitizeForTransport } from '@/hook/sanitize';
import type { PageLoad, ProfileSnapshotV3, TimelineLayer, TimelineRow, TimelineSnapshot } from '@/shared/types';
import { v1Pipeline } from './helpers';

const ALL: TimelineLayer[] = ['events', 'event-bus', 'navigation', 'errors'];

// Fresh classes per test: the recorder patches prototypes for good
function classes() {
  class ListenerBinding {
    calls: unknown[] = [];
    handler: (event: any) => unknown = () => 'handled';
    constructor(public target: any, public targetEvent = 'click', public ast: any = { name: 'increment' }) {}
    handleEvent(event: any) {
      this.calls.push(event);
      return this.handler(event);
    }
  }
  class EventAggregator {
    eventLookup: Record<string, Array<(m: unknown) => void>> = {};
    messageHandlers: unknown[] = [];
    subscribe(channel: string, fn: (m: unknown) => void) {
      (this.eventLookup[channel] ??= []).push(fn);
    }
    publish(channel: any, message?: unknown) {
      for (const fn of this.eventLookup[channel] ?? []) fn(message);
      return 'published';
    }
  }
  class Controller {
    bindings: any[] = [];
    result: unknown = undefined;
    definition: { name: string; isTemplateController?: boolean };
    viewModel: any = {};
    constructor(public vmKind: string, name: string, public parent: Controller | null = null, isTemplateController = false) {
      this.definition = { name, isTemplateController };
    }
    activate(..._args: unknown[]) {
      return this.result;
    }
    deactivate(..._args: unknown[]) {
      return this.result;
    }
  }
  return { ListenerBinding, EventAggregator, Controller };
}

function setup(options: { version?: 1 | 2; noBinding?: boolean; noApps?: boolean; pageLoad?: PageLoad; onError?: TimelineDeps['onError']; profiler?: TimelineDeps['profiler']; pending?: TimelineDeps['pending']; exclude?: TimelineDeps['exclude'] } = {}) {
  const { ListenerBinding, EventAggregator, Controller } = classes();
  const ea = new EventAggregator();
  const root = new Controller('customElement', 'app');
  const counter = new Controller('customElement', 'counter', root);
  const button = document.createElement('button');
  button.className = 'increment';
  const binding = new ListenerBinding(button);
  if (!options.noBinding) counter.bindings = [binding];
  const controllers: any[] = [root, counter];
  const ids = new Map<unknown, string>([[root, 'aui-1'], [counter, 'aui-2']]);
  const v2 = { aurelia: { root: { controller: root } }, container: { IEventAggregator: ea }, host: null, version: 2 as const };
  const v1: any = { aurelia: null, container: null, host: null, version: 1 as const };
  const records: any[] = options.noApps ? [] : options.version === 1 ? [v1] : [v2];
  let clock = 1000;
  const timers: (() => void)[] = [];
  const history = {
    pushState: mock((_s: unknown, _t: string, url: string) => {
      win.location.href = `http://x${url}`;
    }),
    replaceState: mock(() => undefined),
  };
  const win: any = { history, location: { href: 'http://x/' }, addEventListener: mock() };
  const perf = { measure: mock((_name: string, _options?: any) => undefined as any), clearMeasures: mock((_name?: string) => undefined), now: () => clock };
  const track = createPerformanceTrack({ perf });
  const deps: TimelineDeps = {
    getAppRecords: () => records,
    walkControllers: function* () {
      for (const controller of controllers) yield { controller, parent: null, appIndex: 0 };
    },
    getInstanceId: (c: unknown) => ids.get(c) ?? 'aui-?',
    sanitize: mock((v: unknown) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)))),
    unparse: (ast: any) => `${ast.name}($event)`,
    emit: mock(),
    protoOf,
    getByName: (container: any, name: string) => container?.[name],
    now: mock(() => clock),
    setTimeout: mock((fn: () => void) => timers.push(fn)),
    win,
    track,
    pageLoad: () => options.pageLoad,
    onError: options.onError,
    onThrow: mock(),
    profiler: options.profiler,
    pending: options.pending,
    exclude: options.exclude,
  };
  const timeline = createTimeline(deps);
  return {
    timeline, deps, records, v1, v2, ea, root, counter, binding, button, controllers, ids, win, perf, track,
    measures: () => perf.measure.mock.calls.map(([name, options]: any[]) => ({ name, start: options.start, end: options.end, ...options.detail.devtools })),
    ListenerBinding, EventAggregator, Controller,
    tick: (ms: number) => (clock += ms),
    run: () => {
      for (const fn of timers.splice(0)) fn();
    },
    rows: () => (timeline.get() as TimelineSnapshot).rows,
    // the recording change event is left out, so emit counts only rows
    record: (layers: TimelineLayer[] = ALL, bufferSize = 500) => {
      const config = timeline.configure({ recording: true, layers, bufferSize });
      (deps.emit as any).mockClear();
      return config;
    },
  };
}

const click = (target?: any) => ({ type: 'click', isTrusted: true, button: 0, clientX: 3, clientY: 4, target, secret: 'x', view: {} });

describe('timeline recorder: config and buffer', () => {
  it('returns the default config when called with no argument', () => {
    const { timeline } = setup();
    expect(timeline.configure()).toEqual({ recording: false, layers: [...ALL, 'warnings', 'plugins'], bufferSize: 500 });
  });

  it('clamps bufferSize to 50-5000', () => {
    const { timeline } = setup();
    expect(timeline.configure({ bufferSize: 10 })).toMatchObject({ bufferSize: 50 });
    expect(timeline.configure({ bufferSize: 99999 })).toMatchObject({ bufferSize: 5000 });
  });

  it('drops the oldest rows on overflow and counts them', () => {
    const { ea, record, timeline } = setup();
    record(['event-bus'], 50);
    for (let i = 1; i <= 60; i++) ea.publish(`c${i}`);
    const snap = timeline.get() as TimelineSnapshot;
    expect(snap.rows).toHaveLength(50);
    expect(snap.rows[0].seq).toBe(11);
    expect(snap.dropped).toBe(10);
  });

  it('drops the oldest rows at once when the buffer shrinks', () => {
    const { ea, record, timeline } = setup();
    record(['event-bus'], 200);
    for (let i = 0; i < 200; i++) ea.publish('c');
    timeline.configure({ bufferSize: 100 });
    const snap = timeline.get() as TimelineSnapshot;
    expect(snap.rows).toHaveLength(100);
    expect(snap.dropped).toBe(100);
    expect(snap.rows[0].seq).toBe(101);
  });

  it('filters by seq', () => {
    const { ea, record, timeline } = setup();
    record(['event-bus']);
    for (let i = 0; i < 8; i++) ea.publish('c');
    expect((timeline.get(5) as TimelineSnapshot).rows.map((r) => r.seq)).toEqual([6, 7, 8]);
  });

  it('carries the document timeOrigin', () => {
    const { timeline } = setup();
    expect((timeline.get(0) as TimelineSnapshot).timeOrigin).toBe(performance.timeOrigin);
  });

  it('clear keeps recording and seq', () => {
    const { ea, record, timeline, rows } = setup();
    record(['event-bus'], 50);
    for (let i = 0; i < 60; i++) ea.publish('c');
    expect(timeline.clear()).toBe(true);
    expect((timeline.get() as TimelineSnapshot).dropped).toBe(0);
    ea.publish('c');
    expect(rows()).toHaveLength(1);
    expect(rows()[0].seq).toBe(61);
    expect(timeline.configure()).toMatchObject({ recording: true });
  });

  it('records publishes on the Aurelia 1 event aggregator found in the v1 container', () => {
    const s = setup({ version: 1 });
    (s.ea as any).messageHandlers = [];
    s.v1.container = { _resolvers: new Map([[s.EventAggregator, { strategy: 0, state: s.ea }]]), parent: null } as any;
    s.record();
    s.ea.subscribe('counter:changed', () => {});
    s.ea.publish('counter:changed', 1);
    expect((s.timeline.get() as any).rows.map((r: any) => [r.layer, r.title, r.detail])).toEqual([['event-bus', 'counter:changed', { channel: 'counter:changed', subscribers: 1 }]]);
  });

  it('returns { error } on an internal throw and keeps the recording state', () => {
    const { timeline, deps } = setup();
    const records = deps.getAppRecords;
    deps.getAppRecords = () => {
      throw new Error('boom');
    };
    expect(timeline.configure({ recording: true })).toEqual({ error: 'boom' });
    deps.getAppRecords = records;
    expect(timeline.configure()).toMatchObject({ recording: false });
  });

  it('does not replay the pre-hook buffer', () => {
    const pre = { buffer: [{ kind: 'app-started', seq: 1, t: 0, payload: {} }] };
    const { timeline } = setup();
    expect(pre.buffer).toHaveLength(1);
    expect(timeline.get()).toMatchObject({ rows: [], dropped: 0 });
  });
});

describe('timeline recorder: prototype discovery', () => {
  it('finds the three prototypes through instances and the DI container', () => {
    const { record, ListenerBinding, EventAggregator, Controller } = setup({ onError: mock() });
    const before = [ListenerBinding.prototype.handleEvent, EventAggregator.prototype.publish, Controller.prototype.activate];
    record();
    expect(ListenerBinding.prototype.handleEvent).not.toBe(before[0]);
    expect(EventAggregator.prototype.publish).not.toBe(before[1]);
    expect(Controller.prototype.activate).not.toBe(before[2]);
    expect((globalThis as any).ListenerBinding).toBeUndefined();
  });

  it('skips v1 records next to a v2 record and patches nothing with only v1 records', () => {
    const s = setup();
    s.records.push(s.v1);
    expect(s.record()).toMatchObject({ recording: true });
    expect(s.EventAggregator.prototype.publish.name).not.toBe('publish');

    const only = setup({ version: 1 });
    const publish = only.EventAggregator.prototype.publish;
    only.record();
    expect(only.EventAggregator.prototype.publish).toBe(publish);
  });

  it('finds a ListenerBinding that lives only on a repeat synthetic view', () => {
    const s = setup({ noBinding: true });
    const list = new s.Controller('customElement', 'user-list', s.root);
    const repeat = new s.Controller('customAttribute', 'repeat', list, true);
    const view = new s.Controller('synthetic', '', list);
    const li = new s.ListenerBinding(document.createElement('li'));
    view.bindings = [li];
    repeat.viewModel = { views: [view] };
    s.controllers.push(list, repeat);
    s.ids.set(list, 'aui-7');
    s.record(['events']);
    li.handleEvent(click());
    expect(s.rows()[0]).toMatchObject({ componentName: 'user-list', componentId: 'aui-7' });
  });

  it('wraps each prototype once across repeated configure calls', () => {
    const { record, ListenerBinding } = setup();
    record();
    const wrapped = ListenerBinding.prototype.handleEvent;
    record();
    record(['events']);
    expect(ListenerBinding.prototype.handleEvent).toBe(wrapped);
  });

  it('installs a pending patch on a later configure or tree change', () => {
    const s = setup({ noBinding: true });
    const original = s.ListenerBinding.prototype.handleEvent;
    expect(s.record(['events'])).toMatchObject({ recording: true });
    expect(s.ListenerBinding.prototype.handleEvent).toBe(original);
    s.counter.bindings = [s.binding];
    s.timeline.onTreeChanged();
    expect(s.ListenerBinding.prototype.handleEvent).not.toBe(original);

    const t = setup({ noBinding: true });
    const original2 = t.ListenerBinding.prototype.handleEvent;
    t.record(['events']);
    t.counter.bindings = [t.binding];
    t.record(['events']);
    expect(t.ListenerBinding.prototype.handleEvent).not.toBe(original2);
  });

  it('patches only the added controllers when a tree change lists them, without walking the app', () => {
    const s = setup({ noBinding: true });
    s.record(['events']);
    const walk = spyOn(s.deps, 'walkControllers');
    const late = new s.Controller('customElement', 'late', s.counter);
    late.bindings = [new s.ListenerBinding(document.createElement('a'))];
    const original = s.ListenerBinding.prototype.handleEvent;
    s.timeline.onTreeChanged([late]);

    expect(walk).not.toHaveBeenCalled();
    expect(s.ListenerBinding.prototype.handleEvent).not.toBe(original);
  });
});

describe('timeline recorder: flag-only cost', () => {
  it('passes 1,000 calls of each wrapper through with recording off', () => {
    const s = setup();
    s.record();
    s.timeline.configure({ recording: false });
    (s.deps.now as any).mockClear();
    (s.deps.sanitize as any).mockClear();
    const event = click();
    const self = s.counter;
    let handled = 0;
    s.binding.handler = () => ++handled;
    for (let i = 0; i < 1000; i++) {
      expect(s.binding.handleEvent(event)).toBe(i + 1);
      expect(s.ea.publish('c', i)).toBe('published');
      self.result = i;
      expect(self.activate('a', 'b')).toBe(i);
      expect(self.deactivate('a', 'b')).toBe(i);
    }
    expect(handled).toBe(1000);
    expect(s.binding.calls).toHaveLength(1000);
    expect(s.binding.calls[999]).toBe(event);
    expect(s.rows()).toHaveLength(0);
    expect(s.deps.now).not.toHaveBeenCalled();
    expect(s.deps.sanitize).not.toHaveBeenCalled();
  });

  it('adds no bus row with only navigation on and still delivers the message', () => {
    const s = setup();
    s.record(['navigation']);
    const got: unknown[] = [];
    s.ea.subscribe('x', (m) => got.push(m));
    s.ea.publish('x', 1);
    expect(got).toEqual([1]);
    expect(s.rows()).toHaveLength(0);
  });
});

describe('timeline recorder: events rows', () => {
  it('records a click with target, handler, component and a whitelisted payload', () => {
    const s = setup();
    s.record(['events']);
    s.binding.handleEvent(click(s.button));
    const row = s.rows()[0];
    expect(row).toMatchObject({ layer: 'events', title: 'click', componentName: 'counter', componentId: 'aui-2' });
    expect(row.detail).toMatchObject({ target: 'button.increment', handler: 'increment($event)' });
    expect(Object.keys(row.payload as object).sort()).toEqual(['button', 'clientX', 'clientY', 'isTrusted', 'target.value', 'type']);
  });

  describe('typed values', () => {
    const typed = (attributes: Record<string, string>, pattern: RegExp | null) => {
      const s = setup();
      s.deps.secret = () => pattern;
      s.record(['events']);
      const input = Object.assign(document.createElement('input'), { value: 'hunter2' });
      for (const [name, value] of Object.entries(attributes)) input.setAttribute(name, value);
      s.binding.handleEvent({ type: 'keyup', key: 'h', code: 'KeyH', target: input });
      return s.rows()[0].payload;
    };
    const HIDDEN_KEYS = { type: 'keyup', key: '[hidden]', code: '[hidden]', 'target.value': '[hidden]', 'target.checked': false };
    const SHOWN = { type: 'keyup', key: 'h', code: 'KeyH', 'target.value': 'hunter2', 'target.checked': false };

    it('hides what is typed into a password field, also with Hide values empty', () => {
      expect(typed({ type: 'password' }, /password/i)).toEqual(HIDDEN_KEYS);
      expect(typed({ type: 'password' }, null)).toEqual(HIDDEN_KEYS);
    });

    it('hides it in a field whose name or id matches Hide values, and shows it in others', () => {
      expect(typed({ name: 'apiToken' }, /token/i)).toEqual(HIDDEN_KEYS);
      expect(typed({ id: 'login-token' }, /^token$/i)).toEqual(HIDDEN_KEYS);
      expect(typed({ name: 'apiToken' }, null)).toEqual(SHOWN);
      expect(typed({ name: 'city' }, /token/i)).toEqual(SHOWN);
    });

    it('reads the field inside a shadow root, where the target is its host', () => {
      const s = setup();
      s.record(['events']);
      const field = Object.assign(document.createElement('input'), { type: 'password' });
      s.binding.handleEvent({ type: 'keyup', key: 'h', code: 'KeyH', target: { value: 'hunter2', checked: false }, composedPath: () => [field] });
      expect(s.rows()[0].payload).toEqual(HIDDEN_KEYS);
    });
  });

  it('caps the target at 60 characters', () => {
    const s = setup();
    s.button.className = 'a'.repeat(100);
    s.record(['events']);
    s.binding.handleEvent(click());
    expect(String(s.rows()[0].detail!.target).length).toBeLessThanOrEqual(60);
  });

  it('omits handler when unparse is missing or throws', () => {
    const s = setup();
    s.deps.unparse = undefined;
    s.record(['events']);
    s.binding.handleEvent(click());
    s.deps.unparse = () => {
      throw new Error('nope');
    };
    s.binding.handleEvent(click());
    expect(s.rows()).toHaveLength(2);
    for (const row of s.rows()) expect(row.detail).not.toHaveProperty('handler');
  });

  it('records the error and re-throws it unchanged when handleEvent throws', () => {
    const s = setup();
    s.record(['events']);
    const error = new Error('handler failed');
    s.binding.handler = () => {
      throw error;
    };
    expect(() => s.binding.handleEvent(click())).toThrow(error);
    expect(s.rows()[0].detail!.error).toBe('handler failed');
  });

  it('has no error when the app handles au-event-error', () => {
    const s = setup();
    s.record(['events']);
    s.binding.handler = () => undefined;
    s.binding.handleEvent(click());
    expect(s.rows()[0].detail).not.toHaveProperty('error');
    expect(s.ListenerBinding.prototype).not.toHaveProperty('callSource');
  });
  it('runs the handler once and returns its result when the target value getter throws', () => {
    const s = setup();
    s.record(['events']);
    s.track.on = true;
    const target = { get value(): string { throw new Error('getter failed'); } };
    expect(s.binding.handleEvent(click(target))).toBe('handled');
    expect(s.binding.calls).toHaveLength(1);
  });
});

describe('timeline recorder: page load', () => {
  const redirected: PageLoad = { requestedUrl: 'http://x/old-users', finalUrl: 'http://x/users/1', t: 7 };

  it('adds the buffered page load as a navigation row when navigation recording starts', () => {
    const s = setup({ pageLoad: redirected });
    s.record(['navigation']);
    expect(s.rows()).toEqual([expect.objectContaining({
      layer: 'navigation', t: 7, title: 'Page loaded at /old-users → /users/1',
      detail: { instructions: '/users/1', trigger: 'page load', redirectedFrom: '/old-users' },
    })]);
    s.record(['navigation']);
    s.timeline.configure({ recording: false });
    s.record(['navigation']);
    expect(s.rows()).toHaveLength(1);
  });

  it('titles a page load without a redirect by its path', () => {
    const s = setup({ pageLoad: { requestedUrl: 'http://x/users/1', finalUrl: 'http://x/users/1', t: 7 } });
    s.record(['navigation']);
    expect(s.rows()[0]).toMatchObject({ title: 'Page loaded at /users/1', detail: { instructions: '/users/1' } });
    expect(s.rows()[0].detail).not.toHaveProperty('redirectedFrom');
  });

  it('waits until the navigation layer records', () => {
    const s = setup({ pageLoad: redirected });
    s.record(['events']);
    expect(s.rows()).toEqual([]);
    s.record(['navigation']);
    expect(s.rows()).toHaveLength(1);
  });

  it('adds the page load once the app starts after recording began', () => {
    let load: PageLoad | undefined;
    const s = setup();
    s.deps.pageLoad = () => load;
    s.record(['navigation']);
    expect(s.rows()).toEqual([]);
    load = redirected;
    s.timeline.onTreeChanged();
    s.timeline.onTreeChanged();
    expect(s.rows().map((r) => r.title)).toEqual(['Page loaded at /old-users → /users/1']);
  });

  it('adds the page load on Aurelia 1 too', () => {
    const s = setup({ version: 1, pageLoad: redirected });
    s.record();
    expect(s.rows()[0]).toMatchObject({ title: 'Page loaded at /old-users → /users/1' });
  });
});

describe('timeline recorder: event bus and navigation rows', () => {
  it('titles a string channel and counts subscribers', () => {
    const s = setup();
    s.record(['event-bus']);
    s.ea.subscribe('counter:changed', () => undefined);
    s.ea.publish('counter:changed', { label: 'a', value: 2 });
    expect(s.rows()[0]).toMatchObject({ layer: 'event-bus', title: 'counter:changed', payload: { label: 'a', value: 2 } });
    expect(s.rows()[0].detail).toMatchObject({ channel: 'counter:changed', subscribers: 1 });
  });

  it('titles an instance publish by constructor name', () => {
    const s = setup();
    s.record(['event-bus']);
    class UserAdded {
      id = 1;
    }
    s.ea.publish(new UserAdded());
    expect(s.rows()[0].title).toBe('UserAdded');
  });

  it('sends au:router channels to navigation once and emits only timeline events', () => {
    const s = setup();
    s.record(ALL);
    s.ea.publish('au:router:navigation-end', { id: 3, instructions: { toString: () => 'home' } });
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0]).toMatchObject({ layer: 'navigation', title: 'Navigated to /home' });
    expect(s.rows()[0].detail).toMatchObject({ id: 3, instructions: 'home' });
    for (const call of (s.deps.emit as any).mock.calls) expect(call[0]).toBe('timeline');
  });

  it('titles a redirected navigation-end with where it ended and where it started', () => {
    const s = setup();
    s.record(ALL);
    const path = (p: string) => ({ toPath: () => p });
    s.ea.publish('au:router:navigation-end', { id: 4, instructions: path('old-users'), finalInstructions: path('users/1') });
    s.ea.publish('au:router:navigation-end', { id: 5, instructions: path('about'), finalInstructions: path('about') });
    expect(s.rows().map((row) => row.title)).toEqual(['Navigated to /users/1 (redirected from /old-users)', 'Navigated to /about']);
    expect(s.rows()[0].detail).toMatchObject({ instructions: 'users/1', redirectedFrom: '/old-users' });
  });

  it('carries the navigation error message', () => {
    const s = setup();
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-error', { id: 4, instructions: { toPath: () => 'nowhere' }, error: new Error('no route') });
    expect(s.rows()[0]).toMatchObject({ title: 'Navigation to /nowhere failed: no route', detail: { error: 'no route' } });
  });

  it('titles start and cancel with the rooted path', () => {
    const s = setup();
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: { toPath: () => 'users/1' } });
    s.ea.publish('au:router:navigation-cancel', { id: 1, instructions: { toPath: () => '' } });
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /users/1', 'Navigation to / cancelled']);
  });

  it('names the routed components on navigation-end, the deepest as the row component', () => {
    const s = setup();
    const detail = new s.Controller('customElement', 'user-detail', s.root);
    s.ids.set(detail, 'aui-9');
    const leaf = { component: { name: 'user-detail' }, context: { get vpa() { return { currentController: detail }; } }, children: [] };
    const rootNode = { component: { name: 'app' }, context: { get vpa() { throw new Error('root has no vpa'); } }, children: [leaf] };
    (s.v2.container as any).IRouter = { routeTree: { root: rootNode } };
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-end', { id: 2, instructions: { toPath: () => 'users/1' } });
    expect(s.rows()[0]).toMatchObject({ title: 'Navigated to /users/1', componentId: 'aui-9', componentName: 'user-detail', detail: { components: 'app > user-detail' } });
  });

  it('records v1 pushState with from and to', () => {
    const s = setup({ version: 1 });
    s.record();
    s.win.history.pushState({}, '', '/next');
    s.run();
    expect(s.rows()[0]).toMatchObject({ layer: 'navigation', title: 'pushState', detail: { from: 'http://x/', to: 'http://x/next' } });
  });
});

function setupV1Router() {
  const s = setup({ version: 1 });
  s.v1.container = { _resolvers: new Map([['ea', { strategy: 0, state: s.ea }]]) };
  const app = { behavior: { elementName: 'app' } };
  const userDetail = { behavior: { elementName: 'user-detail' } };
  s.v1.aurelia = { root: app };
  s.ids.set(app, 'aui-5');
  s.ids.set(userDetail, 'aui-7');
  const router: any = { currentInstruction: null };
  const instruction = (fragment: string, controller: unknown = null) => ({
    fragment,
    queryString: '',
    router,
    viewPortInstructions: controller ? { default: { controller, childNavigationInstruction: null } } : {},
  });
  const navigate = (fragment: string, outcome: 'success' | 'canceled' | 'error' = 'success', final = instruction(fragment, userDetail)) => {
    const requested = instruction(fragment);
    s.ea.publish('router:navigation:processing', { instruction: requested });
    if (outcome === 'success') router.currentInstruction = final;
    const result = outcome === 'error' ? { completed: false, output: new Error('boom') } : { completed: outcome === 'success', output: undefined };
    s.ea.publish(`router:navigation:${outcome}`, { instruction: requested, result });
    s.ea.publish('router:navigation:complete', { instruction: requested, result });
  };
  return { ...s, router, instruction, navigate, userDetail };
}

describe('timeline recorder: durations', () => {
  it('Event handler duration: the row carries how long the handler ran, also when it throws', () => {
    const s = setup();
    s.record(['events']);
    s.binding.handler = () => s.tick(3);
    s.binding.handleEvent(click());
    s.binding.handler = () => {
      s.tick(7);
      throw new Error('failed');
    };
    expect(() => s.binding.handleEvent(click())).toThrow('failed');
    expect(s.rows().map((row) => row.duration)).toEqual([3, 7]);
  });

  it('Not recording: reads no clock for a handled event', () => {
    const s = setup();
    s.record(['events']);
    s.timeline.configure({ recording: false });
    (s.deps.now as any).mockClear();
    s.binding.handleEvent(click());
    expect(s.deps.now).not.toHaveBeenCalled();
  });

  it('No row, no clock: with only the Navigation layer and the track off a handled event reads no clock', () => {
    const s = setup();
    s.record(['navigation']);
    s.binding.handler = () => 'handled';
    (s.deps.now as any).mockClear();
    expect(s.binding.handleEvent(click())).toBe('handled');
    expect(s.deps.now).not.toHaveBeenCalled();
    expect(s.rows()).toHaveLength(0);
  });

  it('Navigation duration: the end row carries the time from start to end, the start row none', () => {
    const s = setup();
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: 'users/1' });
    s.tick(60);
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: 'users/1' });
    s.ea.publish('au:router:navigation-start', { id: 2, instructions: 'fail' });
    s.tick(5);
    s.ea.publish('au:router:navigation-error', { id: 2, instructions: 'fail', error: new Error('no') });
    expect(s.rows().map((row) => row.duration)).toEqual([undefined, 60, undefined, 5]);
  });

  it('Aurelia 1 navigation duration: processing to success', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    const requested = s.instruction('users/1');
    s.ea.publish('router:navigation:processing', { instruction: requested });
    s.tick(40);
    s.router.currentInstruction = requested;
    s.ea.publish('router:navigation:success', { instruction: requested, result: { completed: true } });
    expect(s.rows().map((row) => row.duration)).toEqual([undefined, 40]);
  });
});

describe('timeline recorder: Aurelia 1 navigation rows', () => {
  it('titles the router navigation like Aurelia 2 and records no router:navigation message rows', () => {
    const s = setupV1Router();
    s.record(ALL);
    s.navigate('users/1');
    expect(s.rows().map((row) => [row.layer, row.title])).toEqual([
      ['navigation', 'Navigating to /users/1'],
      ['navigation', 'Navigated to /users/1'],
    ]);
    expect(s.rows()[1].detail).toMatchObject({ path: '/users/1', instructions: 'users/1' });
    expect(s.rows()[0].detail!.id).toBe(s.rows()[1].detail!.id);
  });

  it('titles cancelled, failed and redirected navigations', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    s.navigate('users/9', 'canceled');
    s.navigate('fail', 'error');
    s.navigate('old-users', 'success', s.instruction('users/1', s.userDetail));
    expect(s.rows().filter((row) => !row.title.startsWith('Navigating')).map((row) => row.title)).toEqual([
      'Navigation to /users/9 cancelled',
      'Navigation to /fail failed: boom',
      'Navigated to /users/1 (redirected from /old-users)',
    ]);
    expect(s.rows()[3].detail).toMatchObject({ error: 'boom' });
  });

  it('carries the trigger the router read at processing to both rows: popstate for Back, api for a link', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    s.navigate('about');
    const home = s.instruction('home');
    s.router.isNavigatingBack = true;
    s.ea.publish('router:navigation:processing', { instruction: home });
    s.router.isNavigatingBack = false;
    s.router.currentInstruction = home;
    s.ea.publish('router:navigation:success', { instruction: home, result: { completed: true } });
    expect(s.rows().map((row) => [row.title, row.detail!.trigger])).toEqual([
      ['Navigating to /about', 'api'],
      ['Navigated to /about', 'api'],
      ['Navigating to /home', 'popstate'],
      ['Navigated to /home', 'popstate'],
    ]);
  });

  it('names the routed view model on the end row, the root first', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    s.navigate('users/1');
    expect(s.rows()[1]).toMatchObject({ componentId: 'aui-7', componentName: 'user-detail', detail: { components: 'app > user-detail' } });
  });

  it('records no history row for a router link, whose pushState comes before processing, nor during the navigation', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    s.win.history.pushState({}, '', '/users/1');
    s.ea.publish('router:navigation:processing', { instruction: s.instruction('users/1') });
    s.win.history.pushState({}, '', '/users/2');
    s.ea.publish('router:navigation:complete', { instruction: s.instruction('users/1'), result: { completed: true } });
    s.run();
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /users/1']);
  });

  it('records no popstate row when the router handled Back before the hook saw the popstate', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    s.navigate('about');
    s.win.location.href = 'http://x/about';
    const onPopstate = s.win.addEventListener.mock.calls.find(([type]: [string]) => type === 'popstate')[1];
    onPopstate();
    s.run();
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /about', 'Navigated to /about']);
  });

  it('ends the navigation only when the injected timer runs', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    s.navigate('about');
    s.win.location.href = 'http://x/about';
    const onPopstate = s.win.addEventListener.mock.calls.find(([type]: [string]) => type === 'popstate')[1];
    onPopstate();
    s.run();
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /about', 'Navigated to /about']);
    s.win.history.pushState({}, '', '/next');
    s.run();
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /about', 'Navigated to /about', 'pushState']);
  });

  it('never calls the global setTimeout', () => {
    const global = spyOn(globalThis, 'setTimeout');
    try {
      const s = setupV1Router();
      s.record(['navigation']);
      s.navigate('users/1');
      s.run();
      s.win.history.pushState({}, '', '/next');
      s.run();
      expect(global).not.toHaveBeenCalled();
      expect(s.deps.setTimeout).toHaveBeenCalledTimes(4);
    } finally {
      global.mockRestore();
    }
  });

  it('still records a pushState made outside a router navigation', () => {
    const s = setupV1Router();
    s.record(['navigation']);
    s.navigate('users/1');
    s.run();
    s.win.history.pushState({}, '', '/next');
    s.run();
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /users/1', 'Navigated to /users/1', 'pushState']);
  });
});

describe('timeline recorder: no lifecycle layer', () => {
  it('ignores a stored lifecycle layer id', () => {
    const s = setup();
    expect(s.timeline.configure({ recording: true, layers: ['events', 'lifecycle' as TimelineLayer, 'errors'], bufferSize: 500 })).toEqual({ recording: true, layers: ['events', 'errors'], bufferSize: 500 });
  });

  it('records no row for activate and deactivate', async () => {
    const s = setup({ onError: mock() });
    s.record();
    s.counter.activate();
    s.counter.result = Promise.resolve();
    await s.counter.deactivate();
    await Promise.resolve();
    expect(s.rows()).toEqual([]);
  });

  it('keeps the activate wrapper for pending activations', async () => {
    const pending = { on: true, start: mock(), end: mock() };
    const s = setup({ pending });
    s.timeline.onTreeChanged();
    s.counter.result = Promise.resolve();
    await s.counter.activate();
    await Promise.resolve();
    expect(pending.start).toHaveBeenCalledTimes(1);
    expect(pending.end).toHaveBeenCalledTimes(1);
  });
});

describe('timeline recorder: a handler that throws', () => {
  const failing = () => {
    const s = setup();
    const error = new Error('handler failed');
    s.binding.handler = () => {
      throw error;
    };
    const thrown = () => {
      try {
        s.binding.handleEvent(click());
      } catch (e) {
        return e;
      }
    };
    return { ...s, error, thrown };
  };

  it('hands the error and the component of the handler over without a recording', () => {
    const s = failing();
    s.timeline.causes(true);
    expect(s.thrown() === s.error).toBe(true);
    expect((s.deps.onThrow as any).mock.calls).toEqual([[s.error, { componentId: 'aui-2', componentName: 'counter' }]]);
    expect(s.rows()).toEqual([]);
  });

  it('hands nothing over for a rejection of an async handler', async () => {
    const s = setup();
    s.timeline.causes(true);
    s.binding.handler = () => Promise.reject(new Error('later'));
    await expect(s.binding.handleEvent(click())).rejects.toThrow('later');
    expect(s.deps.onThrow).not.toHaveBeenCalled();
  });
});

describe('timeline recorder: push', () => {
  it('emits each recorded row once and buffers it', () => {
    const s = setup();
    s.record(['event-bus']);
    s.ea.publish('a');
    s.ea.publish('b');
    const emitted = (s.deps.emit as any).mock.calls.map((c: [string, TimelineRow]) => c[1].title);
    expect(emitted).toEqual(['a', 'b']);
    expect(s.rows().map((r) => r.title)).toEqual(['a', 'b']);
  });
});

describe('timeline recorder: recording change event', () => {
  const configEvents = (s: ReturnType<typeof setup>) => (s.deps.emit as any).mock.calls.filter((c: [string]) => c[0] === 'timeline-config').map((c: [string, unknown]) => c[1]);

  it('emits timeline-config when recording turns on or off, and not when it stays', () => {
    for (const version of [2, 1] as const) {
      const s = setup({ version });
      s.timeline.configure({ recording: true, layers: ALL });
      s.timeline.configure({ bufferSize: 100 });
      s.timeline.configure({ recording: true });
      s.timeline.configure({ recording: false });
      s.timeline.configure({ recording: false });
      expect(configEvents(s)).toEqual([{ recording: true }, { recording: false }]);
    }
  });
});

describe('timeline recorder: causes', () => {
  const error = (s: ReturnType<typeof setup>, message = 'boom') => s.timeline.recordError({ id: 1, t: 1, message, source: 'error' });
  const causes = (s: ReturnType<typeof setup>) => s.rows().map((r) => [r.title, r.cause ?? null]);

  it('gives the rows after a click the click as cause, outside detail', () => {
    const s = setup();
    s.record();
    s.binding.handler = () => s.ea.publish('users:added');
    s.binding.handleEvent(click(s.button));
    const [row] = s.rows();
    expect(causes(s)).toEqual([['click', null], ['users:added', { rowId: row.id, label: 'click button.increment' }]]);
    expect(s.rows().some((r) => 'causedBy' in (r.detail ?? {}) || 'cause' in (r.detail ?? {}))).toBe(false);
  });

  it('starts a new cause for a second event in the same task', () => {
    const s = setup();
    s.record();
    s.binding.handleEvent(click(s.button));
    s.binding.handleEvent(click(s.button));
    error(s);
    const [, second] = s.rows();
    expect(causes(s)).toEqual([['click', null], ['click', null], ['boom', { rowId: second.id, label: 'click button.increment' }]]);
  });

  it('ends the cause when the next task starts', () => {
    const s = setup();
    s.record();
    s.binding.handleEvent(click(s.button));
    s.run();
    error(s);
    expect(s.rows()[1].cause).toBeUndefined();
  });

  it('schedules one end per task however many causes start', () => {
    const s = setup();
    s.record();
    for (let i = 0; i < 5; i++) s.binding.handleEvent(click(s.button));
    expect((s.deps.setTimeout as any).mock.calls.length).toBe(1);
  });

  it('keeps one parent level for nested causes and goes back to the outer cause after them', () => {
    const s = setup();
    s.record();
    s.ea.subscribe('a', () => s.ea.publish('b'));
    s.ea.subscribe('b', () => error(s, 'inner'));
    s.binding.handler = () => {
      s.ea.publish('a');
      error(s, 'after');
    };
    s.binding.handleEvent(click(s.button));
    const [clickRow, a] = s.rows();
    const outer = { rowId: clickRow.id, label: 'click button.increment' };
    const nested = { rowId: a.id, label: 'publish a', parent: 'click button.increment' };
    expect(causes(s)).toEqual([['click', null], ['a', outer], ['b', nested], ['inner', nested], ['after', outer]]);
  });

  it('does not start a cause with a watched change', () => {
    const s = setup();
    s.record();
    s.timeline.recordChange(s.counter, 'value', 1, 2);
    error(s);
    expect(s.rows()[1].cause).toBeUndefined();
  });

  it('labels a navigation by its title and shortens long labels', () => {
    const s = setup();
    s.record();
    const channel = 'x'.repeat(100);
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: { toPath: () => 'users/1' } });
    error(s);
    s.run();
    s.ea.publish(channel);
    error(s, 'second');
    expect(s.timeline.cause()).toEqual({ rowId: s.rows()[2].id, label: `publish ${channel}`.slice(0, 80) });
    expect(s.rows()[1].cause!.label).toBe('Navigating to /users/1');
  });

  it('holds no cause while not recording, and drops it on Stop', () => {
    const s = setup();
    s.binding.handleEvent(click(s.button));
    expect(s.timeline.cause()).toBeUndefined();
    s.record();
    s.binding.handleEvent(click(s.button));
    expect(s.timeline.cause()).toBeDefined();
    s.timeline.configure({ recording: false });
    expect(s.timeline.cause()).toBeUndefined();
  });
});

describe('timeline recorder: causes of updates without a recording', () => {
  it('names a navigation as the cause without reading its message', () => {
    const s = setup();
    s.timeline.causes(true);
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: 'users/1' });
    expect(s.timeline.updateCause()).toEqual({ label: 'Navigated to /users/1' });
    expect(s.deps.sanitize).not.toHaveBeenCalled();
  });

  // only these name the handler and its component
  const CLICKED = { label: 'click button.increment', event: 'click → increment($event)', componentId: 'aui-2', componentName: 'counter' };

  // what a binding write made by the handler, and one after it, would keep
  const held = (s: ReturnType<typeof setup>, during: () => void = () => {}) => {
    const seen: unknown[] = [];
    s.binding.handler = () => {
      during();
      seen.push(s.timeline.updateCause());
    };
    s.binding.handleEvent(click(s.button));
    seen.push(s.timeline.updateCause());
    return seen;
  };

  it('Without a recording: a click is the cause, and no row is stored or sent', () => {
    const s = setup();
    s.timeline.causes(true);
    expect(held(s)).toEqual([CLICKED, CLICKED]);
    expect(s.rows()).toEqual([]);
    expect(s.deps.emit).not.toHaveBeenCalled();
    expect(s.deps.sanitize).not.toHaveBeenCalled();
    s.run();
    expect(s.timeline.updateCause()).toBeUndefined();
  });

  it('follows publishes and navigations, nested in the click, and goes back to the click', () => {
    const s = setup();
    s.timeline.causes(true);
    const inside: unknown[] = [];
    s.ea.subscribe('saved', () => inside.push(s.timeline.updateCause()));
    expect(held(s, () => s.ea.publish('saved'))).toEqual([CLICKED, CLICKED]);
    expect(inside).toEqual([{ label: 'publish saved', parent: 'click button.increment' }]);
    s.run();
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: { toPath: () => 'users/1' } });
    expect(s.timeline.updateCause()).toEqual({ label: 'Navigated to /users/1' });
    expect(s.rows()).toEqual([]);
  });

  it('a navigation it follows does not take the page load row of a later recording', () => {
    const s = setup({ pageLoad: { requestedUrl: 'http://x/home', finalUrl: 'http://x/home', t: 5 } });
    s.timeline.causes(true);
    s.ea.publish('au:router:navigation-end', { id: 2, instructions: { toPath: () => 'users/1' } });
    s.record();
    expect(s.rows().map((row) => row.title)).toEqual(['Page loaded at /home']);
  });

  it('Off means no work: a handled event follows no cause and schedules nothing', () => {
    const s = setup();
    s.timeline.causes(true);
    s.timeline.causes(false);
    expect(held(s, () => s.ea.publish('saved'))).toEqual([undefined, undefined]);
    expect(s.deps.setTimeout).not.toHaveBeenCalled();
    s.timeline.causes(true);
    s.binding.handleEvent(click(s.button));
    s.timeline.causes(false);
    expect(s.timeline.updateCause()).toBeUndefined();
  });

  it('gives the Profiler and the rows only causes with a row', () => {
    const s = setup();
    s.timeline.causes(true);
    const others: unknown[] = [];
    held(s, () => others.push(s.timeline.cause()));
    expect(others).toEqual([undefined]);
  });

  it('keeps the row id while the Timeline records, and none for a layer it leaves out', () => {
    const s = setup();
    s.timeline.causes(true);
    s.record(['events']);
    const inside: unknown[] = [];
    s.ea.subscribe('saved', () => inside.push(s.timeline.updateCause(), s.timeline.cause()));
    const cause = { rowId: 'tl-1', ...CLICKED };
    expect(held(s, () => s.ea.publish('saved'))).toEqual([cause, cause]);
    expect(inside).toEqual([{ label: 'publish saved', parent: 'click button.increment' }, { rowId: 'tl-1', label: 'click button.increment' }]);
    s.timeline.configure({ recording: false });
    s.run();
    expect(held(s)[0]).toEqual(CLICKED);
  });

  it('Other tabs unchanged: a layer the Timeline leaves out never clears a recorded cause', () => {
    const after = (on: boolean, layer: 'events' | 'event-bus') => {
      const s = setup();
      s.timeline.causes(on);
      s.record([layer]);
      const clicks = () => s.binding.handleEvent(click(s.button));
      const publishes = () => s.ea.publish('saved');
      const [recorded, other] = layer === 'events' ? [clicks, publishes] : [publishes, clicks];
      recorded();
      const inside: unknown[] = [];
      s.ea.subscribe('saved', () => inside.push(s.timeline.cause()));
      s.binding.handler = () => inside.push(s.timeline.cause());
      other();
      return [...inside, s.timeline.cause()];
    };
    const clicked = { rowId: 'tl-1', label: 'click button.increment' };
    const published = { rowId: 'tl-1', label: 'publish saved' };
    expect(after(false, 'events')).toEqual([clicked, clicked]);
    expect(after(true, 'events')).toEqual([clicked, clicked]);
    expect(after(false, 'event-bus')).toEqual([published, published]);
    expect(after(true, 'event-bus')).toEqual([published, published]);
  });

  it('actionCause: the event with its handler also while the Timeline records, and the recorded one before what the recording leaves out', () => {
    const s = setup();
    s.timeline.causes(true);
    const seen: unknown[] = [];
    s.ea.subscribe('saved', () => seen.push(s.timeline.actionCause()));
    s.binding.handler = () => {
      seen.push(s.timeline.actionCause());
      s.ea.publish('saved');
    };
    s.binding.handleEvent(click(s.button));
    s.run();
    s.record(['events']);
    s.binding.handleEvent(click(s.button));
    expect(seen).toEqual([CLICKED, { label: 'publish saved', parent: 'click button.increment' }, { rowId: 'tl-1', ...CLICKED }, { rowId: 'tl-1', label: 'click button.increment' }]);
    s.run();
    expect(s.timeline.actionCause()).toBeUndefined();
  });

  describe('actionCause after a publish has ended', () => {
    // what the message log and the store read for each publish and dispatch
    const following = () => {
      const s = setup();
      s.timeline.causes(true);
      const seen: [string, string | undefined][] = [];
      const read = (name: string) => seen.push([name, s.timeline.actionCause()?.label]);
      s.timeline.tapPublish((_ea, channel) => read(String(channel)));
      return { s, seen, read };
    };

    it('is none for the next publish or dispatch, with and without a recording', () => {
      for (const layers of [null, ['event-bus'], ['events', 'event-bus']] as const) {
        const { s, seen, read } = following();
        if (layers) s.record([...layers]);
        s.ea.publish('a');
        s.ea.publish('b');
        read('dispatch');
        expect(seen).toEqual([['a', undefined], ['b', undefined], ['dispatch', undefined]]);
        // the writes of its subscribers land after it
        expect(s.timeline.updateCause()?.label).toBe('publish b');
      }
    });

    it('is still the publish for what its subscribers publish and dispatch', () => {
      const { s, seen, read } = following();
      s.ea.subscribe('outer', () => {
        s.ea.publish('inner');
        s.ea.publish('second');
        read('dispatch');
      });
      s.ea.publish('outer');
      read('after');
      expect(seen).toEqual([['outer', undefined], ['inner', 'publish outer'], ['second', 'publish outer'], ['dispatch', 'publish outer'], ['after', undefined]]);
    });

    it('is the click again when its handler goes on after an await', () => {
      const { s, seen, read } = following();
      s.binding.handleEvent(click(s.button));
      s.ea.publish('a');
      s.ea.publish('b');
      read('dispatch');
      s.run();
      s.ea.publish('later');
      read('next');
      expect(seen).toEqual([['a', 'click button.increment'], ['b', 'click button.increment'], ['dispatch', 'click button.increment'], ['later', undefined], ['next', undefined]]);
    });

    it('is a navigation until its task ends', () => {
      const { s, seen, read } = following();
      s.ea.publish('au:router:navigation-end', { id: 1, instructions: 'users/1' });
      read('dispatch');
      expect(seen.at(-1)).toEqual(['dispatch', 'Navigated to /users/1']);
    });
  });

  it('an excluded event, message or component is no cause', () => {
    const exclude = createExcludeRules();
    const s = setup({ exclude });
    s.timeline.causes(true);
    exclude.set([{ on: 'event', layer: 'events', title: 'click' }, { on: 'event', layer: 'event-bus', title: 'saved' }]);
    expect(held(s, () => s.ea.publish('saved'))).toEqual([undefined, undefined]);
    exclude.set([{ on: 'component', name: 'counter' }]);
    expect(held(s)).toEqual([undefined, undefined]);
  });

  it('names the element alone when the handler cannot be read, and cuts a long one', () => {
    const s = setup();
    s.timeline.causes(true);
    s.deps.unparse = undefined;
    expect(held(s)[0]).toEqual({ label: 'click button.increment' });
    s.run();
    s.deps.unparse = () => 'x'.repeat(200);
    expect((held(s)[0] as { event: string }).event.length).toBe(60);
  });

  it('names a dispatched action before the cut, and keeps a short call that the panel can open', () => {
    const s = setup();
    s.timeline.causes(true);
    const eventOf = (handler: string) => {
      s.run();
      s.deps.unparse = () => handler;
      return (held(s)[0] as { event: string }).event;
    };
    expect(eventOf("dispatch({ product: item.product, amount: 1, type: 'addLine' })")).toBe('click → dispatch addLine');
    expect(eventOf("{'product':item.product,'amount':item.amount,'type':'addLine'}")).toBe('click → dispatch addLine');
    expect(eventOf("{'type':'addLine'}")).toBe('click → dispatch addLine');
    expect(eventOf("dispatch({'type':'addLine'})")).toBe("click → dispatch({'type':'addLine'})");
  });

  it('survives a handler that throws', () => {
    const s = setup();
    s.timeline.causes(true);
    s.binding.handler = () => {
      throw new Error('boom');
    };
    expect(() => s.binding.handleEvent(click(s.button))).toThrow('boom');
    s.run();
    s.ea.publish('later');
    expect(s.timeline.updateCause()).toEqual({ label: 'publish later' });
  });

  it('Aurelia 1: follows a navigation without a row', () => {
    const s = setupV1Router();
    s.timeline.causes(true);
    s.ea.publish('router:navigation:processing', { instruction: s.instruction('users/1') });
    expect(s.timeline.updateCause()).toEqual({ label: 'Navigating to /users/1' });
    expect(s.rows()).toEqual([]);
    expect(s.deps.sanitize).not.toHaveBeenCalled();
  });
});

describe('timeline recorder: minified class names', () => {
  it('finds the prototypes by shape when constructor names are mangled', () => {
    const s = setup();
    for (const [cls, name] of [[s.ListenerBinding, 'Ps'], [s.EventAggregator, 'Qt'], [s.Controller, 'lr']] as const) {
      Object.defineProperty(cls, 'name', { value: name });
    }
    s.record();
    s.binding.handleEvent(click(s.button));
    s.ea.publish('counter:changed', 1);
    s.counter.activate();
    expect(s.rows().map((r) => r.layer)).toEqual(['events', 'event-bus']);
  });
});

describe('timeline recorder: click.dispatch', () => {
  // Shaped like @aurelia/state's StateDispatchBinding: no targetEvent or target, mangled fields
  const dispatchBinding = (button: HTMLElement) => {
    class StateDispatchBinding {
      constructor(public J: any, public ast: any = { name: 'dispatch' }, public N = 'click') {}
      handleEvent(_event: any) {
        return 'dispatched';
      }
    }
    return new StateDispatchBinding(button);
  };

  it('records a click on a state dispatch binding next to a listener binding', () => {
    const s = setup();
    const panel = new s.Controller('customElement', 'store-panel', s.root);
    const button = document.createElement('button');
    button.className = 'store-add-btn';
    const dispatch = dispatchBinding(button);
    panel.bindings = [dispatch];
    s.controllers.push(panel);
    s.ids.set(panel, 'aui-9');
    s.record(['events']);
    s.binding.handleEvent(click(s.button));
    expect(dispatch.handleEvent({ ...click(button), currentTarget: button })).toBe('dispatched');
    expect(s.rows()).toHaveLength(2);
    expect(s.rows()[1]).toMatchObject({ layer: 'events', title: 'click', componentName: 'store-panel', componentId: 'aui-9' });
    expect(s.rows()[1].detail).toMatchObject({ target: 'button.store-add-btn', handler: 'dispatch($event)' });
  });

  it('patches a dispatch binding that appears after recording started', () => {
    const s = setup();
    s.record(['events']);
    const panel = new s.Controller('customElement', 'store-panel', s.root);
    const dispatch = dispatchBinding(document.createElement('button'));
    panel.bindings = [dispatch];
    s.controllers.push(panel);
    s.timeline.onTreeChanged();
    dispatch.handleEvent(click());
    expect(s.rows().map((r) => r.componentName)).toEqual(['store-panel']);
  });
});

describe('performance track: contract and gating', () => {
  it('reads and sets the flag with the page version', () => {
    const s = setup();
    expect(s.timeline.configurePerformanceTrack()).toEqual({ enabled: false, version: 2 });
    expect(s.timeline.configurePerformanceTrack({ enabled: true })).toEqual({ enabled: true, version: 2 });
    expect(s.timeline.configurePerformanceTrack()).toEqual({ enabled: true, version: 2 });
  });

  it('never measures through 1,000 calls of each wrapper with both switches off', () => {
    const s = setup();
    s.record();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.timeline.configurePerformanceTrack({ enabled: false });
    s.timeline.configure({ recording: false });
    s.perf.measure.mockClear();
    s.ea.subscribe('c', () => undefined);
    const boom = new Error('boom');
    for (let i = 0; i < 1000; i++) {
      s.binding.handler = () => i;
      expect(s.binding.handleEvent(click(s.button))).toBe(i);
      expect(s.ea.publish('c', i)).toBe('published');
      expect(s.ea.publish('au:router:navigation-start', { id: i })).toBe('published');
      s.counter.result = i;
      expect(s.counter.activate()).toBe(i);
      expect(s.counter.deactivate()).toBe(i);
    }
    s.binding.handler = () => {
      throw boom;
    };
    expect(() => s.binding.handleEvent(click(s.button))).toThrow(boom);
    expect(s.perf.measure).not.toHaveBeenCalled();
    expect(s.perf.clearMeasures).not.toHaveBeenCalled();
    expect(s.rows()).toHaveLength(0);
  });

  it('measures without a Timeline row when only the track is on', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.binding.handleEvent(click(s.button));
    expect(s.measures().map((m) => m.track)).toEqual(['Events']);
    expect(s.rows()).toHaveLength(0);
    expect(s.timeline.configure()).toMatchObject({ recording: false });
  });

  it('adds a Timeline row without a measure when only recording is on', () => {
    const s = setup();
    s.record();
    s.binding.handleEvent(click(s.button));
    expect(s.rows()).toHaveLength(1);
    expect(s.perf.measure).not.toHaveBeenCalled();
    expect(s.timeline.configurePerformanceTrack()).toMatchObject({ enabled: false });
  });

  it('applies a flag set before any app exists once an app starts', () => {
    const s = setup({ noApps: true });
    expect(s.timeline.configurePerformanceTrack({ enabled: true })).toEqual({ enabled: true, version: null });
    s.records.push(s.v2);
    s.timeline.onTreeChanged();
    s.binding.handleEvent(click(s.button));
    expect(s.measures().map((m) => m.track)).toEqual(['Events']);
  });
});

describe('timeline recorder: Aurelia 2 listener owners', () => {
  it('walks the tree once for a listener no walk finds until the tree changes', () => {
    const s = setup();
    s.record(['events']);
    const stray = new s.ListenerBinding(document.createElement('div'));
    const walk = s.deps.walkControllers;
    let walks = 0;
    s.deps.walkControllers = (roots) => (walks++, walk(roots));
    for (let i = 0; i < 100; i++) stray.handleEvent(click());
    expect(walks).toBe(1);
    expect(s.rows().every((row) => row.componentName === undefined)).toBe(true);
    s.binding.handleEvent(click(s.button));
    expect(s.rows().at(-1)!.componentName).toBe('counter');
    s.timeline.onTreeChanged();
    walks = 0;
    stray.handleEvent(click());
    stray.handleEvent(click());
    expect(walks).toBe(1);
  });
});

describe('performance track: events', () => {
  it('emits a labelled Events entry for a listener and a click.dispatch binding', () => {
    const s = setup();
    class StateDispatchBinding {
      constructor(public J: any, public ast: any = { name: 'dispatch' }) {}
      handleEvent(_event: any) {
        return 'dispatched';
      }
    }
    const storeButton = document.createElement('button');
    storeButton.className = 'store-add-btn';
    const panel = new s.Controller('customElement', 'store-panel', s.root);
    const dispatch = new StateDispatchBinding(storeButton);
    panel.bindings = [dispatch];
    s.controllers.push(panel);
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.binding.handleEvent(click(s.button));
    dispatch.handleEvent({ ...click(storeButton), currentTarget: storeButton });
    expect(s.measures()).toEqual([
      expect.objectContaining({
        name: 'click → increment($event)',
        dataType: 'track-entry',
        trackGroup: 'Aurelia',
        track: 'Events',
        color: 'primary',
        tooltipText: 'click on button.increment',
        properties: [['target', 'button.increment'], ['handler', 'increment($event)'], ['component', 'counter']],
      }),
      expect.objectContaining({
        name: 'click → dispatch($event)',
        properties: [['target', 'button.store-add-btn'], ['handler', 'dispatch($event)'], ['component', 'store-panel']],
      }),
    ]);
  });

  it('labels a dispatched action by its type and keeps the full expression in the properties', () => {
    const s = setup();
    s.deps.unparse = () => "dispatch({ type: 'increment' })";
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.binding.handleEvent(click(s.button));
    expect(s.measures()).toEqual([expect.objectContaining({ name: 'click → dispatch increment', properties: expect.arrayContaining([['handler', "dispatch({ type: 'increment' })"]]) })]);
  });

  it('spans the handler call', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.binding.handler = () => s.tick(7);
    s.binding.handleEvent(click(s.button));
    const [m] = s.measures();
    expect(m.end - m.start).toBe(7);
  });

  it('still emits an entry for a throwing handler and rethrows the same error', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    const boom = new Error('boom');
    s.binding.handler = () => {
      throw boom;
    };
    expect(() => s.binding.handleEvent(click(s.button))).toThrow(boom);
    expect(s.measures().map((m) => m.name)).toEqual(['click → increment($event)']);
  });
});

describe('performance track: components', () => {
  it('emits activate and deactivate entries with their colours and properties', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.counter.activate();
    s.counter.deactivate();
    expect(s.measures()).toEqual([
      expect.objectContaining({
        name: 'counter activate',
        track: 'Components',
        color: 'primary-dark',
        properties: [['component', 'counter'], ['hook', 'activate'], ['id', 'aui-2'], ['parent', 'app']],
      }),
      expect.objectContaining({ name: 'counter deactivate', track: 'Components', color: 'primary-light' }),
    ]);
  });

  it('nests a child inside a parent whose promise settles later', async () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    let settle!: () => void;
    const promise = new Promise<void>((res) => (settle = res));
    s.root.result = promise;
    s.root.activate();
    s.tick(2);
    s.counter.activate();
    s.tick(5);
    settle();
    await promise;
    await Promise.resolve();
    const child = s.measures().find((m) => m.name === 'counter activate')!;
    const parent = s.measures().find((m) => m.name === 'app activate')!;
    expect(child.start).toBeGreaterThanOrEqual(parent.start);
    expect(child.end).toBeLessThanOrEqual(parent.end);
    expect(parent.end - parent.start).toBe(7);
  });

  it('Navigation cause: an entry activated by a recorded click carries the cause label, none without a cause', () => {
    const s = setup();
    s.record();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.counter.activate();
    s.binding.handler = () => s.counter.activate();
    s.binding.handleEvent(click(s.button));
    const entries = s.measures().filter((m) => m.name === 'counter activate').map((m) => m.properties.find(([k]: string[]) => k === 'cause')?.[1] ?? null);
    expect(entries).toEqual([null, 'click button.increment']);
  });

  it('skips synthetic and custom-attribute controllers', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    new s.Controller('synthetic', '').activate();
    new s.Controller('customAttribute', 'focus').activate();
    expect(s.perf.measure).not.toHaveBeenCalled();
  });
});

describe('performance track: router and messages', () => {
  it('spans a navigation from start to end with the path', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: { toString: () => 'about' }, trigger: 'api' });
    s.tick(12);
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: { toString: () => 'about' }, trigger: 'api' });
    expect(s.measures()).toEqual([
      expect.objectContaining({
        name: '/about',
        track: 'Router',
        color: 'secondary',
        start: 1000,
        end: 1012,
        properties: [['trigger', 'api'], ['instructions', 'about'], ['result', 'end']],
      }),
    ]);
  });

  it('labels the route by its path, not the instruction tree debug text', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    const tree = { toPath: () => 'users/fail', toString: () => "[VPI(c:'users',children:[VPI(c:'fail')])]" };
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: tree, trigger: 'api' });
    s.ea.publish('au:router:navigation-error', { id: 1, instructions: tree, error: new Error('x') });
    expect(s.measures()).toEqual([
      expect.objectContaining({ name: '/users/fail ✕', properties: [['trigger', 'api'], ['instructions', 'users/fail'], ['result', 'error']] }),
    ]);
  });

  it('marks errored and cancelled navigations', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: 'users/fail' });
    s.ea.publish('au:router:navigation-error', { id: 1, error: new Error('no route') });
    s.ea.publish('au:router:navigation-start', { id: 2, instructions: '/home' });
    s.ea.publish('au:router:navigation-cancel', { id: 2 });
    expect(s.measures().map((m) => [m.name, m.color])).toEqual([['/users/fail ✕', 'error'], ['/home ✕', 'error']]);
  });

  it('keeps at most 20 pending navigations', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    for (let id = 1; id <= 25; id++) s.ea.publish('au:router:navigation-start', { id, instructions: `p${id}` });
    for (let id = 1; id <= 25; id++) s.ea.publish('au:router:navigation-end', { id });
    expect(s.measures().map((m) => m.name)).toEqual(Array.from({ length: 20 }, (_, i) => `/p${i + 6}`));
  });

  it('emits a zero-width Messages entry with the subscriber count and no payload', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.ea.subscribe('counter:changed', () => undefined);
    s.ea.publish('counter:changed', { value: 5 });
    const [m] = s.measures();
    expect(m).toMatchObject({
      name: 'counter:changed',
      track: 'Messages',
      color: 'tertiary-light',
      tooltipText: 'publish counter:changed',
      properties: [['channel', 'counter:changed'], ['subscribers', '1']],
    });
    expect(m.start).toBe(m.end);
    expect(JSON.stringify(s.perf.measure.mock.calls)).not.toMatch(/\b5\b/);
  });

  it('labels a class message by its class name', () => {
    const s = setup();
    s.timeline.configurePerformanceTrack({ enabled: true });
    class UserSaved {}
    s.ea.publish(new UserSaved());
    expect(s.measures().map((m) => m.name)).toEqual(['UserSaved']);
  });
});

describe('performance track: Aurelia 1', () => {
  it('emits no Router entry for pushState', () => {
    const s = setup({ version: 1 });
    expect(s.timeline.configurePerformanceTrack({ enabled: true })).toEqual({ enabled: true, version: 1 });
    s.win.history.pushState({}, '', '/about');
    expect(s.measures()).toEqual([]);
    expect(s.rows()).toHaveLength(0);
  });

  it('keeps the guard of a cancelled aurelia-router navigation in its row', async () => {
    const s = setupV1Router();
    class RoleStep {}
    const slot = (slotName: string, steps: unknown[] = []) => ({ slotName, steps });
    s.router.pipelineProvider = {
      steps: [0, 0, 0, slot('authorize', [RoleStep]), 0, slot('preActivate')],
      createPipeline: () => v1Pipeline(Array.from({ length: 6 }, (_, i) => (_instruction, next) => (i < 3 ? next() : { completed: false }))),
    };
    s.record(['navigation']);
    const requested = s.instruction('users/1');
    s.ea.publish('router:navigation:processing', { instruction: requested });
    const result = await s.router.pipelineProvider.createPipeline(true).run(requested);
    s.ea.publish('router:navigation:canceled', { instruction: requested, result });
    expect(s.rows().at(-1)).toMatchObject({ layer: 'navigation', payload: { guard: 'authorize of RoleStep' } });
  });

  const v1Publish = (s: ReturnType<typeof setupV1Router>, outcome: 'success' | 'canceled' | 'error') => {
    const requested = s.instruction('users/1');
    s.ea.publish('router:navigation:processing', { instruction: requested });
    s.tick(15);
    const result = outcome === 'error' ? { completed: false, output: new Error('boom') } : { completed: outcome === 'success', output: undefined };
    s.ea.publish(`router:navigation:${outcome}`, { instruction: requested, result });
    s.ea.publish('router:navigation:complete', { instruction: requested, result });
    s.ea.publish('router:navigation:child:complete', { instruction: requested, result });
  };

  it('spans an aurelia-router navigation on the Router track without Messages entries', () => {
    const s = setupV1Router();
    s.timeline.configurePerformanceTrack({ enabled: true });
    v1Publish(s, 'success');
    expect(s.measures()).toEqual([
      expect.objectContaining({ name: '/users/1', track: 'Router', color: 'secondary', start: 1000, end: 1015, properties: [['trigger', 'api'], ['instructions', 'users/1'], ['result', 'end']], tooltipText: 'navigation /users/1 (api)' }),
    ]);
  });

  it('marks cancelled and failed aurelia-router navigations', () => {
    const s = setupV1Router();
    s.timeline.configurePerformanceTrack({ enabled: true });
    v1Publish(s, 'canceled');
    v1Publish(s, 'error');
    expect(s.measures().map((m) => [m.name, m.color, m.properties.at(-1)])).toEqual([
      ['/users/1 ✕', 'error', ['result', 'cancel']],
      ['/users/1 ✕', 'error', ['result', 'error']],
    ]);
  });

  it('keeps other Aurelia 1 publishes on the Messages track and emits nothing with the track off', () => {
    const s = setupV1Router();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.ea.publish('counter:changed', 1);
    expect(s.measures().map((m) => [m.name, m.track])).toEqual([['counter:changed', 'Messages']]);
    s.timeline.configurePerformanceTrack({ enabled: false });
    v1Publish(s, 'success');
    s.win.history.pushState({}, '', '/about');
    expect(s.measures()).toHaveLength(1);
  });

  const v1ControllerClass = () => class V1Controller {
    constructor(public behavior: Record<string, string>, public viewModel: any = {}) {}
    bind() {
      return this.viewModel.bind?.();
    }
    attached() {
      return this.viewModel.attached?.();
    }
    detached() {
      return this.viewModel.detached?.();
    }
    unbind() {
      return this.viewModel.unbind?.();
    }
  };

  const v1Track = (onError?: TimelineDeps['onError']) => {
    const V1Controller = v1ControllerClass();
    const s = setup({ version: 1, onError });
    s.v1.aurelia = { root: new V1Controller({ elementName: 'app' }) };
    const detail = new V1Controller({ elementName: 'user-detail' });
    s.ids.set(detail, 'aui-7');
    s.timeline.configurePerformanceTrack({ enabled: true });
    return { ...s, detail, V1Controller };
  };

  it('spans bind to attached and detached to unbind of a custom element', () => {
    const s = v1Track();
    s.detail.bind();
    s.tick(3);
    s.detail.attached();
    s.tick(10);
    s.detail.detached();
    s.tick(2);
    s.detail.unbind();
    expect(s.measures()).toEqual([
      expect.objectContaining({
        name: 'user-detail activate',
        track: 'Components',
        color: 'primary-dark',
        start: 1000,
        end: 1003,
        tooltipText: '<user-detail> activate 3.0 ms',
        properties: [['component', 'user-detail'], ['hook', 'activate'], ['id', 'aui-7']],
      }),
      expect.objectContaining({ name: 'user-detail deactivate', color: 'primary-light', start: 1013, end: 1015 }),
    ]);
  });

  it('emits nothing for a custom attribute', () => {
    const s = v1Track();
    const attr = new s.V1Controller({ attributeName: 'tooltip' });
    attr.bind();
    attr.attached();
    expect(s.perf.measure).not.toHaveBeenCalled();
  });

  it('emits no deactivate for an unbind without detached', () => {
    const s = v1Track();
    s.detail.bind();
    s.detail.unbind();
    expect(s.perf.measure).not.toHaveBeenCalled();
  });

  it('records the error and emits no measure for a throwing attached', () => {
    const onError = mock((_error: unknown, _controller: unknown) => undefined);
    const s = v1Track(onError);
    const error = new Error('attached failed');
    s.detail.viewModel.attached = () => {
      throw error;
    };
    s.detail.bind();
    expect(() => s.detail.attached()).toThrow(error);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(s.perf.measure).not.toHaveBeenCalled();
  });

  it('emits nothing while the track is off', () => {
    const s = v1Track();
    s.timeline.configurePerformanceTrack({ enabled: false });
    s.detail.bind();
    s.detail.attached();
    expect(s.perf.measure).not.toHaveBeenCalled();
  });
});

describe('timeline recorder: publish tap', () => {
  it('calls the tap before the subscribers run, with Timeline recording off', () => {
    const { ea, timeline, rows } = setup();
    const seen: unknown[] = [];
    ea.subscribe('a', () => seen.push('handler'));
    expect(timeline.tapPublish((target, channel, message) => seen.push([target === ea, channel, message]))).toBe(true);
    ea.publish('a', 1);
    expect(seen).toEqual([[true, 'a', 1], 'handler']);
    expect(rows()).toEqual([]);
  });

  it('stops calling a removed tap and survives a throwing one', () => {
    const { ea, timeline } = setup();
    const tap = mock(() => {
      throw new Error('boom');
    });
    timeline.tapPublish(tap);
    expect(ea.publish('a')).toBe('published');
    timeline.tapPublish(null);
    ea.publish('a');
    expect(tap).toHaveBeenCalledTimes(1);
  });
});

describe('timeline recorder: pending activations', () => {
  const tracked = (on: boolean) => {
    const pending = { on, start: mock((_c: unknown) => undefined), end: mock((_c: unknown) => undefined) };
    const s = setup({ pending });
    s.timeline.onTreeChanged();
    return { ...s, pending };
  };

  it('tracks a promise activation until it resolves and returns the original promise', async () => {
    const s = tracked(true);
    let resolve!: () => void;
    const promise = new Promise<void>((r) => (resolve = r));
    s.counter.result = promise;
    expect(s.counter.activate()).toBe(promise);
    expect(s.pending.start).toHaveBeenCalledWith(s.counter);
    expect(s.pending.end).not.toHaveBeenCalled();
    resolve();
    await promise;
    await Promise.resolve();
    expect(s.pending.end).toHaveBeenCalledWith(s.counter);
  });

  it('ends tracking when the activation rejects', async () => {
    const s = tracked(true);
    const promise = Promise.reject(new Error('x'));
    s.counter.result = promise;
    await expect(s.counter.activate() as Promise<unknown>).rejects.toThrow('x');
    await Promise.resolve();
    expect(s.pending.end).toHaveBeenCalledWith(s.counter);
  });

  it('tracks nothing while off or for deactivate and sync activations', async () => {
    const off = tracked(false);
    off.counter.result = Promise.resolve();
    off.counter.activate();
    expect(off.pending.start).not.toHaveBeenCalled();
    const on = tracked(true);
    on.counter.activate();
    on.counter.result = Promise.resolve();
    on.counter.deactivate();
    expect(on.pending.start).not.toHaveBeenCalled();
  });
});

describe('timeline recorder: lifecycle errors', () => {
  const failing = () => {
    const onError = mock((_error: unknown, _controller: unknown) => undefined);
    const s = setup({ onError });
    s.timeline.onTreeChanged();
    return { ...s, onError };
  };

  it('reports a throwing activate with its controller while nothing records, and rethrows', () => {
    const s = failing();
    const error = new Error('AUR0000: attaching failed');
    Object.defineProperty(s.counter, 'result', { get: () => { throw error; } });
    expect(() => s.counter.activate()).toThrow(error);
    expect(s.onError).toHaveBeenCalledWith(error, s.counter);
    expect(s.rows()).toHaveLength(0);
  });

  it('reports a rejecting activate, still returns the original promise and keeps it rejecting', async () => {
    const s = failing();
    const error = new Error('AUR0000: fixture failure');
    const promise = Promise.reject(error);
    s.counter.result = promise;
    const returned = s.counter.activate();
    expect(returned).toBe(promise);
    await expect(returned as Promise<unknown>).rejects.toBe(error);
    await Promise.resolve();
    expect(s.onError).toHaveBeenCalledWith(error, s.counter);
  });

  it('reports a sync throw from deactivate and rethrows it', () => {
    const onError = mock((_error: unknown, _controller: unknown) => undefined);
    const { Controller } = classes();
    const error = new Error('detaching failed');
    class Throwing extends Controller {
      override deactivate(): never {
        throw error;
      }
    }
    const root = new Throwing('customElement', 'app');
    const records = [{ aurelia: { root: { controller: root } }, container: {}, host: null, version: 2 as const }];
    const timeline = createTimeline({
      getAppRecords: () => records as any,
      walkControllers: function* () {},
      getInstanceId: () => 'aui-1',
      sanitize: (v) => v,
      emit: mock(),
      protoOf: () => Throwing.prototype,
      getByName: () => undefined,
      now: () => 0,
      setTimeout: () => undefined,
      onError,
    });
    timeline.onTreeChanged();
    expect(() => root.deactivate()).toThrow(error);
    expect(onError).toHaveBeenCalledWith(error, root);
  });

  it('does not patch lifecycle when nothing asks for it', () => {
    const s = setup();
    const before = s.Controller.prototype.activate;
    s.timeline.onTreeChanged();
    expect(s.Controller.prototype.activate).toBe(before);
  });
});

describe('timeline recorder: Aurelia 1 lifecycle errors', () => {
  const v1Class = () =>
    class V1Controller {
      constructor(public behavior: Record<string, string>, public viewModel: any, public children: any[] = []) {}
      bind() {
        this.children.forEach((child) => child.bind());
        return this.viewModel.bind?.();
      }
      attached() {
        this.children.forEach((child) => child.attached());
        return this.viewModel.attached?.();
      }
      detached() {
        this.children.forEach((child) => child.detached());
        return this.viewModel.detached?.();
      }
      unbind() {
        this.children.forEach((child) => child.unbind());
        return this.viewModel.unbind?.();
      }
    };

  const v1Failing = (onError: TimelineDeps['onError'] = mock((_error: unknown, _controller: unknown) => undefined)) => {
    const V1Controller = v1Class();
    const original = V1Controller.prototype.attached;
    const s = setup({ version: 1, onError });
    s.v1.aurelia = { root: new V1Controller({ elementName: 'app' }, {}) };
    s.timeline.onTreeChanged();
    return { ...s, V1Controller, original, onError: onError as any };
  };

  it('reports a throwing attached of a custom element with its controller and rethrows the same error', () => {
    const s = v1Failing();
    const error = new Error('Fixture attached failure');
    const panel = new s.V1Controller({ elementName: 'failing-panel' }, { attached: () => { throw error; } });
    let thrown: unknown;
    try {
      panel.attached();
    } catch (e) {
      thrown = e;
    }
    expect(thrown === error).toBe(true);
    expect(s.onError).toHaveBeenCalledTimes(1);
    expect(s.onError.mock.calls[0][0] === error).toBe(true);
    expect(s.onError.mock.calls[0][1] === panel).toBe(true);
  });

  it('rethrows the original error when the error listener itself throws', () => {
    const s = v1Failing(() => {
      throw new Error('listener broke');
    });
    const error = new Error('unbind failed');
    const panel = new s.V1Controller({ elementName: 'panel' }, { unbind: () => { throw error; } });
    expect(() => panel.unbind()).toThrow(error);
  });

  it('rethrows a custom attribute throw without reporting it', () => {
    const s = v1Failing();
    const error = new Error('bind failed');
    const attr = new s.V1Controller({ attributeName: 'tooltip' }, { bind: () => { throw error; } });
    expect(() => attr.bind()).toThrow(error);
    expect(s.onError).not.toHaveBeenCalled();
  });

  it('does not blame the enclosing element for a nested custom attribute throw', () => {
    const s = v1Failing();
    const error = new Error('highlight bind failed');
    const attr = new s.V1Controller({ attributeName: 'highlight' }, { bind: () => { throw error; } });
    const app = new s.V1Controller({ elementName: 'app' }, {}, [attr]);
    expect(() => app.bind()).toThrow(error);
    expect(s.onError).not.toHaveBeenCalled();
  });

  it('reports a nested string throw once with the innermost element', () => {
    const s = v1Failing();
    const child = new s.V1Controller({ elementName: 'child-panel' }, { attached: () => { throw 'boom'; } });
    const app = new s.V1Controller({ elementName: 'app' }, {}, [new s.V1Controller({ elementName: 'middle' }, {}, [child])]);
    expect(() => app.attached()).toThrow('boom');
    expect(s.onError).toHaveBeenCalledTimes(1);
    expect(s.onError.mock.calls[0][0]).toBe('boom');
    expect(s.onError.mock.calls[0][1] === child).toBe(true);
  });

  it('reports the same string thrown again in a later call', () => {
    const s = v1Failing();
    const panel = new s.V1Controller({ elementName: 'panel' }, { unbind: () => { throw 'boom'; } });
    expect(() => panel.unbind()).toThrow('boom');
    expect(() => panel.unbind()).toThrow('boom');
    expect(s.onError).toHaveBeenCalledTimes(2);
  });

  it('returns a hook result unchanged and wraps each hook once across tree changes', () => {
    const s = v1Failing();
    const wrapped = s.V1Controller.prototype.attached;
    expect(wrapped).not.toBe(s.original);
    s.timeline.onTreeChanged();
    s.timeline.onTreeChanged();
    expect(s.V1Controller.prototype.attached).toBe(wrapped);
    const result = { done: true };
    const panel = new s.V1Controller({ elementName: 'panel' }, { attached: () => result });
    expect(panel.attached() === result).toBe(true);
    expect(s.onError).not.toHaveBeenCalled();
  });

  it('wraps nothing on Aurelia 1 without an error listener', () => {
    const V1Controller = v1Class();
    const s = setup({ version: 1 });
    s.v1.aurelia = { root: new V1Controller({ elementName: 'app' }, {}) };
    const before = V1Controller.prototype.attached;
    s.timeline.onTreeChanged();
    expect(V1Controller.prototype.attached).toBe(before);
  });
});

describe('timeline recorder: errors layer', () => {
  const entry = { id: 1, t: 5, message: 'AUR0000: boom', source: 'lifecycle' as const, code: 'AUR0000', stack: 'Error: boom', site: { url: 'http://x/a.js', line: 1, column: 2 }, componentId: 'aui-2', componentName: 'counter' };

  it('keeps the causes on the error row', () => {
    const s = setup();
    s.record(['errors']);
    s.timeline.recordError({ ...entry, causes: ['network down'] });
    expect(s.rows()[0].causes).toEqual(['network down']);
  });

  it('pushes an error row while the errors layer records', () => {
    const s = setup();
    s.timeline.recordError(entry);
    expect(s.rows()).toHaveLength(0);
    s.record(['errors']);
    s.timeline.recordError(entry);
    expect(s.rows()[0]).toMatchObject({
      layer: 'errors',
      t: 5,
      title: 'AUR0000: boom',
      componentId: 'aui-2',
      componentName: 'counter',
      detail: { error: 'AUR0000: boom', source: 'lifecycle', code: 'AUR0000' },
      stack: 'Error: boom',
      site: entry.site,
    });
  });

  it('keeps the route of a navigation error on its row', () => {
    const s = setup();
    s.record(['errors']);
    s.timeline.recordError({ id: 3, t: 1, message: 'Failed to fetch dynamically imported module: x', source: 'navigation', route: '/users/1' });
    expect(s.rows()[0].detail).toEqual({ error: 'Failed to fetch dynamically imported module: x', source: 'navigation', route: '/users/1' });
  });

  it('keeps the errors layer on Aurelia 1', () => {
    const s = setup({ version: 1 });
    s.record(['errors']);
    s.timeline.recordError({ id: 2, t: 1, message: 'thrown', source: 'error' });
    expect(s.rows()[0]).toMatchObject({ layer: 'errors', title: 'thrown', detail: { error: 'thrown', source: 'error' } });
  });
});

describe('timeline recorder: record from startup', () => {
  it('patches lifecycle and the event bus from the first controller, before the app is listed', async () => {
    const onError = mock();
    const s = setup({ noApps: true, onError });
    s.record();
    (s.root as any).container = { IEventAggregator: s.ea };
    s.timeline.onController(s.root);
    s.root.result = Promise.reject(new Error('fail'));
    s.root.activate();
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: 'home', trigger: 'api' });
    expect(s.rows().map((r) => [r.layer, r.title])).toEqual([['navigation', 'Navigating to /home']]);
    await Promise.resolve();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('does not add the page load row after the first navigation was recorded', () => {
    let load: PageLoad | undefined;
    const s = setup();
    s.deps.pageLoad = () => load;
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: 'home' });
    load = { requestedUrl: 'http://x/', finalUrl: 'http://x/', t: 7 };
    s.timeline.onTreeChanged();
    expect(s.rows().map((r) => r.title)).toEqual(['Navigated to /home']);
  });
});

describe('timeline recorder: profiler spans', () => {
  function withProfiler() {
    let clock = 0;
    const now = mock(() => clock);
    let timeline: { cause(): any } | undefined;
    const profiler = createProfiler({
      now,
      setTimeout: () => 0,
      isV1: () => false,
      getInstanceId: (c: any) => (c.definition.name === 'app' ? 'aui-1' : 'aui-2'),
      componentOf: () => null,
      cause: () => timeline?.cause(),
    });
    const s = setup({ profiler });
    timeline = s.timeline;
    return { ...s, profiler, now, advance: (ms: number) => (clock += ms) };
  }

  it('reports spans with the parent span when only the profiler is on', async () => {
    const s = withProfiler();
    s.profiler.start();
    s.timeline.onTreeChanged();
    let settle!: () => void;
    const promise = new Promise<void>((res) => (settle = res));
    Object.defineProperty(s.root, 'result', { get: () => (s.counter.activate(), promise) });
    expect(s.root.activate()).toBe(promise);
    s.advance(5);
    settle();
    await promise;
    await Promise.resolve();
    const [activity] = (s.profiler.stop() as ProfileSnapshotV3).activities;
    const byName = Object.fromEntries(activity.spans.map((span) => [span.name, span]));
    expect(byName.counter).toMatchObject({ kind: 'activate', parent: byName.app.id, componentId: 'aui-2' });
    expect(byName.app).toMatchObject({ parent: null, end: 5, waiting: 5 });
    expect(byName.counter.waiting).toBeUndefined();
    expect(byName.counter.start).toBeGreaterThanOrEqual(byName.app.start);
    expect(byName.counter.end).toBeLessThanOrEqual(byName.app.end);
    expect(s.rows()).toHaveLength(0);
  });

  it('passes a rejection through and records the span', async () => {
    const s = withProfiler();
    s.profiler.start();
    s.timeline.onTreeChanged();
    const promise = Promise.reject(new Error('fail'));
    s.counter.result = promise;
    await expect(s.counter.activate() as Promise<unknown>).rejects.toThrow('fail');
    await Promise.resolve();
    expect((s.profiler.stop() as ProfileSnapshotV3).activities[0].spans[0]).toMatchObject({ name: 'counter', kind: 'activate', error: 'fail' });
  });

  it('never reads the profiler clock for 1,000 calls while everything is off', () => {
    const s = withProfiler();
    s.profiler.start();
    s.timeline.onTreeChanged();
    s.profiler.stop();
    s.now.mockClear();
    for (let i = 0; i < 1000; i++) s.counter.activate();
    expect(s.now).not.toHaveBeenCalled();
    expect(s.profiler.status()).toMatchObject({ activities: 0, spans: 0 });
  });

  it('names an activity after the click that opened it and records the navigation the router publishes', () => {
    const s = withProfiler();
    s.profiler.start();
    s.timeline.onTreeChanged();
    s.binding.handler = () => {
      s.ea.publish('au:router:navigation-start', { id: 3, instructions: { toPath: () => 'users/1' } });
      s.counter.activate();
      s.ea.publish('au:router:navigation-end', { id: 3, instructions: { toPath: () => 'users/1' } });
    };
    s.binding.handleEvent(click(s.button));
    const [activity] = (s.profiler.stop() as ProfileSnapshotV3).activities;
    expect(activity.trigger).toEqual({ kind: 'event', text: 'click → increment($event)' });
    expect(activity.spans.map((span) => [span.kind, span.label])).toEqual([['navigation', '/users/1'], ['activate', 'activate']]);
    expect(s.rows()).toHaveLength(0);
  });

  it('Click starts an activity: the activity keeps the click as its cause while the Timeline records', () => {
    const s = withProfiler();
    s.profiler.start();
    s.record();
    s.binding.handler = () => s.counter.activate();
    s.binding.handleEvent(click(s.button));
    const [activity] = (s.profiler.stop() as ProfileSnapshotV3).activities;
    expect(activity.cause).toEqual({ rowId: s.rows()[0].id, label: 'click button.increment' });
  });

  it('Timeline off: no activity has a cause', () => {
    const s = withProfiler();
    s.profiler.start();
    s.timeline.onTreeChanged();
    s.binding.handler = () => s.counter.activate();
    s.binding.handleEvent(click(s.button));
    const [activity] = (s.profiler.stop() as ProfileSnapshotV3).activities;
    expect(activity.cause).toBeUndefined();
  });
});

describe('timeline recorder: event targets', () => {
  const sameNode = (a: unknown, b: unknown) => a === b;

  it('returns the recorded target of an events row while it is on the page', () => {
    const s = setup();
    document.body.appendChild(s.button);
    s.record(['events']);
    s.binding.handleEvent(click(s.button));
    expect(sameNode(s.timeline.target(s.rows()[0].id), s.button)).toBe(true);
    s.button.remove();
  });

  it('reports gone once the element left the document, and for unknown rows', () => {
    const s = setup();
    document.body.appendChild(s.button);
    s.record(['events']);
    s.binding.handleEvent(click(s.button));
    s.button.remove();
    expect(s.timeline.target(s.rows()[0].id)).toEqual({ error: 'gone' });
    expect(s.timeline.target('tl-999')).toEqual({ error: 'gone' });
  });

  it('forgets targets of rows that left the buffer and after Clear', () => {
    const s = setup();
    document.body.appendChild(s.button);
    s.record(['events'], 100);
    for (let i = 0; i < 150; i++) s.binding.handleEvent(click(s.button));
    expect(s.timeline.target('tl-50')).toEqual({ error: 'gone' });
    expect(sameNode(s.timeline.target('tl-51'), s.button)).toBe(true);
    s.timeline.clear();
    expect(s.timeline.target('tl-150')).toEqual({ error: 'gone' });
    s.button.remove();
  });
});

describe('timeline recorder: publish wrapper never throws for the page', () => {
  const failWith = (output: unknown) => {
    const s = setupV1Router();
    s.record(['navigation']);
    const delivered = mock();
    s.ea.subscribe('router:navigation:error', delivered);
    const requested = s.instruction('fail');
    s.ea.publish('router:navigation:processing', { instruction: requested });
    let returned: unknown;
    expect(() => (returned = s.ea.publish('router:navigation:error', { instruction: requested, result: { completed: false, output } }))).not.toThrow();
    return { s, delivered, returned };
  };

  it('records "Navigation failed" for a reason without a prototype and publishes once', () => {
    const { s, delivered, returned } = failWith(Object.create(null));
    expect(returned).toBe('published');
    expect(delivered).toHaveBeenCalledTimes(1);
    expect(s.rows().at(-1)!.detail).toMatchObject({ error: 'Navigation failed' });
  });

  it('publishes once for a symbol reason', () => {
    const { delivered } = failWith(Symbol('x'));
    expect(delivered).toHaveBeenCalledTimes(1);
  });

  it('publishes once when building our row throws', () => {
    const s = setup();
    s.record(['event-bus']);
    (s.deps.sanitize as any).mockImplementation(() => {
      throw new Error('row');
    });
    const delivered = mock();
    s.ea.subscribe('orders', delivered);
    expect(s.ea.publish('orders', { id: 1 })).toBe('published');
    expect(delivered).toHaveBeenCalledTimes(1);
  });

  it('still records the row and publishes once when the Messages tap throws', () => {
    const s = setup();
    s.record(['event-bus']);
    s.timeline.tapPublish(() => {
      throw new Error('tap');
    });
    const delivered = mock();
    s.ea.subscribe('orders', delivered);
    expect(s.ea.publish('orders', { id: 1 })).toBe('published');
    expect(delivered).toHaveBeenCalledTimes(1);
    expect(s.rows().map((row) => [row.layer, row.title])).toEqual([['event-bus', 'orders']]);
  });
});

describe('timeline recorder: Aurelia 1 event rows', () => {
  function setupV1Events(options: { profiler?: TimelineDeps['profiler']; onError?: TimelineDeps['onError'] } = {}) {
    class V1Controller {
      constructor(public behavior: Record<string, string>, public view: { bindings: unknown[]; controllers: unknown[] }) {}
      bind() {}
      attached() {}
      detached() {}
      unbind() {}
    }
    class V1Listener {
      handler: (event: any) => unknown = () => 'handled';
      constructor(public target: any, public targetEvent: string, public delegationStrategy: number, public sourceExpression: any) {}
      handleEvent(event: any) {
        return this.callSource(event);
      }
      callSource(event: any) {
        return this.handler(event);
      }
    }
    class V1Call {
      constructor(public targetProperty: string, public sourceExpression: any) {}
      callSource() {
        return 'called';
      }
    }
    const expression = (text: string) => ({ toString: () => text });
    const s = setup({ version: 1, profiler: options.profiler, onError: options.onError });
    const plus = document.createElement('button');
    plus.className = 'plus';
    const trigger = new V1Listener(plus, 'click', 0, expression('increment()'));
    const delegate = new V1Listener(document.createElement('button'), 'click', 1, expression('increment()'));
    const call = new V1Call('onSave', expression('save()'));
    const counter = new V1Controller({ elementName: 'counter' }, { bindings: [trigger, call], controllers: [] });
    const app = new V1Controller({ elementName: 'app' }, { bindings: [delegate], controllers: [counter] });
    s.v1.aurelia = { root: app };
    s.ids.set(counter, 'aui-5');
    s.ids.set(app, 'aui-4');
    return { ...s, V1Listener, V1Call, trigger, delegate, call, counter, app, plus, original: V1Listener.prototype.handleEvent };
  }

  it('records all five layers on a v1 page', () => {
    const s = setup({ version: 1 });
    expect(s.record([...ALL, 'warnings'])).toEqual({ recording: true, layers: ['events', 'event-bus', 'navigation', 'errors', 'warnings'], bufferSize: 500 });
  });

  it('wraps the listener prototype found by shape once and leaves the call binding alone', () => {
    const s = setupV1Events();
    s.record();
    const wrapped = s.V1Listener.prototype.handleEvent;
    expect(wrapped).not.toBe(s.original);
    s.record(['events']);
    s.timeline.onTreeChanged();
    expect(s.V1Listener.prototype.handleEvent).toBe(wrapped);
    expect(Object.getOwnPropertySymbols(s.V1Call.prototype)).toEqual([]);
    expect(s.call.callSource()).toBe('called');
  });

  it('records a click with type, target, handler and owner component', () => {
    const s = setupV1Events();
    s.record(['events']);
    expect(s.trigger.handleEvent(click(s.plus))).toBe('handled');
    s.delegate.handleEvent(click());
    expect(s.rows().map((row) => [row.layer, row.title, row.detail?.handler, row.componentName, row.componentId])).toEqual([
      ['events', 'click', 'increment()', 'counter', 'aui-5'],
      ['events', 'click', 'increment()', 'app', 'aui-4'],
    ]);
    expect(s.rows()[0].detail!.target).toBe('button.plus');
  });

  it('hands over what a handler returned with its component, and none for a handler that a timer runs', () => {
    const s = setupV1Events();
    s.deps.onReturn = mock();
    s.timeline.causes(true);
    s.trigger.handler = () => 'saved';
    s.trigger.handleEvent(click(s.plus));
    s.trigger.callSource(click(s.plus));
    expect((s.deps.onReturn as any).mock.calls).toEqual([['saved', { componentId: 'aui-5', componentName: 'counter' }], ['saved', {}]]);
  });

  it('gives updates the click as cause without a recording', () => {
    const s = setupV1Events();
    s.timeline.causes(true);
    let inside: unknown;
    s.trigger.handler = () => (inside = s.timeline.updateCause());
    s.trigger.handleEvent(click(s.plus));
    expect(inside).toEqual({ label: 'click button.plus', event: 'click → increment()', componentId: 'aui-5', componentName: 'counter' });
    s.run();
    s.trigger.sourceExpression = { toString: () => "dispatch({product:item.product,amount:item.amount,type:'addLine'})" };
    s.trigger.handleEvent(click(s.plus));
    expect(inside).toMatchObject({ event: 'click → dispatch addLine' });
    expect(s.rows()).toEqual([]);
  });

  it('keeps the listener element as the row target for Reveal in Elements', () => {
    const s = setupV1Events();
    document.body.appendChild(s.plus);
    s.record(['events']);
    s.trigger.handleEvent(click(s.plus));
    expect(s.timeline.target(s.rows()[0].id) === s.plus).toBe(true);
    s.plus.remove();
  });

  it('cuts a long handler at 120 characters', () => {
    const s = setupV1Events();
    s.trigger.sourceExpression = { toString: () => 'x'.repeat(300) };
    s.record(['events']);
    s.trigger.handleEvent(click());
    expect(s.rows()[0].detail!.handler).toHaveLength(120);
  });

  it('records no component for a listener outside every view', () => {
    const s = setupV1Events();
    s.record(['events']);
    const stray = new s.V1Listener(document.createElement('div'), 'keyup', 0, { toString: () => 'go()' });
    stray.handleEvent({ type: 'keyup' });
    expect(s.rows()[0]).toMatchObject({ title: 'keyup', detail: { handler: 'go()' } });
    expect(s.rows()[0].componentName).toBeUndefined();
  });

  it('walks the tree once for a stray listener until the tree changes', () => {
    const s = setupV1Events();
    s.record(['events']);
    const stray = new s.V1Listener(document.createElement('div'), 'keyup', 0, { toString: () => 'go()' });
    const records = s.deps.getAppRecords;
    let walks = 0;
    s.deps.getAppRecords = () => (walks++, records());
    stray.handleEvent({ type: 'keyup' });
    stray.handleEvent({ type: 'keyup' });
    expect(walks).toBe(1);
    s.timeline.onTreeChanged();
    walks = 0;
    stray.handleEvent({ type: 'keyup' });
    expect(walks).toBe(1);
  });

  it('looks a missed listener up again after the next v1 attached', () => {
    const s = setupV1Events({ onError: mock() });
    s.app.view.controllers = [];
    s.record(['events']);
    s.trigger.handleEvent(click(s.plus));
    s.app.view.controllers = [s.counter];
    s.counter.attached();
    s.trigger.handleEvent(click(s.plus));
    expect(s.rows().map((row) => row.componentName ?? null)).toEqual([null, 'counter']);
  });

  it('finds the owner of a listener added after the first row', () => {
    const s = setupV1Events();
    s.record(['events']);
    s.trigger.handleEvent(click());
    const later = new s.V1Listener(document.createElement('a'), 'click', 0, { toString: () => 'open()' });
    s.counter.view.bindings.push(later);
    later.handleEvent(click());
    expect(s.rows()[1]).toMatchObject({ componentName: 'counter', detail: { handler: 'open()' } });
  });

  it('sets detail.error and rethrows the same error object', () => {
    const s = setupV1Events();
    s.record(['events']);
    const error = new Error('handler failed');
    s.trigger.handler = () => {
      throw error;
    };
    let thrown: unknown;
    try {
      s.trigger.handleEvent(click());
    } catch (e) {
      thrown = e;
    }
    expect(thrown === error).toBe(true);
    expect(s.rows()[0].detail!.error).toBe('handler failed');
  });

  it('hands a thrown error and the component of its handler over, also without a recording', () => {
    const s = setupV1Events();
    s.timeline.causes(true);
    s.trigger.handler = () => {
      throw 'boom';
    };
    expect(() => s.trigger.handleEvent(click())).toThrow('boom');
    expect(s.deps.onThrow).toHaveBeenCalledWith('boom', { componentId: 'aui-5', componentName: 'counter' });
  });

  it('passes calls through without reading the clock while recording is off', () => {
    const s = setupV1Events();
    s.record(['events']);
    s.timeline.configure({ recording: false });
    (s.deps.now as any).mockClear();
    for (let i = 0; i < 1000; i++) expect(s.trigger.handleEvent(click())).toBe('handled');
    expect(s.rows()).toHaveLength(0);
    expect(s.deps.now).not.toHaveBeenCalled();
  });

  it('emits an Events entry named after the owner on the Performance track', () => {
    const s = setupV1Events();
    s.timeline.configurePerformanceTrack({ enabled: true });
    s.trigger.handler = () => s.tick(4);
    expect(s.trigger.handleEvent(click(s.plus))).toBe(1004);
    expect(s.measures()).toEqual([
      expect.objectContaining({
        name: 'click → increment()',
        track: 'Events',
        start: 1000,
        end: 1004,
        properties: [['target', 'button.plus'], ['handler', 'increment()'], ['component', 'counter']],
      }),
    ]);
    expect(s.rows()).toHaveLength(0);
  });

  it('patches once a listener exists after a tree change', () => {
    const s = setupV1Events();
    s.counter.view.bindings = [];
    s.app.view.bindings = [];
    s.record(['events']);
    expect(s.V1Listener.prototype.handleEvent).toBe(s.original);
    s.counter.view.bindings = [s.trigger];
    s.timeline.onTreeChanged();
    expect(s.V1Listener.prototype.handleEvent).not.toBe(s.original);
  });

  it('names a profiled activity after the click on Aurelia 1', () => {
    let clock = 0;
    const profiler = createProfiler({ now: () => clock, setTimeout: () => 0, isV1: () => true, getInstanceId: () => 'aui-5', componentOf: () => null });
    const s = setupV1Events({ profiler });
    profiler.start();
    s.timeline.onTreeChanged();
    s.trigger.handler = () => profiler.update({}, clock++);
    s.trigger.handleEvent(click(s.plus));
    const [activity] = (profiler.stop() as ProfileSnapshotV3).activities;
    expect(activity.trigger).toEqual({ kind: 'event', text: 'click → increment()' });
    expect(s.rows()).toHaveLength(0);
  });
});

describe('timeline recorder: watched changes', () => {
  it('pushes one Change row while the events layer records', () => {
    const s = setup();
    s.record(['events']);
    s.timeline.recordChange(s.counter, 'value', 1, 2);
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0]).toMatchObject({
      layer: 'events',
      title: 'counter.value',
      componentId: 'aui-2',
      componentName: 'counter',
      detail: { change: 'watched', from: '1', to: '2' },
      payload: { oldValue: 1, newValue: 2 },
    });
  });

  it('adds no row while not recording or with events off', () => {
    const s = setup();
    s.timeline.recordChange(s.counter, 'value', 1, 2);
    s.record(['errors']);
    s.timeline.recordChange(s.counter, 'value', 1, 2);
    expect(s.rows()).toHaveLength(0);
    expect(s.deps.sanitize).not.toHaveBeenCalled();
  });

  it('records a change an agent watches without the events layer, with its stack, but only while recording', () => {
    const s = setup();
    s.timeline.recordChange(s.counter, 'value', 1, 2, undefined, { stack: 'at save' });
    expect(s.rows()).toHaveLength(0);
    s.record(['errors']);
    s.timeline.recordChange(s.counter, 'value', 1, 2, undefined, { stack: 'at save' });
    expect(s.rows().map((row) => [row.title, row.stack])).toEqual([['counter.value', 'at save']]);
  });

  it('keeps the place that wrote the value only when it is known', () => {
    const s = setup();
    s.record(['events']);
    const site = { url: 'http://x/app.ts', line: 101, column: 7 };
    s.timeline.recordChange(s.counter, 'value', 1, 2, site);
    s.timeline.recordChange(s.counter, 'value', 2, 3);
    expect(s.rows().map((row) => [row.site, 'stack' in row])).toEqual([[site, false], [undefined, false]]);
  });

  it('bounds a large value and cuts its preview', () => {
    const s = setup();
    const big = Array.from({ length: 10_000 }, (_, i) => i);
    const t = createTimeline({ ...s.deps, sanitize: (v) => sanitizeForTransport(v) });
    t.configure({ recording: true, layers: ['events'] });
    t.recordChange(s.counter, 'items', [], big);
    const row = (t.get() as TimelineSnapshot).rows[0];
    expect((row.payload as any).newValue.slice(0, 50)).toEqual(big.slice(0, 50));
    expect((row.payload as any).newValue[50]).toBe('[...9950 more]');
    expect(String(row.detail!.to).length).toBeLessThanOrEqual(60);
  });
});

describe('timeline recorder: plugin rows', () => {
  it('records a plugins row with the plugin label in its detail only while the layer records', () => {
    const s = setup();
    s.timeline.recordPlugin('Cart', { title: 'Item added', detail: { items: 3 }, duration: 2 });
    expect(s.timeline.recordsPlugins).toBe(false);
    s.record(['plugins']);
    expect(s.timeline.recordsPlugins).toBe(true);
    s.timeline.recordPlugin('Cart', { title: 'Item added', detail: { items: 3, list: [1, 2] }, duration: 2 });
    expect(s.rows().map(({ layer, title, detail, duration }) => ({ layer, title, detail, duration }))).toEqual([
      { layer: 'plugins', title: 'Item added', detail: { Plugin: 'Cart', items: 3, list: 'Array(2) [1, 2]' }, duration: 2 },
    ]);
    s.record(['events']);
    s.timeline.recordPlugin('Cart', { title: 'off' });
    expect(s.rows()).toHaveLength(1);
  });

  it('cuts titles at 200, drops bad durations and ignores rows without an object', () => {
    const s = setup();
    s.record(['plugins']);
    s.timeline.recordPlugin('Cart', { title: 'x'.repeat(300), duration: -1 });
    s.timeline.recordPlugin('Cart', 'nope');
    const [row] = s.rows();
    expect(s.rows()).toHaveLength(1);
    expect(row.title).toHaveLength(200);
    expect(row.duration).toBeUndefined();
  });
});

describe('timeline recorder: exclude rules', () => {
  const withRules = (rules: unknown[], options: Parameters<typeof setup>[0] = {}) => {
    const exclude = createExcludeRules();
    exclude.set(rules);
    return setup({ ...options, exclude });
  };

  it('Excluded event: an event rule keeps its rows out of the buffer and the dropped count', () => {
    const s = withRules([{ on: 'event', layer: 'events', title: 'click' }]);
    s.record(ALL, 50);
    for (let i = 0; i < 60; i++) s.binding.handleEvent(click(s.button));
    s.ea.publish('users:added');
    expect(s.rows().map((r) => r.title)).toEqual(['users:added']);
    expect((s.timeline.get() as TimelineSnapshot).dropped).toBe(0);
    expect(s.deps.emit).toHaveBeenCalledTimes(1);
  });

  it('Excluded component: a component rule drops that component rows on any layer', () => {
    const s = withRules([{ on: 'component', name: 'counter' }]);
    s.record();
    s.binding.handleEvent(click(s.button));
    s.ea.publish('users:added');
    expect(s.rows().map((r) => r.title)).toEqual(['users:added']);
  });

  it('Excluded row is no cause: a publish after an excluded click has no cause', () => {
    const s = withRules([{ on: 'event', layer: 'events', title: 'click' }]);
    s.record();
    s.binding.handler = () => s.ea.publish('users:added');
    expect(s.binding.handleEvent(click(s.button))).toBe('published');
    expect(s.rows().map((r) => [r.title, r.cause ?? null])).toEqual([['users:added', null]]);
  });

  it('Excluded handler keeps the publish cause for the writes after the publish', () => {
    const s = withRules([{ on: 'event', layer: 'events', title: 'click' }]);
    s.record();
    let after: unknown;
    s.binding.handler = () => {
      s.ea.publish('saved');
      after = s.timeline.cause();
    };
    s.binding.handleEvent(click(s.button));
    expect(after).toEqual({ rowId: s.rows()[0].id, label: 'publish saved' });
  });

  it('keeps a repeated excluded warning out of the buffer', () => {
    const s = withRules([{ on: 'event', layer: 'warnings', title: 'AUR0001' }]);
    s.record(['warnings']);
    s.timeline.recordWarning('AUR0001', () => '');
    s.timeline.recordWarning('AUR0001', () => '');
    expect(s.rows()).toEqual([]);
    expect(s.deps.emit).not.toHaveBeenCalled();
  });

  it('excludes Aurelia 1 rows pushed through the shared push', () => {
    const s = withRules([{ on: 'event', layer: 'navigation', title: 'pushState' }], { version: 1 });
    s.record();
    s.win.history.pushState({}, '', '/next');
    s.run();
    expect(s.rows()).toEqual([]);
  });
});

describe('timeline recorder: warning owners', () => {
  const warnIn = (target: object, text = '[DEV:aurelia] x', after?: () => unknown) => (s: ReturnType<typeof setup>) =>
    Object.defineProperty(target, 'result', { configurable: true, get: () => (after?.(), s.timeline.recordWarning(text, () => '')) });
  const owners = (s: ReturnType<typeof setup>) => s.rows().map((r) => [r.title, r.componentName ?? null, r.componentId ?? null, r.count]);

  it('Warning inside a lifecycle hook: names the activating element and the outer one again after a nested activate', () => {
    const s = setup();
    s.record(['warnings']);
    warnIn(s.counter)(s);
    warnIn(s.root, '[DEV:aurelia] y', () => s.counter.activate())(s);
    s.root.activate();
    expect(owners(s)).toEqual([['x', 'counter', 'aui-2', 1], ['y', 'app', 'aui-1', 1]]);
  });

  it('owner(): the element whose lifecycle runs, nothing outside one', () => {
    const s = setup({ onError: () => undefined });
    s.timeline.onTreeChanged();
    let seen: unknown;
    Object.defineProperty(s.counter, 'result', { configurable: true, get: () => (seen = s.timeline.owner()) });
    s.counter.activate();
    expect(seen).toEqual({ componentId: 'aui-2', componentName: 'counter' });
    expect(s.timeline.owner()).toEqual({});
  });

  it('Counts per component: sums repeats of a component and leaves out warnings with no component', () => {
    const s = setup();
    s.record(['warnings']);
    warnIn(s.counter)(s);
    s.counter.activate();
    s.counter.activate();
    s.timeline.recordWarning('stray', () => '');
    expect(s.timeline.warningCounts()).toEqual({ 'aui-2': 2 });
  });

  it('Cleared with the Timeline: answers no counts', () => {
    const s = setup();
    s.record(['warnings']);
    warnIn(s.counter)(s);
    s.counter.activate();
    s.timeline.clear();
    expect(s.timeline.warningCounts()).toEqual({});
  });

  it('Warning after an awaited hook: has no component', async () => {
    const s = setup();
    s.record(['warnings']);
    Object.defineProperty(s.counter, 'result', { get: () => Promise.resolve().then(() => s.timeline.recordWarning('x', () => '')) });
    await s.counter.activate();
    expect(owners(s)).toEqual([['x', null, null, 1]]);
  });

  it('Warning from a click handler: names the owner of the recorded handler', () => {
    const s = setup();
    s.record(['events', 'warnings']);
    s.binding.handler = () => s.timeline.recordWarning('x', () => '');
    s.binding.handleEvent(click(s.button));
    s.timeline.recordWarning('z', () => '');
    expect(s.rows().filter((r) => r.layer === 'warnings').map((r) => [r.title, r.componentName ?? null])).toEqual([['x', 'counter'], ['z', null]]);
  });

  it('names the handler owner while only warnings record, and an event row of an unknown owner stays without one', () => {
    const s = setup();
    s.record(['warnings']);
    s.binding.handler = () => s.timeline.recordWarning('x', () => '');
    s.binding.handleEvent(click(s.button));
    expect(owners(s)).toEqual([['x', 'counter', 'aui-2', 1]]);
    s.record(['events', 'warnings']);
    const stray = new s.ListenerBinding(s.button);
    s.binding.handler = () => stray.handleEvent(click(s.button));
    s.binding.handleEvent(click(s.button));
    expect(s.rows().filter((r) => r.layer === 'events').map((r) => r.componentName ?? null)).toEqual(['counter', null]);
  });

  it('keeps the publish cause of an unrecorded handler while only bus and warnings record', () => {
    const s = setup();
    s.record(['event-bus', 'warnings']);
    s.binding.handler = () => s.ea.publish('saved');
    s.binding.handleEvent(click(s.button));
    expect(s.timeline.cause()).toEqual({ rowId: s.rows()[0].id, label: 'publish saved' });
  });

  it('keeps the publish cause after the publish in an unrecorded handler while the track is on', () => {
    const s = setup();
    s.record(['event-bus']);
    s.timeline.configurePerformanceTrack({ enabled: true });
    let after: unknown;
    s.binding.handler = () => {
      s.ea.publish('saved');
      after = s.timeline.cause();
    };
    s.binding.handleEvent(click(s.button));
    expect(after).toEqual({ rowId: s.rows()[0].id, label: 'publish saved' });
  });

  it('Repeat from another component: keeps the component of the first row', () => {
    const s = setup();
    s.record(['warnings']);
    warnIn(s.counter)(s);
    warnIn(s.root)(s);
    s.counter.activate();
    s.root.activate();
    expect(owners(s)).toEqual([['x', 'counter', 'aui-2', 2]]);
  });

  it('Excluded component: a component rule keeps its warnings out', () => {
    const exclude = createExcludeRules();
    exclude.set([{ on: 'component', name: 'counter' }]);
    const s = setup({ exclude });
    s.record(['warnings']);
    warnIn(s.counter)(s);
    s.counter.activate();
    expect(s.rows()).toEqual([]);
  });

  it('Aurelia 1: names the custom element whose bind is running', () => {
    const s = setup({ version: 1 });
    const V1Controller = class {
      constructor(public behavior: Record<string, string>, public viewModel: any = {}) {}
      bind() {
        return this.viewModel.bind?.();
      }
      attached() {}
      detached() {}
      unbind() {}
    };
    s.v1.aurelia = { root: new V1Controller({ elementName: 'app' }) };
    const detail = new V1Controller({ elementName: 'user-detail' }, { bind: () => s.timeline.recordWarning('x', () => '') });
    const attr = new V1Controller({ attributeName: 'focus' }, { bind: () => s.timeline.recordWarning('y', () => '') });
    s.ids.set(detail, 'aui-7');
    s.record(['warnings']);
    detail.bind();
    attr.bind();
    expect(owners(s)).toEqual([['x', 'user-detail', 'aui-7', 1], ['y', null, null, 1]]);
  });
});

describe('timeline recorder: page load caught live', () => {
  const path = (p: string) => ({ toPath: () => p });

  it('Slow load while recording: the first navigation before the app started is the page load row, and no Navigating row', () => {
    const s = setup();
    s.deps.loading = () => true;
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: path('old-users'), trigger: 'api' });
    s.tick(5);
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: path('old-users'), finalInstructions: path('users/1'), trigger: 'api' });
    expect(s.rows().map((row) => row.title)).toEqual(['Page loaded at /old-users → /users/1']);
    expect(s.rows()[0].detail).toMatchObject({ trigger: 'page load', redirectedFrom: '/old-users', path: '/users/1' });
    expect(s.rows()[0].duration).toBe(5);
  });

  it('Navigation after start: a later navigation keeps Navigated to, and the pre-hook page load adds no second row', () => {
    let load: PageLoad | undefined;
    const s = setup();
    s.deps.loading = () => !load;
    s.deps.pageLoad = () => load;
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: path('users/1') });
    load = { requestedUrl: 'http://x/users/1', finalUrl: 'http://x/users/1', t: 7 };
    s.timeline.onTreeChanged();
    s.ea.publish('au:router:navigation-end', { id: 2, instructions: path('about') });
    expect(s.rows().map((row) => row.title)).toEqual(['Page loaded at /users/1', 'Navigated to /about']);
  });

  it('keeps waiting for the page load end after a cancelled first navigation', () => {
    const s = setup();
    s.deps.loading = () => true;
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-cancel', { id: 1, instructions: path('admin') });
    s.ea.publish('au:router:navigation-end', { id: 2, instructions: path('login') });
    expect(s.rows().map((row) => row.title)).toEqual(['Navigation to /admin cancelled', 'Page loaded at /login']);
  });

  it('titles a navigation as before when the hook has no pre-hook to tell the app has not started', () => {
    const s = setup();
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: path('users/1') });
    expect(s.rows().map((row) => row.title)).toEqual(['Navigated to /users/1']);
  });

  it('treats the app as still starting only while the pre-hook saw no start and the page is loading or young', () => {
    const loading = { readyState: 'interactive' };
    const complete = { readyState: 'complete' };
    expect(pageStillLoading(undefined, loading, 0)).toBe(false);
    expect(pageStillLoading({ pageLoad: { requestedUrl: 'a', finalUrl: 'a', t: 1 } }, loading, 0)).toBe(false);
    expect(pageStillLoading({}, loading, 30_000)).toBe(true);
    expect(pageStillLoading({}, loading, 60_000)).toBe(false);
    expect(pageStillLoading({}, complete, 2_000)).toBe(true);
    expect(pageStillLoading({}, complete, 60_000)).toBe(false);
  });

  it('App started without au-started: a navigation a minute after the page loaded keeps Navigated to', () => {
    const s = setup();
    s.deps.loading = () => pageStillLoading({}, { readyState: 'complete' }, 60_000);
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: path('about'), trigger: 'api' });
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: path('about'), trigger: 'api' });
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /about', 'Navigated to /about']);
  });

  it('Page still loading after a minute: a navigation keeps Navigated to and adds no page load row', () => {
    const s = setup();
    s.deps.loading = () => pageStillLoading({}, { readyState: 'interactive' }, 61_000);
    s.record(['navigation']);
    s.ea.publish('au:router:navigation-start', { id: 1, instructions: path('about'), trigger: 'api' });
    s.ea.publish('au:router:navigation-end', { id: 1, instructions: path('about'), trigger: 'api' });
    expect(s.rows().map((row) => row.title)).toEqual(['Navigating to /about', 'Navigated to /about']);
  });

  it('Slow load while recording on Aurelia 1: the first router navigation is the page load row', () => {
    const s = setupV1Router();
    s.deps.loading = () => true;
    s.record(['navigation']);
    s.navigate('old-users', 'success', s.instruction('users/1', s.userDetail));
    expect(s.rows().map((row) => row.title)).toEqual(['Page loaded at /old-users → /users/1']);
    expect(s.rows()[0]).toMatchObject({ componentName: 'user-detail', detail: { trigger: 'page load' } });
  });
});
