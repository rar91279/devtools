import type { HookCallError, LeakCheckStatus, LeakReason, LeakReport, LeakStep, MemoryCounts, PageListeners } from '../shared/types';
import { v2RootsOf, type AppRecord } from './apps';
import { listRegistrations, registeredInstance, resolverInstance } from './di';
import type { PageLog } from './page-console';
import { methodOwner } from './patch';
import { controllersIn, v1Children, v1Views, v1WithSlots, withDialogs } from './tree';
import { componentName, eventAggregatorOf, signalerOf, v1Records, v1Roots, wrapV1RouteViewModels } from './v1';
import { createPatches, V1_CONTROLLER_HOOKS, V1_ROUTER_HOOKS, type Around } from './vm-hooks';
import { componentNotFound, errorOf, guarded } from './error-text';
import { assign, entriesOf, hasOwn, isArray, isCustomElement, isFunction, isString, keysOf, minOf, ownDesc, round, toText } from './natives';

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
  /** Allocates short-lived memory so the browser runs the full collection queryObjects alone does not */
  pressure?: () => void;
}

interface Tracked {
  ref: Ref<Controller>;
  viewModel: Ref<object> | null;
  host: Ref<object> | null;
  name: string;
  className?: string;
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
  /** Removed while it waited for its routed view model's controller */
  dropped?: true;
}

/** viewModel is set only for an Aurelia 1 router hook that ran before its controller existed; the entry lives only for the call */
type Owner = { componentId: string; hook: string; viewModel?: object };

const DISPOSED = 0b100000;
const ORDER: LeakReason['kind'][] = ['listener', 'message', 'interval', 'signal', 'selected', 'bindings', 'path'];
const STRONG = new Set<LeakReason['kind']>(['listener', 'message', 'interval', 'signal', 'selected']);
const MAX_DEPTH = 8;
const MAX_OBJECTS = 20000;
const MAX_CHILDREN = 1000;
const OWN_GLOBAL = /^(__(AURELIA_DEVTOOLS|au_devtools|REDUX_DEVTOOLS)|\$au\d)/;
const NOT_RUNNING: HookCallError = { error: 'No leak check is running.' };
const captureOf = (options: unknown): boolean => (typeof options === 'boolean' ? options : !!(options as AddEventListenerOptions | undefined)?.capture);
const ownerOf = (obj: any, key: string): any => (hasOwn(obj, key) ? obj : methodOwner(obj, key));
const sameAs = (a: unknown[], b: unknown[]): boolean => a.length === b.length && a.every((value, i) => value === b[i]);
const isNode = (value: any): boolean => typeof value?.nodeType === 'number';
const keyStep = (key: string): string => (/^[A-Za-z_$][\w$]*$/.test(key) ? `.${key}` : `[${toText(key)}]`);
const mapKey = (key: unknown): string => (isString(key) ? toText(key) : typeof key === 'number' || typeof key === 'boolean' ? String(key) : '…');

function allocate(): void {
  for (let round = 0; round < 10; round++) {
    let junk: number[][] | null = [];
    for (let i = 0; i < 200; i++) junk.push(new Array(25000).fill(i));
    junk = null;
  }
}

/** Own data properties, array items, Map values and Set items; getters are never called */
function childrenOf(value: any): Array<[string, unknown]> {
  try {
    if (ArrayBuffer.isView(value)) return [];
    if (value instanceof Map) return [...value].slice(0, MAX_CHILDREN).map(([key, child]) => [`.get(${mapKey(key)})`, child]);
    if (value instanceof Set) return [...value].slice(0, MAX_CHILDREN).map((child, i) => [` (Set item ${i})`, child]);
    if (isArray(value)) return value.slice(0, MAX_CHILDREN).map((child, i) => [`[${i}]`, child]);
    const out: Array<[string, unknown]> = [];
    for (const key of keysOf(value).slice(0, MAX_CHILDREN)) {
      const descriptor = ownDesc(value, key);
      if (descriptor && 'value' in descriptor) out.push([keyStep(key), descriptor.value]);
    }
    return out;
  } catch {
    return [];
  }
}

