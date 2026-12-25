import { describe, it, expect } from 'bun:test';
import { BindingContext, Scope } from '@aurelia/runtime';
import { createScopeChain, framesOf, scopeOf, whereIs } from '@/hook/scope-chain';
import { unparseExpression } from '@/hook/expression';
import { install } from '@/hook/install';
import { v1TemplateController, v1ViewHolding } from '@/hook/v1';
import type { ScopeChain } from '@/shared/types';

class RepeatOverrideContext {
  __items__: unknown[];
  constructor(public $index: number, public $length: number) {
    this.__items__ = [];
  }
  get $first() { return this.$index === 0; }
  get $last() { return this.$index === this.$length - 1; }
  get $middle() { return !this.$first && !this.$last; }
  get $even() { return this.$index % 2 === 0; }
  get $odd() { return !this.$even; }
  get $previous() { return (this.__items__ as unknown[] | undefined)?.[this.$index - 1]; }
}

const forOf = { $kind: 'ForOfStatement', declaration: { $kind: 'BindingIdentifier', name: 'user' }, iterable: { $kind: 'AccessScope', name: 'users', ancestor: 0 } };

function v2Tree(appVm: any = { users: ['a', 'b', 'c'] }) {
  const app: any = { vmKind: 'customElement', definition: { name: 'app' }, viewModel: appVm, scope: Scope.create(appVm, null, true), parent: null, bindings: [] };
  const repeat: any = { vmKind: 'customAttribute', definition: { name: 'repeat' }, scope: app.scope, parent: app, viewModel: { forOf, views: [] } };
  repeat.viewModel.views = appVm.users.map((user: string, i: number) => ({
    vmKind: 'synthetic',
    parent: repeat,
    scope: Scope.fromParent(app.scope, new BindingContext('user', user), new RepeatOverrideContext(i, 3) as any),
  }));
  const cardVm = { user: 'b', name: 'Bob' };
  const card: any = { vmKind: 'customElement', definition: { name: 'user-card' }, viewModel: cardVm, scope: Scope.create(cardVm, null, true), parent: repeat.viewModel.views[1] };
  card.scope.parent = repeat.viewModel.views[1].scope;
  return { app, repeat, card };
}

// The shape of @aurelia/ui-virtualization 2.0.0-rc.2: only rendered rows in views, no forOf, an IterateBinding without targetProperty, own enumerable getters
function v2Virtual() {
  const items = Array.from({ length: 1000 }, (_, i) => `row ${i}`);
  const appVm = { items };
  const app: any = { vmKind: 'customElement', definition: { name: 'app' }, viewModel: appVm, scope: Scope.create(appVm, null, true), parent: null, bindings: [] };
  const tc: any = { vmKind: 'customAttribute', definition: { name: 'virtual-repeat', isTemplateController: true }, scope: app.scope, parent: app, viewModel: { local: 'item', items, views: [] } };
  app.bindings.push({ target: tc.viewModel, s: app.scope, ast: { $kind: 'ForOfStatement', declaration: { $kind: 'BindingIdentifier', name: 'item' }, iterable: { $kind: 'AccessScope', name: 'items', ancestor: 0 } } });
  tc.viewModel.views = [40, 41, 42].map((index) => {
    const scope = Scope.fromParent(app.scope, new BindingContext('item', items[index]));
    Object.defineProperties(Object.assign(scope.overrideContext, { $index: index, $length: 1000 }), {
      $first: { configurable: true, enumerable: true, get(this: any) { return this.$index === 0; } },
      $odd: { configurable: true, enumerable: true, get(this: any) { return this.$index % 2 !== 0; } },
    });
    return { vmKind: 'synthetic', parent: tc, scope };
  });
  const row = tc.viewModel.views[1];
  const cardVm = { name: '' };
  const card: any = { vmKind: 'customElement', definition: { name: 'user-card' }, viewModel: cardVm, scope: Scope.create(cardVm, null, true), parent: row };
  card.scope.parent = row.scope;
  return { items, row, card };
}

const deps = {
  rowsOf: (values: Record<string, unknown>) => Object.entries(values).map(([name, value]) => ({ name, value, type: typeof value, canEdit: true })),
  unparse: (ast: unknown) => unparseExpression(ast),
  getInstanceId: (c: any) => `id-${c.definition?.name ?? c.behavior?.elementName}`,
  v1ControllerOf: (): any => null,
  v1ItemOf: (): any => null,
};

