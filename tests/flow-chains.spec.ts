import { describe, it, expect } from 'bun:test';
import type { DataFlowChain, DataFlowHop, DataFlowSnapshot } from '@/shared/types';
import { FlowChains, type FlowGroups, type FlowStepList } from '@/sidebar/flow-chains';

const chain = (property: string, rest: Partial<DataFlowChain> = {}): DataFlowChain => ({ property, bindable: false, mode: null, expression: null, from: [], reacts: [], to: [], ...rest });
const getter = (property: string, reads: string[], rest: Partial<DataFlowChain> = {}) => chain(property, { getter: true, reads, ...rest });
const get = (...names: string[]) => names.map((member) => ({ kind: 'getter' as const, label: `get ${member}`, member }));
const part = (expression: string, componentName = 'span', property = 'text'): DataFlowHop => ({ componentId: null, componentName, property, expression, mode: 'toView', listeners: [] });
const child = (componentName: string, property: string, expression: string): DataFlowHop => ({ componentId: `aui-${componentName}`, componentName, property, expression, mode: 'toView', listeners: [] });
const cartHop: DataFlowHop = { componentId: 'aui-1', componentName: 'app', property: 'cart', expression: 'cart', mode: 'toView', binding: 'items.bind="cart"', listeners: [] };

const tree = (list: FlowStepList | null, level = 0): string[] =>
  list ? [...list.steps.flatMap((s) => ['> '.repeat(level) + [s.text, s.end].filter(Boolean).join(' '), ...tree(s.list, level + 1)]), ...(list.more ? ['> '.repeat(level) + list.more] : [])] : [];
const flowOf = (chains: DataFlowChain[], v1 = false) => new FlowChains({ chains, ...(v1 ? { v1Note: true as const } : {}) } satisfies DataFlowSnapshot);
const open = (chains: DataFlowChain[], property: string, v1 = false): FlowGroups => {
  const flow = flowOf(chains, v1);
  return flow.groups(flow.rows.find((row) => row.property === property)!);
};
const summary = (chains: DataFlowChain[], property: string) => flowOf(chains).rows.find((row) => row.property === property)!.summary;

const cart = (): DataFlowChain[] => [
  chain('items', { bindable: true, mode: 'toView', from: [cartHop], reacts: [{ kind: 'changed', label: 'itemsChanged()', member: 'itemsChanged' }, ...get('subtotal')], to: [child('order-list', 'items', 'items')] }),
  chain('rate', { observe: 'none', reacts: get('total') }),
  getter('subtotal', ['items'], { reacts: get('total') }),
  getter('total', ['subtotal', 'rate'], { to: [part('total'), child('pay-button', 'amount', 'total')] }),
];

