import { bindable, INode, queueTask, resolve } from 'aurelia';
import { readPref, splitPrefKey, writePref } from '../preferences';

export type SplitOrientation = 'vertical' | 'horizontal';

const STACK_BELOW_PX = 720;
const STEP_PX = 16;
const SHIFT_STEP_PX = 64;
const DEFAULT_STACKED_RATIO = 0.4;
const KEYS: Record<SplitOrientation, Record<string, number>> = {
  vertical: { ArrowLeft: -1, ArrowRight: 1 },
  horizontal: { ArrowUp: -1, ArrowDown: 1 },
};

const parseRatio = (raw: string): number | undefined => {
  const value = Number(raw);
  return raw.trim() !== '' && value > 0 && value < 1 ? value : undefined;
};

let nextId = 0;

export class SplitPane {
  @bindable storageKey = 'split';
  @bindable defaultRatio = 0.35;
  @bindable minStart = 200;
  @bindable minEnd = 240;
  @bindable label = 'Resize panes';
  /** Set (to a value that changes with the start rows) to size the stacked start part to its content until a ratio is stored. */
  @bindable fitStart: unknown = undefined;

  readonly startId = `split-start-${++nextId}`;
  width = 0;
  height = 0;
  ratios: Record<SplitOrientation, number> = { vertical: 0.35, horizontal: DEFAULT_STACKED_RATIO };
  isDragging = false;
  fitPx = 0;
  splitEl?: HTMLElement;
  startEl?: HTMLElement;

  private readonly host = resolve(INode) as HTMLElement;
  private observer: ResizeObserver | null = null;
  private storedStacked = false;

  binding(): void {
    this.ratios = {
      vertical: readPref(splitPrefKey(this.storageKey, 'v'), parseRatio, this.defaultRatio),
      horizontal: readPref(splitPrefKey(this.storageKey, 'h'), parseRatio, DEFAULT_STACKED_RATIO),
    };
    this.storedStacked = readPref(splitPrefKey(this.storageKey, 'h'), parseRatio, undefined) !== undefined;
  }

  attached(): void {
    this.fitStartChanged();
    if (typeof ResizeObserver !== 'function') return;
    this.observer = new ResizeObserver(([entry]) => this.resize(entry.contentRect.width, entry.contentRect.height));
    this.observer.observe(this.host);
  }

  detaching(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  resize(width: number, height: number): void {
    const before = this.orientation;
    this.width = width;
    this.height = height;
    if (before !== 'horizontal' && this.orientation === 'horizontal') this.fitStartChanged();
  }

  get orientation(): SplitOrientation {
    return this.width > 0 && this.width < STACK_BELOW_PX ? 'horizontal' : 'vertical';
  }

  get size(): number {
    return this.orientation === 'vertical' ? this.width : this.height;
  }

  get maxStart(): number {
    return Math.max(this.minStart, this.size - this.minEnd);
  }

  get startSize(): number {
    const ratioSize = Math.round(this.ratios[this.orientation] * this.size);
    return this.clamp(this.isFitting && this.fitPx > 0 ? Math.min(this.fitPx, ratioSize) : ratioSize);
  }

  get isFitting(): boolean {
    return this.fitStart !== undefined && this.orientation === 'horizontal' && !this.storedStacked;
  }

  fitStartChanged(): void {
    if (this.fitStart !== undefined && !this.storedStacked) queueTask(() => this.measureStart());
  }

  get valueNow(): number {
    return this.percent(this.startSize);
  }

  get valueMin(): number {
    return this.percent(this.minStart);
  }

  get valueMax(): number {
    return this.percent(this.maxStart);
  }

  get splitStyle(): string {
    return `--split-start: ${this.startSize}px`;
  }

  onKeydown(event: KeyboardEvent): void {
    const direction = KEYS[this.orientation][event.key];
    if (direction) this.setStart(this.startSize + direction * (event.shiftKey ? SHIFT_STEP_PX : STEP_PX));
    else if (event.key === 'Home') this.setStart(this.minStart);
    else if (event.key === 'End') this.setStart(this.maxStart);
    else if (event.key === 'Enter') this.reset();
    else return;
    event.preventDefault();
  }

  reset(): void {
    this.store(this.orientation === 'vertical' ? this.defaultRatio : DEFAULT_STACKED_RATIO);
  }

  onPointerDown(event: PointerEvent): void {
    (event.target as Element).setPointerCapture?.(event.pointerId);
    this.isDragging = true;
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDragging) return;
    const rect = this.host.getBoundingClientRect();
    this.setStart(this.orientation === 'vertical' ? event.clientX - rect.left : event.clientY - rect.top);
  }

  onPointerUp(event: PointerEvent): void {
    (event.target as Element).releasePointerCapture?.(event.pointerId);
    this.isDragging = false;
  }

  private setStart(px: number): void {
    if (this.size > 0) this.store(this.clamp(px) / this.size);
  }

  private store(ratio: number): void {
    if (this.orientation === 'horizontal') this.storedStacked = true;
    this.ratios[this.orientation] = ratio;
    writePref(splitPrefKey(this.storageKey, this.orientation === 'vertical' ? 'v' : 'h'), String(ratio));
  }

  private measureStart(): void {
    const content = this.startEl?.firstElementChild as HTMLElement | null | undefined;
    if (!content || !this.splitEl || this.orientation !== 'horizontal') return;
    // the start content fills its part, so its natural height shows only at zero size
    this.splitEl.style.setProperty('--split-start', '0px');
    this.fitPx = content.scrollHeight;
    this.splitEl.style.setProperty('--split-start', `${this.startSize}px`);
  }

  private clamp(px: number): number {
    return Math.min(Math.max(px, this.minStart), this.maxStart);
  }

  private percent(px: number): number {
    return this.size > 0 ? Math.round((px / this.size) * 100) : 0;
  }
}