/** The first path, breadth first, from the roots to each target; bounded in depth and objects */
export function retainingPaths(roots: Array<[string, unknown]>, targets: Set<object>, win?: unknown): Map<object, string> {
  const found = new Map<object, string>();
  const seen = new Set<object>();
  let queue: Array<[object, string]> = [];
  const visit = (value: unknown, path: string): void => {
    if (value === null || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (targets.has(value) && !found.has(value)) found.set(value, path);
    if (!isNode(value) && value !== win) queue.push([value, path]);
  };
  for (const [path, value] of roots) visit(value, path);
  for (let depth = 0; depth < MAX_DEPTH && queue.length && found.size < targets.size; depth++) {
    const level = queue;
    queue = [];
    for (const [value, path] of level) {
      if (seen.size > MAX_OBJECTS) return found;
      for (const [step, child] of childrenOf(value)) visit(child, path + step);
    }
  }
  return found;
}

export function createLeakCheck(deps: LeakCheckDeps) {
  const weakRef = deps.weakRef ?? (<T extends object>(value: T): Ref<T> => new WeakRef(value));
  const pressure = deps.pressure ?? allocate;
  const patches = createPatches();
  let step: LeakStep = 'off';
  let stack: Owner[] = [];
  // Items from a routed view model's router hooks before its controller binds; a view model that never binds is collected with them
  let pending = new WeakMap<object, Item[]>();
  let boundIds = new WeakMap<object, string>();
  let tracked = new WeakMap<Controller, Tracked>();
  let records: Tracked[] = [];
  let removed = new Set<string>();
  let items = new Set<Item>();
  /** Aurelia 1 view factories with view-cache that took a view back during the check */
  let factories: Array<Ref<any>> = [];
  let before: MemoryCounts | null = null;
  let last = new Map<string, { type: unknown; viewModels: Array<Ref<object>> }>();
  let lastRows: Array<{ name: string; count: number; reason?: LeakReason }> = [];
  let agent: true | undefined;

  const v2 = () => deps.records().filter((record) => record.version === 2);
  const roots = (): Controller[] => v2RootsOf(deps.records());
  const withRoot = (): AppRecord[] => [...v2(), ...v1Records(deps.records())];
  const status = (): LeakCheckStatus => ({ step, agent });

  const add = (reason: LeakReason, match: unknown[]): Item | null => {
    const owner = stack[stack.length - 1];
    if (!owner) return null;
    const item: Item = { componentId: owner.componentId, reason: { ...reason, hook: owner.hook } as LeakReason, match };
    if (owner.viewModel) pending.set(owner.viewModel, [...(pending.get(owner.viewModel) ?? []), item]);
    else items.add(item);
    return item;
  };

  const forget = (kind: LeakReason['kind'], match: unknown[]): void => {
    const viewModel = stack[stack.length - 1]?.viewModel;
    for (const item of viewModel ? (pending.get(viewModel) ?? []) : []) {
      if (!item.dropped && item.reason.kind === kind && sameAs(item.match, match)) return void (item.dropped = true);
    }
    for (const item of items) {
      if (item.reason.kind === kind && sameAs(item.match, match)) return void items.delete(item);
    }
  };

  const track = (controller: Controller, disposed: boolean): void => {
    if (!isCustomElement(controller) && !controller?.behavior?.elementName) return;
    let record = tracked.get(controller);
    if (!record) {
      const viewModel = controller.viewModel;
      const host = controller.host ?? controller.container?.element;
      record = {
        ref: weakRef(controller),
        viewModel: viewModel ? weakRef(viewModel) : null,
        host: host ? weakRef(host) : null,
        name: componentName(controller),
        className: (controller.definition?.Type ?? viewModel?.constructor)?.name || undefined,
        type: controller.definition?.Type ?? viewModel?.constructor,
        componentId: deps.getInstanceId(controller),
        at: deps.now(),
        trip: step === 'second-trip' ? 2 : 1,
        disposed: false,
      };
      tracked.set(controller, record);
      records.push(record);
      removed.add(record.componentId);
    }
    if (disposed) record.disposed = true;
    else {
      record.at = deps.now();
      record.trip = step === 'second-trip' ? 2 : 1;
    }
  };

  /** What the call adds belongs to the owner */
  const runAs = (owner: Owner, orig: Function, self: unknown, args: unknown[]): any => {
    stack.push(owner);
    try {
      return orig.apply(self, args);
    } finally {
      stack.pop();
    }
  };

  const hookAround: Around = (orig, self, args, key) => {
    const controller = self?.$controller;
    if (!controller) return orig.apply(self, args);
    return runAs({ componentId: deps.getInstanceId(controller), hook: key }, orig, self, args);
  };

  /** aurelia-templating calls the view model's bind, attached, detached and unbind from the controller's methods of the same name; v1 has no disposed state, so removed means unbound */
  const v1Around: Around = (orig, self, args, key) => {
    if (!self?.behavior?.elementName) return orig.apply(self, args);
    if (key === 'unbind' && self.isBound) track(self, false);
    const componentId = deps.getInstanceId(self);
    const viewModel = self.viewModel;
    if (key === 'bind' && viewModel && typeof viewModel === 'object') {
      boundIds.set(viewModel, componentId);
      for (const item of pending.get(viewModel) ?? []) if (!item.dropped) items.add(assign(item, { componentId }));
      pending.delete(viewModel);
    }
    return runAs({ componentId, hook: key }, orig, self, args);
  };

  /** A router hook of a routed view model: before its controller binds, what it adds waits in pending */
  const routeHookAround: Around = (orig, self, args, key) => {
    if (!self || typeof self !== 'object') return orig.apply(self, args);
    const componentId = boundIds.get(self);
    return runAs(componentId ? { componentId, hook: key } : { componentId: '', hook: key, viewModel: self }, orig, self, args);
  };

  const wrapTree = (controller: Controller, seen: Set<Controller>): void => {
    if (!controller || seen.has(controller)) return;
    seen.add(controller);
    if (isCustomElement(controller)) patches.wrapHooks(controller.viewModel, hookAround);
    for (const child of controllersIn(controller)) wrapTree(child, seen);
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
      if (type && hasOwn(type, '$el')) {
        patches.wrap(type, '$el', (orig, self, args) => {
          const controller = orig.apply(self, args);
          patches.wrapHooks(controller?.viewModel, hookAround);
          return controller;
        });
      }
      wrapTree(root, seen);
    }
    for (const record of v1Records(deps.records())) {
      const proto = methodOwner(record.aurelia.root, 'unbind');
      if (!proto || !V1_CONTROLLER_HOOKS.every((key) => isFunction(proto[key]))) continue;
      for (const key of V1_CONTROLLER_HOOKS) patches.wrap(proto, key, v1Around);
      wrapV1RouteViewModels(patches, record.container, (viewModel) => patches.wrapHooks(viewModel, routeHookAround, V1_ROUTER_HOOKS));
      patches.wrap(methodOwner(record.aurelia.root.view?.viewFactory, 'returnViewToCache'), 'returnViewToCache', (orig, self, args) => {
        if (self.cache && !factories.some((ref) => ref.deref() === self)) factories.push(weakRef(self));
        return orig.apply(self, args);
      });
    }
    const target = (self: unknown): 'window' | 'document' | null => (self === win ? 'window' : self === doc ? 'document' : null);
    const ownersOf = (key: string) => new Set([ownerOf(win, key), ownerOf(doc, key)]);
    // window and document normally share EventTarget.prototype; the wrap is per method owner, so a page that overrides one is covered too
    for (const owner of ownersOf('addEventListener')) {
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
    for (const owner of ownersOf('removeEventListener')) {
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
          const channel = isString(args[0]) ? args[0] : String(args[0]?.name ?? 'message');
          const item = subscription && isFunction(subscription.dispose) ? add({ kind: 'message', channel }, []) : null;
          if (item) {
            const dispose = subscription.dispose;
            subscription.dispose = function (this: unknown, ...rest: unknown[]) {
              item.dropped = true;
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
    agent = undefined;
    stack = [];
    pending = new WeakMap();
    boundIds = new WeakMap();
    tracked = new WeakMap();
    records = [];
    removed = new Set();
    items = new Set();
    factories = [];
    before = null;
  };

  /** Every controller the app can still reach, cached views of template controllers included, active or not; false: only an `if` without cache holds it, until it makes its next view, or an Aurelia 1 view cache.
      Also the view-models that only the container of an Aurelia 1 view holds: a page keeps the layout it was shown in, whose own controller is gone */
  const reachable = (): Map<object, boolean> => {
    const seen = new Map<object, boolean>();
    const visit = (controller: Controller, reused: boolean): void => {
      if (!controller || seen.has(controller)) return;
      seen.set(controller, reused);
      for (const child of controllersIn(controller)) visit(child, reused && (child.isActive || controller.viewModel?.cache !== false));
    };
    roots().flatMap(withDialogs).forEach((root) => visit(root, true));
    const visitV1 = (controller: Controller, reused: boolean): void => {
      if (!controller?.behavior || seen.has(controller)) return;
      seen.set(controller, reused);
      // an if keeps its hidden view while cache is on, also while it is unbound itself
      const cached = controller.behavior.liftsContent ? controller.viewModel?.view : null;
      for (const view of [...v1Views(controller, true), ...v1WithSlots(cached, controller, true)]) {
        if (view.container?.viewModel) seen.set(view.container.viewModel, false);
        for (const child of v1Children(view, controller)) visitV1(child, reused);
      }
    };
    v1Roots(deps.records()).forEach((root) => visitV1(root, true));
    for (const factory of factories) for (const view of factory.deref()?.cache ?? []) visitV1({ behavior: {}, view }, false);
    return seen;
  };

  // aurelia-templating-resources' BindingSignaler keeps signalled bindings in plain arrays
  const signalLists = (): Array<[string, unknown[]]> =>
    withRoot().flatMap((record) => entriesOf<any>(signalerOf(record, registeredInstance)?.signals ?? {}).filter((entry): entry is [string, unknown[]] => isArray(entry[1])));

  const itemsOf = (record: Tracked) => [...items].filter((item) => item.componentId === record.componentId);

  const reasonsOf = (record: Tracked, controller: Controller | null, selected: unknown, signals: () => Array<[string, unknown[]]>): LeakReason[] => {
    const reasons = itemsOf(record).map((item) => item.reason);
    if (selected && record.host?.deref() === selected) reasons.push({ kind: 'selected' });
    const bindings: any[] = controller?.bindings ?? controller?.view?.bindings ?? [];
    const bound = bindings.filter((binding) => binding?.isBound).length;
    if (bound) reasons.push({ kind: 'bindings', count: bound });
    if (controller?.behavior) {
      for (const [name, list] of signals()) if (bindings.some((binding) => list.includes(binding))) reasons.push({ kind: 'signal', name });
    }
    return reasons;
  };

  /** Removed in the second round trip, still in memory, and not held by the app for reuse */
  // Aurelia 1 view-models do not point back at their controller, so a leaked view-model can outlive it
  const candidates = (): { kept: Tracked[]; leaked: Array<{ record: Tracked; controller: Controller | null }> } => {
    const held = reachable();
    const kept: Tracked[] = [];
    const leaked: Array<{ record: Tracked; controller: Controller | null }> = [];
    for (const record of records) {
      if (record.trip !== 2) continue;
      const controller = record.ref.deref() ?? null;
      const viewModel = record.viewModel?.deref();
      if (!controller && !viewModel) continue;
      if (controller?.isActive || controller?.isBound) continue;
      const disposed = !controller || record.disposed || ((controller.state ?? 0) & DISPOSED) === DISPOSED;
      const reused = disposed ? undefined : held.get(controller);
      if (reused || ((reused ?? held.get(viewModel!)) === false && !itemsOf(record).length)) kept.push(record);
      else leaked.push({ record, controller });
    }
    return { kept, leaked };
  };

  const pathRoots = (): Array<[string, unknown]> => {
    const roots: Array<[string, unknown]> = [];
    for (const key of keysOf(deps.win)) {
      if (OWN_GLOBAL.test(key)) continue;
      const descriptor = ownDesc(deps.win, key);
      if (descriptor && 'value' in descriptor) roots.push([`window${keyStep(key)}`, descriptor.value]);
    }
    for (const record of withRoot()) {
      for (const { resolver } of listRegistrations(record.container)) {
        const instance: any = resolverInstance(resolver);
        if (instance && typeof instance === 'object') roots.push([`service ${instance.constructor?.name || 'instance'}`, instance]);
      }
    }
    return roots;
  };

  function classify(gc: boolean, after: MemoryCounts | null, selected: unknown): LeakReport {
    const now = deps.now();
    const leaked = new Map<string, LeakReport['leaked'][number]>();
    const kept = new Map<string, number>();
    const unexplained = new Map<object, LeakReport['leaked'][number]>();
    last = new Map();
    const found = candidates();
    let signals: Array<[string, unknown[]]> | undefined;
    const signalsOnce = () => (signals ??= signalLists());
    for (const record of found.kept) kept.set(record.name, (kept.get(record.name) ?? 0) + 1);
    for (const { record, controller } of found.leaked) {
      const ago = round((now - record.at) / 1000);
      const reasons = reasonsOf(record, controller, selected, signalsOnce);
      let row = leaked.get(record.name);
      if (row) {
        row.count++;
        row.removedSecondsAgo = minOf(row.removedSecondsAgo, ago);
        for (const reason of reasons) if (!row.reasons.some((r) => toText(r) === toText(reason))) row.reasons.push(reason);
      } else {
        row = { name: record.name, ...(record.className ? { className: record.className } : {}), count: 1, removedSecondsAgo: ago, reasons };
        leaked.set(record.name, row);
      }
      if (!reasons.some((reason) => STRONG.has(reason.kind))) {
        for (const target of [controller, record.viewModel?.deref(), record.host?.deref()]) if (target) unexplained.set(target, row);
      }
      const entry = last.get(record.name) ?? { type: record.type, viewModels: [] };
      if (record.viewModel) entry.viewModels.push(record.viewModel);
      last.set(record.name, entry);
    }
    if (unexplained.size) {
      for (const [target, path] of retainingPaths(pathRoots(), new Set(unexplained.keys()), deps.win)) {
        const row = unexplained.get(target)!;
        if (!row.reasons.some((reason) => reason.kind === 'path')) row.reasons.push({ kind: 'path', path });
      }
    }
    for (const row of leaked.values()) row.reasons.sort((x, y) => ORDER.indexOf(x.kind) - ORDER.indexOf(y.kind));
    lastRows = [...leaked.values()].map(({ name, count, reasons: [r] }) => ({ name, count, reason: r }));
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

    /** mine: an agent starts it; the panel does not replace an agent's check */
    start(mine?: true): LeakCheckStatus | HookCallError {
      if (agent && !mine) return { error: 'An agent is checking for leaks. Wait until it has finished, or reload the page.' };
      try {
        if (!withRoot().length) return { error: 'unsupported' };
        end();
        last = new Map();
        lastRows = [];
        step = 'first-trip';
        agent = mine;
        install();
        return status();
      } catch (error) {
        end();
        return errorOf(error);
      }
    },

    /** Ids of every component removed since Start, read from the records without touching the components. */
    removedIds(): string[] {
      return [...removed];
    },

    /** In the second trip a removed component is not read through its weak reference, so nothing the panel asks for keeps it alive for the collection. */
    isHeldOut(id: string): boolean {
      return step === 'second-trip' && removed.has(id);
    },

    /** The second round trip starts: only what it removes counts, against the counts taken now. */
    next(listeners?: Listeners): LeakCheckStatus | HookCallError {
      if (step !== 'first-trip') return NOT_RUNNING;
      before = countsOrNull(listeners);
      step = 'second-trip';
      return status();
    },

    /** Called by the panel right after it ran a full garbage collection (gc true) or could not (gc false). */
    finish(gc: boolean, listeners?: Listeners, selected?: unknown): LeakReport | HookCallError {
      if (step !== 'second-trip') return NOT_RUNNING;
      const report = guarded(() => classify(!!gc, countsOrNull(listeners), selected))();
      end();
      return report;
    },

    /** One round of allocation, then how many removed components would still be reported; the panel repeats it while above 0. */
    collectGarbage(): number {
      if (step !== 'second-trip') return 0;
      try {
        pressure();
        return candidates().leaked.length;
      } catch {
        return 0;
      }
    },

    /** Name, count and first reason of each component the last finished check found, for the agent's issues tool. */
    lastLeaks: () => lastRows,

    /** The panel cancels only its own check; all also ends an agent's */
    cancel(all?: true): LeakCheckStatus {
      if (agent && !all) return status();
      end();
      last = new Map();
      return status();
    },

    /** The class of a component the last check found still in memory, for Open in Sources. */
    source(name: string): unknown {
      return last.get(name)?.type ?? componentNotFound();
    },

    log(name: string): { ok: true; found: boolean } | HookCallError {
      const entry = last.get(name);
      if (!entry) return componentNotFound();
      const alive = entry.viewModels.map((ref) => ref.deref()).filter(Boolean);
      // a WeakRef lets the component go once the user is done looking at it
      const refs = alive.map((viewModel) => new WeakRef(viewModel as object));
      deps.pageLog(`${name} (still in memory, weak reference)`, ...(refs.length === 1 ? refs : [refs]));
      return { ok: true, found: alive.length > 0 };
    },
  };
}
