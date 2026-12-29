import { builtinKind, builtinText, functionText, typedArrayTag, unlistedNote } from '../shared/value-preview';
import { isArray, isFunction, keysOf } from './natives';

const MAX_DEPTH = 5;
const MAX_KEYS = 30;
const MAX_ARRAY = 50;
const MAX_VISITS = 2000;

interface CopyState {
  ancestors: Set<object>;
  visits: number;
}

/** Plain, bounded copy of a page value that postMessage and JSON can carry: no functions, nodes, cycles or private keys, at most MAX_VISITS objects. */
export function sanitizeForTransport(value: any) {
  return copy(value, { ancestors: new Set(), visits: 0 }, 0);
}

function copyList(items: ArrayLike<unknown>, length: number, state: CopyState, depth: number) {
  const slice = length > MAX_ARRAY ? Array.prototype.slice.call(items, 0, MAX_ARRAY) : items;
  const mapped = Array.prototype.map.call(slice, (item) => copy(item, state, depth + 1));
  if (length > MAX_ARRAY) mapped.push(`[...${length - MAX_ARRAY} more]`);
  return mapped;
}

function firstValues(set: Set<unknown>) {
  const items: unknown[] = [];
  for (const item of set) {
    if (items.length >= MAX_ARRAY) break;
    items.push(item);
  }
  return items;
}

function copyEntries(keys: Iterable<unknown>, size: number, read: (key: any) => unknown, hidePrivate: boolean, state: CopyState, depth: number) {
  const output = {};
  let keyCount = 0;
  for (const key of keys) {
    if (keyCount >= MAX_KEYS) {
      output['...'] = `${size - MAX_KEYS} more keys`;
      break;
    }
    if (hidePrivate && ((key as string).startsWith('_') || (key as string).startsWith('$'))) continue;
    const name = String(key);
    try {
      output[name] = copy(read(key), state, depth + 1);
    } catch {
      output[name] = '[Unreadable]';
    }
    keyCount++;
  }
  return output;
}

function copy(value: any, state: CopyState, depth: number) {
  if (value == null) return value;
  if (typeof value === 'symbol') return String(value);
  if (typeof value === 'bigint') return `${value}n`;
  if (depth > MAX_DEPTH) return '[Max Depth]';
  if (isFunction(value)) return value.name ? `[Function: ${value.name}]` : '[Function]';
  if (typeof Node !== 'undefined' && value instanceof Node) return `[${value.nodeName || 'Node'}]`;
  if (typeof value !== 'object') return value;

  const kind = builtinKind(value);
  if (kind === 'Date') return Date.prototype.toJSON.call(value) ?? 'Invalid Date';
  if (kind === 'RegExp') return builtinText(value);
  if (kind === 'URL') return String(value.href);
  const text = kind === 'Temporal' ? builtinText(value) : null;
  if (text) return text.slice(text.indexOf(' ') + 1);
  if (kind === 'ArrayBuffer' || kind === 'SharedArrayBuffer' || kind === 'DataView') return { byteLength: value.byteLength };
  if (unlistedNote(value)) return `[${kind}]`;
  if (kind === 'Error') return { message: value.message, stack: value.stack, name: value.name, ...(value.cause !== undefined && { cause: copy(value.cause, state, depth + 1) }) };
  if (state.ancestors.has(value)) return '[Circular]';
  if (++state.visits > MAX_VISITS) return '[Too large]';

  state.ancestors.add(value);
  try {
    if (isArray(value) || typedArrayTag(value)) return copyList(value, value.length, state, depth);
    if (value instanceof Set) return copyList(firstValues(value), value.size, state, depth);
    if (value instanceof Map) return copyEntries(value.keys(), value.size, (key) => value.get(key), false, state, depth);
    const keys = keysOf(value);
    return copyEntries(keys, keys.length, (key) => value[key], true, state, depth);
  } finally {
    state.ancestors.delete(value);
  }
}

const holds = (has: (key: unknown) => boolean, value: object) => {
  try {
    has.call(value, undefined);
    return true;
  } catch {
    return false;
  }
};

/** The type a row read gives a value (debug-values), so a pushed value lands in the same kind of row */
export function rowType(value: unknown): string {
  if (value === null || value === undefined) return String(value);
  if (typeof value !== 'object') return typeof value;
  if (isArray(value) || typedArrayTag(value)) return 'array';
  if (holds(Map.prototype.has, value)) return 'map';
  if (holds(Set.prototype.has, value)) return 'set';
  return builtinKind(value) === 'Date' ? 'date' : 'object';
}

export function serializePropertyValue(value: unknown): { value: unknown; type: string } {
  const type = rowType(value);
  if (type === 'function') return { value: functionText(value as Function), type };
  return { value: value != null && (typeof value === 'object' || typeof value === 'symbol' || typeof value === 'bigint') ? sanitizeForTransport(value) : value, type };
}
