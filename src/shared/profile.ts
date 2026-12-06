import type { Activity, ProfileFrame, ProfileSnapshot, ProfileSnapshotV3, ProfileSpan, WaterfallSpan } from './types';

export interface RankedComponent {
  componentId: string;
  name: string;
  self: number;
  awaited: number;
  update: number;
  updates: number;
  total: number;
}

export interface FlameBar {
  key: string;
  x: number;
  width: number;
  depth: number;
  label: string;
  /** The part of the bar at its end that the hook spent awaiting, 0 to 1. */
  awaitedShare: number;
  /** Absent on a merged "<n> small spans" bar. */
  span?: FlameSpan;
  count?: number;
}

/** A span, or a component's binding updates in the frame drawn as one bar from its first update. */
export type FlameSpan = Omit<ProfileSpan, 'hook'> & { hook: ProfileSpan['hook'] | 'update'; updates?: number };

export const formatMs = (ms: number): string => ms.toFixed(1);

// Keeps the SVG under about 2,000 nodes; the narrowest spans beyond it join the per-row "small spans" bar
const MAX_BARS = 1900;

const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

const overlaps = (child: ProfileSpan, parent: ProfileSpan): boolean => child !== parent && child.start < parent.end && child.end > parent.start;

function childrenIndex(spans: ProfileSpan[]): Map<string, ProfileSpan[]> {
  const index = new Map<string, ProfileSpan[]>();
  for (const span of spans) {
    if (span.parentId === null) continue;
    const list = index.get(span.parentId);
    if (list) list.push(span);
    else index.set(span.parentId, [span]);
  }
  return index;
}

function selfFrom(whole: ProfileSpan, index: Map<string, ProfileSpan[]>): number {
  const span = { ...whole, end: whole.end - (whole.awaited ?? 0) };
  const intervals = (index.get(span.componentId) ?? [])
    .filter((child) => overlaps(child, span))
    .map((child) => [Math.max(child.start, span.start), Math.min(child.end, span.end)])
    .sort((a, b) => a[0] - b[0]);
  let covered = 0;
  let from = 0;
  let to = -Infinity;
  for (const [start, end] of intervals) {
    if (start > to) {
      if (to > -Infinity) covered += to - from;
      from = start;
      to = end;
    } else to = Math.max(to, end);
  }
  if (to > -Infinity) covered += to - from;
  return Math.max(0, span.end - span.start - covered);
}

/** A span's duration up to where it started awaiting, minus the union of its direct children's intervals. */
export const selfTime = (span: ProfileSpan, spans: ProfileSpan[]): number => selfFrom(span, childrenIndex(spans));

export function rankFrame(frame: ProfileFrame): RankedComponent[] {
  const index = childrenIndex(frame.spans);
  const byId = new Map<string, RankedComponent>();
  const entry = (componentId: string, name: string) => {
    let item = byId.get(componentId);
    if (!item) byId.set(componentId, (item = { componentId, name, self: 0, awaited: 0, update: 0, updates: 0, total: 0 }));
    return item;
  };
  for (const span of frame.spans) {
    const item = entry(span.componentId, span.name);
    item.self += selfFrom(span, index);
    item.awaited += span.awaited ?? 0;
  }
  for (const update of frame.updates) {
    const item = entry(update.componentId, update.name);
    item.update += update.time;
    item.updates += update.count;
  }
  for (const item of byId.values()) item.total = item.self + item.update;
  return [...byId.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name));
}

export const spanLabel = (span: FlameSpan): string => `${span.name} ${span.hook} ${formatMs(span.end - span.start)} ms`;

