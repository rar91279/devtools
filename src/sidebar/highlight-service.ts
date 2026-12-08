import { DI, resolve } from 'aurelia';
import { IDebugHost } from './di';
import { PREF_HOVER_HIGHLIGHT, parseBoolean, readPref } from './preferences';

/** A component id (string) or the debug id of an element value (number). */
export type HighlightTarget = string | number;

export const IHighlightService = DI.createInterface<HighlightService>('IHighlightService', (x) => x.singleton(HighlightService));

/** The one path from DevTools rows to the page overlay: pointer wins over focus, at most one eval per frame (last wins). */
export class HighlightService {
  private readonly debugHost = resolve(IDebugHost);
  private readonly sources = new WeakSet<EventTarget>();
  private pointerId: HighlightTarget | null = null;
  private focusId: HighlightTarget | null = null;
  private pending: HighlightTarget | null = null;
  private frame = 0;

  register(el: EventTarget): void {
    this.sources.add(el);
  }

  unregister(el: EventTarget): void {
    this.sources.delete(el);
  }

  enter(id: HighlightTarget): void {
    this.pointerId = id;
    this.request(id);
  }

  leave(id: HighlightTarget): void {
    if (this.pointerId === id) this.pointerId = null;
    this.request(this.pointerId ?? this.focusId);
  }

  focus(id: string): void {
    this.focusId = id;
    if (!this.pointerId) this.request(id);
  }

  blur(id: string, next: EventTarget | null): void {
    if (this.focusId === id) this.focusId = null;
    if (next && this.sources.has(next)) return;
    if (!this.pointerId) this.request(null);
  }

  release(id: HighlightTarget): void {
    if (this.pointerId !== id && this.focusId !== id) return;
    if (this.pointerId === id) this.pointerId = null;
    if (this.focusId === id) this.focusId = null;
    this.request(this.pointerId ?? this.focusId);
  }

  /** Clears now, regardless of the setting: surface hide, Reveal and Open. */
  clear(): void {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.pointerId = this.focusId = null;
    void this.debugHost.highlight(null);
  }

  private request(id: HighlightTarget | null): void {
    if (!readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true)) return;
    this.pending = id;
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      const id = this.pending;
      void (typeof id === 'number' ? this.debugHost.highlightValue(id) : this.debugHost.highlight(id));
    });
  }
}
