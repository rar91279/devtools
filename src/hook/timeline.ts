import type { ErrorEntry, HookCallError, PageLoad, PerformanceTrackConfig, TimelineConfig, TimelineLayer, TimelineRow, TimelineSnapshot, SourceSite, UpdateCause } from '../shared/types';
import { TIMELINE_LAYERS } from '../shared/types';
import type { AppRecord } from './apps';
import { componentLabel, createPerformanceTrack, eventLabel, LABEL_MAX, messageLabel, routerLabel, type PerformanceTrack } from './performance-track';
import { bindingHosts, controllerIn, elementOf, viewsOf, type WalkedController } from './tree';
import { methodOwner, wrapOnce } from './patch';
import { pageLoadNavigation, redirectOf, routedComponents } from './router';
import { rootedPath } from '../shared/route-path';
import { V1_NAVIGATION_PREFIX } from './router-v1';
import { componentName, eventAggregatorOf, handlerType, v1Roots } from './v1';
import { createConverterCalls, type ConverterCallsRecorder } from './converter-calls';
import { createV1Timeline } from './v1-timeline';
import type { Profiler } from './profiler';
import type { PendingActivations } from './pending';
import { siteFromStack } from './message-log';
import { changePreview } from '../shared/value-preview';
import type { ExcludeRules } from './exclude-rules';
import { errorText, guarded } from './error-text';
import { assign, entriesOf, isArray, isCustomElement, isFunction, isString, maxOf, minOf, round } from './natives';
import { HIDDEN, namesSecret } from '../shared/hide-secrets';

type Controller = any;

export interface TimelineDeps {
  getAppRecords: () => AppRecord[];
  walkControllers: (roots: Controller[]) => Iterable<WalkedController>;
  getInstanceId: (controller: Controller) => string;
  sanitize: (value: unknown) => unknown;
  /** The Hide values pattern */
  secret?: () => RegExp | null;
  unparse?: (ast: unknown) => string;
  emit: (kind: 'timeline' | 'timeline-config', payload: TimelineRow | { recording: boolean; agent?: boolean }) => void;
  protoOf: (obj: unknown, ctorName: string) => any;
  getByName: (container: unknown, name: string) => any;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  win?: any;
  track?: PerformanceTrack;
  pageLoad?: () => PageLoad | undefined;
  /** True while the pre-hook has not seen the app start, so the router's navigation now is the page load */
  loading?: () => boolean;
  /** Throws and rejections of activate/deactivate (Aurelia 1: throws of bind/attached/detached/unbind); when set, the lifecycle wrapper is installed even while nothing records. */
  onError?: (error: unknown, controller: Controller) => void;
  /** What an event handler threw and the component whose template holds it; the error goes on to the page */
  onThrow?: (error: unknown, component: { componentId?: string; componentName?: string }) => void;
  /** What the call in the template of an event handler returned */
  onReturn?: (result: unknown, component: { componentId?: string; componentName?: string }) => void;
  /** While on, the lifecycle wrapper reports custom element spans, the event tap triggers and the publish tap navigations to it. */
  profiler?: Pick<Profiler, 'on' | 'enter' | 'leave' | 'fail' | 'event' | 'navigation'>;
  /** While on, activations that return a promise are tracked until they settle. */
  pending?: Pick<PendingActivations, 'on' | 'start' | 'end'>;
  exclude?: Pick<ExcludeRules, 'timeline'>;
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
  /** A change of a property watched with Log changes, Break on change or by an agent, whose watch records also without the events layer. A service is no component, so its row offers none. site: the app line that wrote it, when known. */
  recordChange(controller: Controller, prop: string, oldValue: unknown, newValue: unknown, site?: SourceSite | null, agent?: AgentChange): void;
  /** An Aurelia warning printed to the Console; the stack is read only for a new text. */
  recordWarning(text: string, stack: () => string): void;
  /** Recorded warnings per component id, repeats included */
  warningCounts(): Record<string, number>;
  /** Whether a warning would be recorded now, so the caller can skip building its text. */
  readonly recordsWarnings: boolean;
  /** A row a plugin passed to its record function: { title, detail?, duration? } */
  recordPlugin(label: string, row: unknown): void;
  readonly recordsPlugins: boolean;
  /** The element an events row was recorded on, while it is still on the page. */
  target(rowId: string): Element | HookCallError;
  /** An Aurelia 2 controller seen before its app is listed, so recording from startup can patch before the first activate. */
  onController(controller: Controller): void;
  /** The recorded event, publish or navigation whose task is running, while the Timeline records */
  cause(): UpdateCause | undefined;
  /** Follows causes for updates, store actions and messages, also without a recording; no row is stored or sent for them */
  causes(on: boolean): void;
  /** The cause for an update: without rowId when its event, publish or navigation has no row; none while causes are off */
  updateCause(): UpdateCause | undefined;
  /** The cause for a store action or message: updateCause, but a recorded one comes before what the recording leaves out, and a message only while its subscribers run */
  actionCause(): UpdateCause | undefined;
  /** The element whose lifecycle or recorded handler runs now, as id and name; empty outside one */
  owner(): { componentId?: string; componentName?: string };
  /** Value converter callers counted while recording: read(name), and paused() for the call running now */
  readonly converters: Pick<ConverterCallsRecorder, 'read' | 'paused'>;
}

