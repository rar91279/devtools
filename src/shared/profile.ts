import { plural, times } from './notation';
import type { Activity, HandledEvent, InteractionScript, LongFrame, ProfileSnapshotV3, SlowInteraction, WaterfallKind, WaterfallSpan } from './types';

export type RowType = 'navigation' | 'component' | 'hook' | 'router' | 'request' | 'template' | 'update';

export const ROW_TYPES: ReadonlyArray<{ type: RowType; word: string }> = [
  { type: 'navigation', word: 'Navigation' },
  { type: 'component', word: 'Components' },
  { type: 'hook', word: 'Hooks' },
  { type: 'router', word: 'Router hooks' },
  { type: 'request', word: 'Requests' },
  { type: 'template', word: 'Templates' },
  { type: 'update', word: 'Updates' },
];

const TYPE_OF: Record<WaterfallKind, RowType> = {
  navigation: 'navigation',
  activate: 'component',
  deactivate: 'component',
  hook: 'hook',
  'router-hook': 'router',
  request: 'request',
  compile: 'template',
  render: 'template',
  update: 'update',
};

export const rowType = (kind: WaterfallKind): RowType => TYPE_OF[kind];

/** Why a recording ended by itself */
export const limitText = (truncated: ProfileSnapshotV3['truncated']): string | null =>
  truncated ? `Recording stopped at the limit of ${truncated === 'activities' ? '500 activities' : '20,000 spans'}.` : null;

/** A long frame as a row of the Waterfall; its id is negative, so no span has it */
export interface FrameSpan extends Pick<WaterfallSpan, 'id' | 'label' | 'start' | 'end' | 'waiting' | 'request'> {
  kind: 'frame';
  /** The Aurelia handler that ran in it, only when it is certain */
  handler: string | null;
  frame: LongFrame;
}

export interface WaterfallRow<Span = WaterfallSpan> {
  span: Span;
  level: number;
  parent: number | null;
  children: number;
}

export interface RankedComponent {
  key: string;
  componentId?: string;
  name: string;
  own: number;
  update: number;
  /** Own plus update time, child components not included */
  total: number;
  /** Joined updates lost the time of rows that ran in them, and where those ran is not known exactly */
  approximate?: true;
  /** Binding updates, and the update time of one of them on average */
  updates: number;
  average: number;
  /** When the component's first span began, on the profile's clock */
  start: number;
  waiting: number;
  requests: number;
  /** Requests started in the component's hooks that were open while the hook waited */
  waitsFor: number;
  /** Instances summed into this row: 1 unless grouped by name */
  count: number;
  /** The component ids of those instances */
  ids: string[];
  /** The lifecycle method that took at least half of the own time */
  step?: { method: string; ms: number; calls: number };
}

export const isActivation = (span: WaterfallSpan): boolean => span.kind === 'activate' || span.kind === 'deactivate';
export const isHookRow = (span: WaterfallSpan): boolean => span.kind === 'hook' || span.kind === 'router-hook';
export const duration = (span: { start: number; end: number }): number => span.end - span.start;
/** Where a row's work ended and its waiting began */
const workEnd = (span: WaterfallSpan): number => span.end - (span.waiting ?? 0);
/** Navigations and requests only wait: the work in them has rows of its own */
const onlyWaits = ({ kind }: WaterfallSpan): boolean => kind === 'navigation' || kind === 'request';

export const STILL_WAITING = 'still waiting at Stop';

/** The hook ends an open row at Stop, or later when it settled after a limit had stopped the recording. A call that was running at that limit had not waited yet. */
export const stillWaiting = (span: WaterfallSpan, stoppedAt: number): boolean => span.end >= stoppedAt && (onlyWaits(span) || (!!span.waiting && workEnd(span) <= stoppedAt));

/** The hook closes an activity at its last event, but rows can go on after that: the activity then ends with the last of them */
export const untilLastRow = (activity: Activity): Activity => {
  const end = activity.spans.reduce((last, span) => Math.max(last, span.end), activity.end);
  return end > activity.end ? { ...activity, end, lastEvent: activity.end } : activity;
};
const lastEvent = (activity: Pick<Activity, 'end' | 'lastEvent'>): number => activity.lastEvent ?? activity.end;

function addTo<K, V>(lists: Map<K, V[]>, key: K, value: V): void {
  const list = lists.get(key);
  if (list) list.push(value);
  else lists.set(key, [value]);
}

