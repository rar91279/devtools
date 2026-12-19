import { queueTask } from 'aurelia';

const MOVES: Record<string, (at: number, last: number) => number> = {
  ArrowDown: (at, last) => Math.min(last, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_at, last) => last,
};

/** The id a listbox key (Up, Down, Home, End) moves the selection to, or null for any other key */
export function listboxMove(key: string, ids: string[], current: string | null): string | null {
  const move = MOVES[key];
  return move && ids.length ? ids[move(current === null ? -1 : ids.indexOf(current), ids.length - 1)] : null;
}

/** Focuses the selected option once the view has rendered the new selection */
export function focusSelected(list: HTMLElement | null): void {
  queueTask(() => list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
}
