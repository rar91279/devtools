import { describe, it, expect, beforeEach } from 'bun:test';
import { install } from '@/hook/install';
import { buildReactivity, bindingTarget, classifyBinding, templateBindingIds } from '@/hook/reactivity';
import type { ReactivitySnapshot } from '@/shared/types';

const scope = (name: string) => ({ $kind: 'AccessScope', name, ancestor: 0 });
const member = (object: any, name: string) => ({ $kind: 'AccessMember', object, name });
const interpolation = (...expressions: any[]) => ({ $kind: 'Interpolation', parts: expressions.map(() => '').concat(''), expressions });
const conditional = (condition: any) => ({ $kind: 'Conditional', condition, yes: { $kind: 'PrimitiveLiteral', value: 'a' }, no: { $kind: 'PrimitiveLiteral', value: '' } });

function unparse(ast: any): string {
  switch (ast?.$kind) {
    case 'AccessScope': return ast.name;
    case 'AccessMember': return `${unparse(ast.object)}.${ast.name}`;
    case 'Conditional': return `(${unparse(ast.condition)}?'a':'')`;
    case 'Interpolation': return ast.expressions.map((e: any) => '${' + unparse(e) + '}').join('');
    default: return '';
  }
}

// Minified class names, mangled-shaped observers: setter { o, k, subs }, computed { o, $get, obs } keyed only via $observers
class Qe {}
class Gr { count = 0; }
const setter = (o: any, k: string) => ({ o, k, subs: { count: 1 } });
const computed = (o: any, name: string, reads: any[]) => ({ o, $get: { name: `get ${name}` }, obs: { o: new Map(reads.map((r) => [r, 1])) } });
const observe = (obj: any, entries: Record<string, any>) => {
  Object.defineProperty(obj, '$observers', { value: entries, enumerable: false, configurable: true });
};
const binding = (ast: any, reads: any[], extra: Record<string, unknown> = {}) => ({ ast, obs: { o: new Map(reads.map((r) => [r, 1])) }, ...extra });
const build = (controller: any) => buildReactivity(controller, { unparse }) as ReactivitySnapshot;

function userCard() {
  const vm: any = new Qe();
  const name = setter(vm, 'name');
  const role = setter(vm, 'role');
  const initials = computed(vm, 'initials', [name]);
  const isAdmin = computed(vm, 'isAdmin', [role]);
  observe(vm, { name, role, initials, isAdmin });
  const classBinding = { ast: interpolation(conditional(scope('isAdmin'))), targetAttribute: 'class', partBindings: [binding(conditional(scope('isAdmin')), [isAdmin])] };
  const bindings = [classBinding, binding(scope('initials'), [initials]), binding(scope('name'), [name])];
  return { viewModel: vm, bindings };
}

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

