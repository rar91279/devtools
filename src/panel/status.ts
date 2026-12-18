/** One item of the panel status bar; a plain string is its own title */
export type StatusItem = string | { text: string; title: string };

/** A tab with stats: the shell's status bar shows its match count first, then its totals */
export interface StatusSource {
  readonly statusItems: StatusItem[];
  /** "N matches" or "k of N" while the tab's search or filter has text, else empty */
  readonly statusMatch?: string;
  readonly statusRefresh?: () => Promise<void>;
}

export const count = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;

export const matchesText = (n: number): string => (n ? count(n, 'match', 'matches') : 'No matches');
