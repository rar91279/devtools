import { describe, it, expect, mock } from 'bun:test';
import { createProfiler, MAX_ACTIVITIES, MAX_SPANS } from '@/hook/profiler';
import type { ProfileSnapshotV3, ProfilingStatus, WaterfallSpan } from '@/shared/types';
import type { RequestPage } from '@/hook/requests';
import { stillWaiting } from '@/shared/profile';

const resolver = (instance: unknown) => ({ $isResolver: true, _strategy: 0, _state: instance });
const containerWith = (entries: Record<string, unknown>) => ({
  map: new Map<unknown, unknown>([[{ friendlyName: 'IContainer' }, resolver({})], ...Object.entries(entries).map(([name, instance]) => [{ friendlyName: name }, resolver(instance)] as [unknown, unknown])]),
});

function setup(opts: { v1?: boolean; describeBinding?: (binding: object) => { expression: string; target?: string } } = {}) {
  let t = 100;
  let timers: Array<{ at: number; fn: () => void }> = [];
  class Controller {
    // the kernel's order: compile sets $controller, so hydrating runs without it
    static $el(_container: unknown, viewModel: any) {
      const controller = new Controller('customElement', viewModel.constructor.name.toLowerCase(), null, viewModel);
      delete viewModel.$controller;
      viewModel.hydrating?.(controller);
      viewModel.$controller = controller;
      viewModel.hydrated?.(controller);
      viewModel.created?.(controller);
      return controller;
    }
    definition: { name: string };
    container: unknown = null;
    constructor(public vmKind: string, name: string, public parent: Controller | null = null, public viewModel: any = {}) {
      this.definition = { name };
      viewModel.$controller = this;
    }
  }
  class TemplateCompiler {
    compile(definition: { name: string }) {
      t += 2;
      return definition;
    }
  }
  class Rendering {
    render(controller: Controller) {
      t += 1;
      return controller;
    }
  }
  const compiler = new TemplateCompiler();
  const rendering = new Rendering();
  const app = new Controller('customElement', 'app');
  app.container = containerWith({ ITemplateCompiler: compiler, IRendering: rendering });
  const counter = new Controller('customElement', 'counter', new Controller('synthetic', '', app));
  const ids = new Map<unknown, string>([[app, 'aui-1'], [counter, 'aui-2']]);
  let nextId = 3;
  const binding = {};
  const appBinding = {};
  const onChange = mock((_on: boolean) => {});
  const now = mock(() => t);
  const setTimeoutMock = mock((fn: () => void, ms: number) => timers.push({ at: t + ms, fn }));
  const profiler = createProfiler({
    now,
    timeOrigin: 5000,
    setTimeout: setTimeoutMock,
    isV1: () => !!opts.v1,
    getInstanceId: (c) => ids.get(c) ?? (ids.set(c, `aui-${nextId++}`), ids.get(c)!),
    componentOf: (b) => (b === binding || 'expr' in b ? counter : b === appBinding ? app : null),
    roots: () => [app],
    onChange,
    describeBinding: opts.describeBinding,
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
  const activate = (c: Controller, body: () => unknown = () => (t += 1)) => {
    const span = profiler.enter('activate', 'activate', c);
    let result: unknown;
    try {
      result = body();
    } catch (error) {
      profiler.fail(span, error);
      throw error;
    }
    return profiler.leave(span, result);
  };
  const stop = () => profiler.stop() as ProfileSnapshotV3;
  const spans = (snap: ProfileSnapshotV3, index = 0) => snap.activities[index].spans;
  return {
    profiler, app, counter, binding, appBinding, advance, activate, stop, spans, now, onChange, Controller, TemplateCompiler, Rendering, compiler, rendering,
    tick: (ms: number) => (t += ms),
    timers: () => timers.length,
  };
}

const deferred = () => {
  let resolve!: (v?: unknown) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise((res, rej) => ((resolve = res), (reject = rej)));
  return { promise, resolve, reject };
};
const flush = () => new Promise((r) => setTimeout(r, 0));
const byLabel = (spans: WaterfallSpan[], label: string) => spans.find((s) => s.label === label)!;

describe('profiler hook contract v3', () => {
  it('records one activate span in one activity between start and stop', () => {
    const s = setup();
    expect(s.profiler.start()).toEqual({ recording: true, activities: 0, spans: 0, truncated: false });
    expect(s.onChange).toHaveBeenCalledWith(true);
    s.activate(s.counter, () => s.tick(3));
    const snap = s.stop();
    expect(snap).toMatchObject({ version: 3, timeOrigin: 5000, startedAt: 100, truncated: false, otherRequests: [] });
    expect(snap.activities).toHaveLength(1);
    expect(snap.activities[0]).toMatchObject({ index: 0, start: 100, trigger: { kind: 'activation', text: 'counter activate' } });
    expect(s.spans(snap)).toEqual([{ id: 1, parent: null, kind: 'activate', label: 'activate', componentId: 'aui-2', name: 'counter', start: 100, end: 103 }]);
    expect(s.onChange).toHaveBeenLastCalledWith(false);
    expect(s.profiler.status()).toEqual({ recording: false, activities: 0, spans: 0, truncated: false });
  });

  it('records on Aurelia 1', () => {
    const s = setup({ v1: true });
    expect(s.profiler.start()).toEqual({ recording: true, activities: 0, spans: 0, truncated: false });
    expect(s.profiler.on).toBe(true);
  });

  it('reports not recording on stop without a recording', () => {
    expect(setup().profiler.stop()).toEqual({ error: 'not recording' });
  });
});

describe('profiler activities', () => {
  it('makes two activities from two clicks 500 ms apart', () => {
    const s = setup();
    s.profiler.start();
    s.profiler.event('click', 'increment()');
    s.profiler.update(s.binding, s.profiler.begin());
    s.advance(500);
    s.profiler.event('click', 'increment()');
    s.profiler.update(s.binding, s.profiler.begin());
    const snap = s.stop();
    expect(snap.activities.map((a) => [a.index, a.trigger.text])).toEqual([[0, 'click → increment()'], [1, 'click → increment()']]);
    expect(snap.activities[0].end).toBeLessThanOrEqual(snap.activities[1].start);
  });

  it('lists the handlers of an activity with their starts, at most 100, and only while recording', () => {
    const s = setup();
    s.profiler.event('click', 'early()');
    expect(s.now).not.toHaveBeenCalled();
    s.profiler.start();
    s.profiler.event('click', 'increment()');
    s.tick(60);
    s.profiler.event('click', 'slowClick()');
    s.profiler.update(s.binding, s.profiler.begin());
    s.advance(500);
    s.profiler.update(s.binding, s.profiler.begin());
    s.advance(500);
    for (let i = 0; i < 150; i++) s.profiler.event('mousemove', `track(${i})`);
    s.profiler.update(s.binding, s.profiler.begin());
    const [clicks, update, moves] = s.stop().activities;
    s.profiler.event('click', 'late()');
    expect(clicks.events).toEqual([{ start: 100, text: 'click → increment()' }, { start: 160, text: 'click → slowClick()' }]);
    expect('events' in update).toBe(false);
    expect(moves.events).toHaveLength(100);
    expect(moves.events![99].text).toBe('mousemove → track(99)');
  });

  it('names an activity after the action a template dispatches', () => {
    const s = setup();
    s.profiler.start();
    s.profiler.event('click', "dispatch({ type: 'increment' })");
    s.profiler.update(s.binding, s.profiler.begin());
    const [activity] = s.stop().activities;
    expect([activity.trigger, activity.events![0].text]).toEqual([{ kind: 'event', text: 'click → dispatch increment' }, 'click → dispatch increment']);
  });

  it('lists a handler that ran in an activity something else opened', () => {
    const s = setup();
    s.profiler.start();
    s.profiler.update(s.binding, s.profiler.begin());
    s.tick(20);
    s.profiler.event('click', 'increment()');
    expect(s.stop().activities[0]).toMatchObject({ trigger: { kind: 'updates' }, events: [{ start: 120, text: 'click → increment()' }] });
  });

  it('runs no timer while no activity is open', () => {
    const s = setup();
    s.profiler.start();
    expect(s.timers()).toBe(0);
    s.activate(s.counter);
    expect(s.timers()).toBe(1);
    s.advance(1000);
    expect(s.timers()).toBe(0);
  });

  it('keeps one activity open while a span waits', async () => {
    const s = setup();
    s.profiler.start();
    const wait = deferred();
    s.activate(s.counter, () => wait.promise);
    s.advance(300);
    wait.resolve();
    await flush();
    s.activate(s.app);
    const snap = s.stop();
    expect(snap.activities).toHaveLength(1);
    expect(s.spans(snap).map((x) => x.name)).toEqual(['counter', 'app']);
    expect(byLabel(s.spans(snap), 'activate')).toMatchObject({ start: 100, end: 400, waiting: 300 });
  });

  it('ends a row that still waits at Stop there, so it can be told from a finished one', async () => {
    const s = setup();
    const done = deferred();
    s.profiler.start();
    s.profiler.navigation('navigation-start', 1, '/users/1');
    s.activate(s.app, () => done.promise);
    s.tick(20);
    done.resolve();
    await flush();
    s.activate(s.counter, () => (s.tick(5), new Promise(() => {})));
    s.tick(500);
    const snap = s.stop();
    expect(snap.stoppedAt).toBe(625);
    expect(s.spans(snap).map((span) => [span.name ?? span.label, span.end, stillWaiting(span, snap.stoppedAt)])).toEqual([['/users/1', 625, true], ['app', 120, false], ['counter', 625, true]]);
  });

  it('knows a row that waited at the limit from one that ran then, also when they ended before the profile was read', async () => {
    const s = setup();
    const waits = deferred();
    s.profiler.start();
    s.activate(s.counter, () => waits.promise);
    s.tick(10);
    s.activate(s.app, () => {
      for (let i = 0; i < MAX_SPANS; i++) s.activate(s.counter, () => 0);
      return s.tick(30);
    });
    s.tick(50);
    waits.resolve();
    await flush();
    const snap = s.stop();
    const [waited, ran] = s.spans(snap);
    expect([snap.stoppedAt, waited.end, ran.end]).toEqual([110, 190, 140]);
    expect([waited, ran].map((span) => stillWaiting(span, snap.stoppedAt))).toEqual([true, false]);
  });

  it('cuts an activity at 30 s', () => {
    const s = setup();
    s.profiler.start();
    s.activate(s.counter, () => new Promise(() => {}));
    s.advance(31000);
    s.activate(s.app);
    const snap = s.stop();
    expect(snap.activities).toHaveLength(2);
    expect(snap.activities[0].cut).toBe(true);
    expect(snap.activities[1].cut).toBeUndefined();
  });

  it('names an activity after a navigation and drops an event that recorded nothing', () => {
    const s = setup();
    s.profiler.start();
    s.profiler.event('mousemove', 'track()');
    s.advance(200);
    s.profiler.navigation('navigation-start', 1, '/users/1');
    s.profiler.navigation('navigation-end', 1, '/users/1');
    const snap = s.stop();
    expect(snap.activities.map((a) => a.trigger)).toEqual([{ kind: 'navigation', text: 'Navigation to /users/1' }]);
    expect(snap.activities[0].index).toBe(0);
  });

  it('renames an activity opened by a compile after the activation that follows it', () => {
    const s = setup();
    s.profiler.start();
    s.compiler.compile({ name: 'app' });
    s.activate(s.app);
    s.profiler.navigation('navigation-start', 1, '/');
    expect(s.stop().activities.map((a) => a.trigger)).toEqual([{ kind: 'activation', text: 'app activate' }]);
  });

  it('names an activity of plain updates Updates', () => {
    const s = setup();
    s.profiler.start();
    s.profiler.update(s.binding, s.profiler.begin());
    expect(s.stop().activities[0].trigger).toEqual({ kind: 'updates', text: 'Updates' });
  });
});

describe('profiler spans', () => {
  it('records a waiting binding hook inside its activate span', async () => {
    const s = setup();
    class Counter {
      wait = deferred();
      binding() {
        return this.wait.promise;
      }
    }
    const vm = new Counter();
    const controller = new s.Controller('customElement', 'counter', s.app, vm);
    s.profiler.start();
    const result = s.activate(controller, () => vm.binding());
    s.tick(30);
    vm.wait.resolve();
    await result;
    await flush();
    const spans = s.spans(s.stop());
    const activate = byLabel(spans, 'activate');
    expect(byLabel(spans, 'binding')).toMatchObject({ kind: 'hook', parent: activate.id, name: 'counter', waiting: 30, start: 100, end: 130 });
    expect(Counter.prototype.binding.name).toBe('binding');
  });

  it('records an inherited hook under the child name and restores the base', () => {
    const s = setup();
    class Base {
      binding() {}
    }
    class Child extends Base {}
    const original = Base.prototype.binding;
    const vm = new Child();
    const controller = new s.Controller('customElement', 'child', s.app, vm);
    s.profiler.start();
    s.activate(controller, () => vm.binding());
    expect(Base.prototype.binding).not.toBe(original);
    const spans = s.spans(s.stop());
    expect(byLabel(spans, 'binding')).toMatchObject({ kind: 'hook', name: 'child' });
    expect(Base.prototype.binding).toBe(original);
  });

  it('passes a hook rejection through and records the span with the error', async () => {
    const s = setup();
    class Failing {
      attaching() {
        return Promise.reject(new Error('nope'));
      }
    }
    const vm = new Failing();
    const controller = new s.Controller('customElement', 'failing', s.app, vm);
    s.profiler.start();
    let caught: unknown;
    s.activate(controller, () => (vm.attaching() as Promise<unknown>).catch((e) => (caught = e)));
    await flush();
    expect((caught as Error).message).toBe('nope');
    expect(byLabel(s.spans(s.stop()), 'attaching')).toMatchObject({ kind: 'hook', error: 'nope' });
  });

  it('passes an activate rejection through and records the span', async () => {
    const s = setup();
    s.profiler.start();
    const result = s.activate(s.counter, () => Promise.reject(new Error('fail'))) as Promise<unknown>;
    await expect(result).rejects.toThrow('fail');
    await flush();
    expect(s.spans(s.stop())[0]).toMatchObject({ kind: 'activate', name: 'counter', error: 'fail' });
  });

  it('records a router hook under the open navigation', () => {
    const s = setup();
    class UserDetail {
      loading() {}
    }
    const vm = new UserDetail();
    s.profiler.start();
    s.Controller.$el(null, vm);
    s.profiler.navigation('navigation-start', 7, '/users/1');
    vm.loading();
    s.profiler.navigation('navigation-end', 7, '/users/1');
    const spans = s.spans(s.stop());
    const nav = byLabel(spans, '/users/1');
    expect(nav).toMatchObject({ kind: 'navigation', parent: null });
    expect(byLabel(spans, 'loading')).toMatchObject({ kind: 'router-hook', parent: nav.id, name: 'userdetail' });
  });

  it('ends a cancelled or failed navigation and marks it', () => {
    const s = setup();
    s.profiler.start();
    s.profiler.navigation('navigation-start', 1, '/a');
    s.tick(4);
    s.profiler.navigation('navigation-cancel', 1, '/a');
    s.profiler.navigation('navigation-start', 2, '/b');
    s.profiler.navigation('navigation-error', 2, '/b', new Error('broken'));
    const spans = s.spans(s.stop());
    expect(byLabel(spans, '/a')).toMatchObject({ start: 100, end: 104, error: 'cancelled' });
    expect(byLabel(spans, '/b')).toMatchObject({ error: 'broken' });
  });

  it('records one compile span per compiled definition and render spans for custom elements only', () => {
    const s = setup();
    const original = { compile: s.TemplateCompiler.prototype.compile, render: s.Rendering.prototype.render };
    s.profiler.start();
    s.compiler.compile({ name: 'fresh-element' });
    s.rendering.render(new s.Controller('customElement', 'fresh-element'));
    s.rendering.render(new s.Controller('customElement', 'fresh-element'));
    s.rendering.render(new s.Controller('synthetic', ''));
    const spans = s.spans(s.stop());
    expect(spans.map((x) => [x.kind, x.label])).toEqual([
      ['compile', 'fresh-element template compiled'],
      ['render', 'fresh-element rendered'],
      ['render', 'fresh-element rendered'],
    ]);
    expect(spans[0]).toMatchObject({ start: 100, end: 102 });
    expect(s.TemplateCompiler.prototype.compile).toBe(original.compile);
    expect(s.Rendering.prototype.render).toBe(original.render);
  });

  it('sums updates per component in one update span', () => {
    const s = setup();
    s.profiler.start();
    let start = s.profiler.begin();
    s.tick(2);
    s.profiler.update(s.binding, start);
    start = s.profiler.begin();
    s.tick(1);
    s.profiler.update(s.binding, start);
    s.profiler.update({}, s.profiler.begin());
    expect(s.spans(s.stop())).toEqual([{ id: 1, parent: null, kind: 'update', label: 'updates', componentId: 'aui-2', name: 'counter', start: 100, end: 103, count: 2 }]);
  });
});

describe('profiler creation steps', () => {
  class Kernel {
    parent = null;
    map = new Map<unknown, unknown>();
    invoke(Type: new () => object) {
      return new Type();
    }
  }
  const withKernel = (s: ReturnType<typeof setup>) => {
    const kernel = new Kernel();
    s.app.container = Object.assign(kernel, s.app.container);
    return kernel;
  };

  it('times the constructor, hydrating, hydrated and created with the component id, before binding', () => {
    const s = setup();
    class Card {
      constructor() {
        s.tick(4);
      }
      hydrating() {
        s.tick(1);
      }
      hydrated() {
        s.tick(2);
      }
      created() {
        s.tick(3);
      }
      binding() {}
    }
    const kernel = withKernel(s);
    s.profiler.start();
    const vm = kernel.invoke(Card) as Card;
    const controller = s.Controller.$el(null, vm);
    s.activate(controller, () => vm.binding());
    const snap = s.stop();
    expect(snap.activities).toHaveLength(1);
    expect(snap.activities[0]).toMatchObject({ start: 100, trigger: { text: 'card activate' } });
    const spans = s.spans(snap);
    expect(spans.map((span) => [span.label, span.start, span.end])).toEqual([['constructor', 100, 104], ['hydrating', 104, 105], ['hydrated', 105, 107], ['created', 107, 110], ['activate', 110, 110], ['binding', 110, 110]]);
    expect(new Set(spans.map((span) => span.componentId))).toEqual(new Set(['aui-3']));
    expect(spans.every((span) => span.name === 'card')).toBe(true);
  });

  it('records no constructor without a measurable time, for a service, or long before its component', () => {
    const s = setup();
    class Fast {}
    class Service {
      constructor() {
        s.tick(5);
      }
    }
    const kernel = withKernel(s);
    s.profiler.start();
    s.Controller.$el(null, kernel.invoke(Fast));
    const early = kernel.invoke(Service);
    s.advance(500);
    s.Controller.$el(null, early);
    expect(s.stop().activities).toEqual([]);
  });

  it('keeps the wait of an async hydrating and the error of a throwing created', async () => {
    const s = setup();
    const gate = deferred();
    class Slow {
      hydrating() {
        return gate.promise;
      }
      created() {
        throw new Error('created broke');
      }
    }
    s.profiler.start();
    expect(() => s.Controller.$el(null, new Slow())).toThrow('created broke');
    s.tick(30);
    gate.resolve();
    await flush();
    const spans = s.spans(s.stop());
    expect(byLabel(spans, 'hydrating')).toMatchObject({ waiting: 30, name: 'slow' });
    expect(byLabel(spans, 'created')).toMatchObject({ error: 'created broke' });
  });

  it('times created of a root adopted while it hydrates', () => {
    const s = setup();
    class Root {
      created() {
        s.tick(2);
      }
    }
    const vm = new Root();
    const root = new s.Controller('customElement', 'root', null, vm);
    s.profiler.start();
    s.profiler.adopt(root);
    vm.created();
    expect(s.spans(s.stop())).toMatchObject([{ label: 'created', name: 'root', start: 100, end: 102 }]);
  });

  it('gives the class and the container their own methods back on stop', () => {
    const s = setup();
    class Card {
      hydrating() {}
      hydrated() {}
      created() {}
    }
    const own = [Card.prototype.hydrating, Card.prototype.hydrated, Card.prototype.created, Kernel.prototype.invoke];
    const now = () => [Card.prototype.hydrating, Card.prototype.hydrated, Card.prototype.created, Kernel.prototype.invoke];
    const kernel = withKernel(s);
    s.profiler.start();
    s.Controller.$el(null, kernel.invoke(Card));
    expect(now().some((fn, i) => fn === own[i])).toBe(false);
    s.stop();
    expect(now()).toEqual(own);
  });
});

describe('profiler binding stats', () => {
  it('lists the ten longest bindings of a component and counts the rest', () => {
    const bindings = Array.from({ length: 12 }, (_, i) => ({ expr: `b${i}` }));
    const s = setup({ describeBinding: (b: any) => (b.expr === 'b0' ? { expression: b.expr } : { expression: b.expr, target: 'textContent' }) });
    s.profiler.start();
    bindings.forEach((b, i) => {
      for (let n = 0; n <= i % 2; n++) {
        const start = s.profiler.begin();
        s.tick(i + 1);
        s.profiler.update(b, start);
      }
    });
    const span = s.spans(s.stop()).find((x) => x.kind === 'update')!;
    expect(span.bindings!.map((b) => b.expression)).toEqual(['b11', 'b9', 'b7', 'b5', 'b10', 'b8', 'b3', 'b6', 'b4', 'b1']);
    expect(span.bindings![0]).toEqual({ expression: 'b11', target: 'textContent', count: 2, time: 24 });
    expect(span.moreBindings).toBe(2);
  });

  it('keeps no binding list when nothing describes bindings', () => {
    const s = setup();
    s.profiler.start();
    s.profiler.update(s.binding, s.profiler.begin());
    const span = s.spans(s.stop())[0];
    expect(span.bindings).toBeUndefined();
    expect(span.moreBindings).toBeUndefined();
  });
});

describe('profiler own update time', () => {
  const updateFor = (s: ReturnType<typeof setup>, binding: object, ms: number) => {
    const start = s.profiler.begin();
    s.tick(ms);
    s.profiler.update(binding, start);
  };

  it('gives an activation span the update time of its own bindings that ran inside it', () => {
    const s = setup();
    s.profiler.start();
    s.activate(s.counter, () => {
      s.tick(1);
      updateFor(s, s.binding, 5);
    });
    const spans = s.spans(s.stop());
    expect(spans.find((span) => span.kind === 'activate')).toMatchObject({ ownUpdates: 5, start: 100, end: 106 });
    expect(spans.find((span) => span.kind === 'update')).toMatchObject({ componentId: 'aui-2', start: 101, end: 106 });
  });

  it('gives a hook span the update time of its own bindings, as an Aurelia 1 bind does', () => {
    const s = setup({ v1: true });
    s.profiler.start();
    s.profiler.run('hook', 'bind', s.counter, () => updateFor(s, s.binding, 4), null, []);
    expect(s.spans(s.stop()).find((span) => span.kind === 'hook')).toMatchObject({ label: 'bind', ownUpdates: 4 });
  });

  it('leaves the updates of a child component inside the parent activation with the child', () => {
    const s = setup();
    s.profiler.start();
    s.activate(s.app, () => {
      updateFor(s, s.binding, 3);
      updateFor(s, s.appBinding, 2);
    });
    const spans = s.spans(s.stop());
    expect(spans.find((span) => span.kind === 'activate')).toMatchObject({ componentId: 'aui-1', ownUpdates: 2 });
    expect(spans.find((span) => span.kind === 'update' && span.componentId === 'aui-2')).toMatchObject({ start: 100, end: 103 });
  });

  it('adds no ownUpdates to a span without own updates or to updates outside every span', () => {
    const s = setup();
    s.profiler.start();
    s.activate(s.counter);
    updateFor(s, s.binding, 2);
    for (const span of s.spans(s.stop())) expect(span).not.toHaveProperty('ownUpdates');
  });
});

describe('profiler owner stack', () => {
  it('names the running span during a wrapped call and is empty after it returns or throws', () => {
    const s = setup();
    class Widget {
      seen: unknown;
      attached() {
        this.seen = s.profiler.owner();
      }
      detaching() {
        throw new Error('boom');
      }
    }
    const vm = new Widget();
    const controller = new s.Controller('customElement', 'widget', s.app, vm);
    s.profiler.start();
    s.activate(controller, () => vm.attached());
    expect(s.profiler.owner()).toBeUndefined();
    expect(() => vm.detaching()).toThrow('boom');
    expect(s.profiler.owner()).toBeUndefined();
    const spans = s.spans(s.stop());
    expect(vm.seen).toEqual({ spanId: byLabel(spans, 'attached').id });
    expect(byLabel(spans, 'detaching')).toMatchObject({ error: 'boom' });
  });
});

describe('profiler cost and restore', () => {
  it('reads no clock, stores nothing and wraps nothing while off', () => {
    const s = setup();
    class Plain {
      binding() {}
    }
    const original = Plain.prototype.binding;
    for (let i = 0; i < 1000; i++) s.Controller.$el(null, new Plain());
    expect(s.now).not.toHaveBeenCalled();
    expect(Plain.prototype.binding).toBe(original);
    expect(s.profiler.status()).toEqual({ recording: false, activities: 0, spans: 0, truncated: false });
  });

  it('keeps a wrapper someone added after ours and does no profiler work through ours', () => {
    const s = setup();
    class Widget {
      attached() {}
    }
    const vm = new Widget();
    s.profiler.start();
    s.Controller.$el(null, vm);
    const ours = Widget.prototype.attached;
    const theirs = function (this: any) {
      return ours.apply(this);
    };
    Widget.prototype.attached = theirs;
    s.stop();
    expect(Widget.prototype.attached).toBe(theirs);
    s.now.mockClear();
    vm.attached();
    expect(s.now).not.toHaveBeenCalled();
  });

  it('stops and drops the data when DevTools closes and restores the prototypes', () => {
    const s = setup();
    class Widget {
      bound() {}
    }
    const original = Widget.prototype.bound;
    s.profiler.start();
    s.Controller.$el(null, new Widget());
    s.activate(s.counter);
    s.profiler.drop();
    expect(s.profiler.status()).toEqual({ recording: false, activities: 0, spans: 0, truncated: false } satisfies ProfilingStatus);
    expect(Widget.prototype.bound).toBe(original);
    expect(s.profiler.stop()).toEqual({ error: 'not recording' });
  });
});

describe('profiler caps', () => {
  it('stops at 500 activities and keeps the profile for stop', () => {
    const s = setup();
    s.profiler.start();
    for (let i = 0; i <= MAX_ACTIVITIES; i++) {
      s.activate(s.counter);
      s.advance(200);
    }
    expect(s.profiler.status()).toEqual({ recording: false, activities: 500, spans: 500, truncated: 'activities' });
    const snap = s.stop();
    expect(snap.truncated).toBe('activities');
    expect(snap.activities).toHaveLength(500);
  });

  it('stops at the span cap', () => {
    const s = setup();
    s.profiler.start();
    for (let i = 0; i < MAX_SPANS + 5; i++) s.activate(s.counter, () => 0);
    expect(s.profiler.status()).toMatchObject({ recording: false, spans: MAX_SPANS, truncated: 'spans' });
  });
});

function setupV1() {
  let t = 100;
  let timers: Array<{ at: number; fn: () => void }> = [];
  const fetches: Array<ReturnType<typeof deferred>> = [];
  // the shape of aurelia-templating's Controller: bind runs the children's bind, attached their attached
  class V1Controller {
    view = {};
    isBound = false;
    isAttached = false;
    container: unknown = null;
    constructor(public behavior: Record<string, unknown>, public viewModel: any, public children: V1Controller[] = []) {}
    bind(_scope: unknown) {
      this.isBound = true;
      t += 1;
      this.viewModel.bind?.();
      for (const child of this.children) child.bind(_scope);
    }
    attached() {
      this.isAttached = true;
      this.viewModel.attached?.();
      for (const child of this.children) child.attached();
    }
    detached() {
      this.isAttached = false;
      for (const child of this.children) child.detached();
      this.viewModel.detached?.();
    }
    unbind() {
      this.isBound = false;
      for (const child of this.children) child.unbind();
      this.viewModel.unbind?.();
    }
  }
  class CompositionEngine {
    ensureViewModel(context: { viewModel: unknown }) {
      return Promise.resolve(context);
    }
    createController() {}
  }
  const engine = new CompositionEngine();
  // aurelia-templating's ViewFactory, BoundViewFactory, HtmlBehaviorResource and ViewCompiler
  class ViewFactory {
    constructor(public build: () => void = () => {}) {}
    create(_container?: unknown, _instruction?: unknown, _element?: unknown) {
      t += 1;
      this.build();
      return { bindings: [] };
    }
  }
  class BoundViewFactory {
    constructor(public viewFactory: ViewFactory) {}
    create() {
      return this.viewFactory.create();
    }
  }
  class HtmlBehaviorResource {
    liftsContent = false;
    constructor(public elementName: string | null = null, public target: new () => unknown = class {}, public viewFactory: ViewFactory | null = null) {}
    create(container: unknown, instruction?: unknown, element?: unknown) {
      const controller = new V1Controller(this as never, new this.target());
      controller.container = container;
      if (this.elementName && !this.liftsContent && this.viewFactory) controller.view = this.viewFactory.create(container, instruction, element);
      return controller;
    }
  }
  class ViewCompiler {
    bindingLanguage = {};
    compile(source: { parts?: unknown[] }, resources?: { viewUrl?: string }): ViewFactory {
      t += 2;
      for (const part of source.parts ?? []) this.compile(part as never, resources);
      return new ViewFactory();
    }
  }
  const compiler = new ViewCompiler();
  class App {}
  const app = new V1Controller(new HtmlBehaviorResource('app') as never, new App());
  app.view = { viewFactory: new ViewFactory() } as never;
  app.container = { parent: null, _resolvers: new Map<unknown, unknown>([[CompositionEngine, { strategy: 0, state: engine }], [ViewCompiler, { strategy: 0, state: compiler }]]) };
  const ids = new Map<unknown, string>([[app, 'aui-1']]);
  let nextId = 2;
  const page: RequestPage = {
    fetch: () => {
      const done = deferred();
      fetches.push(done);
      return done.promise;
    },
    location: { href: 'http://app.test/' },
  };
  const profiler = createProfiler({
    now: () => t,
    timeOrigin: 5000,
    setTimeout: (fn, ms) => timers.push({ at: t + ms, fn }),
    isV1: () => true,
    getInstanceId: (c) => ids.get(c) ?? (ids.set(c, `aui-${nextId++}`), ids.get(c)!),
    componentOf: () => null,
    v1Roots: () => [app],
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
  return { profiler, app, engine, page, fetches, advance, V1Controller, CompositionEngine, ViewFactory, BoundViewFactory, HtmlBehaviorResource, ViewCompiler, compiler, tick: (ms: number) => (t += ms), stop: () => profiler.stop() as ProfileSnapshotV3 };
}

describe('profiler on Aurelia 1', () => {
  it('records bind to attached as one activate span with the bind and attached hooks inside', () => {
    const s = setupV1();
    class Card {
      bind() {}
      attached() {}
    }
    const card = new s.V1Controller({ elementName: 'user-card' }, new Card());
    s.profiler.start();
    card.bind({});
    card.attached();
    const snap = s.stop();
    expect(snap.activities).toHaveLength(1);
    expect(snap.activities[0].trigger).toEqual({ kind: 'activation', text: 'user-card activate' });
    const [activate, bind, attached] = snap.activities[0].spans;
    expect(activate).toMatchObject({ kind: 'activate', label: 'activate', name: 'user-card', componentId: 'aui-2', parent: null, start: 100, end: 101 });
    expect(bind).toMatchObject({ kind: 'hook', label: 'bind', parent: activate.id, componentId: 'aui-2' });
    expect(attached).toMatchObject({ kind: 'hook', label: 'attached', parent: activate.id });
  });

  it('rethrows an attached throw and closes the activate span with the error', () => {
    const s = setupV1();
    const card = new s.V1Controller({ elementName: 'user-card' }, {
      attached() {
        throw new Error('attach broke');
      },
    });
    s.profiler.start();
    card.bind({});
    expect(() => card.attached()).toThrow('attach broke');
    const spans = s.stop().activities[0].spans;
    expect(spans[0]).toMatchObject({ kind: 'activate', name: 'user-card', error: 'attach broke', end: 101 });
  });

  it('passes a call on something that is not a controller straight through without reading its state', () => {
    const s = setupV1();
    s.profiler.start();
    let reads = 0;
    let bound = false;
    const plain = {
      viewModel: {},
      children: [],
      get isBound() {
        reads++;
        return bound;
      },
      set isBound(value: boolean) {
        bound = value;
      },
    };
    s.V1Controller.prototype.bind.call(plain as never, {});
    expect([reads, bound]).toEqual([0, true]);
    expect(s.stop().activities).toEqual([]);
  });

  it('nests a child activation in its parent and records detached to unbind as deactivate', () => {
    const s = setupV1();
    const child = new s.V1Controller({ elementName: 'counter' }, {});
    const parent = new s.V1Controller({ elementName: 'panel' }, {}, [child, new s.V1Controller({ attributeName: 'tooltip' }, {})]);
    s.profiler.start();
    parent.bind({});
    parent.attached();
    s.advance(500);
    parent.detached();
    parent.unbind();
    const snap = s.stop();
    const [outer, inner] = snap.activities[0].spans;
    expect(snap.activities[0].spans).toHaveLength(2);
    expect(inner).toMatchObject({ kind: 'activate', name: 'counter', parent: outer.id });
    expect(snap.activities[1].spans.map((span) => `${span.kind} ${span.name}`)).toEqual(['deactivate panel', 'deactivate counter']);
  });

  it('closes an activation that is unbound without being attached', () => {
    const s = setupV1();
    const card = new s.V1Controller({ elementName: 'user-card' }, {});
    s.profiler.start();
    card.bind({});
    card.unbind();
    const spans = s.stop().activities[0].spans;
    expect(spans[0]).toMatchObject({ kind: 'activate', end: 101 });
    expect(spans[1]).toMatchObject({ kind: 'deactivate' });
  });

  it('wraps the router hooks of a view model the composition engine creates, before the router calls them', async () => {
    const s = setupV1();
    let resolve!: () => void;
    class UserDetail {
      activate() {
        return new Promise<void>((done) => (resolve = done));
      }
    }
    s.profiler.start();
    s.profiler.navigation('navigation-start', 1, '/users/1');
    const vm = new UserDetail();
    await s.engine.ensureViewModel({ viewModel: vm });
    const done = vm.activate();
    s.tick(30);
    resolve();
    await done;
    s.profiler.navigation('navigation-end', 1, '/users/1');
    const snap = s.stop();
    expect(snap.activities[0].trigger.text).toBe('Navigation to /users/1');
    const [navigation, hook] = snap.activities[0].spans;
    expect(hook).toMatchObject({ kind: 'router-hook', label: 'activate', parent: navigation.id, waiting: 30 });
  });

  it('names a router hook that runs before its controller after the element and gives it the component id at bind', async () => {
    const s = setupV1();
    class UserDetail {
      canActivate() {
        return true;
      }
      activate() {}
    }
    s.profiler.start();
    s.profiler.navigation('navigation-start', 1, '/users/1');
    const vm = new UserDetail();
    await s.engine.ensureViewModel({ viewModel: vm, viewModelResource: { metadata: { elementName: 'user-detail' } } } as never);
    vm.canActivate();
    vm.activate();
    const controller = new s.V1Controller({ elementName: 'user-detail' }, vm);
    controller.bind({});
    controller.attached();
    s.profiler.navigation('navigation-end', 1, '/users/1');
    const spans = s.stop().activities[0].spans;
    const hooks = spans.filter((span) => span.kind === 'router-hook');
    const activate = spans.find((span) => span.kind === 'activate')!;
    expect(hooks.map((span) => [span.label, span.name, span.componentId])).toEqual([
      ['canActivate', 'user-detail', activate.componentId],
      ['activate', 'user-detail', activate.componentId],
    ]);
  });

  it('times the constructor and created before bind and gives them the component id', () => {
    const s = setupV1();
    class Card {
      constructor() {
        s.tick(6);
      }
      created() {
        s.tick(2);
      }
      bind() {}
    }
    class Container {
      invoke(Type: new () => object) {
        return new Type();
      }
    }
    s.app.container = Object.assign(new Container(), s.app.container);
    const behavior = new s.HtmlBehaviorResource('user-card', class { constructor() { return (s.app.container as Container).invoke(Card); } }, new s.ViewFactory());
    const own = [Card.prototype.created, Container.prototype.invoke];
    s.profiler.start();
    const controller = behavior.create({});
    controller.viewModel.created();
    controller.bind({});
    controller.attached();
    const spans = s.stop().activities[0].spans;
    expect(spans.map((span) => [span.label, span.start, span.end])).toEqual([['constructor', 100, 106], ['user-card rendered', 106, 107], ['created', 107, 109], ['activate', 109, 110], ['bind', 110, 110]]);
    expect(new Set(spans.map((span) => span.componentId))).toEqual(new Set(['aui-2']));
    expect([Card.prototype.created, Container.prototype.invoke]).toEqual(own);
  });

  it('names a router hook from the class in kebab case when the view model has no element name', async () => {
    const s = setupV1();
    class OrderHistoryPage {
      activate() {}
    }
    s.profiler.start();
    const vm = new OrderHistoryPage();
    await s.engine.ensureViewModel({ viewModel: vm });
    vm.activate();
    expect(s.stop().activities[0].spans[0]).toMatchObject({ kind: 'router-hook', label: 'activate', name: 'order-history-page' });
  });

  it('attributes a fetch started in a v1 activate to that hook', () => {
    const s = setupV1();
    class UserDetail {
      activate() {
        return s.page.fetch!('/api/users/1');
      }
    }
    s.profiler.start();
    const vm = new UserDetail();
    void s.engine.ensureViewModel({ viewModel: vm });
    return Promise.resolve().then(() => {
      s.profiler.navigation('navigation-start', 1, '/users/1');
      void vm.activate();
      const spans = s.stop().activities[0].spans;
      const hook = spans.find((span) => span.kind === 'router-hook')!;
      expect(spans.find((span) => span.kind === 'request')).toMatchObject({ label: 'GET /api/users/1', parent: hook.id, request: { by: { spanId: hook.id, how: 'in' } } });
    });
  });

  it('names an activity without a navigation or activation Activity', () => {
    const s = setupV1();
    class Card {
      detached() {
        void s.page.fetch!('/api/log');
      }
    }
    const card = new s.V1Controller({ elementName: 'user-card' }, new Card());
    card.isAttached = true;
    s.profiler.start();
    card.detached();
    expect(s.stop().activities[0].trigger).toEqual({ kind: 'updates', text: 'Activity' });
  });

  it('restores the controller and view-model prototypes on stop and keeps a later wrapper', async () => {
    const s = setupV1();
    class Card {
      bind() {}
      activate() {}
    }
    const original = { bind: s.V1Controller.prototype.bind, ensure: s.CompositionEngine.prototype.ensureViewModel, vmBind: Card.prototype.bind };
    s.profiler.start();
    expect(s.V1Controller.prototype.bind).not.toBe(original.bind);
    new s.V1Controller({ elementName: 'user-card' }, new Card()).bind({});
    await s.engine.ensureViewModel({ viewModel: new Card() });
    const ours = Card.prototype.activate;
    const theirs = function (this: any) {
      return ours.apply(this);
    };
    Card.prototype.activate = theirs;
    s.stop();
    expect(s.V1Controller.prototype.bind).toBe(original.bind);
    expect(s.CompositionEngine.prototype.ensureViewModel).toBe(original.ensure);
    expect(Card.prototype.bind).toBe(original.vmBind);
    expect(Card.prototype.activate).toBe(theirs);
  });
});

describe('profiler templates on Aurelia 1', () => {
  it('records one compile span for the outermost compile, named from the view url', () => {
    const s = setupV1();
    s.profiler.start();
    s.compiler.compile({ parts: [{}] }, { viewUrl: 'pages/report-page.html' });
    expect(s.stop().activities[0].spans).toMatchObject([{ kind: 'compile', label: 'report-page template compiled', name: 'report-page', start: 100, end: 104 }]);
  });

  it('records a render span for a custom element view with the id of the controller created, the view-model constructor outside it', () => {
    const s = setupV1();
    let ownerInConstructor: unknown = 'not run';
    class UserDetail {
      constructor() {
        ownerInConstructor = s.profiler.owner();
      }
    }
    const behavior = new s.HtmlBehaviorResource('user-detail', UserDetail, new s.ViewFactory());
    s.profiler.start();
    const controller = behavior.create({});
    const spans = s.stop().activities[0].spans;
    expect(ownerInConstructor).toBeUndefined();
    expect(spans).toHaveLength(1);
    expect(spans[0]).toMatchObject({ kind: 'render', label: 'user-detail rendered', name: 'user-detail', start: 100, end: 101 });
    expect(spans[0].componentId).toBe('aui-2');
    expect(controller.behavior.elementName).toBe('user-detail');
  });

  it('nests a child element render in its parent render', () => {
    const s = setupV1();
    const child = new s.HtmlBehaviorResource('user-card', class {}, new s.ViewFactory());
    const parent = new s.HtmlBehaviorResource('user-list', class {}, new s.ViewFactory(() => void child.create({})));
    s.profiler.start();
    parent.create({});
    const [outer, inner] = s.stop().activities[0].spans;
    expect([outer.label, inner.label, inner.parent]).toEqual(['user-list rendered', 'user-card rendered', outer.id]);
  });

  it('records no span for a template-controller view or a view created without an element', () => {
    const s = setupV1();
    const repeat = new s.HtmlBehaviorResource('', class {}, new s.ViewFactory());
    repeat.liftsContent = true;
    s.profiler.start();
    repeat.create({});
    new s.BoundViewFactory(new s.ViewFactory()).create();
    new s.ViewFactory().create();
    expect(s.stop().activities).toEqual([]);
  });

  it('fails the render span and rethrows the same error', () => {
    const s = setupV1();
    const boom = new Error('view broke');
    const behavior = new s.HtmlBehaviorResource('user-detail', class {}, new s.ViewFactory(() => { throw boom; }));
    s.profiler.start();
    let caught: unknown;
    try {
      behavior.create({});
    } catch (error) {
      caught = error;
    }
    expect(caught === boom).toBe(true);
    expect(s.stop().activities[0].spans[0]).toMatchObject({ kind: 'render', error: 'view broke' });
  });

  it('restores compile and both create methods on stop', () => {
    const s = setupV1();
    const original = [s.ViewCompiler.prototype.compile, s.HtmlBehaviorResource.prototype.create, s.ViewFactory.prototype.create];
    s.profiler.start();
    expect(s.ViewCompiler.prototype.compile).not.toBe(original[0]);
    expect(s.HtmlBehaviorResource.prototype.create).not.toBe(original[1]);
    expect(s.ViewFactory.prototype.create).not.toBe(original[2]);
    s.stop();
    expect([s.ViewCompiler.prototype.compile, s.HtmlBehaviorResource.prototype.create, s.ViewFactory.prototype.create]).toEqual(original);
  });
});

describe('profiler on Aurelia 1 from a reload', () => {
  it('wraps the v1 controller once the app root is adopted', () => {
    const s = setupV1();
    const original = s.V1Controller.prototype.bind;
    const profiler = createProfiler({ now: () => 0, setTimeout: () => 0, isV1: () => true, getInstanceId: () => 'aui-1', componentOf: () => null, v1Roots: () => [] });
    profiler.start();
    expect(s.V1Controller.prototype.bind).toBe(original);
    profiler.adopt(s.app);
    expect(s.V1Controller.prototype.bind).not.toBe(original);
    profiler.stop();
    expect(s.V1Controller.prototype.bind).toBe(original);
  });
});

describe('profiler on Aurelia 1 from the start-up trap', () => {
  function startV1App() {
    const s = setupV1();
    let t = 0;
    const ids = new Map<unknown, string>();
    const profiler = createProfiler({
      now: () => t,
      setTimeout: () => 0,
      isV1: () => true,
      getInstanceId: (c) => ids.get(c) ?? (ids.set(c, `aui-${ids.size + 1}`), ids.get(c)!),
      componentOf: () => null,
      v1Roots: () => [],
    });
    const compose = new s.HtmlBehaviorResource('compose');
    const counter = new s.HtmlBehaviorResource('counter', class {}, new s.ViewFactory());
    const aurelia = { container: s.app.container, resources: { elements: { compose, counter } } };
    return { s, profiler, aurelia, tick: (ms: number) => (t += ms) };
  }

  it('records the app template compile, the root render and the root activation once the Aurelia instance is adopted', () => {
    const { s, profiler, aurelia, tick } = startV1App();
    profiler.start();
    profiler.adoptV1App(aurelia);
    const factory = s.compiler.compile({}, { viewUrl: 'src/app.html' });
    tick(1);
    class App {
      bind() {}
    }
    const root = new s.HtmlBehaviorResource('app', App, factory).create(aurelia.container);
    root.bind({});
    root.attached();
    const snap = profiler.stop() as ProfileSnapshotV3;
    const spans = snap.activities.flatMap((act) => act.spans);
    expect(spans.find((span) => span.kind === 'compile')).toMatchObject({ label: 'app template compiled', name: 'app' });
    expect(spans.find((span) => span.kind === 'render')).toMatchObject({ label: 'app rendered', name: 'app', componentId: 'aui-1' });
    expect(spans.find((span) => span.kind === 'activate')).toMatchObject({ name: 'app', componentId: 'aui-1' });
    expect(snap.activities.some((act) => act.trigger.text === 'app activate')).toBe(true);
  });

  it('records the start page router hooks when the composition engine is created after the trap', async () => {
    const { s, profiler } = startV1App();
    const resolvers = new Map<unknown, unknown>([[s.ViewCompiler, { strategy: 0, state: s.compiler }]]);
    const container = { parent: null, _resolvers: resolvers };
    const aurelia = { container, resources: { elements: { compose: new s.HtmlBehaviorResource('compose'), app: new s.HtmlBehaviorResource('app', class {}, new s.ViewFactory()) } } };
    profiler.start();
    profiler.adoptV1App(aurelia);
    resolvers.set(s.CompositionEngine, { strategy: 0, state: s.engine });
    new s.HtmlBehaviorResource('app', class { bind() {} }, new s.ViewFactory()).create(container).bind({});
    class HomePage {
      activate() {}
    }
    const vm = new HomePage();
    await s.engine.ensureViewModel({ viewModel: vm });
    vm.activate();
    const spans = (profiler.stop() as ProfileSnapshotV3).activities.flatMap((act) => act.spans);
    expect(spans.some((span) => span.kind === 'router-hook' && span.label === 'activate')).toBe(true);
  });

  it('restores every patch it made on Stop', () => {
    const { s, profiler, aurelia } = startV1App();
    const original = { bind: s.V1Controller.prototype.bind, compile: s.ViewCompiler.prototype.compile, create: s.HtmlBehaviorResource.prototype.create, factory: s.ViewFactory.prototype.create };
    profiler.start();
    profiler.adoptV1App(aurelia);
    new s.HtmlBehaviorResource('app', class {}, new s.ViewFactory()).create(aurelia.container).bind({});
    expect(s.V1Controller.prototype.bind).not.toBe(original.bind);
    profiler.stop();
    expect(s.V1Controller.prototype.bind).toBe(original.bind);
    expect(s.ViewCompiler.prototype.compile).toBe(original.compile);
    expect(s.HtmlBehaviorResource.prototype.create).toBe(original.create);
    expect(s.ViewFactory.prototype.create).toBe(original.factory);
  });

  it('does nothing when not recording', () => {
    const { s, profiler, aurelia } = startV1App();
    const create = s.HtmlBehaviorResource.prototype.create;
    profiler.adoptV1App(aurelia);
    expect(s.HtmlBehaviorResource.prototype.create).toBe(create);
  });
});
