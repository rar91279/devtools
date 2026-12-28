import { describe, it, expect } from 'bun:test';
import type { DataFlowChain, DataFlowHop, DataFlowSnapshot } from '@/shared/types';
import { FlowChains } from '@/shared/flow-chains';
import { layoutGraph, type GraphLayout, type Size } from '@/panel/reactivity-graph/graph-layout';
import { FIND_FROM, findBoxes } from '@/panel/reactivity-graph/graph-find';
import { KIND_WORDS, buildGraph, chainOf, cutChain, neighbours, ownId, structureOf, trackedGetters, type GraphModel, type GraphNode } from '@/panel/reactivity-graph/graph-model';
import snapshots from './fixtures/data-flow.json';

const chain = (property: string, rest: Partial<DataFlowChain> = {}): DataFlowChain => ({ property, bindable: false, mode: null, expression: null, from: [], reacts: [], to: [], ...rest });
const getter = (property: string, reads: string[], rest: Partial<DataFlowChain> = {}) => chain(property, { getter: true, reads, ...rest });
const part = (expression: string, rest: Partial<DataFlowHop> = {}): DataFlowHop => ({ componentId: null, componentName: 'span', property: 'text', expression, mode: 'toView', listeners: [], ...rest });
const controller = (componentName: string, expression: string, depth = 0): DataFlowHop => part(expression, { componentName, property: '', controller: true, depth });
const source = (expression: string, rest: Partial<DataFlowHop> = {}): DataFlowHop => part(expression, { componentId: 'aui-1', componentName: 'app', property: /^\w+$/.test(expression) ? expression : '', binding: `value.bind="${expression}"`, ...rest });

const graphOf = (snapshot: DataFlowSnapshot, values: Record<string, string> = {}) => buildGraph(new FlowChains(snapshot).rows, (property) => values[property] ?? '');
const graph = (...chains: DataFlowChain[]) => graphOf({ chains });
const box = (model: GraphModel, name: string) => model.nodes.find((node) => node.name === name)!;
const arrows = (model: GraphModel) => {
  const names = new Map(model.nodes.map((node) => [node.id, node.name]));
  return model.edges.map(({ from, to, mode }) => [names.get(from), mode ? `-${mode}->` : '->', names.get(to)].join(' '));
};

const real = Object.entries(snapshots).flatMap(([group, components]) => Object.entries(components).map(([name, snapshot]) => [`${name} (${group})`, snapshot as DataFlowSnapshot] as const));

