import { describe, it, expect, beforeEach } from 'bun:test';
import { walkControllers, buildTree, collectTree, collectIds, adaptV1Tree, buildV1Tree, viewsOf } from '@/hook/tree';
import type { ComponentNode, ComponentTreeSnapshot } from '@/shared/types';

type Fake = Record<string, any>;

let ids: WeakMap<object, string>;
let next: number;
const getId = (c: object) => {
  if (!ids.has(c)) ids.set(c, `aui-${++next}`);
  return ids.get(c)!;
};

function ce(name: string, opts: Fake = {}): Fake {
  const host = opts.host === undefined ? document.createElement(name) : opts.host;
  const c: Fake = {
    vmKind: 'customElement',
    definition: { name, containerless: !!opts.containerless, isTemplateController: false, bindables: {} },
    viewModel: opts.viewModel ?? {},
    host,
    location: opts.location ?? null,
    isActive: opts.isActive ?? true,
    children: opts.children ?? null,
    parent: null,
  };
  if (host) host.$au = { 'au:resource:custom-element': c };
  for (const child of c.children ?? []) child.parent = c;
  return c;
}

function ca(name: string, viewModel: Fake = {}, isTemplateController = false): Fake {
  return {
    vmKind: 'customAttribute',
    definition: { name, isTemplateController, containerless: false, bindables: {} },
    viewModel,
    host: null,
    location: document.createComment(`au-start ${name}`),
    isActive: true,
    children: null,
    parent: null,
  };
}

function view(children: Fake[], isActive = true): Fake {
  return { vmKind: 'synthetic', definition: null, viewModel: null, host: null, isActive, children };
}

const snap = (result: ReturnType<typeof buildTree>) => result as ComponentTreeSnapshot;

function flat(nodes: ComponentNode[], parent: string | null = null, out: Array<{ id: string; name: string; parent: string | null; node: ComponentNode }> = []) {
  for (const node of nodes) {
    out.push({ id: node.componentId, name: node.name, parent, node });
    flat(node.children, node.componentId, out);
  }
  return out;
}

function byName(tree: ComponentTreeSnapshot, name: string) {
  return flat(tree.apps).filter((row) => row.name === name);
}

