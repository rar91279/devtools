import type { Judgement } from '../hook/agent-tools';
import type { Activity, ProfileSnapshotV3, SlowInteraction } from '../shared/types';
import { activityText, duration, limitText, rankInstances, untilLastRow, waitedFor } from '../shared/profile';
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
      const before = bindings.get(key);
      bindings.set(key, { expression, target, ms: time + (before?.ms ?? 0), count: count + (before?.count ?? 0) });
    }
  }
  return [...bindings.values()].sort((a, b) => b.ms - a.ms).slice(0, MAX_BINDINGS).map((binding) => ({ ...binding, ms: round(binding.ms) }));
}

function waitsOf({ spans }: Activity) {
  const waits = spans.flatMap((span) => waitedFor(span, spans).map(({ request: { label, request }, overlap }) => ({ request: label, ms: round(overlap), status: request!.status, failed: request!.failed, by: span.name })));
  return waits.sort((a, b) => b.ms - a.ms).slice(0, MAX_WAITS);
}

function startupSteps(recorded: ProfileSnapshotV3, component: string, v1: boolean) {
  const name = component.toLowerCase();
  const first = recorded.activities.flatMap(({ spans }) => spans).find((span) => span.kind === 'activate' && span.componentId && span.name?.toLowerCase() === name);
  const startup = first && startupOf(recorded, first.componentId!, v1);
  const children = startup?.children;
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
    children: children ? { count: children.count, ms: round(children.time) } : undefined,
  };
}

const rounded = (ms: number | null) => ms && round(ms);

function changesSince(before: Activity[], after: Activity[], nameOf: (activity: Activity) => string) {
  const changes = after.flatMap((activity) => compareActivities(before[matchActivity(activity, before)!], activity).rows.map(({ key: _key, ...row }) => ({ activity: nameOf(activity), ...row })));
  return changes
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, MAX_CHANGES)
    .map((row) => ({ ...row, before: rounded(row.before), after: rounded(row.after), change: round(row.change) }));
}

function report(activity: Activity) {
  const { spans, cause } = activity;
  const [slowest] = spans.map(({ kind, label, name, componentId, start, end }) => ({ kind, label, name, componentId, ms: end - start })).sort((a, b) => b.ms - a.ms);
  return {
    ms: duration(activity),
    spans: spans.length,
    slowest,
    cause: cause?.label,
    components: filled(rankInstances(activity).slice(0, MAX_COMPONENTS).map(({ componentId, name, total, own, waiting }) => ({ componentId, name, ms: round(total), own: round(own), waiting: round(waiting) }))),
    bindings: filled(bindingsOf(activity)),
    waitedFor: filled(waitsOf(activity)),
  };
}

export const profile: Judgement['profile'] = (deps, recorded, { component, compare }, previous) => {
  const { truncated, interactions = [] } = recorded;
  const activities = recorded.activities.map(untilLastRow);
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