describe('Reactivity graph model', () => {
  it('has one box for a property that two getters read', () => {
    const model = graph(chain('items', { reacts: [{ kind: 'getter', label: 'get count', member: 'count' }] }), getter('count', ['items']), getter('total', ['items']));
    expect(model.nodes.map(({ kind, name }) => `${kind} ${name}`)).toEqual(['property items', 'getter count', 'getter total']);
    expect(arrows(model)).toEqual(['items -> count', 'items -> total']);
  });

  it('draws counter as the rows describe it', () => {
    const model = graphOf(snapshots.v2.counter as DataFlowSnapshot, { value: '0', parity: '"even"' });
    expect(model.nodes.map(({ kind, name }) => `${KIND_WORDS[kind]}: ${name}`)).toEqual([
      'bindable: value',
      'bindable: label',
      'property: parity',
      'getter: doubled',
      'source: app.counter',
      'callback: valueChanged()',
      'watcher: logValue()',
      'page part: <span class="counter-value"> text',
      'child component: counter-badge.count',
      'page part: <span class="counter-label"> text',
      'child component: counter-badge.parity',
      'page part: <span class="counter-value"> title',
    ]);
    expect(arrows(model)).toEqual([
      'app.counter -twoWay-> value',
      'value -> valueChanged()',
      'value -> logValue()',
      'value -> doubled',
      'value -toView-> <span class="counter-value"> text',
      'value -toView-> counter-badge.count',
      'label -toView-> <span class="counter-label"> text',
      'counter-badge.parity -fromView-> parity',
      'doubled -toView-> <span class="counter-value"> title',
    ]);
    expect(box(model, 'value')).toMatchObject({ property: 'value', value: '0', reason: '', note: '' });
    expect(box(model, 'label').note).toBe('not bound');
    expect(box(model, 'parity').reason).toBe('Written by the view (fromView); changing it in code updates nothing.');
    expect(box(model, 'counter-badge.count')).toMatchObject({ componentId: 'aui-6', component: 'counter-badge', note: 'reacts: countChanged()', binding: '', detail: '' });
    expect(box(model, 'app.counter')).toMatchObject({ componentId: 'aui-1', component: 'app', binding: 'value.two-way="counter"' });
    expect(box(model, '<span class="counter-value"> title')).toMatchObject({ binding: 'Doubled: ${doubled}', detail: 'The title of this element follows the value.' });
  });

  it('names a value read through a repeat by its path, on Aurelia 1 and 2, and keeps its box when the item moves', () => {
    for (const { 'user-card': card } of [snapshots.v1, snapshots.v2]) {
      const model = graphOf(card as DataFlowSnapshot);
      const email = box(model, 'app.users[0].email');
      expect(email).toMatchObject({ kind: 'source', binding: 'email.bind="user.email"', note: '', detail: 'repeat.for="user of users", item 1 of 2' });
      const moved = JSON.parse(JSON.stringify(card).replaceAll('"index":0', '"index":1'));
      expect(box(graphOf(moved), 'app.users[1].email').id).toBe(email.id);
    }
  });

  it('draws no arrow between an if and what it contains', () => {
    const model = graph(chain('open', { to: [controller('if', 'open')] }), chain('name', { to: [controller('if', 'open'), controller('repeat', 'item of name', 1), part('name', { depth: 2 }), part('name', { property: 'title' })] }));
    expect(arrows(model)).toEqual(['open -toView-> if · open', 'name -toView-> <span> text', 'name -toView-> <span> title']);
    expect(box(model, '<span> text').inside).toBe('inside if open › repeat item of name');
    expect(box(model, '<span> title').inside).toBe('');
  });

  it('shows left-out hops as a box that leads nowhere', () => {
    const model = graph(chain('name', { bindable: true, mode: 'toView', from: [source('name'), source('title', { componentId: 'aui-0', componentName: 'root' })], more: 4, to: [controller('repeat', 'n of name'), part('n', { depth: 1 }), { ...controller('', '', 1), controller: undefined, more: 7 }] }));
    expect(arrows(model)).toEqual(['app.name -toView-> name', 'root.title -toView-> app.name', 'and 4 more -> root.title', 'name -toView-> <span> text', 'name -> and 7 more']);
    for (const name of ['and 4 more', 'and 7 more']) expect(box(model, name)).toMatchObject({ kind: 'more', componentId: null, property: '' });
    expect(KIND_WORDS.more).toBe('');
  });

  it('says on the box why it does not follow a change', () => {
    const ONE_TIME = 'One time: later changes in the parent do not arrive.';
    const model = graph(
      chain('rate', { bindable: true, mode: 'oneTime', from: [source('rate', { mode: 'oneTime' }), source('tax', { componentName: 'root', mode: 'oneTime' })] }),
      chain('note', { observe: 'none' }),
      getter('sum', ['rate'], { observe: 'dirty' }),
      getter('idle', [], { observe: 'none' }),
    );
    expect(box(model, 'rate').reason).toBe(ONE_TIME);
    expect(box(model, 'app.rate').reason).toBe('');
    expect(box(model, 'root.tax').reason).toBe(ONE_TIME);
    expect(box(model, 'note').reason).toBe('Not observed: changing note does not update the view.');
    expect(box(model, 'note').advice).toContain('make it @observable');
    expect(box(model, 'sum').reason).toStartWith('Dirty-checked:');
    expect(box(model, 'idle').reason).toBe('');
  });

  it('takes every value from the caller, so a hidden value is in no field', () => {
    const chains = [chain('password', { to: [part('password', { property: 'value', componentName: 'input' })] }), getter('login', ['password'])];
    const model = buildGraph(new FlowChains({ chains }).rows, (property) => (property === 'password' ? '[hidden]' : '"ok"'));
    expect(box(model, 'password').value).toBe('[hidden]');
    expect(model.nodes.filter((node) => node.value).map((node) => node.value)).toEqual(['[hidden]', '"ok"']);
  });

  it('follows one property to all it comes from and reaches, and leaves the rest out', () => {
    const model = graphOf(snapshots.madeUp['order-editor'] as DataFlowSnapshot);
    const shown = chainOf(model, ownId('discount'));
    const names = shown.nodes.map((node) => node.name);
    for (const name of ['checkout-page.order.lines', 'lines', 'subtotal', 'coupon', 'total', '<strong> text', 'pay-button.enabled']) expect(names).toContain(name);
    for (const name of ['taxRate', 'shipping', 'lastSaved', 'checkCoupon()']) expect(names).not.toContain(name);
    expect([...shown.up].filter((id) => shown.down.has(id))).toEqual([]);
  });

  it('lists a two-way input as a source of its property and of the getters after it, as the rows do', () => {
    const model = graph(chain('coupon', { to: [part('coupon', { componentName: 'input', property: 'value', mode: 'twoWay' }), part('coupon.code', { componentName: 'input', property: 'title', mode: 'twoWay' })] }), getter('total', ['coupon']));
    const input = box(model, '<input> value').id;
    expect(neighbours(model).from.get(ownId('coupon'))).toEqual([input]);
    expect(neighbours(model).to.get(ownId('coupon'))).toContain(input);
    expect(chainOf(model, ownId('total')).nodes.map((node) => node.name)).toEqual(['coupon', 'total', '<input> value']);
    expect(arrows(model)).toHaveLength(3);
  });

  it('counts a two-way source in both directions, on every hop and on both versions', () => {
    for (const { counter } of [snapshots.v1, snapshots.v2]) {
      const model = graphOf(counter as DataFlowSnapshot);
      const parent = box(model, 'app.counter').id;
      const { to, from } = neighbours(model);
      expect([to.get(ownId('value'))!.includes(parent), from.get(ownId('value'))]).toEqual([true, [parent]]);
      expect(arrows(model).filter((arrow) => arrow.includes('app.counter'))).toEqual(['app.counter -twoWay-> value']);
      expect(chainOf(model, ownId('value')).down.has(parent)).toBe(true);
    }
    const model = graph(chain('value', { bindable: true, mode: 'twoWay', from: [source('count', { mode: 'twoWay' }), source('total', { componentId: 'aui-0', componentName: 'root', mode: 'twoWay' })] }));
    expect([...chainOf(model, ownId('value')).down]).toEqual([box(model, 'app.count').id, box(model, 'root.total').id]);
    expect([...chainOf(model, box(model, 'root.total').id).down].sort()).toEqual([box(model, 'app.count').id, ownId('value')].sort());
  });

  it('turns the arrow of a from-view source, on every hop, and lets the values that go down alone', () => {
    const selected = chain('selected', { bindable: true, mode: 'fromView', from: [source('current', { mode: 'fromView' }), source('picked', { componentId: 'aui-0', componentName: 'root', mode: 'fromView' })] });
    const model = graph(selected, chain('label', { bindable: true, mode: 'toView', from: [source('current')] }));
    expect(arrows(model)).toEqual(['selected -fromView-> app.current', 'app.current -fromView-> root.picked', 'app.current -toView-> label']);
    expect(neighbours(model).from.get(ownId('selected'))).toEqual([]);
    expect([...chainOf(model, ownId('selected')).down].map((id) => model.nodes.find((node) => node.id === id)!.name).sort()).toEqual(['app.current', 'label', 'root.picked']);
    const layout = lay(model);
    const x = (name: string) => layout.nodes.find((node) => node.name === name)!.x;
    expect(problems(layout)).toEqual([]);
    expect(x('selected') < x('app.current') && x('app.current') < x('root.picked') && x('app.current') < x('label')).toBe(true);

    const fed = lay(graph(chain('selected', { bindable: true, mode: 'fromView', from: [source('current', { mode: 'fromView' }), source('first', { componentName: 'root' })] })));
    expect(problems(fed)).toEqual([]);
    expect(fed.nodes.find((node) => node.name === 'root.first')!.x).toBeLessThan(fed.nodes.find((node) => node.name === 'app.current')!.x);
  });

  it('names the method or getter to open for callbacks, watchers and getters only', () => {
    const model = graphOf(snapshots.v2.counter as DataFlowSnapshot);
    expect(model.nodes.filter((node) => node.member).map((node) => `${node.kind} ${node.member}`)).toEqual(['getter doubled', 'callback valueChanged', 'watcher logValue']);
  });

  it('trusts a getter value only when every input is a simple property whose change is reported', () => {
    const chains = [
      chain('name'),
      chain('items'),
      chain('idle', { observe: 'none' }),
      chain('unread', { observe: 'unread' }),
      getter('initials', ['name']),
      getter('greeting', ['initials']),
      getter('count', ['items']),
      getter('summary', ['name', 'count']),
      getter('polled', [], { observe: 'dirty' }),
      getter('blind', []),
      getter('unlisted', ['_private']),
      getter('oneTime', ['idle']),
      getter('stale', ['oneTime']),
      getter('heard', ['unread']),
      getter('a', ['b']),
      getter('b', ['a']),
    ];
    const types: Record<string, string> = { name: 'string', items: 'array', idle: 'number', unread: 'number' };
    expect([...trackedGetters(new FlowChains({ chains }).rows, (name) => types[name])].sort()).toEqual(['greeting', 'heard', 'initials']);
  });

  it('is empty without rows', () => {
    expect(graph()).toEqual({ nodes: [], edges: [] });
  });
});