class AccessScope {
  constructor(public name: string, public ancestor = 0) {}
}
const v1Repeat = (viewModel: any, items: unknown) => ({ viewModel, boundProperties: [{ binding: { targetProperty: 'items', sourceExpression: items } }] });

describe('scopeOf', () => {
  it('reads _scope, the mangled s and the Aurelia 1 source', () => {
    const scope = Scope.create({}, null, true);
    expect(scopeOf({ _scope: scope })).toBe(scope);
    expect(scopeOf({ s: scope })).toBe(scope);
    const v1 = { bindingContext: {}, overrideContext: {} };
    expect(scopeOf({ source: v1 })).toBe(v1);
    expect(scopeOf({ s: 3 })).toBeNull();
    expect(scopeOf(null)).toBeNull();
  });
});

describe('whereIs', () => {
  const same = (start: any, name: string, ancestor = 0) => {
    const hit = whereIs(start, name, ancestor);
    expect(hit?.context).toBe(Scope.getContext(start, name, ancestor));
    return hit;
  };

  it('agrees with Scope.getContext', () => {
    const root = Scope.create({ title: 't', shared: 'root' }, null, true);
    const item = Scope.fromParent(root, new BindingContext('both', 'bc'), new RepeatOverrideContext(0, 1) as any);
    (item.overrideContext as any).both = 'oc';
    const own = Scope.create({ own: 1 }, null, true);
    (own as any).parent = item;

    expect(same(item, 'both')).toMatchObject({ frame: 0, where: 'override' });
    expect(same(item, 'title')).toMatchObject({ frame: 1, where: 'binding' });
    expect(same(own, 'title')).toMatchObject({ frame: 0, where: 'binding' });
    expect(same(own, 'both', 1)).toMatchObject({ frame: 1, where: 'override' });
    expect(same(own, 'title', 2)).toMatchObject({ frame: 2, where: 'binding' });
    expect(whereIs(own, 'x', 5)).toBeNull();
  });

  it('agrees with Aurelia 1 getContextFor', () => {
    // aurelia-binding.js getContextFor, copied
    function getContextFor(name: string, scope: any, ancestor: number) {
      let oc = scope.overrideContext;
      if (ancestor) {
        while (ancestor && oc) { ancestor--; oc = oc.parentOverrideContext; }
        if (ancestor || !oc) return undefined;
        return name in oc ? oc : oc.bindingContext;
      }
      while (oc && !(name in oc) && !(oc.bindingContext && name in oc.bindingContext)) oc = oc.parentOverrideContext;
      if (oc) return name in oc ? oc : oc.bindingContext;
      return scope.bindingContext || scope.overrideContext;
    }
    const app = { bindingContext: { title: 't' }, parentOverrideContext: null };
    const item = { bindingContext: { user: 'u' }, parentOverrideContext: app, $index: 1 };
    const scope = { bindingContext: item.bindingContext, overrideContext: item };
    for (const [name, ancestor] of [['user', 0], ['$index', 0], ['title', 0], ['missing', 0], ['title', 1]] as const) {
      expect(whereIs(scope, name, ancestor)?.context).toBe(getContextFor(name, scope, ancestor));
    }
  });
});

describe('framesOf', () => {
  it('follows parent on Aurelia 2 and __parentOverrideContext past an Aurelia 1 component', () => {
    const { card, app } = v2Tree();
    expect(framesOf(card.scope).length).toBe(3);
    expect(framesOf(card.scope)[2]).toBe(app.scope);
    const appCtx = { bindingContext: {}, parentOverrideContext: null };
    const item = { bindingContext: { user: 'u' }, parentOverrideContext: appCtx, $index: 0 };
    const own = { bindingContext: {}, parentOverrideContext: null, __parentOverrideContext: item };
    expect(framesOf(own)).toEqual([own, item, appCtx]);
  });
});

