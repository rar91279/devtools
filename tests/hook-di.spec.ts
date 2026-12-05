import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { resolverMap, getByName, listRegistrations, resolverInstance, protoOf } from '@/hook/di';
import { install } from '@/hook/install';

function iface(friendlyName: string) {
  return { $isInterface: true, friendlyName, toString: () => `InterfaceSymbol<${friendlyName}>` };
}

const IContainer = iface('IContainer');
const IEventAggregator = iface('IEventAggregator');

function resolver(state: unknown) {
  return { $isResolver: true, _state: state };
}

function fakeContainer(entries: Array<[unknown, unknown]>, parent: any = null, mapProp = '_resolvers') {
  const c: any = { parent, root: null };
  const map = new Map<unknown, any>([[IContainer, resolver(c)]]);
  for (const [key, value] of entries) map.set(key, resolver(value));
  c[mapProp] = map;
  c.get = (key: unknown) => map.get(key)?._state;
  c.has = (key: unknown) => map.has(key);
  c.root = parent ? parent.root : c;
  return c;
}

describe('hook di helpers', () => {
  it('finds an interface by friendlyName in the root container', () => {
    const ea = { kind: 'ea' };
    const root = fakeContainer([[IEventAggregator, ea]]);
    expect(getByName(root, 'IEventAggregator')).toBe(ea);
  });

  it('finds an interface in an ancestor through parent', () => {
    const ea = { kind: 'ea' };
    const root = fakeContainer([[IEventAggregator, ea]]);
    const child = fakeContainer([], root);
    expect(getByName(child, 'IEventAggregator')).toBe(ea);
  });

  it('matches a class key by name', () => {
    class Store {}
    const store = new Store();
    const root = fakeContainer([[Store, store]]);
    expect(getByName(root, 'Store')).toBe(store);
  });

  it('returns undefined for an unknown name without throwing', () => {
    const root = fakeContainer([[IEventAggregator, {}]]);
    expect(getByName(root, 'INope')).toBeUndefined();
    expect(getByName(null, 'INope')).toBeUndefined();
  });

  it('locates a mangled map behind a non-empty disposable map', () => {
    const disposableKey = iface('IDisposable');
    const c: any = { parent: null };
    c.d = new Map([[disposableKey, resolver({})]]);
    c.u = new Map<unknown, any>([
      [IContainer, resolver(c)],
      [IEventAggregator, resolver({ kind: 'ea' })],
    ]);
    c.get = (key: unknown) => c.u.get(key)?._state;

    expect(resolverMap(c)).toBe(c.u);
    expect(listRegistrations(c).map((r) => r.key)).toEqual([IContainer, IEventAggregator]);
    expect(getByName(c, 'IEventAggregator')).toEqual({ kind: 'ea' });
  });

  it('returns no registration map when none qualifies', () => {
    const c = { parent: null, other: new Map([['x', 1]]) };
    expect(resolverMap(c)).toBeUndefined();
    expect(listRegistrations(c)).toEqual([]);
  });

  it('reads a cached singleton through _state', () => {
    const instance = { cached: true };
    expect(resolverInstance(resolver(instance))).toBe(instance);
  });

  it('finds a prototype by constructor name', () => {
    class Base {}
    class Router extends Base {}
    const router = new Router();
    expect(protoOf(router, 'Base')).toBe(Base.prototype);
    expect(protoOf(router, 'Missing')).toBeUndefined();
  });
});

describe('enhanced DI unavailable reason', () => {
  let hooks: ReturnType<typeof install>['hooks'];

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  function mountV2(name: string, container: any) {
    const el = document.createElement(name);
    const controller: any = {
      definition: { name, key: `au:resource:custom-element:${name}`, Type: class {} },
      viewModel: {},
      host: el,
      container,
    };
    (el as any).$au = { 'au:resource:custom-element': controller };
    document.body.appendChild(el);
    return controller;
  }

  it('has no reason when the registration map is found', () => {
    mountV2('my-app', fakeContainer([[IEventAggregator, {}]]));
    const di = hooks.getEnhancedDISnapshot('my-app') as any;
    expect(di.unavailableReason).toBeUndefined();
    expect(di.dependencies).toEqual([]);
    expect(di.containerHierarchy.current.registrationCount).toBeGreaterThan(0);
    expect(di.availableServices.map((s: any) => s.name)).toContain('IEventAggregator');
  });

  it('gives owned ancestor containers and the root the id of their owner component', () => {
    const root = fakeContainer([]);
    const middle = fakeContainer([], root);
    const plain = fakeContainer([], middle);
    const own = fakeContainer([], plain);
    const app = mountV2('my-app', middle);
    const synthetic: any = { vmKind: 'synthetic', container: plain, parent: app };
    const child = mountV2('child-el', own);
    child.parent = synthetic;
    const { current, ancestors } = (hooks.getEnhancedDISnapshot(child.host.localName) as any).containerHierarchy;
    const ownerTag = (info: any) => info.ownerId && (hooks.getComponentHost(info.ownerId) as Element | null)?.localName;
    expect(current.ownerId).toBeUndefined();
    expect(ancestors.map(ownerTag)).toEqual([undefined, 'my-app', 'my-app']);
  });

  it('reports build when no registration map exists', () => {
    mountV2('my-app', { parent: null, get: () => undefined });
    expect((hooks.getEnhancedDISnapshot('my-app') as any).unavailableReason).toBe('build');
  });

  it('reports v1 for an Aurelia 1 controller', () => {
    const el = document.createElement('div');
    (el as any).au = { controller: { behavior: { elementName: 'v1-thing' }, viewModel: {} } };
    document.body.appendChild(el);
    expect((hooks.getEnhancedDISnapshot('v1-thing') as any).unavailableReason).toBe('v1');
  });

  it('returns an error object when reading throws', () => {
    const container: any = { parent: null };
    Object.defineProperty(container, 'boom', { enumerable: true, get() { throw new Error('kaboom'); } });
    mountV2('my-app', container);
    expect(hooks.getEnhancedDISnapshot('my-app')).toEqual({ error: 'kaboom' });
  });
});
