import type { HookCallError, RecentUpdate, UpdateCause, UpdateCountsPayload, UpdateFlash, UpdateHighlightStatus } from '../shared/types';
import type { BindingOwners } from './binding-owners';
import { ACCENT, LABEL_CSS, closedRoot, controllerRect, openModals, raise } from './overlay';
import { methodOwner, wrapOnce } from './patch';
import { bindingHosts } from './tree';
import type { Profiler } from './profiler';
import type { PerformanceTrack } from './performance-track';
import { HIDDEN, namesSecret } from '../shared/hide-secrets';
import { componentName, isV1Observable } from './v1';
import { previewValue } from '../shared/value-preview';
import { createV1BindingOwners } from './v1-bindings';
import { fromEntries, isObject, isString, levelsOf, maxOf, minOf, ownDesc, valuesOf } from './natives';

type Controller = any;

const withCause = <T extends object>(update: T, cause: UpdateCause | undefined): T => (cause ? { ...update, cause } : update);

export interface UpdateHighlighterDeps {
  owners: Pick<BindingOwners, 'index' | 'ownerOf' | 'componentOf'>;
  getRoots: () => Controller[];
  getV1Roots?: () => Controller[];
  getInstanceId: (controller: Controller) => string;
  /** The cause held at a write */
  cause?: () => UpdateCause | undefined;
  emit: (kind: 'update-counts', payload: UpdateCountsPayload) => void;
  raf: (fn: () => void) => number;
  cancelRaf: (handle: number) => void;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: any) => void;
  isV1: () => boolean;
  rectOf?: (controller: Controller) => DOMRect | null;
  /** Wall clock for recent updates (the Timeline clock); defaults to now */
  stamp?: () => number;
  unparse?: (ast: unknown) => string | undefined;
  isLive?: (componentId: string) => boolean;
  doc?: Document;
  track?: Pick<PerformanceTrack, 'on' | 'now' | 'span'>;
  /** The Hide values pattern */
  secret?: () => RegExp | null;
}

const LIFETIME = 600;
// shortcut: busy pages lose flashes beyond the cap (counts stay exact); raise it if users miss boxes
const MAX_BOXES = 50;
const HOT = 3;
const HOTTER = 10;
const LABEL_MIN_WIDTH = 40;
const LABEL_MIN_HEIGHT = 20;
const ACTIVATED = 2;
const RECENT_MAX = 20;
const EXPRESSION_MAX = 120;
const HELD_STRING_MAX = 200;
const VALUE_MAX = 60;
const TRACK_WRITES = 10;
// no value: a write without an argument (let, or an attribute interpolation whose result cannot be read), or no earlier write of the binding
const NONE = Symbol();
// primitives as they are, objects and functions weakly, so a write copies nothing; { text } is a text that shows without quotes
type Held = unknown;

const hold = (value: unknown): Held =>
  isString(value) ? value.slice(0, HELD_STRING_MAX) : isObject(value) ? { ref: new WeakRef(value as object) } : value;

/** What an object or element holds under a key, or what a text node says, without running a getter of the app. Of an element the attribute comes first, or the property */
export const resultOf = (target: any, key: string, property?: boolean): unknown => {
  if (!ownDesc(target, key)) {
    if (target.nodeType === 3) return target.data;
    // a web component's properties are the app's
    if (target.nodeType === 1) return (property && key in target ? null : target.getAttribute(key)) ?? (target.localName.includes('-') ? NONE : target[key]);
  }
  for (const level of levelsOf(target)) {
    const desc = ownDesc(level, key);
    if (!desc) continue;
    const get: any = desc.get;
    if (!get) return level !== target && desc.value === undefined ? NONE : desc.value;
    // Aurelia 2: getObserver() itself would make a missing observer; one with handleChange would run a getter of the app
    const observer = get.getObserver && target.$observers?.[key];
    if (observer && !observer.handleChange) return observer.getValue();
    // Aurelia 1: an observer that would run a getter of the app has no currentValue
    const v1 = target.__observers__?.[key];
    return v1 && 'currentValue' in v1 ? v1.currentValue : isV1Observable(level, key, get) ? resultOf(target, `_${key}`) : NONE;
  }
  return NONE;
};