describe('buildReactivity', () => {
  it('lists an own property with the getter and binding that use it', () => {
    const { nodes } = build(userCard());
    const name = nodes.find((n) => n.key === 'name')!;
    expect(name).toMatchObject({ label: 'name', isGetter: false, reads: [] });
    expect(name.usedBy).toEqual([
      { kind: 'get', label: 'initials', key: 'initials' },
      { kind: 'property', label: 'name', bindingId: 'binding-2' },
    ]);
    expect(name.foreign).toBeUndefined();
  });

  it('lists a getter with what it reads and who uses it', () => {
    const { nodes } = build(userCard());
    const initials = nodes.find((n) => n.key === 'initials')!;
    expect(initials.isGetter).toBe(true);
    expect(initials.reads).toEqual([{ kind: 'this', label: 'name', key: 'name' }]);
    expect(initials.usedBy).toEqual([{ kind: 'property', label: 'initials', bindingId: 'binding-1' }]);
  });

  it('reads interpolation parts and maps them to the parent binding id', () => {
    const { nodes } = build(userCard());
    expect(nodes.find((n) => n.key === 'isAdmin')!.usedBy).toEqual([
      { kind: 'interpolation', label: "${(isAdmin?'a':'')}", bindingId: 'binding-0' },
    ]);
    expect(nodes.find((n) => n.key === 'role')!.usedBy).toEqual([{ kind: 'get', label: 'isAdmin', key: 'isAdmin' }]);
  });

  it('orders own keys alphabetically, then foreign nodes, entries in reader order', () => {
    const vm: any = new Qe();
    const service = new Gr();
    const a = setter(vm, 'a');
    const b = setter(vm, 'b');
    const y = setter(service, 'y');
    observe(vm, { b, a });
    observe(service, { y });
    const first = binding(scope('b'), [b, a]);
    const second = binding(member(scope('x'), 'y'), [y, b]);
    const { nodes } = build({ viewModel: vm, bindings: [first, second] });
    expect(nodes.map((n) => n.label)).toEqual(['a', 'b', 'x.y']);
    expect(nodes[1].usedBy.map((e) => e.bindingId)).toEqual(['binding-0', 'binding-1']);
  });

  it('lists a watcher as kind watch without a binding id', () => {
    const vm: any = new Qe();
    const count = setter(vm, 'count');
    observe(vm, { count });
    const watcher = { $get: function onCount() {}, obs: { o: new Map([[count, 1]]) } };
    const { nodes } = build({ viewModel: vm, bindings: [watcher] });
    expect(nodes).toEqual([{ key: 'count', label: 'count', isGetter: false, reads: [], usedBy: [{ kind: 'watch', label: 'onCount' }] }]);
  });

  it('falls back to the observer k field and skips observers it cannot resolve', () => {
    const vm: any = new Qe();
    observe(vm, {});
    const lengthObserver = { o: [], subs: {} };
    const unkeyed = { o: vm, subs: {} };
    const { nodes } = build({ viewModel: vm, bindings: [binding(scope('items'), [lengthObserver, unkeyed, setter(vm, 'items')])] });
    expect(nodes.map((n) => n.key)).toEqual(['items']);
  });

  it('labels a foreign key by its AST path with a class hint', () => {
    const vm: any = new Qe();
    const service = new Gr();
    const counter = setter(vm, 'counter');
    const count = setter(service, 'count');
    observe(vm, { counter });
    observe(service, { count });
    const { nodes } = build({ viewModel: vm, bindings: [binding(interpolation(member(scope('counter'), 'count')), [counter, count])] });
    expect(nodes.map((n) => n.label)).toEqual(['counter', 'counter.count']);
    expect(nodes[1]).toMatchObject({ key: 'count', isGetter: false, foreign: { path: 'counter.count', classHint: 'Gr' } });
  });

  it('labels a foreign key read only by a getter with the class hint, or the key for plain objects', () => {
    const vm: any = new Qe();
    const service = new Gr();
    const plain = { total: 1 };
    const count = setter(service, 'count');
    const total = setter(plain, 'total');
    observe(service, { count });
    observe(plain, { total });
    const sum = computed(vm, 'sum', [count, total]);
    observe(vm, { sum });
    const { nodes } = build({ viewModel: vm, bindings: [binding(scope('sum'), [sum])] });
    expect(nodes.map((n) => n.label)).toEqual(['sum', 'Gr.count', 'total']);
    expect(nodes[2].foreign).toEqual({ path: 'total', classHint: null });
    expect(nodes[0].reads).toEqual([{ kind: 'foreign', label: 'Gr.count', key: 'count' }, { kind: 'foreign', label: 'total', key: 'total' }]);
  });

  it('returns no nodes for a component without readers', () => {
    expect(build({ viewModel: new Qe(), bindings: [] })).toEqual({ nodes: [] });
  });

  it('returns an error when reading throws', () => {
    const exploding = { get ast() { throw new Error('boom'); } };
    expect(buildReactivity({ viewModel: {}, bindings: [exploding] }, { unparse })).toEqual({ error: 'boom' });
  });

  it('survives JSON.stringify unchanged', () => {
    const result = build(userCard());
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });
});

describe('hook getReactivity', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  const component = (name: string, au: Record<string, unknown>) => {
    const el = document.createElement(name);
    Object.assign(el, au);
    document.body.appendChild(el);
    return el;
  };

  it('returns an error object for an unknown id', () => {
    const hooks = install(undefined as any).hooks as any;
    expect(hooks.getReactivity('aui-999')).toEqual({ error: expect.any(String) });
  });

  it('returns unsupported for an Aurelia 1 component', () => {
    const el = component('v1-card', { au: { controller: { behavior: { elementName: 'v1-card', properties: [] }, viewModel: { a: 1 }, view: {} } } });
    const hooks = install(undefined as any).hooks as any;
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    expect(hooks.getReactivity(id)).toEqual({ error: 'unsupported' });
  });

  it('reads an Aurelia 2 component by id', () => {
    const { viewModel, bindings } = userCard();
    const el = component('user-card', {});
    (el as any).$au = { 'au:resource:custom-element': { definition: { name: 'user-card', key: 'au:resource:custom-element:user-card', bindables: {} }, viewModel, bindings, host: el } };
    const hooks = install(undefined as any).hooks as any;
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    const nodes = hooks.getReactivity(id).nodes;
    expect(nodes.find((n: any) => n.key === 'name').usedBy.map((e: any) => e.label)).toEqual(['initials', 'name']);
    expect(hooks.getTemplateSnapshot(id).bindings.find((b: any) => b.expression === 'name').id).toBe('binding-2');
  });
});