const V1_WORDS: Partial<Record<WaterfallKind, string>> = { activate: 'attach', deactivate: 'detach' };
/** The kind as shown: Aurelia 1 attaches and detaches, so its activations read that way; saved data keeps the kind */
export const kindWord = (kind: WaterfallKind, v1: boolean): string => (v1 && V1_WORDS[kind]) || kind;

// Chrome rounds page times to 0.1 ms, so two times of one moment can differ by a hair
const CLOCK_MS = 0.2;

/** Whether the interaction's first listener ran between `from` and `to` ms after the start of a frame or activity */
const ranIn = ({ start }: { start: number }, interaction: SlowInteraction, from: number, to: number): boolean => {
  const gap = interaction.start + interaction.inputDelay - start;
  return gap >= from && gap <= to;
};

/** Chrome names a listener without a function name after its element (`BUTTON.onclick`), as every one that Aurelia adds */
const eventOf = (script: InteractionScript): string | undefined => /\.on(\w+)$/.exec(script.name)?.[1];

/** The slow interaction a frame handled; of several the one that worked longest */
const handledIn = (frame: LongFrame, interactions: SlowInteraction[]): SlowInteraction | undefined =>
  interactions.filter((i) => ranIn(frame, i, 0, frame.duration)).sort((a, b) => b.processing - a.processing)[0];

/** The name of an activity; "and more" says that an event after the one it is named after caused a long frame in it */
export function activityText(activity: Activity, v1: boolean, interactions: SlowInteraction[]): string {
  const { kind, text } = activity.trigger;
  if (kind === 'activation' && v1) return text.replace(/ activate$/, ' attach');
  const later = (interaction?: SlowInteraction) => interaction && ranIn(activity, interaction, CLOCK_MS, lastEvent(activity) - activity.start);
  return kind === 'event' && activity.frames?.some((frame) => later(handledIn(frame, interactions))) ? `${text} and more` : text;
}

/** The handled events an activity lists; the hook drops later ones */
export const MAX_EVENTS = 100;

/** The only handler that started inside the script; the next script can begin as this one ends. After the end of a full list an unlisted one may have run too. */
function handlerIn(start: number, duration: number, events: HandledEvent[]): string | undefined {
  const end = start + duration - CLOCK_MS;
  if (events.length >= MAX_EVENTS && events[events.length - 1].start <= end) return undefined;
  const inside = events.filter((event) => event.start >= start && event.start <= end);
  return inside.length === 1 ? inside[0].text : undefined;
}

/** The activity's trigger when the interaction's own event opened it: all that a profile saved without handlers can tell */
const openedBy = ({ trigger, ...activity }: Activity, interaction: SlowInteraction | undefined): string | undefined =>
  trigger.kind === 'event' && interaction && ranIn(activity, interaction, -interaction.processing - CLOCK_MS, CLOCK_MS) ? trigger.text : undefined;

/** The Aurelia handler an element handler ran, or null when it is not certain */
function handlerText(script: InteractionScript | undefined, interaction: SlowInteraction | undefined, activity: Activity | undefined): string | null {
  const event = script && !script.url && eventOf(script);
  if (!event || !activity) return null;
  const { start, duration } = script;
  const text = start !== undefined && activity.events ? handlerIn(start, duration, activity.events) : openedBy(activity, interaction);
  return text?.startsWith(`${event} → `) ? text : null;
}

/** The longest script of a long frame in an activity; an element handler reads as its Aurelia handler, else as the slow interaction it handled */
export function frameScriptText(script: InteractionScript, frame: LongFrame, interactions: SlowInteraction[], activity: Activity): string {
  const interaction = handledIn(frame, interactions);
  return handlerText(script, interaction, activity) ?? (interaction && interaction.type === eventOf(script) ? `${interaction.type} on ${interaction.target}` : script.name);
}

/** The longest script of a slow interaction; null for an element handler that is not certain, as its name says no more than the interaction does */
export const interactionScriptText = (script: InteractionScript, interaction: SlowInteraction, activity: Activity | undefined): string | null =>
  eventOf(script) ? handlerText(script, interaction, activity) : script.name;

