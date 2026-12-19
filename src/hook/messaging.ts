import type { DispatchSignalResult, HookCallError, MessagingAggregator, MessagingApp, MessagingChannel, MessagingGroup, MessagingListener, MessagingListeners, MessagingName, MessagingPart, MessagingSnapshot, SourceSite } from '../shared/types';
import type { AppRecord } from './apps';
import type { BindingOwners } from './binding-owners';
import type { MessageLog } from './message-log';
import type { OriginCapture } from './origins';
import type { OwnInstance } from './services';
import { componentName, eventAggregatorOf as findEventAggregator, handlerCallback, handlerType, signalerOf as findSignaler, v1BindingOwners, v1SignalKind } from './v1';
import { errorText } from './error-text';
import { isArray } from './natives';

export interface MessagingDeps {
  getByName: (container: any, name: string) => any;
  unparse: (ast: unknown) => string | undefined;
  owners: BindingOwners;
  getInstanceId: (controller: any) => string;
  log?: MessageLog;
  origins?: OriginCapture;
  /** Event aggregators already held by component containers, never resolved or created */
  childAggregators?: () => OwnInstance[];
  childAggregator?: (containerId: string) => object | null;
}

type Obj = Record<string, any>;
type ListResult = { root: unknown[]; opaque: boolean } | HookCallError;

const errorOf = (error: unknown): HookCallError => ({ error: errorText(error) });
const byName = (a: MessagingName, b: MessagingName) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
// Aurelia 1's router publishes router:navigation:*; the extension's own router tap subscribes to it, as to au:router:* on v2
const isFramework = (name: string) => name.startsWith('au:') || name.startsWith('i18n:') || name.startsWith('router:navigation:');
const isOpaque = (name: string) => name.startsWith('au:router:') || name.startsWith('router:navigation:');
const typeName = (type: any): string => type?.name || 'anonymous';

type Stats = Map<string, { published: number; lastT: number }>;

// Names published since recording started but never subscribed to get a row with count 0
function withStats<T extends MessagingName>(items: T[], stats: Stats, group: 'channel' | 'type', make: (name: string) => T): T[] {
  const byName = new Map(items.map((item) => [item.name, item]));
  for (const [key, stat] of stats) {
    if (!key.startsWith(`${group}:`)) continue;
    const name = key.slice(group.length + 1);
    byName.set(name, { ...(byName.get(name) ?? make(name)), published: stat.published, lastT: stat.lastT });
  }
  return [...byName.values()];
}

// Classes are renamed in production builds; only the DI interface names and public fields are stable
const eventAggregatorOf = (record: AppRecord, deps: MessagingDeps): Obj | undefined => findEventAggregator(record, deps.getByName);
const signalerOf = (record: AppRecord, deps: MessagingDeps): Obj | undefined => findSignaler(record, deps.getByName);
const sizeOf = (list: any): number => list?.size ?? list?.length ?? 0;

function part<T>(read: () => T[] | null | 'unavailable'): MessagingPart<T> {
  try {
    return read();
  } catch (error) {
    return errorOf(error);
  }
}

const GONE_AGGREGATOR = 'This event aggregator is no longer there.';

function aggregatorParts(ea: Obj | undefined, eaError: HookCallError | undefined, stats: Stats): Pick<MessagingApp, 'channels' | 'types'> {
  const eaPart = <T>(read: (instance: Obj) => T[] | 'unavailable'): MessagingPart<T> => eaError ?? (ea ? part(() => read(ea)) : null);
  return {
    channels: eaPart((instance) => {
      const lookup = instance.eventLookup;
      if (!lookup || typeof lookup !== 'object') return 'unavailable';
      const channel = (name: string): MessagingChannel => ({ name, count: lookup[name]?.length ?? 0, framework: isFramework(name), opaque: isOpaque(name) });
      return withStats(Object.keys(lookup).map(channel), stats, 'channel', channel).sort(byName);
    }),
    types: eaPart((instance) => {
      const handlers = instance.messageHandlers;
      if (!isArray(handlers)) return 'unavailable';
      const counts = new Map<string, number>();
      for (const handler of handlers) counts.set(typeName(handlerType(handler)), (counts.get(typeName(handlerType(handler))) ?? 0) + 1);
      const types = [...counts].map(([name, count]): MessagingName => ({ name, count }));
      return withStats(types, stats, 'type', (name) => ({ name, count: 0 })).sort(byName);
    }),
  };
}

