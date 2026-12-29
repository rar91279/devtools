import type { TimelineRow } from './types';

export const DEFAULT_HIDE_KEYS = 'password|passwd|secret|token|authorization|api[-_]?key|cookie|session';
export const HIDDEN = '[hidden]';

/** The key pattern of the Hide values setting: null when empty, 'invalid' when it does not compile. */
export function secretPattern(text: string): RegExp | null | 'invalid' {
  if (!text.trim()) return null;
  try {
    return new RegExp(text, 'i');
  } catch {
    return 'invalid';
  }
}

/** JSON.stringify that writes "[hidden]" for the value of every key matching the pattern, at any depth. */
export function stringifyHidden(value: unknown, pattern: RegExp | null, space = 2): string {
  if (!pattern) return JSON.stringify(value, null, space);
  return JSON.stringify(value, (key, v: unknown) => (key !== '' && v !== undefined && pattern.test(key) ? HIDDEN : v), space);
}

const PREVIEW_KEY = /"([^"]*)" => |([^\s{,][^{,]*?)(?:: | => )/g;

/** Whether the one-line preview of an object or Map shows a key matching the pattern */
export const previewHolds = (text: string, pattern: RegExp): boolean => [...text.matchAll(PREVIEW_KEY)].some(([, quoted, plain]) => pattern.test(quoted ?? plain));

/** Whether an expression or target names a hidden key; each name is tested with and without its hyphens, so an anchored pattern matches it too */
export const namesSecret = (text: string | undefined, pattern: RegExp): boolean => [/[^\p{L}\w$-]+/u, /[^\p{L}\w$]+/u].some((gap) => text?.split(gap).some((name) => pattern.test(name)));

/** Whether Hide values hides the preview of a value: by its name, or by a key in it; a quoted text is a string, which holds no keys */
export const hidesPreview = (name: string, text: string, pattern: RegExp): boolean => namesSecret(name, pattern) || (!text.startsWith('"') && previewHolds(text, pattern));

const STRING_ENTRY = /"((?:[^"\\]|\\.)*)"(\s*:\s*)"(?:[^"\\]|\\.)*"/g;

/** Hides matching keys in JSON text the page built; keeps the page's 2-space layout. */
export function hideInJson(json: string, pattern: RegExp | null): string {
  if (!pattern) return json;
  try {
    return stringifyHidden(JSON.parse(json), pattern);
  } catch {
    // shortcut: JSON over the 1 MB cap no longer parses, so only its texts are hidden here; the page hides the rest before it cuts, except a hook of 2.0.0-rc.4 or older.
    return json.replace(STRING_ENTRY, (entry, key: string, colon: string) => (pattern.test(key) ? `"${key}"${colon}"${HIDDEN}"` : entry));
  }
}

/** Hides the values a Timeline row holds beside a hidden name instead of under it: those of a watched property and of a message */
export function hideNamedValues<T extends Pick<TimelineRow, 'title' | 'componentName' | 'payload' | 'detail'> & { layer: string }>(row: T, pattern: RegExp | null, names: typeof namesSecret): T {
  const { payload, detail } = row;
  const change = detail?.change;
  // a payload without keys of its own is the value of its channel
  const beside = change || (row.layer === 'event-bus' && payload !== undefined && (typeof payload !== 'object' || Array.isArray(payload)));
  if (!pattern || !beside || !names(row.title.slice(row.componentName?.length), pattern)) return row;
  return { ...row, payload: HIDDEN, detail: change ? { ...detail, from: HIDDEN, to: HIDDEN } : detail };
}

/** The JSON of a message payload with Hide values applied */
export const hideInMessage = (channel: string, json: string, pattern: RegExp | null): string =>
  pattern && !json.startsWith('{') && namesSecret(channel, pattern) ? `"${HIDDEN}"` : hideInJson(json, pattern);

// shortcut: an address encoded inside a parameter (?returnUrl=%2Fa%3Ftoken%3Dx) keeps its value; decode it if users report leaks
const QUERY_VALUE = /([?&#;]([^?&#;=\s]+)=)[^&#;\s"'<>]*/g;

/** Hides the matching query parameters of every address in a text */
export const hideInQuery = (text: string, pattern: RegExp): string => text.replace(QUERY_VALUE, (entry, start: string, name: string) => (namesSecret(name, pattern) ? start + HIDDEN : entry));

/** The JSON of a file the panel saves: matching query parameters are hidden, and the values of matching keys unless the keys are only those of the file format */
export const stringifyFile = (value: unknown, pattern: RegExp | null, ownKeys = false): string =>
  JSON.stringify(value, (key, v: unknown) => (!pattern || v === undefined ? v : !ownKeys && key !== '' && pattern.test(key) ? HIDDEN : typeof v === 'string' ? hideInQuery(v, pattern) : v), 2);
