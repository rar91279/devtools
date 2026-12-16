import type { CreationKind, CreationRecording, CreationStack } from '../shared/types';
import { parseStack } from '../shared/stack';
import type { AppRecord } from './apps';
import { registeredInstance } from './di';
import { trimStack } from './origins';
import { methodOwner } from './patch';
import { eventAggregatorOf, v1Instance, v1Records } from './v1';
import { createPatches } from './vm-hooks';

export const CREATION_RATE = 1;
export const MAX_CREATION_STACKS = 2000;
export const MAX_CREATION_SAMPLES = 20_000;
const MAX_FRAMES = 32;
const KINDS: CreationKind[] = ['component', 'view', 'binding', 'subscription'];

export interface CreationDeps {
  records: () => AppRecord[];
  stack?: () => string | undefined;
}

// the hook's own frames come first and are trimmed, so V8 is asked for a few more than are kept
function deepStack(): string | undefined {
  const v8 = Error as ErrorConstructor & { stackTraceLimit: number };
  const limit = v8.stackTraceLimit;
  v8.stackTraceLimit = MAX_FRAMES + 8;
  try {
    return new Error().stack;
  } finally {
    v8.stackTraceLimit = limit;
  }
}

const isV1Locator = (value: any): boolean => typeof value.getObserver === 'function' && typeof value.getArrayObserver === 'function';

/** Where Aurelia creates components, views, bindings and subscriptions: every creation counted and kept with its stack while recording, up to the limits. */
export function createCreations(deps: CreationDeps) {
  const stackOf = deps.stack ?? deepStack;
  const ownUrl = parseStack(new Error().stack)[0]?.site?.url;
  const patches = createPatches();
  let on = false;
  let totals: Record<CreationKind, number> = { component: 0, view: 0, binding: 0, subscription: 0 };
  let stacks = new Map<string, CreationStack>();
  let sampled = 0;
  let capped = false;
  let unavailable: CreationKind[] = [];

  const hit = (kind: CreationKind, n = 1): void => {
    const before = totals[kind];
    totals[kind] = before + n;
    const samples = Math.ceil(totals[kind] / CREATION_RATE) - Math.ceil(before / CREATION_RATE);
    if (!samples || capped) return;
    const stack = trimStack(stackOf(), ownUrl, MAX_FRAMES);
    const key = `${kind}\n${stack}`;
    const known = stacks.get(key);
    if ((!known && stacks.size >= MAX_CREATION_STACKS) || sampled + samples > MAX_CREATION_SAMPLES) {
      capped = true;
      return;
    }
    if (known) known.count += samples;
    else stacks.set(key, { kind, stack, count: samples });
    sampled += samples;
  };

  const count = (target: any, key: string, kind: CreationKind, found: Set<CreationKind>): void => {
    if (typeof target?.[key] !== 'function') return;
    found.add(kind);
    patches.wrap(target, key, (orig, self, args) => (hit(kind), orig.apply(self, args)));
  };

  /** A subscribe that answers false added nothing */
  const countAdded = (target: any, key: string, found: Set<CreationKind>): void => {
    if (typeof target?.[key] !== 'function') return;
    found.add('subscription');
    patches.wrap(target, key, (orig, self, args) => {
      const added = orig.apply(self, args);
      if (added !== false) hit('subscription');
      return added;
    });
  };

  const patchV2 = (record: AppRecord, found: Set<CreationKind>): void => {
    const root = record.aurelia?.root?.controller;
    const type = root?.constructor;
    if (!type) return;
    for (const key of ['$el', '$attr']) if (Object.prototype.hasOwnProperty.call(type, key)) count(type, key, 'component', found);
    if (Object.prototype.hasOwnProperty.call(type, '$view')) count(type, '$view', 'view', found);
    count(methodOwner(root, 'addBinding'), 'addBinding', 'binding', found);
    const locator: any = registeredInstance(root.container ?? record.container, 'IObserverLocator');
    try {
      const subs = locator?.getObserver({ value: 0 }, 'value')?.subs;
      countAdded(methodOwner(subs, 'add'), 'add', found);
    } catch {}
  };

  const patchV1 = (record: AppRecord, found: Set<CreationKind>): void => {
    const root = record.aurelia.root;
    count(methodOwner(root.behavior, 'create'), 'create', 'component', found);
    // aurelia-templating creates a view's bindings inside ViewFactory.create, so they share the view's stack
    const factory = methodOwner(root.view?.viewFactory, 'create');
    if (factory) {
      found.add('view').add('binding');
      patches.wrap(factory, 'create', (orig, self, args) => {
        hit('view');
        const view = orig.apply(self, args);
        const bindings = view?.bindings?.length;
        if (bindings) hit('binding', bindings);
        return view;
      });
    }
    const locator = v1Instance(record.container ?? root.container, isV1Locator);
    if (!locator) return;
    // subscriberCollection() gives each observer class its own addSubscriber; these are the classes bindings observe most
    const observers = [
      () => locator.getObserver({ value: 0 }, 'value'),
      () => locator.getArrayObserver([]),
      () => locator.getMapObserver?.(new Map()),
      () => locator.getSetObserver?.(new Set()),
      () => locator.getObserver(record.host?.ownerDocument?.createElement('input'), 'value'),
    ];
    for (const create of observers) {
      try {
        const observer = create();
        countAdded(methodOwner(observer, 'addSubscriber'), 'addSubscriber', found);
      } catch {}
    }
  };

  const start = (): CreationRecording => {
    patches.restore();
    totals = { component: 0, view: 0, binding: 0, subscription: 0 };
    stacks = new Map();
    sampled = 0;
    capped = false;
    const found = new Set<CreationKind>();
    const records = deps.records();
    for (const record of records) {
      if (record.version === 2) patchV2(record, found);
      const ea = eventAggregatorOf(record, registeredInstance);
      countAdded(methodOwner(ea, 'subscribe'), 'subscribe', found);
    }
    for (const record of v1Records(records)) patchV1(record, found);
    unavailable = KINDS.filter((kind) => !found.has(kind));
    on = true;
    return get(false);
  };

  const stop = (): CreationRecording => {
    patches.restore();
    on = false;
    return get();
  };

  const get = (full = true): CreationRecording => ({
    on,
    rate: CREATION_RATE,
    totals: { ...totals },
    sampled,
    stacks: full ? [...stacks.values()] : [],
    capped,
    unavailable,
  });

  return { start, stop, get };
}
