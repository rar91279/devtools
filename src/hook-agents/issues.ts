import type { Judgement } from '../hook/agent-tools';
import type { ComponentNode, ComponentTreeSnapshot, ErrorEntry, MessageLogEntry, TimelineSnapshot } from '../shared/types';

type From = { componentId?: string; componentName?: string };

const KINDS = ['error', 'stuck activation', 'slow interaction', 'leak', 'warning', 'unheard publish'];
const MAX_ISSUES = 50;
const ok = (value: any) => value && !value.error;

/** Ranked by kind, then by weight w: newest error, oldest activation, longest interaction, highest count */
export const issues: Judgement['issues'] = (deps, slow) => {
  const { getErrors, getLastLeaks, getMessageLog } = deps.hooks;
  const list: Array<{ k: number; w: number; kind: string; text: string; ms?: number; count?: number } & From> = [];
  const add = (k: number, w: number, text: string, { componentId, componentName }: From = {}, ms?: number, count?: number) => list.push({ k, w, kind: KINDS[k], text: String(text), componentId, componentName, ms, count });
  (getErrors() as ErrorEntry[]).forEach((e, i) => add(0, i, e.message, e));
  const walk = (nodes: ComponentNode[]) => nodes.forEach((n) => {
    const ms = n.pendingSince && Date.now() - n.pendingSince;
    if (n.pending || ms) add(1, ms || Infinity, ms ? `Activating for ${ms} ms` : 'Activating', { componentId: n.componentId, componentName: n.name }, ms);
    walk(n.children);
  });
  const tree = deps.tree();
  if (ok(tree)) walk((tree as ComponentTreeSnapshot).apps);
  slow?.forEach((s) => add(2, s.duration, `${s.type} ${s.target}`, s, s.duration));
  (getLastLeaks() as Array<{ name: string; count: number; reason?: string }>).forEach(({ name, count, reason }) => add(3, count, reason ? `${name}: ${reason}` : name, { componentName: name }, undefined, count));
  const timeline = deps.timeline() as TimelineSnapshot;
  if (ok(timeline)) timeline.rows.forEach((row) => row.layer === 'warnings' && add(4, row.count ?? 1, row.title, row, undefined, row.count ?? 1));
  const log = getMessageLog();
  const unheard = new Map<string, number>();
  if (ok(log)) for (const m of log.entries as MessageLogEntry[]) if (!m.framework && !m.delivered.length) unheard.set(m.name, (unheard.get(m.name) ?? 0) + 1);
  unheard.forEach((count, name) => add(5, count, name, {}, undefined, count));
  list.sort((a, b) => a.k - b.k || b.w - a.w);
  const off = [
    !(ok(timeline) && timeline.config.recording && timeline.config.layers.includes('warnings')) && 'Warnings: record the Timeline Warnings layer.',
    !(ok(log) && log.recording) && 'Unheard publishes: start the Messaging log.',
    !slow && 'Slow interactions: use aurelia_profiler.',
  ].filter(Boolean);
  return { issues: list.slice(0, MAX_ISSUES).map(({ k: _k, w: _w, ...issue }) => issue), off: off.length ? off : undefined, truncated: list.length > MAX_ISSUES || undefined };
};
