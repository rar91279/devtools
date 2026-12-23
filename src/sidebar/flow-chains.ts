import type { DataFlowChain, DataFlowHop, DataFlowSnapshot } from '../shared/types';
import { modeTitle, observeTitle } from './format';

export const FLOW_MAX_DEPTH = 8;
export const FLOW_MAX_STEPS = 20;

/** One line of an open Reactivity row, with what it leads to (or comes from) nested below it */
export interface FlowStep {
  /** Unique among its siblings and the same after a refresh, so the element and its focus stay */
  key: string;
  text: string;
  /** What activating the name does: select the component, open the row of this section, or open the member in Sources */
  link: 'component' | 'row' | 'sources' | null;
  listener: boolean;
  componentId: string | null;
  /** The property to show, or the method or getter to open */
  property: string;
  /** A "reads" step: the property whose value stands behind the name when the inspector has it; else empty */
  reads: string;
  /** Accessible name when the text alone does not say enough: a callback, watcher or getter button, a source read through a repeat */
  label: string | null;
  title: string | null;
  notObserved: boolean;
  reason: string | null;
  binding: string;
  note: string;
  /** Empty when it equals the row's own mode; the line's title then carries the mode */
  mode: string;
  modeTitle: string;
  lineTitle: string | null;
  reacts: string | null;
  /** "shown above" or "and <n> more" in place of nested steps */
  end: string | null;
  list: FlowStepList | null;
}

export interface FlowStepList {
  steps: FlowStep[];
  more: string | null;
}

export interface FlowRow {
  key: string;
  property: string;
  kind: 'bindable' | 'property' | 'getter';
  /** Why the view does not follow the property; null when Aurelia observes it */
  observeTitle: string | null;
  mode: string | null;
  modeTitle: string;
  summary: string;
  notBound: boolean;
  chain: DataFlowChain;
}

export interface FlowGroups {
  /** Why the view does not follow the property; stands above the groups, like `oneTime` */
  reason: string | null;
  oneTime: string | null;
  showFrom: boolean;
  from: FlowStepList | null;
  reacts: FlowStepList | null;
  to: FlowStepList | null;
}

interface Pending {
  step: FlowStep;
  /** Page parts: names the step in its title when another in the list has the same text */
  expression?: string;
  /** The chain whose steps these are: a second time it reads "shown above" */
  chain?: DataFlowChain;
  expand?: () => Pending[];
  /** Stands for this many steps that were never read */
  more?: number;
}

const andMore = (n: number) => (n ? `and ${n} more` : null);
const count = (n: number) => (n ? String(n) : 'none');

/** A hop into the component, with the repeats over an Array it reads through folded into `path` */
export interface SourceHop extends DataFlowHop {
  /** From the owner to the item, e.g. `users[0].email` */
  path?: string;
  /** The folded repeats, outermost first */
  repeats?: string[];
}

