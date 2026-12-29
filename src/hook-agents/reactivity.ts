import type { AgentToolDeps, Judgement } from '../hook/agent-tools';
import { answer, filled, first, moreThan } from './answer';
import { firstSentence, FlowChains, NOT_BOUND, type FlowRow, type FlowStep, type FlowStepList } from '../shared/flow-chains';
import { HIDDEN } from '../shared/hide-secrets';
import { isCodeField, observeTitle } from '../shared/observe-text';
import { joined } from '../shared/notation';
import type { DataFlowSnapshot, EnhancedDISnapshot, IControllerInfo } from '../shared/types';
import { toText } from '../hook/natives';

/** One way to a source or a target, in the words of the Reactivity section; reason and componentId belong to its last step */
interface Way {
  text: string;
  componentId?: string;
  reason?: string;
}

const MAX_WAYS = 20;
const MAX_TEXT = 20_000;
const MAX_NAMES = 100;

const wordsOf = ({ text, binding, note, reacts, end }: FlowStep) => {
  const how = joined([binding, note, reacts, end], ', ');
  return how ? `${text} (${how})` : text;
};

function waysOf(list: FlowStepList | null, before = ''): Way[] {
  if (!list) return [];
  const ways = list.steps.flatMap((step): Way[] => {
    const text = before + wordsOf(step);
    const below = waysOf(step.list, `${text} → `);
    return below.length && !step.reason ? below : [{ text, componentId: step.componentId ?? undefined, reason: step.reason ?? undefined }, ...below];
  });
  return list.more ? [...ways, { text: before + list.more }] : ways;
}

const capped = (ways: Way[]) => first(ways, MAX_WAYS, (text) => ({ text }));

/** The reason in the panel's first sentence, the fix in the rest of it */
const split = (title: string | null, reason = firstSentence(title)) => ({ reason: reason || undefined, fix: title?.slice(reason?.length).trim() || undefined });

function propertyOf(flow: FlowChains, row: FlowRow) {
  const { oneTime, from, reacts, to } = flow.groups(row);
  const { reason, fix } = split(row.observeTitle);
  return {
    property: row.property,
    kind: row.kind,
    reason: joined([reason, oneTime], ' ') || undefined,
    fix,
    comesFrom: capped([...(row.notBound ? [{ text: NOT_BOUND }] : []), ...waysOf(from)]),
    leadsTo: capped([...waysOf(reacts), ...waysOf(to)]),
  };
}

function hideKeys({ chains }: DataFlowSnapshot, secret: RegExp, { namesSecret }: AgentToolDeps['parts']) {
  for (const { from } of chains) for (const hop of from) if (namesSecret(hop.binding, secret)) hop.note = hop.note?.replace(/, key .*/s, `, key ${HIDDEN}`);
}

/** Properties that no binding names, such as one only a method of the template reads: the panel marks them in Properties. One entry per reason */
function othersOf(deps: AgentToolDeps, id: string, flow: FlowChains, version: number) {
  const listed = new Set(flow.rows.map(({ property }) => property));
  const injected = answer<EnhancedDISnapshot>(() => deps.hooks.getEnhancedDISnapshot(id))?.held?.map(({ field }) => field) ?? [];
  const byTitle = new Map<string, string[]>();
  for (const property of answer<IControllerInfo>(() => deps.hooks.getComponentByKey(id))?.properties ?? []) {
    const title = listed.has(property.name) || isCodeField(property, injected) ? null : observeTitle('it', property.observe, version);
    if (title) byTitle.set(title, [...(byTitle.get(title) ?? []), property.name]);
  }
  return [...byTitle].map(([title, names]) => ({ names: names.slice(0, MAX_NAMES), more: moreThan(MAX_NAMES, names), ...split(title) }));
}

/** The rows of the Reactivity section with their steps as text, those with a reason first, so a cut answer keeps them */
export const reactivity: Judgement['reactivity'] = (deps, id, snapshot, secret) => {
  if (secret) hideKeys(snapshot, secret, deps.parts);
  const flow = new FlowChains(snapshot, 'it');
  const all = flow.rows.map((row) => propertyOf(flow, row)).sort((a, b) => Number(!!b.reason) - Number(!!a.reason));
  let left = MAX_TEXT;
  const properties = all.filter((property) => (left -= toText(property).length + 1) > 0);
  const others = othersOf(deps, id!, flow, snapshot.v1Note ? 1 : 2);
  return { properties, others: filled(others), truncated: left <= 0 || undefined };
};
