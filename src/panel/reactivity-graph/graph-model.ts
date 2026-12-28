import { formatNumber } from '../../shared/notation';
import type { BindingModeName, DataFlowHop } from '../../shared/types';
import { firstSentence, foldRepeats, hopText, oneTime, partTitle, writesProperty, type FlowRow, type SourceHop } from '../../shared/flow-chains';

export type GraphNodeKind = 'source' | 'bindable' | 'property' | 'getter' | 'callback' | 'watcher' | 'page' | 'controller' | 'child' | 'more';

/** `more` has no word: its name says it */
export const KIND_WORDS: Record<GraphNodeKind, string> = {
  source: 'source',
  bindable: 'bindable',
  property: 'property',
  getter: 'getter',
  callback: 'callback',
  watcher: 'watcher',
  page: 'page part',
  controller: 'template controller',
  child: 'child component',
  more: '',
};

export interface GraphNode {
  /** The same after a refresh, so the box and its focus stay */
  id: string;
  kind: GraphNodeKind;
  name: string;
  /** Set when the box is a property or getter of the component, which can have a row */
  property: string;
  /** The method or getter to open in Sources or the editor */
  member: string;
  /** What a page part sets, such as `title`: the end of its name, which the box never cuts */
  target: string;
  /** The component behind a source or child box, to select it */
  componentId: string | null;
  component: string;
  value: string;
  binding: string;
  /** The template controllers around a page part; the snapshot does not say whether they read the value too */
  inside: string;
  note: string;
  reason: string;
  /** The reason with its fix */
  advice: string;
  /** Tooltip only: the repeats a source is read through, or what a page part does with the value */
  detail: string;
}

export interface GraphEdge {
  id: string;
  from: string;
  to: string;
  mode: BindingModeName | '';
  /** Two-way: `to` also writes `from` */
  writes: boolean;
}