/** The stack of the writer; empty when the change is reported later, without the writer: Aurelia 1 and Aurelia 2 getters */
export interface AgentChange { stack?: string }

export type PublishTap = (ea: any, channel: unknown, message: unknown) => void;

// rows that reach the app from outside; the rest of a task results from them
const CAUSE_LAYERS = new Set<TimelineLayer>(['events', 'event-bus', 'navigation']);
const CAUSE_LABEL_MAX = 80;
const MAX_WARNINGS = 200;
const WARNING_TITLE_MAX = 200;
const MIN_BUFFER = 50;
const MAX_BUFFER = 5000;
const TARGET_MAX = 60;
const HANDLER_MAX = 120;
const MAX_PENDING_NAVIGATIONS = 20;
const ROUTER_PREFIX = 'au:router:';
const NAV_RESULTS: Record<string, string> = { 'navigation-end': 'end', 'navigation-cancel': 'cancel', 'navigation-error': 'error' };
const PAGE_LOAD = 'page load';
const navigationTitle = (kind: string, path: string, detail: Record<string, unknown>): string => {
  if (kind === 'navigation-start') return `Navigating to ${path}`;
  if (kind === 'navigation-cancel') return `Navigation to ${path} cancelled`;
  if (kind === 'navigation-error') return `Navigation to ${path} failed: ${detail.error}`;
  if (detail.trigger === PAGE_LOAD) return `Page loaded at ${detail.redirectedFrom ? `${detail.redirectedFrom} → ` : ''}${path}`;
  if (kind === 'navigation-end') return detail.redirectedFrom ? `Navigated to ${path} (redirected from ${detail.redirectedFrom})` : `Navigated to ${path}`;
  return kind;
};
const EVENT_FIELDS = ['type', 'isTrusted', 'key', 'code', 'button', 'clientX', 'clientY'];

/** Epoch milliseconds with sub-millisecond precision; Timeline rows and store actions share it, so their times compare directly. */
export const timelineClock = (): number => performance.timeOrigin + performance.now();

const clampBuffer = (size: unknown, fallback: number): number => {
  const n = Number(size);
  return Number.isFinite(n) ? minOf(MAX_BUFFER, maxOf(MIN_BUFFER, round(n))) : fallback;
};

function describeTarget(el: any): string | undefined {
  if (!el?.tagName) return undefined;
  const id = el.id ? `#${el.id}` : '';
  const classes = isString(el.className) && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : '';
  return `${el.tagName.toLowerCase()}${id}${classes}`.slice(0, TARGET_MAX);
}

// ListenerBinding, and @aurelia/state's StateDispatchBinding (click.dispatch), which has no targetEvent
const isEventBinding = (b: any): boolean => isFunction(b?.handleEvent) && 'ast' in b;
function subscribersOf(ea: any, channel: any): number {
  if (isString(channel)) return ea.eventLookup?.[channel]?.length ?? 0;
  const handlers: any[] = isArray(ea.messageHandlers) ? ea.messageHandlers : [];
  return handlers.filter((h) => isFunction(handlerType(h)) && channel instanceof (handlerType(h) as Function)).length;
}

// ViewportInstructionTree.toString() is debug text; toPath() is the readable route
function instructionsText(instructions: any): string {
  if (instructions == null) return '';
  try {
    if (isFunction(instructions.toPath)) return String(instructions.toPath());
  } catch {}
  return String(instructions);
}

type Flags = { events: boolean; bus: boolean; nav: boolean; errors: boolean; warnings: boolean; plugins: boolean; tap?: boolean; why?: boolean };
type Gate = { events: boolean; busOrNav: boolean; lifecycle: boolean; nav: boolean };

const gateFor = (rec: Flags, tracking: boolean): Gate => ({
  events: rec.events || rec.warnings || tracking,
  busOrNav: rec.bus || rec.nav || !!rec.tap || tracking,
  lifecycle: tracking || rec.warnings,
  nav: rec.nav,
});

