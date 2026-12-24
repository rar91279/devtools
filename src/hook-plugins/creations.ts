import type { CreationKind, CreationRecording, CreationStack } from '../shared/types';
import type { AppRecord } from '../hook/apps';
import type { registeredInstance } from '../hook/di';
import type { callerStack } from '../hook/origins';
import { methodOwner } from '../hook/patch';
import type { eventAggregatorOf, v1Instance, v1Records } from '../hook/v1';
import type { createPatches, Patches } from '../hook/vm-hooks';
import { isFunction } from '../hook/natives';

export const CREATION_RATE = 1;
export const MAX_CREATION_STACKS = 2000;
export const MAX_CREATION_SAMPLES = 20_000;
const MAX_FRAMES = 32;
const KINDS: CreationKind[] = ['component', 'view', 'binding', 'subscription'];

/** The hook's own helpers, handed over by pluginKit() so they are not bundled twice */
export interface CreationKit {
  appRecords: () => AppRecord[];
  callerStack: typeof callerStack;
  createPatches: typeof createPatches;
  eventAggregatorOf: typeof eventAggregatorOf;
  registeredInstance: typeof registeredInstance;
  v1Instance: typeof v1Instance;
  v1Records: typeof v1Records;
}

const isV1Locator = (value: any): boolean => isFunction(value.getObserver) && isFunction(value.getArrayObserver);

/** Where Aurelia creates components, views, bindings and subscriptions: every creation counted and kept with its stack while recording, up to the limits. */
export function creationTools({ appRecords, callerStack, createPatches, eventAggregatorOf, registeredInstance, v1Instance, v1Records }: CreationKit) {
  let patches: Patches | undefined;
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
    const stack = callerStack(MAX_FRAMES);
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
    if (!isFunction(target?.[key])) return;
    found.add(kind);
    patches!.wrap(target, key, (orig, self, args) => (hit(kind), orig.apply(self, args)));
  };

  /** A subscribe that answers false added nothing */
  const countAdded = (target: any, key: string, found: Set<CreationKind>): void => {
    if (!isFunction(target?.[key])) return;
    found.add('subscription');
    patches!.wrap(target, key, (orig, self, args) => {
      const added = orig.apply(self, args);
      if (added !== false) hit('subscription');
      return added;
    });
  };

  const patchV2 = (record: AppRecord, found: Set<CreationKind>): void => {
    const root = record.aurelia?.root?.controller;
    const type = root?.constructor;
    if (!type) return;
    for (const key of ['$el', '$attr']) if (Object.hasOwn(type, key)) count(type, key, 'component', found);
    if (Object.hasOwn(type, '$view')) count(type, '$view', 'view', found);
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
      patches!.wrap(factory, 'create', (orig, self, args) => {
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

  const startCreations = (): CreationRecording => {
    patches?.restore();
    patches = createPatches();
    totals = { component: 0, view: 0, binding: 0, subscription: 0 };
    stacks = new Map();
    sampled = 0;
    capped = false;
    const found = new Set<CreationKind>();
    const records = appRecords();
    for (const record of records) {
      if (record.version === 2) patchV2(record, found);
      const ea = eventAggregatorOf(record, registeredInstance);
      countAdded(methodOwner(ea, 'subscribe'), 'subscribe', found);
    }
    for (const record of v1Records(records)) patchV1(record, found);
    unavailable = KINDS.filter((kind) => !found.has(kind));
    on = true;
    return getCreations(false);
  };

  const stopCreations = (): CreationRecording => {
    patches?.restore();
    on = false;
    return getCreations();
  };

  const getCreations = (full = true): CreationRecording => ({
    on,
    rate: CREATION_RATE,
    totals: { ...totals },
    sampled,
    stacks: full ? [...stacks.values()] : [],
    capped,
    unavailable,
  });

  return { startCreations, stopCreations, getCreations };
}
