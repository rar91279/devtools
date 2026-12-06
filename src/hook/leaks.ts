import type { HookCallError, LeakCheckStatus, LeakReason, LeakReport, LeakStep, MemoryCounts, PageListeners } from '../shared/types';
import type { AppRecord } from './apps';
import { registeredInstance } from './di';
import type { PageLog } from './page-console';
import { methodOwner } from './patch';
import { v1Views, viewsOf } from './tree';
import { componentName, eventAggregatorOf, signalerOf } from './v1';
import { createPatches, type Around } from './vm-hooks';

type Controller = any;
type Ref<T> = { deref(): T | undefined };
type Listeners = { window?: PageListeners; document?: PageListeners };

export interface LeakCheckDeps {
  records: () => AppRecord[];
  win: any;
  getInstanceId: (controller: Controller) => string;
  counts: (listeners?: Listeners) => MemoryCounts | HookCallError;
  now: () => number;
  pageLog: PageLog;
  weakRef?: <T extends object>(value: T) => Ref<T>;
}

interface Tracked {
  ref: Ref<Controller>;
  viewModel: Ref<object> | null;
  host: Ref<object> | null;
  name: string;
  type: unknown;
  componentId: string;
  at: number;
  trip: 1 | 2;
  disposed: boolean;
}

interface Item {
  componentId: string;
  reason: LeakReason;
  /** Identities a removal call must match: target, type, listener and capture; an interval id; a signal name and listener. */
  match: unknown[];
}

const DISPOSED = 0b100000;
const V1_CONTROLLER = ['bind', 'attached', 'detached', 'unbind'];
const ORDER: LeakReason['kind'][] = ['listener', 'message', 'interval', 'signal', 'bindings'];
const NOT_RUNNING: HookCallError = { error: 'No leak check is running.' };
const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const captureOf = (options: unknown): boolean => (typeof options === 'boolean' ? options : !!(options as AddEventListenerOptions | undefined)?.capture);
const ownerOf = (obj: any, key: string): any => (Object.prototype.hasOwnProperty.call(obj, key) ? obj : methodOwner(obj, key));
const sameAs = (a: unknown[], b: unknown[]): boolean => a.length === b.length && a.every((value, i) => value === b[i]);

