import type { ProfileSnapshotV3, WaterfallSpan } from './types';
import { childrenOf, duration, isActivation, isHookRow, ownTime, unionLength, waitedFor } from './profile';

export interface StartupStep {
  key: string;
  name: string;
  start: number;
  end: number;
  /** The step's own work; the rest of its time it waited or other components worked in it */
  own: number;
  waiting: number;
  isAsync: boolean;
  /** Requests the step waited for, longest first */
  waits: Array<{ label: string; time: number }>;
  error?: string;
}

export interface Startup {
  start: number;
  end: number;
  steps: StartupStep[];
  children: { count: number; start: number; end: number; time: number } | null;
}

export const notStarted = (name: string): string => `${name} did not start while recording.`;

const STEPS = new Set(['constructor', 'hydrating', 'hydrated', 'created', 'binding', 'bound', 'attaching', 'attached', 'canLoad', 'loading', 'loaded', 'bind', 'canActivate', 'activate']);

const stepName = (span: WaterfallSpan): string => (span.kind === 'compile' || span.kind === 'render' ? span.kind : span.label);

/** The first activation of a component in a profile with the steps before and in it, in the order they ran; null when the profile does not hold one */
export function startupOf(profile: ProfileSnapshotV3, componentId: string, v1: boolean): Startup | null {
  const spans = profile.activities.flatMap((activity) => activity.spans);
  const activation = spans.find((span) => span.kind === 'activate' && span.componentId === componentId);
  if (!activation) return null;

  const own = new Map<string, WaterfallSpan>();
  for (const span of spans) {
    if (span.componentId !== componentId) continue;
    const key = isHookRow(span) && STEPS.has(span.label) ? span.label : span.kind === 'render' ? 'render' : null;
    if (key && !own.has(key)) own.set(key, span);
  }
  const compile = v1 ? undefined : compileOf(spans, activation.name, own.get('render'));
  if (compile) own.set('compile', compile);

  const kids = childrenOf(spans);
  const steps = [...own]
    .sort(([, a], [, b]) => a.start - b.start || a.id - b.id)
    .map(([key, span]) => ({
      key,
      name: stepName(span),
      start: span.start,
      end: span.end,
      own: ownTime(span, kids),
      waiting: span.waiting ?? 0,
      isAsync: span.waiting !== undefined,
      waits: waitedFor(span, spans).map(({ request, overlap }) => ({ label: request.label, time: overlap })),
      ...(span.error ? { error: span.error } : {}),
    }));
  return {
    start: Math.min(activation.start, ...steps.map((step) => step.start)),
    end: Math.max(activation.end, ...steps.map((step) => step.end)),
    steps,
    children: childActivations(activation, kids),
  };
}

/** A compile span has only a name: it is this component's when no other instance rendered since */
function compileOf(spans: WaterfallSpan[], name: string | undefined, render: WaterfallSpan | undefined): WaterfallSpan | undefined {
  if (!name || !render) return undefined;
  const before = spans.filter((span) => span.name === name && span.id < render.id && (span.kind === 'compile' || span.kind === 'render')).sort((a, b) => b.id - a.id)[0];
  return before?.kind === 'compile' ? before : undefined;
}

function childActivations(activation: WaterfallSpan, kids: Map<number, WaterfallSpan[]>): Startup['children'] {
  const found: WaterfallSpan[] = [];
  const open = [activation];
  while (open.length) {
    for (const kid of kids.get(open.pop()!.id) ?? []) {
      if (!isActivation(kid)) open.push(kid);
      else if (kid.kind === 'activate') found.push(kid);
    }
  }
  if (!found.length) return null;
  return {
    count: found.length,
    start: Math.min(...found.map((span) => span.start)),
    end: Math.max(...found.map((span) => span.end)),
    time: found.length === 1 ? duration(found[0]) : unionLength(found.map((span) => [span.start, span.end])),
  };
}