/** Sizes as the view measures them, near enough for a layout */
const measure = (node: GraphNode): Size => ({ width: 30 + Math.min(210, node.name.length * 7), height: 38 + 14 * [node.value, node.binding, node.inside, node.note, node.reason].filter(Boolean).length });
const VIEW: Size = { width: 1376, height: 700 };
const lay = (model: GraphModel) => layoutGraph(model, measure, VIEW);

/** Points along a path of absolute M, H, V, C and Q commands */
function pointsOf(d: string): Array<[number, number]> {
  const points: Array<[number, number]> = [];
  let at: [number, number] = [0, 0];
  const curve = (...stops: Array<[number, number]>) => {
    const start = [at, ...stops];
    for (let step = 1; step <= 40; step++) {
      let level = start;
      while (level.length > 1) level = level.slice(1).map(([x, y], i) => [level[i][0] + ((x - level[i][0]) * step) / 40, level[i][1] + ((y - level[i][1]) * step) / 40]);
      points.push(level[0]);
    }
    at = stops[stops.length - 1];
  };
  for (const [, command, rest] of d.matchAll(/([MHVCQ])([^MHVCQ]*)/g)) {
    const n = rest.trim().split(/[\s,]+/).map(Number);
    if (n.some(Number.isNaN)) throw new Error(`Not a path: ${d}`);
    if (command === 'M') points.push((at = [n[0], n[1]]));
    else if (command === 'H') curve([n[0], at[1]]);
    else if (command === 'V') curve([at[0], n[0]]);
    else curve(...Array.from({ length: n.length / 2 }, (_, i): [number, number] => [n[2 * i], n[2 * i + 1]]));
  }
  return points;
}