describe('hook tree builder', () => {
  beforeEach(() => {
    ids = new WeakMap();
    next = 0;
    document.body.innerHTML = '';
  });

  it('builds a root custom element with its children', () => {
    const root = ce('app', { children: [ce('counter'), ce('user-card')] });
    const tree = snap(buildTree([root], getId));

    expect(tree.version).toBe(2);
    expect(tree.apps).toHaveLength(1);
    expect(tree.apps[0]).toMatchObject({ name: 'app', kind: 'custom-element', appIndex: 0, containerless: false, inShadowRoot: false });
    expect(tree.apps[0].children.map((n) => n.name)).toEqual(['counter', 'user-card']);
    expect(tree.apps[0].componentId).toBe(getId(root));
  });

  it('tags an Aurelia 2 element rendered under an alias, but not the root, a same-name host or an as-element host', () => {
    const aliased = ce('user-card', { host: document.createElement('person-card') });
    const asElement = ce('user-card', { host: document.createElement('div') });
    const root = ce('app', { host: document.createElement('my-shell'), children: [aliased, ce('user-card'), asElement] });
    const tree = snap(buildTree([root], getId));
    expect('tag' in tree.apps[0]).toBe(false);
    expect(tree.apps[0].children.map((n) => n.tag ?? null)).toEqual(['person-card', null, null]);
  });

  it.each([
    ['pending', 'pending'],
    ['fulfilled', 'resolved'],
    ['rejected', 'rejected'],
  ])('gives a promise row the branch whose %s view is rendered', (field, branch) => {
    const promise = ca('promise', { pending: { view: { isActive: false } }, fulfilled: { view: undefined }, rejected: {} }, true);
    promise.viewModel[field] = { view: { isActive: true } };
    const tree = snap(buildTree([ce('app', { children: [promise] })], getId));
    expect(byName(tree, 'promise')[0].node.branch).toBe(branch as ComponentNode['branch']);
  });

  it('gives no branch when no promise view is rendered and none to other template controllers', () => {
    const promise = ca('promise', { pending: { view: { isActive: false } } }, true);
    const other = ca('if', { pending: { view: { isActive: true } } }, true);
    const tree = snap(buildTree([ce('app', { children: [promise, other] })], getId));
    expect(byName(tree, 'promise')[0].node.branch).toBeUndefined();
    expect(byName(tree, 'if')[0].node.branch).toBeUndefined();
  });

  it('lets the caller annotate every node with its controller', () => {
    const counter = ce('counter');
    const tree = snap(buildTree([ce('app', { children: [counter] })], getId, (c, node) => {
      if (c === counter) node.pendingSince = 5;
    }));
    expect(byName(tree, 'counter')[0].node.pendingSince).toBe(5);
    expect(byName(tree, 'app')[0].node.pendingSince).toBeUndefined();
  });

  it('hangs an if view CE under the template controller row', () => {
    const panel = ce('toggled-panel');
    const ifCtrl = ca('if', {}, true);
    ifCtrl.viewModel.view = view([panel]);
    const root = ce('app', { children: [ifCtrl] });
    const tree = snap(buildTree([root], getId));

    const [ifRow] = byName(tree, 'if');
    expect(ifRow.node.kind).toBe('template-controller');
    expect(ifRow.parent).toBe(getId(root));
    expect(byName(tree, 'toggled-panel')[0].parent).toBe(ifRow.id);
  });

  it('adds no child for an inactive cached if view next to the active one', () => {
    const shown = ce('shown');
    const cached = ce('cached');
    const ifCtrl = ca('if', {}, true);
    ifCtrl.viewModel.view = view([shown]);
    ifCtrl.viewModel.ifView = ifCtrl.viewModel.view;
    ifCtrl.viewModel.elseView = view([cached], false);
    const tree = snap(buildTree([ce('app', { children: [ifCtrl] })], getId));

    expect(byName(tree, 'if')[0].node.children.map((n) => n.name)).toEqual(['shown']);
    expect(byName(tree, 'cached')).toEqual([]);
  });

  it('hangs repeat views CE children under the repeat row', () => {
    const repeat = ca('repeat', {}, true);
    repeat.viewModel.views = [view([ce('user-card')]), view([ce('user-card')])];
    const tree = snap(buildTree([ce('app', { children: [repeat] })], getId));

    const [repeatRow] = byName(tree, 'repeat');
    expect(repeatRow.node.children.map((n) => n.name)).toEqual(['user-card', 'user-card']);
  });

  it('does not count the repeat owning controller as one of its views', () => {
    const repeat = ca('repeat', {}, true);
    const views = [view([ce('user-card')]), view([ce('user-card')])];
    const app = ce('app', { children: [repeat] });
    repeat.viewModel._parent = app;
    repeat.viewModel.views = views;

    expect(viewsOf(repeat)).toEqual(views);
  });

  it('finds a child reachable only through a comment node $au ref, once', () => {
    const root = ce('app');
    document.body.appendChild(root.host);
    const comment = document.createComment('au-start');
    root.host.appendChild(comment);
    const hidden = ce('plain-note', { host: null, location: comment, containerless: true });
    hidden.parent = root;
    (comment as any).$au = { 'au:resource:custom-element': hidden };
    const tree = snap(buildTree([root], getId));

    const rows = flat(tree.apps);
    expect(rows.filter((r) => r.name === 'plain-note')).toHaveLength(1);
    expect(byName(tree, 'plain-note')[0].parent).toBe(getId(root));
    expect(byName(tree, 'plain-note')[0].node.containerless).toBe(true);
    expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  });

  it('lists controllers found by the DOM scan, such as routed components', () => {
    const root = ce('app');
    document.body.appendChild(root.host);
    const routed = ce('user-detail');
    routed.parent = root;
    root.host.appendChild(routed.host);
    expect(collectTree([root], getId).controllers).toEqual([root, routed]);
  });

  it('skips an inactive controller found only through a $au ref', () => {
    const root = ce('app');
    document.body.appendChild(root.host);
    const gone = ce('gone', { isActive: false });
    gone.parent = root;
    root.host.appendChild(gone.host);
    const tree = snap(buildTree([root], getId));

    expect(byName(tree, 'gone')).toEqual([]);
  });

  it('finds a CE inside an attached shadow root and marks it', () => {
    const root = ce('app');
    document.body.appendChild(root.host);
    const card = ce('shadow-card');
    card.parent = root;
    root.host.appendChild(card.host);
    const shadow = card.host.attachShadow({ mode: 'open' });
    const child = ce('shadow-child');
    child.parent = card;
    shadow.appendChild(child.host);
    const tree = snap(buildTree([root], getId));

    const [childRow] = byName(tree, 'shadow-child');
    expect(childRow.parent).toBe(getId(card));
    expect(childRow.node.inShadowRoot).toBe(true);
    expect(byName(tree, 'shadow-card')[0].node.inShadowRoot).toBe(false);
    expect(byName(tree, 'shadow-card')[0].parent).toBe(getId(root));
  });

  it('maps a plain custom attribute to kind custom-attribute', () => {
    const tree = snap(buildTree([ce('app', { children: [ca('tooltip')] })], getId));

    expect(byName(tree, 'tooltip')[0].node.kind).toBe('custom-attribute');
  });

  it('names the element a custom attribute stands on, but not for elements and template controllers', () => {
    const load = Object.assign(ca('load'), { host: document.createElement('a') });
    const onComponent = Object.assign(ca('highlight'), { host: document.createElement('plain-note') });
    const branch = Object.assign(ca('if', {}, true), { host: document.createElement('div') });
    const tree = snap(buildTree([ce('app', { children: [load, onComponent, ca('bare'), branch, ce('counter')] })], getId));
    expect(tree.apps[0].children.map((n) => ('hostTag' in n ? n.hostTag : null))).toEqual(['a', 'plain-note', null, null, null]);
    expect('hostTag' in tree.apps[0]).toBe(false);
  });

  it('returns { error } when a children getter throws', () => {
    const root = ce('app');
    Object.defineProperty(root, 'children', { get() { throw new Error('boom'); } });

    expect(buildTree([root], getId)).toEqual({ error: 'boom' });
  });

  it('survives a JSON round trip', () => {
    const repeat = ca('repeat', {}, true);
    repeat.viewModel.views = [view([ce('user-card')])];
    const tree = snap(buildTree([ce('app', { children: [ce('counter'), repeat] })], getId));

    expect(JSON.parse(JSON.stringify(tree))).toEqual(tree);
  });

  it('walkControllers yields active controllers once with their logical parent, in tree order', () => {
    const shared = ce('counter');
    const ifCtrl = ca('if', {}, true);
    ifCtrl.viewModel.view = view([ce('toggled-panel')]);
    ifCtrl.viewModel.elseView = view([ce('cached')], false);
    const repeat = ca('repeat', {}, true);
    repeat.viewModel.views = [view([ce('user-card')]), view([ce('user-card')])];
    const root = ce('app', { children: [shared, shared, ifCtrl, repeat, ce('off', { isActive: false })] });

    const walked = [...walkControllers([root])];
    const tree = snap(buildTree([root], getId));

    expect(walked.map((w) => getId(w.controller))).toEqual(flat(tree.apps).map((r) => r.id));
    expect(walked.map((w) => w.parent && getId(w.parent))).toEqual(flat(tree.apps).map((r) => r.parent));
    expect(walked.map((w) => w.controller.definition.name)).not.toContain('off');
    expect(walked.map((w) => w.controller.definition.name)).not.toContain('cached');
  });

  it('keeps the original id when a controller is deactivated and activated again', () => {
    const panel = ce('toggled-panel');
    const root = ce('app', { children: [panel] });
    const id = getId(panel);
    panel.isActive = false;
    expect(byName(snap(buildTree([root], getId)), 'toggled-panel')).toEqual([]);
    panel.isActive = true;

    expect(byName(snap(buildTree([root], getId)), 'toggled-panel')[0].id).toBe(id);
  });

  it('builds 1,000 controllers in under 200 ms with a payload under 1 MB', () => {
    const children = Array.from({ length: 999 }, (_, i) => ce(`item-${i % 10}`, { host: null }));
    const root = ce('app', { host: null, children });
    const start = performance.now();
    const tree = snap(buildTree([root], getId));
    const elapsed = performance.now() - start;

    expect(flat(tree.apps)).toHaveLength(1000);
    expect(elapsed).toBeLessThan(200);
    expect(JSON.stringify(tree).length).toBeLessThan(1024 * 1024);
  });
});

