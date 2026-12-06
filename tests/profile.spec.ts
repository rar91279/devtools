import { describe, it, expect } from 'bun:test';
import { formatMs, frameSummary, layoutFlame, longestFrame, rankFrame, selfTime, toFrameProfile } from '@/shared/profile';
import type { ProfileFrame, ProfileSnapshotV3, ProfileSpan, WaterfallSpan } from '@/shared/types';

const span = (componentId: string, start: number, end: number, parentId: string | null = null, extra: Partial<ProfileSpan> = {}): ProfileSpan => ({
  componentId,
  name: componentId,
  hook: 'activate',
  start,
  end,
  parentId,
  ...extra,
});
const frame = (spans: ProfileSpan[], updates: ProfileFrame['updates'] = [], index = 0): ProfileFrame => ({
  index,
  start: Math.min(...spans.map((s) => s.start), 0),
  end: Math.max(...spans.map((s) => s.end), 0),
  spans,
  updates,
});

describe('selfTime', () => {
  it('subtracts the union of direct children, clamped to the parent', () => {
    const parent = span('app', 0, 10);
    const spans = [parent, span('a', 1, 4, 'app'), span('b', 3, 6, 'app'), span('c', 8, 14, 'app'), span('d', 1, 2, 'a')];
    expect(selfTime(parent, spans)).toBe(10 - 5 - 2);
  });

  it('leaves out the awaited time at the end of the span', () => {
    const parent = span('app', 0, 10, null, { awaited: 6 });
    expect(selfTime(parent, [parent, span('a', 1, 3, 'app'), span('b', 5, 8, 'app')])).toBe(4 - 2);
  });

  it('never goes below zero', () => {
    const parent = span('app', 0, 2);
    expect(selfTime(parent, [parent, span('a', 0, 5, 'app')])).toBe(0);
  });
});

describe('rankFrame', () => {
  it('orders by self time plus update time', () => {
    const f = frame([span('app-root', 0, 5), span('user-card', 0.5, 4.5, 'app-root')], [{ componentId: 'user-card', name: 'user-card', count: 3, time: 2, start: 1 }]);
    const ranked = rankFrame(f);
    expect(ranked.map((r) => [r.name, r.total, r.updates])).toEqual([['user-card', 6, 3], ['app-root', 1, 0]]);
  });

  it('lists components that only updated', () => {
    const f = frame([], [{ componentId: 'aui-2', name: 'counter', count: 2, time: 0.5, start: 0 }]);
    expect(rankFrame(f)).toEqual([{ componentId: 'aui-2', name: 'counter', self: 0, awaited: 0, update: 0.5, updates: 2, total: 0.5 }]);
  });

  it('sums awaited time per component apart from the ranked total', () => {
    const f = frame([span('app', 0, 10, null, { awaited: 8 }), span('card', 0, 1, 'app'), span('card', 2, 7, 'app', { awaited: 4 })]);
    expect(rankFrame(f).map((r) => [r.name, r.total, r.awaited])).toEqual([['card', 2, 4], ['app', 1, 8]]);
  });
});

