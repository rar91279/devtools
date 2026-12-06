import type { Activity, SlowInteraction } from '../shared/types';

export const MAX_COMPARISON_ROWS = 200;
export const SLOW_INTERACTIONS = 'Slow interactions';

export interface ProfileComparisonRow {
  key: string;
  component: string;
  step: string;
  before: number | null;
  after: number | null;
  change: number;
  beforeCount?: number;
  afterCount?: number;
}

export function matchActivity(after: Activity, before: Activity[]): number | null {
  const same = before.findIndex((a) => a.trigger.kind === after.trigger.kind && a.trigger.text === after.trigger.text);
  if (same >= 0) return same;
  return after.index < before.length ? after.index : null;
}

function sums(activity: Activity | null): Map<string, { component: string; step: string; total: number }> {
  const totals = new Map<string, { component: string; step: string; total: number }>();
  for (const span of activity?.spans ?? []) {
    const key = `${span.name ?? ''}|${span.kind}|${span.label}`;
    const entry = totals.get(key) ?? { component: span.name ?? '–', step: span.label, total: 0 };
    entry.total += span.end - span.start;
    totals.set(key, entry);
  }
  return totals;
}

function slowIn(activity: Activity | null, interactions: SlowInteraction[]): { count: number; longest: number | null } {
  const inside = activity ? interactions.filter((i) => i.start >= activity.start && i.start <= activity.end) : [];
  return { count: inside.length, longest: inside.length ? Math.max(...inside.map((i) => i.duration)) : null };
}

export function compareActivities(before: Activity | null, after: Activity, beforeInteractions: SlowInteraction[], afterInteractions: SlowInteraction[]): { rows: ProfileComparisonRow[]; more: number } {
  const was = sums(before);
  const now = sums(after);
  const rows: ProfileComparisonRow[] = [...new Set([...was.keys(), ...now.keys()])].map((key) => {
    const b = was.get(key);
    const a = now.get(key);
    const before = b?.total ?? null;
    const after = a?.total ?? null;
    return { key, component: (a ?? b)!.component, step: (a ?? b)!.step, before, after, change: (after ?? 0) - (before ?? 0) };
  });
  rows.sort((x, y) => Math.abs(y.change) - Math.abs(x.change) || (x.key < y.key ? -1 : x.key > y.key ? 1 : 0));
  const slowBefore = slowIn(before, beforeInteractions);
  const slowAfter = slowIn(after, afterInteractions);
  const slow: ProfileComparisonRow = {
    key: SLOW_INTERACTIONS,
    component: '–',
    step: SLOW_INTERACTIONS,
    before: slowBefore.longest,
    after: slowAfter.longest,
    change: (slowAfter.longest ?? 0) - (slowBefore.longest ?? 0),
    beforeCount: slowBefore.count,
    afterCount: slowAfter.count,
  };
  return { rows: [...rows.slice(0, MAX_COMPARISON_ROWS), slow], more: Math.max(0, rows.length - MAX_COMPARISON_ROWS) };
}
