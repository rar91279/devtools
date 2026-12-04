import type { HookCallError, ProfileFrame, ProfileSnapshot, ProfileSpan, ProfileUpdate, ProfilingStatus } from '../shared/types';

type Controller = any;

export interface ProfilerDeps {
  now: () => number;
  raf: (fn: () => void) => unknown;
  setTimeout: (fn: () => void, ms: number) => unknown;
  isV1: () => boolean;
  getInstanceId: (controller: Controller) => string;
  /** The custom element that owns a binding, resolved at stop time. */
  componentOf: (binding: object) => Controller | null;
  /** Called when recording starts or ends, so the wrappers get patched and the update gate follows. */
  onChange?: (on: boolean) => void;
}

export type Profiler = ReturnType<typeof createProfiler>;

export const MAX_FRAMES = 500;
export const MAX_SPANS = 20000;
const FRAME_TIMEOUT_MS = 100;

interface OpenFrame {
  start: number;
  end: number | null;
  spans: ProfileSpan[];
  updates: Map<object, { count: number; time: number; start: number }>;
}

const nameOf = (controller: Controller): string => String(controller?.definition?.name ?? '');

export function createProfiler(deps: ProfilerDeps) {
  let frames: OpenFrame[] = [];
  let current: OpenFrame | null = null;
  let spans = 0;
  let truncated = false;
  let startedAt = 0;
  let stoppedAt = 0;
  let hasProfile = false;

  const parentIdOf = (controller: Controller): string | null => {
    let parent = controller.parent;
    while (parent && parent.vmKind !== 'customElement') parent = parent.parent;
    return parent ? deps.getInstanceId(parent) : null;
  };

  const halt = (reason: 'cap' | 'stop'): void => {
    profiler.on = false;
    current = null;
    stoppedAt = deps.now();
    if (reason === 'cap') truncated = true;
    deps.onChange?.(false);
  };

  const open = (t: number): void => {
    if (frames.length >= MAX_FRAMES) return halt('cap');
    const frame: OpenFrame = { start: t, end: null, spans: [], updates: new Map() };
    const close = () => {
      if (current !== frame) return;
      frame.end = deps.now();
      current = null;
    };
    frames.push(frame);
    current = frame;
    deps.raf(close);
    deps.setTimeout(close, FRAME_TIMEOUT_MS);
  };

  const frameAt = (t: number): OpenFrame | undefined => {
    for (let i = frames.length - 1; i >= 0; i--) if (frames[i].start <= t) return frames[i];
    return frames[0];
  };

  const status = (): ProfilingStatus => ({ recording: profiler.on, frames: frames.length, spans, truncated });

  const reset = (): void => {
    frames = [];
    current = null;
    spans = 0;
    truncated = false;
    hasProfile = false;
  };

  const snapshotFrame = (frame: OpenFrame, index: number): ProfileFrame => {
    const updates = new Map<string, ProfileUpdate>();
    for (const [binding, stat] of frame.updates) {
      const component = deps.componentOf(binding);
      if (!component) continue;
      const componentId = deps.getInstanceId(component);
      const entry = updates.get(componentId) ?? { componentId, name: nameOf(component), count: 0, time: 0, start: stat.start };
      entry.count += stat.count;
      entry.time += stat.time;
      entry.start = Math.min(entry.start, stat.start);
      updates.set(componentId, entry);
    }
    return {
      index,
      start: frame.start,
      end: frame.end ?? stoppedAt,
      spans: [...frame.spans].sort((a, b) => a.start - b.start || b.end - a.end),
      updates: [...updates.values()],
    };
  };

  const profiler = {
    on: false,

    /** Opens a frame when idle and returns the start time; the lifecycle and update wrappers call it only while on. */
    begin(): number {
      const t = deps.now();
      if (!current) open(t);
      return t;
    },

    now: deps.now,

    /** returned: when the hook returned a promise; the time from then until the span ends is recorded as awaited. */
    span(controller: Controller, hook: 'activate' | 'deactivate', start: number, returned?: number): void {
      if (!profiler.on) return;
      const frame = frameAt(start);
      if (!frame) return;
      const end = deps.now();
      const span: ProfileSpan = { componentId: deps.getInstanceId(controller), name: nameOf(controller), hook, start, end, parentId: parentIdOf(controller) };
      if (frame.end !== null && end > frame.end) span.async = true;
      if (returned !== undefined && end > returned) span.awaited = end - returned;
      frame.spans.push(span);
      if (++spans >= MAX_SPANS) halt('cap');
    },

    update(binding: object, start: number): void {
      if (!profiler.on) return;
      const frame = frameAt(start);
      if (!frame) return;
      const stat = frame.updates.get(binding);
      const time = deps.now() - start;
      if (stat) {
        stat.count++;
        stat.time += time;
      } else frame.updates.set(binding, { count: 1, time, start });
    },

    start(): ProfilingStatus | HookCallError {
      try {
        if (deps.isV1()) return { error: 'unsupported' };
        reset();
        startedAt = deps.now();
        hasProfile = true;
        profiler.on = true;
        deps.onChange?.(true);
        return status();
      } catch (error) {
        profiler.on = false;
        return { error: error instanceof Error ? error.message : String(error) };
      }
    },

    stop(): ProfileSnapshot | HookCallError {
      if (!hasProfile) return { error: 'not recording' };
      try {
        if (profiler.on) halt('stop');
        return { version: 2, startedAt, stoppedAt, truncated, frames: frames.map(snapshotFrame) };
      } catch (error) {
        return { error: error instanceof Error ? error.message : String(error) };
      } finally {
        reset();
      }
    },

    status,

    drop(): void {
      if (profiler.on) halt('stop');
      reset();
    },
  };
  return profiler;
}