export function createLeakCheck(deps: LeakCheckDeps) {
  const weakRef = deps.weakRef ?? (<T extends object>(value: T): Ref<T> => new WeakRef(value));
  const patches = createPatches();
  let step: LeakStep = 'off';
  let stack: Array<{ componentId: string; hook: string }> = [];
  let tracked = new WeakMap<Controller, Tracked>();
  let records: Tracked[] = [];
  let items = new Set<Item>();
  let before: MemoryCounts | null = null;
  let last = new Map<string, { type: unknown; viewModels: Array<Ref<object>> }>();

  const v2 = () => deps.records().filter((record) => record.version === 2);
  const roots = (): Controller[] => v2().map((record) => record.aurelia?.root?.controller).filter(Boolean);
  const v1Roots = (): Controller[] => deps.records().filter((record) => record.version === 1 && record.aurelia?.root?.behavior).map((record) => record.aurelia.root);
  const withRoot = (): AppRecord[] => [...v2(), ...deps.records().filter((record) => record.version === 1 && record.aurelia?.root?.behavior)];
  const status = (): LeakCheckStatus => ({ step });

  const add = (reason: LeakReason, match: unknown[]): Item | null => {
    const owner = stack[stack.length - 1];
    if (!owner) return null;
    const item: Item = { componentId: owner.componentId, reason: { ...reason, hook: owner.hook } as LeakReason, match };
    items.add(item);
    return item;
  };

  const forget = (kind: LeakReason['kind'], match: unknown[]): void => {
    for (const item of items) {
      if (item.reason.kind === kind && sameAs(item.match, match)) return void items.delete(item);
    }
  };

  const track = (controller: Controller, disposed: boolean): void => {
    if (controller?.vmKind !== 'customElement' && !controller?.behavior?.elementName) return;
    let record = tracked.get(controller);
    if (!record) {
      const viewModel = controller.viewModel;
      const host = controller.host ?? controller.container?.element;
      record = {
        ref: weakRef(controller),
        viewModel: viewModel ? weakRef(viewModel) : null,
        host: host ? weakRef(host) : null,
        name: componentName(controller),
        type: controller.definition?.Type ?? viewModel?.constructor,
        componentId: deps.getInstanceId(controller),
        at: deps.now(),
        trip: step === 'second-trip' ? 2 : 1,
        disposed: false,
      };
      tracked.set(controller, record);
      records.push(record);
    }
    if (disposed) record.disposed = true;
    else {
      record.at = deps.now();
      record.trip = step === 'second-trip' ? 2 : 1;
    }
  };

  const hookAround: Around = (orig, self, args, key) => {
    const controller = self?.$controller;
    if (!controller) return orig.apply(self, args);
    stack.push({ componentId: deps.getInstanceId(controller), hook: key });
    try {
      return orig.apply(self, args);
    } finally {
      stack.pop();
    }
  };

  /** aurelia-templating calls the view model's bind, attached, detached and unbind from the controller's methods of the same name; v1 has no disposed state, so removed means unbound */
  const v1Around: Around = (orig, self, args, key) => {
    if (!self?.behavior?.elementName) return orig.apply(self, args);
    if (key === 'unbind' && self.isBound) track(self, false);
    stack.push({ componentId: deps.getInstanceId(self), hook: key });
    try {
      return orig.apply(self, args);
    } finally {
      stack.pop();
    }
  };

  const wrapTree = (controller: Controller, seen: Set<Controller>): void => {
    if (!controller || seen.has(controller)) return;
    seen.add(controller);
    if (controller.vmKind === 'customElement') patches.wrapHooks(controller.viewModel, hookAround);
    for (const child of [...(controller.children ?? []), ...viewsOf(controller)]) wrapTree(child, seen);
  };

  const install = (): void => {
    const win = deps.win;
    const doc = win.document;
    const seen = new Set<Controller>();
    for (const root of roots()) {
      const proto = methodOwner(root, 'deactivate');
      if (proto) {
        patches.wrap(proto, 'deactivate', (orig, self, args) => (track(self, false), orig.apply(self, args)));
        patches.wrap(proto, 'dispose', (orig, self, args) => (track(self, true), orig.apply(self, args)));
      }
      const type = root.constructor;
      if (type && Object.prototype.hasOwnProperty.call(type, '$el')) {
        patches.wrap(type, '$el', (orig, self, args) => {
          const controller = orig.apply(self, args);
          patches.wrapHooks(controller?.viewModel, hookAround);
          return controller;
        });
      }
      wrapTree(root, seen);
    }
    for (const root of v1Roots()) {
      const proto = methodOwner(root, 'unbind');
      if (!proto || !V1_CONTROLLER.every((key) => typeof proto[key] === 'function')) continue;
      for (const key of V1_CONTROLLER) patches.wrap(proto, key, v1Around);
    }
    const target = (self: unknown): 'window' | 'document' | null => (self === win ? 'window' : self === doc ? 'document' : null);
    // window and document normally share EventTarget.prototype; the wrap is per method owner, so a page that overrides one is covered too
    for (const owner of new Set([ownerOf(win, 'addEventListener'), ownerOf(doc, 'addEventListener')])) {
      patches.wrap(owner, 'addEventListener', (orig, self, args) => {
        const on = stack.length ? target(self) : null;
        const [type, listener, options] = args;
        // shortcut: once and signal listeners remove themselves without removeEventListener, so they are not tracked; track them if they show up as false leaks
        if (on && listener && !(options as AddEventListenerOptions | undefined)?.once && !(options as AddEventListenerOptions | undefined)?.signal) {
          forget('listener', [self, type, listener, captureOf(options)]);
          add({ kind: 'listener', target: on, type: String(type) }, [self, type, listener, captureOf(options)]);
        }
        return orig.apply(self, args);
      });
    }
    for (const owner of new Set([ownerOf(win, 'removeEventListener'), ownerOf(doc, 'removeEventListener')])) {
      patches.wrap(owner, 'removeEventListener', (orig, self, args) => {
        if (target(self)) forget('listener', [self, args[0], args[1], captureOf(args[2])]);
        return orig.apply(self, args);
      });
    }
    patches.wrap(win, 'setInterval', (orig, self, args) => {
      const id = orig.apply(self, args);
      add({ kind: 'interval' }, [id]);
      return id;
    });
    patches.wrap(win, 'clearInterval', (orig, self, args) => {
      forget('interval', [args[0]]);
      return orig.apply(self, args);
    });
    for (const record of withRoot()) {
      const ea = eventAggregatorOf(record, registeredInstance);
      const eaProto = ea && methodOwner(ea, 'subscribe');
      if (eaProto) {
        patches.wrap(eaProto, 'subscribe', (orig, self, args) => {
          const subscription = orig.apply(self, args);
          const channel = typeof args[0] === 'string' ? args[0] : String(args[0]?.name ?? 'message');
          const item = subscription && typeof subscription.dispose === 'function' ? add({ kind: 'message', channel }, []) : null;
          if (item) {
            const dispose = subscription.dispose;
            subscription.dispose = function (this: unknown, ...rest: unknown[]) {
              items.delete(item);
              return dispose.apply(this, rest);
            };
          }
          return subscription;
        });
      }
      const signaler = signalerOf(record, registeredInstance);
      const signalProto = signaler && methodOwner(signaler, 'addSignalListener');
      if (signalProto) {
        patches.wrap(signalProto, 'addSignalListener', (orig, self, args) => {
          add({ kind: 'signal', name: String(args[0]) }, [self, args[0], args[1]]);
          return orig.apply(self, args);
        });
        const removeProto = methodOwner(signaler, 'removeSignalListener');
        if (removeProto) {
          patches.wrap(removeProto, 'removeSignalListener', (orig, self, args) => {
            forget('signal', [self, args[0], args[1]]);
            return orig.apply(self, args);
          });
        }
      }
    }
  };

  const end = (): void => {
    patches.restore();
    step = 'off';
    stack = [];
    tracked = new WeakMap();
    records = [];
    items = new Set();
    before = null;
  };

  /** Every controller the app can still reach, cached views of template controllers included, active or not. */
  const reachable = (): Set<Controller> => {
    const seen = new Set<Controller>();
    const visit = (controller: Controller): void => {
      if (!controller || seen.has(controller)) return;
      seen.add(controller);
      for (const child of [...(controller.children ?? []), ...viewsOf(controller)]) visit(child);
    };
    roots().forEach(visit);
    const visitV1 = (controller: Controller): void => {
      if (!controller?.behavior || seen.has(controller)) return;
      seen.add(controller);
      // a bound if keeps its hidden view while cache is on
      const cached = controller.isBound && controller.behavior.liftsContent ? controller.viewModel?.view : null;
      for (const view of [...v1Views(controller), cached]) {
        if (!Array.isArray(view?.controllers)) continue;
        for (const child of view.controller && view.controller !== controller ? [view.controller] : view.controllers) visitV1(child);
      }
    };
    v1Roots().forEach(visitV1);
    return seen;
  };

  const reasonsOf = (record: Tracked, controller: Controller): LeakReason[] => {
    const reasons = [...items].filter((item) => item.componentId === record.componentId).map((item) => item.reason);
    const bindings: any[] = controller.bindings ?? controller.view?.bindings ?? [];
    const bound = bindings.filter((binding) => binding?.isBound).length;
    if (bound) reasons.push({ kind: 'bindings', count: bound });
    if (controller.behavior) {
      // aurelia-templating-resources' BindingSignaler keeps signalled bindings in plain arrays
      for (const record of withRoot()) {
        for (const [name, list] of Object.entries<any>(signalerOf(record, registeredInstance)?.signals ?? {})) {
          if (Array.isArray(list) && bindings.some((binding) => list.includes(binding))) reasons.push({ kind: 'signal', name });
        }
      }
    }
    return reasons.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind));
  };

  function classify(gc: boolean, after: MemoryCounts | null): LeakReport {
    const now = deps.now();
    const held = reachable();
    const leaked = new Map<string, LeakReport['leaked'][number]>();
    const kept = new Map<string, number>();
    last = new Map();
    for (const record of records) {
      const controller = record.trip === 2 ? record.ref.deref() : undefined;
      if (!controller || controller.isActive || controller.isBound) continue;
      const disposed = record.disposed || ((controller.state ?? 0) & DISPOSED) === DISPOSED;
      if (!disposed && held.has(controller)) {
        kept.set(record.name, (kept.get(record.name) ?? 0) + 1);
        continue;
      }
      const ago = Math.round((now - record.at) / 1000);
      const reasons = reasonsOf(record, controller);
      const row = leaked.get(record.name);
      if (row) {
        row.count++;
        row.removedSecondsAgo = Math.min(row.removedSecondsAgo, ago);
        for (const reason of reasons) if (!row.reasons.some((r) => JSON.stringify(r) === JSON.stringify(reason))) row.reasons.push(reason);
      } else leaked.set(record.name, { name: record.name, count: 1, removedSecondsAgo: ago, reasons });
      const entry = last.get(record.name) ?? { type: record.type, viewModels: [] };
      if (record.viewModel) entry.viewModels.push(record.viewModel);
      last.set(record.name, entry);
    }
    return {
      gc: gc ? 'full' : 'none',
      leaked: [...leaked.values()],
      kept: [...kept].map(([name, count]) => ({ name, count })),
      before,
      after,
    };
  }

  const countsOrNull = (listeners?: Listeners): MemoryCounts | null => {
    const result = deps.counts(listeners);
    return 'error' in result ? null : result;
  };

  return {
    status,

    start(): LeakCheckStatus | HookCallError {
      try {
        if (!withRoot().length) return { error: 'unsupported' };
        end();
        last = new Map();
        step = 'first-trip';
        install();
        return status();
      } catch (error) {
        end();
        return { error: errorText(error) };
      }
    },

    /** The second round trip starts: only what it removes counts, against the counts taken now. */
    next(listeners?: Listeners): LeakCheckStatus | HookCallError {
      if (step !== 'first-trip') return NOT_RUNNING;
      before = countsOrNull(listeners);
      step = 'second-trip';
      return status();
    },

    /** Called by the panel right after it ran a full garbage collection (gc true) or could not (gc false). */
    finish(gc: boolean, listeners?: Listeners): LeakReport | HookCallError {
      if (step !== 'second-trip') return NOT_RUNNING;
      try {
        return classify(!!gc, countsOrNull(listeners));
      } catch (error) {
        return { error: errorText(error) };
      } finally {
        end();
      }
    },

    cancel(): LeakCheckStatus {
      end();
      last = new Map();
      return status();
    },

    /** The class of a component the last check found still in memory, for Open in Sources. */
    source(name: string): unknown {
      return last.get(name)?.type ?? { error: 'Component not found' };
    },

    log(name: string): { ok: true; found: boolean } | HookCallError {
      const entry = last.get(name);
      if (!entry) return { error: 'Component not found' };
      const alive = entry.viewModels.map((ref) => ref.deref()).filter(Boolean);
      deps.pageLog(`${name} (still in memory)`, ...(alive.length === 1 ? alive : [alive]));
      return { ok: true, found: alive.length > 0 };
    },
  };
}
