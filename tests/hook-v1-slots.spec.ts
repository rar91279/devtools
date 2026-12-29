import { describe, it, expect, beforeEach, spyOn } from 'bun:test';
import './setup';
import type { ComponentNode, ResourceUsage } from '@/shared/types';
import type { AppRecord } from '@/hook/apps';
import { install } from '@/hook/install';
import { createMemory } from '@/hook/memory';
import { controllerRect } from '@/hook/overlay';
import { createResources } from '@/hook/resources';
import { buildV1Tree } from '@/hook/tree';
import { componentName, v1BindingOwners } from '@/hook/v1';
import { createV1BindingOwners } from '@/hook/v1-bindings';

// aurelia-templating: a ShadowSlot stands in view.slots and among the controllers of its view; contentView is null while the slot is filled
type Fake = Record<string, any>;
const slotOf = (contentView: Fake | null = null): Fake => ({ name: 'main', contentView, destinationSlots: null, children: [], projections: contentView ? 0 : 1 });
const view = (controllers: Fake[] = [], slots: Record<string, Fake> = {}, bindings: Fake[] = []): Fake => ({
  controllers: [...controllers, ...Object.values(slots)], slots, bindings, children: [], controller: null, isBound: true, isAttached: true, firstChild: null, lastChild: null,
});
const element = (name: string, own: Fake = view(), boundProperties: Fake[] = []): Fake => ({
  behavior: { properties: [], elementName: name }, viewModel: {}, isBound: true, container: { element: document.createElement(name) }, view: own, boundProperties,
});
const lifted = (views: Fake[], viewModel: Fake = {}): Fake => ({
  behavior: { properties: [], attributeName: 'if', liftsContent: true }, viewModel, isBound: true, container: { element: document.createComment('anchor'), viewSlot: { children: views } }, view: null, boundProperties: [],
});
const app = (...controllers: Fake[]) => element('app', view(controllers));

const ids = new Map<object, string>();
const getId = (c: object) => ids.get(c) ?? (ids.set(c, `aui-${ids.size + 1}`), ids.get(c)!);
const rows = (nodes: ComponentNode[]): unknown[] => nodes.map((node) => [node.inactive ? `${node.name} (inactive)` : node.name, rows(node.children)]);
const treeOf = (root: Fake, cached = false) => rows(buildV1Tree([root], getId, cached)!.apps);
const recordOf = (root: Fake, resources: Fake = {}) => ({ aurelia: { root, resources }, container: { _resolvers: new Map() }, host: document.createElement('div'), version: 1 }) as unknown as AppRecord;

