import { HIDDEN } from './hide-secrets';

const MAX_LENGTH = 80;
const MAX_ITEMS = 40;
const MAX_JSON = 1_000_000;

export type BuiltinKind =
  | 'Date' | 'RegExp' | 'URL' | 'Error'
  | 'ArrayBuffer' | 'SharedArrayBuffer' | 'DataView' | 'Temporal'
  | 'WeakMap' | 'WeakSet' | 'WeakRef' | 'Promise';

const BUILTIN_KINDS = new Set(['Date', 'RegExp', 'URL', 'Error', 'ArrayBuffer', 'SharedArrayBuffer', 'DataView', 'WeakMap', 'WeakSet', 'WeakRef', 'Promise']);

const UNLISTED_NOTES: Partial<Record<BuiltinKind, string>> = {
  WeakMap: 'Entries of a WeakMap cannot be listed.',
  WeakSet: 'Items of a WeakSet cannot be listed.',
  WeakRef: "A WeakRef's target is not read.",
  Promise: "A promise's state cannot be read without waiting for it.",
};

const tagText = (value: object): string => Object.prototype.toString.call(value).slice(8, -1);

function tagOf(value: unknown): BuiltinKind | null {
  if (!value || typeof value !== 'object') return null;
  try {
    const tag = tagText(value);
    if (tag.startsWith('Temporal.')) return 'Temporal';
    return BUILTIN_KINDS.has(tag) ? (tag as BuiltinKind) : null;
  } catch {
    return null;
  }
}

/** The tag of a typed array (`Uint8Array`, `BigInt64Array`, …), also from another realm; null for anything else, DataView included. */
export function typedArrayTag(value: unknown): string | null {
  if (!ArrayBuffer.isView(value)) return null;
  const tag = tagText(value);
  return tag === 'DataView' ? null : tag;
}

/** Why a WeakMap, WeakSet, WeakRef or Promise row lists nothing; null for other values. */
export function unlistedNote(value: unknown): string | null {
  const kind = tagOf(value);
  return (kind && UNLISTED_NOTES[kind]) ?? null;
}

function textOf(kind: BuiltinKind | null, value: unknown): string | null {
  try {
    switch (kind) {
      case 'Date': {
        const time = Date.prototype.getTime.call(value);
        return Number.isNaN(time) ? 'Invalid Date' : `Date ${Date.prototype.toISOString.call(value)}`;
      }
      case 'RegExp':
        return RegExp.prototype.toString.call(value);
      case 'URL':
        return `URL ${String((value as URL).href)}`;
      case 'Error': {
        const { name, message } = value as Error;
        return message ? `${String(name)}: ${String(message)}` : String(name);
      }
      case 'ArrayBuffer':
      case 'SharedArrayBuffer':
      case 'DataView': {
        const size = (value as ArrayBuffer).byteLength;
        return typeof size === 'number' ? `${kind}(${size})` : null;
      }
      case 'Temporal': {
        const tag = tagText(value as object);
        try {
          return `${tag} ${String(Object.getPrototypeOf(value).toString.call(value))}`;
        } catch {
          return tag;
        }
      }
      case 'WeakMap':
      case 'WeakSet':
      case 'WeakRef':
      case 'Promise':
        return kind;
      default:
        return null;
    }
  } catch {
    return null;
  }
}

/** Which built-in a value is, by its internal tag so a Date or Error from another realm (an iframe) counts; a fake that only borrows the tag does not. */
export function builtinKind(value: unknown): BuiltinKind | null {
  const kind = tagOf(value);
  return kind && textOf(kind, value) !== null ? kind : null;
}

/** Console-like text of a Date, RegExp, URL, Error, buffer, DataView, Temporal value, weak collection or Promise; null for anything else. */
export const functionText = (fn: Function): string => (fn.name ? `function ${fn.name}` : 'function');

export function builtinText(value: unknown): string | null {
  return textOf(tagOf(value), value);
}

function nested(value: unknown): string {
  if (typeof value === 'string') return `"${value.length > MAX_LENGTH ? value.slice(0, MAX_LENGTH) : value}"`;
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') return 'ƒ';
  if (Array.isArray(value)) return '[…]';
  const typed = typedArrayTag(value);
  if (typed) return `${typed}(${(value as ArrayLike<unknown>).length})`;
  if (value && typeof value === 'object') return builtinText(value) ?? '{…}';
  return String(value);
}

type ObserverLookup = Record<string, { getValue?: () => unknown; $get?: unknown; dirtyChecker?: unknown } | undefined>;

/** Aurelia 2 (`$observers`) and Aurelia 1 (`__observers__`) turn observed fields into accessors; their observer holds the value. The observer of a getter (`$get`, or dirty-checked on Aurelia 1) would run it. */
function observedValue(value: object, key: string): { value: unknown } | null {
  const host = value as { $observers?: ObserverLookup; __observers__?: ObserverLookup };
  const observer = host.$observers?.[key] ?? host.__observers__?.[key];
  return observer?.getValue && !observer.$get && !observer.dirtyChecker ? { value: observer.getValue() } : null;
}

