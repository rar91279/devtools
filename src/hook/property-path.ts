import { builtinKind } from '../shared/value-preview';
import type { ConsolePathSegment, EntrySegment, SetPropertyResult } from '../shared/types';
import { errorText } from './error-text';

export interface PropertyPathDeps {
  getController: (componentId: string) => any;
  setPropertyById: (componentId: string, name: string, value: unknown) => SetPropertyResult;
  /** The collection and original key (or Set item) of the row a debug id was shown in */
  resolveEntry?: (id: number) => { owner: unknown; key: unknown } | null;
}

const REFUSED = { error: 'This value cannot be changed here' };
const OK = { ok: true as const };
const BAD_TIME = { error: 'Enter a valid date' };
const NOT_DATE = { error: 'This value is no longer a date' };
const MAX_TIME = 8.64e15;
const label = (path: ConsolePathSegment[]) =>
  path.map((key, i) => (typeof key === 'object' ? `[${key.entry}]` : typeof key === 'number' ? `[${key}]` : i ? `.${key}` : key)).join('');
const missing = (path: ConsolePathSegment[]) => ({ error: `The value at ${label(path)} is no longer there` });
const isObject = (value: unknown): value is Record<PropertyKey, any> => value !== null && (typeof value === 'object' || typeof value === 'function');
const isCollection = (value: unknown): value is Map<unknown, unknown> | Set<unknown> => value instanceof Map || value instanceof Set;

class MapEntry {
  constructor(readonly map: Map<unknown, unknown>, readonly key: unknown) {}
}

function descriptorOf(target: object, key: PropertyKey): PropertyDescriptor | undefined {
  for (let o: object | null = target; o; o = Object.getPrototypeOf(o)) {
    const descriptor = Object.getOwnPropertyDescriptor(o, key);
    if (descriptor) return descriptor;
  }
  return undefined;
}

/** A Date for time made by the old value's own realm Date, keeping a subclass prototype without calling its constructor */
function dateLike(old: object, time: number): Date {
  let proto: any = Object.getPrototypeOf(old);
  while (proto && !(Object.prototype.hasOwnProperty.call(proto, 'getTime') && proto.constructor?.name === 'Date')) proto = Object.getPrototypeOf(proto);
  const created: Date = proto ? new proto.constructor(time) : new Date(time);
  const own = Object.getPrototypeOf(old);
  if (proto && own !== proto) Object.setPrototypeOf(created, own);
  return created;
}

export function createPropertyPaths({ getController, setPropertyById, resolveEntry }: PropertyPathDeps) {
  function entryKey(collection: Map<unknown, unknown> | Set<unknown>, segment: EntrySegment): { key: unknown } | null {
    const shown = resolveEntry?.(segment.id);
    return shown && shown.owner === collection && collection.has(shown.key) ? shown : null;
  }

  function run(componentId: string, path: ConsolePathSegment[], depth: number, change: (target: any) => SetPropertyResult, leaf = false): SetPropertyResult {
    try {
      const viewModel = getController(componentId)?.viewModel;
      if (!viewModel) return { error: 'Component is detached' };
      let target: unknown = viewModel;
      for (const key of path.slice(0, depth)) {
        if (!isObject(target)) return missing(path);
        if (target instanceof MapEntry) {
          if (key !== 'key' && key !== 'value') return missing(path);
          target = key === 'key' ? target.key : target.map.get(target.key);
        } else if (isCollection(target)) {
          if (typeof key !== 'object') return REFUSED;
          const found = entryKey(target, key);
          if (!found) return missing(path);
          target = target instanceof Map ? new MapEntry(target, found.key) : found.key;
        } else {
          if (typeof key === 'object' || !(key in target)) return missing(path);
          target = target[key];
        }
      }
      if (leaf) return change(target);
      if (!isObject(target)) return missing(path);
      if (!Object.isExtensible(target instanceof MapEntry ? target.map : target)) return REFUSED;
      return change(target);
    } catch (error) {
      return { error: errorText(error) };
    }
  }

  function setPropertyPath(componentId: string, path: ConsolePathSegment[], value: unknown): SetPropertyResult {
    if (path.length === 1) return setPropertyById(componentId, String(path[0]), value);
    const key = path.at(-1)!;
    return run(componentId, path, path.length - 1, (parent) => {
      if (parent instanceof MapEntry) {
        if (key !== 'value') return REFUSED;
        parent.map.set(parent.key, value);
        return OK;
      }
      if (isCollection(parent)) return REFUSED;
      if (typeof key === 'object' || !(key in parent)) return missing(path);
      if (Array.isArray(parent)) parent.splice(Number(key), 1, value);
      else if (descriptorOf(parent, key)?.get && !descriptorOf(parent, key)?.set) return REFUSED;
      else parent[key] = value;
      return OK;
    });
  }

  function addPropertyEntry(componentId: string, path: ConsolePathSegment[], key: unknown, value: unknown): SetPropertyResult {
    return run(componentId, path, path.length, (target) => {
      if (target instanceof Map) target.set(key, value);
      else if (target instanceof Set) target.add(value);
      else if (target instanceof MapEntry) return REFUSED;
      else if (Array.isArray(target)) target.push(value);
      else if (!key) return { error: 'Enter a property name' };
      else if (String(key) in target) return { error: `A property named ${String(key)} already exists` };
      else target[String(key)] = value;
      return OK;
    });
  }

  function deletePropertyEntry(componentId: string, path: ConsolePathSegment[]): SetPropertyResult {
    if (path.length < 2) return REFUSED;
    const key = path.at(-1)!;
    return run(componentId, path, path.length - 1, (parent) => {
      if (isCollection(parent)) {
        if (typeof key !== 'object') return REFUSED;
        const found = entryKey(parent, key);
        if (!found) return missing(path);
        parent.delete(found.key);
        return OK;
      }
      if (parent instanceof MapEntry) return REFUSED;
      if (typeof key === 'object' || !(key in parent)) return missing(path);
      if (Array.isArray(parent)) parent.splice(Number(key), 1);
      else delete parent[key];
      return OK;
    });
  }

  function setDatePath(componentId: string, path: ConsolePathSegment[], time: number): SetPropertyResult {
    if (typeof time !== 'number' || !(Math.abs(time) <= MAX_TIME)) return BAD_TIME;
    let next: Date | null = null;
    const read = run(componentId, path, path.length, (current) => {
      if (builtinKind(current) !== 'Date') return NOT_DATE;
      next = dateLike(current, time);
      return OK;
    }, true);
    return next ? setPropertyPath(componentId, path, next) : read;
  }

  return { setPropertyPath, setDatePath, addPropertyEntry, deletePropertyEntry };
}