function problems({ nodes, edges, width, height }: GraphLayout): string[] {
  const found: string[] = [];
  nodes.forEach((a, i) => {
    if (a.x < 0 || a.y < 0 || a.x + a.width > width || a.y + a.height > height) found.push(`${a.name} is outside`);
    for (const b of nodes.slice(i + 1)) if (a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height) found.push(`${a.name} overlaps ${b.name}`);
  });
  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const edge of edges) {
    const points = pointsOf(edge.d);
    const [start, end] = [byId.get(edge.from)!, byId.get(edge.to)!];
    const [first, last] = [points[0], points[points.length - 1]];
    if (first[0] !== start.x + start.width || first[1] < start.y || first[1] > start.y + start.height) found.push(`${edge.id} does not start at its box`);
    if (last[0] !== end.x || last[1] !== end.y + end.height / 2 || last[0] !== edge.endX || last[1] !== edge.endY) found.push(`${edge.id} does not end at its box`);
    if (!!edge.word !== !!edge.mode || (edge.word && (edge.word.x >= end.x || edge.word.x < end.x - 56))) found.push(`${edge.id} has its word elsewhere`);
    if (points.some(([x, y]) => x < 0 || y < 0 || x > width || y > height)) found.push(`${edge.id} leaves the surface`);
    for (const node of nodes) if (points.some(([x, y]) => x > node.x && x < node.x + node.width && y > node.y && y < node.y + node.height)) found.push(`${edge.id} runs through ${node.name}`);
  }
  return found;
}

