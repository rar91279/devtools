import { describe, it, expect } from 'bun:test';
import type { AppRecord } from '@/hook/apps';
import { v1ComponentType, v1Records, v1Roots, wrapV1RouteViewModels } from '@/hook/v1';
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
