import { describe, it, expect } from 'bun:test';
import type { AppRecord } from '@/hook/apps';
import { componentName, eventAggregatorOf, v1ComponentType, v1Places, v1Records, v1Roots, wrapV1RouteViewModels } from '@/hook/v1';
import { createPatches } from '@/hook/vm-hooks';

describe('v1ComponentType', () => {
  class Counter {}
  it('reads behavior.target, else the view-model class, else nothing', () => {
    expect(v1ComponentType({ behavior: { target: Counter }, viewModel: {} })).toBe(Counter);
    expect(v1ComponentType({ behavior: {}, viewModel: new Counter() })).toBe(Counter);
    expect(v1ComponentType({ behavior: {}, viewModel: {} })).toBeNull();
    expect(v1ComponentType({ behavior: { target: 'x' }, viewModel: Object.create(null) })).toBeNull();
    expect(v1ComponentType(null)).toBeNull();
  });
});

describe('v1Roots', () => {
  it('keeps only Aurelia 1 records whose root is a controller', () => {
    const root = { behavior: {}, viewModel: {} };
    const complete = { version: 1, aurelia: { root } };
    const records = [
      { version: 2, aurelia: { root: { behavior: {} } } },
      { version: 1, aurelia: {} },
      { version: 1, aurelia: { root: { viewModel: {} } } },
      complete,
    ] as unknown as AppRecord[];
    expect(v1Records(records).map((record) => records.indexOf(record))).toEqual([3]);
    expect(v1Roots(records).length).toBe(1);
    expect(v1Roots(records)[0] === root).toBe(true);
  });

  it('lists what the open dialogs of an app show after its root', () => {
    const dialog = { behavior: {}, viewModel: {} };
    const service = { controllers: [{ controller: dialog }], open() {}, hasOpenDialog: true };
    const root = { behavior: {}, viewModel: {}, container: { _resolvers: new Map([['dialogs', { strategy: 0, state: service }]]) } };
    const roots = v1Roots([{ version: 1, aurelia: { root } }] as unknown as AppRecord[]);
    expect([roots.length, roots[0] === root, roots[1] === dialog]).toEqual([2, true, true]);
  });
});

describe('a key registered twice', () => {
  const aggregator = () => ({ publish() {}, subscribe() {}, eventLookup: {}, messageHandlers: [] });
  const found = (state: unknown[]) => eventAggregatorOf({ version: 1, container: { _resolvers: new Map([['ea', { strategy: 4, state }]]) }, aurelia: {} } as unknown as AppRecord, () => undefined);

  it('gives the first entry, as the container does', () => {
    const first = aggregator();
    expect(found([{ strategy: 0, state: first }, { strategy: 0, state: aggregator() }]) === first).toBe(true);
  });

  it('creates nothing when the first entry was never asked for', () => {
    let created = 0;
    class EventAggregator {
      constructor() {
        created++;
      }
    }
    const entry = { strategy: 1, state: EventAggregator };
    expect([found([entry, { strategy: 0, state: aggregator() }]) ?? null, created, entry.strategy]).toEqual([null, 0, 1]);
  });
});

describe('componentName', () => {
  const composed = (Type: new () => object) => componentName({ behavior: { elementName: 'dynamic-element', target: Type }, viewModel: new Type() });
  it('names a composed class after itself, unless a minifier left one or two letters', () => {
    class EditOrder {}
    class A {}
    class Ab {}
    expect([composed(EditOrder), composed(A), composed(Ab)]).toEqual(['edit-order', 'dynamic-element', 'dynamic-element']);
    expect(componentName({ behavior: { elementName: 'user-card', target: EditOrder } })).toBe('user-card');
    expect(componentName(undefined)).toBe('');
  });
});

