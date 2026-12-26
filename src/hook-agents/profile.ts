import type { Judgement } from '../hook/agent-tools';
import type { Activity, ProfileSnapshotV3, SlowInteraction } from '../shared/types';
import { activityText, duration, limitText, rankComponents, waitedFor } from '../shared/profile';
import { MAX_KEPT, compareActivities, matchActivity, summed } from '../shared/profile-compare';
import { filled } from './answer';
import { notStarted, startupOf } from '../shared/startup';

const MAX_COMPONENTS = 5;
const MAX_BINDINGS = 3;
const MAX_WAITS = 3;
const MAX_CHANGES = 10;
const NO_PREVIOUS = 'Nothing to compare with: no earlier recording of an agent on this origin, or it was too large to keep.';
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

function waitsOf({ spans }: Activity) {
  const waits = spans.flatMap((span) => waitedFor(span, spans).map(({ request, overlap }) => ({ request: request.label, ms: round(overlap), status: request.request?.status, failed: request.request?.failed, by: span.name })));
  return waits.sort((a, b) => b.ms - a.ms).slice(0, MAX_WAITS);
}

function startupSteps(recorded: ProfileSnapshotV3, component: string, v1: boolean) {
  const name = component.toLowerCase();
  const first = recorded.activities.flatMap(({ spans }) => spans).find((span) => span.kind === 'activate' && span.componentId && span.name?.toLowerCase() === name);
  const startup = first && startupOf(recorded, first.componentId!, v1);
  return startup && {
    componentId: first.componentId,
    ms: round(duration(startup)),
    steps: startup.steps.map((step) => ({
      name: step.name,
      ms: round(duration(step)),
      own: round(step.own),
      waiting: round(step.waiting),
      waitedFor: filled(step.waits.slice(0, MAX_WAITS).map(({ label, time }) => ({ request: label, ms: round(time) }))),
      error: step.error,
    })),
    children: startup.children ? { count: startup.children.count, ms: round(startup.children.time) } : undefined,
  };
}

const rounded = (ms: number | null) => ms && round(ms);

function changesSince(before: Activity[], after: Activity[], nameOf: (activity: Activity) => string) {
  const changes = after.flatMap((activity) => compareActivities(before[matchActivity(activity, before) ?? -1] ?? null, activity).rows.map((row) => ({ ...row, activity: nameOf(activity) })));
  return changes
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, MAX_CHANGES)
    .map(({ activity, component, step, before, after, change }) => ({ activity, component, step, before: rounded(before), after: rounded(after), change: round(change) }));
}

function report(activity: Activity) {
  const { spans, cause } = activity;
  const slowest = spans.reduce((top, next) => (duration(next) > duration(top) ? next : top), spans[0]);
  return {
    ms: duration(activity),
    spans: spans.length,
    slowest: slowest && { kind: slowest.kind, label: slowest.label, name: slowest.name, componentId: slowest.componentId, ms: duration(slowest) },
    cause: cause?.label,
    components: filled(rankComponents([spans], false).slice(0, MAX_COMPONENTS).map(({ componentId, name, total, own, waiting }) => ({ componentId, name, ms: round(total), own: round(own), waiting: round(waiting) }))),
    bindings: filled(bindingsOf(activity)),
    waitedFor: filled(waitsOf(activity)),
  };
}

export const profile: Judgement['profile'] = (deps, recorded, { component, compare }, previous) => {
  const { truncated, activities, interactions = [] } = recorded;
  const v1 = (deps.tree() as { version?: number }).version === 1;
  const nameOf = (activity: Activity) => activityText(activity, v1, interactions);
  const startup = component ? startupSteps(recorded, component, v1) : undefined;
  const kept = JSON.stringify(activities.map(summed));
  const notes = [limitText(truncated), component && !startup && notStarted(component), compare && !previous && NO_PREVIOUS].filter(Boolean);
  return {
    answer: {
      truncated,
      note: notes.join(' ') || undefined,
      startup,
      changes: compare && previous ? changesSince(JSON.parse(previous), activities, nameOf) : undefined,
      activities: activities.map((activity) => ({ ...report(activity), trigger: { kind: activity.trigger.kind, text: nameOf(activity) } })),
      interactions: filled(interactions.map(({ type, target, componentId, componentName, duration: ms }: SlowInteraction) => ({ type, target, componentId, componentName, ms }))),
    },
    kept: kept.length > MAX_KEPT ? '' : kept,
  };
};
