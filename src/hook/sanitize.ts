import { builtinKind, builtinText, typedArrayTag, unlistedNote } from '../shared/value-preview';

/** Plain, bounded JSON-safe copy of a page value for the stream: no functions, nodes, cycles or private keys. */
export function sanitizeForTransport(value: any, seen?: WeakSet<object>, depth?: number) {
  if (value == null) {
    return value;
  }

  if (!seen) {
    seen = new Set();
  }
  if (depth === undefined) {
    depth = 0;
  }

  const MAX_DEPTH = 5;
  const MAX_KEYS = 30;
  const MAX_ARRAY = 50;

  if (depth > MAX_DEPTH) {
    return '[Max Depth]';
  }

  if (typeof value === 'function') {
    return value.name ? `[Function: ${value.name}]` : '[Function]';
  }

  if (typeof Node !== 'undefined' && value instanceof Node) {
    return `[${value.nodeName || 'Node'}]`;
  }

  if (typeof value === 'object') {
    const kind = builtinKind(value);
    if (kind === 'Date') return Date.prototype.toJSON.call(value) ?? 'Invalid Date';
    if (kind === 'RegExp') return builtinText(value);
    if (kind === 'URL') return String(value.href);
    const text = kind === 'Temporal' ? builtinText(value) : null;
    if (text) return text.slice(text.indexOf(' ') + 1);
    if (kind === 'ArrayBuffer' || kind === 'SharedArrayBuffer' || kind === 'DataView') return { byteLength: value.byteLength };
    if (unlistedNote(value)) return `[${kind}]`;
    if (seen.has(value)) {
      return '[Circular]';
    }
    seen.add(value);

    if (Array.isArray(value) || typedArrayTag(value)) {
      const slice = value.length > MAX_ARRAY ? value.slice(0, MAX_ARRAY) : value;
      const mapped = Array.prototype.map.call(slice, (item) => sanitizeForTransport(item, seen, depth + 1));
      if (value.length > MAX_ARRAY) {
        mapped.push(`[...${value.length - MAX_ARRAY} more]`);
      }
      seen.delete(value);
      return mapped;
    }

    if (kind === 'Error') {
      const errorPayload = {
        message: value.message,
        stack: value.stack,
        name: value.name,
      };
      seen.delete(value);
      return errorPayload;
    }

    const output = {};
    let keyCount = 0;
    const keys = Object.keys(value);
    for (const key of keys) {
      if (keyCount >= MAX_KEYS) {
        output['...'] = `${keys.length - MAX_KEYS} more keys`;
        break;
      }
      if (key.startsWith('_') || key.startsWith('$')) continue;
      try {
        output[key] = sanitizeForTransport(value[key], seen, depth + 1);
        keyCount++;
      } catch {
        output[key] = '[Unreadable]';
        keyCount++;
      }
    }
    seen.delete(value);
    return output;
  }

  return value;
}

export function serializePropertyValue(value: unknown): { value: unknown; type: string } {
  if (value === null) return { value: null, type: 'null' };
  if (value === undefined) return { value: undefined, type: 'undefined' };
  const t = typeof value;
  if (t === 'function') return { value: '[Function]', type: 'function' };
  if (t === 'object') return { value: sanitizeForTransport(value), type: Array.isArray(value) ? 'array' : 'object' };
  return { value, type: t };
}
