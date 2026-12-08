import { listen } from './listen';
import type { ErrorEntry, HookCallError, PageLoad, PerformanceTrackConfig, TimelineConfig, TimelineLayer, TimelineRow, TimelineSnapshot } from '../shared/types';
import type { AppRecord } from './apps';
import { componentLabel, createPerformanceTrack, eventLabel, messageLabel, routerLabel, type PerformanceTrack } from './performance-track';
import { bindingHosts, viewsOf, type WalkedController } from './tree';
import { methodOwner, wrapOnce } from './patch';
import { pageLoadNavigation, redirectOf, rootedPath, routedComponents } from './router';
import { V1_NAVIGATION_PREFIX, v1NavigationEvent, v1RoutedComponents } from './router-v1';
import { componentName, eventAggregatorOf, handlerType, v1Roots } from './v1';
import { createV1BindingOwners } from './v1-bindings';
import { V1_CONTROLLER_HOOKS } from './vm-hooks';
import type { Profiler } from './profiler';
import type { PendingActivations } from './pending';
import { siteFromStack } from './message-log';
import { previewValue } from '../shared/value-preview';

type Controller = any;

export interface TimelineDeps {
  getAppRecords: () => AppRecord[];
  walkControllers: (roots: Controller[]) => Iterable<WalkedController>;
  getInstanceId: (controller: Controller) => string;
  sanitize: (value: unknown) => unknown;
  unparse?: (ast: unknown) => string;
  emit: (kind: 'timeline', row: TimelineRow) => void;
  protoOf: (obj: unknown, ctorName: string) => any;
  getByName: (container: unknown, name: string) => any;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  win?: any;
  track?: PerformanceTrack;
  pageLoad?: () => PageLoad | undefined;
  /** Throws and rejections of activate/deactivate (Aurelia 1: throws of bind/attached/detached/unbind); when set, the lifecycle wrapper is installed even while nothing records. */
  onError?: (error: unknown, controller: Controller) => void;
  /** While on, the lifecycle wrapper reports custom element spans, the event tap triggers and the publish tap navigations to it. */
  profiler?: Pick<Profiler, 'on' | 'enter' | 'leave' | 'fail' | 'event' | 'navigation'>;
  /** While on, activations that return a promise are tracked until they settle. */
  pending?: Pick<PendingActivations, 'on' | 'start' | 'end'>;
}

export interface Timeline {
  configure(cfg?: Partial<TimelineConfig>): TimelineConfig | HookCallError;
  get(sinceSeq?: number): TimelineSnapshot | HookCallError;
  clear(): true | HookCallError;
  /** added: only these controllers can bring a new binding class; omitted, the whole app is walked */
  onTreeChanged(added?: Controller[]): void;
  configurePerformanceTrack(cfg?: { enabled?: boolean }): PerformanceTrackConfig | HookCallError;
  /** The hook's one publish patch also feeds the Messaging log; returns whether an event aggregator is patched. */
  tapPublish(listener: PublishTap | null): boolean;
  recordError(entry: ErrorEntry): void;
  /** A change of a property watched with Log changes or Break on change. */
  recordChange(controller: Controller, prop: string, oldValue: unknown, newValue: unknown): void;
  /** An Aurelia warning printed to the Console; the stack is read only for a new text. */
  recordWarning(text: string, stack: () => string): void;
  /** Whether a warning would be recorded now, so the caller can skip building its text. */
  readonly recordsWarnings: boolean;
  /** The element an events row was recorded on, while it is still on the page. */
  target(rowId: string): Element | HookCallError;
  /** An Aurelia 2 controller seen before its app is listed, so recording from startup can patch before the first activate. */
  onController(controller: Controller): void;
}

export type PublishTap = (ea: any, channel: unknown, message: unknown) => void;