/** The long frames of an activity as Waterfall rows, longest first as the recording keeps them */
export const frameSpans = (activity: Activity, interactions: SlowInteraction[]): FrameSpan[] =>
  (activity.frames ?? []).map((frame, i) => {
    const handler = handlerText(frame.script, handledIn(frame, interactions), activity);
    return { id: -1 - i, kind: 'frame', handler, label: handler ? `Long frame · ${handler}` : 'Long frame', start: frame.start, end: frame.start + frame.duration, frame };
  });

/** The method a handler text such as "click → save(item)" calls; null unless it is one plain call of the component itself */
export function calledMethod(text: string): { member: string; call: string } | null {
  const [, call, member, args] = /^\S+ → (([\w$]+)\((.*)\))$/s.exec(text) ?? [];
  if (!member) return null;
  let depth = 1;
  for (const char of args.replace(/'[^']*'|"[^"]*"|`[^`]*`/g, '')) {
    if (char === '(') depth++;
    else if (char === ')' && !--depth) return null;
  }
  return depth === 1 ? { member, call } : null;
}

/** The method a handler of a component calls */
export interface CalledMethod {
  componentId: string;
  componentName: string;
  member: string;
  /** "slowClick() of app" */
  text: string;
}

/** The method a handler text calls, when its component is known. Whether the component has it, only the page can say. */
export function calledMethodOf(handler: string | null | undefined, owner: { componentId?: string; componentName?: string } | null | undefined): CalledMethod | null {
  const called = handler && calledMethod(handler);
  if (!called || !owner?.componentId || !owner.componentName) return null;
  const { componentId, componentName } = owner;
  return { componentId, componentName, member: called.member, text: `${called.call} of ${componentName}` };
}

/** The slow interaction a frame overlaps; null for none or several, where its component would be a guess */
export function onlyInteractionOf(frame: LongFrame, interactions: SlowInteraction[]): SlowInteraction | null {
  const overlapping = interactions.filter((i) => i.start < frame.start + frame.duration && i.start + i.duration > frame.start);
  return overlapping.length === 1 ? overlapping[0] : null;
}

const lastWhere = (activities: Activity[], test: (activity: Activity) => boolean): number => activities.reduce((last, activity, i) => (test(activity) ? i : last), -1);

/** The activity that ran when the interaction's first handler did, else the first one that began in it, or -1. An activity that only waited on after its last event did not run; of several the one that began last counts. */
export function activityOf(activities: Activity[], { start, duration, inputDelay }: SlowInteraction): number {
  const running = lastWhere(activities, (a) => a.start <= start + inputDelay + CLOCK_MS && lastEvent(a) >= start);
  return running >= 0 ? running : activities.findIndex((a) => a.start >= start && a.start <= start + duration);
}

/** The components updated or activated in the activity from the interaction's start on */
export function updatedIn(activity: Pick<Activity, 'spans'> | undefined, interaction: SlowInteraction): string[] {
  const counts = new Map<string, number>();
  for (const { kind, name, end } of activity?.spans ?? []) if ((kind === 'update' || kind === 'activate') && name && end >= interaction.start) counts.set(name, (counts.get(name) ?? 0) + 1);
  return [...counts].map(([name, n]) => (n > 1 ? `${name} (${times(n)})` : name));
}

export function rowName(span: WaterfallSpan, v1 = false): string {
  switch (span.kind) {
    case 'navigation':
      return `Navigation to ${span.label}`;
    case 'activate':
    case 'deactivate':
      return `${span.name} ${kindWord(span.kind, v1)}`;
    case 'hook':
    case 'router-hook':
      return span.name ? `${span.name} ${span.label}()` : `${span.label}()`;
    case 'compile':
      return span.name ? `${span.name} template compiled` : 'template compiled';
    case 'render':
      return span.name ? `${span.name} rendered` : 'rendered';
    case 'update':
      return `${span.name}: ${plural(span.count ?? 0, 'update')}`;
    default:
      return span.label;
  }
}

export function childrenOf(spans: WaterfallSpan[]): Map<number, WaterfallSpan[]> {
  const index = new Map<number, WaterfallSpan[]>();
  for (const span of spans) if (span.parent !== null) addTo(index, span.parent, span);
  return index;
}