export function layoutFlame(frame: ProfileFrame, width: number): FlameBar[] {
  const updates: FlameSpan[] = frame.updates.map((u) => ({ componentId: u.componentId, name: u.name, hook: 'update', start: u.start, end: u.start + u.time, parentId: u.componentId, updates: u.count }));
  const spans: FlameSpan[] = [...frame.spans, ...updates].sort((a, b) => a.start - b.start || b.end - a.end);
  if (!spans.length) return [];
  const t0 = spans[0].start;
  const t1 = Math.max(...spans.map((s) => s.end));
  const scale = width / (t1 - t0 || 1);
  // Spans shorter than the clock resolution all read 0 ms; drawn across the frame so they stay visible
  const widthOf = (span: FlameSpan) => (t1 > t0 ? (span.end - span.start) * scale : width);
  const open = new Map<string, FlameSpan[]>();
  const children = new Map<FlameSpan, FlameSpan[]>();
  const roots: FlameSpan[] = [];
  for (const span of spans) {
    const parent = span.parentId === null ? undefined : open.get(span.parentId)?.find((p) => p.start <= span.start && p.end >= span.start);
    if (parent) children.get(parent)!.push(span);
    else roots.push(span);
    children.set(span, []);
    if (span.hook === 'update') continue;
    const same = open.get(span.componentId);
    if (same) same.push(span);
    else open.set(span.componentId, [span]);
  }
  const drawn = new Set(spans.filter((span) => widthOf(span) >= 1).sort((a, b) => widthOf(b) - widthOf(a)).slice(0, MAX_BARS));
  const bars: FlameBar[] = [];
  const small = new Map<number, { from: number; to: number; count: number }>();
  const stack: Array<[FlameSpan, number]> = roots.map((span) => [span, 0] as [FlameSpan, number]).reverse();
  while (stack.length) {
    const [span, depth] = stack.pop()!;
    const x = (span.start - t0) * scale;
    const w = widthOf(span);
    if (!drawn.has(span)) {
      const merged = small.get(depth);
      if (merged) {
        merged.from = Math.min(merged.from, x);
        merged.to = Math.max(merged.to, x + w);
        merged.count++;
      } else small.set(depth, { from: x, to: x + w, count: 1 });
    } else bars.push({ key: `${span.componentId}-${span.hook}-${span.start}`, x, width: w, depth, label: spanLabel(span), awaitedShare: span.awaited ? span.awaited / (span.end - span.start || 1) : 0, span });
    const kids = children.get(span)!;
    for (let i = kids.length - 1; i >= 0; i--) stack.push([kids[i], depth + 1]);
  }
  for (const [depth, { from, to, count }] of [...small].sort((a, b) => a[0] - b[0])) {
    bars.push({ key: `small-${depth}`, x: from, width: Math.max(1, to - from), depth, label: plural(count, 'small span'), awaitedShare: 0, count });
  }
  return bars;
}

export function longestFrame(frames: ProfileFrame[]): number {
  let best = 0;
  frames.forEach((frame, i) => {
    if (frame.end - frame.start > frames[best].end - frames[best].start) best = i;
  });
  return best;
}

export function frameSummary(frame: ProfileFrame): string {
  const components = new Set([...frame.spans.map((s) => s.componentId), ...frame.updates.map((u) => u.componentId)]);
  return `Frame ${frame.index + 1}: ${formatMs(frame.end - frame.start)} ms, ${plural(components.size, 'component')}`;
}

const isActivation = (span: WaterfallSpan): boolean => span.kind === 'activate' || span.kind === 'deactivate';

function activityFrame(activity: Activity): ProfileFrame {
  const byId = new Map(activity.spans.map((span) => [span.id, span]));
  const parentComponent = (span: WaterfallSpan): string | null => {
    for (let p = byId.get(span.parent!); p; p = byId.get(p.parent!)) if (isActivation(p)) return p.componentId ?? null;
    return null;
  };
  const spans: ProfileSpan[] = activity.spans.filter(isActivation).map((span) => {
    const frameSpan: ProfileSpan = { componentId: span.componentId ?? '', name: span.name ?? '', hook: span.kind as ProfileSpan['hook'], start: span.start, end: span.end, parentId: parentComponent(span) };
    if (span.waiting) frameSpan.awaited = span.waiting;
    return frameSpan;
  });
  const updates = activity.spans
    .filter((span) => span.kind === 'update')
    .map((span) => ({ componentId: span.componentId ?? '', name: span.name ?? '', count: span.count ?? 0, time: span.end - span.start, start: span.start }));
  return { index: activity.index, start: activity.start, end: activity.end, spans, updates };
}

/** Until the waterfall view: one frame per activity, hook spans folded into their activation, other kinds left out. */
export const toFrameProfile = (snapshot: ProfileSnapshotV3): ProfileSnapshot => ({
  version: 2,
  startedAt: snapshot.startedAt,
  stoppedAt: snapshot.stoppedAt,
  truncated: !!snapshot.truncated,
  frames: snapshot.activities.map(activityFrame),
});
