import type { RecordOrigin } from '../shared/types';
import { parseStack } from '../shared/stack';

const MAX_FRAMES = 20;

export interface OriginFields {
  stack?: string;
  origin?: RecordOrigin;
}

export type OriginCapture = ReturnType<typeof createOriginCapture>;

/** The caller's frames: hook frames (no URL when evaluated by DevTools, or the hook's own file) and extension frames removed. */
export function trimStack(stack: string | undefined, ownUrl?: string, maxFrames = MAX_FRAMES): string {
  return parseStack(stack)
    .filter(({ site }) => site && site.url !== ownUrl && !site.url.startsWith('chrome-extension:'))
    .slice(0, maxFrames)
    .map((frame) => frame.raw)
    .join('\n');
}

// V8 keeps 10 frames by default; the hook's own frames come first, so take a few more than are kept
export function deepStack(frames = MAX_FRAMES + 10): string | undefined {
  const v8 = Error as ErrorConstructor & { stackTraceLimit: number };
  const limit = v8.stackTraceLimit;
  v8.stackTraceLimit = frames;
  try {
    return new Error().stack;
  } finally {
    v8.stackTraceLimit = limit;
  }
}

const OWN_URL = parseStack(new Error().stack)[0]?.site?.url;

/** The page's frames leading to the current call, without the hook's own. */
export const callerStack = (maxFrames = MAX_FRAMES): string => trimStack(deepStack(maxFrames + 10), OWN_URL, maxFrames);

export function createOriginCapture(deps: { stack?: () => string | undefined }) {
  const stack = deps.stack ?? deepStack;
  let on = false;
  let own: RecordOrigin | null = null;
  return {
    set(value: boolean): true {
      on = !!value;
      return true;
    },
    /** Origin fields for a record made now; nothing (and no Error) while off, unless the extension itself is calling. */
    take(): OriginFields | undefined {
      if (own) return { origin: own };
      return on ? { stack: trimStack(stack(), OWN_URL) } : undefined;
    },
    runAs<T>(origin: RecordOrigin, run: () => T): T {
      const previous = own;
      own = origin;
      try {
        return run();
      } finally {
        own = previous;
      }
    },
  };
}