export function unionLength(intervals: Array<[number, number]>): number {
  let covered = 0;
  let from = 0;
  let to = -Infinity;
  for (const [start, end] of intervals.sort((a, b) => a[0] - b[0])) {
    if (end <= start) continue;
    if (start > to) {
      if (to > -Infinity) covered += to - from;
      from = start;
      to = end;
    } else to = Math.max(to, end);
  }
  return to > -Infinity ? covered + to - from : covered;
}

/** The working part of a span (before it started waiting) minus the union of the children that count as other work, and minus the own updates of the span and of the children it keeps: they count in Updates. */
function workTime(span: WaterfallSpan, kids: WaterfallSpan[], counts: (kid: WaterfallSpan) => boolean): number {
  const end = workEnd(span);
  let updates = span.ownUpdates ?? 0;
  const other: Array<[number, number]> = [];
  for (const kid of kids) {
    if (counts(kid)) other.push([Math.max(kid.start, span.start), Math.min(kid.end, end)]);
    else updates += kid.ownUpdates ?? 0;
  }
  return Math.max(0, end - span.start - unionLength(other) - updates);
}

const notRequest = (kid: WaterfallSpan) => kid.kind !== 'request';

/** An activation's own time keeps its hooks, compile and render; any other row's own time leaves out every child but requests. */
export const ownTime = (span: WaterfallSpan, children: Map<number, WaterfallSpan[]>): number =>
  workTime(span, children.get(span.id) ?? [], isActivation(span) ? isActivation : notRequest);

/** An activation's own time without its hooks, compile and render: the time Aurelia itself spent. */
export const aureliaTime = (span: WaterfallSpan, children: Map<number, WaterfallSpan[]>): number => workTime(span, children.get(span.id) ?? [], notRequest);

export function waterfallRows(spans: WaterfallSpan[], hidden: Partial<Record<RowType, boolean>>): WaterfallRow[] {
  const byId = new Map(spans.map((span) => [span.id, span]));
  const shown = (span: WaterfallSpan) => !hidden[rowType(span.kind)];
  const shownParent = (span: WaterfallSpan): number | null => {
    for (let p = byId.get(span.parent!); p; p = byId.get(p.parent!)) if (shown(p)) return p.id;
    return null;
  };
  const kids = new Map<number | null, WaterfallSpan[]>();
  const ordered = spans.filter(shown).sort((a, b) => a.start - b.start || a.id - b.id);
  for (const span of ordered) addTo(kids, shownParent(span), span);
  const rows: WaterfallRow[] = [];
  const stack: Array<[WaterfallSpan, number, number | null]> = (kids.get(null) ?? []).map((span) => [span, 1, null] as [WaterfallSpan, number, number | null]).reverse();
  while (stack.length) {
    const [span, level, parent] = stack.pop()!;
    const children = kids.get(span.id) ?? [];
    rows.push({ span, level, parent, children: children.length });
    for (let i = children.length - 1; i >= 0; i--) stack.push([children[i], level + 1, span.id]);
  }
  return rows;
}

/** Tells by a row's name and length whether a filter keeps it */
export type RowTest = (name: string, ms: number) => boolean;

let lastMatch: { spans: WaterfallSpan[]; test: RowTest; result: { kept: WaterfallSpan[]; matches: number } } | null = null;

/** The spans whose row matches, with their ancestors so each keeps its place in the tree; the last result is reused for the same list and test, so the status line and the Waterfall share one pass */
export function spansMatching(spans: WaterfallSpan[], test: RowTest, v1 = false): { kept: WaterfallSpan[]; matches: number } {
  if (lastMatch?.spans === spans && lastMatch.test === test) return lastMatch.result;
  const byId = new Map(spans.map((span) => [span.id, span]));
  const keep = new Set<number>();
  let matches = 0;
  for (const span of spans) {
    if (!test(rowName(span, v1), duration(span))) continue;
    matches++;
    for (let s: WaterfallSpan | undefined = span; s && !keep.has(s.id); s = byId.get(s.parent!)) keep.add(s.id);
  }
  lastMatch = { spans, test, result: { kept: spans.filter((span) => keep.has(span.id)), matches } };
  return lastMatch.result;
}

const compareNames = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);

interface WorkRow {
  span: WaterfallSpan;
  /** Where its work ended: before it waited, and not after the activity */
  end: number;
  time: number;
  /** For an update, the row it began in */
  base?: WorkRow;
}

/** What one instance did in one activity */
export interface ComponentTime {
  key: string;
  componentId?: string;
  name: string;
  own: number;
  update: number;
  total: number;
  waiting: number;
  rows: WorkRow[];
}