const ALL_LAYERS: TimelineLayer[] = ['events', 'event-bus', 'navigation', 'errors', 'warnings'];
const MAX_WARNINGS = 200;
const WARNING_TITLE_MAX = 200;
const MIN_BUFFER = 50;
const MAX_BUFFER = 5000;
const TARGET_MAX = 60;
const HANDLER_MAX = 120;
const CHANGE_PREVIEW_MAX = 60;
const changePreview = (value: unknown) => previewValue(value).slice(0, CHANGE_PREVIEW_MAX);
const MAX_PENDING_NAVIGATIONS = 20;
const ROUTER_PREFIX = 'au:router:';
const NAV_RESULTS: Record<string, string> = { 'navigation-end': 'end', 'navigation-cancel': 'cancel', 'navigation-error': 'error' };
const navigationTitle = (kind: string, path: string, detail: Record<string, unknown>): string => {
  if (kind === 'navigation-start') return `Navigating to ${path}`;
  if (kind === 'navigation-cancel') return `Navigation to ${path} cancelled`;
  if (kind === 'navigation-error') return `Navigation to ${path} failed: ${detail.error}`;
  if (kind === 'navigation-end') return detail.redirectedFrom ? `Navigated to ${path} (redirected from ${detail.redirectedFrom})` : `Navigated to ${path}`;
  return kind;
};
const EVENT_FIELDS = ['type', 'isTrusted', 'key', 'code', 'button', 'clientX', 'clientY'];

/** Epoch milliseconds with sub-millisecond precision; Timeline rows and store actions share it, so their times compare directly. */
export const timelineClock = (): number => performance.timeOrigin + performance.now();

const errorOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const clampBuffer = (size: unknown, fallback: number): number => {
  const n = Number(size);
  return Number.isFinite(n) ? Math.min(MAX_BUFFER, Math.max(MIN_BUFFER, Math.round(n))) : fallback;
};

function describeTarget(el: any): string | undefined {
  if (!el?.tagName) return undefined;
  const id = el.id ? `#${el.id}` : '';
  const classes = typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
  return `${el.tagName.toLowerCase()}${id}${classes}`.slice(0, TARGET_MAX);
}

// ListenerBinding, and @aurelia/state's StateDispatchBinding (click.dispatch), which has no targetEvent
const isEventBinding = (b: any): boolean => typeof b?.handleEvent === 'function' && 'ast' in b;
const hasOwn = (obj: object, key: string): boolean => Object.prototype.hasOwnProperty.call(obj, key);
// aurelia-binding Listener (trigger, delegate, capture); a .call binding has callSource but no targetEvent
const isV1Listener = (b: any): boolean => {
  const proto = Object.getPrototypeOf(b);
  return hasOwn(b, 'targetEvent') && hasOwn(b, 'delegationStrategy') && !!proto && hasOwn(proto, 'handleEvent') && hasOwn(proto, 'callSource');
};

function subscribersOf(ea: any, channel: any): number {
  if (typeof channel === 'string') return ea.eventLookup?.[channel]?.length ?? 0;
  const handlers: any[] = Array.isArray(ea.messageHandlers) ? ea.messageHandlers : [];
  return handlers.filter((h) => typeof handlerType(h) === 'function' && channel instanceof (handlerType(h) as Function)).length;
}

// ViewportInstructionTree.toString() is debug text; toPath() is the readable route
function instructionsText(instructions: any): string {
  if (instructions == null) return '';
  try {
    if (typeof instructions.toPath === 'function') return String(instructions.toPath());
  } catch {}
  return String(instructions);
}

type Flags = { events: boolean; bus: boolean; nav: boolean; errors: boolean; warnings: boolean; tap?: boolean };
type Gate = { events: boolean; busOrNav: boolean; lifecycle: boolean; nav: boolean };

const gateFor = (rec: Flags, tracking: boolean): Gate => ({
  events: rec.events || tracking,
  busOrNav: rec.bus || rec.nav || !!rec.tap || tracking,
  lifecycle: tracking,
  nav: rec.nav,
});

