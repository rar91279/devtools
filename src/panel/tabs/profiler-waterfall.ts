import { tasksSettled } from '@aurelia/runtime';
import { bindable } from 'aurelia';
import { movedTo } from '../../sidebar/list-keys';
import { formatMs } from '../../shared/notation';
import type { WaterfallSpan } from '../../shared/types';
import { TableColumns } from '../table-columns';
import { FrameSpan, ROW_TYPES, RowTest, RowType, STILL_WAITING, WaterfallRow, duration, rowName, rowType, rulerTicks, spansMatching, stillWaiting, waterfallRows } from '../../shared/profile';

export const ROW_CAP = 1000;
export const ROW_STEP = 500;
export const MAX_ZOOM = 64;

type Row = WaterfallRow<WaterfallSpan | FrameSpan>;

export interface WaterfallItem extends Row {
  domId: string;
  name: string;
  title: string;
  msText: string;
  label: string;
  type: RowType | 'frame';
  indent: string;
  expanded: boolean | null;
  left: string;
  width: string;
  ownShare: string;
  waitShare: string;
  readShare: string;
}

const pct = (n: number): string => `${n.toFixed(3)}%`;
const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
const LINE_PX = 40;
const MIN_DRAG_PX = 4;

export class ProfilerWaterfall {
  @bindable spans: WaterfallSpan[] = [];
  /** The rows before the spans: panel only, without a row type to switch off */
  @bindable frames: FrameSpan[] = [];
  /** When the recording stopped, on the profile's clock */
  @bindable stoppedAt = Infinity;
  @bindable start = 0;
  @bindable end = 0;
  @bindable selectedId: number | null = null;
  @bindable filter: RowTest | null = null;
  @bindable v1 = false;
  /** Enter on a row, once it is selected */
  @bindable enterDetail: (() => void) | null = null;

  hidden: Partial<Record<RowType, boolean>> = {};
  readonly columns = new TableColumns('profiler-waterfall', 'name', [{ id: 'name', label: 'Name' }]);
  collapsed: Record<number, boolean> = {};
  zoom = 1;
  limit = ROW_CAP;
  focusId: number | null = null;
  dragging = false;
  bandLeft = '0%';
  bandWidth = '0%';

  root: HTMLElement | null = null;
  scroller: HTMLElement | null = null;
  grid: HTMLElement | null = null;
  ruler: HTMLElement | null = null;

  readonly wheelKey = /Mac|iPhone|iPad/.test(navigator.platform) ? 'Cmd' : 'Ctrl';

  private wheelZoom: number | null = null;
  private wheelX = 0;
  private frame = 0;
  private dragFrom = 0;

  attached(): void {
    this.scroller?.addEventListener('wheel', this.onWheel, { passive: false });
    this.ruler?.addEventListener('pointerdown', this.onDragStart);
    this.showSelected();
  }

  detaching(): void {
    this.scroller?.removeEventListener('wheel', this.onWheel);
    this.ruler?.removeEventListener('pointerdown', this.onDragStart);
    this.endDrag();
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.wheelZoom = null;
  }

  spansChanged(): void {
    this.collapsed = {};
    this.zoom = 1;
    this.limit = ROW_CAP;
    this.focusId = null;
    this.showSelected();
  }

  /** The longest row of an activity can be far down, or behind Show more */
  private showSelected(): void {
    const drawn = (run: () => void) => tasksSettled().then(run, run);
    const scroll = () => this.root?.querySelector('.wf-row.selected')?.scrollIntoView?.({ block: 'nearest' });
    void drawn(() => {
      const at = this.selectedId === null ? -1 : this.openRows.findIndex((row) => row.span.id === this.selectedId);
      if (at < 0) return;
      if (at >= this.limit) this.limit = at + 1;
      void drawn(scroll);
    });
  }

  get legend(): Array<{ type: RowType; word: string; pressed: boolean }> {
    const present = new Set(this.spans.map((span) => rowType(span.kind)));
    const entries = ROW_TYPES.filter(({ type }) => present.has(type)).map(({ type, word }) => ({ type, word, pressed: !this.hidden[type] }));
    return entries.length > 1 || entries.some((entry) => !entry.pressed) ? entries : [];
  }

  get hasWaiting(): boolean {
    return this.spans.some((span) => !!span.waiting);
  }

  get hasRead(): boolean {
    return this.spans.some((span) => !!span.request?.read);
  }

  get range(): number {
    return Math.max(0, this.end - this.start);
  }

