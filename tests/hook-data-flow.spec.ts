import { describe, it, expect, beforeEach } from 'bun:test';
import { install } from '@/hook/install';
import { bindingTarget, buildDataFlow, classifyBinding, memberSource, modeName, parentBinding, templateBindingIds, type DataFlowDeps } from '@/hook/reactivity';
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
    expect(memberSource(null, 'x')).toEqual({ error: 'Component not found' });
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