describe('default content of an Aurelia 1 slot', () => {
  const helpText = (binding: Fake = {}) => element('help-text', view(), [{ binding }]);

  it('puts its components under the component with the slot', () => {
    expect(treeOf(app(element('info-panel', view([element('user-card')], { main: slotOf(view([helpText()])) }))))).toEqual([['app', [['info-panel', [['user-card', []], ['help-text', []]]]]]]);
  });

  it('lists only the filled component when the slot is filled', () => {
    expect(treeOf(app(element('info-panel', view([], { main: slotOf() })), helpText()))).toEqual([['app', [['info-panel', []], ['help-text', []]]]]);
  });

  it('leaves out the default content of a slot that hands its content on, which Aurelia makes but never shows', () => {
    const slot = { ...slotOf(view([helpText()])), destinationSlots: {} };
    expect(treeOf(app(element('outer-panel', view([element('info-panel')], { main: slot }))))).toEqual([['app', [['outer-panel', [['info-panel', []]]]]]]);
  });

  it('finds a slot in default content, in an if and in a routed view, each once', () => {
    const nested = element('nest-panel', view([], { main: slotOf(view([element('outer-text')], { deep: slotOf(view([helpText()])) })) }));
    const inIf = element('if-panel', view([lifted([view([], { main: slotOf(view([helpText()])) })])]));
    const layout = element('shell-layout', view([], { side: slotOf(view([helpText()])), main: slotOf() }));
    layout.view.controller = layout;
    const page = element('home-page', view([], { main: slotOf(view([element('page-text')])) }));
    page.view.controller = page;
    layout.view.children = [page.view];
    const routerView = { ...element('router-view'), view: null, container: { viewSlot: { children: [layout.view] } } };
    expect(treeOf(app(nested, inIf, routerView))).toEqual([['app', [
      ['nest-panel', [['outer-text', []], ['help-text', []]]],
      ['if-panel', [['if', [['help-text', []]]]]],
      ['router-view', [['shell-layout', [['help-text', []], ['home-page', [['page-text', []]]]]]]],
    ]]]);
  });

  it('marks the default content in a cached if as inactive', () => {
    const kept = view([element('user-card')], { main: slotOf(view([helpText()])) });
    expect(treeOf(app(lifted([], { showing: false, view: kept })), true)).toEqual([['app', [['if', [['user-card (inactive)', []], ['help-text (inactive)', []]]]]]]);
  });

  describe('bindings', () => {
    let own: Fake, inSlot: Fake, intoChild: Fake, intoPanel: Fake, panel: Fake, help: Fake, root: Fake;
    beforeEach(() => {
      [own, inSlot, intoChild, intoPanel] = [{}, {}, {}, {}];
      help = helpText(intoChild);
      panel = element('info-panel', view([], { main: slotOf(view([help], {}, [inSlot])) }, [own]), [{ binding: intoPanel }]);
      root = app(panel);
    });

    it('belong to the component with the slot; its own keep their owner', () => {
      const owners = v1BindingOwners([root]);
      expect([intoPanel, own, inSlot, intoChild].map((binding) => componentName(owners.get(binding)))).toEqual(['app', 'info-panel', 'info-panel', 'info-panel']);
      expect(owners.size).toBe(4);
    });

    it('are found once with the view they sit in', () => {
      const owners = createV1BindingOwners();
      expect(owners.index([root])).toHaveLength(4);
      expect([intoPanel, own, inSlot, intoChild].map((binding) => componentName(owners.holderOf(binding)?.owner))).toEqual(['app', 'info-panel', 'info-panel', 'info-panel']);
      expect(owners.holderOf(inSlot)!.view === panel.view.slots.main.contentView).toBe(true);
      expect(owners.holderOf(intoChild)!.child === help).toBe(true);
    });

    it('count once in Memory, with the components', () => {
      const counts = createMemory({ records: () => [recordOf(root)], win: window as any }).getMemoryCounts();
      expect(counts).toMatchObject({ components: 3, views: 1, bindings: 2, componentNames: { app: 1, 'info-panel': 1, 'help-text': 1 } });
    });

    it('count once in Resources, used by the component with the slot', () => {
      const elements = Object.fromEntries([panel, help].map((c) => [c.behavior.elementName, Object.assign(c.behavior, { target: class {} })]));
      const resources = createResources({ getAppRecords: () => [recordOf(root, { elements, attributes: {}, valueConverters: {}, bindingBehaviors: {} })], getInstanceId: getId });
      const list = resources.listResources();
      if ('error' in list) throw new Error(list.error);
      const row = list.rows.find(({ name }) => name === 'help-text')!;
      expect(row.rendered).toBe(1);
      expect((resources.getResourceUsage(row.key) as ResourceUsage).components.map(({ name, count }) => [name, count])).toEqual([['info-panel', 1]]);
    });
  });

  describe('bindings in a routed layout and its page', () => {
    let inLayout: Fake, intoHelp: Fake, inPage: Fake, intoText: Fake, help: Fake, text: Fake, layout: Fake, page: Fake, root: Fake;
    const names = ['shell-layout', 'shell-layout', 'home-page', 'home-page'];
    const all = () => [inLayout, intoHelp, inPage, intoText];
    beforeEach(() => {
      [inLayout, intoHelp, inPage, intoText] = [{}, {}, {}, {}];
      help = helpText(intoHelp);
      text = element('page-text', view(), [{ binding: intoText }]);
      layout = element('shell-layout', view([], { side: slotOf(view([help], {}, [inLayout])), main: slotOf() }));
      page = element('home-page', view([], { main: slotOf(view([text], {}, [inPage])) }));
      layout.view.controller = layout;
      page.view.controller = page;
      layout.view.children = [page.view];
      root = app({ ...element('router-view'), view: null, container: { viewSlot: { children: [layout.view] } } });
    });

    it('belong to the layout or the page, not to what rendered it', () => {
      const owners = v1BindingOwners([root]);
      expect(all().map((binding) => componentName(owners.get(binding)))).toEqual(names);
    });

    it('are found once with the view they sit in', () => {
      const owners = createV1BindingOwners();
      expect(owners.index([root])).toHaveLength(4);
      expect(all().map((binding) => componentName(owners.holderOf(binding)?.owner))).toEqual(names);
      expect(owners.holderOf(inLayout)!.view === layout.view.slots.side.contentView).toBe(true);
      expect(owners.holderOf(inPage)!.view === page.view.slots.main.contentView).toBe(true);
    });

    it('count once in Memory', () => {
      expect(createMemory({ records: () => [recordOf(root)], win: window as any }).getMemoryCounts()).toMatchObject({ components: 6, views: 2, bindings: 2 });
    });

    it('make Resources name the component with the slot, for elements and value converters', () => {
      inLayout.sourceExpression = { expression: { name: 'title', ancestor: 0 }, name: 'upper', args: [] };
      const elements = Object.fromEntries([layout, page, help, text].map((c) => [c.behavior.elementName, Object.assign(c.behavior, { target: class {} })]));
      const resources = createResources({ getAppRecords: () => [recordOf(root, { elements, attributes: {}, valueConverters: { upper: {} }, bindingBehaviors: {} })], getInstanceId: getId });
      const list = resources.listResources();
      if ('error' in list) throw new Error(list.error);
      const usedBy = (resource: string) => (resources.getResourceUsage(list.rows.find(({ name }) => name === resource)!.key) as ResourceUsage).components.map(({ name, count }) => [name, count]);
      expect([usedBy('help-text'), usedBy('page-text'), usedBy('upper')]).toEqual([[['shell-layout', 1]], [['home-page', 1]], [['shell-layout', 1]]]);
    });
  });

  // aurelia-templating-router: a layout view from the cache of view-cache keeps its earlier pages among its children, unbound; the router adds the new page as the last one
  describe('pages that a cached layout keeps', () => {
    let into: Fake[], pages: Fake[], layout: Fake, root: Fake;
    const page = (name: string, isBound: boolean, binding: Fake) => {
      const own = element(name, Object.assign(view([element('user-card', view(), [{ binding }])]), { isBound }));
      own.view.controller = own;
      return Object.assign(own, { isBound });
    };
    beforeEach(() => {
      into = [{}, {}, {}];
      pages = [page('home-page', false, into[0]), page('home-page', false, into[1]), page('user-page', true, into[2])];
      layout = element('shell-layout');
      layout.view.controller = layout;
      layout.view.children = pages.map((own) => own.view);
      root = app({ ...element('router-view'), view: null, container: { viewSlot: { children: [layout.view] } } });
    });
    const below = (...names: string[]) => [['app', [['router-view', [['shell-layout', names.map((name) => [name, [['user-card', []]]])]]]]]];

    it('are no rows; only the page that is shown is', () => {
      expect(treeOf(root)).toEqual(below('user-page'));
    });

    it('keep the page that is not bound yet, or stands in a cached if with its layout', () => {
      Object.assign(pages[2], { isBound: false }).view.isBound = false;
      expect(treeOf(root)).toEqual(below('user-page'));
    });

    it('do not hide pages of views without isBound', () => {
      for (const own of pages) delete own.view.isBound;
      expect(treeOf(root)).toEqual(below('home-page', 'home-page', 'user-page'));
    });

    it('own no bindings, and Memory and Resources leave them out', () => {
      expect(into.map((binding) => componentName(v1BindingOwners([root]).get(binding)))).toEqual(['', '', 'user-page']);
      expect(createV1BindingOwners().index([root])).toHaveLength(1);
      expect(createMemory({ records: () => [recordOf(root)], win: window as any }).getMemoryCounts()).toMatchObject({ componentNames: { app: 1, 'router-view': 1, 'shell-layout': 1, 'user-page': 1, 'user-card': 1 } });
      const { behavior } = pages[2].view.controllers[0];
      for (const own of pages) Object.assign(own.view.controllers[0], { behavior: Object.assign(behavior, { target: class {} }) });
      const list = createResources({ getAppRecords: () => [recordOf(root, { elements: { 'user-card': behavior }, attributes: {}, valueConverters: {}, bindingBehaviors: {} })], getInstanceId: getId }).listResources();
      if ('error' in list) throw new Error(list.error);
      expect(list.rows.find(({ name }) => name === 'user-card')!.rendered).toBe(1);
    });
  });

  it('does not cut the outline of an if whose view goes on after the slot', () => {
    const box = document.createElement('div');
    box.innerHTML = '<p></p><i></i><b></b>';
    document.body.append(box);
    const [first, inSlot, last] = [...box.children];
    const shown = Object.assign(view([], { main: slotOf(Object.assign(view(), { firstChild: inSlot, lastChild: inSlot })) }), { firstChild: first, lastChild: last });
    const [start, end] = [spyOn(Range.prototype, 'setStartBefore'), spyOn(Range.prototype, 'setEndAfter')];
    controllerRect(lifted([shown]));
    expect([start.mock.calls[0][0] === first, end.mock.calls[0][0] === last]).toEqual([true, true]);
    start.mockRestore();
    end.mockRestore();
    box.remove();
  });

  it('answers an Elements selection as before: the component, or the one around an element', () => {
    const [host, text, button, child] = ['info-panel', 'p', 'button', 'help-text'].map((tag) => document.createElement(tag));
    host.append(text, button, child);
    const help = Object.assign(helpText(), { container: { element: child } });
    const content = Object.assign(view([help]), { firstChild: button, lastChild: child });
    const title = { sourceExpression: { name: 'go', args: [], ancestor: 0 }, target: text, targetEvent: 'click' };
    const panel = element('info-panel', Object.assign(view([], { main: slotOf(content) }, [title]), { firstChild: text, lastChild: child }));
    panel.container.element = host;
    (host as any).au = { controller: panel, 'info-panel': panel };
    (child as any).au = { controller: help, 'help-text': help };
    const root = app(panel);
    const appHost = document.createElement('div');
    (appHost as any).aurelia = { root, container: { _resolvers: new Map() } };
    appHost.append(host);
    document.body.append(appHost);
    const hook = install({}).hooks as any;
    const name = (node: Element) => hook.getCustomElementInfo(node, false)?.customElementInfo?.name ?? null;
    expect([host, child, text, button].map(name)).toEqual(['info-panel', 'help-text', 'info-panel', 'info-panel']);
    expect(hook.bindingsOn(text, host)).toHaveLength(1);
    appHost.remove();
  });
});