function readApp(record: AppRecord, appIndex: number, deps: MessagingDeps, children: OwnInstance[]): MessagingApp {
  let ea: Obj | undefined;
  let eaError: HookCallError | undefined;
  try {
    ea = eventAggregatorOf(record, deps);
  } catch (error) {
    eaError = errorOf(error);
  }
  const app: MessagingApp = {
    appIndex,
    version: record.version,
    ...aggregatorParts(ea, eaError, deps.log?.statsFor(appIndex) ?? new Map()),
    signals: part(() => {
      const signaler = signalerOf(record, deps);
      if (!signaler) return null;
      const signals = signaler.signals;
      if (!signals || typeof signals !== 'object') return 'unavailable';
      return Object.keys(signals).map((name) => ({ name, count: sizeOf(signals[name]) })).sort(byName);
    }),
  };
  const aggregators = children
    .filter((child) => child.appIndex === appIndex && child.instance !== ea)
    .map(({ containerId, owner, instance }): MessagingAggregator => ({ containerId, owner, ...aggregatorParts(instance, undefined, deps.log?.statsFor(appIndex, containerId) ?? new Map()) }));
  if (aggregators.length) app.aggregators = aggregators;
  return app;
}

export function readMessagingSnapshot(records: AppRecord[], deps: MessagingDeps): MessagingSnapshot | HookCallError {
  try {
    const children = deps.childAggregators?.() ?? [];
    return { apps: records.map((record, appIndex) => readApp(record, appIndex, deps, children)) };
  } catch (error) {
    return errorOf(error);
  }
}

function recordAt(records: AppRecord[], appIndex: number): AppRecord | HookCallError {
  const record = records[appIndex];
  return record ?? { error: 'gone' };
}

// The root aggregator, or with containerId the one a component container holds; null when that one is gone
function aggregatorAt(record: AppRecord, deps: MessagingDeps, containerId?: string): Obj | null | undefined {
  return containerId ? (deps.childAggregator?.(containerId) as Obj | null) ?? null : eventAggregatorOf(record, deps);
}

/** The live subscriber list behind one name: functions for channels and types, bindings for signals. */
export function messagingList(records: AppRecord[], deps: MessagingDeps, appIndex: number, group: MessagingGroup, name: string, containerId?: string): ListResult {
  try {
    const record = recordAt(records, appIndex);
    if ('error' in record) return record;
    if (group === 'signal') {
      const set = signalerOf(record, deps)?.signals?.[name];
      return { root: set ? [...set] : [], opaque: false };
    }
    const ea = aggregatorAt(record, deps, containerId);
    if (ea === null) return { error: GONE_AGGREGATOR };
    if (group === 'type') {
      const handlers = ((ea?.messageHandlers ?? []) as Obj[]).filter((handler) => typeName(handlerType(handler)) === name);
      return { root: handlers.map(handlerCallback), opaque: false };
    }
    // A publish-only channel has no lookup entry: that is no listeners, not an error
    const list = ea?.eventLookup?.[name];
    if (!isArray(list)) return { root: [], opaque: false };
    return isOpaque(name) ? { root: [], opaque: true } : { root: [...list], opaque: false };
  } catch (error) {
    return errorOf(error);
  }
}

function functionRow(fn: unknown, deps: MessagingDeps): MessagingListener {
  if (deps.log) return deps.log.describe(fn);
  const name = typeof fn === 'function' ? fn.name : '';
  if (name.startsWith('bound ')) return { label: name.slice(6) || 'anonymous', bound: true };
  return { label: name || 'anonymous' };
}

