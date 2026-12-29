import { describe, it, expect, afterEach } from 'bun:test';
import { DI, EventAggregator, IEventAggregator, Registration } from '@aurelia/kernel';
import { ISignaler } from '@aurelia/runtime-html';
import { createLeakCheck, type LeakCheckDeps } from '@/hook/leaks';
import type { AppRecord } from '@/hook/apps';
import type { LeakReport, MemoryCounts } from '@/shared/types';

const DISPOSED = 0b100000;
let ids = 0;
const instanceIds = new WeakMap<object, string>();
const getInstanceId = (c: object) => instanceIds.get(c) ?? (instanceIds.set(c, `aui-${++ids}`), instanceIds.get(c)!);

class Controller {
  static $el(_container: unknown, viewModel: any, _host: unknown, definition: any) {
    return new Controller(viewModel, definition);
  }
  state = 0;
  isActive = false;
  vmKind = 'customElement';
  children: any[] = [];
  bindings: Array<{ isBound: boolean }> = [];
  constructor(public viewModel: any, public definition: any) {
    viewModel.$controller = this;
  }
  activate() {
    this.isActive = true;
    this.viewModel?.binding?.();
    this.viewModel?.attached?.();
  }
  deactivate() {
    this.viewModel?.detaching?.();
    this.viewModel?.unbinding?.();
    this.isActive = false;
  }
  dispose() {
    this.state |= DISPOSED;
    this.viewModel = null;
  }
}

class Signaler {
  signals: Record<string, Set<unknown>> = {};
  addSignalListener(name: string, listener: unknown) {
    (this.signals[name] ??= new Set()).add(listener);
  }
  removeSignalListener(name: string, listener: unknown) {
    this.signals[name]?.delete(listener);
  }
}

const counts = (extra: Partial<MemoryCounts> = {}): MemoryCounts => ({
  takenAt: 0, components: 3, views: 1, bindings: 10, messageSubscribers: 9, signalSubscribers: 0, domNodes: 20, listeners: 4, pageMemory: { state: 'not-isolated' }, ...extra,
});

function page(options: { collected?: Set<object>; v1?: boolean } = {}) {
  const ea = new EventAggregator();
  const signaler = new Signaler();
  const container = DI.createContainer().register(Registration.instance(IEventAggregator, ea), Registration.instance(ISignaler, signaler));
  const root = new Controller({}, { name: 'my-app' });
  root.isActive = true;
  const ifAttr: any = { vmKind: 'customAttribute', isActive: true, definition: { isTemplateController: true }, children: [], bindings: [] };
  ifAttr.viewModel = { $controller: ifAttr, ifView: null as any };
  root.children = [ifAttr];
  let time = 1000;
  const collected = options.collected ?? new Set<object>();
  const record: AppRecord = options.v1 ? ({ version: 1, host: document.body } as any) : ({ aurelia: { root: { controller: root } }, container, host: document.body, version: 2 } as any);
  let countsQueue = [counts(), counts({ messageSubscribers: 10 })];
  const deps: LeakCheckDeps = {
    records: () => [record],
    win: window,
    getInstanceId,
    counts: () => countsQueue.shift() ?? counts(),
    now: () => time,
    pageLog: () => {},
    pressure: () => {},
    weakRef: (value) => ({ deref: () => (collected.has(value) ? undefined : value) }),
  };
  const leaks = createLeakCheck(deps);

  /** Shows a new instance of type in a fresh if view, like `if` with `cache: false`. */
  const show = (Type: new () => any, name: string) => {
    const controller = (Controller as any).$el(container, new Type(), null, { name, Type });
    ifAttr.viewModel.ifView = { vmKind: 'synthetic', isActive: true, children: [controller], bindings: [] };
    controller.activate();
    return controller as Controller;
  };
  const hide = (controller: Controller, { dispose = false, keepView = false } = {}) => {
    controller.deactivate();
    if (dispose) controller.dispose();
    if (!keepView) ifAttr.viewModel.ifView = null;
    time += 1000;
  };
  return { leaks, ea, signaler, ifAttr, show, hide, collected, deps, tick: (ms: number) => (time += ms), setCounts: (q: MemoryCounts[]) => (countsQueue = q) };
}