describe('v1 tree adapter', () => {
  it('turns the v1 DOM-scan tree into a version 1 snapshot with aui ids', () => {
    let n = 0;
    const v1 = [
      {
        id: 'app', domPath: 'html>body>app', tagName: 'app',
        customElementInfo: { name: 'app', instanceId: 'aui-1' }, customAttributesInfo: [],
        children: [
          { id: 'c', domPath: 'x', tagName: 'counter', customElementInfo: { name: 'counter', instanceId: 'aui-2' }, customAttributesInfo: [], children: [] },
          { id: 'd', domPath: 'y', tagName: 'div', customElementInfo: null, customAttributesInfo: [{ name: 'tooltip' }], children: [] },
        ],
      },
    ] as any;
    const tree = adaptV1Tree(v1, () => `aui-${100 + ++n}`);

    expect(tree.version).toBe(1);
    expect(tree.apps).toEqual([
      {
        componentId: 'aui-1', name: 'app', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0,
        children: [
          { componentId: 'aui-2', name: 'counter', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] },
          { componentId: 'aui-101', name: 'tooltip', kind: 'custom-attribute', containerless: false, inShadowRoot: false, appIndex: 0, children: [] },
        ],
      },
    ]);
  });
});

describe('v1 controller walk', () => {
  beforeEach(() => {
    ids = new WeakMap();
    next = 0;
  });

  const view = (controllers: Fake[], controller: Fake | null = null): Fake => ({ controllers, controller, firstChild: null, lastChild: null });
  function v1(behavior: Fake, opts: Fake = {}): Fake {
    const c: Fake = { behavior: { properties: [], ...behavior }, viewModel: {}, container: opts.container ?? {}, view: null };
    if (opts.children) c.view = view(opts.children, opts.dynamic ? c : null);
    return c;
  }
  const el = (name: string, opts: Fake = {}) => v1({ elementName: name }, opts);

  it('walks own views, template controller slots and routed views into a version 1 snapshot', () => {
    const note = el('plain-note', { container: { element: document.createComment('anchor') }, children: [] });
    const card = el('user-card', { container: { element: document.createElement('user-card') }, children: [] });
    const repeat = v1({ attributeName: 'repeat', liftsContent: true }, { container: { viewSlot: { children: [view([card])] } } });
    const highlight = v1({ attributeName: 'highlight' }, { container: { element: document.createComment('anchor') } });
    const page = el('home-page', { dynamic: true, children: [] });
    const routerView = el('router-view', { container: { viewSlot: { children: [page.view] } } });
    const root = el('app', { dynamic: true, children: [note, repeat, highlight, routerView] });

    const tree = buildV1Tree([root], getId)!;

    expect(tree.version).toBe(1);
    const row = (componentId: string, name: string, extra: Fake = {}, children: ComponentNode[] = []): ComponentNode => ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children, ...extra }) as ComponentNode;
    expect(tree.apps).toEqual([
      row('aui-1', 'app', {}, [
        row('aui-2', 'plain-note', { containerless: true }),
        row('aui-3', 'repeat', { kind: 'template-controller' }, [row('aui-4', 'user-card')]),
        row('aui-5', 'highlight', { kind: 'custom-attribute' }),
        row('aui-6', 'router-view', {}, [row('aui-7', 'home-page')]),
      ]),
    ]);
  });

  it('puts the page of a router layout under the layout, once', () => {
    const page = el('home-page', { dynamic: true, children: [el('user-card', { children: [] })] });
    const layout = el('shell-layout', { dynamic: true, children: [] });
    layout.view.children = [{ children: [] }, page.view];
    const routerView = el('router-view', { container: { viewSlot: { children: [layout.view] } } });
    const names = (nodes: ComponentNode[]): unknown[] => nodes.map((node) => [node.name, names(node.children)]);
    expect(names(buildV1Tree([el('app', { dynamic: true, children: [routerView] })], getId)!.apps)).toEqual([['app', [['router-view', [['shell-layout', [['home-page', [['user-card', []]]]]]]]]]]);
  });

  it('lists template controllers as rows named after their attribute, with their views under them', () => {
    const tc = (name: string, views: Fake[]) => v1({ attributeName: name, liftsContent: true }, { container: { element: document.createComment('anchor'), viewSlot: { children: views } } });
    const cards = [el('user-card', { children: [] }), el('user-card', { children: [] })];
    const panel = el('toggled-panel', { children: [] });
    const root = el('app', { dynamic: true, children: [tc('repeat', cards.map((card) => view([card]))), tc('if', [view([panel])]), tc('else', []), tc('with', [])] });

    const names = (nodes: ComponentNode[]): unknown[] => nodes.map((node) => [node.name, node.kind, names(node.children)]);
    expect(names(buildV1Tree([root], getId)!.apps[0].children)).toEqual([
      ['repeat', 'template-controller', [['user-card', 'custom-element', []], ['user-card', 'custom-element', []]]],
      ['if', 'template-controller', [['toggled-panel', 'custom-element', []]]],
      ['else', 'template-controller', []],
      ['with', 'template-controller', []],
    ]);
  });

  it('gives an if its bound condition, and an if without a binding none', () => {
    class AccessScope { ancestor = 0; constructor(public name: string) {} }
    class Unary { constructor(public operation: string, public expression: unknown) {} }
    const tc = (name: string, targetProperty: string, sourceExpression: unknown) => ({ ...v1({ attributeName: name, liftsContent: true }, { container: { element: document.createComment('anchor') } }), viewModel: {}, boundProperties: sourceExpression ? [{ binding: { targetProperty, sourceExpression } }] : [] });
    const open = new AccessScope('open');
    const root = el('app', { dynamic: true, children: [tc('if', 'condition', open), tc('if', 'condition', new Unary('!', open)), tc('if', 'condition', null), tc('repeat', 'items', open)] });
    const read = () => buildV1Tree([root], getId)!.apps[0].children.map((node) => node.condition);
    expect(read()).toEqual(['open', '!open', undefined, undefined]);
    expect(read()).toEqual(['open', '!open', undefined, undefined]);
  });

  it('marks components whose element sits in a shadow root', () => {
    const cardHost = document.createElement('shadow-card');
    const shadow = cardHost.attachShadow({ mode: 'open' });
    const childHost = document.createElement('shadow-child');
    shadow.appendChild(childHost);
    document.body.appendChild(cardHost);
    const child = el('shadow-child', { container: { element: childHost }, children: [] });
    const card = el('shadow-card', { container: { element: cardHost }, children: [child] });
    const root = el('app', { dynamic: true, children: [card] });

    const [cardRow] = buildV1Tree([root], getId)!.apps[0].children;
    expect([cardRow.name, cardRow.inShadowRoot, cardRow.children[0].name, cardRow.children[0].inShadowRoot]).toEqual(['shadow-card', false, 'shadow-child', true]);
    cardHost.remove();
  });

  it('keeps ids stable across walks', () => {
    const root = el('app', { dynamic: true, children: [el('counter', { children: [] })] });
    const first = buildV1Tree([root], getId)!;
    expect(buildV1Tree([root], getId)).toMatchObject({ apps: first.apps });
  });

  it('Aurelia 1 require as: tags a node whose host element is written under another name', () => {
    const host = document.createElement('person-card');
    const card = el('user-card', { container: { element: host }, children: [] });
    Object.assign(host, { au: { controller: card } });
    const root = el('app', { dynamic: true, children: [card] });
    expect(buildV1Tree([root], getId)!.apps[0].children[0]).toMatchObject({ name: 'user-card', tag: 'person-card' });
  });

  it('Same name or containerless: leaves tag unset, also for borrowed and as-element hosts', () => {
    const owned = (element: Node) => {
      const c = el('user-card', { container: { element }, children: [] });
      (element as any).au = { controller: c };
      return c;
    };
    const same = owned(document.createElement('user-card'));
    const containerless = owned(document.createComment('anchor'));
    const asElement = owned(document.createElement('div'));
    const routed = el('home-page', { container: { element: Object.assign(document.createElement('router-view'), { au: { controller: {} } }) }, children: [] });
    const root = el('app', { dynamic: true, children: [same, containerless, asElement, routed] });
    expect(buildV1Tree([root], getId)!.apps[0].children.map((n) => 'tag' in n)).toEqual([false, false, false, false]);
  });

  it('names the element an Aurelia 1 custom attribute stands on, but not a comment anchor or a template controller', () => {
    const on = (name: string, element: Node, extra: Fake = {}) => v1({ attributeName: name, ...extra }, { container: { element } });
    const root = el('app', { dynamic: true, children: [on('route-href', document.createElement('a')), on('highlight', document.createComment('anchor')), on('if', document.createElement('div'), { liftsContent: true })] });
    expect(buildV1Tree([root], getId)!.apps[0].children.map((n) => ('hostTag' in n ? n.hostTag : null))).toEqual(['a', null, null]);
  });

  it('returns null when no root is a v1 controller, so the DOM scan takes over', () => {
    expect(buildV1Tree([{}, null], getId)).toBeNull();
  });
});

