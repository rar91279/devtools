import type { HookCallError, TimelineConfig, TimelineLayer, TimelineRow, TimelineSnapshot } from '../shared/types';
import type { AppRecord } from './apps';
import { viewsOf, type WalkedController } from './tree';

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
  win?: any;
}

export interface Timeline {
  configure(cfg?: Partial<TimelineConfig>): TimelineConfig | HookCallError;
  get(sinceSeq?: number): TimelineSnapshot | HookCallError;
  clear(): true | HookCallError;
  onTreeChanged(): void;
}

const ALL_LAYERS: TimelineLayer[] = ['events', 'event-bus', 'lifecycle', 'navigation'];
const MIN_BUFFER = 50;
const MAX_BUFFER = 5000;
const TARGET_MAX = 60;
const ROUTER_PREFIX = 'au:router:';
const MARK = Symbol.for('au-devtools:timeline');
const EVENT_FIELDS = ['type', 'isTrusted', 'key', 'code', 'button', 'clientX', 'clientY'];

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

// App bundlers usually mangle class names, so a known instance's method owner is the fallback for protoOf
function methodOwner(obj: any, method: string): any {
  for (let p = obj && Object.getPrototypeOf(obj); p; p = Object.getPrototypeOf(p)) {
    if (Object.prototype.hasOwnProperty.call(p, method)) return p;
  }
  return undefined;
}

// ListenerBinding, and @aurelia/state's StateDispatchBinding (click.dispatch), which has no targetEvent
const isEventBinding = (b: any): boolean => typeof b?.handleEvent === 'function' && 'ast' in b;

function wrapOnce(proto: any, method: string, wrap: (orig: (...args: any[]) => any) => (...args: any[]) => any): void {
  const marks: Set<string> = Object.prototype.hasOwnProperty.call(proto, MARK) ? proto[MARK] : (proto[MARK] = new Set());
  if (marks.has(method) || typeof proto[method] !== 'function') return;
  proto[method] = wrap(proto[method]);
  marks.add(method);
}

