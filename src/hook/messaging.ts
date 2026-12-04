import type { DispatchSignalResult, HookCallError, MessagingApp, MessagingChannel, MessagingGroup, MessagingListener, MessagingListeners, MessagingName, MessagingPart, MessagingSnapshot, SourceSite } from '../shared/types';
import type { AppRecord } from './apps';
import type { BindingOwners } from './binding-owners';
import type { MessageLog } from './message-log';

export interface MessagingDeps {
  getByName: (container: any, name: string) => any;
  unparse: (ast: unknown) => string | undefined;
  owners: BindingOwners;
  getInstanceId: (controller: any) => string;
  log?: MessageLog;
}

type Obj = Record<string, any>;
type ListResult = { root: unknown[]; opaque: boolean } | HookCallError;

const errorOf = (error: unknown): HookCallError => ({ error: error instanceof Error ? error.message : String(error) });
const byName = (a: MessagingName, b: MessagingName) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
const isFramework = (name: string) => name.startsWith('au:') || name.startsWith('i18n:');
const isOpaque = (name: string) => name.startsWith('au:router:');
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
const eventAggregatorOf = (record: AppRecord, deps: MessagingDeps): Obj | undefined => deps.getByName(record.container, 'IEventAggregator');
const signalerOf = (record: AppRecord, deps: MessagingDeps): Obj | undefined => deps.getByName(record.container, 'ISignaler');

function part<T>(read: () => T[] | null | 'unavailable'): MessagingPart<T> {
  try {
    return read();
  } catch (error) {
    return errorOf(error);
  }
}

function readApp(record: AppRecord, appIndex: number, deps: MessagingDeps): MessagingApp {
  let ea: Obj | undefined;
  let eaError: HookCallError | undefined;
  try {
    ea = eventAggregatorOf(record, deps);
  } catch (error) {
    eaError = errorOf(error);
  }
  const eaPart = <T>(read: (instance: Obj) => T[] | 'unavailable'): MessagingPart<T> => eaError ?? (ea ? part(() => read(ea)) : null);
  const stats: Stats = deps.log?.statsFor(appIndex) ?? new Map();
  return {
    appIndex,
    version: 2,
    channels: eaPart((instance) => {
      const lookup = instance.eventLookup;
      if (!lookup || typeof lookup !== 'object') return 'unavailable';
      const channel = (name: string): MessagingChannel => ({ name, count: lookup[name]?.length ?? 0, framework: isFramework(name), opaque: isOpaque(name) });
      return withStats(Object.keys(lookup).map(channel), stats, 'channel', channel).sort(byName);
    }),
    types: eaPart((instance) => {
      const handlers = instance.messageHandlers;
      if (!Array.isArray(handlers)) return 'unavailable';
      const counts = new Map<string, number>();
      for (const handler of handlers) counts.set(typeName(handler?.type), (counts.get(typeName(handler?.type)) ?? 0) + 1);
      const types = [...counts].map(([name, count]): MessagingName => ({ name, count }));
      return withStats(types, stats, 'type', (name) => ({ name, count: 0 })).sort(byName);
    }),
    signals: part(() => {
      const signaler = signalerOf(record, deps);
      if (!signaler) return null;
      const signals = signaler.signals;
      if (!signals || typeof signals !== 'object') return 'unavailable';
      return Object.keys(signals).map((name) => ({ name, count: signals[name]?.size ?? 0 })).sort(byName);
    }),
  };
}

const isV1Only = (records: AppRecord[]) => records.length > 0 && !records.some((record) => record.version === 2);

export function readMessagingSnapshot(records: AppRecord[], deps: MessagingDeps): MessagingSnapshot | HookCallError {
  try {
    if (isV1Only(records)) return { error: 'unsupported' };
    const apps: MessagingApp[] = [];
    records.forEach((record, appIndex) => {
      if (record.version === 2) apps.push(readApp(record, appIndex, deps));
    });
    return { apps };
  } catch (error) {
    return errorOf(error);
  }
}

function recordAt(records: AppRecord[], appIndex: number): AppRecord | HookCallError {
  const record = records[appIndex];
  if (!record) return { error: 'gone' };
  return record.version === 2 ? record : { error: 'unsupported' };
}

/** The live subscriber list behind one name: functions for channels and types, bindings for signals. */
export function messagingList(records: AppRecord[], deps: MessagingDeps, appIndex: number, group: MessagingGroup, name: string): ListResult {
  try {
    const record = recordAt(records, appIndex);
    if ('error' in record) return record;
    if (group === 'signal') {
      const set = signalerOf(record, deps)?.signals?.[name];
      return set ? { root: [...set], opaque: false } : { error: 'gone' };
    }
    const ea = eventAggregatorOf(record, deps);
    if (group === 'type') {
      const handlers = ((ea?.messageHandlers ?? []) as Obj[]).filter((handler) => typeName(handler?.type) === name);
      return handlers.length ? { root: handlers.map((handler) => handler.cb), opaque: false } : { error: 'gone' };
    }
    const list = ea?.eventLookup?.[name];
    if (!Array.isArray(list)) return { error: 'gone' };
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

function signalRow(binding: Obj, rootCtor: unknown, deps: MessagingDeps): MessagingListener {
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

export function readMessagingListeners(records: AppRecord[], deps: MessagingDeps, appIndex: number, group: MessagingGroup, name: string): MessagingListeners | HookCallError {
  const list = messagingList(records, deps, appIndex, group, name);
  if ('error' in list) return list;
  try {
    if (group !== 'signal') return { opaque: list.opaque, rows: list.root.map((fn) => functionRow(fn, deps)) };
    const roots = records.filter((record) => record.version === 2).map((record) => record.aurelia?.root?.controller).filter(Boolean);
    deps.owners.index(roots);
    return { opaque: false, rows: list.root.map((binding) => signalRow(binding as Obj, roots[0]?.constructor, deps)) };
  } catch (error) {
    return errorOf(error);
  }
}

export function messagingSource(records: AppRecord[], deps: MessagingDeps, appIndex: number, group: MessagingGroup, name: string, index: number): Function | SourceSite | false | HookCallError {
  if (group === 'signal') return false;
  const list = messagingList(records, deps, appIndex, group, name);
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
    if (typeof signaler?.dispatchSignal !== 'function') return { error: 'No signaler in this app' };
    signaler.dispatchSignal(String(name));
    return { ok: true };
  } catch (error) {
    return errorOf(error);
  }
}