describe('collectIds', () => {
  beforeEach(() => {
    ids = new WeakMap();
    next = 0;
    document.body.innerHTML = '';
  });

  const nested = () => {
    const ifCtrl = ca('if', {}, true);
    ifCtrl.viewModel.view = view([ce('toggled-panel', { children: [ce('inner')] })]);
    const repeat = ca('repeat', {}, true);
    repeat.viewModel.views = [view([ce('user-card')]), view([ce('user-card')])];
    return ce('app', { children: [ifCtrl, repeat, ce('off', { isActive: false })] });
  };
  const shadow = () => {
    const root = ce('app');
    document.body.appendChild(root.host);
    const card = ce('shadow-card');
    card.parent = root;
    root.host.appendChild(card.host);
    const child = ce('shadow-child');
    child.parent = card;
    card.host.attachShadow({ mode: 'open' }).appendChild(child.host);
    return root;
  };
  const promise = () => {
    const p = ca('promise', { pending: { view: { isActive: false } }, fulfilled: { view: { isActive: true } } }, true);
    return ce('app', { children: [p, ce('counter')] });
  };
  const late = () => {
    const root = ce('app');
    document.body.appendChild(root.host);
    const routed = ce('user-detail', { children: [ce('user-card')] });
    routed.parent = root;
    root.host.appendChild(routed.host);
    return root;
  };

  for (const [name, make] of Object.entries({ nested, shadow, promise, late })) {
    it(`gives the same ids, branches and shadow roots as collectTree for a ${name} tree`, () => {
      const root = make();
      const full = collectTree([root], getId);
      const lean = collectIds([root], getId);

      expect(lean.ids).toEqual(full.ids);
      expect(lean.branches).toBe(full.branches);
      expect(lean.outside.length).toBe(full.outside.length);
      expect(lean.controllers.map(getId)).toEqual(full.ids);
    });
  }
});

