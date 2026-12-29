import { describe, it, expect, beforeEach } from 'bun:test';
import './setup';
import { createInteractions, MAX_INTERACTIONS, MAX_FRAMES } from '@/hook/interactions';
import { createProfiler } from '@/hook/profiler';
import type { ProfileSnapshotV3 } from '@/shared/types';

type Callback = (list: { getEntries(): any[] }) => void;

class FakeObserver {
  static supportedEntryTypes: readonly string[] = ['event', 'long-animation-frame', 'resource'];
  static all: FakeObserver[] = [];
  options: any = null;
  disconnected = false;
  queued: any[] = [];
  constructor(public callback: Callback) {
    FakeObserver.all.push(this);
  }
  observe(options: any) {
    this.options = options;
  }
  disconnect() {
    this.disconnected = true;
  }
  takeRecords() {
    const queued = this.queued;
    this.queued = [];
    return queued;
  }
  emit(entries: any[]) {
    this.callback({ getEntries: () => entries });
  }
  static of(type: string) {
    return FakeObserver.all.find((o) => o.options?.type === type)!;
  }
}

const button = () => {
  const el = document.createElement('button');
  el.textContent = '  Slow click ';
  return el;
};
const event = (extra: Record<string, unknown> = {}) => ({ name: 'click', interactionId: 7, startTime: 100, processingStart: 104, processingEnd: 404, duration: 312, target: button(), ...extra });

function setup(owner: (node: Node) => { componentId: string; componentName: string } | null = () => ({ componentId: 'aui-1', componentName: 'app' })) {
  return createInteractions({ PerformanceObserver: FakeObserver as any }, owner);
}

describe('slow interactions', () => {
  beforeEach(() => {
    FakeObserver.all = [];
    FakeObserver.supportedEntryTypes = ['event', 'long-animation-frame', 'resource'];
  });

  it('observes events of 200 ms or more and animation frames only while recording', () => {
    const interactions = setup();
    expect(FakeObserver.all.length).toBe(0);
    interactions.start();
    expect(FakeObserver.of('event').options).toEqual({ type: 'event', durationThreshold: 200 });
    expect(FakeObserver.of('long-animation-frame').options).toEqual({ type: 'long-animation-frame' });
  });

  it('splits one entry into input delay, processing and presentation', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('event').emit([event()]);
    expect(interactions.stop()).toEqual([
      { type: 'click', target: 'button "Slow click"', componentId: 'aui-1', componentName: 'app', start: 100, duration: 312, inputDelay: 4, processing: 300, presentation: 8 },
    ]);
  });

  it('says no presentation below 0 when the browser rounds the duration down', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('event').emit([event({ processingEnd: 413 })]);
    expect(interactions.stop()[0].presentation).toBe(0);
  });

  it('groups entries by interaction id and keeps the longest', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('event').emit([event({ name: 'pointerdown', duration: 220 }), event(), event({ interactionId: 0, name: 'mousemove', duration: 400 })]);
    const result = interactions.stop()!;
    expect(result.map((i) => i.type)).toEqual(['click']);
  });

  it('describes the interaction by the entry whose handlers ran longest', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('event').emit([event({ name: 'pointerdown', startTime: 96, processingStart: 98, processingEnd: 99, duration: 320 }), event({ duration: 304 })]);
    expect(interactions.stop()!.map((i) => [i.type, i.duration, i.processing])).toEqual([['click', 304, 300]]);
  });

  it('takes the longest script of the frame that covers the processing', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('event').emit([event()]);
    FakeObserver.of('long-animation-frame').queued = [
      { startTime: 0, duration: 50, scripts: [{ duration: 40, sourceFunctionName: 'other', sourceURL: 'http://x/other.js', sourceCharPosition: 1 }] },
      {
        startTime: 98,
        duration: 320,
        scripts: [
          { duration: 20, sourceFunctionName: 'small', invoker: 'BUTTON.onclick', sourceURL: 'http://x/app.js', sourceCharPosition: 5 },
          { startTime: 103, duration: 298, sourceFunctionName: 'slowClick', invoker: 'BUTTON.onclick', sourceURL: 'http://x/app.js', sourceCharPosition: 120 },
        ],
      },
    ];
    expect(interactions.stop()![0].script).toEqual({ name: 'slowClick', url: 'http://x/app.js', charPosition: 120, duration: 298, start: 103 });
  });

  it('names the script by its invoker without a function name and keeps scripts without a url', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('event').emit([event(), event({ interactionId: 8, startTime: 1000, processingStart: 1004, processingEnd: 1300 })]);
    FakeObserver.of('long-animation-frame').emit([
      { startTime: 100, duration: 320, scripts: [{ duration: 298, sourceFunctionName: '', invoker: 'BUTTON.onclick', sourceURL: 'http://x/app.js', sourceCharPosition: 0 }] },
      { startTime: 1000, duration: 320, scripts: [{ duration: 290, sourceFunctionName: 'f', sourceURL: '', sourceCharPosition: -1 }] },
    ]);
    const [first, second] = interactions.stop()!;
    expect(first.script?.name).toBe('BUTTON.onclick');
    expect(second.script).toEqual({ name: 'f', url: '', charPosition: -1, duration: 290 });
  });

  it('disconnects both observers on stop', () => {
    const interactions = setup();
    interactions.start();
    interactions.stop();
    expect(FakeObserver.all.map((o) => o.disconnected)).toEqual([true, true]);
  });

  it('creates no observer and returns nothing without Event Timing', () => {
    FakeObserver.supportedEntryTypes = ['resource'];
    const interactions = setup();
    interactions.start();
    expect(FakeObserver.all.length).toBe(0);
    expect(interactions.stop()).toBeUndefined();
  });

  it('keeps the longest interactions up to the limit, in time order', () => {
    const interactions = setup();
    interactions.start();
    const entries = Array.from({ length: MAX_INTERACTIONS + 5 }, (_, n) => event({ interactionId: n + 1, startTime: n * 1000, processingStart: n * 1000, processingEnd: n * 1000 + 200, duration: 200 + n }));
    FakeObserver.of('event').emit(entries);
    const result = interactions.stop()!;
    expect(result.length).toBe(MAX_INTERACTIONS);
    expect(result[0].duration).toBe(205);
    expect(result.map((i) => i.start)).toEqual([...result.map((i) => i.start)].sort((a, b) => a - b));
  });

  it('describes the target by its label or text and leaves out the owner when there is none', () => {
    const interactions = setup(() => null);
    interactions.start();
    const labelled = document.createElement('a');
    labelled.setAttribute('aria-label', 'Open the user list');
    const long = document.createElement('div');
    long.textContent = 'x'.repeat(60);
    FakeObserver.of('event').emit([event({ target: labelled }), event({ interactionId: 8, target: long }), event({ interactionId: 9, target: null })]);
    expect(interactions.stop()!.map((i) => [i.target, i.componentId])).toEqual([
      ['a "Open the user list"', undefined],
      [`div "${'x'.repeat(40)}"`, undefined],
      ['an element no longer on the page', undefined],
    ]);
  });
});

