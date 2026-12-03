const MAX_LENGTH = 80;
const MAX_ITEMS = 40;

function nested(value: unknown): string {
  if (typeof value === 'string') return `"${value.length > MAX_LENGTH ? value.slice(0, MAX_LENGTH) : value}"`;
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'symbol') return value.toString();
  if (typeof value === 'function') return 'ƒ';
  if (Array.isArray(value)) return '[…]';
  if (value && typeof value === 'object') return '{…}';
  return String(value);
}

/** Own enumerable data properties only, so getters never run; skips functions and `_` keys like the expanded view. */
function dataEntries(value: object): [string, unknown][] {
  const entries: [string, unknown][] = [];
  for (const key of Object.keys(value)) {
    if (entries.length > MAX_ITEMS) break;
    const descriptor = Object.getOwnPropertyDescriptor(value, key);
    if (key.startsWith('_') || !descriptor || !('value' in descriptor) || typeof descriptor.value === 'function') continue;
    entries.push([key, descriptor.value]);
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

/** A one-line, console-style preview of a value; objects and arrays show their first entries. */
export function previewValue(value: unknown): string {
  try {
    if (Array.isArray(value)) {
      return `Array(${value.length}) ${list('[', ']', arrayItems(value), value.length > MAX_ITEMS)}`;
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