const isUpdate = ({ span }: WorkRow): boolean => span.kind === 'update';
const timeOf = ({ time }: WorkRow): number => time;

/** Gives each moment of the activity to the row that began last, so none counts twice */
function shareTime(rows: WorkRow[], from: number, to: number): void {
  const open: WorkRow[] = [];
  let now = from;
  const advance = (until: number) => {
    while (open.length && now < until) {
      const top = open.at(-1)!;
      const next = Math.max(now, Math.min(top.end, until));
      top.time += next - now;
      now = next;
      if (top.end <= until) open.pop();
    }
    now = Math.max(now, until);
  };
  for (const row of rows.sort((a, b) => a.span.start - b.span.start || b.end - a.end || a.span.id - b.span.id)) {
    const { start } = row.span;
    advance(Math.min(start, to));
    if (isUpdate(row)) row.base = open.filter((other) => other.end > start && !isUpdate(other)).pop();
    open.push(row);
  }
  advance(to);
}

/** The hook joins the updates of a component to one row where the first began, although others ran elsewhere: how much of it lies on the component's own rows without having run in them, by their `ownUpdates`. A single update stands where it ran, and without `ownUpdates` nothing says where the others ran: then the place counts. */
function misplaced(updates: WorkRow[], others: WorkRow[]): number {
  const inside = sum(others, ({ span }) => span.ownUpdates ?? 0);
  if (!inside || updates[0]?.span.count === 1) return 0;
  return sum(updates, ({ span: { start }, end, base }) =>
    unionLength(others.filter((row) => row === base || row.span.start >= start).map((row) => [Math.max(row.span.start, start), Math.min(row.end, end)]))) - inside;
}

const sum = <T>(items: T[], of: (item: T) => number): number => items.reduce((all, item) => all + of(item), 0);
const waitsOf = (rows: WorkRow[]) => rows.map(({ span }): [number, number] => [workEnd(span), span.end]);

/** Which component a row counts for; '' for a navigation or request. Names count per activity, `known` holds those of the others. */
function keysOf(spans: WaterfallSpan[], known?: Map<string, string>): (span: WaterfallSpan) => string {
  const local = idsByName(spans);
  return ({ kind, componentId, name }) => (kind === 'navigation' || kind === 'request' ? '' : (componentId ?? (name ? (local.get(name) ?? known?.get(name) ?? `name:${name}`) : '')));
}

type Steps = Map<string, { ms: number; calls: number }>;

/** Adds the time and calls of each lifecycle method among the rows */
function addSteps(steps: Steps, rows: WorkRow[], children: Map<number, WaterfallSpan[]>, timeIn: (row: WorkRow) => number): void {
  for (const row of rows) {
    if (!isHookRow(row.span)) continue;
    const step = steps.get(row.span.label) ?? { ms: 0, calls: 0 };
    steps.set(row.span.label, { ms: step.ms + Math.min(timeIn(row), ownTime(row.span, children)), calls: step.calls + 1 });
  }
}

/** The method that took at least half of the time; compile, render and the rest of an activation are no method */
function slowestStep(steps: Steps, time: number): Pick<RankedComponent, 'step'> {
  const [method, step] = [...steps].reduce((a, b) => (b[1].ms > a[1].ms ? b : a), ['', { ms: 0, calls: 0 }]);
  const ms = Math.min(step.ms, time);
  return ms > 0 && ms >= time / 2 ? { step: { method, ms, calls: step.calls } } : {};
}

const byTotal = (a: Pick<ComponentTime, 'total' | 'name'>, b: Pick<ComponentTime, 'total' | 'name'>) => b.total - a.total || compareNames(a, b);

type Worked = Pick<Activity, 'start' | 'end' | 'lastEvent' | 'spans'>;

