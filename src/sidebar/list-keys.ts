import { queueTask } from 'aurelia';

const PAGE_ROWS = 10;
export const KEY_REST_MS = 150;
const ROW = '[role="option"], [role="treeitem"]';

export interface ListKeys {
  count: number;
  /** Position of the row with the tab stop, or -1 */
  at: number;
  /** Selects a row and focuses it; `held` while the key is held down */
  select(index: number, held: boolean): void;
  /** What Enter focuses once the row is selected; a list without details leaves it out */
  detail?: () => HTMLElement | null | undefined;
  /** Alt+Enter, once while the key is held down */
  open?: (index: number) => void;
  /** The list element, when the handler sits on something around it */
  list?: HTMLElement | null;
}

const isPlain = (event: KeyboardEvent): boolean => !event.ctrlKey && !event.metaKey && !event.altKey;

/** How many rows the view of the list shows */
function pageRows(list: HTMLElement | null): number {
  const height = list?.querySelector<HTMLElement>(ROW)?.offsetHeight;
  if (!height) return PAGE_ROWS;
  let view = list;
  while (view && !(view.scrollHeight > view.clientHeight && /auto|scroll/.test(getComputedStyle(view).overflowY))) view = view.parentElement;
  return view ? Math.max(1, Math.floor(view.clientHeight / height)) : Infinity;
}

/** The position an arrow, Home, End, PgUp or PgDn goes to, or null for any other key */
export function movedTo(event: KeyboardEvent, at: number, count: number, list: HTMLElement | null): number | null {
  if (!count || !isPlain(event)) return null;
  const last = count - 1;
  const moves: Record<string, () => number> = {
    ArrowDown: () => at + 1,
    ArrowUp: () => at - 1,
    Home: () => 0,
    End: () => last,
    PageDown: () => at + pageRows(list),
    PageUp: () => at - pageRows(list),
  };
  const move = moves[event.key];
  return move ? Math.max(0, Math.min(last, move())) : null;
}

/** The keys of every list: moving selects, Enter goes to the details, Alt+Enter opens. No key changes the page, except Alt+Enter in the Store log. False when the key was used */
export function listKeydown(event: KeyboardEvent, keys: ListKeys): boolean {
  const { at } = keys;
  const press = event.key === 'Enter' || event.key === ' ';
  // an icon button inside the row keeps its own Enter and Space
  if (press && isPlain(event) && (event.target as Element | null)?.closest?.('button, a')) return true;
  const next = movedTo(event, at, keys.count, keys.list ?? (event.currentTarget as HTMLElement | null));
  if (next !== null) keys.select(next, event.repeat);
  else if (event.key === 'Enter' && event.altKey && keys.open) {
    if (at >= 0 && !event.repeat) keys.open(at);
    event.stopPropagation();
  } else if (press && isPlain(event) && at >= 0) {
    if (!(event.target as Element | null)?.closest?.('[aria-selected="true"]')) keys.select(at, false);
    if (event.key === 'Enter' && keys.detail) focusLater(keys.detail);
  } else return true;
  event.preventDefault();
  return false;
}

/** Enter on the row a tree has just selected goes to its details; a row without details keeps the focus */
export function treeKeydown(event: KeyboardEvent, selectedId: string | null, detail: HTMLElement | null): boolean {
  if (event.key === 'Enter' && isPlain(event) && selectedId && (event.target as Element).id === `tree-${selectedId}`) focusLater(() => detail);
  return true;
}

/** Esc in the details goes back to the row; an open field keeps the key for itself */
export function detailKeydown(event: KeyboardEvent, back: () => void): boolean {
  if (event.key !== 'Escape' || event.defaultPrevented || (event.target as Element).closest('input, textarea, select')) return true;
  back();
  event.preventDefault();
  // DevTools takes Escape on the document to open the drawer
  event.stopPropagation();
  return false;
}

/** Focuses an element once the view has rendered the new selection */
export function focusLater(element: () => HTMLElement | null | undefined): void {
  queueTask(() => element()?.focus());
}

/** Focuses a row by its position, as the tab stop can follow the selection later than the rows; without one the row with the tab stop */
export function focusRow(list: HTMLElement | null, index?: number): void {
  focusLater(() => (index === undefined ? list?.querySelector<HTMLElement>(`:is(${ROW})[tabindex="0"]`) : list?.querySelectorAll<HTMLElement>(ROW)[index]));
}

/** Loads what a selection shows: at once, or, while an arrow key is held down, for the row it stops on */
export class LoadAtRest {
  private timer: ReturnType<typeof setTimeout> | undefined;

  run<T>(load: () => T, held: boolean): T | undefined {
    clearTimeout(this.timer);
    if (!held) return load();
    this.timer = setTimeout(load, KEY_REST_MS);
    return undefined;
  }
}