export function createTimeline(deps: TimelineDeps): Timeline {
  let config: TimelineConfig = { recording: false, layers: [...ALL_LAYERS], bufferSize: 500 };
  const track = deps.track ?? createPerformanceTrack({ perf: performance });
  const rec: Flags = { events: false, bus: false, nav: false, errors: false, warnings: false };
  // One precomputed boolean per wrapper, so a call costs one check while Timeline and track are both off
  const gate: Gate = gateFor(rec, false);
  const patched = { bus: false, lifecycle: false, v1Lifecycle: false, v1Events: false, nav: false };
  const v1Owners = createV1BindingOwners();
  const indexV1 = () => v1Owners.index(v1Roots(deps.getAppRecords()));
  // Listeners outside every walked view, so each costs one walk per tree change or v1 attached instead of one per event
  let v1Misses = new WeakSet<object>();
  let v1Missed = false;
  let misses = new WeakSet<object>();
  const forgetV1Misses = () => {
    v1Misses = new WeakSet();
    v1Missed = false;
  };
  const navStarts = new Map<unknown, { start: number; instructions: string; trigger: string }>();
  let rows: TimelineRow[] = [];
  // Weak, and pruned with the buffer, so a recorded row never keeps a removed node alive
  const targets = new Map<string, WeakRef<Element>>();
  let seq = 0;
  let dropped = 0;
  let owners = new WeakMap<object, Controller>();
  let pageLoadPushed = false;
  let publishTap: PublishTap | null = null;
  let v1Navigating = false;
  let v1Navigation = 0;
  let historyRows: Array<Omit<TimelineRow, 'id' | 'seq'>> = [];
  let warnings = new Map<string, TimelineRow>();

  const v2Records = () => deps.getAppRecords().filter((r) => r.version === 2 && r.aurelia?.root?.controller);
  const versionOf = (): 1 | 2 | null => {
    const records = deps.getAppRecords();
    if (records.some((r) => r.version === 2)) return 2;
    return records.length ? 1 : null;
  };

  function* bindingControllers(): Generator<Controller> {
    const seen = new Set<Controller>();
    const roots = v2Records().map((r) => r.aurelia.root.controller);
    for (const { controller } of deps.walkControllers(roots)) {
      for (const c of [controller, ...viewsOf(controller)]) {
        if (seen.has(c)) continue;
        seen.add(c);
        yield c;
      }
    }
  }

  const trim = () => {
    while (rows.length > config.bufferSize) {
      targets.delete(rows.shift()!.id);
      dropped++;
    }
  };

  const push = (row: Omit<TimelineRow, 'id' | 'seq'>): TimelineRow => {
    const next = ++seq;
    const full = { ...row, id: `tl-${next}`, seq: next } as TimelineRow;
    rows.push(full);
    trim();
    deps.emit('timeline', full);
    return full;
  };

  const ownerOf = (binding: object): Controller | undefined => {
    if (owners.has(binding)) return owners.get(binding);
    if (misses.has(binding)) return undefined;
    owners = new WeakMap();
    for (const c of bindingControllers()) {
      let owner = c;
      while (owner && owner.vmKind !== 'customElement') owner = owner.parent;
      for (const b of c.bindings ?? []) if (b && typeof b === 'object') owners.set(b, owner);
    }
    if (!owners.has(binding)) misses.add(binding);
    return owners.get(binding);
  };

  const v1OwnerOf = (binding: object): Controller | undefined => {
    if (!v1Owners.holderOf(binding) && !v1Misses.has(binding)) indexV1();
    const holder = v1Owners.holderOf(binding);
    if (!holder) {
      v1Misses.add(binding);
      v1Missed = true;
    }
    return holder?.owner;
  };

  const componentOf = (controller: Controller) =>
    controller ? { componentId: deps.getInstanceId(controller), componentName: componentName(controller) } : {};

  const handlerOf = (binding: any): string | undefined => {
    try {
      if (binding.sourceExpression) return String(binding.sourceExpression).slice(0, HANDLER_MAX) || undefined;
      return deps.unparse?.(binding.ast) || undefined;
    } catch {
      return undefined;
    }
  };

  const eventType = (binding: any, event: any): string => String(event?.type ?? binding.targetEvent ?? 'event');

  function recordEvent(binding: any, event: any, owner: Controller | undefined): TimelineRow {
    const detail: Record<string, string> = {};
    const element = binding.target ?? event?.currentTarget;
    const target = describeTarget(element);
    if (target) detail.target = target;
    const handler = handlerOf(binding);
    if (handler) detail.handler = handler;
    const payload: Record<string, unknown> = {};
    for (const key of EVENT_FIELDS) if (event?.[key] !== undefined) payload[key] = event[key];
    if (event?.target?.value !== undefined) payload['target.value'] = event.target.value;
    if (event?.target?.checked !== undefined) payload['target.checked'] = event.target.checked;
    const row = push({
      layer: 'events',
      t: deps.now(),
      title: eventType(binding, event),
      ...componentOf(owner),
      payload: deps.sanitize(payload),
      detail,
    });
    if (element?.nodeType === 1) targets.set(row.id, new WeakRef(element));
    return row;
  }

  function spanEvent(binding: any, event: any, start: number, v1: boolean): void {
    const type = eventType(binding, event);
    const target = describeTarget(binding.target ?? event?.currentTarget);
    const handler = handlerOf(binding);
    const component = componentName(v1 ? v1OwnerOf(binding) : ownerOf(binding));
    const properties: Record<string, string> = {};
    if (target) properties.target = target;
    if (handler) properties.handler = handler;
    if (component) properties.component = String(component);
    track.span('Events', eventLabel(type, handler ?? '?'), start, track.now(), {
      color: 'primary',
      tooltip: target ? `${type} on ${target}` : type,
      properties,
    });
  }

  function spanNavigation(kind: string, msg: any): void {
    if (kind === 'navigation-start') {
      navStarts.set(msg.id, {
        start: track.now(),
        instructions: instructionsText(msg.instructions),
        trigger: msg.trigger != null ? String(msg.trigger) : '',
      });
      if (navStarts.size > MAX_PENDING_NAVIGATIONS) navStarts.delete(navStarts.keys().next().value);
      return;
    }
    const result = NAV_RESULTS[kind];
    const pending = result ? navStarts.get(msg.id) : undefined;
    if (!pending) return;
    navStarts.delete(msg.id);
    const failed = result !== 'end';
    const instructions = pending.instructions || instructionsText(msg.instructions);
    const properties: Record<string, string> = {};
    if (pending.trigger) properties.trigger = pending.trigger;
    properties.instructions = instructions;
    properties.result = result;
    const path = routerLabel(instructions, false);
    track.span('Router', routerLabel(instructions, failed), pending.start, track.now(), {
      color: failed ? 'error' : 'secondary',
      tooltip: pending.trigger ? `navigation ${path} (${pending.trigger})` : `navigation ${path}`,
      properties,
    });
  }

  type Routed = Array<{ name: string; controller: Controller | null }>;
  function pushNavigation(kind: string, path: string, detail: Record<string, string | number | null>, routed: Routed, payload: unknown): void {
    detail.path = path;
    let component = {};
    if (routed.length) {
      detail.components = routed.map((entry) => entry.name).join(' > ');
      component = componentOf(routed[routed.length - 1].controller);
    }
    push({ layer: 'navigation', t: deps.now(), title: navigationTitle(kind, path, detail), ...component, payload, detail });
  }

  function recordV1Navigation(v1Kind: string, args: any): void {
    if (v1Kind === 'processing') {
      v1Navigating = true;
      v1Navigation++;
      historyRows = [];
    } else if (v1Kind === 'complete') {
      // Until the next task: Back's popstate can reach the hook after the router finished handling it
      const navigation = v1Navigation;
      deps.setTimeout(() => {
        if (navigation === v1Navigation) v1Navigating = false;
      }, 0);
    }
    const event = v1NavigationEvent(v1Kind, args);
    if (!event) return;
    const kind = event.channel.slice(ROUTER_PREFIX.length);
    if (profiler?.on) profiler.navigation(kind, event.id, routerLabel(event.instructions, false), event.error);
    if (track.on) spanNavigation(kind, event);
    if (!rec.nav) return;
    pageLoadPushed = true;
    const detail: Record<string, string | number | null> = { instructions: event.instructions };
    if (event.id != null) detail.id = event.id;
    if (event.error != null) detail.error = event.error;
    if (event.redirectedFrom) detail.redirectedFrom = event.redirectedFrom;
    const root = deps.getAppRecords().find((r) => r.version === 1)?.aurelia?.root;
    const routed = kind === 'navigation-end' ? v1RoutedComponents(root, args?.instruction?.router?.currentInstruction ?? args?.instruction) : [];
    pushNavigation(kind, rootedPath(event.instructions), detail, routed, deps.sanitize(event));
  }

  function spanMessage(ea: any, channel: any): void {
    const label = messageLabel(channel);
    const t = track.now();
    track.span('Messages', label, t, t, {
      color: 'tertiary-light',
      tooltip: `publish ${label}`,
      properties: { channel: label, subscribers: String(subscribersOf(ea, channel)) },
    });
  }

  function recordPublish(ea: any, channel: any, message: unknown): void {
    const isString = typeof channel === 'string';
    if (isString && channel.startsWith(V1_NAVIGATION_PREFIX)) {
      recordV1Navigation(channel.slice(V1_NAVIGATION_PREFIX.length), message);
      return;
    }
    if (isString && channel.startsWith(ROUTER_PREFIX)) {
      const kind = channel.slice(ROUTER_PREFIX.length);
      const msg: any = message ?? {};
      if (profiler?.on) profiler.navigation(kind, msg.id, routerLabel(instructionsText(msg.instructions), false), msg.error);
      if (track.on) spanNavigation(kind, msg);
      if (!rec.nav) return;
      pageLoadPushed = true;
      const detail: Record<string, string | number | null> = {};
      if (msg.instructions != null) detail.instructions = String(msg.instructions);
      if (msg.trigger != null) detail.trigger = String(msg.trigger);
      if (msg.id != null) detail.id = msg.id;
      if (msg.error != null) detail.error = errorOf(msg.error);
      const redirect = kind === 'navigation-end' ? redirectOf(msg) : null;
      if (redirect) {
        detail.instructions = redirect.to;
        detail.redirectedFrom = redirect.from;
      }
      const path = rootedPath(redirect ? redirect.to : instructionsText(msg.instructions));
      const routed = kind === 'navigation-end' ? routedComponents(deps.getAppRecords(), deps.getByName) : [];
      pushNavigation(kind, path, detail, routed, deps.sanitize(message));
      return;
    }
    if (track.on) spanMessage(ea, channel);
    if (!rec.bus) return;
    const detail: Record<string, string | number> = isString
      ? { channel, subscribers: ea.eventLookup?.[channel]?.length ?? 0 }
      : { channel: String(channel?.constructor?.name ?? typeof channel) };
    push({ layer: 'event-bus', t: deps.now(), title: String(detail.channel), payload: deps.sanitize(isString ? message : channel), detail });
  }

  const eventWrapper = (v1: boolean) => (orig: (...args: any[]) => any) =>
    function (this: any, event: any) {
      if (!gate.events && !profiler?.on) return orig.apply(this, arguments as any);
      if (profiler?.on) profiler.event(eventType(this, event), handlerOf(this) ?? '?');
      // Pushed before the handler runs, so rows it causes (a publish) come after it
      const row = rec.events ? recordEvent(this, event, v1 ? v1OwnerOf(this) : ownerOf(this)) : undefined;
      const tracking = track.on;
      const start = tracking ? track.now() : 0;
      try {
        return orig.apply(this, arguments as any);
      } catch (error) {
        if (row) row.detail!.error = errorOf(error);
        throw error;
      } finally {
        if (tracking) spanEvent(this, event, start, v1);
      }
    };

  const patchEvents = (added?: Controller[]) => {
    for (const c of added ? bindingHosts(added) : bindingControllers()) {
      for (const b of c.bindings ?? []) {
        const proto = deps.protoOf(b, 'ListenerBinding') ?? (isEventBinding(b) ? methodOwner(b, 'handleEvent') : undefined);
        if (proto) wrapOnce(proto, 'handleEvent', eventWrapper(false));
      }
    }
  };

  // Found by shape: the Listener class name is mangled in app bundles; callSource stays unwrapped, so one dispatch gives one row
  const patchV1Events = (): boolean => {
    const listener = indexV1().find(isV1Listener);
    if (!listener) return false;
    wrapOnce(Object.getPrototypeOf(listener), 'handleEvent', eventWrapper(true));
    return true;
  };

  const patchBusOf = (record: Pick<AppRecord, 'container' | 'version'>): boolean => {
    const ea = eventAggregatorOf(record as AppRecord, deps.getByName);
    const proto = ea && (deps.protoOf(ea, 'EventAggregator') ?? methodOwner(ea, 'publish'));
    if (!proto) return false;
    wrapOnce(proto, 'publish', (orig) => function (this: any, channel: any, message: unknown) {
      if (!gate.busOrNav && !profiler?.on) return orig.apply(this, arguments as any);
      try {
        publishTap?.(this, channel, message);
      } catch {}
      try {
        recordPublish(this, channel, message);
      } catch {}
      return orig.apply(this, arguments as any);
    });
    return true;
  };

  const patchBus = () => deps.getAppRecords().map(patchBusOf).some(Boolean);

  const parentName = (controller: Controller): string => {
    let parent = controller.parent;
    while (parent && parent.vmKind !== 'customElement') parent = parent.parent;
    return parent ? String(parent.definition?.name ?? '') : '';
  };

  const profiler = deps.profiler;
  const pending = deps.pending;
  const lifecycleWrapper = (title: 'activate' | 'deactivate') => (orig: (...args: any[]) => any) =>
    function (this: any) {
      if (!(gate.lifecycle || deps.onError || profiler?.on || pending?.on) || this.vmKind !== 'customElement') return orig.apply(this, arguments as any);
      const tracking = track.on;
      const profiling = !!profiler?.on;
      const waiting = title === 'activate' && !!pending?.on;
      const start = tracking ? track.now() : 0;
      const span = profiling ? profiler!.enter(title, title, this) : null;
      let result: any;
      try {
        result = orig.apply(this, arguments as any);
      } catch (error) {
        deps.onError?.(error, this);
        profiler?.fail(span, error);
        throw error;
      }
      profiler?.leave(span, result);
      const end = () => {
        if (waiting) pending!.end(this);
        if (tracking) spanLifecycle(this, title, start);
      };
      // The handlers go on the original promise, which is returned unchanged, so its caller still sees the rejection
      if (result && typeof result.then === 'function') {
        if (waiting) pending!.start(this);
        result.then(end, (error: unknown) => {
          deps.onError?.(error, this);
          end();
        });
      } else end();
      return result;
    };

  function spanLifecycle(controller: Controller, hook: 'activate' | 'deactivate', start: number): void {
    const name = componentName(controller);
    const end = track.now();
    const properties: Record<string, string> = { component: name, hook, id: deps.getInstanceId(controller) };
    const parent = parentName(controller);
    if (parent) properties.parent = parent;
    track.span('Components', componentLabel(name, hook), start, end, {
      color: hook === 'activate' ? 'primary-dark' : 'primary-light',
      tooltip: `<${name}> ${hook} ${(end - start).toFixed(1)} ms`,
      properties,
    });
  }

  const patchLifecycleOf = (controller: Controller): boolean => {
    const proto = deps.protoOf(controller, 'Controller') ?? methodOwner(controller, 'activate');
    if (!proto) return false;
    wrapOnce(proto, 'activate', lifecycleWrapper('activate'));
    wrapOnce(proto, 'deactivate', lifecycleWrapper('deactivate'));
    return true;
  };

  const patchLifecycle = () => v2Records().some((record) => patchLifecycleOf(record.aurelia.root.controller));

  // A view bound and never attached (cached) keeps its start until its next bind or until it is collected
  const v1Starts = { activate: new WeakMap<object, number>(), deactivate: new WeakMap<object, number>() };
  const patchV1Lifecycle = (): boolean => {
    const proto = methodOwner(deps.getAppRecords().find((r) => r.version === 1)?.aurelia?.root, 'bind');
    if (!proto || !V1_CONTROLLER_HOOKS.every((key) => typeof proto[key] === 'function')) return false;
    // A throw unwinds through every ancestor controller's wrapper; only the innermost one decides
    let depth = 0;
    let seenThrow: unknown;
    for (const key of V1_CONTROLLER_HOOKS) {
      const hook = key === 'bind' || key === 'attached' ? 'activate' : 'deactivate';
      const opens = key === 'bind' || key === 'detached';
      wrapOnce(proto, key, (orig) => function (this: any) {
        if (v1Missed && key === 'attached') forgetV1Misses();
        const tracking = track.on && !!this?.behavior?.elementName;
        if (tracking && opens) v1Starts[hook].set(this, track.now());
        depth++;
        try {
          const result = orig.apply(this, arguments as any);
          const start = tracking && !opens ? v1Starts[hook].get(this) : undefined;
          if (start !== undefined) {
            v1Starts[hook].delete(this);
            spanLifecycle(this, hook, start);
          }
          return result;
        } catch (error) {
          if (error !== seenThrow) {
            seenThrow = error;
            if (this?.behavior?.elementName) {
              try {
                deps.onError?.(error, this);
              } catch {}
            }
          }
          throw error;
        } finally {
          if (--depth === 0) seenThrow = undefined;
        }
      });
    }
    return true;
  };

  const flushHistory = () => {
    const queued = historyRows;
    historyRows = [];
    if (rec.nav) queued.forEach(push);
  };

  const patchHistory = () => {
    const win = deps.win ?? globalThis.window;
    if (!win?.history) return false;
    let lastHref = win.location.href;
    const record = (source: string) => {
      const to = win.location.href;
      if (to === lastHref) return;
      const from = lastHref;
      lastHref = to;
      // Held for one task: a router link pushes before the router publishes processing, which drops it
      if (rec.nav && !v1Navigating) {
        if (!historyRows.length) deps.setTimeout(flushHistory, 0);
        historyRows.push({ layer: 'navigation', t: deps.now(), title: source, detail: { from, to } });
      }
    };
    for (const method of ['pushState', 'replaceState']) {
      wrapOnce(win.history, method, (orig) => function (this: any) {
        const result = orig.apply(this, arguments as any);
        record(method);
        return result;
      });
    }
    listen(win, 'popstate', () => record('popstate'), true);
    return true;
  };

  const ensurePatches = (flags: Gate, version: 1 | 2 | null, added?: Controller[]) => {
    if (version === 2) {
      // Every call: a binding class (click.dispatch) can first appear after the ListenerBinding was patched
      if (flags.events || profiler?.on) patchEvents(added);
      if ((flags.busOrNav || profiler?.on) && !patched.bus) patched.bus = patchBus();
      if ((flags.lifecycle || deps.onError || profiler?.on || pending?.on) && !patched.lifecycle) patched.lifecycle = patchLifecycle();
    } else if (version === 1) {
      if (flags.nav && !patched.nav) patched.nav = patchHistory();
      if ((flags.events || profiler?.on) && !patched.v1Events) patched.v1Events = patchV1Events();
      if ((deps.onError || flags.lifecycle) && !patched.v1Lifecycle) patched.v1Lifecycle = patchV1Lifecycle();
      if ((flags.busOrNav || profiler?.on) && !patched.bus) patched.bus = patchBus();
    }
  };

  const pushPageLoad = () => {
    const load = rec.nav && !pageLoadPushed ? deps.pageLoad?.() : undefined;
    if (!load) return;
    pageLoadPushed = true;
    const { trigger, instructions, redirectedFrom } = pageLoadNavigation(load);
    const title = redirectedFrom ? `${trigger} ${redirectedFrom} → ${instructions}` : `${trigger} ${instructions}`;
    const detail: Record<string, string> = { instructions, trigger: trigger! };
    if (redirectedFrom) detail.redirectedFrom = redirectedFrom;
    push({ layer: 'navigation', t: load.t, title, detail });
  };

  const flagsFor = (cfg: TimelineConfig): Flags => {
    const has = (layer: TimelineLayer) => cfg.recording && cfg.layers.includes(layer);
    return { events: has('events'), bus: has('event-bus'), nav: has('navigation'), errors: has('errors'), warnings: has('warnings') };
  };

  return {
    configure(cfg) {
      try {
        const version = versionOf();
        const next: TimelineConfig = { ...config };
        if (cfg && typeof cfg.recording === 'boolean') next.recording = cfg.recording;
        if (next.recording && !config.recording) v1Navigating = false;
        if (cfg?.bufferSize !== undefined) next.bufferSize = clampBuffer(cfg.bufferSize, config.bufferSize);
        if (Array.isArray(cfg?.layers)) next.layers = ALL_LAYERS.filter((layer) => cfg.layers!.includes(layer));
        const flags = flagsFor(next);
        ensurePatches(gateFor(flags, track.on), version);
        config = next;
        Object.assign(rec, flags);
        Object.assign(gate, gateFor(rec, track.on));
        pushPageLoad();
        trim();
        return { ...config, layers: [...config.layers] };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },
    get(sinceSeq) {
      try {
        const since = Number(sinceSeq) || 0;
        return { rows: rows.filter((row) => row.seq > since), dropped, config: { ...config, layers: [...config.layers] }, timeOrigin: performance.timeOrigin };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },
    clear() {
      rows = [];
      targets.clear();
      warnings = new Map();
      dropped = 0;
      return true;
    },
    onTreeChanged(added) {
      forgetV1Misses();
      misses = new WeakSet();
      try {
        pushPageLoad();
        ensurePatches(gate, versionOf(), added);
      } catch {}
    },
    configurePerformanceTrack(cfg) {
      try {
        const version = versionOf();
        if (cfg && typeof cfg.enabled === 'boolean') {
          ensurePatches(gateFor(rec, cfg.enabled), version);
          track.on = cfg.enabled;
          Object.assign(gate, gateFor(rec, track.on));
        }
        return { enabled: track.on, version };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },
    target(rowId) {
      const element = targets.get(String(rowId))?.deref();
      return element?.isConnected ? element : { error: 'gone' };
    },
    recordError(entry) {
      if (!rec.errors) return;
      const detail: Record<string, string> = { error: entry.message, source: entry.source };
      if (entry.code) detail.code = entry.code;
      if (entry.docsUrl) detail.docs = entry.docsUrl;
      const row: Omit<TimelineRow, 'id' | 'seq'> = { layer: 'errors', t: entry.t, title: entry.message, detail };
      if (entry.componentId) Object.assign(row, { componentId: entry.componentId, componentName: entry.componentName });
      if (entry.stack) row.stack = entry.stack;
      if (entry.site) row.site = entry.site;
      push(row);
    },
    recordChange(controller, prop, oldValue, newValue) {
      if (!rec.events) return;
      const name = componentName(controller);
      push({
        layer: 'events',
        t: deps.now(),
        title: `${name}.${prop}`,
        ...componentOf(controller),
        detail: { change: 'watched', from: changePreview(oldValue), to: changePreview(newValue) },
        payload: deps.sanitize({ oldValue, newValue }),
      });
    },
    get recordsWarnings() {
      return rec.warnings;
    },
    recordWarning(text, stackOf) {
      if (!rec.warnings) return;
      const known = warnings.get(text);
      if (known) {
        known.count = (known.count ?? 1) + 1;
        known.t = deps.now();
        known.seq = ++seq;
        const at = rows.indexOf(known);
        if (at >= 0) rows.splice(at, 1);
        rows.push(known);
        trim();
        deps.emit('timeline', { ...known });
        return;
      }
      if (warnings.size >= MAX_WARNINGS) {
        dropped++;
        return;
      }
      const stack = stackOf();
      const title = text.split('\n')[0].replace(/^\[DEV:aurelia\] /, '').slice(0, WARNING_TITLE_MAX);
      const row: Omit<TimelineRow, 'id' | 'seq'> = { layer: 'warnings', t: deps.now(), title, count: 1, detail: { message: text } };
      if (stack) row.stack = stack;
      const site = siteFromStack(stack);
      if (site) row.site = site;
      warnings.set(text, push(row));
    },
    onController(controller) {
      try {
        if ((gate.lifecycle || deps.onError || profiler?.on || pending?.on) && !patched.lifecycle) patched.lifecycle = patchLifecycleOf(controller);
        if ((gate.busOrNav || profiler?.on) && !patched.bus) patched.bus = patchBusOf({ container: controller.container, version: 2 });
      } catch {}
    },
    tapPublish(listener) {
      publishTap = listener;
      rec.tap = !!listener;
      try {
        if (listener && !patched.bus) patched.bus = patchBus();
      } catch {}
      Object.assign(gate, gateFor(rec, track.on));
      return patched.bus;
    },
  };
}
