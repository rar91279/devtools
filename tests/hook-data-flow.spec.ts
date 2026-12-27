import { describe, it, expect, beforeEach } from 'bun:test';
import { BindingContext, Scope } from '@aurelia/runtime';
import { unparseExpression } from '@/hook/expression';
import { install } from '@/hook/install';
import { bindingTarget, buildDataFlow, classifyBinding, memberSource, modeName, watchSource, parentBinding, templateBindingIds, type DataFlowDeps } from '@/hook/reactivity';
import { buildGraph, chainOf, ownId } from '@/panel/reactivity-graph/graph-model';
import { FlowChains } from '@/shared/flow-chains';
import type { DataFlowSnapshot } from '@/shared/types';

const scope = (name: string) => ({ $kind: 'AccessScope', name, ancestor: 0 });
const literal = (value: unknown) => ({ $kind: 'PrimitiveLiteral', value });
const interpolation = (...expressions: any[]) => ({ $kind: 'Interpolation', parts: expressions.map(() => '').concat(''), expressions });
const binary = (left: any, right: any) => ({ $kind: 'Binary', operation: '+', left, right });

function unparse(ast: any): string {
  switch (ast?.$kind ?? ast?.constructor?.name) {
    case 'AccessScope': return ast.name;
    case 'PrimitiveLiteral': return `'${ast.value}'`;
    case 'Binary': return `${unparse(ast.left)} + ${unparse(ast.right)}`;
    default: return '';
  }
}

const ids = new Map<unknown, string>();
const deps: DataFlowDeps = {
  unparse,
  idOf: (c) => ids.get(c) ?? `id-${c.definition?.name ?? c.behavior?.elementName}`,
  refs: (el: any) => el.au,
};
const build = (controller: any) => buildDataFlow(controller, deps) as DataFlowSnapshot;

function ce(name: string, vm: any, bindables: string[] = [], watches: unknown[] = []) {
  const controller: any = { vmKind: 'customElement', definition: { name, key: `au:resource:custom-element:${name}`, bindables: Object.fromEntries(bindables.map((b) => [b, {}])), watches }, viewModel: vm, bindings: [], parent: null };
  Object.defineProperty(vm, '$controller', { value: controller, enumerable: false, configurable: true });
  return controller;
}
const bindInto = (parent: any, child: any, prop: string, ast: unknown, mode = 2) => {
  const binding = { ast, target: child.viewModel, targetProperty: prop, mode };
  parent.bindings.push(binding);
  child.parent = parent;
  return binding;
};

const setter = (o: any, k: string) => ({ o, k, subs: { count: 1 } });
const getterObserver = (o: any, reads: any[]) => ({ o, $get: () => 0, obs: { o: new Map(reads.map((r) => [r, 1])) } });
const observe = (obj: any, entries: Record<string, any>) => Object.defineProperty(obj, '$observers', { value: entries, enumerable: false, configurable: true });

describe('templateBindingIds', () => {
  it('numbers bindings with an AST in list order and skips AST-less ones', () => {
    const a = { ast: scope('a') };
    const watcher = { obs: { o: new Map() } };
    const b = { sourceExpression: scope('b') };
    const ids = templateBindingIds([a, null, watcher, b]);
    expect(ids.get(a)).toBe('binding-0');
    expect(ids.get(b)).toBe('binding-1');
    expect(ids.has(watcher)).toBe(false);
  });

  it('classifies like the Template section', () => {
    expect(classifyBinding({}, interpolation(scope('a')))).toBe('interpolation');
    expect(classifyBinding({ targetEvent: 'click' }, scope('a'))).toBe('listener');
    expect(classifyBinding({ targetAttribute: 'class' }, scope('a'))).toBe('attribute');
    expect(classifyBinding({ targetProperty: '$ref' }, scope('a'))).toBe('ref');
    expect(classifyBinding({}, scope('a'))).toBe('property');
    expect(classifyBinding({ target: document.createTextNode('') }, scope('email'))).toBe('interpolation');
  });

  it('names the target of every binding kind and never says unknown', () => {
    class SpreadValueBinding {}
    expect(bindingTarget({ targetProperty: 'email' })).toBe('email');
    expect(bindingTarget({ targetAttribute: 'aria-label', targetProperty: 'aria-label' })).toBe('aria-label');
    expect(bindingTarget({ targetAttribute: 'class', targetProperty: 'active' })).toBe('class.active');
    expect(bindingTarget({ targetAttribute: 'style', targetProperty: 'color' })).toBe('style.color');
    expect(bindingTarget({ targetEvent: 'click' })).toBe('click');
    expect(bindingTarget({ target: document.createTextNode('') })).toBe('text');
    expect(bindingTarget({ target: document.createElement('input') }, 'ref')).toBe('ref');
    expect(bindingTarget(new SpreadValueBinding())).toBe('spreadvalue');
    expect(bindingTarget({})).toBe('binding');
  });
});

describe('modeName', () => {
  it('names Aurelia 2 modes by the runtime enum', () => {
    expect([1, 2, 4, 6].map((m) => modeName(m, 2))).toEqual(['oneTime', 'toView', 'fromView', 'twoWay']);
    expect(modeName(3, 2)).toBeNull();
  });

  it('names Aurelia 1 modes by the runtime enum', () => {
    expect([0, 1, 2, 3].map((m) => modeName(m, 1))).toEqual(['oneTime', 'toView', 'twoWay', 'fromView']);
  });
});

describe('buildDataFlow upstream', () => {
  it('follows bindables up through parents', () => {
    const root = ce('root', { total: 1 });
    const app = ce('app', { counter: 1 }, ['counter']);
    const counter = ce('counter', { value: 1 }, ['value']);
    bindInto(root, app, 'counter', scope('total'));
    bindInto(app, counter, 'value', scope('counter'), 6);
    const [chain] = build(counter).chains;
    expect(chain.property).toBe('value');
    expect(chain.bindable).toBe(true);
    expect(chain.mode).toBe('twoWay');
    expect(chain.expression).toBe('counter');
    expect(chain.from.map((h) => `${h.componentName} · ${h.property}`)).toEqual(['app · counter', 'root · total']);
    expect(chain.from[0]).toEqual({ componentId: 'id-app', componentName: 'app', property: 'counter', expression: 'counter', mode: 'twoWay', binding: 'value.two-way="counter"', listeners: [] });
    expect(chain.from[1].binding).toBe('counter.bind="total"');
    expect(chain.more).toBeUndefined();
  });

  it('finds the binding in a synthetic view and names the owning component', () => {
    const app = ce('app', { counter: 1 });
    const view = { vmKind: 'synthetic', bindings: [] as unknown[], parent: app };
    const counter = ce('counter', { value: 1 }, ['value']);
    bindInto(view, counter, 'value', scope('counter'));
    expect(build(counter).chains[0].from.map((h) => h.componentName)).toEqual(['app']);
  });

  it('stops after 8 hops and counts the rest', () => {
    const chain = Array.from({ length: 11 }, (_, i) => ce(`c${i}`, { v: 1 }, ['v']));
    for (let i = 1; i < chain.length; i++) bindInto(chain[i], chain[i - 1], 'v', scope('v'));
    const [row] = build(chain[0]).chains;
    expect(row.from).toHaveLength(8);
    expect(row.more).toBe(2);
  });

  it('stops at a literal or an expression and at a parent property that is not a bindable', () => {
    const app = ce('app', { first: 'a', last: 'b', plain: 1 });
    const card = ce('card', { label: '', name: '', count: 0 }, ['label', 'name', 'count']);
    bindInto(app, card, 'label', literal('Main'), 1);
    bindInto(app, card, 'name', binary(scope('first'), scope('last')));
    bindInto(app, card, 'count', scope('plain'));
    const rows = build(card).chains;
    expect(rows[0].from).toEqual([{ componentId: 'id-app', componentName: 'app', property: '', expression: "'Main'", mode: 'oneTime', binding: 'label.one-time="\'Main\'"', listeners: [] }]);
    expect(rows[1].from.map((h) => [h.property, h.expression])).toEqual([['', 'first + last']]);
    expect(rows[2].from.map((h) => h.property)).toEqual(['plain']);
  });

  it('has no hop and no mode for a bindable without a parent binding', () => {
    const [row] = build(ce('card', { label: 'x' }, ['label'])).chains;
    expect(row.from).toEqual([]);
    expect(row.mode).toBeNull();
  });
});