export function createTimeline(deps: TimelineDeps): Timeline {
  let config: TimelineConfig = { recording: false, layers: [...ALL_LAYERS], bufferSize: 500 };
  const on = { events: false, bus: false, lifecycle: false, nav: false, busOrNav: false };
  const patched = { bus: false, lifecycle: false, nav: false };
  let rows: TimelineRow[] = [];
  let seq = 0;
  let dropped = 0;
  let owners = new WeakMap<object, Controller>();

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
      rows.shift();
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
    owners = new WeakMap();
    for (const c of bindingControllers()) {
      let owner = c;
      while (owner && owner.vmKind !== 'customElement') owner = owner.parent;
      for (const b of c.bindings ?? []) if (b && typeof b === 'object') owners.set(b, owner);
    }
    return owners.get(binding);
  };

  const componentOf = (controller: Controller) =>
    controller ? { componentId: deps.getInstanceId(controller), componentName: String(controller.definition?.name ?? '') } : {};

  function recordEvent(binding: any, event: any): TimelineRow {
    const detail: Record<string, string> = {};
    const target = describeTarget(binding.target ?? event?.currentTarget);
    if (target) detail.target = target;
    try {
      const handler = deps.unparse?.(binding.ast);
      if (handler) detail.handler = handler;
    } catch {}
    const payload: Record<string, unknown> = {};
    for (const key of EVENT_FIELDS) if (event?.[key] !== undefined) payload[key] = event[key];
    if (event?.target?.value !== undefined) payload['target.value'] = event.target.value;
    if (event?.target?.checked !== undefined) payload['target.checked'] = event.target.checked;
    return push({
      layer: 'events',
      t: deps.now(),
      title: String(event?.type ?? binding.targetEvent ?? 'event'),
      ...componentOf(ownerOf(binding)),
      payload: deps.sanitize(payload),
      detail,
    });
  }

  function recordPublish(ea: any, channel: any, message: unknown): void {
    const isString = typeof channel === 'string';
    if (isString && channel.startsWith(ROUTER_PREFIX)) {
      if (!on.nav) return;
      const msg: any = message ?? {};
      const detail: Record<string, string | number | null> = {};
      if (msg.instructions != null) detail.instructions = String(msg.instructions);
      if (msg.trigger != null) detail.trigger = String(msg.trigger);
      if (msg.id != null) detail.id = msg.id;
      if (msg.error != null) detail.error = errorOf(msg.error);
      push({ layer: 'navigation', t: deps.now(), title: channel.slice(ROUTER_PREFIX.length), payload: deps.sanitize(message), detail });
      return;
    }
    if (!on.bus) return;
    const detail: Record<string, string | number> = isString
      ? { channel, subscribers: ea.eventLookup?.[channel]?.length ?? 0 }
      : { channel: String(channel?.constructor?.name ?? typeof channel) };
    push({ layer: 'event-bus', t: deps.now(), title: String(detail.channel), payload: deps.sanitize(isString ? message : channel), detail });
  }

  const patchEvents = () => {
    for (const c of bindingControllers()) {
      for (const b of c.bindings ?? []) {
        const proto = deps.protoOf(b, 'ListenerBinding') ?? (isEventBinding(b) ? methodOwner(b, 'handleEvent') : undefined);
        if (!proto) continue;
        wrapOnce(proto, 'handleEvent', (orig) => function (this: any, event: any) {
          if (!on.events) return orig.apply(this, arguments as any);
          // Pushed before the handler runs, so rows it causes (a publish) come after it
          const row = recordEvent(this, event);
          try {
            return orig.apply(this, arguments as any);
          } catch (error) {
            row.detail!.error = errorOf(error);
            throw error;
          }
        });
      }
    }
  };

  const patchBus = () => {
    let found = false;
    for (const record of v2Records()) {
      const ea = deps.getByName(record.container, 'IEventAggregator');
      const proto = deps.protoOf(ea, 'EventAggregator') ?? methodOwner(ea, 'publish');
      if (!proto) continue;
      found = true;
      wrapOnce(proto, 'publish', (orig) => function (this: any, channel: any, message: unknown) {
        if (!on.busOrNav) return orig.apply(this, arguments as any);
        recordPublish(this, channel, message);
        return orig.apply(this, arguments as any);
      });
    }
    return found;
  };

  const lifecycleWrapper = (title: 'activate' | 'deactivate') => (orig: (...args: any[]) => any) =>
    function (this: any) {
      if (!on.lifecycle || this.vmKind !== 'customElement') return orig.apply(this, arguments as any);
      const t = deps.now();
      const result = orig.apply(this, arguments as any);
      const end = () => {
        push({ layer: 'lifecycle', t, duration: deps.now() - t, title, ...componentOf(this) });
      };
      if (result && typeof result.then === 'function') result.then(end, end);
      else end();
      return result;
    };

  const patchLifecycle = () => {
    for (const record of v2Records()) {
      const root = record.aurelia.root.controller;
      const proto = deps.protoOf(root, 'Controller') ?? methodOwner(root, 'activate');
      if (!proto) continue;
      wrapOnce(proto, 'activate', lifecycleWrapper('activate'));
      wrapOnce(proto, 'deactivate', lifecycleWrapper('deactivate'));
      return true;
    }
    return false;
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
      if (on.nav) push({ layer: 'navigation', t: deps.now(), title: source, detail: { from, to } });
    };
    for (const method of ['pushState', 'replaceState']) {
      wrapOnce(win.history, method, (orig) => function (this: any) {
        const result = orig.apply(this, arguments as any);
        record(method);
        return result;
      });
    }
    win.addEventListener('popstate', () => record('popstate'), true);
    return true;
  };

  const ensurePatches = (flags: typeof on, version: 1 | 2 | null) => {
    if (version === 2) {
      // Every call: a binding class (click.dispatch) can first appear after the ListenerBinding was patched
      if (flags.events) patchEvents();
      if (flags.busOrNav && !patched.bus) patched.bus = patchBus();
      if (flags.lifecycle && !patched.lifecycle) patched.lifecycle = patchLifecycle();
    } else if (version === 1 && flags.nav && !patched.nav) {
      patched.nav = patchHistory();
    }
  };

  const flagsFor = (cfg: TimelineConfig) => {
    const has = (layer: TimelineLayer) => cfg.recording && cfg.layers.includes(layer);
    const flags = { events: has('events'), bus: has('event-bus'), lifecycle: has('lifecycle'), nav: has('navigation'), busOrNav: false };
    flags.busOrNav = flags.bus || flags.nav;
    return flags;
  };

  return {
    configure(cfg) {
      try {
        const version = versionOf();
        const next: TimelineConfig = { ...config };
        if (cfg && typeof cfg.recording === 'boolean') next.recording = cfg.recording;
        if (cfg?.bufferSize !== undefined) next.bufferSize = clampBuffer(cfg.bufferSize, config.bufferSize);
        if (Array.isArray(cfg?.layers)) next.layers = ALL_LAYERS.filter((layer) => cfg.layers!.includes(layer));
        if (version === 1) next.layers = next.layers.filter((layer) => layer === 'navigation');
        const flags = flagsFor(next);
        ensurePatches(flags, version);
        config = next;
        Object.assign(on, flags);
        trim();
        return { ...config, layers: [...config.layers] };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },
    get(sinceSeq) {
      try {
        const since = Number(sinceSeq) || 0;
        return { rows: rows.filter((row) => row.seq > since), dropped, config: { ...config, layers: [...config.layers] } };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },
    clear() {
      rows = [];
      dropped = 0;
      return true;
    },
    onTreeChanged() {
      try {
        ensurePatches(on, versionOf());
      } catch {}
    },
  };
}
