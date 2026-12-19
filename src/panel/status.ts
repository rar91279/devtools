/** One item of the panel status bar; a plain string is its own title */
export type StatusItem = string | { text: string; title: string };

export interface StatusRefresh {
  readonly things: string;
  readonly run: () => unknown;
}

/** A tab with stats: the shell's status bar shows its match count first, then its totals */
export interface StatusSource {
  readonly statusItems: StatusItem[];
  /** "N matches" or "k of N" while the tab's search or filter has text, else empty */
  readonly statusMatch?: string;
  /** The status bar's Refresh: what the tab reads and how; none on recorders */
  readonly statusRefresh?: StatusRefresh | null;
}

export const count = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;

export const matchesText = (n: number): string => (n ? count(n, 'match', 'matches') : 'No matches');
