import type { Activity, HandledEvent, HookCallError, LongFrame, ProfileSnapshotV3, ProfilingStatus, RequestInfo, SlowInteraction, UpdateCause, WaterfallKind, WaterfallSpan } from '../shared/types';
import { registeredInstance } from './di';
import { methodOwner } from './patch';
import { componentLabel, eventLabel, type PerformanceTrack } from './performance-track';
import { createInteractions, type InteractionPage, type OwnerOf } from './interactions';
import { createRequests, type RequestPage } from './requests';
import { v1Instance, componentName, wrapV1RouteViewModels } from './v1';
import { createPatches, ROUTER_HOOKS, V1_CONTROLLER_HOOKS, V1_HOOKS, V1_ROUTER_HOOKS, type Around } from './vm-hooks';
import { errorOf, errorText } from './error-text';
import { MAX_EVENTS } from '../shared/profile';
import { hasOwn, isCustomElement, isFunction, isObject, maxOf, minOf, valuesOf } from './natives';

type Controller = any;
type UpdateStat = { count: number; time: number; start: number };

export interface ProfilerDeps {
  now: () => number;
  timeOrigin?: number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  isV1: () => boolean;
  getInstanceId: (controller: Controller) => string;
  /** The custom element that owns a binding, resolved at stop time. */
  componentOf: (binding: object) => Controller | null;
  /** Aurelia 2 root controllers; their containers give the template compiler and renderer to wrap while recording. */
  roots?: () => Controller[];
  /** Aurelia 1 root controllers (`aurelia.root`); they lead to aurelia-templating's Controller and CompositionEngine prototypes. */
  v1Roots?: () => Controller[];
  /** Called when recording starts or ends, so the wrappers get patched and the update gate follows. */
  onChange?: (on: boolean) => void;
  /** The page whose fetch, XMLHttpRequest and Resource Timing are recorded as request spans. */
  page?: RequestPage & InteractionPage;
  /** The component that owns a DOM node, for slow interactions. */
  ownerOf?: OwnerOf;
  /** Expression and target text of a binding, read only at stop for the update spans. */
  describeBinding?: (binding: object) => { expression: string; target?: string };
  /** The Performance track: while it is on, closed hook, router-hook and request spans are also written there. */
  track?: PerformanceTrack;
  /** The Timeline's cause, read when an activity opens */
  cause?: () => UpdateCause | undefined;
}

export type Profiler = ReturnType<typeof createProfiler>;

export const MAX_ACTIVITIES = 500;
const MAX_FRAMES_PER_ACTIVITY = 5;
export const MAX_SPANS = 20000;
export const QUIET_MS = 100;
export const MAX_BINDINGS = 10;
export const MAX_ACTIVITY_MS = 30000;

type Trigger = Activity['trigger'];
type Truncated = ProfilingStatus['truncated'];

interface OpenActivity {
  start: number;
  last: number;
  end: number | null;
  trigger: Trigger;
  events: HandledEvent[];
  spans: Span[];
  updates: Map<object, UpdateStat>;
  waiting: number;
  cut?: true;
  cause?: UpdateCause;
}

export interface Span extends WaterfallSpan {
  /** null for a request in Other requests. */
  act: OpenActivity | null;
  /** A request not started by a hook: it neither opens nor holds its activity. */
  free?: true;
  controller?: Controller;
  returned?: number;
  done?: true;
  /** Update time per binding while this span was on top of the stack. */
  updated?: Map<object, number>;
  /** A body read of the request's response has started. */
  reading?: true;
  /** Written on the performance track; a later read adds nothing. */
  mirrored?: true;
  /** The owner's label, for the track entry. */
  by?: string;
}

const UPDATES: Trigger = { kind: 'updates', text: 'Updates' };
const ACTIVITY: Trigger = { kind: 'updates', text: 'Activity' };
const nameOf = (controller: Controller): string => componentName(controller);
const isLifecycle = (kind: WaterfallKind): boolean => kind === 'activate' || kind === 'deactivate';
const CAN_OWN: WaterfallKind[] = ['hook', 'router-hook', 'activate', 'deactivate'];