/** The time of each instance in one activity, largest total first. Each moment counts for one component, so the totals never add up to more than the activity. */
export function rankInstances({ spans, start, end }: Worked, keyOf = keysOf(spans)): ComponentTime[] {
  const groups = new Map<string, WorkRow[]>();
  const children = childrenOf(spans);
  for (const span of spans) {
    const key = keyOf(span);
    if (key) addTo(groups, key, { span, end: Math.min(workEnd(span), end), time: 0 });
  }
  const all = [...groups.values()].flat();
  shareTime(all, start, end);
  let free = end - start - sum(all, timeOf);
  return [...groups]
    .map(([key, rows]) => {
      const updates = rows.filter(isUpdate);
      const others = rows.filter((row) => !isUpdate(row));
      const worked = sum(others, ({ span, time }) => Math.min(time, workTime({ ...span, ownUpdates: 0 }, children.get(span.id) ?? [], notRequest)));
      const moved = Math.max(-worked, Math.min(free, misplaced(updates, others)));
      free -= moved;
      const own = worked + moved;
      const update = sum(updates, timeOf);
      return { key, componentId: key.startsWith('name:') ? undefined : key, name: rows[0].span.name ?? key, own, update, total: own + update, waiting: unionLength(waitsOf(rows)), rows };
    })
    .sort(byTotal);
}

/** Whether the recording says how much of the joined updates ran in the component's own rows */
const hasOwnUpdates = (rows: WorkRow[]): boolean => rows.some(({ span }) => span.ownUpdates);
const isJoined = (row: WorkRow): boolean => isUpdate(row) && row.span.count !== 1;

/** The time of each row when joined updates take none from the rows of their own component they began in: most of them ran later. Those of other components keep their place. */
function timesWithoutJoined(ranked: ComponentTime[], from: number, to: number): Map<WaterfallSpan, number> {
  const kept = ranked.flatMap(({ rows }) => rows.filter((row) => !(isJoined(row) && row.base && rows.includes(row.base))).map((row) => ({ ...row, time: 0 })));
  shareTime(kept, from, to);
  return new Map(kept.map(({ span, time }) => [span, time]));
}

/** The components of one or several activities: one row per instance, or per name with `byName`. Times, updates and requests are summed, waiting is the union of all waits; largest total first. */
export function rankComponents(activities: Worked[], byName: boolean): RankedComponent[] {
  const items = new Map<string, RankedComponent & { waits: Array<[number, number]>; instances: Set<string>; steps: Steps }>();
  const known = idsByName(activities.flatMap(({ spans }) => spans));
  for (const activity of activities) {
    const { spans } = activity;
    const keyOf = keysOf(spans, known);
    const children = childrenOf(spans);
    const itemOf = new Map<string, RankedComponent>();
    const ranked = rankInstances(activity, keyOf);
    const times = timesWithoutJoined(ranked, activity.start, activity.end);
    for (const { key: instance, componentId, name, own, update, rows } of ranked) {
      const key = byName ? `name:${name}` : instance;
      let item = items.get(key);
      if (!item) items.set(key, (item = { key, ...(byName || !componentId ? {} : { componentId }), name, own: 0, update: 0, total: 0, updates: 0, average: 0, start: Infinity, waiting: 0, requests: 0, waitsFor: 0, count: 0, ids: [], waits: [], instances: new Set(), steps: new Map() }));
      itemOf.set(instance, item);
      if (componentId && !item.instances.has(instance)) item.ids.push(componentId);
      item.count = item.instances.add(instance).size;
      item.own += own;
      item.update += update;
      for (const wait of waitsOf(rows)) item.waits.push(wait);
      addSteps(item.steps, rows, children, hasOwnUpdates(rows) ? (row) => times.get(row.span)! : timeOf);
      for (const { span, time } of rows) {
        item.start = Math.min(item.start, span.start);
        if (span.kind !== 'update') continue;
        item.updates += span.count ?? 0;
        if ((span.count ?? 0) > 1 && duration(span) - time > CLOCK_MS / 2) item.approximate = true;
      }
    }
    // span ids count per activity: another activity may use the same ones for something else
    const byId = new Map(spans.map((span) => [span.id, span]));
    for (const span of spans) {
      const by = span.request?.by;
      const owner = by && byId.get(by.spanId);
      const item = owner && itemOf.get(keyOf(owner));
      if (!item) continue;
      item.requests++;
      if (by.how === 'in' && waitOverlap(owner, span) > 0) item.waitsFor++;
    }
  }
  return [...items.values()]
    .map(({ waits, instances: _instances, steps, ...item }) => ({ ...item, ...slowestStep(steps, item.own), total: item.own + item.update, average: item.updates ? item.update / item.updates : 0, waiting: unionLength(waits) }))
    .sort(byTotal);
}