describe('layoutFlame', () => {
  it('puts children one row below their parent in depth-first order', () => {
    const f = frame([span('app', 0, 10), span('b', 6, 9, 'app'), span('a', 1, 5, 'app'), span('a1', 2, 3, 'a')]);
    const bars = layoutFlame(f, 1000);
    expect(bars.map((b) => [b.span?.componentId, b.depth])).toEqual([['app', 0], ['a', 1], ['a1', 2], ['b', 1]]);
    expect(bars[0]).toMatchObject({ x: 0, width: 1000, label: 'app activate 10.0 ms' });
    expect(bars[1]).toMatchObject({ x: 100, width: 400 });
  });

  it('draws spans that took less than the clock resolution across the whole width', () => {
    const f = frame([], [{ componentId: 'counter', name: 'counter', count: 1, time: 0, start: 5 }]);
    expect(layoutFlame(f, 300)).toMatchObject([{ x: 0, width: 300, label: 'counter update 0.0 ms' }]);
  });

  it('draws update time as a bar under its own span, or as a root without one', () => {
    const f = frame([span('app', 0, 10)], [{ componentId: 'app', name: 'app', count: 2, time: 3, start: 2 }, { componentId: 'counter', name: 'counter', count: 1, time: 1, start: 12 }]);
    const bars = layoutFlame(f, 130);
    expect(bars.map((b) => [b.label, b.depth])).toEqual([['app activate 10.0 ms', 0], ['app update 3.0 ms', 1], ['counter update 1.0 ms', 0]]);
    expect(bars[1]).toMatchObject({ x: 20, width: 30 });
  });

  it('gives a bar its awaited share as a fraction of its width', () => {
    const bars = layoutFlame(frame([span('app', 0, 10, null, { awaited: 4 }), span('a', 0, 5, 'app')]), 100);
    expect(bars.map((b) => b.awaitedShare)).toEqual([0.4, 0]);
  });

  it('treats a span whose parent has no span in the frame as a root', () => {
    const bars = layoutFlame(frame([span('a', 0, 1, 'gone')]), 100);
    expect(bars[0].depth).toBe(0);
  });

  it('merges spans narrower than 1 px into one bar per row', () => {
    const spans = [span('app', 0, 1000)];
    for (let i = 0; i < 50; i++) spans.push(span(`s${i}`, i * 2, i * 2 + 0.5, 'app'));
    const bars = layoutFlame(frame(spans), 100);
    expect(bars).toHaveLength(2);
    expect(bars[1]).toMatchObject({ depth: 1, count: 50, label: '50 small spans' });
    expect(bars[1].width).toBeGreaterThanOrEqual(1);
  });

  it('lays out 20,000 spans within the time bound and the SVG node budget', () => {
    const spans = [span('app', 0, 1000)];
    for (let i = 0; i < 19999; i++) spans.push(span(`c${i % 40}`, (i % 1000) * 0.9, (i % 1000) * 0.9 + 0.05 + (i % 7), 'app', { name: `item-${i % 40}` }));
    const t = performance.now();
    const bars = layoutFlame(frame(spans), 1200);
    const ranked = rankFrame(frame(spans));
    expect(performance.now() - t).toBeLessThan(500);
    expect(bars.length).toBeLessThanOrEqual(2000);
    expect(ranked.length).toBe(41);
  });
});

describe('frame helpers', () => {
  it('selects the longest frame and summarises it', () => {
    const frames = [2, 9, 4].map((ms, index) => ({ index, start: index * 100, end: index * 100 + ms, spans: [span('a', index * 100, index * 100 + 1)], updates: [] }));
    expect(longestFrame(frames)).toBe(1);
    expect(frameSummary(frames[1])).toBe('Frame 2: 9.0 ms, 1 component');
    expect(formatMs(0.04)).toBe('0.0');
  });
});

describe('toFrameProfile', () => {
  const v3 = (spans: WaterfallSpan[], extra: Partial<ProfileSnapshotV3> = {}): ProfileSnapshotV3 => ({
    version: 3,
    timeOrigin: 1,
    startedAt: 0,
    stoppedAt: 50,
    truncated: false,
    activities: [{ index: 0, start: 0, end: 40, trigger: { kind: 'updates', text: 'Updates' }, spans }],
    otherRequests: [],
    ...extra,
  });

  it('maps an activity to a frame with its activations, waiting time and updates', () => {
    const snap = v3([
      { id: 1, parent: null, kind: 'navigation', label: '/users/1', start: 0, end: 40 },
      { id: 2, parent: 1, kind: 'activate', label: 'activate', componentId: 'aui-1', name: 'app', start: 1, end: 30, waiting: 20 },
      { id: 3, parent: 2, kind: 'hook', label: 'binding', componentId: 'aui-1', name: 'app', start: 2, end: 25, waiting: 20 },
      { id: 4, parent: 3, kind: 'activate', label: 'activate', componentId: 'aui-2', name: 'child', start: 26, end: 28 },
      { id: 5, parent: null, kind: 'compile', label: 'child template compiled', name: 'child', start: 26, end: 27 },
      { id: 6, parent: null, kind: 'update', label: 'updates', componentId: 'aui-2', name: 'child', start: 29, end: 31, count: 3 },
    ]);
    expect(toFrameProfile(snap)).toEqual({
      version: 2,
      startedAt: 0,
      stoppedAt: 50,
      truncated: false,
      frames: [{
        index: 0,
        start: 0,
        end: 40,
        spans: [
          { componentId: 'aui-1', name: 'app', hook: 'activate', start: 1, end: 30, parentId: null, awaited: 20 },
          { componentId: 'aui-2', name: 'child', hook: 'activate', start: 26, end: 28, parentId: 'aui-1' },
        ],
        updates: [{ componentId: 'aui-2', name: 'child', count: 3, time: 2, start: 29 }],
      }],
    });
  });

  it('says truncated for either cap', () => {
    expect(toFrameProfile(v3([], { truncated: 'spans' })).truncated).toBe(true);
  });
});