describe('v1Places', () => {
  const component = (name: string, nodes: Node[], extra: object = {}) => ({ behavior: { elementName: name }, viewModel: {}, container: {}, view: { firstChild: nodes[0], lastChild: nodes.at(-1), controllers: [], children: [], ...extra } }) as any;

  it('finds a containerless component by any node of its view, and nothing for others', () => {
    const [before, one, two, after] = ['b', 'i', 'i', 'b'].map((tag) => document.createElement(tag));
    document.createElement('div').append(before, one, two, after);
    const note = component('plain-note', [one, two]);
    const place = v1Places([note]);
    expect([place(one) === note, place(two) === note, place(before) ?? null, place(after) ?? null]).toEqual([true, true, null, null]);
  });

  it('finds a component that stands in the slot of another one by its bindings', () => {
    const [box, span, input] = ['div', 'span', 'input'].map((tag) => document.createElement(tag));
    const [inner, top] = [document.createTextNode('a'), document.createTextNode('b')];
    span.append(inner);
    box.append(span, input, top);
    (top as any).auAssignedSlot = {};
    const lost = [document.createTextNode(''), document.createTextNode('')];
    const note = component('plain-note', lost, { bindings: [inner, input, top, null].map((target) => ({ target })) });
    const place = v1Places([note]);
    expect([place(span) === note, place(input) === note, place(box) ?? null]).toEqual([true, true, null]);
  });

  it('gives what stands in the slot of a layout to the page, not to the layout', () => {
    const [title, section] = ['p', 'section'].map((tag) => document.createElement(tag));
    document.createElement('div').append(title, section);
    // the ends of the page's view stayed behind when its section moved into the slot
    const page = component('home-page', [document.createTextNode(''), document.createTextNode('')]);
    page.view.controller = page;
    const layout = component('layout', [title, section], { children: [page.view] });
    (section as any).auAssignedSlot = { ownerView: layout.view };
    const place = v1Places([layout]);
    expect([place(title) === layout, place(section) === page]).toEqual([true, true]);
  });

  it('gives what stands in the slot of a cached layout to the page that is shown, not to the one before', () => {
    const [title, section] = ['p', 'section'].map((tag) => document.createElement(tag));
    document.createElement('div').append(title, section);
    const page = (name: string, isBound: boolean) => {
      const own = component(name, [document.createTextNode(''), document.createTextNode('')], { isBound });
      return Object.assign(own.view, { controller: own });
    };
    const [before, shown] = [page('home-page', false), page('user-page', true)];
    const layout = component('layout', [title, section], { children: [before, shown] });
    (section as any).auAssignedSlot = { ownerView: layout.view };
    const place = v1Places([layout]);
    expect([componentName(place(title)), componentName(place(section))]).toEqual(['layout', 'user-page']);
  });
});

describe('wrapV1RouteViewModels', () => {
  function setup(ensure: (context: any) => any) {
    class CompositionEngine {
      ensureViewModel(context: any) {
        return ensure(context);
      }
      createController() {}
    }
    const original = CompositionEngine.prototype.ensureViewModel;
    const root = { container: { parent: null, _resolvers: new Map([[CompositionEngine, { strategy: 0, state: new CompositionEngine() }]]) } };
    const seen: Array<[object, string]> = [];
    const patches = createPatches();
    wrapV1RouteViewModels(patches, root.container, (viewModel, name) => seen.push([viewModel, name]));
    return { engine: new CompositionEngine(), seen, patches, original, CompositionEngine };
  }
  class UserDetail {}

  it('reports the view model and its element name for a sync result', () => {
    const s = setup((context) => context);
    const vm = new UserDetail();
    const context = { viewModel: vm, viewModelResource: { metadata: { elementName: 'user-page' } } };
    expect(s.engine.ensureViewModel(context) === context).toBe(true);
    expect(s.seen.map(([v, name]) => [v === vm, name])).toEqual([[true, 'user-page']]);
  });

  it('names a composed class without a name of its own as the tree does', () => {
    const s = setup((context) => context);
    s.engine.ensureViewModel({ viewModel: new UserDetail(), viewModelResource: { metadata: { elementName: 'dynamic-element' } } });
    expect(s.seen.map(([, name]) => name)).toEqual(['user-detail']);
  });

  it('reports the class name in kebab case once a promise resolves', async () => {
    const s = setup(async (context) => ({ ...context, viewModel: new UserDetail() }));
    await s.engine.ensureViewModel({ viewModel: './user-detail' });
    expect(s.seen.map(([, name]) => name)).toEqual(['user-detail']);
  });

  it('passes errors and rejections through unchanged and reports nothing', async () => {
    const error = new Error('no module');
    const sync = setup(() => {
      throw error;
    });
    expect(() => sync.engine.ensureViewModel({})).toThrow(error);
    const rejected = setup(() => Promise.reject(error));
    await expect(rejected.engine.ensureViewModel({})).rejects.toBe(error);
    expect([sync.seen.length, rejected.seen.length]).toEqual([0, 0]);
  });

  it('keeps the page result when the callback throws, and restore puts back ensureViewModel', () => {
    const s = setup((context) => context);
    const patches = createPatches();
    const root = { container: { parent: null, _resolvers: new Map([[s.CompositionEngine, { strategy: 0, state: s.engine }]]) } };
    s.patches.restore();
    wrapV1RouteViewModels(patches, root.container, () => {
      throw new Error('ours');
    });
    const context = { viewModel: new UserDetail() };
    expect(s.engine.ensureViewModel(context) === context).toBe(true);
    patches.restore();
    expect(s.CompositionEngine.prototype.ensureViewModel === s.original).toBe(true);
  });
});
