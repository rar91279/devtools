import type { Judgement } from '../hook/agent-tools';
import type { Activity, ProfileSnapshotV3 } from '../shared/types';
import { activityText, duration, limitText, mostWorkIn, rankInstances, untilLastRow, waitedFor } from '../shared/profile';
import { MAX_KEPT, compareActivities, matchActivity, summed } from '../shared/profile-compare';
import { filled } from './answer';
import { joined } from '../shared/notation';
import { notStarted, startupOf } from '../shared/startup';
import { toText } from '../hook/natives';

const MAX_COMPONENTS = 5;
const MAX_BINDINGS = 3;
const MAX_WAITS = 3;
const MAX_CHANGES = 10;
const NO_PREVIOUS = 'Nothing to compare with: no earlier recording of an agent on this origin, or it was too large to keep.';
const longestFirst = (a: { ms: number }, b: { ms: number }) => b.ms - a.ms;
const round = (ms: number) => Math.round(ms * 10) / 10;

function bindingsOf(activity: Activity) {
  const bindings = new Map<string, { expression: string; target?: string; ms: number; count: number }>();
  for (const span of activity.spans) {
    for (const { expression, target, time, count } of span.bindings ?? []) {
      const key = `${expression}|${target}`;
      const binding = bindings.get(key) ?? { expression, target, ms: 0, count: 0 };
      binding.ms += time;
      binding.count += count;
      bindings.set(key, binding);
    }
  }
  return [...bindings.values()].sort(longestFirst).slice(0, MAX_BINDINGS).map((binding) => ({ ...binding, ms: round(binding.ms) }));
}

function waitsOf({ spans }: Activity) {
  const waits = spans.flatMap((span) => waitedFor(span, spans).map(({ request: { label, request }, overlap }) => ({ request: label, ms: round(overlap), status: request!.status, failed: request!.failed, by: span.name })));
  return waits.sort(longestFirst).slice(0, MAX_WAITS);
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

function longFrameOf(activity: Activity) {
  const [frame] = [...(activity.frames ?? [])].sort((a, b) => b.duration - a.duration);
  const most = frame && mostWorkIn(frame, activity, true)?.most;
  return frame && { ms: round(frame.duration), mostTimeIn: most && { name: most.name, ms: round(most.ms), instances: most.count } };
}

function report(activity: Activity) {
  const { spans, cause } = activity;
  const [slowest] = spans.map((span) => ({ kind: span.kind, label: span.label, name: span.name, componentId: span.componentId, ms: duration(span) })).sort(longestFirst);
  return {
    ms: duration(activity),
    spans: spans.length,
    slowest,
    cause: cause?.label,
    longFrame: longFrameOf(activity),
    components: filled(rankInstances(activity).slice(0, MAX_COMPONENTS).map((item) => ({ componentId: item.componentId, name: item.name, ms: round(item.total), own: round(item.own), waiting: round(item.waiting) }))),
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
  const kept = toText(activities.map(summed));
  return {
    answer: {
      truncated,
      note: joined([limitText(truncated), component && !startup && notStarted(component), compare && !previous && NO_PREVIOUS], ' ') || undefined,
      startup,
      changes: compare && previous ? changesSince(JSON.parse(previous), activities, nameOf) : undefined,
      activities: activities.map((activity) => ({ ...report(activity), trigger: { kind: activity.trigger.kind, text: nameOf(activity) } })),
      interactions: filled(interactions.map((slow) => ({ type: slow.type, target: slow.target, componentId: slow.componentId, componentName: slow.componentName, ms: slow.duration }))),
    },
    kept: kept.length > MAX_KEPT ? '' : kept,
  };
};