const report = (result: unknown) => result as LeakReport;

class Leaky {
  onResize = () => {};
  sub: any;
  binding() {
    this.sub = (Leaky as any).ea.subscribe('leaky:ping', () => {});
  }
  attached() {
    window.addEventListener('resize', this.onResize);
  }
}

class Tidy {
  onResize = () => {};
  sub: any;
  attached() {
    window.addEventListener('resize', this.onResize);
    this.sub = (Tidy as any).ea.subscribe('tidy:ping', () => {});
  }
  detaching() {
    window.removeEventListener('resize', this.onResize);
    this.sub.dispose();
  }
}

const originalAdd = EventTarget.prototype.addEventListener;
const originalSetInterval = window.setInterval;

describe('hook leak check', () => {
  afterEach(() => {
    expect(EventTarget.prototype.addEventListener).toBe(originalAdd);
    expect(window.setInterval).toBe(originalSetInterval);
  });

  it('refuses when no app root is found', () => {
    const { leaks } = page({ v1: true });
    expect(leaks.start()).toEqual({ error: 'unsupported' });
  });

  it('walks the steps and reports a disposed component that is still alive with its reasons', () => {
    const p = page();
    (Leaky as any).ea = p.ea;
    expect(p.leaks.start()).toEqual({ step: 'first-trip' });
    p.hide(p.show(Leaky, 'leaky-panel'), { dispose: true });
    expect(p.leaks.next()).toEqual({ step: 'second-trip' });
    expect(p.leaks.status()).toEqual({ step: 'second-trip' });
    const second = p.show(Leaky, 'leaky-panel');
    p.hide(second, { dispose: true });
    p.show(Leaky, 'leaky-panel');
    p.tick(11000);
    const result = report(p.leaks.finish(true));
    expect(result.gc).toBe('full');
    expect(result.leaked).toEqual([
      {
        name: 'leaky-panel',
        className: 'Leaky',
        count: 1,
        removedSecondsAgo: 12,
        reasons: [
          { kind: 'listener', target: 'window', type: 'resize', hook: 'attached' },
          { kind: 'message', channel: 'leaky:ping', hook: 'binding' },
        ],
      },
    ]);
    expect(result.kept).toEqual([]);
    expect(result.before?.messageSubscribers).toBe(9);
    expect(result.after?.messageSubscribers).toBe(10);
    expect(p.leaks.status()).toEqual({ step: 'off' });
  });

  it('keeps the leaked rows of the last finished check as plain data until the next start', () => {
    const p = page();
    (Leaky as any).ea = p.ea;
    expect(p.leaks.lastLeaks()).toEqual([]);
    p.leaks.start();
    p.leaks.next();
    p.hide(p.show(Leaky, 'user-card'), { dispose: true });
    p.hide(p.show(Leaky, 'user-card'), { dispose: true });
    p.leaks.finish(true);
    expect(p.leaks.lastLeaks()).toEqual([{ name: 'user-card', count: 2, reason: { kind: 'listener', target: 'window', type: 'resize', hook: 'attached' } }]);
    p.leaks.start();
    expect(p.leaks.lastLeaks()).toEqual([]);
    p.leaks.cancel();
  });

  it('lists the ids of the components removed during the check, without reading them', () => {
    const p = page();
    (Leaky as any).ea = p.ea;
    p.leaks.start();
    const first = p.show(Leaky, 'leaky-panel');
    p.hide(first, { dispose: true });
    p.leaks.next();
    const second = p.show(Leaky, 'leaky-panel');
    p.hide(second);
    p.collected.add(first).add(second);
    expect(p.leaks.removedIds()).toEqual([getInstanceId(first), getInstanceId(second)]);
    p.leaks.cancel();
    expect(p.leaks.removedIds()).toEqual([]);
  });

  it('holds out removed ids only during the second trip, those removed in it included', () => {
    const p = page();
    (Leaky as any).ea = p.ea;
    const live = getInstanceId({});
    p.leaks.start();
    const first = p.show(Leaky, 'leaky-panel');
    p.hide(first, { dispose: true });
    const firstId = getInstanceId(first);
    expect(p.leaks.isHeldOut(firstId)).toBe(false);
    p.leaks.next();
    expect(p.leaks.isHeldOut(firstId)).toBe(true);
    const second = p.show(Leaky, 'leaky-panel');
    p.hide(second);
    expect(p.leaks.isHeldOut(getInstanceId(second))).toBe(true);
    expect(p.leaks.isHeldOut(live)).toBe(false);
    p.leaks.finish(true);
    expect(p.leaks.isHeldOut(firstId)).toBe(false);
    p.leaks.start();
    const third = p.show(Leaky, 'leaky-panel');
    p.hide(third);
    p.leaks.next();
    expect(p.leaks.isHeldOut(getInstanceId(third))).toBe(true);
    p.leaks.cancel();
    expect(p.leaks.isHeldOut(getInstanceId(third))).toBe(false);
  });

  it('ignores first-trip removals, freed components and components active again', () => {
    const p = page();
    (Leaky as any).ea = p.ea;
    p.leaks.start();
    const first = p.show(Leaky, 'leaky-panel');
    p.hide(first, { dispose: true });
    p.leaks.next();
    const freed = p.show(Leaky, 'leaky-panel');
    const freedVm = freed.viewModel;
    p.hide(freed, { dispose: true });
    p.collected.add(freed).add(freedVm);
    const again = p.show(Leaky, 'leaky-panel');
    p.hide(again, { keepView: true });
    again.activate();
    expect(report(p.leaks.finish(true))).toMatchObject({ leaked: [], kept: [] });
  });

  it('keeps a removed component the app still holds for reuse out of the leaks', () => {
    const p = page();
    p.leaks.start();
    p.leaks.next();
    p.hide(p.show(class {}, 'cached-panel'), { keepView: true });
    expect(report(p.leaks.finish(true))).toMatchObject({ leaked: [], kept: [{ name: 'cached-panel', count: 1 }] });
  });

  it('keeps what a cached if of an open dialog holds out of the leaks, and reports it once the dialog is closed', () => {
    for (const [open, leaked, kept] of [[true, [], ['cached-panel']], [false, ['cached-panel'], []]] as const) {
      const p = page();
      const dialog = new Controller({}, { name: 'form-dialog' });
      dialog.isActive = true;
      dialog.children = [p.ifAttr];
      const service = { controllers: [{ controller: dialog }] };
      const { container, aurelia } = p.deps.records()[0] as any;
      container.register(Registration.instance(DI.createInterface('IDialogService'), service));
      Object.assign(aurelia.root.controller, { container, children: [] });
      p.leaks.start();
      p.leaks.next();
      p.hide(p.show(class {}, 'cached-panel'), { keepView: true });
      if (!open) service.controllers = [];
      expect(p.leaks.collectGarbage()).toBe(leaked.length);
      const result = report(p.leaks.finish(true));
      expect([result.leaked.map((row) => row.name), result.kept.map((row) => row.name)]).toEqual([[...leaked], [...kept]]);
    }
  });

  it('reports a component that only an if without cache holds when it left something behind, and else keeps it out', () => {
    for (const [Type, leaked, kept] of [[Leaky, ['a-panel'], []], [Tidy, [], ['a-panel']]] as const) {
      const p = page();
      p.ifAttr.viewModel.cache = false;
      (Type as any).ea = p.ea;
      p.leaks.start();
      p.leaks.next();
      const panel = p.show(Type, 'a-panel');
      p.ifAttr.viewModel.ifView.isActive = false;
      p.hide(panel, { keepView: true });
      const result = report(p.leaks.finish(true));
      expect([result.leaked.map((row) => row.name), result.kept.map((row) => row.name)]).toEqual([[...leaked], [...kept]]);
    }
  });

  it('reports a component nothing in the app holds that is still alive, with no reason when it removed everything', () => {
    const p = page();
    (Tidy as any).ea = p.ea;
    p.leaks.start();
    p.leaks.next();
    p.hide(p.show(Tidy, 'tidy-panel'));
    expect(report(p.leaks.finish(false))).toMatchObject({ gc: 'none', leaked: [{ name: 'tidy-panel', count: 1, reasons: [] }] });
  });

  it('names intervals, signal listeners, document listeners and bound bindings', () => {
    const p = page();
    class Busy {
      timer = 0;
      onKey = () => {};
      onRefresh = { handleSignal() {} };
      binding() {
        this.timer = window.setInterval(() => {}, 100000);
        (p.signaler as any).addSignalListener('refresh', this.onRefresh);
        document.addEventListener('keydown', this.onKey, { capture: true });
        document.body.addEventListener('click', this.onKey);
      }
      attached() {
        (this as any).$controller.bindings = [{ isBound: true }, { isBound: true }, { isBound: false }];
      }
    }
    p.leaks.start();
    p.leaks.next();
    const busy = p.show(Busy, 'busy-panel');
    p.hide(busy);
    const result = report(p.leaks.finish(true));
    window.clearInterval((busy.viewModel as Busy).timer);
    document.removeEventListener('keydown', (busy.viewModel as Busy).onKey, true);
    document.body.removeEventListener('click', (busy.viewModel as Busy).onKey);
    expect(result.leaked[0].reasons).toEqual([
      { kind: 'listener', target: 'document', type: 'keydown', hook: 'binding' },
      { kind: 'interval', hook: 'binding' },
      { kind: 'signal', name: 'refresh', hook: 'binding' },
      { kind: 'bindings', count: 2 },
    ]);
  });

  it('drops a cleared interval and a removed signal listener', () => {
    const p = page();
    class Clean {
      timer = 0;
      listener = {};
      attached() {
        this.timer = window.setInterval(() => {}, 100000);
        (p.signaler as any).addSignalListener('refresh', this.listener);
      }
      detaching() {
        window.clearInterval(this.timer);
        (p.signaler as any).removeSignalListener('refresh', this.listener);
      }
    }
    p.leaks.start();
    p.leaks.next();
    p.hide(p.show(Clean, 'clean-panel'), { dispose: true });
    expect(report(p.leaks.finish(true)).leaked[0].reasons).toEqual([]);
  });

  it('does not attribute calls made outside a wrapped hook', () => {
    const p = page();
    const outside = () => {};
    class Ctor {
      constructor() {
        window.addEventListener('resize', outside);
      }
    }
    p.leaks.start();
    p.leaks.next();
    p.hide(p.show(Ctor, 'ctor-panel'), { dispose: true });
    window.removeEventListener('resize', outside);
    expect(report(p.leaks.finish(true)).leaked[0].reasons).toEqual([]);
  });

  it('restores every wrapper on cancel, only where still ours, and drops the records', () => {
    const p = page();
    (Leaky as any).ea = p.ea;
    const subscribe = EventAggregator.prototype.subscribe;
    p.leaks.start();
    expect(EventTarget.prototype.addEventListener).not.toBe(originalAdd);
    const ours = window.clearInterval;
    const later = function (this: unknown, ...args: any[]) {
      return ours.apply(this, args as any);
    };
    window.clearInterval = later as any;
    p.leaks.next();
    p.hide(p.show(Leaky, 'leaky-panel'), { dispose: true });
    expect(p.leaks.cancel()).toEqual({ step: 'off' });
    expect(EventAggregator.prototype.subscribe).toBe(subscribe);
    expect(window.clearInterval).toBe(later as any);
    window.clearInterval = Object.getPrototypeOf(window).clearInterval ?? globalThis.clearInterval;
    expect(p.leaks.finish(true)).toEqual({ error: 'No leak check is running.' });
    expect(p.leaks.status()).toEqual({ step: 'off' });
  });

  it('ends the check when the report cannot be made', () => {
    const p = page();
    p.leaks.start();
    p.leaks.next();
    p.deps.counts = () => { throw new Error('boom'); };
    expect(p.leaks.finish(true)).toEqual({ error: 'boom' });
    expect(p.leaks.status()).toEqual({ step: 'off' });
    expect(EventTarget.prototype.addEventListener).toBe(originalAdd);
  });

  it('keeps no strong reference to tracked controllers', async () => {
    const realRefs: Array<WeakRef<object>> = [];
    const p = page();
    p.deps.weakRef = (value) => {
      const ref = new WeakRef(value);
      realRefs.push(ref);
      return ref;
    };
    const checker = createLeakCheck(p.deps);
    checker.start();
    checker.next();
    for (let i = 0; i < 10; i++) p.hide(p.show(class {}, 'gone-panel'), { dispose: true });
    const alive = () => realRefs.filter((ref) => ref.deref()).length;
    // JSC scans the stack conservatively: a stale pointer can keep one controller with its view-model, a real reference keeps all ten
    for (let i = 0; i < 20 && alive() > 2; i++) {
      Bun.gc(true);
      await new Promise((r) => setTimeout(r, 0));
    }
    const tracked = realRefs.length;
    const kept = alive();
    // finish before asserting, so a failure does not leave the wrappers on for the next test
    const { leaked } = report(checker.finish(true));
    expect(tracked).toBe(20);
    expect(kept).toBeLessThanOrEqual(2);
    expect(leaked.reduce((sum, { count }) => sum + count, 0)).toBeLessThanOrEqual(1);
  });

  it('reports a removed component whose controller was freed while its view-model is still alive', () => {
    const p = page();
    (Leaky as any).ea = p.ea;
    p.leaks.start();
    p.leaks.next();
    const leaky = p.show(Leaky, 'leaky-panel');
    p.hide(leaky);
    p.collected.add(leaky);
    expect(p.leaks.collectGarbage()).toBe(1);
    expect(report(p.leaks.finish(true)).leaked).toMatchObject([
      { name: 'leaky-panel', count: 1, reasons: [{ kind: 'listener', type: 'resize' }, { kind: 'message', channel: 'leaky:ping' }] },
    ]);
  });

  it('collects garbage by allocation and counts the removed components still alive', () => {
    const p = page();
    let rounds = 0;
    p.deps.pressure = () => rounds++;
    const checker = createLeakCheck(p.deps);
    expect(checker.collectGarbage()).toBe(0);
    checker.start();
    checker.next();
    const gone = p.show(class Gone {}, 'gone-panel');
    const goneVm = gone.viewModel;
    p.hide(gone, { dispose: true });
    p.hide(p.show(class Cached {}, 'cached-panel'), { keepView: true });
    expect(checker.collectGarbage()).toBe(1);
    p.collected.add(gone).add(goneVm);
    expect(checker.collectGarbage()).toBe(0);
    expect(rounds).toBe(2);
    checker.cancel();
  });

  it('names the element selected in Elements and a retaining path from window or a service', () => {
    class UserStore {
      pages = new Map<string, object>();
    }
    const store = new UserStore();
    const q = page();
    (q.deps.records()[0] as any).container.register(Registration.instance(UserStore, store));
    q.leaks.start();
    q.leaks.next();
    const host = document.createElement('div');
    const selected = q.show(class Selected {}, 'selected-panel');
    (selected as any).host = host;
    q.hide(selected, { dispose: true });
    const cached = q.show(class Cached {}, 'cached-page');
    const cachedVm = cached.viewModel;
    q.hide(cached, { dispose: true });
    const stored = q.show(class Stored {}, 'stored-page');
    store.pages.set('home', stored.viewModel);
    q.hide(stored, { dispose: true });
    (window as any).pageCache = { pages: [cachedVm] };
    try {
      const result = report(q.leaks.finish(true, undefined, host));
      const reasons = Object.fromEntries(result.leaked.map((row) => [row.name, row.reasons]));
      expect(reasons['selected-panel']).toEqual([{ kind: 'selected' }]);
      expect(reasons['cached-page']).toEqual([{ kind: 'path', path: 'window.pageCache.pages[0]' }]);
      expect(reasons['stored-page']).toEqual([{ kind: 'path', path: 'service UserStore.pages.get("home")' }]);
    } finally {
      delete (window as any).pageCache;
    }
  });

  it('logs a leaked component and returns its class after the check', () => {
    const logged: unknown[][] = [];
    const p = page();
    p.deps.pageLog = (label, ...values) => logged.push([label, ...values]);
    const checker = createLeakCheck(p.deps);
    class Kept {}
    checker.start();
    checker.next();
    const kept = p.show(Kept, 'kept-panel');
    const viewModel = kept.viewModel;
    p.hide(kept, { dispose: true });
    checker.finish(true);
    expect(checker.source('kept-panel')).toBe(Kept);
    expect(checker.log('kept-panel')).toEqual({ ok: true, found: true });
    expect(logged[0][0]).toBe('kept-panel (still in memory, weak reference)');
    expect(logged[0][1] instanceof WeakRef).toBe(true);
    expect((logged[0][1] as WeakRef<object>).deref() === viewModel).toBe(true);
    expect(checker.source('other')).toEqual({ error: 'Component not found' });
  });
});