describe('profiler with slow interactions', () => {
  beforeEach(() => {
    FakeObserver.all = [];
    FakeObserver.supportedEntryTypes = ['event', 'long-animation-frame'];
  });

  const profiler = () =>
    createProfiler({
      now: () => 0,
      setTimeout: () => 0,
      isV1: () => false,
      getInstanceId: () => 'aui-1',
      componentOf: () => null,
      page: { PerformanceObserver: FakeObserver as any, location: { href: 'http://x/' } },
      ownerOf: () => ({ componentId: 'aui-1', componentName: 'app' }),
    });

  it('adds the interactions to the snapshot and disconnects on stop', () => {
    const p = profiler();
    p.start();
    FakeObserver.of('event').emit([event()]);
    const snapshot = p.stop() as ProfileSnapshotV3;
    expect(snapshot.interactions?.map((i) => i.duration)).toEqual([312]);
    expect(FakeObserver.all.filter((o) => o.options.type !== 'resource').every((o) => o.disconnected)).toBe(true);
  });

  it('leaves the field out without Event Timing', () => {
    FakeObserver.supportedEntryTypes = [];
    const p = profiler();
    p.start();
    expect('interactions' in (p.stop() as ProfileSnapshotV3)).toBe(false);
  });
});

describe('slow interactions ties', () => {
  it('names the interaction after the later entry when durations tie', () => {
    FakeObserver.all = [];
    FakeObserver.supportedEntryTypes = ['event'];
    const interactions = createInteractions({ PerformanceObserver: FakeObserver as any }, () => null);
    interactions.start();
    FakeObserver.of('event').emit([event({ name: 'pointerup' }), event()]);
    expect(interactions.stop()!.map((i) => i.type)).toEqual(['click']);
  });
});