  get rows(): Row[] {
    const filter = this.filter;
    const frames = filter ? this.frames.filter((frame) => filter(frame.label, duration(frame))) : this.frames;
    return [...frames.map((span) => ({ span, level: 1, parent: null, children: 0 })), ...waterfallRows(filter ? spansMatching(this.spans, filter, this.v1).kept : this.spans, this.hidden)];
  }

  /** Rows not inside a collapsed row. */
  get openRows(): Row[] {
    const closed = new Set<number>();
    return this.rows.filter((row) => {
      if (row.parent !== null && closed.has(row.parent)) {
        closed.add(row.span.id);
        return false;
      }
      if (this.collapsed[row.span.id]) closed.add(row.span.id);
      return true;
    });
  }

  get items(): WaterfallItem[] {
    const range = this.range || 1;
    return this.openRows.slice(0, this.limit).map((row) => {
      const span = row.span;
      const ms = duration(span);
      const waiting = Math.min(span.waiting ?? 0, ms);
      const read = span.request?.read ? Math.min(span.request.read.end - span.request.read.start, ms - waiting) : 0;
      const isFrame = span.kind === 'frame';
      const name = isFrame ? span.label : rowName(span, this.v1);
      const open = span.kind !== 'frame' && stillWaiting(span, this.stoppedAt);
      return {
        ...row,
        domId: `wf-row-${span.id}`,
        name,
        title: open ? `${name} · ${STILL_WAITING}` : name,
        msText: formatMs(ms),
        label: `${name}, ${formatMs(ms)}${waiting ? `, waiting ${formatMs(waiting)}` : ''}${span.request?.read ? `, read ${formatMs(read)}` : ''}${open ? `, ${STILL_WAITING}` : ''}`,
        type: isFrame ? 'frame' : rowType(span.kind),
        indent: `${(row.level - 1) * 12 + 4}px`,
        expanded: row.children ? !this.collapsed[span.id] : null,
        left: pct(((span.start - this.start) / range) * 100),
        width: pct((ms / range) * 100),
        ownShare: pct(ms ? ((ms - waiting - read) / ms) * 100 : 100),
        waitShare: pct(ms ? (waiting / ms) * 100 : 0),
        readShare: pct(ms ? (read / ms) * 100 : 0),
      };
    });
  }

  get moreCount(): number {
    return Math.min(ROW_STEP, this.openRows.length - this.limit);
  }

  get ticks(): Array<{ left: string; text: string }> {
    const range = this.range;
    return rulerTicks(range, this.zoom).map((t) => ({ left: pct(range ? (t / range) * 100 : 0), text: t === 0 ? '0 ms' : formatMs(t) }));
  }

  get tabStop(): number | null {
    const items = this.items;
    for (const id of [this.focusId, this.selectedId]) if (id !== null && items.some((item) => item.span.id === id)) return id;
    return items[0]?.span.id ?? null;
  }

  toggleType(type: RowType): void {
    this.hidden = { ...this.hidden, [type]: !this.hidden[type] };
  }

  toggleRow(id: number): void {
    this.collapsed = { ...this.collapsed, [id]: !this.collapsed[id] };
  }

  select(id: number): void {
    this.selectedId = this.focusId = id;
  }

  showMore(): void {
    this.limit += ROW_STEP;
  }

  zoomIn(): void {
    this.setZoom(Math.min(MAX_ZOOM, this.zoom * 2));
  }

  zoomOut(): void {
    this.setZoom(Math.max(1, this.zoom / 2));
  }

  fit(): void {
    this.setZoom(1);
  }

  onKey(event: KeyboardEvent): boolean {
    if (event.ctrlKey || event.metaKey || event.altKey) return true;
    if (event.key === '+' || event.key === '=') this.zoomIn();
    else if (event.key === '-') this.zoomOut();
    else if (event.key === '0') this.fit();
    else if (this.onTreeKey(event)) return true;
    event.preventDefault();
    return false;
  }

  private onTreeKey(event: KeyboardEvent): boolean {
    if (!(event.target as Element | null)?.closest?.('[role="treeitem"]')) return true;
    const items = this.items;
    const at = items.findIndex((item) => item.span.id === this.tabStop);
    const item = items[at];
    if (!item) return true;
    const moved = movedTo(event, at, items.length, event.currentTarget as HTMLElement);
    if (moved !== null) {
      this.focusRow(items[moved].span.id);
      return false;
    }
    let next = at;
    switch (event.key) {
      case 'ArrowRight':
        if (item.expanded === false) this.toggleRow(item.span.id);
        else if (item.expanded) next = at + 1;
        break;
      case 'ArrowLeft':
        if (item.expanded) this.toggleRow(item.span.id);
        else if (item.parent !== null) next = Math.max(0, items.findIndex((i) => i.span.id === item.parent));
        break;
      case '*':
        this.collapsed = {};
        break;
      case 'Enter':
      case ' ':
        this.select(item.span.id);
        if (event.key === 'Enter') this.enterDetail?.();
        return false;
      default:
        return true;
    }
    this.focusRow(items[next].span.id);
    return false;
  }