describe('getScopeChain', () => {
  const chain = (controller: any) => createScopeChain(deps).getScopeChain(controller, deps.getInstanceId(controller)) as ScopeChain;

  it('names a component in a repeat inside app', () => {
    const { card } = v2Tree();
    const { frames } = chain(card);
    expect(frames.map((f) => f.kind)).toEqual(['component', 'repeat', 'component']);
    expect(frames.map((f) => f.label)).toEqual(['user-card view-model', 'repeat.for="user of users" · item 2 of 3', 'app view-model']);
    expect(frames[2].componentId).toBe('id-app');
    expect(frames.map((f) => f.boundary)).toEqual([true, false, true]);
    expect(frames.map((f) => f.beyondBoundary)).toEqual([false, false, false]);
    const names = frames[1].rows.map((r) => r.name);
    expect(names).toEqual(expect.arrayContaining(['user', '$index', '$length', '$first', '$last', '$middle', '$even', '$odd']));
    expect(names).not.toContain('__items__');
    expect(frames[1].rows.every((r) => r.canEdit === false)).toBe(true);
    expect(frames[1].rows.find((r) => r.name === '$first')?.value).toBe(false);
  });

  it('lists $previous when the repeat has a previous item, and leaves it out otherwise', () => {
    const { card, repeat } = v2Tree();
    const previous = () => chain(card).frames[1].rows.find((r) => r.name === '$previous');
    const override = repeat.viewModel.views[1].scope.overrideContext;
    override.__items__ = ['a', 'b', 'c'];
    expect(previous()?.value).toBe('a');
    override.$index = 0;
    expect(previous()).toBeUndefined();
    override.$index = 1;
    override.__items__ = undefined;
    expect(previous()).toBeUndefined();
  });

  it('names a virtual-repeat row by its $index, also after the row was recycled', () => {
    const { card, row, items } = v2Virtual();
    expect(chain(card).frames.map((f) => [f.kind, f.label])).toEqual([
      ['component', 'user-card view-model'],
      ['repeat', 'virtual-repeat.for="item of items" · item 42 of 1000'],
      ['component', 'app view-model'],
    ]);
    expect(createScopeChain(deps).itemContextOf(card)).toEqual({ item: 'row 41', $index: 41, $length: 1000, $first: false, $odd: true });

    row.scope.bindingContext.item = items[50];
    row.scope.overrideContext.$index = 50;
    expect(chain(card).frames[1].label).toBe('virtual-repeat.for="item of items" · item 51 of 1000');
    expect(createScopeChain(deps).itemContextOf(card)).toMatchObject({ item: 'row 50', $index: 50 });
  });

  it('marks names a nearer frame also has, and frames past the first boundary', () => {
    const { card, app } = v2Tree({ users: ['a', 'b', 'c'], user: 'shadowed' });
    const outer = Scope.create({ outer: 1 }, null, true);
    app.scope.parent = outer;
    const { frames } = chain(card);
    expect(frames[2].hidden).toEqual(['user']);
    expect(frames[1].hidden).toEqual([]);
    expect(frames[0].hidden).toEqual([]);
    expect(frames[3].beyondBoundary).toBe(true);
  });

  it('labels a with frame from the parent binding', () => {
    const appVm = { address: { city: 'X' } };
    const app: any = { vmKind: 'customElement', definition: { name: 'app' }, viewModel: appVm, scope: Scope.create(appVm, null, true), parent: null, bindings: [] };
    const withCtrl: any = { vmKind: 'customAttribute', definition: { name: 'with' }, scope: app.scope, parent: app, viewModel: { value: appVm.address } };
    app.bindings.push({ target: withCtrl.viewModel, targetProperty: 'value', ast: { $kind: 'AccessScope', name: 'address', ancestor: 0 } });
    const view: any = { vmKind: 'synthetic', parent: withCtrl, scope: Scope.fromParent(app.scope, appVm.address) };
    const cardVm = {};
    const card: any = { vmKind: 'customElement', definition: { name: 'address-card' }, viewModel: cardVm, scope: Scope.create(cardVm, null, true), parent: view };
    card.scope.parent = view.scope;
    const { frames } = chain(card);
    expect(frames[1]).toMatchObject({ kind: 'with', label: 'with.bind="address"' });
    expect(frames[1].rows.map((r) => r.name)).toEqual(['city']);
  });

  it('names the component above an if view that shares its scope', () => {
    const appVm = { showPanel: true };
    const app: any = { vmKind: 'customElement', definition: { name: 'app' }, viewModel: appVm, scope: Scope.create(appVm, null, true), parent: null, bindings: [] };
    const ifCtrl: any = { vmKind: 'customAttribute', definition: { name: 'if' }, scope: app.scope, parent: app, viewModel: {} };
    const ifView: any = { vmKind: 'synthetic', parent: ifCtrl, scope: app.scope };
    const panelVm = {};
    const panel: any = { vmKind: 'customElement', definition: { name: 'toggled-panel' }, viewModel: panelVm, scope: Scope.create(panelVm, null, true), parent: ifView };
    panel.scope.parent = app.scope;
    const { frames } = chain(panel);
    expect(frames.map((f) => [f.kind, f.label, f.componentId])).toEqual([
      ['component', 'toggled-panel view-model', 'id-toggled-panel'],
      ['component', 'app view-model', 'id-app'],
    ]);
  });

  it('lists all five repeat flags of an Aurelia 1 item, for a component in it and for an element of its view', () => {
    const flags = { $first: false, $last: false, $middle: true, $even: false, $odd: true };
    const item = { bindingContext: { user: 'u' }, parentOverrideContext: { bindingContext: {}, parentOverrideContext: null }, $index: 1, ...flags };
    const cardVm = {};
    const card = { behavior: { elementName: 'user-card' }, viewModel: cardVm, view: { overrideContext: { bindingContext: cardVm, parentOverrideContext: null, __parentOverrideContext: item } } };
    const scopeChain = createScopeChain(deps);
    const listed = (chain: ScopeChain) => Object.fromEntries(chain.frames.find((f) => f.kind === 'repeat')!.rows.filter((r) => r.name in flags).map((r) => [r.name, r.value]));
    expect(listed(scopeChain.getScopeChain(card, 'id-user-card') as ScopeChain)).toEqual(flags);
    expect(listed(scopeChain.chainFrom(item as any, { host: null }, null))).toEqual(flags);
  });

  it('lists the bindables of an Aurelia 1 component, which stand on its prototype', () => {
    class Counter {
      note = 'n';
      get value() { return 3; }
    }
    const vm = new Counter();
    const counter = { behavior: { elementName: 'counter', properties: [{ name: 'value' }] }, viewModel: vm, view: { overrideContext: { bindingContext: vm, parentOverrideContext: null } } };
    const { frames } = createScopeChain(deps).getScopeChain(counter, 'id-counter') as ScopeChain;
    expect(frames[0].rows.map((r) => [r.name, r.value])).toEqual([['value', 3], ['note', 'n']]);
  });

  it('reads Aurelia 1 contexts', () => {
    const appVm = { users: [] };
    const appCtx = { bindingContext: appVm, parentOverrideContext: null };
    const item = { bindingContext: { user: 'u' }, parentOverrideContext: appCtx, $index: 1, $first: false };
    const cardVm = { name: 'n' };
    const own = { bindingContext: cardVm, parentOverrideContext: null, __parentOverrideContext: item };
    const card = { behavior: { elementName: 'user-card' }, viewModel: cardVm, view: { overrideContext: own } };
    const appCtrl = { behavior: { elementName: 'app' }, viewModel: appVm };
    const views = [{ bindingContext: { user: 't' } }, { bindingContext: item.bindingContext, overrideContext: item }, { bindingContext: { user: 'v' } }];
    const repeat = v1Repeat({ local: 'user', viewSlot: { children: views } }, new AccessScope('users'));
    const scopeChain = createScopeChain({
      ...deps,
      v1ControllerOf: (vm, from) => (vm === appVm && from === card ? appCtrl : null),
      v1ItemOf: (context, from) => (context === item && from === card ? { tc: repeat, views, index: 1 } : null),
    });
    const { frames } = scopeChain.getScopeChain(card, 'id-user-card') as ScopeChain;
    expect(frames.map((f) => [f.kind, f.label, f.boundary])).toEqual([
      ['component', 'user-card view-model', true],
      ['repeat', 'repeat.for="user of users" · item 2 of 3', false],
      ['component', 'app view-model', true],
    ]);
    expect((createScopeChain(deps).getScopeChain(card, 'id-user-card') as ScopeChain).frames[1].label).toBe('repeat item 2');
    expect(frames[1].rows.map((r) => r.name)).toEqual(['user', '$index', '$first']);
    expect(scopeChain.itemContextOf(card)).toEqual({ user: 'u', $index: 1, $first: false });
    const lookups: unknown[] = [];
    const counting = createScopeChain({ ...deps, v1ControllerOf: (vm) => (lookups.push(vm), null) });
    expect(counting.itemContextOf(card)).toEqual({ user: 'u', $index: 1, $first: false });
    expect(counting.itemContextOfScope({ bindingContext: item.bindingContext, overrideContext: item })).toEqual({ user: 'u', $index: 1, $first: false });
    expect(lookups).toEqual([]);
  });

  it('labels Aurelia 1 key and value and number repeats', () => {
    const appCtx = { bindingContext: {}, parentOverrideContext: null };
    const item = { bindingContext: { id: 1, user: 'u' }, parentOverrideContext: appCtx, $index: 0 };
    const own = { bindingContext: {}, parentOverrideContext: null, __parentOverrideContext: item };
    const card = { behavior: { elementName: 'user-card' }, viewModel: own.bindingContext, view: { overrideContext: own } };
    const views = [{ bindingContext: item.bindingContext }, { bindingContext: { id: 2, user: 'v' } }];
    const label = (repeat: any) => (createScopeChain({ ...deps, v1ItemOf: (context) => (context === item ? { tc: repeat, views, index: 0 } : null) }).getScopeChain(card, null) as ScopeChain).frames[1].label;
    expect(label(v1Repeat({ local: 'item', key: 'id', value: 'user', viewSlot: { children: views } }, new AccessScope('usersById')))).toBe('repeat.for="[id, user] of usersById" · item 1 of 2');
    expect(label(v1Repeat({ local: 'id', viewSlot: { children: views } }, { $kind: 'PrimitiveLiteral', value: 5 }))).toBe('repeat.for="id of 5" · item 1 of 2');
  });

  it('labels an Aurelia 1 with frame and reads it as the item context', () => {
    const appVm = {};
    const appCtx = { bindingContext: appVm, parentOverrideContext: null };
    const address = { street: 'Main' };
    const withCtx = { bindingContext: address, parentOverrideContext: appCtx };
    const own = { bindingContext: { zip: 1 }, parentOverrideContext: null, __parentOverrideContext: withCtx };
    const card = { behavior: { elementName: 'address-card' }, viewModel: own.bindingContext, view: { overrideContext: own } };
    const withTc = { viewModel: { value: address }, boundProperties: [{ binding: { targetProperty: 'value', sourceExpression: new AccessScope('address') } }] };
    const scopeChain = createScopeChain({ ...deps, v1ItemOf: (context) => (context === address ? { tc: withTc, views: [], index: -1 } : null) });
    const { frames } = scopeChain.getScopeChain(card, null) as ScopeChain;
    expect(frames.map((f) => [f.kind, f.label])).toEqual([
      ['component', 'address-card view-model'],
      ['with', 'with.bind="address"'],
      ['context', 'Context object'],
    ]);
    expect(scopeChain.itemContextOf(card)).toEqual({ street: 'Main' });
    expect(scopeChain.itemContextOfScope({ bindingContext: address, overrideContext: withCtx }, card)).toEqual({ street: 'Main' });
  });

  it('gives no Aurelia 1 item context for a component that inherits its parent context, as compose view-model does', () => {
    const appCtx = { bindingContext: { router: {} }, parentOverrideContext: null };
    const pageVm = { message: 'hi' };
    const own = { bindingContext: pageVm, parentOverrideContext: appCtx };
    const page = { behavior: { elementName: 'composed-panel' }, viewModel: pageVm, view: { overrideContext: own } };
    const scopeChain = createScopeChain(deps);
    expect(scopeChain.itemContextOf(page)).toBeNull();
    expect(scopeChain.itemContextOfScope({ bindingContext: pageVm, overrideContext: own }, page)).toBeNull();
    expect(scopeChain.itemContextOfScope({ bindingContext: pageVm, overrideContext: own })).toBeNull();
  });

  it('calls a frame without a known owner a Context object', () => {
    const own = { bindingContext: {}, parentOverrideContext: null, __parentOverrideContext: { bindingContext: { a: 1 }, parentOverrideContext: null } };
    const { frames } = createScopeChain(deps).getScopeChain({ behavior: { elementName: 'x' }, viewModel: own.bindingContext, view: { overrideContext: own } }, 'id-x') as ScopeChain;
    expect(frames[1].label).toBe('Context object');
  });

  it('returns an error for a controller without a scope', () => {
    expect(createScopeChain(deps).getScopeChain({ vmKind: 'customElement' }, 'x')).toHaveProperty('error');
  });
});

