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

const STRING_ENTRY = /"((?:[^"\\]|\\.)*)"(\s*:\s*)"(?:[^"\\]|\\.)*"/g;

/** Hides matching keys in JSON text the page built; keeps the page's 2-space layout. */
export function hideInJson(json: string, pattern: RegExp | null): string {
  if (!pattern) return json;
  try {
    return stringifyHidden(JSON.parse(json), pattern);
  } catch {
    // shortcut: JSON cut at the page's 1 MB cap hides only string values; parse a prefix if objects under secret keys matter there.
    return json.replace(STRING_ENTRY, (entry, key: string, colon: string) => (pattern.test(key) ? `"${key}"${colon}"${HIDDEN}"` : entry));
  }
}