export interface GraphModel {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export interface Neighbours {
  to: Map<string, string[]>;
  from: Map<string, string[]>;
}

export interface GraphChain extends GraphModel {
  up: Set<string>;
  down: Set<string>;
}

export const ownId = (property: string) => `own:${property}`;
export const isOwn = (node: GraphNode) => node.property !== '';

/** Without the item index, so the box stays when the item moves */
const sourceId = (hop: SourceHop) =>
  `source:${hop.componentId ?? hop.componentName}:${hop.path ? `${hop.expression} of ${hop.path.replace(/\[\d+\]/g, '[]')}` : hopText(hop)}`;

const emptyNode = { property: '', member: '', target: '', componentId: null, component: '', value: '', binding: '', inside: '', note: '', reason: '', advice: '', detail: '' };
const memberOf = (property: string, kind: GraphNodeKind) => (kind === 'getter' ? property : '');
const andMore = (count: number) => `and ${formatNumber(count)} more`;

/** One box per source, property, getter, callback and page part. `valueOf` gives the text the rows show, already hidden where they hide it */
export function buildGraph(rows: readonly FlowRow[], valueOf: (property: string) => string): GraphModel {
  const nodes = new Map<string, GraphNode>();
  const edges = new Map<string, GraphEdge>();

  const add = (id: string, node: Pick<GraphNode, 'kind' | 'name'> & Partial<GraphNode>): GraphNode => {
    let box = nodes.get(id);
    if (!box) nodes.set(id, (box = { ...emptyNode, id, ...node }));
    return box;
  };
  const link = (from: string, to: string, mode: GraphEdge['mode'] = '', writes = false) => {
    const id = `${from}>${to}`;
    if (!edges.has(id)) edges.set(id, { id, from, to, mode, writes });
  };
  const own = (property: string, kind: 'property' | 'getter') => add(ownId(property), { kind, name: property, property, member: memberOf(property, kind), value: valueOf(property) }).id;

  for (const { property, kind, observeTitle, notBound, mode } of rows) {
    const reasons = (advice: string | null) => [advice, oneTime(mode)].filter(Boolean).join(' ');
    add(ownId(property), { kind, name: property, property, member: memberOf(property, kind), value: valueOf(property), note: notBound ? 'not bound' : '', reason: reasons(firstSentence(observeTitle)), advice: reasons(observeTitle) });
  }

  const addSources = (id: string, hops: DataFlowHop[], more: number) => {
    let next = id;
    foldRepeats(hops).forEach((hop, index) => {
      // The first hop's mode is the property's own, which says it already
      const reason = (index && oneTime(hop.mode)) || '';
      const source = add(sourceId(hop), {
        kind: 'source',
        name: hopText(hop),
        componentId: hop.componentId,
        component: hop.componentId ? hop.componentName : '',
        binding: hop.binding ?? '',
        note: hop.note ?? '',
        reason,
        advice: reason,
        detail: hop.repeats?.join('\n') ?? '',
      });
      if (source.binding !== (hop.binding ?? '')) source.binding = '';
      if (hop.mode === 'fromView') link(next, source.id, hop.mode);
      else link(source.id, next, hop.mode, hop.mode === 'twoWay');
      next = source.id;
    });
    if (more) link(add(`more:from:${id}`, { kind: 'more', name: andMore(more) }).id, next);
  };

  const addTargets = (id: string, property: string, hops: DataFlowHop[]) => {
    const path: string[] = [];
    const taken = new Map<string, number>();
    hops.forEach((hop, index) => {
      const depth = hop.depth ?? 0;
      path.length = Math.min(path.length, depth);
      const around = path.filter(Boolean).join(' › ');
      const inside = around && `inside ${around}`;
      const unique = (key: string) => {
        const nth = taken.get(key) ?? 0;
        taken.set(key, nth + 1);
        return nth ? `${key}#${nth}` : key;
      };
      if (hop.more) {
        link(id, add(unique(`more:to:${id}:${around}`), { kind: 'more', name: andMore(hop.more), inside }).id);
        return;
      }
      if (hop.controller) path[depth] = `${hop.componentName} ${hop.expression}`;
      // A controller with steps inside is their "inside" line, not a box: the snapshot does not say whether it reads the value itself
      if (hop.controller && (hops[index + 1]?.depth ?? 0) > depth) return;
      const isPart = !hop.controller && !hop.componentId;
      const reason = oneTime(hop.mode) ?? '';
      const target = add(unique(`to:${[hop.componentId ?? '', hop.componentName, hop.mark ?? '', hop.property, hop.expression, around].join(':')}`), {
        kind: hop.controller ? 'controller' : hop.componentId ? 'child' : 'page',
        name: hopText(hop),
        target: isPart ? hop.property : '',
        componentId: hop.componentId,
        component: hop.componentId ? hop.componentName : '',
        binding: !hop.controller && hop.property && hop.expression !== property ? hop.expression : '',
        inside,
        note: [hop.note, hop.listeners.length && `reacts: ${hop.listeners.join(', ')}`].filter(Boolean).join(' · '),
        reason,
        advice: reason,
        detail: isPart ? partTitle(hop) : '',
      });
      if (hop.mode === 'fromView') link(target.id, id, hop.mode);
      else link(id, target.id, hop.mode, writesProperty(hop, property));
    });
  };

  for (const { property, chain } of rows) {
    const id = ownId(property);
    for (const name of chain.reads ?? []) link(own(name, 'property'), id);
    addSources(id, chain.from, chain.more ?? 0);
    for (const { kind, member, label } of chain.reacts) {
      const isWatch = kind === 'watch';
      link(id, kind === 'getter' ? own(member, 'getter') : add(`${kind}:${member}`, { kind: isWatch ? 'watcher' : 'callback', name: label.replace('@watch ', ''), member }).id);
    }
    addTargets(id, property, chain.to);
  }
  return { nodes: [...nodes.values()], edges: [...edges.values()] };
}

/** What each box comes from and goes to; the ends of a two-way binding stand on both sides of each other, unless `oneWay` */
export function neighbours({ nodes, edges }: GraphModel, oneWay = false): Neighbours {
  const to = new Map<string, string[]>(nodes.map((node) => [node.id, []]));
  const from = new Map<string, string[]>(nodes.map((node) => [node.id, []]));
  const connect = (source: string, target: string) => {
    to.get(source)!.push(target);
    from.get(target)!.push(source);
  };
  for (const edge of edges) {
    connect(edge.from, edge.to);
    if (edge.writes && !oneWay) connect(edge.to, edge.from);
  }
  return { to, from };
}

/** The same for two models that differ in nothing but the values, which need no new layout */
export function structureOf({ nodes, edges }: GraphModel): string {
  return JSON.stringify([nodes.map(({ value, ...rest }) => rest), edges]);
}

const SIMPLE_TYPES = new Set(['string', 'number', 'boolean', 'bigint', 'symbol', 'null', 'undefined']);

/** The getters that change only when a property of the component is set, which the panel hears of. One that is polled, or reads from an object or a property nothing observes, can change unheard, so a value read before may be old */
export function trackedGetters(rows: readonly FlowRow[], typeOf: (property: string) => string | undefined): Set<string> {
  const chains = new Map<string, FlowRow['chain']>();
  for (const { property, chain } of rows) if (!chains.has(property)) chains.set(property, chain);
  const known = new Map<string, boolean>();
  const isTracked = (name: string): boolean => {
    const chain = chains.get(name);
    if (!chain?.getter) return chain?.observe !== 'none' && SIMPLE_TYPES.has(typeOf(name) ?? '');
    if (!known.has(name)) {
      known.set(name, false);
      known.set(name, chain.observe !== 'dirty' && !!chain.reads?.length && chain.reads.every(isTracked));
    }
    return known.get(name)!;
  };
  return new Set([...chains.keys()].filter((name) => chains.get(name)!.getter && isTracked(name)));
}

function reach(map: Map<string, string[]>, id: string): Set<string> {
  const seen = new Set([id]);
  for (const at of seen) for (const next of map.get(at) ?? []) seen.add(next);
  seen.delete(id);
  return seen;
}

/** The box with everything it comes from and everything it reaches */
export function chainOf(model: GraphModel, id: string, { to, from } = neighbours(model)): GraphChain {
  const down = reach(to, id);
  const up = reach(from, id);
  const within = (side: Set<string>, box: string) => box === id || side.has(box);
  return {
    nodes: model.nodes.filter((node) => node.id === id || up.has(node.id) || down.has(node.id)),
    edges: model.edges.filter((edge) => [up, down].some((side) => within(side, edge.from) && within(side, edge.to))),
    up,
    down,
  };
}

/** The chain's nearest boxes; the others become one "and <n> more" box on each side. `hold` stays too, with the boxes that lead to it */
export function cutChain(chain: GraphChain, id: string, max: number, hold: string | null = null): GraphModel {
  if (chain.nodes.length <= max) return chain;
  const { to, from } = neighbours(chain);
  // A Set keeps growing while it is walked, so this goes outwards from the box, step by step
  const near = new Set([id]);
  const reachedFrom = new Map<string, string>();
  for (const at of near) {
    for (const next of [...from.get(at)!, ...to.get(at)!]) {
      if (!near.has(next)) reachedFrom.set(next, at);
      near.add(next);
    }
  }
  const path: string[] = [];
  for (let at = hold; at && near.has(at); at = reachedFrom.get(at) ?? null) path.push(at);
  const kept = new Set([...new Set([...path, ...near])].slice(0, max - 2));
  const nodes = chain.nodes.filter((node) => kept.has(node.id));
  const edges = chain.edges.filter((edge) => kept.has(edge.from) && kept.has(edge.to));
  const left = chain.nodes.filter((node) => !kept.has(node.id));
  for (const [side, ends] of [['from', chain.up], ['to', chain.down]] as const) {
    const count = left.filter((node) => (side === 'from' ? ends.has(node.id) : ends.has(node.id) && !chain.up.has(node.id))).length;
    if (!count) continue;
    const more: GraphNode = { ...emptyNode, id: `more:cut:${side}`, kind: 'more', name: andMore(count) };
    nodes.push(more);
    const [outer, inner] = side === 'from' ? (['from', 'to'] as const) : (['to', 'from'] as const);
    const joins = new Set(chain.edges.filter((edge) => !kept.has(edge[outer]) && ends.has(edge[outer]) && kept.has(edge[inner])).map((edge) => edge[inner]));
    for (const at of joins) {
      const [start, end] = side === 'from' ? [more.id, at] : [at, more.id];
      edges.push({ id: `${start}>${end}`, from: start, to: end, mode: '', writes: false });
    }
  }
  return { nodes, edges };
}
