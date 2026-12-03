const MAX_LENGTH = 80;
const MAX_ITEMS = 40;
const MAX_JSON = 1_000_000;

function nested(value: unknown): string {
  if (typeof value === 'string') return `"${value.length > MAX_LENGTH ? value.slice(0, MAX_LENGTH) : value}"`;
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') return 'ƒ';
  if (Array.isArray(value)) return '[…]';
  if (value && typeof value === 'object') return '{…}';
  return String(value);
}

type ObserverLookup = Record<string, { getValue?: () => unknown } | undefined>;

/** Aurelia 2 (`$observers`) and Aurelia 1 (`__observers__`) turn observed fields into accessors; their observer holds the value. */
function observedValue(value: object, key: string): { value: unknown } | null {
  const host = value as { $observers?: ObserverLookup; __observers__?: ObserverLookup };
  const observer = host.$observers?.[key] ?? host.__observers__?.[key];
  return typeof observer?.getValue === 'function' ? { value: observer.getValue() } : null;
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
    if (Array.isArray(value)) {
      return `Array(${value.length}) ${list('[', ']', arrayItems(value), value.length > MAX_ITEMS)}`;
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

/** Pretty JSON for the clipboard: Maps become objects, Sets arrays, functions `ƒ name`, repeats `[Circular]`; capped at 1 MB. */
export function toJson(value: unknown): string {
  // shortcut: a shared but non-cyclic reference is also marked [Circular]; track ancestors if that confuses users.
  const seen = new WeakSet<object>();
  const json = JSON.stringify(
    value,
    (_key, v: unknown) => {
      if (typeof v === 'function') return `ƒ ${v.name}`.trim();
      if (typeof v === 'bigint') return `${v}n`;
      if (!v || typeof v !== 'object') return v;
      if (seen.has(v)) return '[Circular]';
      seen.add(v);
      if (v instanceof Map) return Object.fromEntries([...v].map(([k, e]) => [String(k), e]));
      if (v instanceof Set) return [...v];
      return v;
    },
    2
  ) ?? String(value);
  return json.length > MAX_JSON ? json.slice(0, MAX_JSON) : json;
}
