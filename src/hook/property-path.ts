import type { ConsolePathSegment, SetPropertyResult } from '../shared/types';

export interface PropertyPathDeps {
  getController: (componentId: string) => any;
  setPropertyById: (componentId: string, name: string, value: unknown) => SetPropertyResult;
}

const REFUSED = { error: 'This value cannot be changed here' };
const label = (path: ConsolePathSegment[]) => path.map((key, i) => (typeof key === 'number' ? `[${key}]` : i ? `.${key}` : key)).join('');
const missing = (path: ConsolePathSegment[]) => ({ error: `The value at ${label(path)} is no longer there` });
const isObject = (value: unknown): value is Record<PropertyKey, any> => value !== null && (typeof value === 'object' || typeof value === 'function');
const isLocked = (value: object) => value instanceof Map || value instanceof Set || !Object.isExtensible(value);

function descriptorOf(target: object, key: PropertyKey): PropertyDescriptor | undefined {
  for (let o: object | null = target; o; o = Object.getPrototypeOf(o)) {
    const descriptor = Object.getOwnPropertyDescriptor(o, key);
    if (descriptor) return descriptor;
  }
  return undefined;
}

export function createPropertyPaths({ getController, setPropertyById }: PropertyPathDeps) {
  function run(componentId: string, path: ConsolePathSegment[], depth: number, change: (target: any) => SetPropertyResult): SetPropertyResult {
    try {
      const viewModel = getController(componentId)?.viewModel;
      if (!viewModel) return { error: 'Component is detached' };
      let target: unknown = viewModel;
      for (const key of path.slice(0, depth)) {
        if (!isObject(target)) return missing(path);
        if (target instanceof Map || target instanceof Set) return REFUSED;
        if (!(key in target)) return missing(path);
        target = target[key];
      }
      if (!isObject(target)) return missing(path);
      if (isLocked(target)) return REFUSED;
      return change(target);
    } catch (error) {
      return { error: error instanceof Error ? error.message : String(error) };
    }
  }

  function setPropertyPath(componentId: string, path: ConsolePathSegment[], value: unknown): SetPropertyResult {
    if (path.length === 1) return setPropertyById(componentId, String(path[0]), value);
    const key = path.at(-1)!;
    return run(componentId, path, path.length - 1, (parent) => {
      if (!(key in parent)) return missing(path);
      if (Array.isArray(parent)) parent.splice(Number(key), 1, value);
      else if (descriptorOf(parent, key)?.get && !descriptorOf(parent, key)?.set) return REFUSED;
      else parent[key] = value;
      return { ok: true };
    });
  }

  function addPropertyEntry(componentId: string, path: ConsolePathSegment[], key: string | null, value: unknown): SetPropertyResult {
    return run(componentId, path, path.length, (target) => {
      if (Array.isArray(target)) target.push(value);
      else if (!key) return { error: 'Enter a property name' };
      else if (key in target) return { error: `A property named ${key} already exists` };
      else target[key] = value;
      return { ok: true };
    });
  }

  function deletePropertyEntry(componentId: string, path: ConsolePathSegment[]): SetPropertyResult {
    if (path.length < 2) return REFUSED;
    const key = path.at(-1)!;
    return run(componentId, path, path.length - 1, (parent) => {
      if (!(key in parent)) return missing(path);
      if (Array.isArray(parent)) parent.splice(Number(key), 1);
      else delete parent[key];
      return { ok: true };
    });
  }

  return { setPropertyPath, addPropertyEntry, deletePropertyEntry };
}
