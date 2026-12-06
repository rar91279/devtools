export interface StateChange {
  path: string;
  kind: 'added' | 'removed' | 'changed';
  before?: unknown;
  after?: unknown;
}

export interface StateDiff {
  changes: StateChange[];
  total: number;
}

export const DIFF_LIMIT = 200;

const isBranch = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object';
const childPath = (path: string, key: string, array: boolean): string => (array ? `${path}[${key}]` : path ? `${path}.${key}` : key);

/** ['items', 0, 'done'] -> items[0].done, the form Changes lists. */
export const statePath = (path: ReadonlyArray<string | number>): string =>
  path.reduce<string>((text, key) => childPath(text, String(key), typeof key === 'number'), '');

/** Paths that differ between two JSON states: objects by key, arrays by index. */
export function diffStates(before: unknown, after: unknown, limit = DIFF_LIMIT): StateDiff {
  const result: StateDiff = { changes: [], total: 0 };
  const add = (change: StateChange) => {
    if (result.total++ < limit) result.changes.push(change);
  };
  const walk = (a: unknown, b: unknown, path: string) => {
    if (Object.is(a, b)) return;
    if (!isBranch(a) || !isBranch(b) || Array.isArray(a) !== Array.isArray(b)) {
      add({ path, kind: 'changed', before: a, after: b });
      return;
    }
    const array = Array.isArray(a);
    for (const key of Object.keys(a)) {
      const p = childPath(path, key, array);
      if (key in b) walk(a[key], b[key], p);
      else add({ path: p, kind: 'removed', before: a[key] });
    }
    for (const key of Object.keys(b)) {
      if (!(key in a)) add({ path: childPath(path, key, array), kind: 'added', after: b[key] });
    }
  };
  walk(before, after, '');
  return result;
}
