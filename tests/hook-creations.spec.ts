import { describe, it, expect } from 'bun:test';
import { DI, EventAggregator, IEventAggregator, Registration } from '@aurelia/kernel';
import { IObserverLocator } from '@aurelia/runtime';
import { creationTools } from '@/hook-plugins/creations';
import { installPlugins } from '@/hook-plugins/index';
import type { AppRecord } from '@/hook/apps';
import { registeredInstance } from '@/hook/di';
import { trimStack } from '@/hook/origins';
import { eventAggregatorOf, v1Instance, v1Records } from '@/hook/v1';
import { createPatches } from '@/hook/vm-hooks';
import type { CreationRecording } from '@/shared/types';

class SubscriberRecord {
  subs: unknown[] = [];
  add(subscriber: unknown) {
    if (this.subs.includes(subscriber)) return false;
    this.subs.push(subscriber);
    return true;
  }
}

class Controller {
  static $el(viewModel: object) {
    return new Controller(viewModel);
  }
  static $attr(viewModel: object) {
    return new Controller(viewModel);
  }
  static $view() {
    return new Controller(null);
  }
  bindings: object[] = [];
  container: any;
  constructor(public viewModel: object | null) {}
  addBinding(binding: object) {
    this.bindings.push(binding);
  }
}

const frame = (fn: string, line: number) => `    at ${fn} (http://localhost/src/app.ts:${line}:1)`;

const kitOf = (records: AppRecord[], stack: () => string) => ({
  appRecords: () => records,
  callerStack: (max?: number) => trimStack(stack(), undefined, max),
  createPatches,
  eventAggregatorOf,
  registeredInstance,
  v1Instance,
  v1Records,
});

function v2Page() {
  const ea = new EventAggregator();
  const locator = { getObserver: () => ({ subs: new SubscriberRecord() }) };
  const container = DI.createContainer().register(Registration.instance(IEventAggregator, ea), Registration.instance(IObserverLocator, locator));
  const root = new Controller({});
  root.container = container;
  const record = { aurelia: { root: { controller: root } }, container, host: document.body, version: 2 } as unknown as AppRecord;
  let stack = `Error\n${frame('render', 10)}`;
  let captured = 0;
  const kit = kitOf([record], () => (captured++, stack));
  return { creations: creationTools(kit), kit, root, ea, setStack: (s: string) => (stack = s), captured: () => captured };
}

const recording = (value: unknown) => value as CreationRecording;