type Rect = [left: number, right: number, top: number, bottom: number];
const wordBox = ({ mode, word }: GraphLayout['edges'][number]): Rect => [word!.x - mode.length * 3, word!.x + mode.length * 3, word!.y - 10, word!.y + 2];

/** The words that another arrow crosses, and those that lie on another word */
function coveredWords({ nodes, edges }: GraphLayout): { crossed: string[]; stacked: string[] } {
  const names = new Map(nodes.map((node) => [node.id, node.name]));
  const words = edges.filter((edge) => edge.word);
  const nameOf = (edge: GraphLayout['edges'][number]) => `${names.get(edge.from)} -> ${names.get(edge.to)}`;
  const crossed = words.filter((edge) => {
    const [left, right, top, bottom] = wordBox(edge);
    return edges.some((other) => other !== edge && pointsOf(other.d).some(([x, y]) => x > left && x < right && y > top && y < bottom));
  });
  const stacked = words.filter((edge, i) => {
    const [left, right, top, bottom] = wordBox(edge);
    return words.slice(i + 1).map(wordBox).some((other) => left < other[1] && other[0] < right && top < other[3] && other[2] < bottom);
  });
  return { crossed: crossed.map(nameOf), stacked: stacked.map(nameOf) };
}

/** The same model for the same seed */
function generated(count: number, seed: number, cycles = true): GraphModel {
  let state = seed;
  const random = (below: number) => ((state = (state * 48271) % 2147483647) % below);
  const properties = Math.ceil(count * 0.25);
  const getters = Math.ceil(count * 0.35);
  const names = Array.from({ length: properties + getters }, (_, i) => (i < properties ? `field${i}` : `getter${i}`));
  const chains = names.map((name, i) => {
    if (i < properties) return chain(name, i % 3 ? {} : { bindable: true, mode: 'toView', from: [source(`${name}Source`)] });
    const reads = Array.from({ length: 1 + random(3) }, () => names[random(i)]);
    if (cycles && i % 9 === 0) reads.push(names[Math.min(names.length - 1, i + 1 + random(6))]);
    return getter(name, [...new Set(reads)]);
  });
  let model = graph(...chains);
  for (let i = 0; model.nodes.length < count; i++) {
    const at = chains[random(chains.length)];
    at.to.push(part(`${at.property} + ${i}`, i % 4 ? {} : { mode: 'twoWay', componentName: 'input', property: 'value' }));
    model = graph(...chains);
  }
  return model;
}

