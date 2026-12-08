export const VIRTUAL_MIN_ROWS = 300;
export const OVERSCAN = 20;

export interface RowWindow<T> {
  start: number;
  items: T[];
}

/** Rows [start, end) that cover a viewport `height` px tall at `top` px, plus OVERSCAN rows on each side. */
export function windowOf(count: number, top: number, height: number, rowHeight: number): { start: number; end: number } {
  const start = Math.min(count, Math.max(0, Math.floor(top / rowHeight) - OVERSCAN));
  const end = Math.min(count, Math.max(start, Math.ceil((top + height) / rowHeight) + OVERSCAN));
  return { start, end };
}

/** Every item up to VIRTUAL_MIN_ROWS; above that only the rows a viewport `height` px tall at `top` px covers, plus OVERSCAN */
export function sliceWindow<T>(items: T[], top: number, height: number, rowHeight: number): RowWindow<T> {
  if (items.length <= VIRTUAL_MIN_ROWS) return { start: 0, items };
  const { start, end } = windowOf(items.length, top, height, rowHeight);
  return { start, items: items.slice(start, end) };
}

/** Scrolls row `index` of fixed-height rows that start `offset` px into the scroller's content into its view */
export function scrollRowIntoView(scroller: HTMLElement, index: number, rowHeight: number, offset: number, block: 'nearest' | 'center'): void {
  const rowTop = offset + index * rowHeight;
  const view = scroller.clientHeight - offset;
  if (block === 'center') scroller.scrollTop = rowTop - offset - (view - rowHeight) / 2;
  else if (rowTop - offset < scroller.scrollTop) scroller.scrollTop = rowTop - offset;
  else if (rowTop + rowHeight > scroller.scrollTop + scroller.clientHeight) scroller.scrollTop = rowTop + rowHeight - scroller.clientHeight;
}
