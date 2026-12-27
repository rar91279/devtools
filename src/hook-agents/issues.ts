import type { AgentToolDeps, Judgement } from '../hook/agent-tools';
import { answer, filled } from './answer';
import { reasonText } from '../shared/leak-text';
import { mergeProblems, type Problem } from '../shared/problems';
import type { ComponentNode, ComponentTreeSnapshot, LeakReason, MessageLogEntry, PendingActivation, TimelineSnapshot } from '../shared/types';

interface Issue {
  kind: string;
  text: string;
  advice?: string;
  next?: { tool: string; args: Record<string, string> };
  componentId?: string;
  componentName?: string;
  ms?: number;
  count?: number;
  waitingFor?: PendingActivation['waitingFor'];
}

const STUCK = 'Stuck activation';
const UNKNOWN = 'Unregistered element';
const SLOW = 'Slow interaction';
const LEAK = 'Leak';
const WARNING = 'Aurelia warning';
const UNHEARD = 'Unheard publish';
// errors, which have several kinds, stand before all of these
const ORDER = [STUCK, UNKNOWN, 'Mixed versions', SLOW, LEAK, WARNING, UNHEARD];
const MAX_ISSUES = 50;

const ADVICE: Record<string, string> = {
  [STUCK]: 'An activation hook or its promise has not finished. Look for a promise that never settles in the class of the component in waitingFor, or of this one when there is none.',
  [SLOW]: 'Record the interaction again to see which components and bindings took the time.',
  [LEAK]: 'Something still holds removed instances of this component. Undo in its detaching hook (Aurelia 1: detached) what it set up, such as listeners, timers and subscriptions.',
  [UNHEARD]: 'No subscriber got the message. Compare the name with the one the subscriber uses, and check that it subscribes before the publish.',
};

function nextOf({ kind, text, componentId, waitingFor }: Issue, severity?: Problem['severity']): Issue['next'] {
  const read = (area: string, id?: string) => ({ tool: 'aurelia_read', args: { area, ...(id && { id }) } });
  const start = (tool: string) => ({ tool: `aurelia_${tool}`, args: { action: 'start' } });
  if (severity === 'error') return read('errors', componentId);
  if (kind === STUCK) return read('definition', waitingFor?.componentId ?? componentId);
  if (kind === UNKNOWN) return read('resources');
  if (kind === WARNING) return read('warnings');
  if (kind === LEAK) return start('memory');
  if (kind === UNHEARD) return read('messages', text);
  return kind === SLOW ? start('profiler') : undefined;
}

function waitingFor(deps: AgentToolDeps, id: string | undefined) {
  return answer<PendingActivation>(() => deps.hooks.getPendingActivation(id))?.waitingFor;
}

/** The problems of the Problems tab with what else the hook knows, ranked by kind, then by weight: newest error, oldest activation, longest interaction, highest count */
export const issues: Judgement['issues'] = (deps, slow, versions) => {
  const { hooks } = deps;
  const list: Array<{ rank: number; weight: number; severity?: Problem['severity']; issue: Issue }> = [];
  const add = (weight: number, issue: Issue, severity?: Problem['severity']) => list.push({ rank: severity === 'error' ? -1 : ORDER.indexOf(issue.kind), weight, severity, issue });
  const tree = answer<ComponentTreeSnapshot>(deps.tree);
  const timeline = answer<TimelineSnapshot>(deps.timeline);
  const log = answer<{ entries: MessageLogEntry[]; recording: boolean }>(() => hooks.getMessageLog(0, true));

  const problems = mergeProblems({
    errors: answer(hooks.getErrors) ?? [],
    unknown: answer(hooks.getUnknownElements) ?? [],
    mixed: versions?.mixed ?? [],
    warnings: timeline?.rows.filter(({ layer }) => layer === 'warnings') ?? [],
  });
  for (const [, { severity, kind, message, advice, componentId, componentName, count = 1, t }] of problems) {
    add(severity === 'error' ? (t ?? 0) : count, { kind, text: message, advice, componentId: componentId ?? undefined, componentName: componentName || undefined, count }, severity);
  }
  const walk = (nodes: ComponentNode[]) => nodes.forEach(({ pending, pendingSince, componentId, name, children }) => {
    const ms = pendingSince && Date.now() - pendingSince;
    if (pending || ms) add(ms || Infinity, { kind: STUCK, text: ms ? `Activating for ${ms} ms` : 'Activating', componentId, componentName: name, ms });
    walk(children);
  });
  walk(tree?.apps ?? []);
  slow?.forEach(({ type, target, duration, componentId, componentName }) => add(duration, { kind: SLOW, text: `${type} ${target}`, componentId, componentName, ms: duration }));
  (answer<Array<{ name: string; count: number; reason?: LeakReason }>>(hooks.getLastLeaks) ?? []).forEach(({ name, count, reason }) => add(count, { kind: LEAK, text: reason ? `${name}: ${reasonText(reason)}` : name, componentName: name, count }));
  const unheard = new Map<string, number>();
  for (const { framework, delivered, name } of log?.entries ?? []) if (!framework && !delivered.length) unheard.set(name, (unheard.get(name) ?? 0) + 1);
  unheard.forEach((count, name) => add(count, { kind: UNHEARD, text: name, count }));
  // two activations without a time are Infinity both, whose difference is NaN
  list.sort((a, b) => a.rank - b.rank || b.weight - a.weight || 0);

  const major = tree?.apps.length ? tree.version : undefined;
  const { config } = timeline ?? {};
  const off = [
    !(config?.recording && config.layers.includes('warnings')) && 'Warnings: record the Timeline Warnings layer.',
    !log?.recording && 'Unheard publishes: record with aurelia_timeline.',
    !slow && 'Slow interactions: use aurelia_profiler.',
    major === 1 && 'Stuck activations: Aurelia 1 does not report them.',
  ].filter(Boolean);
  return {
    aurelia: major && { major, version: versions?.exact[major] },
    records: { timeline: !!config?.recording, messages: !!log?.recording, profiler: !!answer<{ recording: boolean }>(hooks.getProfilingStatus)?.recording, trackUpdates: deps.tracking() },
    issues: list.slice(0, MAX_ISSUES).map(({ issue, severity }) => {
      const found = issue.kind === STUCK ? { ...issue, waitingFor: waitingFor(deps, issue.componentId) } : issue;
      const { kind, text, advice = ADVICE[kind], count = 1, ...rest } = found;
      return { kind, text, advice, next: nextOf(found, severity), ...rest, count: count > 1 ? count : undefined };
    }),
    next: list.length ? undefined : 'Nothing reported. For a symptom go on with aurelia_read: a value or view does not change: reactivity; a click or name does nothing: template, scope; navigation: router; a message or action: messages, store. Slow: aurelia_profiler. Leak: aurelia_memory.',
    off: filled(off),
    truncated: list.length > MAX_ISSUES || undefined,
  };
};