function v1SignalRow(binding: Obj, owners: Map<object, any> | null, deps: MessagingDeps): MessagingListener {
  // aurelia-binding expressions unparse themselves through toString()
  const row: MessagingListener = { label: String(binding.sourceExpression), kind: v1SignalKind(binding) };
  const owner = owners?.get(binding.parent ?? binding);
  if (owner) {
    row.ownerId = deps.getInstanceId(owner);
    row.ownerName = componentName(owner);
  }
  return row;
}

function signalRow(binding: Obj, rootCtor: unknown, deps: MessagingDeps, v1Owners: Map<object, any> | null): MessagingListener {
  if (binding?.sourceExpression) return v1SignalRow(binding, v1Owners, deps);
  const ast = binding?.ast;
  if (!ast) return { label: 'debounce/throttle flush', kind: 'flush' };
  const kind = ast.$kind === 'ValueConverter' ? 'vc' : binding.owner?.partBindings ? 'interp' : 'text';
  const row: MessagingListener = { label: deps.unparse(ast) ?? '', kind };
  const owner = deps.owners.ownerOf(binding.owner ?? binding, rootCtor);
  const component = owner ? deps.owners.componentOf(owner) : null;
  if (component) {
    row.ownerId = deps.getInstanceId(component);
    row.ownerName = component.definition?.name;
  }
  return row;
}

export function readMessagingListeners(records: AppRecord[], deps: MessagingDeps, appIndex: number, group: MessagingGroup, name: string, containerId?: string): MessagingListeners | HookCallError {
  const list = messagingList(records, deps, appIndex, group, name, containerId);
  if ('error' in list) return list;
  try {
    if (group !== 'signal') return { opaque: list.opaque, rows: list.root.map((fn) => functionRow(fn, deps)) };
    const roots = records.filter((record) => record.version === 2).map((record) => record.aurelia?.root?.controller).filter(Boolean);
    deps.owners.index(roots);
    const record = records[appIndex];
    // built for this read only, so nothing keeps the page's bindings
    const v1Owners = record.version === 1 ? v1BindingOwners([record.aurelia?.root]) : null;
    return { opaque: false, rows: list.root.map((binding) => signalRow(binding as Obj, roots[0]?.constructor, deps, v1Owners)) };
  } catch (error) {
    return errorOf(error);
  }
}

export function messagingSource(records: AppRecord[], deps: MessagingDeps, appIndex: number, group: MessagingGroup, name: string, index: number, containerId?: string): Function | SourceSite | false | HookCallError {
  if (group === 'signal') return false;
  const list = messagingList(records, deps, appIndex, group, name, containerId);
  if ('error' in list) return list;
  if (list.opaque) return false;
  const fn = list.root[index];
  if (typeof fn !== 'function') return { error: 'gone' };
  return deps.log ? deps.log.source(fn) : fn;
}

export function dispatchSignal(records: AppRecord[], deps: MessagingDeps, appIndex: number, name: string): DispatchSignalResult {
  try {
    const record = recordAt(records, appIndex);
    if ('error' in record) return record;
    const signaler = signalerOf(record, deps);
    const dispatch = signaler?.dispatchSignal ?? signaler?.signal;
    if (typeof dispatch !== 'function') return { error: 'No signaler in this app' };
    dispatch.call(signaler, String(name));
    return { ok: true };
  } catch (error) {
    return errorOf(error);
  }
}

export function publishMessage(records: AppRecord[], deps: MessagingDeps, appIndex: number, channel: string, json: string, containerId?: string): DispatchSignalResult {
  let payload: unknown;
  try {
    payload = JSON.parse(json);
  } catch (error) {
    return { error: `Invalid JSON: ${errorOf(error).error}` };
  }
  try {
    const record = recordAt(records, appIndex);
    if ('error' in record) return record;
    const ea = aggregatorAt(record, deps, containerId);
    if (ea === null) return { error: GONE_AGGREGATOR };
    if (typeof ea?.publish !== 'function') return { error: 'No event aggregator in this app' };
    const publish = () => ea.publish(String(channel), payload);
    if (deps.origins) deps.origins.runAs('messaging-tab', publish);
    else publish();
    return { ok: true };
  } catch (error) {
    return errorOf(error);
  }
}