/** The pre-hook has not seen the app start while the page is loading or less than 10 s old, never past 60 s; an app that starts without au-started or aurelia-composed would otherwise keep the page loading for good */
export const pageStillLoading = (pre: { pageLoad?: PageLoad } | undefined, doc: { readyState: string }, ms: number): boolean =>
  !!pre && !pre.pageLoad && ms < 6e4 && (doc.readyState != 'complete' || ms < 1e4);

/** The cause of the running task. "later" runs in a later task. */
function createCauses(later: (fn: () => void) => void) {
  // strings only, so a row dropped from the buffer is freed
  let cause: UpdateCause | undefined;
  let ending = false;
  // followed event and publish handlers running now; a cause started inside one is nested
  let depth = 0;
  // the cause of a publish that has returned, and what the next action or message of the task gets instead
  let ended: UpdateCause | undefined;
  let before: UpdateCause | undefined;
  const action = () => (cause && cause === ended ? before : cause);
  return {
    now: () => cause,
    /** Like now, but a publish is one only for what its subscribers do */
    action,
    drop() {
      cause = undefined;
    },
    // A top-level handler starts without a cause, so one it does not follow never inherits an earlier one of the task
    enter(): UpdateCause | undefined {
      if (!depth) {
        before = action();
        cause = undefined;
      }
      return cause;
    },
    run() {
      depth++;
    },
    // Back in an outer handler, its own cause applies again; the outermost keeps its cause until the task ends
    leave(outer: UpdateCause | undefined, message?: boolean) {
      if (--depth) cause = outer;
      else if (message) ended = cause;
    },
    /** Returns the cause it runs inside, if any. */
    start(label: string, rowId?: string, event?: string, owner?: Pick<UpdateCause, 'componentId' | 'componentName'>): UpdateCause | undefined {
      const outer = depth ? cause : undefined;
      if (!outer?.parent) cause = { rowId, label, parent: outer?.label, event, componentId: event && owner?.componentId, componentName: event && owner?.componentName };
      // shortcut: a cause lasts until the next task, so work after a timer, fetch or await shows none, and work the browser runs before that timer (a due interval, an animation frame) gets the cause too; upgrade with AsyncContext (Waiting 10)
      if (!outer && !ending) {
        ending = true;
        // any timer task runs after the task that started the cause and its microtasks, where every binding write lands
        later(() => {
          ending = false;
          cause = undefined;
        });
      }
      return outer;
    },
  };
}