/** Own enumerable data properties only, so getters never run; skips functions and `_` keys like the expanded view. */
function dataEntries(value: object): [string, unknown][] {
  const entries: [string, unknown][] = [];
  for (const key of Object.keys(value)) {
    if (entries.length > MAX_ITEMS) break;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    const data = descriptor && ('value' in descriptor ? descriptor : observedValue(value, key));
    if (key.startsWith('_') || !data || typeof data.value === 'function') continue;
    entries.push([key, data.value]);
  }
  return entries;
}

function typedItems(value: ArrayLike<unknown>): string[] {
  const items: string[] = [];
  for (let i = 0; i < Math.min(value.length, MAX_ITEMS); i++) items.push(nested(value[i]));
  return items;
}

function arrayItems(value: unknown[]): string[] {
  const items: string[] = [];
  for (let i = 0; i < Math.min(value.length, MAX_ITEMS); i++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, i);
    items.push(descriptor && 'value' in descriptor ? nested(descriptor.value) : 'empty');
  }
  return items;
}

function list(open: string, close: string, items: string[], more: boolean): string {
  const body = items.join(', ') + (more ? ', …' : '');
  return body.length > MAX_LENGTH ? `${open}${body.slice(0, MAX_LENGTH)}…${close}` : open + body + close;
}

function className(value: object): string {
  const name = (value as { constructor?: { name?: unknown } }).constructor?.name;
  return typeof name === 'string' && name && name !== 'Object' ? `${name} ` : '';
}

function firstItems<T>(iterable: Iterable<T>): T[] {
  const items: T[] = [];
  for (const item of iterable) {
    if (items.length === MAX_ITEMS) break;
    items.push(item);
  }
  return items;
}

/** A one-line, console-style preview of a value; objects and arrays show their first entries. */
export function previewValue(value: unknown): string {
  try {
    const text = builtinText(value);
    if (text !== null) return text;
    if (Array.isArray(value)) {
      return `Array(${value.length}) ${list('[', ']', arrayItems(value), value.length > MAX_ITEMS)}`;
    }
    const typed = typedArrayTag(value);
    if (typed) {
      const items = value as ArrayLike<unknown>;
      return `${typed}(${items.length}) ${list('[', ']', typedItems(items), items.length > MAX_ITEMS)}`;
    }
    if (value instanceof Map) {
      const items = firstItems(value).map(([k, v]) => `${nested(k)} => ${nested(v)}`);
      return `Map(${value.size}) ${list('{', '}', items, value.size > MAX_ITEMS)}`;
    }
    if (value instanceof Set) {
      return `Set(${value.size}) ${list('{', '}', firstItems(value).map(nested), value.size > MAX_ITEMS)}`;
    }
    if (value && typeof value === 'object') {
      const entries = dataEntries(value);
      const items = entries.slice(0, MAX_ITEMS).map(([key, v]) => `${key}: ${nested(v)}`);
      return className(value) + list('{', '}', items, entries.length > MAX_ITEMS);
    }
  } catch {
    return Array.isArray(value) ? '[…]' : '{…}';
  }
  return nested(value);
}

const CHANGE_PREVIEW_MAX = 60;
/** The old or new value of a logged change */
export const changePreview = (value: unknown): string => previewValue(value).slice(0, CHANGE_PREVIEW_MAX);

/** Pretty JSON for the clipboard: Maps become objects, Sets and typed arrays arrays, functions `ƒ name`, repeats `[Circular]`; capped at 1 MB. Keys matching `secret` are hidden, and past `max` characters nothing more is read; with a `max`, `$` and `_` keys are left out and an element is its tag. */
export function toJson(value: unknown, secret: RegExp | null = null, max = Infinity, space = 2): string {
  // shortcut: a shared but non-cyclic reference is also marked [Circular]; track ancestors if that confuses users.
  const seen = new WeakSet<object>();
  let left = max;
  const json = JSON.stringify(
    value,
    (key, v: unknown) => {
      if (left < 0 || v === undefined || (max < Infinity && /^[$_]/.test(key))) return undefined;
      if (key && secret?.test(key)) return HIDDEN;
      // a lower bound of the JSON's length, so nothing is left out of a text under max
      left -= typeof v === 'string' ? v.length : 1;
      if (typeof v === 'function') return `ƒ ${v.name}`.trim();
      if (typeof v === 'bigint') return `${v}n`;
      if (!v || typeof v !== 'object') return v;
      if (max < Infinity && 'nodeType' in v) return `<${(v as Element).localName}>`;
      if (seen.has(v)) return '[Circular]';
      seen.add(v);
      if (v instanceof Map) return Object.fromEntries([...v].map(([k, e]) => [String(k), e]));
      if (v instanceof Set) return [...v];
      if (typedArrayTag(v)) return Array.from((v as Uint8Array).subarray(0, MAX_JSON / 2));
      const kind = builtinKind(v);
      if (kind === 'ArrayBuffer' || kind === 'SharedArrayBuffer' || kind === 'DataView') return { byteLength: (v as ArrayBuffer).byteLength };
      if (kind && kind in UNLISTED_NOTES) return `[${kind}]`;
      if (kind === 'RegExp') return builtinText(v);
      if (kind === 'Error') return { name: (v as Error).name, message: (v as Error).message };
      return v;
    },
    space
  ) ?? String(value);
  return json.length > MAX_JSON ? json.slice(0, MAX_JSON) : json;
}