describe('Reactivity graph limits and refresh', () => {
  it('cuts a long chain at the farthest boxes, with one box for the rest on each side', () => {
    const names = Array.from({ length: 21 }, (_, i) => `g${i}`);
    const model = graph(...names.map((name, i) => getter(name, i ? [names[i - 1]] : [])));
    const cut = cutChain(chainOf(model, ownId('g10')), ownId('g10'), 9);
    expect(cut.nodes.map((node) => node.name)).toEqual(['g7', 'g8', 'g9', 'g10', 'g11', 'g12', 'g13', 'and 7 more', 'and 7 more']);
    expect(arrows(cut)).toEqual(['g7 -> g8', 'g8 -> g9', 'g9 -> g10', 'g10 -> g11', 'g11 -> g12', 'g12 -> g13', 'and 7 more -> g7', 'g13 -> and 7 more']);
    const whole = chainOf(model, ownId('g10'));
    expect(cutChain(whole, ownId('g10'), 21) === whole).toBe(true);
  });

  it('keeps one box in a cut chain, with the boxes that lead to it, and stays within the limit', () => {
    const model = graph(chain('hub', { to: Array.from({ length: 20 }, (_, i) => part(`hub + ${i}`)) }), getter('far', ['hub']), getter('farther', ['far']));
    const last = model.nodes.find((node) => node.binding === 'hub + 19')!.id;
    const whole = chainOf(model, ownId('hub'));
    const names = (hold?: string) => cutChain(whole, ownId('hub'), 6, hold).nodes.map((node) => node.id);
    expect(names()).not.toContain(last);
    expect([names(last).includes(last), names(last).length]).toEqual([true, names().length]);
    expect(names(ownId('farther'))).toEqual(expect.arrayContaining(['hub', 'far', 'farther'].map(ownId)));
    expect(names('gone')).toEqual(names());
  });

  it('never draws more than the limit, also with cycles', () => {
    const model = generated(300, 7);
    for (const node of model.nodes.slice(0, 40)) {
      const cut = cutChain(chainOf(model, node.id), node.id, 20);
      expect(cut.nodes.length).toBeLessThanOrEqual(20);
      expect(cut.nodes.some((box) => box.id === node.id)).toBe(true);
      const ids = new Set(cut.nodes.map((box) => box.id));
      expect(cut.edges.every((edge) => ids.has(edge.from) && ids.has(edge.to))).toBe(true);
      expect(problems(lay(cut))).toEqual([]);
    }
  });

  it('has the same structure for other values, and another one for another reason', () => {
    const at = (values: Record<string, string>, observe?: 'none') => structureOf(graphOf({ chains: [chain('a', { observe })] }, values));
    expect(at({ a: '1' })).toBe(at({ a: '2' }));
    expect(at({ a: '1' })).toBe(at({}));
    expect(at({ a: '1' })).not.toBe(at({ a: '1' }, 'none'));
  });
});

describe('Find in graph', () => {
  const model = graphOf({ chains: [
    chain('customerName', { bindable: true, mode: 'toView', from: [part('user', { componentId: 'aui-1', componentName: 'app', property: 'user', binding: 'customer-name.bind="user"' })], more: 4, to: [part('customerName'), part('customerName + suffix', { property: 'title' })] }),
    getter('total', ['customerName']),
  ] }, { total: '"customer 7"', customerName: '"Ada"' });
  const found = (text: string) => findBoxes(model.nodes, text).map((id) => model.nodes.find((node) => node.id === id)!.name);

  it('finds the names and the bindings, ignoring case, in the order of the boxes', () => {
    expect(FIND_FROM).toBe(20);
    expect(found('TOTAL')).toEqual(['total']);
    expect(found('suffix')).toEqual(['<span> title']);
    expect(found(' customername ')).toEqual(['customerName', '<span> title']);
  });

  it('finds no value, no box for the rest and nothing for an empty text', () => {
    expect([found('ada'), found('customer 7'), found('more'), found(''), found('  ')]).toEqual([[], [], [], [], []]);
  });
});

