import { maxOf } from './natives';
import type { InteractionScript, LongFrame, SlowInteraction } from '../shared/types';

interface Observer {
  observe(options: object): void;
  disconnect(): void;
  takeRecords?(): any[];
}

export interface InteractionPage {
  PerformanceObserver?: { new (callback: (list: { getEntries(): any[] }) => void): Observer; supportedEntryTypes?: readonly string[] };
}

export type OwnerOf = (node: Node) => { componentId: string; componentName: string } | null;

/** Chrome's "needs improvement" line for Interaction to Next Paint. */
export const SLOW_MS = 200;
export const MAX_INTERACTIONS = 100;
export const MAX_FRAMES = 200;
const MAX_TEXT = 40;

interface Frame {
  start: number;
  end: number;
  blocking: number;
  scripts: any[];
}

function describeTarget(target: Element | null | undefined): string {
  if (!target?.localName) return 'an element no longer on the page';
  const text = (target.getAttribute('aria-label') || target.textContent || '').replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT);
  return text ? `${target.localName} "${text}"` : target.localName;
}

function scriptOf(frame: Frame | undefined): InteractionScript | undefined {
  const script = frame?.scripts.reduce((a, b) => (b.duration > a.duration ? b : a), frame.scripts[0]);
  if (!script) return undefined;
  return { name: script.sourceFunctionName || script.invoker || '(anonymous)', url: script.sourceURL ?? '', charPosition: script.sourceCharPosition, duration: script.duration, start: script.startTime };
}

// The entry whose handlers ran longest describes the interaction best: a pointerdown that only waited for the click handler can last longer
const handledLonger = (a: any, b: any): boolean => {
  const processing = a.processingEnd - a.processingStart - (b.processingEnd - b.processingStart);
  return processing > 0 || (processing === 0 && a.duration >= b.duration);
};

/** Event Timing and Long Animation Frames while recording; nothing is observed outside a recording. */
export function createInteractions(page: InteractionPage, ownerOf: OwnerOf) {
  let observers: Array<{ observer: Observer; take: (entries: any[]) => void }> = [];
  let byId = new Map<number, { entry: any; interaction: SlowInteraction }>();
  let frames: Frame[] = [];
  let kept: LongFrame[] = [];
  let on = false;

  const longest = (count: number): void => {
    frames = frames.sort((a, b) => b.end - b.start - (a.end - a.start)).slice(0, count);
  };

  const onEvents = (entries: any[]): void => {
    for (const entry of entries) {
      if (!(entry.interactionId > 0) || entry.duration < SLOW_MS) continue;
      const known = byId.get(entry.interactionId);
      if (known && !handledLonger(entry, known.entry)) continue;
      const target = entry.target as Element | null;
      const owner = target ? ownerOf(target) : null;
      byId.set(entry.interactionId, {
        entry,
        interaction: {
          type: entry.name,
          target: describeTarget(target),
          ...(owner ? { componentId: owner.componentId, componentName: owner.componentName } : {}),
          start: entry.startTime,
          duration: entry.duration,
          inputDelay: entry.processingStart - entry.startTime,
          processing: entry.processingEnd - entry.processingStart,
          // the browser rounds duration to 8 ms
          presentation: maxOf(0, entry.startTime + entry.duration - entry.processingEnd),
        },
      });
    }
  };

  const onFrames = (entries: any[]): void => {
    for (const entry of entries) frames.push({ start: entry.startTime, end: entry.startTime + entry.duration, blocking: entry.blockingDuration ?? 0, scripts: entry.scripts ?? [] });
    // dropping the shorter half only when the list doubles keeps the cost per frame constant
    if (frames.length > 2 * MAX_FRAMES) longest(MAX_FRAMES);
  };

  const observe = (type: string, options: object, take: (entries: any[]) => void): void => {
    const Observer = page.PerformanceObserver!;
    const observer = new Observer((list) => take(list.getEntries()));
    observer.observe({ type, ...options });
    observers.push({ observer, take });
  };

  return {
    start(): void {
      byId = new Map();
      frames = [];
      kept = [];
      const types = page.PerformanceObserver?.supportedEntryTypes ?? [];
      on = types.includes('event');
      if (!on) return;
      try {
        observe('event', { durationThreshold: SLOW_MS }, onEvents);
        if (types.includes('long-animation-frame')) observe('long-animation-frame', {}, onFrames);
      } catch {
        on = false;
      }
    },

    /** Reads the queued entries, disconnects and returns the interactions, or undefined when the browser has no Event Timing. */
    stop(): SlowInteraction[] | undefined {
      for (const { observer, take } of observers) {
        take(observer.takeRecords?.() ?? []);
        observer.disconnect();
      }
      observers = [];
      if (!on) return undefined;
      on = false;
      const interactions = [...byId.values()]
        .map(({ entry, interaction }) => {
          const at = entry.processingStart;
          const script = scriptOf(frames.find((f) => f.start <= at && at <= f.end && f.scripts.length));
          return script ? { ...interaction, script } : interaction;
        })
        .sort((a, b) => b.duration - a.duration)
        .slice(0, MAX_INTERACTIONS)
        .sort((a, b) => a.start - b.start);
      longest(MAX_FRAMES);
      kept = frames.map((frame) => {
        const script = scriptOf(frame);
        const long: LongFrame = { start: frame.start, duration: frame.end - frame.start, blocking: frame.blocking };
        return script ? { ...long, script } : long;
      });
      frames = [];
      byId = new Map();
      return interactions;
    },

    /** The longest animation frames of the last recording, longest first. */
    frames(): LongFrame[] {
      return kept;
    },
  };
}
