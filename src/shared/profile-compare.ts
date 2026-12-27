import { duration } from './profile';
import type { Activity, WaterfallSpan } from './types';

export const MAX_COMPARISON_ROWS = 200;
/** Characters of a recording kept for a later comparison */
export const MAX_KEPT = 2_000_000;

export interface ProfileComparisonRow {
  key: string;
  component: string;
  step: string;
  before: number | null;
  after: number | null;
  change: number;
}

export function matchActivity(after: Activity, before: Activity[]): number | null {
  const same = before.findIndex((a) => a.trigger.kind === after.trigger.kind && a.trigger.text === after.trigger.text);
  if (same >= 0) return same;
  return after.index < before.length ? after.index : null;
}

interface Sum { component: string; step: string; total: number; span: WaterfallSpan }

function sums(activity: Activity | null): Map<string, Sum> {
  const totals = new Map<string, Sum>();
  for (const span of activity?.spans ?? []) {
    const key = `${span.name ?? ''}|${span.kind}|${span.label}`;
    const step = span.name && span.label.startsWith(`${span.name} `) ? span.label.slice(span.name.length + 1) : span.label;
    const entry = totals.get(key) ?? { component: span.name ?? '', step, total: 0, span };
    entry.total += duration(span);
    totals.set(key, entry);
  }
  return totals;
}

/** The activity with one span per compared row: far smaller, and `compareActivities` gives the same for it */
export function summed(activity: Activity): Activity {
  const { index, start, end, trigger } = activity;
  const spans = [...sums(activity).values()].map(({ span: { id, kind, label, name }, total }) => ({ id, parent: null, kind, label, name, start: 0, end: total }));
  return { index, start, end, trigger, spans };
}

/** Rows whose change rounds to 0.0 ms are only counted in `unchanged`. */
export function compareActivities(before: Activity | null, after: Activity): { rows: ProfileComparisonRow[]; more: number; unchanged: number } {
  const was = sums(before);
  const now = sums(after);
  const all: ProfileComparisonRow[] = [...new Set([...was.keys(), ...now.keys()])].map((key) => {
    const b = was.get(key);
    const a = now.get(key);
    const { component, step } = (a ?? b)!;
    const before = b?.total ?? null;
    const after = a?.total ?? null;
    return { key, component, step, before, after, change: (after ?? 0) - (before ?? 0) };
  });
  const rows = all.filter((row) => Math.round(row.change * 10) !== 0);
  rows.sort((x, y) => Math.abs(y.change) - Math.abs(x.change) || (x.key < y.key ? -1 : 1));
  return { rows: rows.slice(0, MAX_COMPARISON_ROWS), more: Math.max(0, rows.length - MAX_COMPARISON_ROWS), unchanged: all.length - rows.length };
}