describe('buildDataFlow listeners and downstream', () => {
  function counterFixture() {
    class CounterVm {
      value = 1;
      note = '';
      valueChanged() {}
      propertyChanged() {}
      logValue() {}
      get doubled() { return this.value * 2; }
    }
    const vm: any = new CounterVm();
    const counter = ce('counter', vm, ['value'], [{ expression: 'value', callback: 'logValue' }, { expression: 'note', callback: 'logValue' }]);
    const value = setter(vm, 'value');
    observe(vm, { value, doubled: getterObserver(vm, [value]) });
    const badge = ce('counter-badge', Object.assign(Object.create({ countChanged() {} }), { count: 0 }), ['count']);
    bindInto(counter, badge, 'count', scope('value'));
    const span = document.createElement('span');
    const text = span.appendChild(document.createTextNode(''));
    counter.bindings.push({ ast: scope('value'), target: text });
    counter.bindings.push({ ast: scope('note'), target: document.createElement('input'), targetProperty: 'value', mode: 4 });
    counter.bindings.push({ ast: { $kind: 'CallScope', name: 'increment', args: [] }, target: document.createElement('button'), targetEvent: 'click' });
    return counter;
  }

  it('lists the callbacks, watchers and getters that react, in that order', () => {
    const rows = build(counterFixture()).chains;
    expect(rows[0].reacts).toEqual([
      { kind: 'changed', label: 'valueChanged()', member: 'valueChanged' },
      { kind: 'property-changed', label: 'propertyChanged()', member: 'propertyChanged' },
      { kind: 'watch', label: '@watch logValue()', member: 'logValue' },
      { kind: 'getter', label: 'get doubled', member: 'doubled' },
    ]);
    expect(rows.find((r) => r.property === 'note')!.reacts).toEqual([{ kind: 'watch', label: '@watch logValue()', member: 'logValue' }]);
  });

  it('gives a field only the view writes a row of its own, so Reactivity never lists it as state without a row', () => {
    const picker = ce('picker', { box: null, open: false });
    const element = document.createElement('input');
    picker.bindings.push({ ast: scope('box'), targetProperty: '$ref', target: element }, { ast: scope('open'), targetProperty: 'checked', target: element, mode: 4 });
    expect(build(picker).chains.map((row) => row.property)).toEqual(['box', 'open']);
  });

  it('marks a chain nothing subscribes to as not observed without touching $observers', () => {
    const counter = counterFixture();
    const vm = counter.viewModel;
    vm.$observers.note = { o: vm, k: 'note', subs: { count: 0 } };
    const before = Object.keys(vm.$observers);
    const rows = build(counter).chains;
    expect(rows.find((r) => r.property === 'note')!.observe).toBe('none');
    expect(rows.find((r) => r.property === 'value')!.observe).toBeUndefined();
    expect(Object.keys(vm.$observers)).toEqual(before);
  });

  it('marks an Aurelia 1 bindable no binding reads as unread, not as not observed', () => {
    const vm: any = { value: 1, label: '' };
    Object.defineProperty(vm, '__observers__', { value: { value: { hasSubscribers: () => true }, label: { hasSubscribers: () => false } } });
    const controller = { behavior: { elementName: 'card', properties: [{ name: 'value' }, { name: 'label' }] }, viewModel: vm, view: { bindings: [], controllers: [] }, boundProperties: [] };
    expect(build(controller).chains.map((r) => [r.property, r.observe])).toEqual([['value', undefined], ['label', 'unread']]);
  });

  it('marks an Aurelia 2 bindable nothing in the view reads as unread', () => {
    const counter = counterFixture();
    counter.viewModel.$observers.value = { o: counter.viewModel, k: 'value', subs: { count: 0 } };
    expect(build(counter).chains.find((r) => r.property === 'value')!.observe).toBe('unread');
  });

  it('lists child components with their listeners and element targets', () => {
    const rows = build(counterFixture()).chains;
    expect(rows[0].to).toEqual([
      { componentId: 'id-counter-badge', componentName: 'counter-badge', property: 'count', expression: 'value', mode: 'toView', listeners: ['countChanged()'] },
      { componentId: null, componentName: 'span', property: 'text', expression: 'value', mode: 'toView', listeners: [] },
    ]);
    const note = rows.find((r) => r.property === 'note')!;
    expect(note.bindable).toBe(false);
    expect(note.to.map((h) => [h.componentName, h.property, h.mode])).toEqual([['input', 'value', 'fromView']]);
  });

  it('marks an element part with its id or first class', () => {
    const card = ce('card', { name: '' });
    const at = (html: string) => {
      const host = document.createElement('div');
      host.innerHTML = html;
      return host.firstElementChild!;
    };
    const text = at('<div class="user-avatar big"> </div>').firstChild!;
    const targets = [text, at('<input id="nick" class="field">'), at('<b></b>'), { nodeType: undefined }];
    card.bindings = targets.map((target) => ({ ast: scope('name'), target, targetProperty: 'title', mode: 2 }));
    expect(build(card).chains[0].to.map((h) => [h.componentName, h.property, h.mark])).toEqual([['div', 'text', 'user-avatar'], ['input', 'title', '#nick'], ['b', 'title', undefined], ['element', 'title', undefined]]);
  });

  it('names the mode of own parts that write the property on both versions', () => {
    class AccessScope {
      constructor(public name: string, public ancestor = 0) {}
    }
    const modes = (controller: any) => build(controller).chains.map((r) => [r.property, r.to.map((h) => [h.componentName, h.property, h.expression, h.mode])]);
    const expected = [
      ['city', [['input', 'value', 'city', 'fromView']]],
      ['name', [['input', 'value', 'name', 'twoWay']]],
    ];
    const card = ce('card', { name: '', city: '' });
    card.bindings.push({ ast: scope('name'), target: document.createElement('input'), targetProperty: 'value', mode: 6 });
    card.bindings.push({ ast: scope('city'), target: document.createElement('input'), targetProperty: 'value', mode: 4 });
    expect(modes(card)).toEqual(expected);

    const bindings = [['name', 2], ['city', 3]].map(([name, mode]) => ({ sourceExpression: new AccessScope(name as string), target: document.createElement('input'), targetProperty: 'value', mode }));
    expect(modes({ behavior: { elementName: 'card', properties: [] }, viewModel: { name: '', city: '' }, view: { bindings, controllers: [] }, boundProperties: [] })).toEqual(expected);
  });

  it('orders bindables first, then own properties alphabetically, then foreign paths, skipping getters, methods and locals', () => {
    class Gr { count = 0; }
    const vm: any = { zeta: 1, alpha: 2, label: '', value: 0, go() {} };
    Object.defineProperty(vm, 'total', { get: () => 1, enumerable: true });
    const card = ce('card', vm, ['value', 'label']);
    const service = new Gr();
    const count = setter(service, 'count');
    observe(service, { count });
    card.bindings.push({ ast: scope('zeta'), target: document.createTextNode('') });
    card.bindings.push({ ast: scope('alpha'), target: document.createTextNode('') });
    card.bindings.push({ ast: scope('total'), target: document.createTextNode('') });
    card.bindings.push({ ast: scope('item'), target: document.createTextNode('') });
    card.bindings.push({ ast: { $kind: 'CallScope', name: 'go', args: [] }, target: document.createTextNode('') });
    card.bindings.push({ ast: { $kind: 'AccessMember', object: scope('service'), name: 'count' }, target: document.createTextNode(''), obs: { o: new Map([[count, 1]]) } });
    expect(build(card).chains.map((r) => r.property)).toEqual(['value', 'label', 'alpha', 'zeta', 'Gr.count']);
  });

  it('gives an observed getter a getter chain after the plain properties, with the keys it reads, without running it', () => {
    let runs = 0;
    const vm: any = { value: 1, zeta: 2 };
    const counter = ce('counter', vm);
    const value = setter(vm, 'value');
    const doubledObserver = getterObserver(vm, [value]);
    Object.defineProperty(vm, 'doubled', { get: Object.assign(() => ++runs, { getObserver: () => doubledObserver }), set: () => {}, enumerable: true, configurable: true });
    const quad = getterObserver(vm, [doubledObserver]);
    Object.defineProperty(vm, 'quad', { get: Object.assign(() => ++runs, { getObserver: () => quad }), set: () => {}, enumerable: true, configurable: true });
    observe(vm, { value, doubled: doubledObserver, quad });
    counter.bindings.push({ ast: scope('quad'), target: document.createTextNode('') });
    counter.bindings.push({ ast: scope('zeta'), target: document.createTextNode('') });
    const before = Object.keys(vm.$observers);
    const rows = build(counter).chains;
    expect(rows.map((r) => [r.property, r.getter, r.reads])).toEqual([['value', undefined, undefined], ['zeta', undefined, undefined], ['doubled', true, ['value']], ['quad', true, ['doubled']]]);
    expect(rows.find((r) => r.property === 'quad')!.to.map((h) => h.componentName)).toEqual(['element']);
    expect(runs).toBe(0);
    expect(Object.keys(vm.$observers)).toEqual(before);
  });

  it('gives a dirty-checked Aurelia 2 getter a getter chain that reads nothing', () => {
    const vm: any = {};
    Object.defineProperty(vm, 'state', { get: () => 'open', configurable: false, enumerable: true });
    const card = ce('card', vm);
    observe(vm, { state: { obj: vm, key: 'state', isDirty: () => false, subs: { count: 1 } } });
    card.bindings.push({ ast: scope('state'), target: document.createTextNode('') });
    expect(build(card).chains.map((r) => [r.property, r.getter, r.reads, r.observe])).toEqual([['state', true, [], 'dirty']]);
  });

  it('returns no chains for a component with nothing bound or observed, an error when reading throws, and JSON-safe data', () => {
    expect(build(ce('empty', {}))).toEqual({ chains: [] });
    const broken = ce('broken', {});
    Object.defineProperty(broken, 'bindings', { get() { throw new Error('boom'); } });
    expect(buildDataFlow(broken, deps)).toEqual({ error: 'boom' });
    const result = build(counterFixture());
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });
});