describe('cached components', () => {
  beforeEach(() => {
    ids = new WeakMap();
    next = 0;
    document.body.innerHTML = '';
  });

  const v1View = (controllers: Fake[]): Fake => ({ controllers, controller: null, firstChild: null, lastChild: null });
  const v1El = (name: string, children: Fake[] = []): Fake => ({ behavior: { properties: [], elementName: name }, viewModel: {}, container: {}, view: v1View(children) });
  const v1If = (viewModel: Fake, shown: Fake[] = []): Fake => ({
    behavior: { properties: [], attributeName: 'if', liftsContent: true },
    viewModel,
    isBound: true,
    container: { element: document.createComment('anchor'), viewSlot: { children: shown } },
    view: null,
  });
  const v1App = (cache: boolean) => {
    const kept = v1View([v1El('toggled-panel', [v1El('inner')])]);
    return v1El('app', [v1If({ showing: false, cache, view: cache ? kept : null })]);
  };
  const rows = (nodes: ComponentNode[]): unknown[] => nodes.map((node) => [node.name, node.inactive ?? false, rows(node.children)]);

  it('Aurelia 1 cached if: the kept view is yielded inactive under the if', () => {
    expect(rows(buildV1Tree([v1App(true)], getId, true)!.apps)).toEqual([['app', false, [['if', false, [['toggled-panel', true, [['inner', true, []]]]]]]]]);
  });

  it('Aurelia 1 without cache: nothing under the if', () => {
    expect(rows(buildV1Tree([v1App(false)], getId, true)!.apps)).toEqual([['app', false, [['if', false, []]]]]);
  });

  it('Aurelia 1 showing if: its view is listed once, active', () => {
    const shown = v1View([v1El('toggled-panel')]);
    const root = v1El('app', [v1If({ showing: true, cache: true, view: shown }, [shown])]);
    expect(rows(buildV1Tree([root], getId, true)!.apps)).toEqual([['app', false, [['if', false, [['toggled-panel', false, []]]]]]]);
  });

  const v2App = () => {
    const ifCtrl = ca('if', {}, true);
    const elseView = view([ce('else-panel')]);
    Object.assign(ifCtrl.viewModel, { elseView, ifView: view([ce('toggled-panel', { children: [ce('inner', { isActive: false })], isActive: false })], false), view: elseView });
    const caseCtrl = ca('case', { view: view([ce('case-panel', { isActive: false })], false) }, true);
    const thenCtrl = ca('then', { view: view([ce('then-panel', { isActive: false })], false) }, true);
    const repeat = ca('repeat', { views: [view([ce('user-card')])], _oldViews: [view([ce('old-card', { isActive: false })], false)] }, true);
    return ce('app', { children: [ifCtrl, caseCtrl, thenCtrl, repeat] });
  };

  it('Aurelia 2 else showing: the kept if view is yielded once inactive, the else view active; case and promise branch views too, never repeat leftovers', () => {
    const tree = snap(buildTree([v2App()], getId, undefined, true));
    expect(rows(tree.apps)).toEqual([['app', false, [
      ['if', false, [['else-panel', false, []], ['toggled-panel', true, [['inner', true, []]]]]],
      ['case', false, [['case-panel', true, []]]],
      ['then', false, [['then-panel', true, []]]],
      ['repeat', false, [['user-card', false, []]]],
    ]]]);
  });

  it('Aurelia 2 without cache: the view an if with cache false still holds is not listed, as it never shows again', () => {
    const ifCtrl = ca('if', { cache: false, ifView: view([ce('leaky-panel', { isActive: false })], false) }, true);
    expect(rows(snap(buildTree([ce('app', { children: [ifCtrl] })], getId, undefined, true)).apps)).toEqual([['app', false, [['if', false, []]]]]);
  });

  it('Aurelia 2 if showing: its cached else view is marked as the else branch, down to its children', () => {
    const ifView = view([ce('toggled-panel')]);
    const ifCtrl = ca('if', { ifView, view: ifView, elseView: view([ce('else-panel', { children: [ce('inner', { isActive: false })], isActive: false })], false) }, true);
    expect(rows(snap(buildTree([ce('app', { children: [ifCtrl] })], getId, undefined, true)).apps)).toEqual([['app', false, [
      ['if', false, [['toggled-panel', false, []], ['else-panel', 'else', [['inner', 'else', []]]]]],
    ]]]);
  });

  it('Inside a cached view: an if with cache false lists only the view it shows, a repeat only its views', () => {
    const shown = view([ce('shown-panel', { isActive: false })], false);
    const inner = ca('if', { cache: false, view: shown, ifView: view([ce('stale-panel', { isActive: false })], false), elseView: shown }, true);
    const repeat = ca('repeat', { views: [view([ce('user-card', { isActive: false })], false)], _oldViews: [view([ce('old-card', { isActive: false })], false)] }, true);
    const outer = ca('if', { ifView: view([inner, repeat], false) }, true);
    expect(rows(snap(buildTree([ce('app', { children: [outer] })], getId, undefined, true)).apps)).toEqual([['app', false, [
      ['if', false, [['if', true, [['shown-panel', true, []]]], ['repeat', true, [['user-card', true, []]]]]],
    ]]]);
  });

  it('Option off: the snapshot is as without the option', () => {
    const root = v2App();
    const plain = snap(buildTree([root], getId)).apps;
    expect(rows(plain)).toEqual([['app', false, [['if', false, [['else-panel', false, []]]], ['case', false, []], ['then', false, []], ['repeat', false, [['user-card', false, []]]]]]]);
    expect(JSON.stringify(plain)).not.toContain('inactive');
    expect(JSON.stringify(buildV1Tree([v1App(true)], getId)!.apps)).not.toContain('toggled-panel');
  });

  it('Ids walk unchanged: collectIds never lists a cached controller', () => {
    const root = v2App();
    const cached = flat(snap(buildTree([root], getId, undefined, true)).apps).filter((row) => row.node.inactive).map((row) => row.id);
    expect(cached.length).toBe(4);
    expect(collectIds([root], getId).ids.filter((id) => cached.includes(id))).toEqual([]);
  });
});