describe('Aurelia 1 virtual-repeat', () => {
  it('finds the row through its comment anchor and names it by its $index', () => {
    const items = Array.from({ length: 1000 }, (_, i) => `row ${i}`);
    const appEl = document.createElement('app');
    const appCtx = { bindingContext: { items }, parentOverrideContext: null };
    const views = [40, 41].map((index) => {
      const el = appEl.appendChild(document.createElement('user-card'));
      const bindingContext = { item: items[index] };
      return { bindingContext, overrideContext: { bindingContext, parentOverrideContext: appCtx, $index: index }, firstChild: el, lastChild: el };
    });
    const anchor = appEl.appendChild(document.createComment('anchor')) as any;
    const tc = { ...v1Repeat({ local: 'item', items, viewSlot: { children: views } }, new AccessScope('items')), behavior: { attributeName: 'virtual-repeat', liftsContent: true } };
    anchor.au = { controller: tc, 'virtual-repeat': tc };
    const refs = (node: any) => node.au;
    const el = views[1].firstChild;
    expect(v1ViewHolding(el, appEl, refs) === views[1]).toBe(true);

    const own = { bindingContext: {}, parentOverrideContext: null, __parentOverrideContext: views[1].overrideContext };
    const card = { behavior: { elementName: 'user-card' }, viewModel: own.bindingContext, view: { overrideContext: own } };
    const scopeChain = createScopeChain({ ...deps, v1ItemOf: (context) => v1TemplateController(context, el, refs) as any });
    expect((scopeChain.getScopeChain(card, 'id-user-card') as ScopeChain).frames[1]).toMatchObject({ kind: 'repeat', label: 'virtual-repeat.for="item of items" · item 42 of 1000' });
    expect(scopeChain.itemContextOf(card)).toEqual({ item: 'row 41', $index: 41 });
  });
});