describe('buildDataFlow on Aurelia 1', () => {
  class AccessScope {
    constructor(public name: string, public ancestor = 0) {}
  }
  const v1 = (name: string, vm: any, bindables: string[], host: HTMLElement) => {
    const first = host.appendChild(document.createTextNode(''));
    const controller: any = { behavior: { elementName: name, properties: bindables.map((b) => ({ name: b, attribute: b })) }, viewModel: vm, view: { firstChild: first, lastChild: first, bindings: [] }, boundProperties: [] };
    (host as any).au = { controller };
    return controller;
  };

  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('gives a getter a binding reads a getter chain: @computedFrom roots as reads, none without it', () => {
    const el = document.body.appendChild(document.createElement('user-card'));
    let runs = 0;
    class CardVm {
      name = 'Ann';
      get initials() { runs++; return this.name[0]; }
      get label() { runs++; return this.name; }
    }
    (Object.getOwnPropertyDescriptor(CardVm.prototype, 'initials')!.get as any).dependencies = ['name.first', 'name'];
    const card = v1('user-card', new CardVm(), [], el);
    for (const name of ['initials', 'label', 'name']) card.view.bindings.push({ sourceExpression: new AccessScope(name), target: el.appendChild(document.createTextNode('')), targetProperty: 'textContent', mode: 1 });
    expect(build(card).chains.map((r) => [r.property, r.getter, r.reads])).toEqual([['name', undefined, undefined], ['initials', true, ['name']], ['label', true, []]]);
    expect(runs).toBe(0);
  });

  it('lists the getters and properties that only getters read, through every level, and ends at a cycle', () => {
    const el = document.body.appendChild(document.createElement('order-list'));
    class OrderVm {
      items = [1];
      loop = 0;
      get label() { return `${this.total}`; }
      get total() { return this.count; }
      get count() { return this.items.length; }
      get ping(): number { return this.pong; }
      get pong(): number { return this.ping; }
    }
    const reads: Record<string, string[]> = { label: ['total'], total: ['count'], count: ['items.length'], ping: ['pong'], pong: ['ping'] };
    for (const [name, dependencies] of Object.entries(reads)) (Object.getOwnPropertyDescriptor(OrderVm.prototype, name)!.get as any).dependencies = dependencies;
    const order = v1('order-list', new OrderVm(), [], el);
    for (const name of ['label', 'ping']) order.view.bindings.push({ sourceExpression: new AccessScope(name), target: el.appendChild(document.createTextNode('')), targetProperty: 'textContent', mode: 1 });
    const { chains } = build(order);
    expect(chains.map((r) => [r.property, r.reads])).toEqual([['items', undefined], ['count', ['items']], ['label', ['total']], ['ping', ['pong']], ['pong', ['ping']], ['total', ['count']]]);
    const model = buildGraph(new FlowChains({ chains }).rows, () => '');
    expect([...chainOf(model, ownId('items')).down]).toEqual(expect.arrayContaining(['count', 'total', 'label'].map(ownId)));
  });

  it('shows modes, Comes from, Goes to, callbacks and @computedFrom getters, with the note', () => {
    const appEl = document.body.appendChild(document.createElement('app'));
    const counterEl = appEl.appendChild(document.createElement('counter'));
    const badgeEl = counterEl.appendChild(document.createElement('counter-badge'));
    const app = v1('app', { counter: 1 }, [], appEl);
    class CounterVm {
      value = 1;
      valueChanged() {}
      get doubled() { return this.value * 2; }
    }
    (Object.getOwnPropertyDescriptor(CounterVm.prototype, 'doubled')!.get as any).dependencies = ['value'];
    const counter = v1('counter', new CounterVm(), ['value'], counterEl);
    counter.view.firstChild = badgeEl;
    counter.boundProperties.push({ binding: { sourceExpression: new AccessScope('counter'), targetProperty: 'value', mode: 2, source: { bindingContext: app.viewModel } } });
    const badge = v1('counter-badge', { count: 0, countChanged() {} }, ['count'], badgeEl);
    badge.boundProperties.push({ binding: { sourceExpression: new AccessScope('value'), targetProperty: 'count', mode: 1, source: { bindingContext: counter.viewModel } } });
    const span = counterEl.appendChild(document.createElement('span'));
    counter.view.bindings.push({ sourceExpression: new AccessScope('value'), target: span.appendChild(document.createTextNode('')), targetProperty: 'textContent', mode: 1 });

    const result = build(counter);
    expect(result.v1Note).toBe(true);
    const [row] = result.chains;
    expect(row.mode).toBe('twoWay');
    expect(row.from.map((h) => `${h.componentName} · ${h.property}`)).toEqual(['app · counter']);
    expect(row.reacts.map((l) => l.label)).toEqual(['valueChanged()', 'get doubled']);
    expect(row.to.map((h) => [h.componentName, h.property, h.mode, h.listeners])).toEqual([
      ['span', 'text', 'toView', []],
      ['counter-badge', 'count', 'toView', ['countChanged()']],
    ]);
    expect(parentBinding(counter, 'value', deps)?.owner).toBe(app);

    (Object.getOwnPropertyDescriptor(CounterVm.prototype, 'doubled')!.get as any).dependencies = { name: 'doubled', dependencies: [new AccessScope('value')] };
    expect(build(counter).chains[0].reacts.map((l) => l.label)).toEqual(['valueChanged()', 'get doubled']);
  });

  it('scans the view once for 30 properties and 5000 elements and keeps every Goes to hop', () => {
    const appEl = document.body.appendChild(document.createElement('app'));
    const keys = Array.from({ length: 30 }, (_, i) => `p${i}`);
    const app = v1('app', Object.fromEntries(keys.map((k) => [k, 0])), [], appEl);
    const root = appEl.appendChild(document.createElement('div'));
    app.view.firstChild = app.view.lastChild = root;
    app.view.controllers = [];
    for (let i = 0; i < 5000; i++) root.appendChild(document.createElement('span'));
    keys.forEach((key, i) => {
      const child = v1(`child-${i}`, { value: 0 }, ['value'], root.appendChild(document.createElement(`child-${i}`)));
      child.boundProperties.push({ binding: { sourceExpression: new AccessScope(key), targetProperty: 'value', mode: 1, source: { bindingContext: app.viewModel } } });
      app.view.controllers.push(child);
    });
    const scan = Element.prototype.querySelectorAll;
    let scans = 0;
    Element.prototype.querySelectorAll = function (this: Element, selector: string) {
      scans++;
      return scan.call(this, selector);
    } as typeof scan;
    try {
      const result = build(app);
      expect(scans).toBe(1);
      expect(result.chains.map((c) => [c.property, c.to.map((h) => `${h.componentName} · ${h.property}`)])).toEqual(
        [...keys].sort().map((key) => [key, [`child-${key.slice(1)} · value`]])
      );
    } finally {
      Element.prototype.querySelectorAll = scan;
    }
  });

  describe('through template controllers', () => {
    class AccessMember {
      constructor(public object: unknown, public name: string) {}
    }
    const flowDeps: DataFlowDeps = { ...deps, unparse: (ast) => unparseExpression(ast) };
    const from = (controller: any, property = 'name') => (buildDataFlow(controller, flowDeps) as DataFlowSnapshot).chains.find((c) => c.property === property)!.from;
    const say = (hop: any) => [`${hop.componentName} · ${hop.property || hop.expression}`, hop.binding, hop.note].filter(Boolean).join('  ');
    const oc = (bindingContext: any, parentOverrideContext: any = null, extra = {}) => ({ bindingContext, parentOverrideContext, ...extra });

    function tree(kind: 'repeat' | 'virtual-repeat' | 'with', items: any, contexts: any[], extra: Record<string, unknown> = {}, first = 0) {
      const appEl = document.body.appendChild(document.createElement('app'));
      const appVm: any = { users: items, selected: contexts[0] };
      const app = v1('app', appVm, [], appEl);
      const appOc = oc(appVm);
      const anchor = document.createComment('anchor');
      const views = contexts.map((context, i) => ({ bindingContext: context, overrideContext: oc(context, appOc, { $index: first + i }), controllers: [] as any[], bindings: [] as any[] }));
      const viewModel: any = kind !== 'with' ? { local: 'user', key: 'key', value: 'value', items, scope: { bindingContext: appVm, overrideContext: appOc }, viewSlot: { children: views }, ...extra } : { value: contexts[0], view: views[0], parentOverrideContext: appOc };
      const property = kind !== 'with' ? 'items' : 'value';
      const tc: any = { behavior: { attributeName: kind, liftsContent: true }, viewModel, boundProperties: [{ binding: { sourceExpression: new AccessScope(kind !== 'with' ? 'users' : 'selected'), targetProperty: property, mode: 1, source: { bindingContext: appVm, overrideContext: appOc } } }] };
      const cards = views.map((view, i) => {
        const el = appEl.appendChild(document.createElement('user-card'));
        const controller = v1('user-card', { name: '', count: 0 }, ['name', 'count'], el);
        controller.index = i;
        view.controllers.push(controller);
        controller.bind = (prop: string, ast: unknown) => controller.boundProperties.push({ binding: { sourceExpression: ast, targetProperty: prop, mode: 1, source: { bindingContext: view.bindingContext, overrideContext: view.overrideContext } } });
        return controller;
      });
      appEl.appendChild(anchor);
      (anchor as any).au = { controller: tc, [kind]: tc };
      app.view.controllers = [tc];
      return { app, cards, views };
    }

    it('names the owner of a repeat item and adds the repeat hop', () => {
      const users = [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }];
      const { cards } = tree('repeat', users, users.map((user) => ({ user })));
      cards[1].bind('name', new AccessMember(new AccessScope('user'), 'name'));
      expect(from(cards[1]).map(say)).toEqual(['app · user.name  name.bind="user.name"', 'app · users  repeat.for="user of users"  item 2 of 4']);
      expect(from(cards[1]).map((hop) => hop.index)).toEqual([undefined, 1]);
    });

    it('goes through a virtual-repeat both ways, numbering the row by its $index', () => {
      const users = Array.from({ length: 1000 }, (_, i) => ({ name: `n${i}` }));
      const { app, cards } = tree('virtual-repeat', users, users.slice(40, 43).map((user) => ({ user })), {}, 40);
      cards.forEach((c: any) => c.bind('name', new AccessMember(new AccessScope('user'), 'name')));
      expect(from(cards[1]).map(say)).toEqual(['app · user.name  name.bind="user.name"', 'app · users  virtual-repeat.for="user of users"  item 42 of 1000']);
      expect(from(cards[1])[1].index).toBe(41);
      const to = (buildDataFlow(app, flowDeps) as DataFlowSnapshot).chains.find((c) => c.property === 'users')!.to;
      expect(to.map((h) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`, h.note ?? null])).toEqual([
        [0, 'virtual-repeat · user of users', null],
        [1, 'user-card · name', 'in each of 3 items'],
      ]);
    });

    it('notes Map keys and values', () => {
      const roles = new Map([['user', 3], ['admin', 1]]);
      const { cards } = tree('repeat', roles, [...roles].map(([key, value]) => ({ key, value })), { key: 'key', value: 'value' });
      cards[1].bind('name', new AccessScope('key'));
      cards[1].bind('count', new AccessScope('value'));
      expect(from(cards[1])[1]).toMatchObject({ binding: 'repeat.for="[key, value] of users"', note: 'key of item 2 of 2' });
      expect(from(cards[1], 'count')[1].note).toBe('item 2 of 2, key "admin"');
      expect(from(cards[1], 'count')[1].index).toBeUndefined();
    });

    it('reads through a with', () => {
      const { cards } = tree('with', null, [{ name: 'x' }]);
      cards[0].bind('name', new AccessScope('name'));
      expect(from(cards[0]).map(say)).toEqual(['app · name  name.bind="name"', 'app · selected  with.bind="selected"  read through with: selected.name']);
    });

    it('ends at a literal iterable with a hop without a component', () => {
      class LiteralPrimitive {
        constructor(public value: unknown) {}
      }
      const { cards } = tree('repeat', 5, [0, 1, 2, 3, 4].map((i) => ({ i })), { local: 'i' });
      (document.querySelector('app')!.lastChild as any).au.controller.boundProperties[0].binding.sourceExpression = new LiteralPrimitive(5);
      cards[2].bind('name', new AccessScope('i'));
      const hops = from(cards[2]);
      expect(hops.map(say)).toEqual(['app · i  name.bind="i"', 'repeat · 5  repeat.for="i of 5"  item 3 of 5']);
      expect(hops[1].componentId).toBeNull();
    });

    it('follows a literal-keyed read to the repeat', () => {
      class LiteralString {
        constructor(public value: unknown) {}
      }
      class AccessKeyed {
        constructor(public object: unknown, public key: unknown) {}
      }
      const users = [{ name: 'a' }];
      const { cards } = tree('repeat', users, users.map((user) => ({ user })));
      cards[0].bind('name', new AccessKeyed(new AccessScope('user'), new LiteralString('name')));
      expect(from(cards[0]).map(say)).toEqual(['app · user[\'name\']  name.bind="user[\'name\']"', 'app · users  repeat.for="user of users"  item 1 of 1']);
    });

    it('ends without "?" when no anchor holds the item', () => {
      const users = [{ name: 'a' }];
      const { cards } = tree('repeat', users, users.map((user) => ({ user })));
      document.querySelector('app')!.lastChild!.remove();
      cards[0].bind('name', new AccessMember(new AccessScope('user'), 'name'));
      const hops = from(cards[0]);
      expect(hops).toHaveLength(1);
      expect(hops[0].componentName).toBe('');
    });

    it('goes to a child in each repeat view, grouped, and lists it once', () => {
      const users = [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }];
      const { app, cards, views } = tree('repeat', users, users.map((user) => ({ user })));
      cards.forEach((c: any) => c.bind('name', new AccessMember(new AccessScope('user'), 'name')));
      views[0].bindings.push({ sourceExpression: new AccessScope('user'), target: document.createTextNode(''), mode: 1, source: { bindingContext: views[0].bindingContext, overrideContext: views[0].overrideContext } });
      const to = (buildDataFlow(app, flowDeps) as DataFlowSnapshot).chains.find((c) => c.property === 'users')!.to;
      expect(to.map((h) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`, h.note ?? null])).toEqual([
        [0, 'repeat · user of users', null],
        [1, 'element · text', null],
        [1, 'user-card · name', 'in each of 4 items'],
      ]);

      const appOc = { bindingContext: app.viewModel, parentOverrideContext: null };
      const panelEl = document.querySelector('app')!.appendChild(document.createElement('toggled-panel'));
      const panel = v1('toggled-panel', { list: null }, ['list'], panelEl);
      app.view.lastChild = panelEl;
      const source = { bindingContext: app.viewModel, overrideContext: appOc };
      panel.boundProperties.push({ binding: { sourceExpression: new AccessScope('users'), targetProperty: 'list', mode: 1, source } });
      const ifView = { controllers: [panel], bindings: [], bindingContext: app.viewModel, overrideContext: appOc };
      app.view.controllers.push({ behavior: { attributeName: 'if', liftsContent: true }, viewModel: { view: ifView, showing: true }, boundProperties: [{ binding: { sourceExpression: new AccessScope('users'), targetProperty: 'condition', mode: 1, source } }] });
      const again = (buildDataFlow(app, flowDeps) as DataFlowSnapshot).chains.find((c) => c.property === 'users')!.to;
      expect(again.slice(3).map((h) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`])).toEqual([[0, 'if · users'], [1, 'toggled-panel · list']]);
    });

    it('enters an unread if and lists its inner hop once', () => {
      const appEl = document.body.appendChild(document.createElement('app'));
      const appVm = { open: true, user: { name: 'a' } };
      const app = v1('app', appVm, ['user'], appEl);
      const appOc = { bindingContext: appVm, parentOverrideContext: null };
      const source = { bindingContext: appVm, overrideContext: appOc };
      const cardEl = appEl.appendChild(document.createElement('user-card'));
      const card = v1('user-card', { name: '' }, ['name'], cardEl);
      app.view.lastChild = cardEl;
      card.boundProperties.push({ binding: { sourceExpression: new AccessMember(new AccessScope('user'), 'name'), targetProperty: 'name', mode: 1, source } });
      const ifView = { controllers: [card], bindings: [{ sourceExpression: new AccessMember(new AccessScope('user'), 'name'), target: document.createTextNode(''), mode: 1, source }], bindingContext: appVm, overrideContext: appOc };
      app.view.controllers = [{ behavior: { attributeName: 'if', liftsContent: true }, viewModel: { view: ifView, showing: true }, boundProperties: [{ binding: { sourceExpression: new AccessScope('open'), targetProperty: 'condition', mode: 1, source } }] }];
      const chains = (buildDataFlow(app, flowDeps) as DataFlowSnapshot).chains;
      const to = (property: string) => chains.find((c) => c.property === property)!.to.map((h) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`]);
      expect(to('user')).toEqual([[0, 'if · open'], [1, 'element · text'], [1, 'user-card · name']]);
      expect(to('open')).toEqual([[0, 'if · open']]);
    });

    it('lists a property read only by an if inside another if, but no repeat local', () => {
      const appEl = document.body.appendChild(document.createElement('app'));
      const appVm = { stress: true, stressOn: true, stressItems: [1, 2] };
      const app = v1('app', appVm, [], appEl);
      const appOc = { bindingContext: appVm, parentOverrideContext: null };
      const source = { bindingContext: appVm, overrideContext: appOc };
      const lastEl = appEl.appendChild(document.createElement('last-item'));
      const last = v1('last-item', {}, [], lastEl);
      const innerIf = { behavior: { attributeName: 'if', liftsContent: true }, viewModel: { view: { controllers: [last], bindings: [], bindingContext: appVm, overrideContext: appOc }, showing: true }, boundProperties: [{ binding: { sourceExpression: new AccessScope('stressOn'), targetProperty: 'condition', mode: 1, source } }] };
      const rowViews = appVm.stressItems.map((i) => {
        const itemOc = { bindingContext: { i }, parentOverrideContext: appOc };
        return { controllers: [], bindings: [{ sourceExpression: new AccessScope('i'), target: document.createTextNode(''), mode: 1, source: { bindingContext: { i }, overrideContext: itemOc } }], bindingContext: { i }, overrideContext: itemOc };
      });
      const rows = { behavior: { attributeName: 'repeat', liftsContent: true }, viewModel: { local: 'i', items: appVm.stressItems, viewSlot: { children: rowViews } }, boundProperties: [{ binding: { sourceExpression: new AccessScope('stressItems'), targetProperty: 'items', mode: 1, source } }] };
      const section = { controllers: [rows, innerIf], bindings: [], bindingContext: appVm, overrideContext: appOc };
      app.view.controllers = [{ behavior: { attributeName: 'if', liftsContent: true }, viewModel: { view: section, showing: true }, boundProperties: [{ binding: { sourceExpression: new AccessScope('stress'), targetProperty: 'condition', mode: 1, source } }] }];
      const chains = (buildDataFlow(app, flowDeps) as DataFlowSnapshot).chains;
      expect(chains.map((c) => c.property)).toEqual(['stress', 'stressItems', 'stressOn']);
      expect(chains.find((c) => c.property === 'stressOn')!.to.map((h) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`])).toEqual([[0, 'if · stress'], [1, 'if · stressOn']]);
    });
  });
});

describe('buildDataFlow through template controllers (Aurelia 2)', () => {
  const ident = (name: string) => ({ $kind: 'BindingIdentifier', name });
  const member = (object: any, name: string) => ({ $kind: 'AccessMember', object, name });
  const forOf = (declaration: any, iterable: any) => ({ $kind: 'ForOfStatement', declaration, iterable });
  const arrayDestructuring = (...names: string[]) => ({
    $kind: 'ArrayDestructuring',
    list: names.map((name, i) => ({ $kind: 'DestructuringAssignmentLeaf', target: member({ $kind: 'AccessThis', ancestor: 0 }, name), source: { $kind: 'AccessKeyed', object: { $kind: 'AccessThis', ancestor: 0 }, key: literal(i) } })),
  });
  const flowDeps: DataFlowDeps = { ...deps, unparse: (ast) => unparseExpression(ast) };
  const flow = (controller: any) => (buildDataFlow(controller, flowDeps) as DataFlowSnapshot).chains;
  const hops = (controller: any, property = 'name') => flow(controller).find((c) => c.property === property)!.from;
  const say = (hop: any) => [`${hop.componentName} · ${hop.property || hop.expression}`, hop.binding, hop.note].filter(Boolean).join('  ');

  function app(vm: any, bindables: string[] = []) {
    const controller = ce('app', vm, bindables);
    controller.scope = Scope.create(vm, null, true);
    return controller;
  }
  function tc(name: 'repeat' | 'with' | 'if', holder: any, ast: any, viewModel: any) {
    const controller: any = { vmKind: 'customAttribute', definition: { name, isTemplateController: true }, viewModel, parent: holder, scope: holder.scope, bindings: [] };
    Object.defineProperty(viewModel, '$controller', { value: controller, enumerable: false, configurable: true });
    holder.bindings.push({ ast, target: viewModel, targetProperty: name === 'repeat' ? 'items' : 'value', mode: 2, _scope: holder.scope });
    return controller;
  }
  const overrides = (i: number, n: number) => ({ $index: i, $length: n, $first: i === 0, $last: i === n - 1 });
  function repeat(holder: any, statement: any, items: any, contexts: Array<Record<string, unknown>>, extra: Record<string, unknown> = {}) {
    const controller = tc('repeat', holder, statement, { forOf: statement, items, views: [], key: null, contextual: true, ...extra });
    controller.viewModel.views = contexts.map((context, i) => {
      const bc = new BindingContext();
      Object.assign(bc, context);
      return { vmKind: 'synthetic', parent: controller, bindings: [], scope: Scope.fromParent(holder.scope, bc, (controller.viewModel.contextual ? overrides(i, contexts.length) : {}) as any) };
    });
    return controller;
  }
  function card(view: any, bindables: Record<string, any>) {
    const controller = ce('user-card', Object.fromEntries(Object.keys(bindables).map((k) => [k, null])), Object.keys(bindables));
    controller.parent = view;
    controller.scope = Scope.create(controller.viewModel, null, true);
    for (const [prop, ast] of Object.entries(bindables)) view.bindings.push({ ast, target: controller.viewModel, targetProperty: prop, mode: 2, _scope: view.scope });
    return controller;
  }
  const users = [{ name: 'Ann' }, { name: 'Bob' }, { name: 'Cy' }, { name: 'Di' }];

  it('adds the repeat hop with the item position and the binding as written', () => {
    const root = app({ users });
    const r = repeat(root, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
    const child = card(r.viewModel.views[1], { name: member(scope('user'), 'name') });
    const from = hops(child);
    expect(from.map(say)).toEqual(['app · user.name  name.bind="user.name"', 'app · users  repeat.for="user of users"  item 2 of 4']);
    expect(from[1]).toMatchObject({ componentId: 'id-app', property: 'users', expression: 'users', mode: 'toView', index: 1 });
    expect(from[0].index).toBeUndefined();
    expect(JSON.parse(JSON.stringify(from))).toEqual(from);
  });

  it('continues from a bindable of the owner bound from its parent', () => {
    const top = app({ list: users });
    const owner = ce('app', { users }, ['users']);
    owner.scope = Scope.create(owner.viewModel, null, true);
    bindInto(top, owner, 'users', scope('list'));
    const r = repeat(owner, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
    const child = card(r.viewModel.views[0], { name: member(scope('user'), 'name') });
    expect(hops(child).map(say)).toEqual(['app · user.name  name.bind="user.name"', 'app · users  repeat.for="user of users"  item 1 of 4', 'app · list  users.bind="list"']);
  });

  it('follows nested repeats', () => {
    const teams = [{ members: [] }, { members: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] }];
    const root = app({ teams });
    const outer = repeat(root, forOf(ident('team'), scope('teams')), teams, teams.map((team) => ({ team })));
    const view = outer.viewModel.views[1];
    const inner = repeat(view, forOf(ident('u'), member(scope('team'), 'members')), teams[1].members, teams[1].members.map((u) => ({ u })));
    const child = card(inner.viewModel.views[0], { name: member(scope('u'), 'name') });
    expect(hops(child).map(say)).toEqual([
      'app · u.name  name.bind="u.name"',
      'app · team.members  repeat.for="u of team.members"  item 1 of 3',
      'app · teams  repeat.for="team of teams"  item 2 of 2',
    ]);
  });

  it('resolves a shadowed name to the repeat that declares it', () => {
    const groups = [{ name: 'g1' }, { name: 'g2' }];
    const root = app({ users, groups });
    const r = repeat(root, forOf(ident('users'), scope('groups')), groups, groups.map((users) => ({ users })));
    const child = card(r.viewModel.views[0], { name: member(scope('users'), 'name') });
    expect(hops(child)[1]).toMatchObject({ componentName: 'app', property: 'groups', note: 'item 1 of 2' });
  });

  it('notes Map keys and values, Sets, numbers, keyed repeats and destructuring', () => {
    const roles = new Map([['user', 3], ['admin', 1], ['guest', 0], ['owner', 1]]);
    const root = app({ roles, tags: new Set(['a', 'b']), people: users.map((u, i) => ({ ...u, id: i + 5 })) });
    const map = repeat(root, forOf(arrayDestructuring('k', 'v'), scope('roles')), roles, [...roles].map(([k, v]) => ({ k, v })));
    const keyed = card(map.viewModel.views[1], { name: scope('k'), count: scope('v') });
    expect(hops(keyed, 'name')[1]).toMatchObject({ binding: 'repeat.for="[k, v] of roles"', note: 'key of item 2 of 4' });
    expect(hops(keyed, 'count')[1].note).toBe('item 2 of 4, key "admin"');
    expect(hops(keyed, 'count')[1].index).toBeUndefined();

    const entries = repeat(root, forOf(ident('entry'), scope('roles')), roles, [...roles].map((entry) => ({ entry })));
    const entry = hops(card(entries.viewModel.views[3], { name: scope('entry') }))[1];
    expect([entry.note, entry.index]).toEqual(['item 4 of 4, key "owner"', undefined]);

    const set = repeat(root, forOf(ident('tag'), scope('tags')), root.viewModel.tags, ['a', 'b'].map((tag) => ({ tag })));
    const tag = hops(card(set.viewModel.views[1], { name: scope('tag') }))[1];
    expect([tag.note, tag.index]).toEqual(['item 2 of 2', undefined]);

    const numbers = repeat(root, forOf(ident('i'), scope('count')), 5, [0, 1, 2, 3, 4].map((i) => ({ i })));
    const number = hops(card(numbers.viewModel.views[2], { name: scope('i') }))[1];
    expect([number.note, number.index]).toEqual(['item 3 of 5', undefined]);

    const byId = repeat(root, forOf(ident('p'), scope('people')), root.viewModel.people, root.viewModel.people.map((p: any) => ({ p })), { key: 'id' });
    const person = hops(card(byId.viewModel.views[1], { name: member(scope('p'), 'name') }))[1];
    expect([person.note, person.index]).toEqual(['item 2 of 4, key 6', 1]);

    const pattern = { $kind: 'ObjectBindingPattern', keys: ['name'], values: [scope('name')] };
    const destructured = repeat(root, forOf(pattern, scope('people')), root.viewModel.people, root.viewModel.people.map((p: any) => ({ name: p.name })));
    expect(hops(card(destructured.viewModel.views[1], { name: scope('name') }))[1].note).toBe('name of item 2 of 4');
  });

  it('hides repeat keys that match the pattern the agent tools pass', () => {
    const people = [{ token: 'leak', id: { password: ['leak'] } }];
    const root = app({ people });
    const note = (key: string) => {
      const r = repeat(root, forOf(ident('p'), scope('people')), people, people.map((p) => ({ p })), { key });
      const child = card(r.viewModel.views[0], { name: member(scope('p'), 'name') });
      return (buildDataFlow(child, { ...deps, unparse: unparseExpression, secret: /token|password/i }) as DataFlowSnapshot).chains.find((c) => c.property === 'name')!.from[1].note;
    };
    expect(note('token')).toBe('item 1 of 1, key [hidden]');
    expect(note('id')).toBe('item 1 of 1, key {"password":"[hidden]"}');
  });

  it('ends at a literal iterable with a hop without a component', () => {
    const root = app({});
    const r = repeat(root, forOf(ident('i'), literal(5)), 5, [0, 1, 2, 3, 4].map((i) => ({ i })));
    const from = hops(card(r.viewModel.views[2], { name: scope('i') }));
    expect(from.map(say)).toEqual(['app · i  name.bind="i"', 'repeat · 5  repeat.for="i of 5"  item 3 of 5']);
    expect(from[1].componentId).toBeNull();
  });

  it('names a contextual value by the view position and ends there', () => {
    const items = Array.from({ length: 50 }, (_, i) => i);
    const root = app({ items });
    const r = repeat(root, forOf(ident('item'), scope('items')), items, items.map((item) => ({ item })), { contextual: false });
    const from = hops(card(r.viewModel.views[2], { name: scope('$index') }));
    expect(from).toHaveLength(2);
    expect(from[1]).toMatchObject({ property: 'items', note: '$index of item 3 of 50', index: undefined });
  });

  it('ends at $previous like at the other contextual values', () => {
    const root = app({ users });
    const r = repeat(root, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
    r.viewModel.views[2].scope.overrideContext.$previous = users[1];
    const from = hops(card(r.viewModel.views[2], { name: scope('$previous') }));
    expect(from.map(say)).toEqual(['app · $previous  name.bind="$previous"', 'app · users  repeat.for="user of users"  $previous of item 3 of 4']);
  });

  describe('through a virtual-repeat', () => {
    const many = Array.from({ length: 1000 }, (_, i) => ({ name: `n${i}` }));
    // @aurelia/ui-virtualization: no forOf on the view-model, an IterateBinding without targetProperty and mode, only rendered rows in views
    function virtual(vm: any, statement: any, bindables: string[] = []) {
      const root = app(vm, bindables);
      const controller: any = { vmKind: 'customAttribute', definition: { name: 'virtual-repeat', isTemplateController: true }, viewModel: { local: 'user', items: many }, parent: root, scope: root.scope, bindings: [] };
      Object.defineProperty(controller.viewModel, '$controller', { value: controller, enumerable: false, configurable: true });
      root.bindings.push({ ast: statement, target: controller.viewModel, s: root.scope });
      controller.viewModel.views = [40, 41, 42].map((i) => {
        const bc = new BindingContext('user', many[i]);
        return { vmKind: 'synthetic', parent: controller, bindings: [], scope: Scope.fromParent(root.scope, bc, { $index: i, $length: 1000 } as any) };
      });
      return { root, views: controller.viewModel.views };
    }

    it('comes from the list, with the item number from $index, and goes on past the owner', () => {
      const { root, views } = virtual({ users: many }, forOf(ident('user'), scope('users')), ['users']);
      bindInto(ce('main', { list: many }), root, 'users', scope('list'));
      const from = hops(card(views[1], { name: member(scope('user'), 'name') }));
      expect(from.map(say)).toEqual(['app · user.name  name.bind="user.name"', 'app · users  virtual-repeat.for="user of users"  item 42 of 1000', 'main · list  users.bind="list"']);
      expect(from[1]).toMatchObject({ componentId: 'id-app', property: 'users', expression: 'users', mode: 'toView', index: 41 });
      expect(hops(card(views[2], { name: scope('$index') }))[1].note).toBe('$index of item 43 of 1000');
    });

    it('goes into the rendered rows', () => {
      const { root, views } = virtual({ users: many }, forOf(ident('user'), scope('users')));
      views.forEach((view: any) => card(view, { name: member(scope('user'), 'name') }));
      const to = flow(root).find((c) => c.property === 'users')!.to;
      expect(to.map((h) => [h.depth ?? 0, `${h.componentName} · ${h.property || h.expression}`, h.note])).toEqual([[0, 'virtual-repeat · user of users', undefined], [1, 'user-card · name', 'in each of 3 items']]);
    });

    it('ends at a literal list', () => {
      const { views } = virtual({}, forOf(ident('user'), literal(1000)));
      expect(hops(card(views[0], { name: scope('user') }))[1]).toMatchObject({ componentId: null, componentName: 'virtual-repeat', note: 'item 41 of 1000' });
    });
  });

  it('reads through a with, also after its value changed', () => {
    const first = { name: 'a' };
    const root = app({ selected: first });
    const w = tc('with', root, scope('selected'), { value: first });
    const view: any = { vmKind: 'synthetic', parent: w, bindings: [], scope: Scope.fromParent(root.scope, first) };
    const child = card(view, { name: scope('name') });
    expect(hops(child).map(say)).toEqual(['app · name  name.bind="name"', 'app · selected  with.bind="selected"  read through with: selected.name']);

    const next = { name: 'b' };
    root.viewModel.selected = next;
    w.viewModel.value = next;
    view.bindings[0]._scope = Scope.fromParent(root.scope, next);
    expect(hops(child)[1]).toMatchObject({ property: 'selected', note: 'read through with: selected.name' });
  });

  it('ends at a name that is neither an item nor the owner property', () => {
    const root = app({ users });
    const r = repeat(root, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
    const view = r.viewModel.views[0];
    const slot: any = { vmKind: 'synthetic', parent: { definition: { name: 'au-slot' } }, bindings: [], scope: Scope.fromParent(root.scope, { other: 1 }) };
    slot.parent.parent = view;
    expect(hops(card(slot, { name: scope('other') })).map(say)).toEqual(['app · other  name.bind="other"']);
  });

  describe('Goes to into views', () => {
    const line = (h: any) => `${'  '.repeat(h.depth ?? 0)}${h.more ? `and ${h.more} more` : `${h.componentName} · ${h.property || h.expression}`}${h.note ? `  ${h.note}` : ''}`;
    const goes = (controller: any, property: string) => flow(controller).find((c) => c.property === property)!.to.map(line);
    const text = (view: any, ast: any) => view.bindings.push({ ast, target: document.createElement('li').appendChild(document.createTextNode('')), _scope: view.scope });

    it('follows a repeat into a child bindable and groups identical views', () => {
      const root = app({ users });
      const r = repeat(root, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
      r.viewModel.views.forEach((view: any) => card(view, { name: member(scope('user'), 'name') }));
      const to = flow(root).find((c) => c.property === 'users')!.to;
      expect(to.map(line)).toEqual(['repeat · user of users', '  user-card · name  in each of 4 items']);
      expect(to[0]).toMatchObject({ componentId: null, controller: true, mode: 'toView' });
      expect(to[0].depth).toBeUndefined();
      expect(to[1]).toMatchObject({ componentId: 'id-user-card', depth: 1, mode: 'toView', listeners: [] });
      expect(JSON.parse(JSON.stringify(to))).toEqual(to);
    });

    it('follows nested repeats one step deeper', () => {
      const teams = [{ members: [{ name: 'a' }] }, { members: [{ name: 'b' }, { name: 'c' }] }];
      const root = app({ teams });
      const outer = repeat(root, forOf(ident('team'), scope('teams')), teams, teams.map((team) => ({ team })));
      outer.viewModel.views.forEach((view: any, i: number) => {
        const inner = repeat(view, forOf(ident('u'), member(scope('team'), 'members')), teams[i].members, teams[i].members.map((u) => ({ u })));
        inner.viewModel.views.forEach((v: any) => card(v, { name: member(scope('u'), 'name') }));
      });
      expect(goes(root, 'teams')).toEqual(['repeat · team of teams', '  repeat · u of team.members  in each of 2 items', '    user-card · name  in each of 3 items']);
    });

    it('follows a with into its view', () => {
      const selected = { name: 'a' };
      const root = app({ selected });
      const w = tc('with', root, scope('selected'), { value: selected });
      w.viewModel.view = { vmKind: 'synthetic', parent: w, bindings: [], scope: Scope.fromParent(root.scope, selected) };
      card(w.viewModel.view, { name: scope('name') });
      expect(goes(root, 'selected')).toEqual(['with · selected', '  user-card · name']);
    });

    it('follows only the rendered branch of an if', () => {
      const root = app({ open: false });
      const branch = (name: string, active: boolean) => {
        const view: any = { vmKind: 'synthetic', bindings: [], scope: root.scope, isActive: active };
        const child = ce(name, { open: null }, ['open']);
        child.parent = view;
        view.bindings.push({ ast: scope('open'), target: child.viewModel, targetProperty: 'open', mode: 2, _scope: root.scope });
        return view;
      };
      const ifView = branch('if-card', false);
      const elseView = branch('else-card', true);
      tc('if', root, scope('open'), { value: false, ifView, elseView, view: elseView });
      expect(goes(root, 'open')).toEqual(['if · open', '  else-card · open']);
    });

    it('marks grouped parts only with what they share', () => {
      const rows = (marks: string[]) => {
        const root = app({ users });
        const r = repeat(root, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
        r.viewModel.views.forEach((view: any, i: number) => {
          const li = document.createElement('li');
          li.className = marks[i];
          view.bindings.push({ ast: member(scope('user'), 'name'), target: li.appendChild(document.createTextNode('')), _scope: view.scope });
        });
        return flow(root).find((c) => c.property === 'users')!.to.slice(1).map((h) => [h.componentName, h.mark || null, h.note]);
      };
      expect(rows(['row', 'row odd', 'row', 'row'])).toEqual([['li', 'row', 'in each of 4 items']]);
      expect(rows(['one', 'two', 'two', 'one'])).toEqual([['li', null, 'in each of 4 items']]);
    });

    it('counts a repeat local that shadows an owner property for the list, not for the property', () => {
      const root = app({ user: { name: 'me' }, users, title: 't' });
      text(root, scope('user'));
      const r = repeat(root, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
      r.viewModel.views.forEach((view: any) => {
        card(view, { name: member(scope('user'), 'name') });
        text(view, scope('title'));
      });
      expect(goes(root, 'users')).toEqual(['repeat · user of users', '  user-card · name  in each of 4 items']);
      expect(goes(root, 'user')).toEqual(['li · text']);
    });

    it('follows Map and number iterables', () => {
      const roles = new Map([['user', 3], ['admin', 1]]);
      const root = app({ roles, count: 3 });
      const map = repeat(root, forOf(arrayDestructuring('k', 'v'), scope('roles')), roles, [...roles].map(([k, v]) => ({ k, v })));
      map.viewModel.views.forEach((view: any) => card(view, { name: scope('k'), count: scope('v') }));
      expect(goes(root, 'roles')).toEqual(['repeat · [k, v] of roles', '  user-card · name  in each of 2 items', '  user-card · count  in each of 2 items']);
      const numbers = repeat(root, forOf(ident('i'), scope('count')), 3, [0, 1, 2].map((i) => ({ i })));
      numbers.viewModel.views.forEach((view: any) => text(view, scope('i')));
      expect(goes(root, 'count')).toEqual(['repeat · i of count', '  li · text  in each of 3 items']);
    });

    const ifOn = (holder: any, condition: string) => {
      const view: any = { vmKind: 'synthetic', bindings: [], scope: holder.scope, isActive: true };
      tc('if', holder, scope(condition), { value: true, ifView: view, view });
      return view;
    };

    it('enters an if that does not read the value and keeps it only with an inner hop', () => {
      const root = app({ open: true, user: { name: 'a' }, other: 1 }, ['user', 'other']);
      text(ifOn(root, 'open'), member(scope('user'), 'name'));
      expect(goes(root, 'user')).toEqual(['if · open', '  li · text']);
      expect(goes(root, 'other')).toEqual([]);
    });

    it('drops an unread repeat whose views do not read the value', () => {
      const root = app({ users, user: { name: 'a' } }, ['user']);
      const r = repeat(root, forOf(ident('u'), scope('users')), users, users.map((u) => ({ u })));
      r.viewModel.views.forEach((view: any) => text(view, member(scope('u'), 'name')));
      expect(goes(root, 'user')).toEqual([]);
    });

    it('reads the views of a controller that reads the value before an unread one uses up the cap', () => {
      const items = Array.from({ length: 300 }, (_, i) => ({ name: String(i) }));
      const root = app({ items, user: { name: 'a' } });
      const r = repeat(root, forOf(ident('item'), scope('items')), items, items.map((item) => ({ item })));
      r.viewModel.views.forEach((view: any) => text(view, member(scope('item'), 'name')));
      text(ifOn(root, 'user'), member(scope('user'), 'name'));
      expect(goes(root, 'user')).toEqual(['if · user', '  li · text']);
    });

    it('lists an own property read only inside a nested view, with its Goes to', () => {
      const root = app({ many: false, showSlow: true });
      const outer = ifOn(root, 'many');
      const inner = ifOn(outer, 'showSlow');
      const slow = ce('slow-panel', { open: null }, ['open']);
      slow.parent = inner;
      inner.bindings.push({ ast: scope('showSlow'), target: slow.viewModel, targetProperty: 'open', mode: 2, _scope: inner.scope });
      const rows = flow(root).map((c) => c.property);
      expect(rows).toEqual(['many', 'showSlow']);
      expect(goes(root, 'showSlow')).toEqual(['if · many', '  if · showSlow', '    slow-panel · open']);
      expect(flow(root).find((c) => c.property === 'showSlow')).toMatchObject({ bindable: false });
    });

    it('lists no row for a repeat local or a let inside a view', () => {
      const root = app({ open: true, users, user: { name: 'me' }, secret: 1 });
      const view = ifOn(root, 'open');
      const r = repeat(view, forOf(ident('user'), scope('users')), users, users.map((user) => ({ user })));
      r.viewModel.views.forEach((v: any) => text(v, member(scope('user'), 'name')));
      const letView: any = { vmKind: 'synthetic', bindings: [], scope: Scope.fromParent(root.scope, new BindingContext(), { secret: 2 } as any), isActive: true };
      tc('if', root, scope('open'), { value: true, view: letView });
      text(letView, scope('secret'));
      expect(flow(root).map((c) => c.property)).toEqual(['open', 'users']);
    });

    it('stops the view walk at 200 views without an error', () => {
      const items = Array.from({ length: 250 }, (_, i) => ({ name: String(i) }));
      const root = app({ open: true, items, late: 1 });
      const view = ifOn(root, 'open');
      const r = repeat(view, forOf(ident('item'), scope('items')), items, items.map((item) => ({ item })));
      r.viewModel.views.forEach((v: any, i: number) => text(v, i === 249 ? scope('late') : member(scope('item'), 'name')));
      const result = buildDataFlow(root, flowDeps);
      expect('error' in result).toBe(false);
      expect(flow(root).map((c) => c.property)).toEqual(['items', 'open']);
    });

    it('reads at most 200 views and counts the rest', () => {
      const items = Array.from({ length: 250 }, (_, i) => ({ name: String(i) }));
      const root = app({ items });
      const r = repeat(root, forOf(ident('item'), scope('items')), items, items.map((item) => ({ item })));
      r.viewModel.views.forEach((view: any) => card(view, { name: member(scope('item'), 'name') }));
      expect(goes(root, 'items')).toEqual(['repeat · item of items', '  user-card · name  in each of 200 items', '  and 50 more']);
      const fifty = app({ items: items.slice(0, 50) });
      const small = repeat(fifty, forOf(ident('item'), scope('items')), items.slice(0, 50), items.slice(0, 50).map((item) => ({ item })));
      small.viewModel.views.forEach((view: any) => card(view, { name: member(scope('item'), 'name') }));
      expect(goes(fifty, 'items')).toEqual(['repeat · item of items', '  user-card · name  in each of 50 items']);
    });
  });
});

describe('memberSource', () => {
  class Vm {
    logValue() {}
    get doubled() { return 2; }
  }
  const controller = { viewModel: new Vm() };

  it('returns the method or the getter function, or an error', () => {
    expect(memberSource(controller, 'logValue')).toBe(Vm.prototype.logValue);
    expect(memberSource(controller, 'doubled')).toBe(Object.getOwnPropertyDescriptor(Vm.prototype, 'doubled')!.get!);
    expect(memberSource(controller, 'nothing')).toEqual({ error: 'nothing is not a method or getter of this component' });
    expect(memberSource(null, 'x')).toEqual({ error: 'This component is no longer on the page.' });
  });

  it('looks through the instance accessor of an Aurelia 2 computed observer', () => {
    const vm = new Vm();
    const original = Object.getOwnPropertyDescriptor(Vm.prototype, 'doubled')!.get!;
    const observer = { $get: original };
    Object.defineProperty(vm, 'doubled', { configurable: true, get: Object.assign(() => 2, { getObserver: () => observer }) });
    expect(memberSource({ viewModel: vm }, 'doubled')).toBe(original);
  });

  it('returns the setter of a setter-only accessor', () => {
    class Only { set total(_: number) {} }
    expect(memberSource({ viewModel: new Only() }, 'total')).toBe(Object.getOwnPropertyDescriptor(Only.prototype, 'total')!.set!);
  });
});

describe('watchSource', () => {
  class Vm {
    onTotal() {}
  }
  const callback = function logValue() {};
  const controller = { viewModel: new Vm(), definition: { watches: [{ expression: 'value', callback }, { expression: 'total', callback: 'onTotal' }] } };

  it('returns the function callback, the member callback or an error', () => {
    expect(watchSource(controller, 0)).toBe(callback);
    expect(watchSource(controller, 1)).toBe(Vm.prototype.onTotal);
    expect(watchSource(controller, 2)).toEqual({ error: 'Watch not found' });
    expect(watchSource(null, 0)).toEqual({ error: 'This component is no longer on the page.' });
  });
});

describe('hook getDataFlow', () => {
  it('returns an error object for an unknown id', () => {
    const hooks = install(undefined as any).hooks as any;
    expect(hooks.getDataFlow('aui-999')).toEqual({ error: expect.any(String) });
    expect(hooks.getReactivity).toBeUndefined();
  });

  it('reads an Aurelia 2 component by id', () => {
    document.body.innerHTML = '';
    const el = document.body.appendChild(document.createElement('user-card'));
    const vm: any = { name: 'a' };
    const controller = ce('user-card', vm);
    controller.host = el;
    controller.bindings.push({ ast: scope('name'), target: el.appendChild(document.createTextNode('')) });
    (el as any).$au = { 'au:resource:custom-element': controller };
    const hooks = install(undefined as any).hooks as any;
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    expect(hooks.getDataFlow(id).chains.map((c: any) => c.property)).toEqual(['name']);
    expect(hooks.getMemberSource(id, 'nope')).toEqual({ error: expect.any(String) });
    expect(hooks.getWatchSource(id, 0)).toEqual({ error: 'Watch not found' });
  });

  it('names Template modes and bound bindables by the enum', () => {
    document.body.innerHTML = '';
    const appEl = document.body.appendChild(document.createElement('my-app'));
    const childEl = appEl.appendChild(document.createElement('child-el'));
    const app = ce('my-app', { x: 1, y: 2 });
    app.host = appEl;
    const child = ce('child-el', { a: 0, b: 0, c: 0 }, ['a', 'b', 'c']);
    child.host = childEl;
    bindInto(app, child, 'a', scope('x'), 4);
    bindInto(app, child, 'b', scope('y'), 6);
    app.bindings.push({ ast: scope('x'), target: appEl.appendChild(document.createTextNode('')) });
    (appEl as any).$au = { 'au:resource:custom-element': app };
    (childEl as any).$au = { 'au:resource:custom-element': child };
    const hooks = install(undefined as any).hooks as any;
    const appId = hooks.getCustomElementInfo(appEl, false).customElementInfo.instanceId;
    const bindings = hooks.getTemplateSnapshot(appId).bindings;
    expect(bindings.map((b: any) => [b.mode, b.toComponent ?? false])).toEqual([['fromView', true], ['twoWay', true], ['toView', false]]);
    const bindables = hooks.getCustomElementInfo(childEl, false).customElementInfo.bindables;
    expect(bindables.map((b: any) => b.bindingMode ?? null)).toEqual(['fromView', 'twoWay', null]);
  });
});
