import type { HookBatchMessage, HookEvent, HookEventKind } from '../shared/types';

const FLUSH_DELAY = 100;
const BATCH_SIZE = 50;

export interface StreamOptions {
  post: (batch: HookBatchMessage) => void;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: any) => void;
  cap?: number;
}

export interface HookStream {
  emit(kind: HookEventKind, payload: unknown, t?: number): void;
  setStreaming(on: boolean): void;
  isStreaming(): boolean;
}

export function createStream({ post, now, setTimeout, clearTimeout, cap = 500 }: StreamOptions): HookStream {
  let on = false;
  let seq = 0;
  let dropped = 0;
  let queue: HookEvent[] = [];
  let timer: unknown = null;
  let timerDelay = 0;

  const cancel = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };

  const schedule = (delay: number) => {
    if (timer !== null && timerDelay <= delay) return;
    cancel();
    timerDelay = delay;
    timer = setTimeout(flush, delay);
  };

  // A size flush is a 0 ms timer, so a burst queues (and can overflow the cap) before it is posted
  const scheduleFor = (length: number) => schedule(length >= BATCH_SIZE ? 0 : FLUSH_DELAY);

  function flush() {
    timer = null;
    if (!queue.length) return;
    const events = queue.splice(0, BATCH_SIZE);
    try {
      post({ source: 'aurelia-devtools-hook', v: 1, events, dropped });
      dropped = 0;
    } catch {
      dropped += events.length;
    } finally {
      if (queue.length) scheduleFor(queue.length);
    }
  }

  return {
    emit(kind, payload, t = now()) {
      if (!on) return;
      queue.push({ kind, seq: ++seq, t, payload });
      if (queue.length > cap) {
        queue.shift();
        dropped++;
      }
      scheduleFor(queue.length);
    },
    setStreaming(next) {
      on = next;
      if (!on) {
        cancel();
        queue = [];
        dropped = 0;
      }
    },
    isStreaming: () => on,
  };
}