describe('hook leak check on Aurelia 1', () => {
  class V1Controller {
    isBound = false;
    isAttached = false;
    view = { isBound: false, bindings: [] as Array<{ isBound: boolean }>, controllers: [] as any[], controller: null };
    container: any;
    constructor(public behavior: any, public viewModel: any) {
      this.container = { element: document.createElement(behavior.elementName ?? 'div') };
    }
    bind() {
      this.isBound = true;
      this.view.isBound = true;
      this.viewModel.bind?.();
    }
    attached() {
      this.isAttached = true;
      this.viewModel.attached?.();
    }
    detached() {
      this.isAttached = false;
      this.viewModel.detached?.();
    }
    unbind() {
      if (!this.isBound) return;
      this.isBound = false;
      this.view.isBound = false;
      this.viewModel.unbind?.();
    }
  }

  class V1EventAggregator {
    eventLookup: Record<string, unknown[]> = {};
    messageHandlers: unknown[] = [];
    publish() {}
    subscribe(channel: string, callback: unknown) {
      const list = (this.eventLookup[channel] ??= []);
      list.push(callback);
      return { dispose: () => list.splice(list.indexOf(callback), 1) };
    }
  }

  class V1Leaky {
    onResize = () => {};
    bind() {
      (V1Leaky as any).ea.subscribe('leaky:ping', () => {});
    }
    attached() {
      window.addEventListener('resize', this.onResize);
    }
  }

  const originalUnbind = V1Controller.prototype.unbind;

  class CompositionEngine {
    ensureViewModel(context: { viewModel: object }) {
      return context;
    }
    createController() {}
  }
  const originalEnsure = CompositionEngine.prototype.ensureViewModel;

  function v1Page() {
    const ea = new V1EventAggregator();
    const signaler = { signal() {}, signals: {} as Record<string, unknown[]> };
    (V1Leaky as any).ea = ea;
    const root = new V1Controller({ elementName: 'app' }, {});
    root.bind();
    const slot = { children: [] as any[] };
    const ifController: any = { behavior: { attributeName: 'if', liftsContent: true }, isBound: true, viewModel: { view: null, cache: true }, container: { viewSlot: slot } };
    root.view.controllers.push(ifController);
    const engine = new CompositionEngine();
    const record = { aurelia: { root }, container: { _resolvers: new Map<string, any>([['ea', { strategy: 0, state: ea }], ['signaler', { strategy: 0, state: signaler }], ['engine', { strategy: 0, state: engine }]]) }, host: document.body, version: 1 } as any;
    let time = 1000;
    const leaks = createLeakCheck({
      records: () => [record],
      win: window,
      getInstanceId,
      counts: () => counts(),
      now: () => time,
      pageLog: () => {},
      weakRef: (value) => ({ deref: () => value }),
    });
    const show = (Type: new () => any, name: string, viewModel = new Type()) => {
      const controller = new V1Controller({ elementName: name }, viewModel);
      const view = { isBound: true, bindings: [], controllers: [controller], controller: null };
      ifController.viewModel.view = view;
      slot.children = [view];
      controller.bind();
      controller.attached();
      return controller;
    };
    const hide = (controller: V1Controller, { cache = false } = {}) => {
      controller.detached();
      controller.unbind();
      slot.children = [];
      ifController.viewModel.cache = cache;
      if (!cache) ifController.viewModel.view = null;
      time += 1000;
    };
    /** The router creates the view model through the engine and runs canActivate and activate before its controller exists */
    const route = (Type: new () => any, name: string) => {
      const viewModel = engine.ensureViewModel({ viewModel: new Type() }).viewModel as any;
      viewModel.canActivate?.();
      viewModel.activate?.();
      return show(Type, name, viewModel);
    };
    return { leaks, show, hide, route, signaler, engine, root, ifController, record };
  }

  it('reports an unbound component that is still alive with its listener and subscription', () => {
    const p = v1Page();
    expect(p.leaks.start()).toEqual({ step: 'first-trip' });
    p.hide(p.show(V1Leaky, 'leaky-panel'));
    p.leaks.next();
    p.hide(p.show(V1Leaky, 'leaky-panel'));
    p.show(V1Leaky, 'leaky-panel');
    expect(report(p.leaks.finish(true)).leaked).toEqual([
      {
        name: 'leaky-panel',
        className: 'V1Leaky',
        count: 1,
        removedSecondsAgo: 1,
        reasons: [
          { kind: 'listener', target: 'window', type: 'resize', hook: 'attached' },
          { kind: 'message', channel: 'leaky:ping', hook: 'bind' },
        ],
      },
    ]);
  });

  it('counts a component whose view a bound if caches as kept for reuse', () => {
    const p = v1Page();
    p.leaks.start();
    p.leaks.next();
    p.hide(p.show(class {}, 'cached-panel'), { cache: true });
    expect(report(p.leaks.finish(true))).toMatchObject({ leaked: [], kept: [{ name: 'cached-panel', count: 1 }] });
  });

  it('counts a cached if in the page of a layout, or in an open dialog, as kept for reuse', () => {
    const inLayout = (p: ReturnType<typeof v1Page>) => {
      const view: any = { isBound: true, bindings: [], controllers: [p.ifController], controller: null };
      view.controller = { behavior: { elementName: 'home-page' }, isBound: true, viewModel: {}, view };
      (p.root.view as any).children = [view];
    };
    const inDialog = (p: ReturnType<typeof v1Page>) => {
      const dialog = { behavior: { elementName: 'form-dialog' }, isBound: true, viewModel: {}, view: { isBound: true, bindings: [], controllers: [p.ifController], controller: null } };
      p.record.container._resolvers.set('dialogs', { strategy: 0, state: { controllers: [{ controller: dialog }], open() {}, hasOpenDialog: true } });
      p.root.container = p.record.container;
    };
    for (const move of [inLayout, inDialog]) {
      const p = v1Page();
      p.root.view.controllers = [];
      move(p);
      p.leaks.start();
      p.leaks.next();
      p.hide(p.show(class {}, 'cached-panel'), { cache: true });
      expect(report(p.leaks.finish(true))).toMatchObject({ leaked: [], kept: [{ name: 'cached-panel', count: 1 }] });
    }
  });

  it('counts the page that a cached layout still holds from before as kept, not as leaked', () => {
    const p = v1Page();
    p.leaks.start();
    p.leaks.next();
    const card = p.show(class {}, 'user-card');
    p.hide(card);
    const pageView = (isBound: boolean, controllers: unknown[]) => {
      const view: any = { isBound, bindings: [], controllers };
      view.controller = { behavior: { elementName: 'home-page' }, isBound, viewModel: {}, view };
      return view;
    };
    (p.root.view as any).children = [pageView(false, [card]), pageView(true, [])];
    expect(report(p.leaks.finish(true))).toMatchObject({ leaked: [], kept: [{ name: 'user-card', count: 1 }] });
  });

  it('counts the default content of a slot in a cached if as kept, and reports it once the slot dropped it', () => {
    const kept = (inSlot: boolean) => {
      const p = v1Page();
      p.leaks.start();
      p.leaks.next();
      const panel = p.show(class {}, 'help-text');
      p.ifController.viewModel.view.controllers = [];
      p.ifController.viewModel.view.slots = { main: { contentView: inSlot ? { isBound: true, bindings: [], controllers: [panel], controller: null } : null } };
      p.hide(panel, { cache: true });
      return report(p.leaks.finish(true));
    };
    expect(kept(true)).toMatchObject({ leaked: [], kept: [{ name: 'help-text', count: 1 }] });
    expect(kept(false)).toMatchObject({ leaked: [{ name: 'help-text', count: 1 }], kept: [] });
  });

  it('names bindings still bound and signalled bindings', () => {
    const p = v1Page();
    p.leaks.start();
    p.leaks.next();
    const panel = p.show(class {}, 'signal-panel');
    const binding = { isBound: true };
    panel.view.bindings.push(binding);
    p.signaler.signals.refresh = [binding];
    p.hide(panel);
    expect(report(p.leaks.finish(true)).leaked[0].reasons).toEqual([
      { kind: 'signal', name: 'refresh' },
      { kind: 'bindings', count: 1 },
    ]);
  });

  it('looks up the signal lists once per report', () => {
    const p = v1Page();
    p.leaks.start();
    p.leaks.next();
    const bindings = ['a', 'b', 'c'].map((name) => {
      const panel = p.show(class {}, `${name}-panel`);
      const binding = { isBound: true };
      panel.view.bindings.push(binding);
      p.hide(panel);
      return binding;
    });
    const signals = { refresh: bindings };
    let lookups = 0;
    Object.defineProperty(p.signaler, 'signals', { get: () => (lookups++, signals) });
    const leaked = report(p.leaks.finish(true)).leaked;
    expect(leaked.map((row: any) => [row.name, row.reasons[0]])).toEqual(['a-panel', 'b-panel', 'c-panel'].map((name) => [name, { kind: 'signal', name: 'refresh' }]));
    expect(lookups).toBe(3);
  });

  class V1LeakyPage {
    activate() {
      (V1Leaky as any).ea.subscribe('leaky:ping', () => {});
    }
  }

  it('attributes a subscription made in activate before the controller exists to the routed component', () => {
    const p = v1Page();
    p.leaks.start();
    p.hide(p.route(V1LeakyPage, 'leaky-page'));
    p.leaks.next();
    p.hide(p.route(V1LeakyPage, 'leaky-page'));
    expect(report(p.leaks.finish(true)).leaked).toEqual([
      { name: 'leaky-page', className: 'V1LeakyPage', count: 1, removedSecondsAgo: 1, reasons: [{ kind: 'message', channel: 'leaky:ping', hook: 'activate' }] },
    ]);
  });

  it('drops what a router hook removes again before the controller binds', () => {
    const p = v1Page();
    const noop = () => {};
    class Tidy {
      canActivate() {
        window.addEventListener('resize', noop);
      }
      activate() {
        window.removeEventListener('resize', noop);
      }
    }
    p.leaks.start();
    p.leaks.next();
    p.hide(p.route(Tidy, 'tidy-page'));
    expect(report(p.leaks.finish(true)).leaked.map((row: any) => [row.name, row.reasons])).toEqual([['tidy-page', []]]);
  });

  it('reports nothing and holds nothing for a routed view model that never binds', async () => {
    const p = v1Page();
    const noop = () => {};
    class Cancelled {
      canActivate() {
        window.addEventListener('resize', noop);
        return false;
      }
    }
    p.leaks.start();
    p.leaks.next();
    const ref = (() => {
      const viewModel = p.engine.ensureViewModel({ viewModel: new Cancelled() }).viewModel as Cancelled;
      viewModel.canActivate();
      return new WeakRef(viewModel);
    })();
    // Linux JSC scans the stack conservatively: a stale pointer can keep it alive until the stack is left
    for (let i = 0; i < 20 && ref.deref(); i++) {
      Bun.gc(true);
      await new Promise((r) => setTimeout(r, 0));
    }
    expect(ref.deref()).toBeUndefined();
    p.hide(p.show(class {}, 'other-panel'));
    expect(report(p.leaks.finish(true)).leaked).toEqual([{ name: 'other-panel', count: 1, removedSecondsAgo: 1, reasons: [] }]);
    window.removeEventListener('resize', noop);
  });

  it('puts back Controller.prototype.unbind when the check ends', () => {
    const p = v1Page();
    p.leaks.start();
    expect(V1Controller.prototype.unbind).not.toBe(originalUnbind);
    p.leaks.next();
    p.leaks.finish(true);
    expect(V1Controller.prototype.unbind).toBe(originalUnbind);
    expect(CompositionEngine.prototype.ensureViewModel).toBe(originalEnsure);
  });
});
