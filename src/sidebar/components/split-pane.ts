import { bindable, INode, resolve } from 'aurelia';
import { readPref, splitPrefKey, writePref } from '../preferences';

export type SplitOrientation = 'vertical' | 'horizontal';

const STACK_BELOW_PX = 720;
const STACKED_LEAST_PX = 96;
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
  @bindable stackedStart?: number | string;
  /** The largest share of the height the stacked start size takes */
  @bindable stackedMaxRatio = 1;
  /** The least height the start pane opens with when stacked; the user can still make it lower */
  @bindable stackedLeast: number | string = 0;

  readonly startId = `split-start-${++nextId}`;
  width = 0;
  height = 0;
  ratios: Record<SplitOrientation, number | undefined> = { vertical: 0.35, horizontal: undefined };
  isDragging = false;

  private readonly host = resolve(INode) as HTMLElement;
  private observer: ResizeObserver | null = null;

  binding(): void {
    this.ratios = {
      vertical: readPref(splitPrefKey(this.storageKey, 'v'), parseRatio, this.defaultRatio),
      horizontal: readPref(splitPrefKey(this.storageKey, 'h'), parseRatio, undefined),
    };
  }

  attached(): void {
    if (typeof ResizeObserver !== 'function') return;
    this.observer = new ResizeObserver(([entry]) => this.resize(entry.contentRect.width, entry.contentRect.height));
    this.observer.observe(this.host);
  }

  detaching(): void {
    this.observer?.disconnect();
    this.observer = null;
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  get orientation(): SplitOrientation {
    return this.width > 0 && this.width < STACK_BELOW_PX ? 'horizontal' : 'vertical';
  }

  get size(): number {
    return this.orientation === 'vertical' ? this.width : this.height;
  }

  get minNow(): number {
    const least = this.least(this.minStart);
    return this.orientation === 'horizontal' && this.stackedStart ? Math.min(least, Number(this.stackedStart)) : least;
  }

  get maxStart(): number {
    return Math.max(this.minNow, this.size - this.least(this.minEnd));
  }

  get startSize(): number {
    if (!this.width) return Number(this.stackedStart) || this.minStart;
    const ratio = this.ratios[this.orientation];
    if (ratio === undefined && this.stackedStart) return this.clamp(Math.min(Number(this.stackedStart), Math.round(this.stackedMaxRatio * this.size)));
    if (ratio === undefined) return this.clamp(Math.max(Number(this.stackedLeast), Math.round(DEFAULT_STACKED_RATIO * this.size)));
    return this.clamp(Math.round(ratio * this.size));
  }

  get valueNow(): number {
    return this.percent(this.startSize);
  }

  get valueMin(): number {
    return this.percent(this.minNow);
  }

  get valueMax(): number {
    return this.percent(this.maxStart);
  }

  get splitStyle(): string {
    return `--split-start: ${this.startSize}px`;
  }

  onKeydown(event: KeyboardEvent): void {
    this.measure();
    const direction = KEYS[this.orientation][event.key];
    if (direction) this.setStart(this.startSize + direction * (event.shiftKey ? SHIFT_STEP_PX : STEP_PX));
    else if (event.key === 'Home') this.setStart(this.minNow);
    else if (event.key === 'End') this.setStart(this.maxStart);
    else if (event.key === 'Enter') this.reset();
    else return;
    event.preventDefault();
  }

  reset(): void {
    this.store(this.orientation === 'vertical' ? this.defaultRatio : undefined);
  }

  onPointerDown(event: PointerEvent): void {
    (event.target as Element).setPointerCapture?.(event.pointerId);
    this.isDragging = true;
  }

  onPointerMove(event: PointerEvent): void {
    if (!this.isDragging) return;
    const rect = this.measure();
    this.setStart(this.orientation === 'vertical' ? event.clientX - rect.left : event.clientY - rect.top);
  }

  onPointerUp(event: PointerEvent): void {
    (event.target as Element).releasePointerCapture?.(event.pointerId);
    this.isDragging = false;
  }

  private measure(): DOMRect {
    const rect = this.host.getBoundingClientRect();
    if (rect.width > 0) this.resize(rect.width, rect.height);
    return rect;
  }

  private setStart(px: number): void {
    if (this.size > 0) this.store(this.clamp(px) / this.size);
  }

  private store(ratio: number | undefined): void {
    this.ratios[this.orientation] = ratio;
    writePref(splitPrefKey(this.storageKey, this.orientation === 'vertical' ? 'v' : 'h'), String(ratio ?? ''));
  }

  private least(px: number): number {
    return this.orientation === 'horizontal' ? Math.min(px, STACKED_LEAST_PX) : px;
  }

  private clamp(px: number): number {
    return Math.min(Math.max(px, this.minNow), this.maxStart);
  }

  private percent(px: number): number {
    return this.size > 0 ? Math.round((px / this.size) * 100) : 0;
  }
}