describe('itemContextOf', () => {
  it('gives the repeat item of a component in a repeat', () => {
    const { card, app } = v2Tree();
    const values = createScopeChain(deps).itemContextOf(card);
    expect(values).toMatchObject({ user: 'b', $index: 1, $length: 3, $first: false });
    expect(createScopeChain(deps).itemContextOf(app)).toBeNull();
  });
});

describe('hook Repeat context and getScopeChain', () => {
  const mount = (name: string, controller: any) => {
    const el = document.body.appendChild(document.createElement(name));
    controller.host = el;
    controller.definition = { ...controller.definition, key: `au:resource:custom-element:${name}`, bindables: {} };
    (el as any).$au = { 'au:resource:custom-element': controller };
    return el;
  };
  const contextNames = (info: any) => info.customElementInfo.overrideContext.map((row: any) => row.name);

  it('shows the repeat item of an Aurelia 2 component in a repeat', () => {
    document.body.innerHTML = '';
    const { card, app } = v2Tree();
    mount('my-app', app);
    const el = mount('user-card', card);
    const hooks = install(undefined as any).hooks as any;
    const info = hooks.getCustomElementInfo(el, false);
    expect(contextNames(info)).toEqual(expect.arrayContaining(['user', '$index']));
    expect(info.customElementInfo.overrideContext.find((row: any) => row.name === '$index').value).toBe(1);

    const chain = hooks.getScopeChain({ componentId: info.customElementInfo.instanceId });
    expect(chain.frames.map((f: any) => f.label)).toEqual(['user-card view-model', 'repeat.for="user of users" · item 2 of 3', 'app view-model']);
    expect(hooks.getScopeChain({ componentId: 'aui-999' })).toEqual({ error: expect.any(String) });

    const users = (from: any) => from.frames[2].rows.find((row: any) => row.name === 'users').debugId;
    const byAgent = hooks.getScopeChain({ componentId: info.customElementInfo.instanceId }, true);
    expect(hooks.getExpandedDebugValueForId(users(chain))?.properties.length).toBeGreaterThan(0);
    expect(hooks.getExpandedDebugValueForId(users(byAgent))).toBeNull();

    const inside = el.appendChild(document.createElement('span'));
    expect(hooks.getOverrideContextForNode(inside).properties.map((row: any) => row.name)).toEqual(expect.arrayContaining(['user', '$index']));
  });

  it('reads the repeat item of a node through the binding that targets it, and only that', () => {
    document.body.innerHTML = '';
    const { app, repeat } = v2Tree();
    const host = mount('my-app', app);
    const span = host.appendChild(document.createElement('span'));
    const text = span.appendChild(document.createTextNode('b'));
    app.view = { bindings: [{ target: document.createElement('i'), _scope: app.scope }, { target: text, _scope: repeat.viewModel.views[1].scope, ast: { $kind: 'AccessScope', name: 'user', ancestor: 0 } }] };
    const hooks = install(undefined as any).hooks as any;
    const info = hooks.getNodeBindingInfo(span);
    expect(Object.keys(info)).toEqual(['overrideContext']);
    expect(info.overrideContext.properties.map((row: any) => row.name)).toEqual(expect.arrayContaining(['user', '$index']));
    expect(hooks.getNodeBindingInfo(document.createElement('b'))).toEqual({ overrideContext: null });
    expect(hooks.getNodeBindingInfo(null)).toBeNull();
  });

  it('shows the item of an Aurelia 1 component in a repeat', () => {
    document.body.innerHTML = '';
    const appCtx = { bindingContext: { users: [] }, parentOverrideContext: null };
    const item = { bindingContext: { user: { name: 'Bob' } }, parentOverrideContext: appCtx, $index: 1, $first: false };
    const vm = { name: 'Bob' };
    const own = { bindingContext: vm, parentOverrideContext: null, __parentOverrideContext: item };
    const controller = { behavior: { elementName: 'user-card', properties: [] }, viewModel: vm, view: { overrideContext: own, bindings: [] }, scope: { bindingContext: item.bindingContext, overrideContext: item } };
    const el = document.body.appendChild(document.createElement('user-card'));
    (el as any).au = { controller };
    const hooks = install(undefined as any).hooks as any;
    expect(contextNames(hooks.getCustomElementInfo(el, false))).toEqual(['user', '$index', '$first']);
  });

  it('starts an Aurelia 1 node chain at the repeat item view holding the node', () => {
    document.body.innerHTML = '';
    const appVm = { users: ['a', 'b', 'c'] };
    const appOc = { bindingContext: appVm, parentOverrideContext: null };
    const appEl = document.body.appendChild(document.createElement('app'));
    (appEl as any).au = { controller: { behavior: { elementName: 'app', properties: [] }, viewModel: appVm, view: { overrideContext: appOc, bindings: [] } } };
    appEl.appendChild(document.createElement('p')).id = 'outside';
    const views = appVm.users.map((user, i) => {
      const div = appEl.appendChild(document.createElement('div'));
      div.appendChild(document.createElement('span')).id = `s${i}`;
      const bindingContext = { user };
      return { bindingContext, overrideContext: { bindingContext, parentOverrideContext: appOc, $index: i }, firstChild: div, lastChild: div };
    });
    const anchor = appEl.appendChild(document.createComment('anchor'));
    (anchor as any).au = { repeat: v1Repeat({ local: 'user', viewSlot: { children: views } }, new AccessScope('users')) };
    const hooks = install(undefined as any).hooks as any;
    const labels = (nodeId: string) => hooks.getScopeChain({ nodeId }).frames.map((f: any) => f.label);
    expect(labels('#s1::')).toEqual(['repeat.for="user of users" · item 2 of 3', 'app view-model']);
    expect(labels('html > html:nth-of-type(1) > body:nth-of-type(1) > app:nth-of-type(1) > div:nth-of-type(2) > span:nth-of-type(1)::')).toEqual(['repeat.for="user of users" · item 2 of 3', 'app view-model']);
    expect(hooks.getScopeChain({ nodeId: '#s1::' }).frames[0].rows.map((r: any) => r.name)).toEqual(['user', '$index']);
    expect(labels('#outside::')).toEqual(['app view-model']);
  });
});

