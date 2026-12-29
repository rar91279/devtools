import { afterEach, describe, expect, it, mock } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { bindable, CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { createFixture } from '@aurelia/testing';
import { protoOf } from '@/hook/di';
import { createErrorLog } from '@/hook/errors';
import { unparseExpression } from '@/hook/expression';
import { createPerformanceTrack } from '@/hook/performance-track';
import { createTimeline, type Timeline } from '@/hook/timeline';
import { endEarlierHooks } from './helpers';

const V1_MODULES = path.join(import.meta.dir, '..', 'e2e', 'fixtures', 'aurelia1-app', 'node_modules');
const load = (name: string): Promise<any> => import(path.join(V1_MODULES, name, 'dist', 'commonjs', `${name}.js`));

interface App {
  vm: any;
  binding: any;
  /** The button of the counter, whose handler is save() */
  click(): void;
}

// the prototypes are the real ones and every test has its own Timeline, so the wrappers go again
let unpatch = () => {};
afterEach(() => unpatch());

/** A page with a counter inside app, its Timeline and its error log; a rejection reaches the log as the window reports it */
function hooked(binding: any, records: any[], controllers: any[], names: Map<unknown, string>) {
  const proto = Object.getPrototypeOf(binding);
  const { handleEvent, callSource } = proto;
  endEarlierHooks();
  unpatch = () => {
    proto[Symbol.for('au-devtools:timeline')]?.clear();
    Object.assign(proto, { handleEvent, callSource });
  };
  const log = createErrorLog({ now: () => 0, emit: () => {} });
  const win = new EventTarget();
  log.listen(win as any);
  const timeline: Timeline = createTimeline({
    getAppRecords: () => records,
    walkControllers: function* () {
      for (const controller of controllers) yield { controller, parent: null, appIndex: 0 };
    },
    getInstanceId: (controller: unknown) => names.get(controller) ?? 'aui-?',
    sanitize: () => undefined,
    unparse: unparseExpression,
    emit: () => {},
    protoOf,
    getByName: () => undefined,
    now: () => 0,
    setTimeout: () => 0,
    track: createPerformanceTrack({ perf: { measure: () => undefined, clearMeasures: () => undefined, now: () => 0 } as any }),
    pageLoad: () => undefined,
    onThrow: log.threw,
    onReturn: log.returned,
  } as any);
  timeline.causes(true);
  const report = async (promise: Promise<unknown>) => {
    const reason = await promise.then(() => undefined, (error) => error);
    win.dispatchEvent(Object.assign(new Event('unhandledrejection'), { promise, reason }));
    return log.list().at(-1)!;
  };
  return { log, timeline, report };
}

async function v2(handler = 'save()') {
  const Counter = CustomElement.define({ name: 'counter', template: `<button click.trigger="${handler}">Save</button>` }, class {
    static bindables = { value: bindable };
    save(): unknown {
      return undefined;
    }
  });
  const fixture = await createFixture('<counter component.ref="counter"></counter>', class { counter: any; }, [Counter, Registration.instance(IPlatform, PLATFORM)]).started;
  const vm = (fixture.component as any).counter;
  const button = fixture.getBy('button');
  const root = fixture.au.root as any;
  const binding = vm.$controller.bindings.find((b: any) => b.targetEvent === 'click');
  const page = hooked(binding, [{ aurelia: { root }, container: root.container, host: null, version: 2 }], [root.controller, vm.$controller], new Map([[vm.$controller, 'aui-2']]));
  return { ...page, vm, binding, click: () => button.click(), stop: () => fixture.stop(true) };
}

const installed = existsSync(V1_MODULES);

async function v1(change?: (binding: any) => void) {
  await load('aurelia-polyfills');
  const { Listener, Parser, createOverrideContext } = await load('aurelia-binding');
  const target = document.createElement('button');
  const events = {
    addEventListener: (element: Element, type: string, listener: any) => {
      const call = (event: Event) => listener.handleEvent(event);
      element.addEventListener(type, call);
      return { dispose: () => element.removeEventListener(type, call) };
    },
  };
  const vm: any = { save: () => undefined };
  const binding = new Listener(events, 'click', 0, new Parser().parse('save()'), target, true, {});
  binding.bind({ bindingContext: vm, overrideContext: createOverrideContext(vm) });
  class Controller {
    constructor(public behavior: any, public view: any) {}
    bind() {}
    attached() {}
    detached() {}
    unbind() {}
  }
  const counter = new Controller({ elementName: 'counter' }, { bindings: [binding], controllers: [] });
  const app = new Controller({ elementName: 'app' }, { bindings: [], controllers: [counter] });
  const page = hooked(binding, [{ aurelia: { root: app }, container: null, host: null, version: 1 }], [], new Map([[counter, 'aui-2']]));
  change?.(binding);
  return { ...page, vm, binding, click: () => target.click(), stop: () => binding.unbind() };
}

const counter = { source: 'promise', componentId: 'aui-2', componentName: 'counter' };
const later = async (message = 'later') => {
  await null;
  throw new Error(message);
};

for (const [label, create, runs] of [['Aurelia 2', v2, true], ['Aurelia 1', v1, installed]] as [string, () => Promise<App & ReturnType<typeof hooked> & { stop(): unknown }>, boolean][]) {
  describe.skipIf(!runs)(`${label}: a handler that is rejected later`, () => {
    it('names the component whose template holds the handler, once', async () => {
      const s = await create();
      let promise!: Promise<unknown>;
      s.vm.save = () => (promise = later());
      s.click();
      expect(await s.report(promise)).toMatchObject({ message: 'later', ...counter });
      expect((await s.report(later('other'))).componentId).toBeUndefined();
      await s.stop();
    });

    it('names it also for a rejection that is no object', async () => {
      const s = await create();
      let promise!: Promise<unknown>;
      s.vm.save = () => (promise = Promise.reject('plain'));
      s.click();
      expect(await s.report(promise)).toMatchObject({ message: 'plain', ...counter });
      await s.stop();
    });

    it('names none for a promise the handler did not return', async () => {
      const s = await create();
      let promise!: Promise<unknown>;
      s.vm.save = () => void (promise = later());
      s.click();
      expect((await s.report(promise)).componentId).toBeUndefined();
      await s.stop();
    });

    it('leaves the promise alone, so the page still reports it', async () => {
      const s = await create();
      const promise: any = Promise.resolve();
      promise.then = mock();
      promise.catch = mock();
      promise.finally = mock();
      s.vm.save = () => promise;
      s.click();
      for (const method of ['then', 'catch', 'finally']) expect(promise[method]).not.toHaveBeenCalled();
      await s.stop();
    });

    it('works for each click and for a click inside a click, and the handler sees its own expression', async () => {
      const s = await create();
      const key = label === 'Aurelia 2' ? 'ast' : 'sourceExpression';
      const expression = s.binding[key];
      const promises: Promise<unknown>[] = [];
      const inside: boolean[] = [];
      s.vm.save = () => {
        inside.push(s.binding[key] === expression);
        if (inside.length === 1) s.click();
        return (promises[promises.length] = later());
      };
      s.click();
      s.click();
      expect(inside).toEqual([true, true, true]);
      expect(s.binding[key] === expression).toBe(true);
      for (const promise of promises) expect(await s.report(promise)).toMatchObject(counter);
      await s.stop();
    });

    it('lets the handler remove its own element', async () => {
      const s = await create();
      let promise!: Promise<unknown>;
      s.vm.save = () => {
        s.binding.unbind();
        return (promise = later());
      };
      s.click();
      expect(s.binding.isBound).toBe(false);
      expect(await s.report(promise)).toMatchObject(counter);
    });

    it('names none while nothing follows events', async () => {
      const s = await create();
      s.timeline.causes(false);
      let promise!: Promise<unknown>;
      s.vm.save = () => (promise = later());
      s.click();
      expect((await s.report(promise)).componentId).toBeUndefined();
      await s.stop();
    });
  });
}

describe('Aurelia 2: the expression of a handler', () => {
  it('is put back when the handler throws, or never runs because of its modifier', async () => {
    const s = await v2();
    const expression = s.binding.ast;
    let runs = 0;
    s.vm.save = () => {
      runs++;
      throw new Error('at once');
    };
    s.click();
    expect(runs).toBe(1);
    expect(s.binding.ast === expression).toBe(true);
    s.binding.self = true;
    s.binding.handleEvent({ type: 'click', composedPath: () => [document.body] });
    expect(runs).toBe(1);
    expect(s.binding.ast === expression).toBe(true);
    s.binding.self = false;
    await s.stop();
  });

  it.each(['save() & debounce:1', 'save() & throttle:1', '() => save()'])('stays untouched for %s, which names none', async (handler) => {
    const s = await v2(handler);
    let promise: Promise<unknown> | undefined;
    const called = new Promise<void>((resolve) => {
      s.vm.save = () => {
        resolve();
        return (promise = later());
      };
    });
    s.click();
    await called;
    expect((await s.report(promise!)).componentId).toBeUndefined();
    await s.stop();
  });

  it('gives the arguments and $event to a method of another object', async () => {
    const s = await v2('item.save($event.type, 2)');
    let promise!: Promise<unknown>;
    const save = mock((..._args: unknown[]) => (promise = later()));
    s.vm.item = { save };
    s.click();
    expect(save.mock.calls).toEqual([['click', 2]]);
    expect(await s.report(promise)).toMatchObject(counter);
    await s.stop();
  });
});

describe.skipIf(!installed)('Aurelia 1: a handler behind a behavior', () => {
  it('works as before with debounce, and names none', async () => {
    const { DebounceBindingBehavior } = await load('aurelia-templating-resources');
    const s = await v1((binding) => new DebounceBindingBehavior().bind(binding, binding.source, 1));
    let promise!: Promise<unknown>;
    const called = new Promise<void>((resolve) => {
      s.vm.save = () => {
        resolve();
        return (promise = later());
      };
    });
    s.click();
    await called;
    expect((await s.report(promise)).componentId).toBeUndefined();
    s.stop();
  });
});