export interface MostTime {
  /** Its row in Ranked */
  key: string;
  name: string;
  ms: number;
  /** Its instances that worked in the frame */
  count: number;
  /** The lifecycle method that took at least half of that time */
  step?: { method: string; ms: number };
}

/** The component, or instance, that took at least half of a long frame of the activity. Joined updates have no place of their own, so they count only when all events of the activity ran in the frame, and else take no time from their component either. */
export function mostWorkIn({ start, duration }: LongFrame, activity: Worked, byName: boolean) {
  const end = start + duration;
  const from = Math.max(start, activity.start);
  const to = Math.min(end, activity.end);
  const whole = activity.start >= start - CLOCK_MS && lastEvent(activity) <= end + CLOCK_MS;
  const items = new Map<string, { most: MostTime; rows: WorkRow[][] }>();
  const ranked = rankInstances({ spans: activity.spans, start: from, end: to });
  const times = timesWithoutJoined(ranked, from, to);
  for (const { key: instance, name, total, rows } of ranked) {
    const ms = whole ? total : sum(rows.filter((row) => !isJoined(row)), ({ span }) => times.get(span)!);
    if (ms <= 0) continue;
    const key = byName ? `name:${name}` : instance;
    let item = items.get(key);
    if (!item) items.set(key, (item = { most: { key, name, ms: 0, count: 0 }, rows: [] }));
    item.most.ms += ms;
    item.most.count++;
    item.rows.push(rows);
  }
  const found = [...items.values()].find(({ most }) => most.ms >= duration / 2);
  return found && { ...found, times, whole };
}

/** The same with the lifecycle method that took most of that time */
export function mostTimeIn(frame: LongFrame, activity: Worked, byName: boolean): MostTime | null {
  const found = mostWorkIn(frame, activity, byName);
  if (!found) return null;
  const { most, times, whole } = found;
  const steps: Steps = new Map();
  const children = childrenOf(activity.spans);
  for (const rows of found.rows) addSteps(steps, rows, children, !whole || hasOwnUpdates(rows) ? (row) => times.get(row.span)! : timeOf);
  const { step } = slowestStep(steps, most.ms);
  return step ? { ...most, step: { method: step.method, ms: step.ms } } : most;
}

/** The part of a time range that no component's hook, render or update covers */
function withoutComponents(start: number, end: number, activities: Activity[]): number {
  const work = activities.flatMap((activity) => activity.spans.filter((span) => span.kind !== 'navigation' && span.kind !== 'request').map((span): [number, number] => [Math.max(span.start, start), Math.min(workEnd(span), end)]));
  return end - start - unionLength(work);
}

/** What Ranked cannot show although it took longer than its largest row: the longest handler, or long frame without a known one. `activity` is an index into the list, `frame` the row's id there. */
export function longestUnranked(activities: Activity[], interactions: SlowInteraction[], largest: number): { name: string; ms: number; activity: number; frame: number } | null {
  const byStart = new Map<number, { name: string; start: number; ms: number; known: boolean; activity: number; frame: number }>();
  activities.forEach((activity, index) => {
    for (const { id, handler, frame } of frameSpans(activity, interactions)) {
      // a frame can overlap several activities, and only one of them knows its handler
      if (byStart.has(frame.start) && (!handler || byStart.get(frame.start)!.known)) continue;
      byStart.set(frame.start, { name: handler ?? 'Long frame', start: (handler && frame.script!.start) || frame.start, ms: handler ? frame.script!.duration : frame.duration, known: !!handler, activity: index, frame: id });
    }
  });
  const longest = [...byStart.values()].filter(({ ms }) => ms > largest).sort((a, b) => b.ms - a.ms).find(({ start, ms }) => withoutComponents(start, start + ms, activities) > largest);
  return longest ? { name: longest.name, ms: longest.ms, activity: longest.activity, frame: longest.frame } : null;
}

function idsByName(spans: WaterfallSpan[]): Map<string, string> {
  const ids = new Map<string, string>();
  for (const span of spans) if (span.componentId && span.name && !ids.has(span.name)) ids.set(span.name, span.componentId);
  return ids;
}

export type RankedColumn = 'name' | 'count' | 'start' | 'updates' | 'average' | 'total' | 'own' | 'waiting' | 'requests';