export function createTimeline(deps: TimelineDeps): Timeline {
  let config: TimelineConfig = { recording: false, layers: [...TIMELINE_LAYERS] as TimelineLayer[], bufferSize: 500 };
  const track = deps.track ?? createPerformanceTrack({ perf: performance });
  const rec: Flags = { events: false, bus: false, nav: false, errors: false, warnings: false, plugins: false };
  // One precomputed boolean per wrapper, so a call costs one check while Timeline and track are both off
  const gate: Gate = gateFor(rec, false);
  const patched = { bus: false, lifecycle: false, v1Lifecycle: false, v1Events: false, nav: false };
  let misses = new WeakSet<object>();
  const navStarts = new Map<unknown, { start: number; instructions: string; trigger: string }>();
  // Keyed by row id in insertion order, so a repeated warning moves to the end and a trim drops the oldest in constant time
  let rows = new Map<string, TimelineRow>();
  // Weak, and pruned with the buffer, so a recorded row never keeps a removed node alive
  const targets = new Map<string, WeakRef<Element>>();
  let seq = 0;
  let dropped = 0;
  let owners = new WeakMap<object, Controller>();
  let pageLoadPushed = false;
  let publishTap: PublishTap | null = null;
  let warnings = new Map<string, TimelineRow>();
  const later = (fn: () => void) => deps.setTimeout(fn, 0);
  const causes = createCauses(later);
  // followed apart from the rows' causes, which a call open only for these never touches, so Profiler, Store and Messaging see the same with Track updates on or off
  const updateCauses = createCauses(later);
  // the custom element whose lifecycle or recorded handler runs now, for warning rows
  let current: Controller | undefined;
  const swap = (next: Controller | undefined) => {
    const outer = current;
    current = next;
    return outer;
  };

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
    while (rows.size > config.bufferSize) {
      const oldest = rows.values().next().value!;
      rows.delete(oldest.id);
      targets.delete(oldest.id);
      const text = oldest.detail?.message;
      if (isString(text) && warnings.get(text) === oldest) warnings.delete(text);
      dropped++;
    }
  };

  const causeLabel = (layer: TimelineLayer, title: string, target?: unknown) =>
    (layer === 'event-bus' ? `publish ${title}` : target ? `${title} ${target}` : title).slice(0, CAUSE_LABEL_MAX);

  /** A call of the component's own dispatch stays as written while it fits: the panel shortens it and opens the method */
  const causeEvent = (title: string, handler?: string) => {
    const text = `${title} → ${handler}`;
    return handler && (handler[0] === '{' || text.length > LABEL_MAX ? eventLabel(title, handler) : text);
  };

  const followCause = (row: TimelineRow) => {
    let cause = causes.now();
    if (CAUSE_LAYERS.has(row.layer) && !row.detail?.change) {
      const label = causeLabel(row.layer, row.title, row.layer === 'events' && row.detail?.target);
      cause = causes.start(label, row.id);
      if (rec.why) updateCauses.start(label, row.id, causeEvent(row.title, row.detail?.handler as string | undefined), row);
    }
    if (cause) row.cause = cause;
  };

  /** Follows what no layer records; returns whether it did. */
  const note = (layer: TimelineLayer, title: string, target?: string, owner?: Pick<UpdateCause, 'componentId' | 'componentName'>, handler?: string): boolean => {
    if (!rec.why || deps.exclude?.timeline({ layer, title, componentName: owner?.componentName })) return false;
    updateCauses.start(causeLabel(layer, title, target), undefined, causeEvent(title, handler), owner);
    return true;
  };

  const push = (row: Omit<TimelineRow, 'id' | 'seq'>): TimelineRow => {
    // callers keep the returned row (warnings, navigations), so an excluded one is returned but never stored, emitted or made a cause
    if (deps.exclude?.timeline(row)) return { ...row, id: '', seq: 0 } as TimelineRow;
    const next = ++seq;
    const full = { ...row, id: `tl-${next}`, seq: next } as TimelineRow;
    followCause(full);
    rows.set(full.id, full);
    trim();
    deps.emit('timeline', full);
    return full;
  };

  const ownerOf = (binding: object): Controller | undefined => {
    if (owners.has(binding)) return owners.get(binding);
    if (misses.has(binding)) return undefined;
    // the walk misses routed components under au-viewport
    const own = controllerIn(binding, v2Records()[0]?.aurelia.root.controller.constructor);
    if (own) return owners.set(binding, elementOf(own)).get(binding);
    owners = new WeakMap();
    for (const c of bindingControllers()) {
      const owner = elementOf(c);
      for (const b of c.bindings ?? []) if (b && typeof b === 'object') owners.set(b, owner);
    }
    if (!owners.has(binding)) misses.add(binding);
    return owners.get(binding);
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
    // the innermost element: outside a shadow root the target is its host
    const field = event?.composedPath?.()[0] ?? event?.target;
    const secret = deps.secret?.();
    // what is typed into a password field is never recorded, whatever Hide values says
    if (field?.type === 'password' || (secret && namesSecret(`${field?.name} ${field?.id} ${field?.autocomplete}`, secret))) {
      for (const key of ['key', 'code', 'target.value']) if (key in payload) payload[key] = HIDDEN;
    }
    const row = push({
      layer: 'events',
      t: deps.now(),
      title: eventType(binding, event),
      ...componentOf(owner),
      payload: deps.sanitize(payload),
      detail,
    });
    if (row.id && element?.nodeType === 1) targets.set(row.id, new WeakRef(element));
    return row;
  }

  function spanEvent(binding: any, event: any, start: number, owner: (binding: object) => Controller | undefined): void {
    const type = eventType(binding, event);
    const target = describeTarget(binding.target ?? event?.currentTarget);
    const handler = handlerOf(binding);
    const component = componentName(owner(binding));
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

  /** Called while the track or the Navigation layer records; at a navigation's end it draws the track span and returns the duration. */
  function spanNavigation(kind: string, msg: any): number | undefined {
    if (kind === 'navigation-start') {
      navStarts.set(msg.id, {
        start: track.now(),
        instructions: instructionsText(msg.instructions),
        trigger: msg.trigger != null ? String(msg.trigger) : '',
      });
      if (navStarts.size > MAX_PENDING_NAVIGATIONS) navStarts.delete(navStarts.keys().next().value);
      return undefined;
    }
    const result = NAV_RESULTS[kind];
    const pending = result ? navStarts.get(msg.id) : undefined;
    if (!pending) return undefined;
    navStarts.delete(msg.id);
    const end = track.now();
    if (!track.on) return end - pending.start;
    const failed = result !== 'end';
    const instructions = pending.instructions || instructionsText(msg.instructions);
    const properties: Record<string, string> = {};
    if (pending.trigger) properties.trigger = pending.trigger;
    properties.instructions = instructions;
    properties.result = result;
    const path = routerLabel(instructions, false);
    track.span('Router', routerLabel(instructions, failed), pending.start, end, {
      color: failed ? 'error' : 'secondary',
      tooltip: pending.trigger ? `navigation ${path} (${pending.trigger})` : `navigation ${path}`,
      properties,
    });
    return end - pending.start;
  }

  /** A navigation that ends before the app started, with no page load row yet, is the page load: its end row says so and its start adds none */
  function navigationRow(kind: string, detail: Record<string, unknown>): boolean {
    if (pageLoadPushed || !deps.loading?.()) return (pageLoadPushed = true);
    if (kind === 'navigation-end') {
      detail.trigger = PAGE_LOAD;
      pageLoadPushed = true;
    }
    return kind !== 'navigation-start';
  }

  type Routed = Array<{ name: string; controller: Controller | null }>;
  function pushNavigation(kind: string, path: string, detail: Record<string, string | number | null>, routed: Routed, payload: unknown, duration?: number): void {
    detail.path = path;
    let component: { componentName?: string } = {};
    if (routed.length) {
      detail.components = routed.map((entry) => entry.name).join(' > ');
      component = componentOf(routed[routed.length - 1].controller);
    }
    const title = navigationTitle(kind, path, detail);
    if (!rec.nav) return void note('navigation', title, undefined, component);
    const row = push({ layer: 'navigation', t: deps.now(), title, ...component, payload: deps.sanitize(payload), detail });
    if (duration !== undefined) row.duration = duration;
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

  /** Returns true for a message, nothing for a navigation */
  function recordPublish(ea: any, channel: any, message: unknown): true | undefined {
    const byName = isString(channel);
    if (byName && channel.startsWith(V1_NAVIGATION_PREFIX)) {
      v1.recordNavigation(channel.slice(V1_NAVIGATION_PREFIX.length), message);
      return;
    }
    if (byName && channel.startsWith(ROUTER_PREFIX)) {
      const kind = channel.slice(ROUTER_PREFIX.length);
      const msg: any = message ?? {};
      if (profiler?.on) profiler.navigation(kind, msg.id, routerLabel(instructionsText(msg.instructions), false), msg.error);
      const duration = track.on || rec.nav ? spanNavigation(kind, msg) : undefined;
      if (!rec.nav && !rec.why) return;
      const detail: Record<string, string | number | null> = {};
      if (msg.instructions != null) detail.instructions = String(msg.instructions);
      if (msg.trigger != null) detail.trigger = String(msg.trigger);
      if (msg.id != null) detail.id = msg.id;
      if (msg.error != null) detail.error = errorText(msg.error);
      const redirect = kind === 'navigation-end' ? redirectOf(msg) : null;
      if (redirect) {
        detail.instructions = redirect.to;
        detail.redirectedFrom = redirect.from;
      }
      const path = rootedPath(redirect ? redirect.to : instructionsText(msg.instructions));
      if (rec.nav && !navigationRow(kind, detail)) return;
      const routed = kind === 'navigation-end' ? routedComponents(deps.getAppRecords(), deps.getByName) : [];
      pushNavigation(kind, path, detail, routed, message, duration);
      return;
    }
    if (track.on) spanMessage(ea, channel);
    const title = byName ? channel : String(channel?.constructor?.name ?? typeof channel);
    if (!rec.bus) {
      note('event-bus', title);
      return true;
    }
    const detail: Record<string, string | number> = byName
      ? { channel, subscribers: ea.eventLookup?.[channel]?.length ?? 0 }
      : { channel: title };
    push({ layer: 'event-bus', t: deps.now(), title, payload: deps.sanitize(byName ? message : channel), detail });
    return true;
  }

  // the component whose handler runs now; empty in a handler that a timer runs later
  let handling: ReturnType<typeof componentOf> = {};
  const handled = <T>(result: T): T => {
    deps.onReturn?.(result, handling);
    return result;
  };

  const eventWrapper = (owner: (binding: object) => Controller | undefined) => (orig: (...args: any[]) => any) =>
    function (this: any, event: any) {
      const open = gate.events || profiler?.on;
      if (!open && !rec.why) return orig.apply(this, arguments as any);
      const outerOwner = current;
      let row: TimelineRow | undefined;
      const tracking = track.on;
      const start = tracking ? track.now() : 0;
      const outer = open ? causes.enter() : undefined;
      const outerUpdate = updateCauses.enter();
      let noted = false;
      let component: ReturnType<typeof componentOf> = {};
      try {
        // Pushed before the handler runs, so rows it causes (a publish) come after it
        const who = rec.events || rec.warnings || rec.why ? owner(this) : undefined;
        component = componentOf(who!);
        if (who && (rec.events || rec.warnings)) current = who;
        if (rec.events) row = recordEvent(this, event, who);
        else if (rec.why) noted = note('events', eventType(this, event), describeTarget(this.target ?? event?.currentTarget), component, handlerOf(this));
        // after the row, so an activity it opens takes the row as its cause
        if (profiler?.on) profiler.event(eventType(this, event), handlerOf(this) ?? '?');
      } catch {}
      // an unrecorded handler is no cause level, so a publish inside it keeps its cause for the writes after it
      if (row?.id) causes.run();
      if ((noted ||= !!row?.id)) updateCauses.run();
      const outerHandling = handling;
      handling = component;
      // Aurelia 2 keeps the result of a handler to itself, so for one evaluation the expression is a call of handled with it.
      // Aurelia reads func before args: the expression is back before the handler starts. A behavior looks itself up by the expression, so only plain calls.
      const { ast } = this;
      const plainCall = /^Call/.test(ast?.$kind);
      const restore = () => {
        if (plainCall) this.ast = ast;
      };
      if (plainCall) {
        this.ast = {
          $kind: 'CallFunction',
          func: {
            $kind: 'PrimitiveLiteral',
            get value() {
              restore();
              return handled;
            },
          },
          args: [ast],
        };
      }
      try {
        return orig.apply(this, arguments as any);
      } catch (error) {
        if (row) row.detail!.error = errorText(error);
        deps.onThrow?.(error, component);
        throw error;
      } finally {
        restore();
        handling = outerHandling;
        current = outerOwner;
        if (row?.id) causes.leave(outer);
        if (noted) updateCauses.leave(outerUpdate);
        // The stream posts rows in a later task, so this still goes out with the row
        try {
          if (row) row.duration = deps.now() - row.t;
          if (tracking) spanEvent(this, event, start, owner);
        } catch {}
      }
    };

  const hostsOf = (added?: Controller[]) => (added ? bindingHosts(added) : bindingControllers());
  const patchEvents = (added?: Controller[]) => {
    for (const c of hostsOf(added)) {
      for (const b of c.bindings ?? []) {
        const proto = deps.protoOf(b, 'ListenerBinding') ?? (isEventBinding(b) ? methodOwner(b, 'handleEvent') : undefined);
        if (proto) wrapOnce(proto, 'handleEvent', eventWrapper(ownerOf));
      }
    }
  };

  const converters = createConverterCalls({
    hosts: hostsOf,
    ownerOf,
    componentOf,
    unparse: deps.unparse,
    v1Roots: () => v1Roots(deps.getAppRecords()),
  });

  const patchBusOf = (record: Pick<AppRecord, 'container' | 'version'>): boolean => {
    const ea = eventAggregatorOf(record as AppRecord, deps.getByName);
    const proto = ea && (deps.protoOf(ea, 'EventAggregator') ?? methodOwner(ea, 'publish'));
    if (!proto) return false;
    wrapOnce(proto, 'publish', (orig) => function (this: any, channel: any, message: unknown) {
      const open = gate.busOrNav || profiler?.on;
      if (!open && !rec.why) return orig.apply(this, arguments as any);
      try {
        publishTap?.(this, channel, message);
      } catch {}
      let isMessage: true | undefined;
      const outer = open ? causes.enter() : undefined;
      const outerUpdate = updateCauses.enter();
      try {
        isMessage = recordPublish(this, channel, message);
      } catch {}
      if (open) causes.run();
      updateCauses.run();
      try {
        return orig.apply(this, arguments as any);
      } finally {
        if (open) causes.leave(outer, isMessage);
        updateCauses.leave(outerUpdate, isMessage);
      }
    });
    return true;
  };

  const patchBus = () => deps.getAppRecords().map(patchBusOf).some(Boolean);

  const parentName = (controller: Controller): string => {
    let parent = controller.parent;
    while (parent && !isCustomElement(parent)) parent = parent.parent;
    return parent ? String(parent.definition?.name ?? '') : '';
  };

  const profiler = deps.profiler;
  const pending = deps.pending;
  const lifecycleWrapper = (title: 'activate' | 'deactivate') => (orig: (...args: any[]) => any) =>
    function (this: any) {
      if (!(gate.lifecycle || deps.onError || profiler?.on || pending?.on) || !isCustomElement(this)) return orig.apply(this, arguments as any);
      const tracking = track.on;
      const profiling = !!profiler?.on;
      const waiting = title === 'activate' && !!pending?.on;
      const start = tracking ? track.now() : 0;
      const span = profiling ? profiler!.enter(title, title, this) : null;
      let result: any;
      const outer = swap(this);
      try {
        result = orig.apply(this, arguments as any);
      } catch (error) {
        deps.onError?.(error, this);
        profiler?.fail(span, error);
        throw error;
      } finally {
        current = outer;
      }
      profiler?.leave(span, result);
      const end = () => {
        if (waiting) pending!.end(this);
        if (tracking) spanLifecycle(this, title, start);
      };
      // The handlers go on the original promise, which is returned unchanged, so its caller still sees the rejection
      if (result && isFunction(result.then)) {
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
    const cause = causes.now();
    if (cause) properties.cause = cause.label;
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

  const v1 = createV1Timeline({
    deps,
    rec,
    track,
    push,
    pushNavigation,
    spanNavigation,
    spanLifecycle,
    eventWrapper,
    handled,
    swap,
    navigationRow,
  });

  const ensurePatches = (flags: Gate, version: 1 | 2 | null, added?: Controller[]) => {
    const events = flags.events || rec.why || profiler?.on;
    const bus = flags.busOrNav || rec.why || profiler?.on;
    if (version === 2) {
      // Every call: a binding class (click.dispatch) can first appear after the ListenerBinding was patched
      if (events) patchEvents(added);
      if (bus && !patched.bus) patched.bus = patchBus();
      if ((flags.lifecycle || deps.onError || profiler?.on || pending?.on) && !patched.lifecycle) patched.lifecycle = patchLifecycle();
    } else if (version === 1) {
      if (flags.nav && !patched.nav) patched.nav = v1.patchHistory();
      if (events && !patched.v1Events) patched.v1Events = v1.patchEvents();
      if ((deps.onError || flags.lifecycle) && !patched.v1Lifecycle) patched.v1Lifecycle = v1.patchLifecycle();
      if (bus && !patched.bus) patched.bus = patchBus();
    }
  };

  const pushPageLoad = () => {
    const load = rec.nav && !pageLoadPushed ? deps.pageLoad?.() : undefined;
    if (!load) return;
    pageLoadPushed = true;
    const { channel, id, ...detail } = pageLoadNavigation(load);
    push({ layer: 'navigation', t: load.t, title: navigationTitle(channel, detail.instructions, detail), detail });
  };

  const flagsFor = (cfg: TimelineConfig): Flags => {
    const has = (layer: TimelineLayer) => cfg.recording && cfg.layers.includes(layer);
    return { events: has('events'), bus: has('event-bus'), nav: has('navigation'), errors: has('errors'), warnings: has('warnings'), plugins: has('plugins') };
  };

  return {
    cause: causes.now,
    updateCause: updateCauses.now,
    actionCause() {
      const held = updateCauses.action();
      return held?.rowId ? held : causes.action() ?? held;
    },
    causes(on) {
      rec.why = on;
      updateCauses.drop();
      try {
        if (on) ensurePatches(gate, versionOf());
      } catch {}
    },
    owner: () => componentOf(current!),
    converters,
    configure: guarded((cfg) => {
      const version = versionOf();
      const next: TimelineConfig = { ...config };
      const was = config.recording;
      if (cfg && typeof cfg.recording === 'boolean') {
        next.recording = cfg.recording;
        next.agent = (cfg.recording && cfg.agent && (!was || config.agent)) || undefined;
      }
      if (next.recording && !config.recording) v1.startRecording();
      if (!next.recording) causes.drop();
      if (cfg?.bufferSize !== undefined) next.bufferSize = clampBuffer(cfg.bufferSize, config.bufferSize);
      if (isArray(cfg?.layers)) next.layers = TIMELINE_LAYERS.filter((layer) => cfg.layers!.includes(layer));
      const flags = flagsFor(next);
      ensurePatches(gateFor(flags, track.on), version);
      config = next;
      converters.set(next.recording);
      converters.patch(version);
      assign(rec, flags);
      assign(gate, gateFor(rec, track.on));
      pushPageLoad();
      trim();
      // An agent's or the page's start and stop send no row, so the panel learns of them from this
      if (was !== next.recording) deps.emit('timeline-config', { recording: next.recording, agent: next.agent });
      return { ...config, layers: [...config.layers] };
    }),
    get: guarded((sinceSeq) => {
      const since = Number(sinceSeq) || 0;
      return { rows: [...rows.values()].filter((row) => row.seq > since), dropped, config: { ...config, layers: [...config.layers] }, timeOrigin: performance.timeOrigin };
    }),
    clear() {
      rows = new Map();
      targets.clear();
      warnings = new Map();
      dropped = 0;
      return true;
    },
    onTreeChanged(added) {
      v1.forgetMisses();
      misses = new WeakSet();
      try {
        pushPageLoad();
        const version = versionOf();
        ensurePatches(gate, version, added);
        converters.patch(version, added);
      } catch {}
    },
    configurePerformanceTrack: guarded((cfg) => {
      const version = versionOf();
      if (cfg && typeof cfg.enabled === 'boolean') {
        ensurePatches(gateFor(rec, cfg.enabled), version);
        track.on = cfg.enabled;
        assign(gate, gateFor(rec, track.on));
      }
      return { enabled: track.on, version };
    }),
    target(rowId) {
      const element = targets.get(String(rowId))?.deref();
      return element?.isConnected ? element : { error: 'gone' };
    },
    recordError(entry) {
      if (!rec.errors) return;
      const detail: Record<string, string> = { error: entry.message, source: entry.source };
      if (entry.code) detail.code = entry.code;
      if (entry.docsUrl) detail.docs = entry.docsUrl;
      if (entry.route) detail.route = entry.route;
      const row: Omit<TimelineRow, 'id' | 'seq'> = { layer: 'errors', t: entry.t, title: entry.message, detail };
      if (entry.componentId) assign(row, { componentId: entry.componentId, componentName: entry.componentName });
      if (entry.stack) row.stack = entry.stack;
      if (entry.site) row.site = entry.site;
      if (entry.causes) row.causes = entry.causes;
      push(row);
    },
    recordChange(controller, prop, oldValue, newValue, site, agent) {
      if (!(rec.events || (agent && config.recording))) return;
      const name = componentName(controller);
      push({
        layer: 'events',
        t: deps.now(),
        title: `${name}.${prop}`,
        ...(!controller.service && componentOf(controller)),
        detail: { change: 'watched', from: changePreview(oldValue), to: changePreview(newValue) },
        payload: deps.sanitize({ oldValue, newValue }),
        ...(site && { site }),
        ...(agent && { ...agent, cause: updateCauses.now() }),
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
        rows.delete(known.id);
        rows.set(known.id, known);
        deps.emit('timeline', { ...known });
        return;
      }
      if (warnings.size >= MAX_WARNINGS) {
        dropped++;
        return;
      }
      const stack = stackOf();
      const title = text.split('\n')[0].replace(/^\[DEV:aurelia\] /, '').slice(0, WARNING_TITLE_MAX);
      const row: Omit<TimelineRow, 'id' | 'seq'> = { layer: 'warnings', t: deps.now(), title, count: 1, ...componentOf(current), detail: { message: text } };
      if (stack) row.stack = stack;
      const site = siteFromStack(stack);
      if (site) row.site = site;
      const full = push(row);
      if (full.id) warnings.set(text, full);
    },
    warningCounts() {
      const counts: Record<string, number> = {};
      for (const { componentId: id, count } of warnings.values()) if (id) counts[id] = (counts[id] ?? 0) + (count ?? 1);
      return counts;
    },
    get recordsPlugins() {
      return rec.plugins;
    },
    recordPlugin(label, raw) {
      if (!rec.plugins || !raw || typeof raw !== 'object') return;
      const { title, detail, duration } = raw as { title?: unknown; detail?: unknown; duration?: unknown };
      const flat: Record<string, string | number | boolean | null> = { Plugin: label };
      if (detail && typeof detail === 'object') {
        for (const [key, value] of entriesOf(detail).slice(0, 20)) {
          flat[key] = value === null || ['string', 'number', 'boolean'].includes(typeof value) ? (value as string | number | boolean | null) : changePreview(value);
        }
      }
      const row: Omit<TimelineRow, 'id' | 'seq'> = { layer: 'plugins', t: deps.now(), title: String(title).slice(0, WARNING_TITLE_MAX), detail: flat };
      if (typeof duration === 'number' && Number.isFinite(duration) && duration >= 0) row.duration = duration;
      push(row);
    },
    onController(controller) {
      try {
        if ((gate.lifecycle || deps.onError || profiler?.on || pending?.on) && !patched.lifecycle) patched.lifecycle = patchLifecycleOf(controller);
        if ((gate.busOrNav || rec.why || profiler?.on) && !patched.bus) patched.bus = patchBusOf({ container: controller.container, version: 2 });
      } catch {}
    },
    tapPublish(listener) {
      publishTap = listener;
      rec.tap = !!listener;
      try {
        if (listener && !patched.bus) patched.bus = patchBus();
      } catch {}
      assign(gate, gateFor(rec, track.on));
      return patched.bus;
    },
  };
}
