import { listen } from './listen';
import type { TimelineRow } from '../shared/types';
import { routerLabel, type PerformanceTrack } from './performance-track';
import { methodOwner, wrapOnce } from './patch';
import { rootedPath } from '../shared/route-path';
import { v1NavigationEvent, v1RoutedComponents } from './router-v1';
import { v1Roots } from './v1';
import { createV1BindingOwners } from './v1-bindings';
import { V1_CONTROLLER_HOOKS } from './vm-hooks';
import type { TimelineDeps } from './timeline';
import { getProto, hasOwn, isFunction } from './natives';

type Controller = any;
type Row = Omit<TimelineRow, 'id' | 'seq'>;
type Routed = Array<{ name: string; controller: Controller | null }>;
type Wrapper = (orig: (...args: any[]) => any) => (...args: any[]) => any;

export interface V1TimelineContext {
  deps: TimelineDeps;
  rec: { nav: boolean; why?: boolean };
  track: PerformanceTrack;
  push: (row: Row) => TimelineRow;
  pushNavigation: (kind: string, path: string, detail: Record<string, string | number | null>, routed: Routed, payload: unknown, duration?: number) => void;
  spanNavigation: (kind: string, msg: any) => number | undefined;
  spanLifecycle: (controller: Controller, hook: 'activate' | 'deactivate', start: number) => void;
  eventWrapper: (ownerOf: (binding: object) => Controller | undefined) => Wrapper;
  /** Notes what the running handler returned, and gives it back */
  handled: <T>(result: T) => T;
  /** Sets the running custom element for warning rows and returns the one before. */
  swap: (controller: Controller | undefined) => Controller | undefined;
  /** Called on the first navigation row, so the page load row is not pushed after it. */
  navigationRow: (kind: string, detail: Record<string, unknown>) => boolean;
}

export interface V1Timeline {
  patchEvents(): boolean;
  patchLifecycle(): boolean;
  patchHistory(): boolean;
  recordNavigation(v1Kind: string, args: any): void;
  forgetMisses(): void;
  startRecording(): void;
}

// aurelia-binding Listener (trigger, delegate, capture); a .call binding has callSource but no targetEvent
const isV1Listener = (b: any): boolean => {
  const proto = getProto(b);
  return hasOwn(b, 'targetEvent') && hasOwn(b, 'delegationStrategy') && !!proto && hasOwn(proto, 'handleEvent') && hasOwn(proto, 'callSource');
};
const ROUTER_PREFIX = 'au:router:';

export function createV1Timeline(ctx: V1TimelineContext): V1Timeline {
  const { deps, rec, track } = ctx;
  const profiler = deps.profiler;
  const owners = createV1BindingOwners();
  const index = () => owners.index(v1Roots(deps.getAppRecords()));
  // Listeners outside every walked view, so each costs one walk per tree change or v1 attached instead of one per event
  let misses = new WeakSet<object>();
  let missed = false;
  const forgetMisses = () => {
    misses = new WeakSet();
    missed = false;
  };
  let navigating = false;
  let navigation = 0;
  let historyRows: Row[] = [];

  const ownerOf = (binding: object): Controller | undefined => {
    if (!owners.holderOf(binding) && !misses.has(binding)) index();
    const holder = owners.holderOf(binding);
    if (!holder) {
      misses.add(binding);
      missed = true;
    }
    return holder?.owner;
  };

  function recordNavigation(v1Kind: string, args: any): void {
    if (v1Kind === 'processing') {
      navigating = true;
      navigation++;
      historyRows = [];
    } else if (v1Kind === 'complete') {
      // Until the next task: Back's popstate can reach the hook after the router finished handling it
      const current = navigation;
      deps.setTimeout(() => {
        if (current === navigation) navigating = false;
      }, 0);
    }
    const event = v1NavigationEvent(v1Kind, args);
    if (!event) return;
    const kind = event.channel.slice(ROUTER_PREFIX.length);
    if (profiler?.on) profiler.navigation(kind, event.id, routerLabel(event.instructions, false), event.error);
    const duration = track.on || rec.nav ? ctx.spanNavigation(kind, event) : undefined;
    if (!rec.nav && !rec.why) return;
    const detail: Record<string, string | number | null> = { instructions: event.instructions };
    if (event.trigger != null) detail.trigger = event.trigger;
    if (event.id != null) detail.id = event.id;
    if (event.error != null) detail.error = event.error;
    if (event.redirectedFrom) detail.redirectedFrom = event.redirectedFrom;
    if (rec.nav && !ctx.navigationRow(kind, detail)) return;
    const root = deps.getAppRecords().find((r) => r.version === 1)?.aurelia?.root;
    const routed = kind === 'navigation-end' ? v1RoutedComponents(root, args?.instruction?.router?.currentInstruction ?? args?.instruction) : [];
    ctx.pushNavigation(kind, rootedPath(event.instructions), detail, routed, event, duration);
  }

  // Found by shape: the Listener class name is mangled in app bundles. One dispatch gives one row, from handleEvent; callSource only has the result
  const patchEvents = (): boolean => {
    const listener = index().find(isV1Listener);
    if (!listener) return false;
    const proto = getProto(listener);
    wrapOnce(proto, 'handleEvent', ctx.eventWrapper(ownerOf));
    wrapOnce(proto, 'callSource', (orig) => function (this: any) {
      return ctx.handled(orig.apply(this, arguments as any));
    });
    return true;
  };

  // A view bound and never attached (cached) keeps its start until its next bind or until it is collected
  const starts = { activate: new WeakMap<object, number>(), deactivate: new WeakMap<object, number>() };
  const patchLifecycle = (): boolean => {
    const proto = methodOwner(deps.getAppRecords().find((r) => r.version === 1)?.aurelia?.root, 'bind');
    if (!proto || !V1_CONTROLLER_HOOKS.every((key) => isFunction(proto[key]))) return false;
    // A throw unwinds through every ancestor controller's wrapper; only the innermost one decides
    let depth = 0;
    let seenThrow: unknown;
    for (const key of V1_CONTROLLER_HOOKS) {
      const hook = key === 'bind' || key === 'attached' ? 'activate' : 'deactivate';
      const opens = key === 'bind' || key === 'detached';
      wrapOnce(proto, key, (orig) => function (this: any) {
        if (missed && key === 'attached') forgetMisses();
        const element = !!this?.behavior?.elementName;
        const tracking = track.on && element;
        if (tracking && opens) starts[hook].set(this, track.now());
        const outer = element ? ctx.swap(this) : undefined;
        depth++;
        try {
          const result = orig.apply(this, arguments as any);
          const start = tracking && !opens ? starts[hook].get(this) : undefined;
          if (start !== undefined) {
            starts[hook].delete(this);
            ctx.spanLifecycle(this, hook, start);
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
          if (element) ctx.swap(outer);
          if (--depth === 0) seenThrow = undefined;
        }
      });
    }
    return true;
  };

  const flushHistory = () => {
    const queued = historyRows;
    historyRows = [];
    if (rec.nav) queued.forEach(ctx.push);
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
      if (rec.nav && !navigating) {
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

  return {
    patchEvents,
    patchLifecycle,
    patchHistory,
    recordNavigation,
    forgetMisses,
    startRecording: () => {
      navigating = false;
    },
  };
}