describe('Repeat context of an element inside an Aurelia 2 repeat view', () => {
  const tc = (name: string, parent: any, scope: any) => ({ vmKind: 'customAttribute', definition: { name, isTemplateController: true }, parent, scope, viewModel: { forOf, views: [] as any[] } });
  const ce = (name: string, vm: any, parent: any) => {
    const host = document.createElement(name);
    const c: any = { vmKind: 'customElement', definition: { name, key: `au:resource:custom-element:${name}`, bindables: {} }, viewModel: vm, scope: Scope.create(vm, null, true), parent, host, children: [], view: { bindings: [] } };
    (host as any).$au = { 'au:resource:custom-element': c };
    return c;
  };
  // A repeat of `local of items` under `owner`, each view holding one div.team
  const repeatOf = (owner: any, local: string, items: string[]) => {
    const repeat = tc('repeat', owner, owner.scope);
    owner.children.push(repeat);
    repeat.viewModel.views = items.map((value, i) => {
      const div = owner.host.appendChild(document.createElement('div'));
      div.className = 'team';
      return { vmKind: 'synthetic', parent: repeat, nodes: { childNodes: [div] }, scope: Scope.fromParent(owner.scope, new BindingContext(local, value), new RepeatOverrideContext(i, items.length) as any) };
    });
    return repeat;
  };
  const setup = () => {
    document.body.innerHTML = '';
    const app = ce('my-app', { teams: ['red', 'blue', 'green'] }, null);
    document.body.appendChild(app.host);
    const repeat = repeatOf(app, 'team', app.viewModel.teams);
    const hooks = install(undefined as any).hooks as any;
    const context = (node: Node) => hooks.getOverrideContextForNode(node);
    const valueOf = (node: Node, name: string) => context(node)?.properties.find((row: any) => row.name === name)?.value;
    return { app, repeat, hooks, context, valueOf };
  };

  it('gives the item of the view holding an element with no binding of its own', () => {
    const { repeat, valueOf } = setup();
    const div = repeat.viewModel.views[1].nodes.childNodes[0];
    const inner = div.appendChild(document.createElement('span'));
    expect(valueOf(div, 'team')).toBe('blue');
    expect(valueOf(div, '$index')).toBe(1);
    expect(valueOf(inner, 'team')).toBe('blue');
  });

  it('lets a binding that targets the element decide first', () => {
    const { app, repeat, valueOf } = setup();
    const div = repeat.viewModel.views[1].nodes.childNodes[0];
    app.view.bindings.push({ target: div, _scope: repeat.viewModel.views[2].scope, ast: { $kind: 'AccessScope', name: 'team', ancestor: 0 } });
    expect(valueOf(div, 'team')).toBe('green');
  });

  it('gives the inner repeat item of a child element inside an outer repeat', () => {
    const { repeat, valueOf } = setup();
    const outer = repeat.viewModel.views[1];
    const card = ce('team-card', { members: ['ann', 'bob'] }, outer);
    card.scope.parent = outer.scope;
    outer.nodes.childNodes[0].appendChild(card.host);
    const inner = repeatOf(card, 'member', card.viewModel.members);
    const div = inner.viewModel.views[1].nodes.childNodes[0];
    expect(valueOf(div, 'member')).toBe('bob');
    expect(valueOf(div, 'team')).toBeUndefined();
  });

  it('gives no item outside any repeat view', () => {
    const { app, context } = setup();
    const p = app.host.appendChild(document.createElement('p'));
    expect(context(p)).toBeNull();
  });

  it('starts Scope chain for a node in the same view', () => {
    const { repeat, hooks } = setup();
    repeat.viewModel.views[1].nodes.childNodes[0].id = 't1';
    expect(hooks.getScopeChain({ nodeId: '#t1::' }).frames[0].rows.map((r: any) => r.name)).toEqual(expect.arrayContaining(['team', '$index', '$first', '$last', '$middle', '$even', '$odd']));
  });
});

