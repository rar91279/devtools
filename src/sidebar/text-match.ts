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