describe('Reactivity graph layout', () => {
  it.each(real)('lays out %s without overlaps and without arrows through boxes', (_, snapshot) => {
    const model = graphOf(snapshot, { value: '0', name: '"John Doe"' });
    const layout = lay(model);
    expect(problems(layout)).toEqual([]);
    expect(layout.nodes).toHaveLength(model.nodes.length);
    expect(layout.edges.map((edge) => edge.id).sort()).toEqual(model.edges.map((edge) => edge.id).sort());
  });

  it.each(real)('lays out the chain of each property of %s', (_, snapshot) => {
    const model = graphOf(snapshot);
    for (const { property } of snapshot.chains) {
      const layout = lay(chainOf(model, ownId(property)));
      expect(problems(layout)).toEqual([]);
      expect(layout.pieces).toBe(1);
    }
  });

  it('moves the word of an arrow along the arrow to where no other arrow runs', () => {
    const boxSize = (node: GraphNode): Size => ({ width: 264, height: 16 + 16 * [node.name, node.value || node.binding, node.reason].filter(Boolean).length });
    for (const { app } of [snapshots.v1, snapshots.v2]) expect(coveredWords(layoutGraph(buildGraph(new FlowChains(app as DataFlowSnapshot).rows, () => '1'), boxSize, VIEW))).toEqual({ crossed: [], stacked: [] });
    const { edges, nodes } = lay(graph(chain('name', { bindable: true, mode: 'twoWay', from: [source('user', { mode: 'twoWay' })] })));
    const [{ endY, word }] = edges;
    expect([nodes.length, word]).toEqual([2, { x: edges[0].endX - 28, y: endY - 6 }]);
  });

  it.each(real)('never puts one word on another in %s', (_, snapshot) => {
    expect(coveredWords(lay(graphOf(snapshot, { value: '0' }))).stacked).toEqual([]);
  });

  it('keeps the words of two crossing arrows apart, and off the arrows that run back', () => {
    const { nodes } = graph(chain('a'), chain('b'), chain('c'), chain('d'));
    const edges = nodes.slice(0, 2).flatMap(({ id: from }) => nodes.slice(2).map(({ id: to }) => ({ id: `${from}>${to}`, from, to, mode: 'toView' as const, writes: false })));
    const layout = lay({ nodes, edges });
    expect(problems(layout)).toEqual([]);
    expect(coveredWords(layout).stacked).toEqual([]);

    const back = lay(graph(chain('a', { to: [part('a')] }), getter('b', ['a', 'c'], { to: [part('b')] }), getter('c', ['b'])));
    expect(problems(back)).toEqual([]);
    expect(coveredWords(back).stacked).toEqual([]);
  });

  it.each([50, 150, 300])('lays out %d generated boxes, with cycles and unconnected boxes', (count) => {
    for (const seed of [1, 7, 42]) {
      const model = generated(count, seed);
      const layout = lay(model);
      expect(layout.nodes).toHaveLength(count);
      expect(layout.edges).toHaveLength(model.edges.length);
      expect(layout.pieces).toBeGreaterThan(1);
      expect(problems(layout)).toEqual([]);
    }
  });

  it('runs from left to right except where a cycle goes back', () => {
    const at = (layout: GraphLayout, name: string) => layout.nodes.find((node) => node.name === name)!.x;
    const forward = lay(generated(150, 3, false));
    const x = new Map(forward.nodes.map((node) => [node.id, node.x]));
    expect(forward.edges.filter((edge) => x.get(edge.from)! >= x.get(edge.to)!)).toEqual([]);

    const cycle = lay(graph(getter('a', ['c']), getter('b', ['a']), getter('c', ['b']), getter('self', ['self'])));
    expect(problems(cycle)).toEqual([]);
    expect(new Set(['a', 'b', 'c'].map((name) => at(cycle, name))).size).toBe(3);
  });

  it('starts the boxes of one column on one line in all parts of a stack', () => {
    const model = graph(...['a', 'aMuchLongerName', 'b'].map((name) => chain(name, { bindable: true, from: [source(`${name}Source`)], to: [part(name)] })));
    const { nodes, pieces } = layoutGraph(model, measure, { width: 100, height: 100_000 });
    expect([pieces, new Set(nodes.map((node) => node.x)).size]).toEqual([3, 3]);
  });

  it('puts a box and its only follower on one line, all along a chain of getters', () => {
    const names = Array.from({ length: 8 }, (_, i) => `g${i}`);
    const model = graph(chain('name', { bindable: true, from: [source('user')], to: [part('name', { componentName: 'input', property: 'value', mode: 'twoWay' })] }), ...names.map((name, i) => getter(name, [i ? names[i - 1] : 'name'], i === 7 ? { to: [part(name)] } : {})));
    const layout = lay(model);
    expect(problems(layout)).toEqual([]);
    const middles = names.map((name) => layout.nodes.find((node) => node.name === name)!).map((node) => node.y + node.height / 2);
    expect(new Set(middles).size).toBe(1);
  });

  it('gives the same layout for the same model and does not change the model', () => {
    const model = generated(150, 5);
    const before = JSON.stringify(model);
    expect(JSON.stringify(lay(model))).toBe(JSON.stringify(lay(generated(150, 5))));
    expect(JSON.stringify(model)).toBe(before);
  });

  it('packs separate pieces to the shape of the view and keeps what was measured on the box', () => {
    const model = graphOf(snapshots.v2.app as DataFlowSnapshot);
    const wide = layoutGraph(model, (node) => ({ ...measure(node), lines: [node.name] }), { width: 1600, height: 400 });
    const tall = layoutGraph(model, measure, { width: 400, height: 1600 });
    expect(wide.width / wide.height).toBeGreaterThan(tall.width / tall.height);
    expect(wide.pieces).toBeGreaterThan(10);
    expect(wide.nodes.every((node) => node.lines[0] === node.name)).toBe(true);
  });

  it('puts the part with a reason at the top left, then larger parts, whatever the values are', () => {
    const chains = [...Array.from({ length: 8 }, (_, i) => chain(`p${8 - i}`, { to: Array.from({ length: i === 3 ? 4 : 1 }, (_, n) => part(`p${8 - i} + ${n}`)) })), chain('price', { observe: 'none', to: [part('price')] })];
    const order = (values: Record<string, string>) =>
      layoutGraph(graphOf({ chains }, values), measure, { width: 100, height: 100_000 }).nodes.filter((node) => node.property).sort((a, b) => a.y - b.y).map((node) => node.name);
    expect(order({})).toEqual(['price', 'p5', 'p1', 'p2', 'p3', 'p4', 'p6', 'p7', 'p8']);
    expect(order({ p8: '"long enough to need a line"', p2: '1' })).toEqual(order({}));
    const first = lay(graphOf({ chains })).nodes.find((node) => node.name === 'price')!;
    expect([first.x, first.y]).toEqual([0, 0]);
  });

  it('is empty for an empty model', () => {
    expect(lay({ nodes: [], edges: [] })).toEqual({ nodes: [], edges: [], width: 0, height: 0, pieces: 0 });
  });

  it('is fast enough for a chain of 300 getters that all read the first one too', () => {
    const model = graph(...Array.from({ length: 300 }, (_, i) => getter(`g${i}`, i ? [...new Set(['g0', `g${i - 1}`])] : [])));
    lay(model);
    const times = Array.from({ length: 5 }, () => {
      const start = performance.now();
      lay(model);
      return performance.now() - start;
    }).sort((a, b) => a - b);
    console.info(`layout of a 300 getter chain, ${model.edges.length} arrows: median ${times[2].toFixed(1)} ms`);
    expect(times[2]).toBeLessThan(400);
  });

  it('is fast enough for 300 boxes', () => {
    const model = generated(300, 11);
    const times = Array.from({ length: 9 }, () => {
      const start = performance.now();
      lay(model);
      return performance.now() - start;
    }).sort((a, b) => a - b);
    console.info(`layout of 300 boxes and ${model.edges.length} arrows: median ${times[4].toFixed(1)} ms`);
    expect(times[4]).toBeLessThan(200);
  });
});
