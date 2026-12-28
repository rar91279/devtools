import { bindable, INode, resolve } from 'aurelia';
import type { TableColumns } from './table-columns';

const STEP_PX = 8;
const SHIFT_STEP_PX = 32;
const MIN_PX = 32;
const MAIN_MIN_PX = 80;
const UNMEASURED_MAX_PX = 4000;

/** The resize handle on one column edge of a panel table header; `edge="start"` for columns after the main one */
export class ColumnHandle {
  @bindable columns!: TableColumns;
  @bindable column = '';
  @bindable edge: 'end' | 'start' = 'end';

  readonly min = MIN_PX;
  max = UNMEASURED_MAX_PX;
  measured = 0;

  private drag: { x: number; width: number } | null = null;
  private readonly host = resolve(INode) as HTMLElement;

  get label(): string {
    return `${this.columns.labelOf(this.column)} column width`;
  }

  get valueNow(): number {
    return Math.round(this.columns.widths[this.column] ?? this.measured);
  }

  attached(): void {
    this.measure();
  }

  measure(): void {
    const cell = this.host.parentElement;
    if (!cell) return;
    this.measured = cell.getBoundingClientRect().width;
    // a table that is not full width may grow up to its box, not only up to its own row
    const area = (cell.closest('table')?.parentElement ?? cell.parentElement)?.getBoundingClientRect().width ?? 0;
    this.max = area > 0 ? Math.max(MIN_PX, area - MAIN_MIN_PX) : UNMEASURED_MAX_PX;
  }

  onKeydown(event: KeyboardEvent): void {
    const direction = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (direction) {
      this.measure();
      this.set(this.valueNow + direction * this.sign * (event.shiftKey ? SHIFT_STEP_PX : STEP_PX), true);
    } else if (event.key === 'Enter') this.reset();
    else if (event.key === 'Home') {
      this.measure();
      this.set(this.min, true);
    } else return;
    event.preventDefault();
  }

  reset(): void {
    this.columns.resize(this.column, null, true);
    this.measure();
  }

  onPointerDown(event: PointerEvent): void {
    event.preventDefault();
    (event.target as Element).setPointerCapture?.(event.pointerId);
    this.measure();
    this.drag = { x: event.clientX, width: this.valueNow };
  }

  onPointerMove(event: PointerEvent): void {
    if (this.drag) this.set(this.drag.width + (event.clientX - this.drag.x) * this.sign, false);
  }

  onPointerUp(event: PointerEvent): void {
    if (!this.drag) return;
    (event.target as Element).releasePointerCapture?.(event.pointerId);
    this.onPointerMove(event);
    this.drag = null;
    this.set(this.valueNow, true);
  }

  private get sign(): number {
    return this.edge === 'start' ? -1 : 1;
  }

  private set(px: number, done: boolean): void {
    this.columns.resize(this.column, Math.min(Math.max(px, this.min), this.max), done);
  }
}
