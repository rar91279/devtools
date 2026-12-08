export const VIRTUAL_MIN_ROWS = 300;
export const OVERSCAN = 20;

/** Rows [start, end) that cover a viewport `height` px tall at `top` px, plus OVERSCAN rows on each side. */
export function windowOf(count: number, top: number, height: number, rowHeight: number): { start: number; end: number } {
  const start = Math.min(count, Math.max(0, Math.floor(top / rowHeight) - OVERSCAN));
  const end = Math.min(count, Math.max(start, Math.ceil((top + height) / rowHeight) + OVERSCAN));
  return { start, end };
}