export function sortRanked(items: RankedComponent[], column: RankedColumn, descending: boolean): RankedComponent[] {
  const sign = descending ? -1 : 1;
  return [...items].sort(column === 'name' ? (a, b) => sign * compareNames(a, b) : (a, b) => sign * (a[column] - b[column]) || compareNames(a, b));
}

/** How long the request was open during the span's waiting tail. */
const waitOverlap = (span: WaterfallSpan, request: WaterfallSpan): number => Math.max(0, Math.min(span.end, request.end) - Math.max(workEnd(span), request.start));

/** Requests started in the span that were still open while it waited, longest overlap first; probably started ones are left out. */
export function waitedFor(span: WaterfallSpan, spans: WaterfallSpan[]): Array<{ request: WaterfallSpan; overlap: number }> {
  if (!span.waiting) return [];
  return spans
    .filter((s) => s.request?.by?.spanId === span.id && s.request.by.how === 'in')
    .map((request) => ({ request, overlap: waitOverlap(span, request) }))
    .filter((w) => w.overlap > 0)
    .sort((a, b) => b.overlap - a.overlap);
}

export const longestFrame = (activity: Activity): number => Math.max(0, ...(activity.frames ?? []).map((frame) => frame.duration));

/** How long a row worked, without its waiting. Aurelia 1 has activations that never ended because the component was not attached: what they did is unknown, their steps have rows of their own. */
export const workingTime = (span: WaterfallSpan, stoppedAt: number): number =>
  onlyWaits(span) || (isActivation(span) && span.waiting === undefined && span.end >= stoppedAt) ? 0 : Math.min(span.end, workEnd(span)) - span.start;

/** The activity that worked longest, its long frames included; activities that share a frame count by their rows, and only equal ones by their waiting */
export function longestActivity({ activities, stoppedAt }: Pick<ProfileSnapshotV3, 'activities' | 'stoppedAt'>): number {
  const shown = (ms: number) => Math.round(ms * 10);
  const weights = activities.map((activity) => {
    const rows = activity.spans.map((span): [number, number] => [span.start, span.start + workingTime(span, stoppedAt)]);
    const frames = (activity.frames ?? []).map((frame): [number, number] => [frame.start, frame.start + frame.duration]);
    return [unionLength([...rows, ...frames]), unionLength(rows), duration(activity)].map(shown);
  });
  let best = -1;
  weights.forEach((weight, i) => {
    const differs = best < 0 ? 0 : weight.findIndex((value, at) => value !== weights[best][at]);
    if (best < 0 || (differs >= 0 && weight[differs] > weights[best][differs])) best = i;
  });
  return best;
}

/** Round tick values (1, 2 or 5 times a power of ten) about five per visible width. */
export function rulerTicks(range: number, zoom: number): number[] {
  if (range <= 0) return [0];
  const raw = range / zoom / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 5, 10].map((m) => m * power).find((m) => m >= raw)!;
  const ticks: number[] = [];
  for (let t = 0; t <= range + step * 1e-9; t += step) ticks.push(Math.round(t * 1e6) / 1e6);
  return ticks;
}

// A Timeline row is stamped just after the profiler saw the same call, so a row ending an activity can lie a hair past its end
const SLACK_MS = 1;

/** The activity of a profile that holds a Timeline time (epoch ms), or -1; of several the one that began last, as the others only wait then */
export function activityAt(profile: { timeOrigin: number; activities: Activity[] } | null, t: number): number {
  if (!profile) return -1;
  const at = t - profile.timeOrigin;
  return lastWhere(profile.activities, (activity) => activity.start - SLACK_MS <= at && at <= activity.end + SLACK_MS);
}

/** The deepest row holding a time, or for a navigation the navigation row nearest to it. */
export function spanAt(spans: WaterfallSpan[], at: number, navigation = false): WaterfallSpan | undefined {
  const gap = (span: WaterfallSpan) => Math.max(span.start - at, at - span.end, 0);
  if (navigation) return spans.filter((span) => span.kind === 'navigation').sort((a, b) => gap(a) - gap(b))[0];
  const byId = new Map(spans.map((span) => [span.id, span]));
  const depth = (span: WaterfallSpan): number => (span.parent === null || !byId.has(span.parent) ? 0 : 1 + depth(byId.get(span.parent)!));
  return spans.filter((span) => gap(span) === 0).sort((a, b) => depth(b) - depth(a))[0];
}