/** `path` read from the owner of the repeat instead of from its item; null when that is no path */
function itemPath(path: string, { index, binding, expression }: DataFlowHop): string | null {
  if (index == null || / [&|] /.test(path) || !/^(?!\$(parent|host)\b)[\w$]+(\??\.[\w$]+)*$/.test(expression)) return null;
  const local = binding?.match(/\.for="([\w$]+) of /)?.[1];
  if (!local || path.match(/^[\w$]+/)?.[0] !== local) return null;
  return `${expression}[${index}]${path.slice(local.length)}`;
}

export function foldRepeats(hops: DataFlowHop[]): SourceHop[] {
  const out: SourceHop[] = [];
  for (const hop of hops) {
    const inner = out[out.length - 1];
    const path = inner && itemPath(inner.path ?? inner.expression, hop);
    if (!path) out.push(hop);
    else out[out.length - 1] = { ...inner, property: hop.property || path.match(/^[\w$]+/)![0], path, repeats: [`${hop.binding}, ${hop.note}`, ...(inner.repeats ?? [])] };
  }
  return out;
}

/** A fromView binding in the component's own template: the child writes the property, so the value comes from there */
const writesBack = (hop: DataFlowHop) => hop.mode === 'fromView' && !hop.depth && !hop.controller;
export const fromViewOnly = (chain: DataFlowChain) => chain.to.length > 0 && chain.to.every(writesBack);
const sourceHops = (chain: DataFlowChain): SourceHop[] => [...chain.to.filter(writesBack), ...foldRepeats(chain.from)];
const targetHops = (chain: DataFlowChain) => chain.to.filter((hop) => !writesBack(hop));
/** A two-way binding of the component's own template on the property itself, not on a member of it; it writes the property as well as reading it */
export const writesProperty = (hop: DataFlowHop, property: string) =>
  hop.mode === 'twoWay' && !hop.controller && !hop.more && hop.expression.split(/ [&|] /)[0].replace(/^\$?this\./, '') === property;

/** An element of the component's own template; hops from the parent always carry their binding */
const isPagePart = (hop: DataFlowHop) => !hop.componentId && !hop.controller && hop.binding === undefined;
const MARK_LENGTH = 24;
/** Classes the frameworks add to elements with bindings */
const FRAMEWORK_CLASSES = new Set(['au', 'au-target']);

/** The element as in the template: its tag with the id or first class */
function tagText({ componentName, mark }: DataFlowHop, max = Infinity): string {
  if (componentName === 'element') return componentName;
  if (!mark || FRAMEWORK_CLASSES.has(mark)) return `<${componentName}>`;
  const isId = mark.startsWith('#');
  const name = isId ? mark.slice(1) : mark;
  return `<${componentName} ${isId ? 'id' : 'class'}="${name.length > max ? `${name.slice(0, max - 1)}…` : name}">`;
}

export function hopText(hop: SourceHop): string {
  if (isPagePart(hop)) return `${tagText(hop, MARK_LENGTH)} ${hop.property}`;
  return [hop.componentName, hop.path ?? (hop.property || hop.expression)].filter(Boolean).join(' · ');
}

/** What a page part does with the value, in a sentence; its whole tag first when the line shortens it */
export function partTitle(hop: DataFlowHop): string {
  const [name, detail] = hop.property.split(/\.(.*)/);
  const what = `${detail ? `${name} "${detail}"` : name} of this element`;
  const says = {
    oneTime: `The ${what} is set once from the value.`,
    toView: `The ${what} ${name === 'text' ? 'shows' : 'follows'} the value.`,
    twoWay: `The ${what} follows the property, and a change there sets the property.`,
    fromView: `A change of the ${what} sets the property.`,
  }[hop.mode];
  const tag = tagText(hop);
  return tag === tagText(hop, MARK_LENGTH) ? says : `${tag}\n${says}`;
}

const ONE_TIME = 'One time: later changes in the parent do not arrive.';
export const oneTime = (mode: string | null) => (mode === 'oneTime' ? ONE_TIME : null);

/** Only the first sentence: the advice stays in the title */
export const firstSentence = (text: string | null) => text?.match(/^.*?\.(?=\s[A-Z]|$)/)?.[0] ?? text;

const emptyStep = (key: string, text: string): FlowStep => ({
  key,
  text,
  link: null,
  listener: false,
  componentId: null,
  property: '',
  reads: '',
  label: null,
  title: null,
  notObserved: false,
  reason: null,
  binding: '',
  note: '',
  mode: '',
  modeTitle: '',
  lineTitle: null,
  reacts: null,
  end: null,
  list: null,
});

/** The chains of one snapshot, indexed to follow a property through the component's getters */
export class FlowChains {
  readonly rows: FlowRow[];
  private readonly byName = new Map<string, DataFlowChain>();
  /** Per getter the chains that name it in what reacts to them */
  private readonly readBy = new Map<string, DataFlowChain[]>();
  private readonly version: number;

  constructor(snapshot: DataFlowSnapshot | null) {
    const chains = snapshot?.chains ?? [];
    this.version = snapshot?.v1Note ? 1 : 2;
    for (const chain of chains) {
      if (!this.byName.has(chain.property)) this.byName.set(chain.property, chain);
      for (const { kind, member } of chain.reacts) if (kind === 'getter') this.readBy.set(member, [...(this.readBy.get(member) ?? []), chain]);
    }
    this.rows = chains.map((chain, index) => this.row(chain, index));
  }

  /** The nested steps of an open row */
  groups(row: FlowRow): FlowGroups {
    const { chain } = row;
    const from = this.list(this.sources(chain, chain.mode, true), chain);
    return {
      reason: firstSentence(row.observeTitle),
      oneTime: oneTime(chain.mode),
      showFrom: row.notBound || !!from,
      from,
      reacts: this.list(this.listeners(chain, chain.mode), chain),
      to: this.list(this.targets(chain, chain.mode), chain),
    };
  }

  private row(chain: DataFlowChain, index: number): FlowRow {
    const from = sourceHops(chain);
    const indirect = this.throughGetters(chain);
    const parts = [
      `Reacts here: ${count(chain.reacts.length)}`,
      `Goes to: ${count(targetHops(chain).filter((hop) => !hop.controller && !hop.more).length)}${indirect ? `, ${indirect} more through getters` : ''}`,
    ];
    if (chain.bindable || from.length) parts.unshift(from.length ? `Comes from ${hopText(from[0])}` : 'not bound');
    return {
      key: this.byName.get(chain.property) === chain ? chain.property : `${chain.property}#${index}`,
      property: chain.property,
      kind: chain.bindable ? 'bindable' : chain.getter ? 'getter' : 'property',
      observeTitle: this.observeTitle(chain),
      mode: chain.mode,
      modeTitle: modeTitle(chain.mode),
      summary: parts.join('; '),
      notBound: chain.bindable && !from.length,
      chain,
    };
  }

  private observeTitle(chain: DataFlowChain): string | null {
    return chain.getter && chain.observe === 'none' ? null : observeTitle(chain.property, chain.observe, this.version, fromViewOnly(chain));
  }

  private getters(chain: DataFlowChain): DataFlowChain[] {
    return chain.reacts.flatMap((listener) => (listener.kind === 'getter' ? this.byName.get(listener.member) ?? [] : []));
  }

  /** Page parts, child properties and callbacks that only the getters reading `chain` reach */
  private throughGetters(chain: DataFlowChain): number {
    const visited = new Set([chain]);
    const direct = ends(chain);
    const reached = new Set<string>();
    const queue = this.getters(chain);
    for (const getter of queue) {
      if (visited.has(getter)) continue;
      visited.add(getter);
      for (const end of ends(getter)) if (!direct.has(end)) reached.add(end);
      queue.push(...this.getters(getter));
    }
    return reached.size;
  }

  private sources(chain: DataFlowChain, rowMode: string | null, own = false): Pending[] {
    const written = chain.to.filter(writesBack).map((hop) => ownWriter(hop, rowMode));
    const hops = foldRepeats(chain.from).map((hop) => ({ step: hopStep(hop, false, rowMode) }));
    // The row's mode is that of its first hop, so the row's own line says it already
    if (own && hops.length) hops[0].step.reason = null;
    const parts = chain.to.filter((hop) => writesProperty(hop, chain.property)).map((hop) => ownWriter(hop, rowMode));
    return [...written, ...hops, ...(chain.more ? [cut(chain.more)] : []), ...parts, ...this.reads(chain).map((read) => this.readStep(read, rowMode))];
  }

  /** What a getter reads: its own properties, then the paths into other objects, which only name the getter in what reacts to them */
  private reads(chain: DataFlowChain): Array<string | DataFlowChain> {
    if (!chain.getter) return [];
    const own = (chain.reads ?? []).map((name) => this.byName.get(name) ?? name);
    return [...new Set([...own, ...(this.readBy.get(chain.property) ?? [])])];
  }

  private readStep(read: string | DataFlowChain, rowMode: string | null): Pending {
    if (typeof read === 'string') return { step: { ...emptyStep(read, `reads ${read}`), reads: read } };
    const unbound = read.bindable && !sourceHops(read).length;
    return {
      step: { ...emptyStep(read.property, `reads ${read.property}`), link: 'row', property: read.property, reads: read.property, note: unbound ? 'not bound' : '', ...this.observed(read) },
      chain: read,
      expand: () => this.sources(read, rowMode),
    };
  }

  private listeners(chain: DataFlowChain, rowMode: string | null): Pending[] {
    return chain.reacts.map((listener) => {
      const getter = listener.kind === 'getter' ? this.byName.get(listener.member) : undefined;
      const label = getter ? `Show the ${listener.member} row` : `Open ${listener.member} in Sources`;
      const step: FlowStep = { ...emptyStep(`${listener.kind}:${listener.member}`, listener.label), link: getter ? 'row' : 'sources', listener: true, property: listener.member, label, title: label };
      if (!getter) return { step };
      return {
        step: { ...step, ...this.observed(getter, label) },
        chain: getter,
        expand: () => [...this.listeners(getter, rowMode), ...this.targets(getter, rowMode)],
      };
    });
  }

  private observed(chain: DataFlowChain, title: string | null = null): Pick<FlowStep, 'title' | 'notObserved' | 'reason'> {
    const advice = this.observeTitle(chain);
    return { title: advice ?? title, notObserved: !!advice, reason: firstSentence(advice) };
  }

  /** The hops with the ones inside a template controller's views below it */
  private targets(chain: DataFlowChain, rowMode: string | null): Pending[] {
    const top: Pending[] = [];
    const open: Array<{ depth: number; below: Pending[] }> = [];
    for (const hop of targetHops(chain)) {
      const depth = hop.depth ?? 0;
      while (open.length && open[open.length - 1].depth >= depth) open.pop();
      const below: Pending[] = [];
      const pending = hop.more ? cut(hop.more) : { step: hopStep(hop, true, rowMode), expression: hop.property && hop.expression, expand: () => below };
      (open[open.length - 1]?.below ?? top).push(pending);
      open.push({ depth, below });
    }
    return top;
  }

  private list(pending: Pending[], owner: DataFlowChain): FlowStepList | null {
    return this.build(pending, 1, new Set([owner]));
  }

  // The group's own list is never cut: it is all the property itself does. `shown` holds the chains whose steps are already in the group
  private build(pending: Pending[], level: number, shown: Set<DataFlowChain>): FlowStepList | null {
    if (!pending.length) return null;
    const all = pending.filter((item) => !item.more);
    const kept = level === 1 ? all : all.slice(0, FLOW_MAX_STEPS);
    // Getters last: their steps would part the others from the step they belong to
    kept.sort((a, b) => Number(!!a.chain) - Number(!!b.chain));
    const texts = new Map<string, number>();
    for (const { step } of kept) texts.set(step.text, (texts.get(step.text) ?? 0) + 1);
    const keys = new Map<string, number>();
    const steps = kept.map(({ step, expression, chain, expand }) => {
      if (expression && texts.get(step.text)! > 1) step.lineTitle = [expression, step.lineTitle].filter(Boolean).join('\n');
      const nth = keys.get(step.key) ?? 0;
      keys.set(step.key, nth + 1);
      if (nth) step.key = `${step.key}#${nth}`;
      if (chain && shown.has(chain)) {
        step.end = 'shown above';
        return step;
      }
      const below = expand?.() ?? [];
      if (!below.length) return step;
      if (level === FLOW_MAX_DEPTH) step.end = andMore(size(below));
      else {
        if (chain) shown.add(chain);
        step.list = this.build(below, level + 1, shown);
      }
      return step;
    });
    return { steps, more: andMore(size(pending) - kept.length) };
  }
}

const size = (pending: Pending[]) => pending.reduce((sum, item) => sum + (item.more ?? 1), 0);
const cut = (more: number): Pending => ({ step: emptyStep('more', ''), more });

/** Where a chain ends in this component; two bindings of one chain with the same text count twice, one binding that reads two getters once */
function ends(chain: DataFlowChain): Set<string> {
  const found = new Set<string>();
  const add = (key: string) => {
    let nth = 0;
    while (found.has(`${key}#${nth}`)) nth++;
    found.add(`${key}#${nth}`);
  };
  for (const listener of chain.reacts) if (listener.kind !== 'getter') add(`${listener.kind}:${listener.member}`);
  for (const hop of targetHops(chain)) if (!hop.controller && !hop.more) add(`${hop.componentId ?? hop.componentName}:${hop.property}:${hop.expression}`);
  return found;
}

/** A part of the component's own template as a source: what reacts to it there belongs to Goes to */
const ownWriter = (hop: DataFlowHop, rowMode: string | null): Pending => ({ step: { ...hopStep(hop, true, rowMode), reacts: null }, expression: hop.expression });

function hopStep(hop: SourceHop, downstream: boolean, rowMode: string | null): FlowStep {
  const mode = modeTitle(hop.mode, hop.componentId || !downstream ? 'component' : 'element');
  const sameMode = hop.mode === rowMode;
  const text = hopText(hop);
  return {
    ...emptyStep(`${hop.componentId ?? hop.componentName}:${hop.property}:${hop.expression}`, text),
    link: hop.componentId ? 'component' : null,
    componentId: hop.componentId,
    property: hop.property,
    binding: hop.binding ?? '',
    note: hop.note ?? '',
    reason: oneTime(hop.mode),
    mode: sameMode ? '' : hop.mode,
    modeTitle: mode,
    label: hop.repeats ? [text, ...hop.repeats].join(', ') : null,
    lineTitle: [...(hop.repeats ?? []), isPagePart(hop) && partTitle(hop), sameMode && mode].filter(Boolean).join('\n') || null,
    reacts: downstream && hop.componentId && hop.listeners.length ? `reacts: ${hop.listeners.join(', ')}` : null,
  };
}