/** What the target holds before the first write of a binding; NONE where that is not sure */
const heldBefore = ({ target = {}, targetProperty, targetAttribute, sourceExpression, value }: any, written: unknown): Held => {
  const valued = written !== NONE;
  // an Aurelia 1 interpolation keeps the text of its part, without the text around it; a binding of one class or style names no property
  const held = sourceExpression && isString(value) ? value : targetAttribute ? NONE : resultOf(target, targetProperty, valued);
  // a part of an Aurelia 1 interpolation has neither target nor property
  const inPage = target.nodeType || !targetProperty;
  // after typing into a two-way field the target holds the new value already, "5" for 5; otherwise the old text reads like the new value.
  // The text of an object says nothing, and comparing it would run code of the app
  if (held === written || (inPage && isString(held) && valued && !isString(written))) return held && !isObject(written) && held != written ? { text: hold(held) } : NONE;
  return !inPage || isString(held) || (typeof held === typeof written && typeof held !== 'object') ? hold(held) : NONE;
};

const alive = (held: any): unknown => (isObject(held) ? (held.text ?? held.ref.deref()) : held);

const preview = (held: Held): string => {
  const value = alive(held);
  const text = (held as any)?.text ?? (value === undefined && held !== undefined ? '(gone)' : previewValue(value));
  return text.length > VALUE_MAX ? `${text.slice(0, VALUE_MAX - 1)}…` : text;
};

/** An old value that is gone or the written one is left out; includes() finds NaN and takes 0 and -0 as one */
const changeOf = (value: Held, previous: Held): { value?: string; previous?: string } => {
  if (value === NONE) return {};
  const text = preview(value);
  const old = alive(previous);
  return previous === NONE || (old === undefined && previous !== old) || (previous as any)?.text === text || [alive(value)].includes(old) ? { value: text } : { value: text, previous: preview(previous) };
};

/** The preview of what a property holds, or of a path below it; undefined where only a getter of the app could tell */
export const valueText = (object: unknown, path: string): string | undefined =>
  changeOf(hold(path.split('.').reduce((held, key) => (isObject(held) ? resultOf(held, key) : NONE), object)), NONE).value;

export const UPDATES_CSS = `.box{border:2px solid ${ACCENT};animation:au-fade ${LIFETIME}ms linear forwards}
.label{position:absolute;left:0;top:0;max-width:100%;padding:0 4px}
.hot{border-width:3px}
.hotter{border-width:4px;background:${ACCENT}1f}
@keyframes au-fade{0%,50%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){.box{animation:none}}
${LABEL_CSS}`;

interface Entry {
  id: string;
  t: number;
  ref: { deref(): any };
  cause?: UpdateCause;
  value: Held;
  previous: Held;
}

interface Box extends Omit<UpdateFlash, 'className'> {
  el: HTMLElement;
  expires: number;
  /** Updates since the box appeared; sets the outline strength */
  hits: number;
}

const strengthOf = (hits: number) => (hits >= HOTTER ? 'box hotter' : hits >= HOT ? 'box hot' : 'box');

// if.bind / repeat.for write a template controller's value, which renders or removes views (activation), not an update
const feedsTemplateController = (binding: any): boolean => {
  const target = binding.target?.$controller;
  return target?.vmKind === 'customAttribute' && !!target.definition?.isTemplateController;
};

// The one gate every patched updateTarget checks; null while no highlighter is enabled
let record: ((binding: object, value: unknown, entry?: Entry) => Entry | undefined) | null = null;
// Second gate: set only while the profiler records
let profiling: Pick<Profiler, 'begin' | 'update'> | null = null;
// write time per component in the frame, summed while both run
const spent = new Map<string, number>();

const wrapUpdateTarget = (orig: (...args: any[]) => any) =>
  function (this: object) {
    let entry: Entry | undefined;
    if (record) {
      try {
        entry = record(this, arguments.length ? arguments[0] : NONE);
      } catch {
        // a devtools failure must never break the page's DOM write
      }
    }
    const reads = entry && !arguments.length && (this as any).partBindings;
    const p = profiling;
    if (!p && !reads) return orig.apply(this, arguments as any);
    const start = p?.begin();
    try {
      return orig.apply(this, arguments as any);
    } finally {
      try {
        const ms = p?.update(this, start!);
        if (ms && entry) spent.set(entry.id, (spent.get(entry.id) ?? 0) + ms);
        if (reads) record?.(this, resultOf((this as any).target, (this as any).targetProperty), entry);
      } catch {}
    }
  };

