import { describe, it, expect, mock } from 'bun:test';
import { createProfiler, MAX_FRAMES, MAX_SPANS } from '@/hook/profiler';
import type { ProfileSnapshot, ProfilingStatus } from '@/shared/types';

function setup(opts: { v1?: boolean } = {}) {
  let t = 100;
  let frames: Array<() => void> = [];
  let timers: Array<{ at: number; fn: () => void }> = [];
  const el = (name: string, parent: any = null) => ({ vmKind: 'customElement', definition: { name }, parent });
  const app = el('app');
  const counter = el('counter', { vmKind: 'synthetic', parent: app });
  const ids = new Map<unknown, string>([[app, 'aui-1'], [counter, 'aui-2']]);
  const binding = {};
  const onChange = mock((_on: boolean) => {});
  const now = mock(() => t);
  const profiler = createProfiler({
    now,
    raf: mock((fn: () => void) => (frames.push(fn), frames.length)),
    setTimeout: (fn: () => void, ms: number) => timers.push({ at: t + ms, fn }),
    isV1: () => !!opts.v1,
    getInstanceId: (c) => ids.get(c) ?? 'aui-?',
    componentOf: (b) => (b === binding ? counter : null),
    onChange,
  });
  const frame = () => {
    const run = frames;
    frames = [];
    run.forEach((fn) => fn());
  };
  const advance = (ms: number) => {
    t += ms;
    const due = timers.filter((x) => x.at <= t);
    timers = timers.filter((x) => x.at > t);
    due.forEach((x) => x.fn());
  };
  const activate = (c: any, ms = 1) => {
    const start = profiler.begin();
    t += ms;
    profiler.span(c, 'activate', start);
  };
  const stop = () => profiler.stop() as ProfileSnapshot;
  return { profiler, app, counter, binding, frame, advance, activate, stop, now, onChange, tick: (ms: number) => (t += ms), pendingFrames: () => frames.length };
}

describe('profiler hook contract', () => {
  it('records one activate span in one frame between start and stop', () => {
    const s = setup();
    expect(s.profiler.start()).toEqual({ recording: true, frames: 0, spans: 0, truncated: false });
    expect(s.onChange).toHaveBeenCalledWith(true);
    s.activate(s.counter, 3);
    const snap = s.stop();
    expect(snap).toMatchObject({ version: 2, truncated: false });
    expect(snap.frames).toHaveLength(1);
    expect(snap.frames[0].spans).toEqual([{ componentId: 'aui-2', name: 'counter', hook: 'activate', start: 100, end: 103, parentId: 'aui-1' }]);
    expect(s.onChange).toHaveBeenLastCalledWith(false);
    expect(s.profiler.status()).toEqual({ recording: false, frames: 0, spans: 0, truncated: false });
  });

  it('is unsupported on Aurelia 1', () => {
    const s = setup({ v1: true });
    expect(s.profiler.start()).toEqual({ error: 'unsupported' });
    expect(s.profiler.on).toBe(false);
  });

  it('reports not recording on stop without a recording', () => {
    expect(setup().profiler.stop()).toEqual({ error: 'not recording' });
  });

  it('ignores records while off and never reads the clock', () => {
    const s = setup();
    expect(s.profiler.on).toBe(false);
    expect(s.now).not.toHaveBeenCalled();
    expect(s.pendingFrames()).toBe(0);
  });
});

describe('profiler frames', () => {
  it('closes a frame on the next animation frame and opens a new one on the next record', () => {
    const s = setup();
    s.profiler.start();
    s.activate(s.counter);
    s.activate(s.app);
    expect(s.pendingFrames()).toBe(1);
    s.frame();
    expect(s.pendingFrames()).toBe(0);
    s.tick(10);
    s.activate(s.counter);
    const snap = s.stop();
    expect(snap.frames.map((f) => [f.index, f.spans.length])).toEqual([[0, 2], [1, 1]]);
    expect(snap.frames[0].end).toBeLessThanOrEqual(snap.frames[1].start);
  });

  it('closes a frame after 100 ms when no animation frame comes', () => {
    const s = setup();
    s.profiler.start();
    s.activate(s.counter);
    s.advance(100);
    s.activate(s.counter);
    expect(s.stop().frames).toHaveLength(2);
  });

  it('keeps an async span in its start frame with its full duration', () => {
    const s = setup();
    s.profiler.start();
    const start = s.profiler.begin();
    s.frame();
    s.tick(50);
    s.profiler.span(s.counter, 'activate', start);
    const [frame] = s.stop().frames;
    expect(frame.spans[0]).toMatchObject({ start: 100, end: 150, async: true });
  });

  it('records the time a hook awaited after it returned', () => {
    const s = setup();
    s.profiler.start();
    const start = s.profiler.begin();
    s.tick(2);
    const returned = s.profiler.now();
    s.tick(30);
    s.profiler.span(s.counter, 'activate', start, returned);
    expect(s.stop().frames[0].spans[0]).toMatchObject({ start: 100, end: 132, awaited: 30 });
  });

  it('adds update count and time per component per frame', () => {
    const s = setup();
    s.profiler.start();
    let start = s.profiler.begin();
    s.tick(2);
    s.profiler.update(s.binding, start);
    start = s.profiler.begin();
    s.tick(1);
    s.profiler.update(s.binding, start);
    expect(s.stop().frames[0].updates).toEqual([{ componentId: 'aui-2', name: 'counter', count: 2, time: 3, start: 100 }]);
  });
});

describe('profiler caps', () => {
  it('stops at the frame cap and keeps the profile for stop', () => {
    const s = setup();
    s.profiler.start();
    for (let i = 0; i <= MAX_FRAMES; i++) {
      s.activate(s.counter);
      s.frame();
    }
    expect(s.profiler.status()).toEqual({ recording: false, frames: 500, spans: 500, truncated: true });
    const snap = s.stop();
    expect(snap.truncated).toBe(true);
    expect(snap.frames).toHaveLength(500);
  });

  it('stops at the span cap', () => {
    const s = setup();
    s.profiler.start();
    for (let i = 0; i < MAX_SPANS + 5; i++) s.activate(s.counter, 0);
    expect(s.profiler.status()).toMatchObject({ recording: false, spans: MAX_SPANS, truncated: true });
  });
});

describe('profiler and devtools', () => {
  it('stops and drops the data when DevTools closes', () => {
    const s = setup();
    s.profiler.start();
    s.activate(s.counter);
    s.profiler.drop();
    expect(s.profiler.status()).toEqual({ recording: false, frames: 0, spans: 0, truncated: false } satisfies ProfilingStatus);
    expect(s.profiler.stop()).toEqual({ error: 'not recording' });
  });
});
