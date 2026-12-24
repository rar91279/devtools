/** One item of the panel status bar; a plain string is its own title */
export type StatusItem = string | { text: string; title: string };

export interface StatusRefresh {
  readonly things: string;
  readonly run: () => unknown;
}

/** A tab with stats: the shell's status bar shows its totals; the match count stands in the tab's search row */
export interface StatusSource {
  readonly statusItems: StatusItem[];
  /** The status bar's Refresh: what the tab reads and how; none on recorders */
  readonly statusRefresh?: StatusRefresh | null;
}

export const count = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;

/** The title of a chip that hides rows while it is off */
export const withHidden = (title: string, hidden: number): string => (hidden ? `${title} (${hidden} hidden)` : title);

export { matchesText } from '../sidebar/text-match';
