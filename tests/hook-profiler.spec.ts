import { describe, it, expect, mock } from 'bun:test';
import { createProfiler, MAX_ACTIVITIES, MAX_SPANS } from '@/hook/profiler';
import type { ProfileSnapshotV3, ProfilingStatus, WaterfallSpan } from '@/shared/types';

const resolver = (instance: unknown) => ({ $isResolver: true, _state: instance });
const containerWith = (entries: Record<string, unknown>) => ({
  map: new Map<unknown, unknown>([[{ friendlyName: 'IContainer' }, resolver({})], ...Object.entries(entries).map(([name, instance]) => [{ friendlyName: name }, resolver(instance)] as [unknown, unknown])]),
});

function setup(opts: { v1?: boolean } = {}) {
  let t = 100;
  let timers: Array<{ at: number; fn: () => void }> = [];
  class Controller {
    static $el(viewModel: any) {
      return new Controller('customElement', viewModel.constructor.name.toLowerCase(), null, viewModel);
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
  const onChange = mock((_on: boolean) => {});
  const now = mock(() => t);
  const setTimeoutMock = mock((fn: () => void, ms: number) => timers.push({ at: t + ms, fn }));
  const profiler = createProfiler({
    now,
    timeOrigin: 5000,
    setTimeout: setTimeoutMock,
    isV1: () => !!opts.v1,
    getInstanceId: (c) => ids.get(c) ?? (ids.set(c, `aui-${nextId++}`), ids.get(c)!),
    componentOf: (b) => (b === binding ? counter : null),
    roots: () => [app],
    onChange,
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
    profiler, app, counter, binding, advance, activate, stop, spans, now, onChange, Controller, TemplateCompiler, Rendering, compiler, rendering,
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

  it('is unsupported on Aurelia 1', () => {
    const s = setup({ v1: true });
    expect(s.profiler.start()).toEqual({ error: 'unsupported' });
    expect(s.profiler.on).toBe(false);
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
    s.Controller.$el(vm);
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
    for (let i = 0; i < 1000; i++) s.Controller.$el(new Plain());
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
    s.Controller.$el(vm);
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
    s.Controller.$el(new Widget());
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