describe('hook creation sampling', () => {
  it('patches nothing before the first start', () => {
    const before = { el: Controller.$el, add: Controller.prototype.addBinding };
    v2Page();
    expect(Controller.$el).toBe(before.el);
    expect(Controller.prototype.addBinding).toBe(before.add);
  });

  it('counts twenty bindings from one site and keeps every one with its stack', () => {
    const p = v2Page();
    p.creations.startCreations();
    for (let i = 0; i < 20; i++) p.root.addBinding({});
    const result = recording(p.creations.getCreations());
    expect(result.on).toBe(true);
    expect(result.totals.binding).toBe(20);
    const bindings = result.stacks.filter((s) => s.kind === 'binding');
    expect(bindings.length).toBe(1);
    expect(bindings[0].count).toBe(20);
    expect(result.sampled).toBe(20);
    p.creations.stopCreations();
  });

  it('keeps every view creation', () => {
    const p = v2Page();
    p.creations.startCreations();
    for (let i = 0; i < 4; i++) (Controller as any).$view();
    const result = recording(p.creations.getCreations());
    expect(result.totals.view).toBe(4);
    expect(result.stacks.filter((s) => s.kind === 'view').reduce((sum, s) => sum + s.count, 0)).toBe(4);
    p.creations.stopCreations();
  });

  it('counts components, views and subscriptions on Aurelia 2', () => {
    const p = v2Page();
    p.creations.startCreations();
    const vm = {};
    (Controller as any).$el(vm);
    (Controller as any).$attr({});
    (Controller as any).$view();
    p.ea.subscribe('ping', () => {});
    const result = recording(p.creations.getCreations());
    expect(result.totals).toEqual({ component: 2, view: 1, binding: 0, subscription: 1 });
    expect(result.unavailable).toEqual([]);
    p.creations.stopCreations();
  });

  it('counts property subscriptions through the subscriber record', () => {
    const p = v2Page();
    p.creations.startCreations();
    const subs = new SubscriberRecord();
    const subscriber = {};
    subs.add(subscriber);
    subs.add(subscriber);
    expect(recording(p.creations.getCreations()).totals.subscription).toBe(1);
    p.creations.stopCreations();
  });

  it('captures nothing and keeps the totals once stopped, and restores every patch', () => {
    const el = Controller.$el;
    const add = Controller.prototype.addBinding;
    const p = v2Page();
    p.creations.startCreations();
    p.root.addBinding({});
    p.creations.stopCreations();
    const captured = p.captured();
    for (let i = 0; i < 1000; i++) p.root.addBinding({});
    const result = recording(p.creations.getCreations());
    expect(result.on).toBe(false);
    expect(result.totals.binding).toBe(1);
    expect(p.captured()).toBe(captured);
    expect(Controller.$el).toBe(el);
    expect(Controller.prototype.addBinding).toBe(add);
  });

  it('caps at 2000 distinct stacks while totals keep counting', () => {
    const p = v2Page();
    p.creations.startCreations();
    for (let i = 0; i < 2001 * 10; i++) {
      if (i % 10 === 0) p.setStack(`Error\n${frame(`f${i}`, i)}`);
      p.root.addBinding({});
    }
    p.root.addBinding({});
    const result = recording(p.creations.getCreations());
    expect(result.capped).toBe(true);
    expect(result.stacks.length).toBe(2000);
    expect(result.totals.binding).toBe(20011);
    p.creations.stopCreations();
  });

  it('keeps at most 32 frames and restores Error.stackTraceLimit', () => {
    const limit = (Error as any).stackTraceLimit;
    const p = v2Page();
    p.setStack(`Error\n${Array.from({ length: 40 }, (_, i) => frame(`f${i}`, i + 1)).join('\n')}`);
    p.creations.startCreations();
    for (let i = 0; i < 10; i++) p.root.addBinding({});
    const [only] = recording(p.creations.getCreations()).stacks;
    expect(only.stack.split('\n').length).toBe(32);
    expect((Error as any).stackTraceLimit).toBe(limit);
    p.creations.stopCreations();
  });

  it('reads the stacks only when asked for the full recording', () => {
    const p = v2Page();
    p.creations.startCreations();
    for (let i = 0; i < 10; i++) p.root.addBinding({});
    expect(recording(p.creations.getCreations(false)).stacks).toEqual([]);
    expect(recording(p.creations.getCreations()).stacks.length).toBe(1);
    p.creations.stopCreations();
  });

  it('starts a new recording empty', () => {
    const p = v2Page();
    p.creations.startCreations();
    for (let i = 0; i < 10; i++) p.root.addBinding({});
    p.creations.stopCreations();
    p.creations.startCreations();
    const result = recording(p.creations.getCreations());
    expect(result.totals.binding).toBe(0);
    expect(result.stacks).toEqual([]);
    p.creations.stopCreations();
  });

  it('lists every kind as not found when no app is on the page', () => {
    const creations = creationTools(kitOf([], () => ''));
    creations.startCreations();
    expect(recording(creations.getCreations()).unavailable).toEqual(['component', 'view', 'binding', 'subscription']);
    creations.stopCreations();
  });

  describe('on-demand script', () => {
    const pageOf = (hook: any = {}) => {
      const p = v2Page();
      const listeners: Array<(event: any) => void> = [];
      hook.pluginKit = () => ({ ...p.kit, record: () => {}, listen: (_t: unknown, _type: string, fn: any) => listeners.push(fn) });
      const win: any = { __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hook };
      return { p, win, hook, listeners };
    };

    it('adds the recording methods, and a second evaluation keeps a running recording', () => {
      const { p, win, hook } = pageOf();
      installPlugins(win);
      hook.startCreations();
      p.root.addBinding({});
      installPlugins(win);
      expect(hook.getCreations(false)).toMatchObject({ on: true, totals: { binding: 1 } });
      expect(hook.stopCreations().stacks.length).toBe(1);
    });

    it('a newer build keeps the methods that may be recording', () => {
      const startCreations = () => {};
      const { win, hook } = pageOf({ __au_plugins__: 'older', startCreations });
      installPlugins(win);
      expect(hook.startCreations === startCreations).toBe(true);
    });

    it('stops when DevTools closes', () => {
      const add = Controller.prototype.addBinding;
      const { win, hook, listeners } = pageOf();
      installPlugins(win);
      hook.startCreations();
      expect(Controller.prototype.addBinding === add).toBe(false);
      listeners[0]({ source: win, data: { source: 'aurelia-devtools-content', type: 'devtools-closed' } });
      expect(hook.getCreations(false).on).toBe(false);
      expect(Controller.prototype.addBinding === add).toBe(true);
    });
  });

  describe('Aurelia 1', () => {
    class HtmlBehaviorResource {
      create() {
        return {};
      }
    }
    class ViewFactory {
      create() {
        return { bindings: [{}, {}, {}] };
      }
    }
    class SetterObserver {
      subs: unknown[] = [];
      addSubscriber(context: string, callable: unknown) {
        this.subs.push([context, callable]);
        return true;
      }
    }
    class ArrayObserver extends SetterObserver {}
    class V1EventAggregator {
      eventLookup = {};
      messageHandlers: unknown[] = [];
      publish() {}
      subscribe() {
        return { dispose() {} };
      }
    }

    function v1Page() {
      const locator = {
        getObserver: () => new SetterObserver(),
        getArrayObserver: () => new ArrayObserver(),
        getMapObserver: () => new SetterObserver(),
        getSetObserver: () => new SetterObserver(),
      };
      const ea = new V1EventAggregator();
      const resolvers = new Map<unknown, unknown>([
        ['ObserverLocator', { strategy: 0, state: locator }],
        ['EventAggregator', { strategy: 0, state: ea }],
      ]);
      const container = { _resolvers: resolvers, parent: null };
      const behavior = new HtmlBehaviorResource();
      const viewFactory = new ViewFactory();
      const root = { behavior, container, viewModel: {}, view: { viewFactory } };
      const record = { version: 1, aurelia: { root }, container, host: document.body } as unknown as AppRecord;
      const creations = creationTools(kitOf([record], () => `Error\n${frame('compose', 5)}`));
      return { creations, behavior, viewFactory, ea, locator };
    }

    it('counts each kind and finds every creation point', () => {
      const p = v1Page();
      p.creations.startCreations();
      p.behavior.create();
      p.viewFactory.create();
      p.locator.getObserver().addSubscriber('ctx', {});
      p.locator.getArrayObserver().addSubscriber('ctx', {});
      p.ea.subscribe();
      const result = recording(p.creations.getCreations());
      expect(result.totals).toEqual({ component: 1, view: 1, binding: 3, subscription: 3 });
      expect(result.unavailable).toEqual([]);
      p.creations.stopCreations();
    });

    it('keeps the bindings a view creates in one batch', () => {
      const p = v1Page();
      p.creations.startCreations();
      for (let i = 0; i < 4; i++) p.viewFactory.create();
      const result = recording(p.creations.getCreations());
      expect(result.totals.binding).toBe(12);
      expect(result.stacks.find((s) => s.kind === 'binding')?.count).toBe(12);
      p.creations.stopCreations();
    });
  });
});