export function createProfiler(deps: ProfilerDeps) {
  const patches = createPatches();
  let activities: OpenActivity[] = [];
  let current: OpenActivity | null = null;
  let spans = 0;
  let ids = 0;
  let truncated: Truncated = false;
  let startedAt = 0;
  let stoppedAt = 0;
  let hasProfile = false;
  let stack: number[] = [];
  let lifecycleSpans = new WeakMap<Controller, Span>();
  let navigations = new Map<unknown, Span>();
  let open = new Map<number, Span>();
  let waitingSpans = new Set<Span>();
  let otherRequests: Span[] = [];
  let components = new Map<object, Controller | null>();
  let interactions: SlowInteraction[] | undefined;
  let frames: LongFrame[] = [];
  // aurelia-templating's view models have no $controller; bind records it for the hook spans
  const v1Controllers = new WeakMap<object, Controller>();
  // Every instance a container made in a measurable time; only a component's becomes a span, once its controller exists
  let constructed = new WeakMap<object, [number, number]>();
  // A routed view model's canActivate and activate run before its controller: their spans are named here and get the component id at bind
  let pendingNames = new WeakMap<object, string>();
  let pendingSpans = new WeakMap<object, Span[]>();
  const requests = deps.page
    ? createRequests<Span>(patches, deps.page, { now: deps.now, open: (label, request) => profiler.request(label, request), close: (span) => finish(span), read: (span) => readBody(span) })
    : null;
  const slow = deps.page && deps.ownerOf ? createInteractions(deps.page, deps.ownerOf) : null;

  const halt = (reason: Truncated): void => {
    profiler.on = false;
    current = null;
    stoppedAt = deps.now();
    if (reason) truncated = reason;
    requests?.uninstall();
    interactions = slow?.stop();
    frames = slow?.frames() ?? [];
    patches.restore();
    deps.onChange?.(false);
  };

  const close = (act: OpenActivity, end: number): void => {
    act.end = end;
    if (current === act) current = null;
    if (!act.spans.length && !act.updates.size) activities.splice(activities.indexOf(act), 1);
  };

  const check = (act: OpenActivity): void => {
    if (current !== act || !profiler.on) return;
    const t = deps.now();
    if (t - act.start >= MAX_ACTIVITY_MS) {
      act.cut = true;
      return close(act, t);
    }
    const idle = t - act.last;
    if (act.waiting > 0 || idle < QUIET_MS) deps.setTimeout(() => check(act), act.waiting > 0 ? QUIET_MS : QUIET_MS - idle);
    else close(act, act.last);
  };

  const activityAt = (t: number, trigger: () => Trigger): OpenActivity | null => {
    if (current) {
      current.last = maxOf(current.last, t);
      return current;
    }
    if (activities.length >= MAX_ACTIVITIES) {
      halt('activities');
      return null;
    }
    const act: OpenActivity = { start: t, last: t, end: null, trigger: trigger(), events: [], spans: [], updates: new Map(), waiting: 0, cause: deps.cause?.() };
    activities.push((current = act));
    deps.setTimeout(() => check(act), QUIET_MS);
    return act;
  };

  const triggerOf = (kind: WaterfallKind, label: string, name: string) => (): Trigger =>
    kind === 'navigation' ? { kind: 'navigation', text: `Navigation to ${label}` } : kind === 'activate' ? { kind: 'activation', text: `${name} activate` } : deps.isV1() ? ACTIVITY : UPDATES;

  const parentOf = (kind: WaterfallKind, controller: Controller): number | null => {
    if (stack.length) return stack[stack.length - 1];
    if (kind === 'router-hook' && navigations.size) return [...navigations.values()].pop()!.id;
    for (let c = isLifecycle(kind) ? controller?.parent : controller; c; c = c.parent) {
      const open = lifecycleSpans.get(c);
      if (open) return open.id;
    }
    return null;
  };

  const finish = (span: Span, t = deps.now()): void => {
    if (span.done) return;
    span.done = true;
    span.end = t;
    if (span.returned !== undefined) span.waiting = t - span.returned;
    open.delete(span.id);
    waitingSpans.delete(span);
    if (span.act && !span.free) {
      span.act.waiting--;
      if (current === span.act) span.act.last = maxOf(span.act.last, t);
    }
    if (span.controller && lifecycleSpans.get(span.controller) === span) lifecycleSpans.delete(span.controller);
    if (!deps.track?.on || !profiler.on) return;
    // a body read, if any, starts in the microtasks after the response settles
    if (span.kind === 'request') deps.setTimeout(() => span.reading || mirrorRequest(span), 0);
    else if (span.kind === 'hook' || span.kind === 'router-hook') mirrorHook(span, deps.track);
  };

  const mirrorHook = (span: Span, track: PerformanceTrack): void => {
    const name = span.name ?? '';
    const label = componentLabel(name, span.label);
    const properties: Record<string, string> = { component: name, hook: span.label };
    if (span.componentId) properties.id = span.componentId;
    track.span(span.kind === 'hook' ? 'Components' : 'Router', label, span.start, span.end, {
      color: span.error ? 'error' : span.kind === 'hook' ? 'primary-light' : 'secondary-light',
      tooltip: `${label} ${(span.end - span.start).toFixed(1)} ms`,
      properties,
    });
  };

  const mirrorRequest = (span: Span): void => {
    if (span.mirrored || !profiler.on || !deps.track?.on) return;
    span.mirrored = true;
    const { method, status, failed, read } = span.request!;
    const end = maxOf(span.end, read?.end ?? 0);
    const properties: Record<string, string> = { method };
    if (status) properties.status = String(status);
    if (span.by) properties['started by'] = span.by;
    if (read) properties.read = `${(read.end - read.start).toFixed(1)} ms`;
    deps.track.span('Requests', span.label, span.start, end, {
      color: failed ? 'error' : 'tertiary-light',
      tooltip: `${span.label} ${(end - span.start).toFixed(1)} ms`,
      properties,
    });
  };

  /** An owned request holds its activity until the body read settles; a read that settles after the activity closed is dropped. */
  const readBody = (span: Span): (() => void) => {
    span.reading = true;
    const start = deps.now();
    const act = span.act;
    const holds = !!act && !span.free && act.end === null;
    if (holds) act.waiting++;
    return () => {
      if (holds) act.waiting--;
      if (!profiler.on) return;
      if (act?.end == null) {
        const end = deps.now();
        span.request!.read = { start, end };
        if (act && current === act) act.last = maxOf(act.last, end);
      }
      mirrorRequest(span);
    };
  };

  const pop = (span: Span): void => {
    const at = stack.lastIndexOf(span.id);
    if (at >= 0) stack.length = at;
  };

  /** The one waiting hook or activation, ancestors of another waiting span not counted. */
  const probableOwner = (): Span | undefined => {
    const covered = new Set<number>();
    for (const span of waitingSpans) for (let p = span.parent; p !== null; p = open.get(p)?.parent ?? null) covered.add(p);
    const leaves = [...waitingSpans].filter((span) => !covered.has(span.id));
    return leaves.length === 1 ? leaves[0] : undefined;
  };

  const hookAround: Around = (orig, self, args, key) => {
    const kind = ROUTER_HOOKS.includes(key) || V1_ROUTER_HOOKS.includes(key) ? 'router-hook' : 'hook';
    // $controller is set between hydrating and hydrated
    const controller = self?.$controller ?? v1Controllers.get(self) ?? (key === 'hydrating' ? args[0] : undefined);
    const name = controller ? undefined : pendingNames.get(self);
    if (name === undefined) return profiler.run(kind, key, controller, orig, self, args);
    const span = profiler.on ? profiler.enter(kind, key, undefined, name) : null;
    if (span) pendingSpans.set(self, [...(pendingSpans.get(self) ?? []), span]);
    return runSpan(span, orig, self, args);
  };

  const wrapInvoke = (container: unknown): void => {
    const proto = methodOwner(container, 'invoke');
    if (!proto) return;
    patches.wrap(proto, 'invoke', (orig, self, args) => {
      const start = deps.now();
      const instance = orig.apply(self, args);
      const end = deps.now();
      if (end > start && isObject(instance)) constructed.set(instance, [start, end]);
      return instance;
    });
  };

  /** The constructor ran before the controller existed, so its span is added afterwards; one long before this activity is left out */
  const constructorSpan = (controller: Controller): void => {
    const times = constructed.get(controller?.viewModel);
    if (!times || times[1] < (current?.start ?? deps.now()) - QUIET_MS) return;
    constructed.delete(controller.viewModel);
    const span = profiler.enter('hook', 'constructor', controller, undefined, false);
    if (!span) return;
    span.start = times[0];
    span.act!.start = minOf(span.act!.start, span.start);
    finish(span, times[1]);
  };

  /** bind opens a v1 activation and attached ends it; detached opens a deactivation and unbind ends it. */
  const v1Start = (kind: 'activate' | 'deactivate'): Around => (orig, self, args) => {
    if (!self?.behavior?.elementName || (kind === 'activate' ? self.isBound : !self.isAttached)) return orig.apply(self, args);
    v1Controllers.set(self.viewModel, self);
    const pending = pendingSpans.get(self.viewModel);
    if (pending) {
      const componentId = deps.getInstanceId(self);
      for (const span of pending) span.componentId = componentId;
      pendingSpans.delete(self.viewModel);
    }
    patches.wrapHooks(self.viewModel, hookAround, V1_HOOKS);
    const span = profiler.enter(kind, kind, self);
    if (!span) return orig.apply(self, args);
    let result: any;
    try {
      result = orig.apply(self, args);
    } catch (error) {
      profiler.fail(span, error);
      throw error;
    }
    pop(span);
    return result;
  };

  const v1End = (kind: 'activate' | 'deactivate'): Around => (orig, self, args) => {
    let span = lifecycleSpans.get(self);
    if (span && span.kind !== kind) {
      // bound but never attached: the activation ends where its unbind starts
      finish(span);
      span = undefined;
    }
    if (!span) return kind === 'deactivate' && self?.isBound && self.behavior?.elementName ? profiler.run(kind, kind, self, orig, self, args) : orig.apply(self, args);
    stack.push(span.id);
    return runSpan(span, orig, self, args);
  };

  /** ViewCompiler.compile gives a compile span (outermost call only); HtmlBehaviorResource.create marks the custom element whose view ViewFactory.create renders next. */
  const wrapV1Templates = (container: unknown, behavior: unknown, viewFactory: unknown, onFirstController?: (controller: Controller) => void): void => {
    wrapInvoke(container);
    const compiler = v1Instance(container, (value) => isFunction(value.compile) && !!value.bindingLanguage);
    const compilerProto = compiler && methodOwner(compiler, 'compile');
    let depth = 0;
    if (compilerProto) {
      patches.wrap(compilerProto, 'compile', (orig, self, args) => {
        if (depth) return orig.apply(self, args);
        const name = String(args[1]?.viewUrl ?? '').replace(/^.*\//, '').replace(/\.[^.]*$/, '');
        depth++;
        try {
          return profiler.run('compile', `${name} template compiled`.trim(), undefined, orig, self, args, name);
        } finally {
          depth--;
        }
      });
    }
    let mark: { name: string; span?: Span | null } | null = null;
    const behaviorProto = methodOwner(behavior, 'create');
    if (behaviorProto) {
      patches.wrap(behaviorProto, 'create', (orig, self, args) => {
        if (!self?.elementName || self.liftsContent) return orig.apply(self, args);
        const own: NonNullable<typeof mark> = (mark = { name: componentName({ behavior: self }) });
        try {
          const controller = orig.apply(self, args);
          if (onFirstController && controller) {
            onFirstController(controller);
            onFirstController = undefined;
          }
          if (own.span && controller) own.span.componentId = deps.getInstanceId(controller);
          if (controller?.viewModel) {
            v1Controllers.set(controller.viewModel, controller);
            patches.wrapHooks(controller.viewModel, hookAround, V1_HOOKS);
            constructorSpan(controller);
          }
          return controller;
        } finally {
          mark = null;
        }
      });
    }
    const factoryProto = methodOwner(viewFactory, 'create');
    if (factoryProto) {
      patches.wrap(factoryProto, 'create', (orig, self, args) => {
        const own = mark;
        mark = null;
        if (!own) return orig.apply(self, args);
        own.span = profiler.enter('render', `${own.name} rendered`, undefined, own.name);
        if (!own.span) return orig.apply(self, args);
        let result: any;
        try {
          result = orig.apply(self, args);
        } catch (error) {
          profiler.fail(own.span, error);
          throw error;
        }
        return profiler.leave(own.span, result);
      });
    }
  };

  const wrapV1Controller = (controller: Controller): boolean => {
    const proto = methodOwner(controller, 'bind');
    if (!proto || !controller.viewModel || !V1_CONTROLLER_HOOKS.every((key) => isFunction(proto[key]))) return false;
    patches.wrap(proto, 'bind', v1Start('activate'));
    patches.wrap(proto, 'attached', v1End('activate'));
    patches.wrap(proto, 'detached', v1Start('deactivate'));
    patches.wrap(proto, 'unbind', v1End('deactivate'));
    return true;
  };

  const wrapV1App = (container: unknown, behavior: unknown, viewFactory: unknown, onFirstController?: (controller: Controller) => void): void => {
    wrapV1Templates(container, behavior, viewFactory, onFirstController);
    wrapV1RouteViewModels(patches, container, (viewModel, name) => {
      if (!profiler.on) return;
      patches.wrapHooks(viewModel, hookAround, V1_HOOKS);
      pendingNames.set(viewModel, name);
    });
  };

  const wrapV1 = (root: Controller): void => {
    if (wrapV1Controller(root)) wrapV1App(root.container, root.behavior, root.view?.viewFactory);
  };

  const wrapTemplates = (root: Controller): void => {
    const container = root?.container;
    wrapInvoke(container);
    // A root adopted while it hydrates still has hydrated and created ahead
    patches.wrapHooks(root?.viewModel, hookAround);
    const compiler = registeredInstance(container, 'ITemplateCompiler');
    const compilerProto = compiler && methodOwner(compiler, 'compile');
    if (compilerProto) {
      patches.wrap(compilerProto, 'compile', (orig, self, args) => {
        const name = String(args[0]?.name ?? '');
        return profiler.run('compile', `${name} template compiled`, undefined, orig, self, args, name);
      });
    }
    const rendering = registeredInstance(container, 'IRendering');
    const renderingProto = rendering && methodOwner(rendering, 'render');
    if (renderingProto) {
      patches.wrap(renderingProto, 'render', (orig, self, args) =>
        isCustomElement(args[0]) ? profiler.run('render', `${nameOf(args[0])} rendered`, args[0], orig, self, args) : orig.apply(self, args),
      );
    }
    // Controller.$el creates every custom element, routed ones before the router calls canLoad and loading
    requests?.wrapClient(container);
    const type = root?.constructor;
    if (type && hasOwn(type, '$el')) {
      patches.wrap(type, '$el', (orig, self, args) => {
        if (profiler.on) patches.wrapHooks(args[1], hookAround);
        const controller = orig.apply(self, args);
        constructorSpan(controller);
        // the app resolves its HttpClient in a constructor, often during the recording, before the hook that fetches
        requests?.wrapClient(controller?.container);
        return controller;
      });
    }
  };

  const runSpan = (span: Span | null, orig: (...args: any[]) => any, self: any, args: any[]): any => {
    if (!span) return orig.apply(self, args);
    let result: any;
    try {
      result = orig.apply(self, args);
    } catch (error) {
      profiler.fail(span, error);
      throw error;
    }
    return profiler.leave(span, result);
  };

  const status = (): ProfilingStatus => ({ recording: profiler.on, activities: activities.length, spans, truncated });

  const reset = (): void => {
    activities = [];
    current = null;
    spans = 0;
    ids = 0;
    truncated = false;
    hasProfile = false;
    stack = [];
    lifecycleSpans = new WeakMap();
    pendingNames = new WeakMap();
    pendingSpans = new WeakMap();
    constructed = new WeakMap();
    navigations = new Map();
    open = new Map();
    waitingSpans = new Set();
    otherRequests = [];
    components = new Map();
    interactions = undefined;
    frames = [];
  };

  const componentOf = (binding: object): Controller | null => {
    let component = components.get(binding);
    if (component === undefined) components.set(binding, (component = deps.componentOf(binding)));
    return component;
  };

  const ownUpdates = (span: WaterfallSpan, updated: Map<object, number>): void => {
    let time = 0;
    for (const [binding, ms] of updated) {
      const component = componentOf(binding);
      if (component && deps.getInstanceId(component) === span.componentId) time += ms;
    }
    if (time > 0) span.ownUpdates = time;
  };

  const snapshotSpan = ({ act: _act, controller: _controller, free: _free, reading: _reading, mirrored: _mirrored, by: _by, returned, done, updated, ...span }: Span): WaterfallSpan => {
    if (updated && span.componentId) ownUpdates(span, updated);
    const read = span.request?.read;
    if (read && read.end > span.end) span.end = read.end;
    if (done || span.request?.endsAt === 'response-end') return span;
    const open = { ...span, end: stoppedAt };
    if (returned !== undefined) open.waiting = stoppedAt - returned;
    return open;
  };

  const listBindings = (span: WaterfallSpan, stats: Array<[object, UpdateStat]>, describe: NonNullable<ProfilerDeps['describeBinding']>): void => {
    stats.sort((a, b) => b[1].time - a[1].time);
    span.bindings = stats.slice(0, MAX_BINDINGS).map(([binding, { count, time }]) => ({ ...describe(binding), count, time }));
    if (stats.length > MAX_BINDINGS) span.moreBindings = stats.length - MAX_BINDINGS;
  };

  const updateSpans = (act: OpenActivity): WaterfallSpan[] => {
    const byComponent = new Map<string, WaterfallSpan>();
    const statsOf = new Map<string, Array<[object, UpdateStat]>>();
    for (const [binding, stat] of act.updates) {
      const component = componentOf(binding);
      if (!component) continue;
      const componentId = deps.getInstanceId(component);
      if (deps.describeBinding) {
        const stats = statsOf.get(componentId);
        if (stats) stats.push([binding, stat]);
        else statsOf.set(componentId, [[binding, stat]]);
      }
      const span = byComponent.get(componentId);
      if (span) {
        span.count! += stat.count;
        span.end += stat.time;
        if (stat.start < span.start) {
          span.end -= span.start - stat.start;
          span.start = stat.start;
        }
      } else byComponent.set(componentId, { id: 0, parent: null, kind: 'update', label: 'updates', componentId, name: nameOf(component), start: stat.start, end: stat.start + stat.time, count: stat.count });
    }
    if (deps.describeBinding) for (const [componentId, stats] of statsOf) listBindings(byComponent.get(componentId)!, stats, deps.describeBinding);
    return [...byComponent.values()];
  };

  const snapshotActivity = (act: OpenActivity, index: number): Activity => {
    const all = [...act.spans.map(snapshotSpan), ...updateSpans(act)].sort((a, b) => a.start - b.start);
    for (const span of all) if (span.kind === 'update') span.id = ++ids;
    const activity: Activity = { index, start: act.start, end: act.end ?? act.last, trigger: act.trigger, spans: all };
    if (act.cut) activity.cut = true;
    if (act.events.length) activity.events = act.events;
    if (act.cause) activity.cause = act.cause;
    const overlapping = frames.filter((f) => f.start <= activity.end && f.start + f.duration >= activity.start).slice(0, MAX_FRAMES_PER_ACTIVITY);
    if (overlapping.length) activity.frames = overlapping;
    return activity;
  };

  const profiler = {
    on: false,

    /** Opens an activity when idle and returns the start time; the update wrapper calls it only while on. */
    begin(): number {
      const t = deps.now();
      activityAt(t, () => UPDATES);
      return t;
    },

    /** Returns the write's time, 0 while idle */
    update(binding: object, start: number): number {
      if (!profiler.on || !current) return 0;
      const time = deps.now() - start;
      const stat = current.updates.get(binding);
      if (stat) {
        stat.count++;
        stat.time += time;
      } else current.updates.set(binding, { count: 1, time, start });
      const span = stack.length ? open.get(stack[stack.length - 1]) : undefined;
      if (span) {
        const updated = (span.updated ??= new Map());
        updated.set(binding, (updated.get(binding) ?? 0) + time);
      }
      current.last = maxOf(current.last, start + time);
      return time;
    },

    /** A DOM event handler is about to run: an activity it opens is named after it, and any lists it. */
    event(type: string, handler: string): void {
      if (!profiler.on) return;
      const start = deps.now();
      const text = eventLabel(type, handler);
      const events = activityAt(start, () => ({ kind: 'event', text }))?.events;
      if (events && events.length < MAX_EVENTS) events.push({ start, text });
    },

    navigation(kind: string, id: unknown, path: string, error?: unknown): void {
      if (kind === 'navigation-start') {
        const span = profiler.on ? profiler.enter('navigation', path, undefined, '', false) : null;
        if (span) navigations.set(id, span);
        return;
      }
      const span = navigations.get(id);
      if (!span) return;
      navigations.delete(id);
      if (kind === 'navigation-cancel') span.error = 'cancelled';
      else if (kind === 'navigation-error') span.error = errorText(error);
      finish(span);
    },

    /** Starts a span; a synchronous call pushes it on the owner stack until leave. */
    enter(kind: WaterfallKind, label: string, controller?: Controller, name = nameOf(controller), owns = true): Span | null {
      if (!profiler.on) return null;
      const t = deps.now();
      const trigger = triggerOf(kind, label, name);
      const act = activityAt(t, trigger);
      if (!act) return null;
      // A compile or render can open the activity of an app start; the activation or navigation after it names it better
      if (act.trigger === UPDATES || act.trigger === ACTIVITY) act.trigger = trigger();
      const span: Span = { id: ++ids, parent: parentOf(kind, controller), kind, label, start: t, end: t, act };
      if (controller) {
        span.componentId = deps.getInstanceId(controller);
        if (isLifecycle(kind)) {
          span.controller = controller;
          lifecycleSpans.set(controller, span);
        }
      }
      if (name) span.name = name;
      act.spans.push(span);
      act.waiting++;
      open.set(span.id, span);
      if (owns) stack.push(span.id);
      if (kind === 'activate' && controller?.definition) patches.wrapHooks(controller.viewModel, hookAround);
      if (++spans >= MAX_SPANS) halt('spans');
      return span;
    },

    /** Ends a span at the return, or for a promise at its settle; returns the result unchanged. */
    leave<T>(span: Span | null, result: T): T {
      if (!span) return result;
      pop(span);
      if (result && isFunction((result as any).then)) {
        span.returned = deps.now();
        if (CAN_OWN.includes(span.kind)) waitingSpans.add(span);
        (result as any).then(
          () => finish(span),
          (reason: unknown) => {
            span.error = errorText(reason);
            finish(span);
          },
        );
      } else finish(span);
      return result;
    },

    /** Ends a span whose call threw. */
    fail(span: Span | null, error: unknown): void {
      if (!span) return;
      pop(span);
      span.error = errorText(error);
      finish(span);
    },

    run(kind: WaterfallKind, label: string, controller: Controller, orig: (...args: any[]) => any, self: any, args: any[], name?: string): any {
      return runSpan(profiler.on ? profiler.enter(kind, label, controller, name ?? nameOf(controller)) : null, orig, self, args);
    },

    /** A request span: inside its owner's activity, else top level in the open activity, else in Other requests; only an owned one opens or holds an activity. */
    request(label: string, request: RequestInfo): Span | null {
      if (!profiler.on) return null;
      const t = deps.now();
      const running = stack.length ? open.get(stack[stack.length - 1]) : undefined;
      const owner = running ?? probableOwner();
      if (owner) request.by = { spanId: owner.id, how: running ? 'in' : 'probably' };
      const act = owner ? owner.act : current;
      const span: Span = { id: ++ids, parent: owner?.id ?? null, kind: 'request', label, start: t, end: t, request, act };
      if (owner && deps.track?.on) span.by = componentLabel(owner.name ?? '', owner.label);
      if (act) {
        act.spans.push(span);
        if (owner) act.waiting++;
        else span.free = true;
      } else otherRequests.push(span);
      open.set(span.id, span);
      if (++spans >= MAX_SPANS) halt('spans');
      return span;
    },

    /** The span of the wrapped call running right now, if any. */
    owner(): { spanId: number } | undefined {
      return stack.length ? { spanId: stack[stack.length - 1] } : undefined;
    },

    start(): ProfilingStatus | HookCallError {
      if (profiler.on) return status();
      try {
        reset();
        startedAt = deps.now();
        hasProfile = true;
        profiler.on = true;
        requests?.install();
        slow?.start();
        for (const root of deps.roots?.() ?? []) wrapTemplates(root);
        for (const root of deps.v1Roots?.() ?? []) wrapV1(root);
        deps.onChange?.(true);
        return status();
      } catch (error) {
        profiler.on = false;
        requests?.uninstall();
        slow?.stop();
        patches.restore();
        return errorOf(error);
      }
    },

    stop(): ProfileSnapshotV3 | HookCallError {
      if (!hasProfile) return { error: 'not recording' };
      try {
        if (profiler.on) halt(false);
        return {
          version: 3,
          timeOrigin: deps.timeOrigin ?? 0,
          startedAt,
          stoppedAt,
          truncated,
          activities: activities.filter((act) => act.spans.length || act.updates.size).map(snapshotActivity),
          otherRequests: otherRequests.map(snapshotSpan),
          ...(interactions ? { interactions } : {}),
        };
      } catch (error) {
        return errorOf(error);
      } finally {
        reset();
      }
    },

    status,

    /** The first controller of an app that starts while profiling from a reload (an Aurelia 1 root once composed); its container gives the wrappers. */
    adopt(root: Controller): void {
      if (profiler.on) (root?.behavior ? wrapV1(root) : wrapTemplates(root));
    },

    /** An Aurelia 1 Aurelia instance caught before its root is composed: its global elements lead to HtmlBehaviorResource and ViewFactory, the first controller created to Controller and to the CompositionEngine, which does not exist yet when the trap fires. */
    adoptV1App(aurelia: { container: unknown; resources: { elements?: Record<string, any> } }): void {
      if (!profiler.on) return;
      const elements = valuesOf(aurelia.resources?.elements ?? {});
      wrapV1App(aurelia.container, elements[0], elements.find((element) => element?.viewFactory)?.viewFactory, wrapV1);
    },

    drop(): void {
      if (profiler.on) halt(false);
      reset();
    },
  };
  return profiler;
}
