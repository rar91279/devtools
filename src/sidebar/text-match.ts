import { plural } from '../shared/notation';

export interface TextMatch {
  at: number;
  length: number;
}

export interface TextMatcher {
  readonly invalid: boolean;
  find(text: string): TextMatch | null;
  test(text: string): boolean;
}

const everything: TextMatcher = { invalid: false, find: () => null, test: () => true };

/** The count in a search row */
export const matchesText = (n: number): string => (n ? plural(n, 'match', 'matches') : 'No matches');

export const INVALID_REGEX = 'Invalid regular expression';

export const regexPrefKey = (tab: string): string => `au-devtools.filter-regex.${tab}`;

/** One matcher for every filter field: substring by default, a case-insensitive pattern when `regex` is on. An invalid pattern hides nothing. */
export function textMatcher(query: string, regex = false): TextMatcher {
  const text = query.trim();
  if (!text) return everything;
  if (regex) {
    let pattern: RegExp;
    try {
      pattern = new RegExp(text, 'im');
    } catch {
      return { ...everything, invalid: true };
    }
    return {
      invalid: false,
      find: (value) => {
        const hit = pattern.exec(value);
        return hit ? { at: hit.index, length: hit[0].length } : null;
      },
      test: (value) => pattern.test(value),
    };
  }
  const lower = text.toLowerCase();
  return {
    invalid: false,
    find: (value) => {
      const at = value.toLowerCase().indexOf(lower);
      return at < 0 ? null : { at, length: text.length };
    },
    test: (value) => value.toLowerCase().includes(lower),
  };
}

/** The component-name matcher: ignores case and hyphens, so `UserCard` finds `user-card`; regex mode is not folded. */
export function nameMatcher(query: string, regex = false): TextMatcher {
  if (regex) return textMatcher(query, true);
  const folded = query.trim().toLowerCase().replace(/-/g, '');
  if (!folded) return everything;
  const find = (value: string): TextMatch | null => {
    const positions: number[] = [];
    let text = '';
    for (let i = 0; i < value.length; i++) {
      if (value[i] === '-') continue;
      positions.push(i);
      text += value[i];
    }
    const at = text.toLowerCase().indexOf(folded);
    if (at < 0) return null;
    const start = positions[at];
    return { at: start, length: positions[at + folded.length - 1] + 1 - start };
  };
  return { invalid: false, find, test: (value) => value.toLowerCase().replace(/-/g, '').includes(folded) };
}

const DURATION_TOKEN = /(^|\s)>=?\s*(\d+(?:\.\d+)?)(?:ms)?(?=\s|$)/i;

/** Splits one duration threshold (`>5`, `>=5`, `> 5`, `>5ms`) off a filter; `min` is null when the text has none. */
export function parseDurationFilter(text: string): { min: number | null; rest: string } {
  const hit = DURATION_TOKEN.exec(text);
  if (!hit) return { min: null, rest: text.trim() };
  return { min: Number(hit[2]), rest: (text.slice(0, hit.index) + hit[1] + text.slice(hit.index + hit[0].length)).replace(/\s+/g, ' ').trim() };
}