export function createUpdateHighlighter(deps: UpdateHighlighterDeps) {
  const { owners, getInstanceId, emit, now, isV1 } = deps;
  const rectOf = deps.rectOf ?? controllerRect;
  const doc = () => deps.doc ?? document;
  const counts = new Map<string, number>();
  const dirty = new Map<string, Controller>();
  // updates per component since the last drawn frame
  const fresh = new Map<string, number>();
  const boxes = new Map<string, Box>();
  const recent = new Map<string, Entry[]>();
  let lastCause: UpdateCause | undefined;
  let causedAt = 0;
  let lastValues = new WeakMap<object, Held>();
  const refOf = (binding: object) => new WeakRef(binding);
  const liveOf = (id: string) => (recent.get(id) ?? []).flatMap(({ t, ref, cause, value, previous }) => {
    const binding = ref.deref();
    return binding ? [{ t, binding, cause, value, previous }] : [];
  });
  const v1Owners = createV1BindingOwners();
  let v1 = false;
  // one re-index per recording for bindings the index missed
  let reindexed = false;
  // plain repeat rows add bindings without a tree change: a miss walks at once, at most once per task, and a binding still unknown after a walk never again.
  // A first write into a view not yet in the document waits for the tree change that view brings
  let misses = new WeakSet<object>();
  let walkedThisTask = false;
  const stamp = deps.stamp ?? now;
  let enabled = false;
  let outline = true;
  let rootCtor: unknown = undefined;
  let frame = 0;
  let sweepTimer: unknown = null;
  let host: HTMLElement | null = null;
  let root: ShadowRoot | null = null;
  // modal dialogs open at the last draw
  let below = new WeakSet<Element>();

  function componentToCount(binding: object): Controller | null {
    if (v1) {
      // View.attached runs after bind, so first-render writes of a view shown again are skipped as on v2
      const holder = v1Owners.holderOf(binding) ?? ((binding as any).target?.isConnected ? holderAfterMiss(binding) : undefined);
      return holder?.owner.isAttached && holder.view.isAttached ? holder.owner : null;
    }
    if (feedsTemplateController(binding)) return null;
    const owner = owners.ownerOf(binding, rootCtor);
    return owner?.state === ACTIVATED ? owners.componentOf(owner) : null;
  }

  function holderAfterMiss(binding: object) {
    if (walkedThisTask || misses.has(binding)) return undefined;
    walkedThisTask = true;
    deps.setTimeout(() => (walkedThisTask = false), 0);
    v1Owners.index(deps.getV1Roots?.() ?? []);
    const holder = v1Owners.holderOf(binding);
    if (!holder) misses.add(binding);
    return holder;
  }

  /** With an entry: its write is done and "written" is what it left */
  function onUpdate(binding: object, written: unknown, entry?: Entry): Entry | undefined {
    if (entry) return keepValue(binding, written, entry);
    const component = componentToCount(binding);
    if (!component) return;
    const id = getInstanceId(component);
    counts.set(id, (counts.get(id) ?? 0) + 1);
    const ring = recent.get(id) ?? recent.set(id, []).get(id)!;
    const cause = deps.cause?.();
    // one time per cause, so the inspector shows its updates as one group
    if (!cause || cause !== lastCause) causedAt = stamp();
    lastCause = cause;
    const added = keepValue(binding, written, { id, t: causedAt, ref: refOf(binding), cause, value: NONE, previous: lastValues.has(binding) ? NONE : heldBefore(binding, written) });
    ring.push(added);
    if (ring.length > RECENT_MAX) ring.shift();
    dirty.set(id, component);
    fresh.set(id, (fresh.get(id) ?? 0) + 1);
    if (!frame) frame = deps.raf(draw);
    return added;
  }

  function keepValue(binding: object, written: unknown, entry: Entry): Entry {
    if (written !== NONE) {
      if (lastValues.has(binding)) entry.previous = lastValues.get(binding);
      lastValues.set(binding, (entry.value = hold(written)));
    }
    return entry;
  }

  // ownerOf finds an unindexed binding's owner by itself, so added controllers skip the index
  function bindingsToPatch(added?: Controller[]): Iterable<object> {
    if (v1) {
      misses = new WeakSet();
      return v1Owners.index(deps.getV1Roots?.() ?? []);
    }
    if (added) return [...bindingHosts(added)].flatMap((c) => (c.bindings ?? []).filter((b: unknown) => b && typeof b === 'object'));
    const roots = deps.getRoots();
    rootCtor = roots[0]?.constructor;
    return owners.index(roots);
  }

  function patch(added?: Controller[]): boolean {
    v1 = isV1();
    let found = false;
    for (const binding of bindingsToPatch(added)) {
      const proto = methodOwner(binding, 'updateTarget');
      if (!proto) continue;
      wrapOnce(proto, 'updateTarget', wrapUpdateTarget);
      found = true;
    }
    return found;
  }

  function ensureHost(): ShadowRoot {
    if (host?.isConnected && root) return root;
    host = doc().createElement('au-devtools-updates');
    host.setAttribute('style', 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483646');
    root = closedRoot(host, UPDATES_CSS);
    doc().documentElement.appendChild(host);
    return root;
  }

  function raiseOverModals(): void {
    if (!host?.isConnected) return;
    const modals = openModals(host, doc());
    if (!host.popover || modals.some((modal) => !below.has(modal))) raise(host);
    below = new WeakSet(modals);
  }

  function visible(rect: DOMRect | null): rect is DOMRect {
    if (!rect || rect.width <= 0 || rect.height <= 0) return false;
    const win = doc().defaultView;
    const vw = win?.innerWidth ?? Infinity;
    const vh = win?.innerHeight ?? Infinity;
    return rect.right >= 0 && rect.bottom >= 0 && rect.left <= vw && rect.top <= vh;
  }

  // A new element per refresh restarts the fade animation
  function drawBox(id: string, component: Controller, rect: DOMRect, count: number): void {
    const shadow = ensureHost();
    const name = componentName(component);
    const live = boxes.get(id);
    const hits = (live && live.expires > now() ? live.hits : 0) + (fresh.get(id) ?? 0);
    const el = doc().createElement('div');
    el.className = strengthOf(hits);
    el.setAttribute('style', `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`);
    if (rect.width >= LABEL_MIN_WIDTH && rect.height >= LABEL_MIN_HEIGHT) {
      const label = doc().createElement('div');
      label.className = 'label';
      const nameEl = doc().createElement('span');
      nameEl.className = 'name';
      nameEl.textContent = name;
      const ms = spent.get(id);
      label.append(nameEl, ` ×${count}${ms === undefined || ms < 0.05 ? '' : ` · ${ms.toFixed(1)} ms`}`);
      el.append(label);
    }
    live?.el.remove();
    shadow.append(el);
    const r = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    boxes.set(id, { componentId: id, name, count, rect: r, el, expires: now() + LIFETIME, hits });
  }

  function draw(): void {
    frame = 0;
    const changed = [...dirty];
    dirty.clear();
    if (!changed.length) return;
    emit('update-counts', {
      counts: fromEntries(changed.map(([id]) => [id, counts.get(id) ?? 0])),
      last: fromEntries(changed.flatMap(([id]) => {
        const newest = liveOf(id).at(-1);
        return newest ? [[id, withCause({ ...describe(newest.binding), ...changeOf(newest.value, newest.previous) }, newest.cause)]] : [];
      })),
    });
    if (outline) {
      changed.sort(([a], [b]) => (counts.get(b) ?? 0) - (counts.get(a) ?? 0));
      for (const [id, component] of changed.slice(0, MAX_BOXES)) {
        const rect = rectOf(component);
        if (visible(rect)) drawBox(id, component, rect, counts.get(id) ?? 0);
      }
      raiseOverModals();
      scheduleSweep();
    }
    if (deps.track?.on) trackUpdates(deps.track, changed);
    fresh.clear();
    spent.clear();
  }

  function trackUpdates(track: NonNullable<UpdateHighlighterDeps['track']>, changed: [string, Controller][]): void {
    const t = track.now();
    const secret = deps.secret?.();
    for (const [id, component] of changed) {
      const n = fresh.get(id)!;
      const name = componentName(component);
      const writes = liveOf(id).slice(-n).slice(-TRACK_WRITES);
      const properties: Record<string, string> = { component: name, id };
      const cause = writes.at(-1)?.cause;
      if (cause) properties.cause = cause.label;
      // numbered, so a binding that wrote twice keeps both rows; changeOf gives value first, previous second
      writes.forEach(({ binding, value, previous }, i) => {
        const { expression, target } = describe(binding);
        properties[`${i + 1}. ${expression} in ${target}`] = secret && (expression.endsWith('…') || namesSecret(`${expression} ${target}`, secret)) ? HIDDEN : valuesOf(changeOf(value, previous)).reverse().join(' → ');
      });
      const label = `${name} ×${n}`;
      track.span('Updates', label, t, t, { color: 'tertiary', tooltip: label, properties });
    }
  }

  function describeTarget(binding: any): string {
    // An Aurelia 1 interpolation part writes through its parent binding
    const source = binding.target ? binding : (binding.parent ?? binding);
    const target = source.target;
    if (target?.nodeType === 3) return 'text';
    // the view-model of an Aurelia 1 child does not name its controller
    const child = target?.$controller ?? v1Owners.holderOf(binding)?.child;
    if (child) return `${componentName(child)}.${source.targetProperty}`;
    if (target?.nodeType === 1) return `${String(target.tagName).toLowerCase()}.${source.targetProperty ?? source.targetAttribute ?? 'attribute'}`;
    return source.targetProperty ?? '?';
  }

  function describeExpression(binding: any): string {
    try {
      const text = binding.ast ? deps.unparse?.(binding.ast) : binding.sourceExpression?.toString();
      if (!text) return '?';
      return text.length > EXPRESSION_MAX ? `${text.slice(0, EXPRESSION_MAX - 1)}…` : text;
    } catch {
      return '?';
    }
  }

  function describe(binding: any): Omit<RecentUpdate, 't'> {
    return { target: describeTarget(binding), expression: describeExpression(binding) };
  }

  function scheduleSweep(): void {
    if (sweepTimer !== null) deps.clearTimeout(sweepTimer);
    sweepTimer = null;
    if (!boxes.size) return;
    const next = minOf(...[...boxes.values()].map((b) => b.expires));
    sweepTimer = deps.setTimeout(sweep, maxOf(0, next - now()));
  }

  function sweep(): void {
    sweepTimer = null;
    const t = now();
    for (const [id, box] of boxes) {
      if (box.expires > t) continue;
      box.el.remove();
      boxes.delete(id);
    }
    scheduleSweep();
  }

  function removeBoxes(): void {
    if (sweepTimer !== null) deps.clearTimeout(sweepTimer);
    sweepTimer = null;
    host?.remove();
    host = root = null;
    boxes.clear();
  }

  function disable(): void {
    enabled = false;
    if (record === onUpdate) record = null;
    spent.clear();
    if (frame) deps.cancelRaf(frame);
    frame = 0;
    removeBoxes();
    counts.clear();
    recent.clear();
    lastValues = new WeakMap();
    dirty.clear();
    fresh.clear();
  }

  // An older panel calls with one argument and keeps the outline
  function enable(on: boolean, drawOutline = true): UpdateHighlightStatus {
    if (!on) {
      disable();
      return { enabled: false, status: 'ok' };
    }
    outline = drawOutline !== false;
    if (!outline) removeBoxes();
    enabled = true;
    record = onUpdate;
    return { enabled: true, status: patch() ? 'ok' : 'pending' };
  }

  return {
    enable,
    tracking: () => enabled,
    counts: (): Record<string, number> => fromEntries(counts),
    /** The counts only; what the bindings wrote stays */
    clearCounts: () => counts.clear(),
    clear(): true {
      counts.clear();
      recent.clear();
      lastValues = new WeakMap();
      dirty.clear();
      return true;
    },
    drop(ids: string[]): void {
      ids.forEach((id) => {
        counts.delete(id);
        recent.delete(id);
      });
    },
    recent(componentId: string): RecentUpdate[] | HookCallError {
      if (deps.isLive && !deps.isLive(componentId)) return { error: 'gone' };
      return liveOf(componentId).map(({ t, binding, cause, value, previous }) => withCause({ t, ...describe(binding), ...changeOf(value, previous) }, cause)).reverse();
    },
    flashes: (): UpdateFlash[] => [...boxes.values()].map(({ componentId, name, count, rect, el }) => ({ componentId, name, count, rect, className: el.className })),
    onTreeChanged(added?: Controller[]): void {
      if (enabled || profiling) patch(added);
    },
    /** Starts (or with null stops) timing every updateTarget for the profiler. */
    profile(profiler: Pick<Profiler, 'begin' | 'update'> | null): void {
      profiling = profiler;
      reindexed = false;
      if (profiler) patch();
    },
    /** For the profiler at stop: the target is left out when unknown, and a failing read never breaks the stop. */
    describeBinding(binding: object): { expression: string; target?: string } {
      let target = '?';
      try {
        target = describeTarget(binding);
      } catch {}
      const expression = describeExpression(binding);
      return target === '?' ? { expression } : { expression, target };
    },
    ownerComponent: (binding: object): Controller | null => {
      if (isV1()) {
        if (!v1Owners.holderOf(binding) && !reindexed) {
          reindexed = true;
          v1Owners.index(deps.getV1Roots?.() ?? []);
        }
        return v1Owners.holderOf(binding)?.owner ?? null;
      }
      const owner = owners.ownerOf(binding, rootCtor);
      return owner ? owners.componentOf(owner) : null;
    },
    onDevtoolsClosed(): void {
      enable(false);
    },
    /** Test seam: the closed shadow root is otherwise unreachable. */
    root: () => root,
  };
}