  private readonly onWheel = (event: WheelEvent): void => {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    const deltaY = event.deltaY * (event.deltaMode === 1 ? LINE_PX : 1);
    this.wheelZoom = clamp((this.wheelZoom ?? this.zoom) * 1.25 ** (-deltaY / 100), 1, MAX_ZOOM);
    this.wheelX = event.clientX;
    this.frame ||= requestAnimationFrame(() => this.applyWheelZoom());
  };

  /** Keeps the time under the pointer in place: the track grows by the zoom ratio and only scrolling moves it. */
  private applyWheelZoom(): void {
    this.frame = 0;
    const zoom = this.wheelZoom;
    this.wheelZoom = null;
    if (zoom === null || zoom === this.zoom) return;
    const rect = this.ruler?.getBoundingClientRect();
    const at = rect?.width ? clamp((this.wheelX - rect.left) / rect.width, 0, 1) : 0;
    const ratio = zoom / this.zoom;
    this.zoom = zoom;
    // Set now so the grid has its new width before scrolling
    this.grid?.style.setProperty('--wf-zoom', String(zoom));
    if (this.scroller && rect) this.scroller.scrollLeft += at * rect.width * (ratio - 1);
  }

  private readonly onDragStart = (event: PointerEvent): void => {
    if (event.button !== 0 || !this.ruler) return;
    event.preventDefault();
    this.ruler.setPointerCapture?.(event.pointerId);
    this.dragFrom = event.clientX;
    this.dragging = true;
    this.drawBand(event.clientX);
    this.ruler.addEventListener('pointermove', this.onDragMove);
    this.ruler.addEventListener('pointerup', this.onDragEnd);
    this.ruler.addEventListener('lostpointercapture', this.endDrag);
    document.addEventListener('keydown', this.onDragKey, true);
  };

  private readonly onDragMove = (event: PointerEvent): void => this.drawBand(event.clientX);

  private readonly onDragKey = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    this.endDrag();
  };

  private readonly onDragEnd = (event: PointerEvent): void => {
    const from = this.dragFrom;
    this.endDrag();
    const rect = this.ruler?.getBoundingClientRect();
    if (Math.abs(event.clientX - from) < MIN_DRAG_PX || !rect?.width) return;
    const [a, b] = this.trackRange(rect, from, event.clientX);
    const zoom = Math.min(MAX_ZOOM, 1 / (b - a));
    const visible = rect.width / this.zoom;
    this.zoom = zoom;
    this.grid?.style.setProperty('--wf-zoom', String(zoom));
    if (this.scroller) this.scroller.scrollLeft = a * visible * zoom;
  };

  private readonly endDrag = (): void => {
    if (!this.dragging) return;
    this.dragging = false;
    this.ruler?.removeEventListener('pointermove', this.onDragMove);
    this.ruler?.removeEventListener('pointerup', this.onDragEnd);
    this.ruler?.removeEventListener('lostpointercapture', this.endDrag);
    document.removeEventListener('keydown', this.onDragKey, true);
  };

  /** Fractions of the full track, which do not depend on the zoom. */
  private trackRange(rect: DOMRect, x1: number, x2: number): [number, number] {
    const at = (x: number) => clamp((x - rect.left) / rect.width, 0, 1);
    return [Math.min(at(x1), at(x2)), Math.max(at(x1), at(x2))];
  }

  private drawBand(x: number): void {
    const rect = this.ruler?.getBoundingClientRect();
    if (!rect?.width) return;
    const [a, b] = this.trackRange(rect, this.dragFrom, x);
    this.bandLeft = pct(a * 100);
    this.bandWidth = pct((b - a) * 100);
  }

  private focusRow(id: number): void {
    this.focusId = id;
    queueMicrotask(() => this.root?.querySelector<HTMLElement>(`[id="wf-row-${id}"]`)?.focus());
  }

  private setZoom(zoom: number): void {
    this.zoom = zoom;
    const id = this.selectedId ?? this.tabStop;
    // After the next render, so the bar sits at its new place
    setTimeout(() => this.root?.querySelector(`[id="wf-row-${id}"] .wf-bar`)?.scrollIntoView?.({ block: 'nearest', inline: 'center' }));
  }
}