describe('long animation frames', () => {
  beforeEach(() => {
    FakeObserver.all = [];
    FakeObserver.supportedEntryTypes = ['event', 'long-animation-frame'];
  });

  const frame = (startTime: number, duration: number, scripts: any[] = []) => ({ startTime, duration, blockingDuration: duration - 50, scripts });

  it('keeps a frame with no scripts without a script', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('long-animation-frame').emit([frame(10, 120)]);
    interactions.stop();
    expect(interactions.frames()).toEqual([{ start: 10, duration: 120, blocking: 70 }]);
  });

  it('keeps the longest script of each frame', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('long-animation-frame').emit([frame(10, 180, [{ duration: 20, sourceFunctionName: 'a', sourceURL: 'http://x/a.js', sourceCharPosition: 1 }, { duration: 150, sourceFunctionName: 'renderChart', sourceURL: 'http://x/app.js', sourceCharPosition: 9 }])]);
    interactions.stop();
    expect(interactions.frames()[0].script).toEqual({ name: 'renderChart', url: 'http://x/app.js', charPosition: 9, duration: 150 });
  });

  it('keeps the 200 longest of 250 frames', () => {
    const interactions = setup();
    interactions.start();
    const observer = FakeObserver.of('long-animation-frame');
    for (let n = 0; n < 250; n++) observer.emit([frame(n * 1000, 60 + n)]);
    interactions.stop();
    const kept = interactions.frames();
    expect(MAX_FRAMES).toBe(200);
    expect(kept.length).toBe(200);
    expect(Math.min(...kept.map((f) => f.duration))).toBe(110);
  });

  it('keeps the 200 longest when more than twice as many arrive', () => {
    const interactions = setup();
    interactions.start();
    const observer = FakeObserver.of('long-animation-frame');
    for (let n = 0; n < 1000; n++) observer.emit([frame(n * 1000, 60 + ((n * 7919) % 1000))]);
    interactions.stop();
    expect(Math.min(...interactions.frames().map((f) => f.duration))).toBe(860);
  });

  it('starts empty on the next recording', () => {
    const interactions = setup();
    interactions.start();
    FakeObserver.of('long-animation-frame').emit([frame(10, 120)]);
    interactions.stop();
    interactions.start();
    interactions.stop();
    expect(interactions.frames()).toEqual([]);
  });
});

describe('profiler with long animation frames', () => {
  beforeEach(() => {
    FakeObserver.all = [];
    FakeObserver.supportedEntryTypes = ['event', 'long-animation-frame'];
  });

  it('attaches the overlapping frames longest first and leaves frames outside every activity out', () => {
    let t = 0;
    const p = createProfiler({
      now: () => t,
      setTimeout: () => 0,
      isV1: () => false,
      getInstanceId: () => 'aui-1',
      componentOf: () => null,
      page: { PerformanceObserver: FakeObserver as any, location: { href: 'http://x/' } },
      ownerOf: () => null,
    });
    p.start();
    t = 100;
    p.navigation('navigation-start', 1, '/a');
    t = 300;
    p.navigation('navigation-end', 1, '/a');
    FakeObserver.of('long-animation-frame').emit([
      { startTime: 0, duration: 60, blockingDuration: 10, scripts: [] },
      { startTime: 150, duration: 80, blockingDuration: 30, scripts: [] },
      { startTime: 120, duration: 150, blockingDuration: 100, scripts: [{ duration: 140, sourceFunctionName: 'slow', sourceURL: 'http://x/app.js', sourceCharPosition: 3 }] },
    ]);
    const [activity] = (p.stop() as ProfileSnapshotV3).activities;
    expect(activity.frames?.map((f) => f.duration)).toEqual([150, 80]);
    expect(activity.frames?.[0].script?.name).toBe('slow');
  });

  it('gives an activity with no frames no field', () => {
    let t = 0;
    const p = createProfiler({ now: () => t, setTimeout: () => 0, isV1: () => false, getInstanceId: () => 'aui-1', componentOf: () => null, page: { PerformanceObserver: FakeObserver as any, location: { href: 'http://x/' } }, ownerOf: () => null });
    p.start();
    t = 100;
    p.navigation('navigation-start', 1, '/a');
    t = 300;
    p.navigation('navigation-end', 1, '/a');
    FakeObserver.of('long-animation-frame').emit([{ startTime: 400, duration: 60, scripts: [] }]);
    const [activity] = (p.stop() as ProfileSnapshotV3).activities;
    expect('frames' in activity).toBe(false);
  });

  it('attaches at most five frames to one activity', () => {
    let t = 0;
    const p = createProfiler({ now: () => t, setTimeout: () => 0, isV1: () => false, getInstanceId: () => 'aui-1', componentOf: () => null, page: { PerformanceObserver: FakeObserver as any, location: { href: 'http://x/' } }, ownerOf: () => null });
    p.start();
    t = 100;
    p.navigation('navigation-start', 1, '/a');
    t = 900;
    p.navigation('navigation-end', 1, '/a');
    FakeObserver.of('long-animation-frame').emit(Array.from({ length: 7 }, (_, n) => ({ startTime: 100 + n * 100, duration: 51 + n, scripts: [] })));
    const [activity] = (p.stop() as ProfileSnapshotV3).activities;
    expect(activity.frames?.map((f) => f.duration)).toEqual([57, 56, 55, 54, 53]);
  });
});