describe('Repeat context of an element inside an Aurelia 1 repeat view', () => {
  it('names the item next to $index', () => {
    document.body.innerHTML = '';
    const appOc = { bindingContext: { messages: ['a', 'b'] }, parentOverrideContext: null };
    const ul = document.body.appendChild(document.createElement('ul'));
    const views = ['a', 'b'].map((message, i) => {
      const li = ul.appendChild(document.createElement('li'));
      const bindingContext = { message };
      return { bindingContext, overrideContext: { bindingContext, parentOverrideContext: appOc, $index: i }, firstChild: li, lastChild: li };
    });
    const anchor: any = ul.appendChild(document.createComment('anchor'));
    anchor.viewSlot = { children: views };
    const hooks = install(undefined as any).hooks as any;
    const rows = hooks.getOverrideContextForNode(views[1].firstChild).properties;
    expect(rows.map((row: any) => [row.name, row.value])).toEqual([['message', 'b'], ['$index', 1]]);
  });

  it('gives the with values of an element inside a with view', () => {
    document.body.innerHTML = '';
    const appOc = { bindingContext: { address: null as any }, parentOverrideContext: null };
    const address = { street: 'Main' };
    appOc.bindingContext.address = address;
    const host = document.body.appendChild(document.createElement('div'));
    const p = host.appendChild(document.createElement('p'));
    const view = { bindingContext: address, overrideContext: { bindingContext: address, parentOverrideContext: appOc }, firstChild: p, lastChild: p };
    const anchor: any = host.appendChild(document.createComment('anchor'));
    anchor.viewSlot = { children: [view] };
    anchor.au = { with: { viewModel: { value: address, viewSlot: { children: [view] } } } };
    const hooks = install(undefined as any).hooks as any;
    const rows = hooks.getOverrideContextForNode(p).properties;
    expect(rows.map((row: any) => [row.name, row.value])).toEqual([['street', 'Main']]);
  });
});