describe('Reactivity steps', () => {
  it('follows a chain of getters to its end', () => {
    expect(tree(open(cart(), 'items').reacts)).toEqual(['itemsChanged()', 'get subtotal', '> get total', '> > span · text', '> > pay-button · amount']);
    expect(tree(open(cart(), 'items').to)).toEqual(['order-list · items']);
  });

  it('goes down to the source under a getter, with the reasons on the way', () => {
    const { from, reason } = open(cart(), 'total');
    expect(tree(from)).toEqual(['reads subtotal', '> reads items', '> > app · cart', 'reads rate']);
    expect(reason).toBeNull();
    const rate = from!.steps[1];
    expect([rate.notObserved, rate.reason]).toEqual([true, 'Not observed: changing rate does not update the view.']);
    expect(rate.title).toStartWith('Not observed: changing rate does not update the view. Bind it directly');
    expect(open(cart(), 'rate').reason).toBe('Not observed: changing rate does not update the view.');
  });

  it('says why a dirty-checked getter is on the way, on Aurelia 1 and 2', () => {
    const chains = [chain('a', { reacts: get('b') }), getter('b', ['a'], { observe: 'dirty' }), getter('c', ['b'])];
    expect(open(chains, 'c').from!.steps[0].reason).toStartWith('Dirty-checked: Aurelia cannot observe b');
    const v1 = open(chains, 'a', true).reacts!.steps[0];
    expect(v1.reason).toBe('Dirty-checked: Aurelia re-reads b every 120 ms.');
    expect(v1.title).toContain("Add @computedFrom('a', 'b')");
    expect(v1.label).toBe('Show the b row');
  });

  const ONE_TIME = 'One time: later changes in the parent do not arrive.';
  const oneTimeRate = (): DataFlowChain =>
    chain('rate', { bindable: true, mode: 'oneTime', from: [{ ...cartHop, property: 'rate', mode: 'oneTime' }, { ...cartHop, componentId: 'aui-0', componentName: 'root', property: 'rate', mode: 'oneTime' }], reacts: get('tax') });

  it('says that a one-time binding brings no later changes, once for the row itself and on nested steps', () => {
    const chains = [oneTimeRate(), getter('tax', ['rate'], { to: [{ ...part('tax'), mode: 'oneTime' }] })];
    const own = open(chains, 'rate');
    expect(own.oneTime).toBe(ONE_TIME);
    expect(own.from!.steps.map((s) => [s.text, s.reason])).toEqual([['app · rate', null], ['root · rate', ONE_TIME]]);
    expect(own.reacts!.steps[0].list!.steps[0].reason).toBe(ONE_TIME);
    const tax = open(chains, 'tax');
    expect(tax.oneTime).toBeNull();
    expect(tax.from!.steps[0].list!.steps[0].reason).toBe(ONE_TIME);
    expect(open(cart(), 'items').from!.steps[0].reason).toBeNull();
  });

  it('keeps an own reason out of Comes from', () => {
    const { reason, showFrom } = open(cart(), 'rate');
    expect(reason).toStartWith('Not observed:');
    expect(showFrom).toBe(false);
  });

  it('lists the own template parts that write the property after the parent hops', () => {
    const input = (expression: string, rest: Partial<DataFlowHop> = {}): DataFlowHop => ({ ...part(expression, 'input', 'value'), mode: 'twoWay', ...rest });
    const chains = [
      chain('name', { bindable: true, mode: 'toView', from: [cartHop], to: [part('name'), input('name & validate'), input('name.first'), input('$this.name', { depth: 1 }), { ...input('name'), controller: true }] }),
      chain('nick', { bindable: true, to: [input('nick')] }),
      getter('label', ['nick']),
      chain('service.count', { to: [input('service.count')] }),
    ];
    const { from, to } = open(chains, 'name');
    expect(tree(from)).toEqual(['app · cart', 'input · value', 'input · value']);
    expect(from!.steps[1].modeTitle).toBe('twoWay: parent ⇄ element');
    expect(tree(to).filter((line) => line.endsWith('input · value'))).toHaveLength(4);
    expect(tree(open(chains, 'label').from)).toEqual(['reads nick', '> input · value']);
    expect(open(chains, 'label').from!.steps[0].note).toBe('not bound');
    expect(tree(open(chains, 'service.count').from)).toEqual(['input · value']);
    expect(summary(chains, 'nick')).toBe('not bound; Reacts here: none; Goes to: 1');
  });

  it('names the property whose value a reads step can show', () => {
    expect(open(cart(), 'total').from!.steps.map((s) => s.reads)).toEqual(['subtotal', 'rate']);
    expect(open(cart(), 'items').from!.steps[0].reads).toBe('');
  });

  it('names the expression of page parts that look the same in one list', () => {
    const titles = open([chain('a', { to: [part('a.first'), part('a.last'), part('a', 'p')] })], 'a').to!.steps.map((s) => s.lineTitle);
    expect(titles).toEqual(['a.first', 'a.last', null]);
    const sameMode = open([chain('a', { bindable: true, mode: 'toView', from: [cartHop], to: [part('a.first'), part('a.last')] })], 'a').to!.steps[0].lineTitle;
    expect(sameMode).toBe('a.first\ntoView: parent → element');
  });

  it('names a bindable that nothing binds', () => {
    const { from } = open([chain('label', { bindable: true, reacts: get('title') }), getter('title', ['label'])], 'title');
    expect(from!.steps[0].note).toBe('not bound');
  });

  it('shows the steps of a getter that two getters read once', () => {
    const chains = [
      chain('items', { reacts: get('a', 'b') }),
      getter('a', ['items'], { reacts: get('c') }),
      getter('b', ['items'], { reacts: get('c') }),
      getter('c', ['a', 'b'], { to: [part('c')] }),
    ];
    expect(tree(open(chains, 'items').reacts)).toEqual(['get a', '> get c', '> > span · text', 'get b', '> get c shown above']);
    expect(tree(open(chains, 'c').from)).toEqual(['reads a', '> reads items', 'reads b', '> reads items']);
  });

  it('lists the page parts of a getter before the getters that read it, and never cuts those getters', () => {
    const chains = [chain('items', { reacts: get('a') }), getter('a', ['items'], { reacts: get('b'), to: Array.from({ length: 30 }, () => part('a')) }), getter('b', ['a'], { to: [part('b', 'p')] })];
    const steps = tree(open(chains, 'items').reacts);
    expect([steps[1], ...steps.slice(-3)]).toEqual(['> span · text', '> get b', '> > p · text', '> and 11 more']);
  });

  it('ends a cycle', () => {
    const chains = [getter('a', ['b'], { reacts: get('b') }), getter('b', ['a'], { reacts: get('a') })];
    expect(tree(open(chains, 'a').reacts)).toEqual(['get b', '> get a shown above']);
    expect(tree(open(chains, 'a').from)).toEqual(['reads b', '> reads a shown above']);
    expect(flowOf(chains).rows).toHaveLength(2);
  });

  it('stops at eight levels', () => {
    const chains = [chain('items', { reacts: get('g1') }), ...Array.from({ length: 10 }, (_, i) => getter(`g${i + 1}`, [i ? `g${i}` : 'items'], i < 9 ? { reacts: get(`g${i + 2}`) } : {}))];
    const steps = tree(open(chains, 'items').reacts);
    expect(steps).toHaveLength(8);
    expect(steps[7]).toBe('> > > > > > > get g8 and 1 more');
  });

  it('cuts a long branch, adds the views the page never read, and keeps the own list of the property whole', () => {
    const more: DataFlowHop = { ...part(''), componentName: '', property: '', depth: 1, more: 7 };
    const views = [{ ...part('u of list'), componentName: 'repeat', property: '', controller: true }, ...Array.from({ length: 25 }, () => ({ ...part('u'), depth: 1 })), more];
    const chains = [chain('items', { reacts: get('list'), to: Array.from({ length: 30 }, () => part('items')) }), getter('list', ['items'], { to: Array.from({ length: 30 }, () => part('list')) }), chain('all', { to: views })];
    const { reacts, to } = open(chains, 'items');
    expect([reacts!.steps[0].list!.steps.length, reacts!.steps[0].list!.more]).toEqual([20, 'and 10 more']);
    expect([to!.steps.length, to!.more]).toEqual([30, null]);
    const inner = open(chains, 'all').to!.steps[0].list!;
    expect([inner.steps.length, inner.more]).toEqual([20, 'and 12 more']);
  });

  it('lists the paths into other objects that a getter reads', () => {
    const chains = [chain('counter', { reacts: get('label') }), getter('label', ['counter'], { to: [part('label')] }), chain('counter.count', { reacts: get('label') })];
    expect(tree(open(chains, 'label').from)).toEqual(['reads counter', 'reads counter.count']);
    expect(tree(open(chains, 'counter.count').reacts)).toEqual(['get label', '> span · text']);
  });

  it('gives siblings with the same text different keys that stay after a refresh', () => {
    const keys = () => open([chain('a', { to: [part('a'), part('a'), part('a')] })], 'a').to!.steps.map((s) => s.key);
    expect(new Set(keys()).size).toBe(3);
    expect(keys()).toEqual(keys());
  });

  it('counts in the summary what only getters reach', () => {
    expect(summary(cart(), 'items')).toBe('Comes from app · cart; Reacts here: 2; Goes to: 1, 2 more through getters');
    expect(summary(cart(), 'total')).toBe('Reacts here: none; Goes to: 2');
  });

  it('counts a binding that reads two getters once and leaves out what the property reaches itself', () => {
    const both = part('`${a} ${b} ${items}`');
    const watch = { kind: 'watch' as const, label: '@watch save()', member: 'save' };
    const chains = [
      chain('items', { reacts: [watch, ...get('a', 'b')], to: [both] }),
      getter('a', ['items'], { reacts: [watch], to: [both, part('a'), part('a')] }),
      getter('b', ['items'], { to: [both] }),
    ];
    expect(summary(chains, 'items')).toBe('Reacts here: 3; Goes to: 1, 2 more through getters');
  });

  it('builds 40 open getter rows in less than 5 ms', () => {
    const chains = [
      chain('items', { reacts: get(...Array.from({ length: 10 }, (_, i) => `g${i * 4}`)) }),
      ...Array.from({ length: 40 }, (_, i) => getter(`g${i}`, i % 4 ? [`g${i - 1}`, 'items'] : ['items'], { reacts: i % 4 < 3 ? get(`g${i + 1}`) : [], to: [part(`g${i}`), part(`g${i}`, 'p')] })),
    ];
    const times = Array.from({ length: 20 }, () => {
      const start = performance.now();
      const flow = flowOf(chains);
      for (const row of flow.rows) flow.groups(row);
      return performance.now() - start;
    }).sort((x, y) => x - y);
    console.info(`41 open rows, ten chains of four getters: median ${times[10].toFixed(2)} ms`);
    expect(times[10]).toBeLessThan(5);
  });
});
