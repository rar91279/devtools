import type { Judgement } from '../hook/agent-tools';
import type { Activity, SlowInteraction } from '../shared/types';
import { duration, rankComponents } from '../shared/profile';

const MAX_COMPONENTS = 5;
const MAX_BINDINGS = 3;
const round = (ms: number) => Math.round(ms * 10) / 10;

function bindingsOf(activity: Activity) {
  const bindings = new Map<string, { expression: string; target?: string; ms: number; count: number }>();
  for (const span of activity.spans) {
    for (const { expression, target, time, count } of span.bindings ?? []) {
      const key = `${expression}|${target}`;
      const binding = bindings.get(key) ?? { expression, target, ms: 0, count: 0 };
      bindings.set(key, { ...binding, ms: binding.ms + time, count: binding.count + count });
    }
  }
  return [...bindings.values()].sort((a, b) => b.ms - a.ms).slice(0, MAX_BINDINGS).map((binding) => ({ ...binding, ms: round(binding.ms) }));
}

const filled = <T>(list: T[]) => (list.length ? list : undefined);

function report(activity: Activity) {
  const { spans, trigger, cause } = activity;
  const slowest = spans.reduce((top, next) => (duration(next) > duration(top) ? next : top), spans[0]);
  return {
    trigger,
    ms: duration(activity),
    spans: spans.length,
    slowest: slowest && { kind: slowest.kind, label: slowest.label, name: slowest.name, componentId: slowest.componentId, ms: duration(slowest) },
    cause: cause?.label,
    components: filled(rankComponents([spans], false).slice(0, MAX_COMPONENTS).map(({ componentId, name, total, own, waiting }) => ({ componentId, name, ms: round(total), own: round(own), waiting: round(waiting) }))),
    bindings: filled(bindingsOf(activity)),
  };
}

export const profile: Judgement['profile'] = ({ truncated, activities, interactions }) => ({
  truncated,
  activities: activities.map(report),
  interactions: filled((interactions ?? []).map(({ type, target, componentId, componentName, duration: ms }: SlowInteraction) => ({ type, target, componentId, componentName, ms }))),
});
