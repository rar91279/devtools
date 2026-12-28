import { describe, it, expect, spyOn } from 'bun:test';
import { FRAMEWORK_NAMES } from '@/hook/framework-names';
import { createServices } from '@/hook/services';
import { listRegistrations, resolverInstance } from '@/hook/di';
import { walkControllers } from '@/hook/tree';
import type { AppRecord } from '@/hook/apps';

const iface = (friendlyName: string) => Object.assign(function Interface() {}, { $isInterface: true, friendlyName });
const IContainer = iface('IContainer');
const IEventAggregator = iface('IEventAggregator');
const IAppConfig = iface('IAppConfig');
const INode = iface('INode');
const IController = iface('IController');
const IPlatform = iface('IPlatform');
const IAuth = iface('IAuth');

// Stands in for Aurelia's Resolver after production mangling: class name and private fields renamed, _state reserved
class Be {
  _resolving = false;
  constructor(strategy: number, public _state: unknown, extra: Record<string, unknown> = {}, mangled = false) {
    Object.assign(this, mangled ? { $: strategy } : { _strategy: strategy }, extra);
  }
  get $isResolver() {
    return true;
  }
}
const resolver = (strategy: number, state: unknown, extra?: Record<string, unknown>) => new Be(strategy, state, extra);
const mangled = (strategy: number, state: unknown, extra?: Record<string, unknown>) => new Be(strategy, state, extra, true);

class InstanceProvider {
  $isResolver = true;
  _instance = {};
}

class AuthService {
  loggedIn = false;
}
class ApiClient {}
class ScopedCounter {}

function container(entries: Array<[unknown, unknown]>, parent: any = null) {
  const c: any = { parent };
  c.u = new Map<unknown, unknown>([[IContainer, { $isResolver: true }], ...entries]);
  return c;
}

let constructed = 0;
const countingFactory = { Type: AuthService, construct: () => (constructed++, new AuthService()) };

function element(name: string, own: any, children: any[] = [], parentContainer?: any) {
  const c: any = { vmKind: 'customElement', definition: { name }, container: own, children, isActive: true, parent: null };
  for (const child of children) child.parent = c;
  if (parentContainer && own) own.parent = parentContainer;
  return c;
}

function setup(records: (ids: Map<any, string>) => AppRecord[]) {
  const ids = new Map<any, string>();
  let next = 0;
  const getInstanceId = (c: any) => ids.get(c) ?? (ids.set(c, `aui-${++next}`), ids.get(c)!);
  const recs = records(ids);
  const services = createServices({
    getAppRecords: () => recs,
    walkControllers,
    getInstanceId,
    getControllerByInstanceId: (id: string) => [...ids].find(([, v]) => v === id)?.[0] ?? null,
    toProperties: ({ viewModel: value }) => Object.keys(value).map((name) => ({ name, value: value[name], type: typeof value[name] })),
    di: { listRegistrations, resolverInstance },
  });
  return { services, getInstanceId, records: recs };
}

const record = (root: any, controller: any = null, version: 1 | 2 = 2): AppRecord =>
  ({ aurelia: { root: { controller } }, container: root, host: null, version }) as AppRecord;

describe('framework name list', () => {
  it('covers Aurelia interfaces and classes and nothing from the app', () => {
    for (const name of ['IEventAggregator', 'IRouter', 'IContainer', 'EventAggregator']) expect(FRAMEWORK_NAMES.has(name)).toBe(true);
    expect(FRAMEWORK_NAMES.has('AuthService')).toBe(false);
  });

  it('is sorted without duplicates', () => {
    const names = [...FRAMEWORK_NAMES];
    expect(names).toEqual([...new Set(names)].sort());
  });
});

describe('services: registration rows', () => {
  const root = container([
    [AuthService, resolver(1, AuthService)],
    [ApiClient, resolver(2, ApiClient)],
    [IAppConfig, resolver(0, { apiUrl: '/api' })],
    [IEventAggregator, resolver(1, class EventAggregator {})],
    ['au:resource:custom-element:counter', resolver(2, class Counter {})],
    ['au:annotation:x', resolver(0, 1)],
    [Symbol('token'), resolver(0, 'x')],
  ]);
  const { services } = setup(() => [record(root)]);
  const rows = () => services.listRegistrations('root:0') as any[];
  const row = (name: string) => rows().find((r) => r.name === name);

  it('names keys and their kinds', () => {
    expect(row('AuthService')).toMatchObject({ keyKind: 'class', lifetime: 'singleton', origin: 'app' });
    expect(row('ApiClient')).toMatchObject({ keyKind: 'class', lifetime: 'transient' });
    expect(row('IAppConfig')).toMatchObject({ keyKind: 'interface', lifetime: 'instance' });
    expect(row('au:resource:custom-element:counter')).toMatchObject({ keyKind: 'string' });
    expect(row('token')).toMatchObject({ keyKind: 'other' });
  });

  it('marks instance registrations of plain values as having no class', () => {
    expect(row('IAppConfig').noClass).toBe(true);
    expect(row('token').noClass).toBe(true);
    expect(row('AuthService').noClass).toBeUndefined();
  });

  it('names keys without a readable name after what they resolve to', () => {
    class Clock {}
    const c = container([
      [{}, resolver(0, new Clock())],
      [{}, resolver(3, function createClock() {})],
      [Symbol(), resolver(0, 1)],
    ]);
    const { services: s } = setup(() => [record(c)]);
    expect((s.listRegistrations('root:0') as any[]).slice(1).map((r) => r.name)).toEqual(['instance of Clock', 'callback createClock', 'Symbol()']);
  });

  it('classifies origins', () => {
    expect(row('IEventAggregator')!.origin).toBe('framework');
    expect(row('au:resource:custom-element:counter')!.origin).toBe('resource');
    expect(row('au:annotation:x')!.origin).toBe('framework');
    expect(row('AuthService')!.origin).toBe('app');
  });

  it('classifies a class aliased to a resource key as a resource', () => {
    class Counter {}
    const c = container([[Counter, resolver(5, 'au:resource:custom-element:counter')]]);
    const { services: s } = setup(() => [record(c)]);
    expect((s.listRegistrations('root:0') as any[])[1]).toMatchObject({ name: 'Counter', origin: 'resource', lifetime: 'alias' });
  });

  it('gives minified classes the origin of the framework or resource key aliasing them', () => {
    class Kf {}
    class Gf {}
    const c = container([
      ['au:resource:binding-behavior:debounce', resolver(5, Kf)],
      [Kf, resolver(1, Kf)],
      [iface('ITemplateCompiler'), resolver(5, Gf)],
      [Gf, resolver(1, Gf)],
    ]);
    const { services: s } = setup(() => [record(c)]);
    const origins = (s.listRegistrations('root:0') as any[]).map((r) => [r.name, r.origin]);
    expect(origins).toContainEqual(['Kf', 'resource']);
    expect(origins).toContainEqual(['Gf', 'framework']);
  });

  it('gives classes the origin of the framework row they implement or share an instance with', () => {
    class Cl {}
    class Do {}
    const aurelia = new Do();
    const c = container([
      [iface('IAttributeParser'), resolver(1, Cl)],
      [Cl, resolver(1, Cl)],
      [iface('IAurelia'), resolver(0, aurelia)],
      [Do, resolver(0, aurelia)],
      [AuthService, resolver(1, AuthService)],
    ]);
    const { services: s } = setup(() => [record(c)]);
    const origins = Object.fromEntries((s.listRegistrations('root:0') as any[]).map((r) => [r.name, r.origin]));
    expect(origins).toMatchObject({ Cl: 'framework', Do: 'framework', AuthService: 'app' });
  });

  it('names an unnamed interface after the class it resolves to and counts it as framework', () => {
    class ModuleLoader {}
    class pv {}
    const c = container([
      [iface('(anonymous)'), resolver(1, ModuleLoader)],
      [iface('(anonymous)'), resolver(0, new pv())],
      [iface('(anonymous)'), resolver(1, AuthService)],
    ]);
    const { services: s } = setup(() => [record(c)]);
    const rows = (s.listRegistrations('root:0') as any[]).slice(1).map((r) => [r.name, r.origin, r.minified ?? false]);
    expect(rows).toEqual([['ModuleLoader', 'framework', false], ['pv', 'framework', true], ['AuthService', 'app', false]]);
  });

  it('flags minified class names and prefers a resource definition name', () => {
    class aa {}
    class Wp {
      static $au = { type: 'binding-behavior', name: 'debounce' };
    }
    class Bf {}
    const c = container([
      [aa, resolver(1, aa)],
      ['au:resource:binding-behavior:debounce', resolver(5, Wp)],
      [Wp, resolver(1, Wp)],
      [iface('IExpressionParser'), resolver(5, Bf)],
      [Bf, resolver(1, Bf)],
    ]);
    const { services: s } = setup(() => [record(c)]);
    const rows = (s.listRegistrations('root:0') as any[]).slice(1).map((r) => [r.name, r.minified ?? false, r.aliasOf ?? '']);
    expect(rows).toEqual([
      ['aa', true, ''],
      ['au:resource:binding-behavior:debounce', false, 'debounce'],
      ['debounce', false, ''],
      ['IExpressionParser', false, 'Bf (minified)'],
      ['Bf', true, ''],
    ]);
  });

  it('gives a class the origin of the framework array it is an item of', () => {
    class tc {}
    const c = container([
      [iface('IAttributePattern'), resolver(4, [resolver(1, tc)])],
      [tc, resolver(1, tc)],
      [iface('IRenderer'), resolver(4, [resolver(0, new tc())])],
    ]);
    const { services: s } = setup(() => [record(c)]);
    expect((s.listRegistrations('root:0') as any[]).find((r) => r.name === 'tc').origin).toBe('framework');
  });

  it('treats non-Resolver registrations such as InstanceProvider as framework', () => {
    class Counter {}
    const c = container([[Counter, new InstanceProvider()], [HTMLElement, new InstanceProvider()]]);
    const { services: s } = setup(() => [record(c)]);
    expect((s.listRegistrations('root:0') as any[]).map((r) => r.origin)).toEqual(['framework', 'framework', 'framework']);
  });

  it('lists a newInstanceForScope registration as an instance with its state', () => {
    // Shaped like the kernel's InstanceProvider after production mangling
    class Ra {
      constructor(public I: string, public A: unknown = null) {}
      get friendlyName() { return this.I; }
      get $isResolver() { return true; }
      prepare(instance: unknown) { this.A = instance; }
      resolve() { if (this.A == null) throw new Error('AUR0013'); return this.A; }
    }
    const ILogger = iface('IScopedLogger');
    Object.assign(ILogger, { toString: () => 'InterfaceSymbol<IScopedLogger>' });
    const c = container([[ILogger, new Ra(String(ILogger), { lines: 2 })], [IController, new Ra('IController', {})], [iface('IAppRoot'), new Ra('IAppRoot')]]);
    const { services: s } = setup(() => [record(c)]);
    const rows = s.listRegistrations('root:0') as any[];
    expect(rows.find((r) => r.name === 'IScopedLogger')).toMatchObject({ lifetime: 'instance', instantiated: true, origin: 'app' });
    expect(rows.find((r) => r.name === 'IController')).toMatchObject({ lifetime: 'instance', origin: 'framework' });
    expect(rows.find((r) => r.name === 'IAppRoot')).toMatchObject({ lifetime: 'instance', instantiated: false, origin: 'framework' });
    expect(s.getServiceState('root:0', 'IScopedLogger')).toEqual([{ name: 'lines', value: 2, type: 'number' }]);
  });

  it('suffixes duplicate names in map order', () => {
    const c = container([[iface('IDup'), resolver(0, 1)], [iface('IDup'), resolver(0, 2)], [iface('IDup'), resolver(0, 3)]]);
    const { services: s } = setup(() => [record(c)]);
    expect((s.listRegistrations('root:0') as any[]).map((r) => r.name)).toEqual(['IContainer', 'IDup', 'IDup#2', 'IDup#3']);
  });

  it('lists own registrations only', () => {
    const child = container([[ScopedCounter, resolver(1, ScopedCounter)]], root);
    const ce = element('service-scope', child);
    const { services: s, getInstanceId } = setup(() => [record(root, element('app', container([]), [ce], root))]);
    expect((s.listRegistrations(getInstanceId(ce)) as any[]).map((r) => r.name)).toEqual(['IContainer', 'ScopedCounter']);
  });

  it('returns container-not-found for an unknown id', () => {
    expect(services.listRegistrations('aui-999')).toEqual({ error: 'container-not-found' });
    expect(services.listRegistrations('root:7')).toEqual({ error: 'container-not-found' });
  });

  it('returns { error } when reading the map throws', () => {
    const c: any = { parent: null };
    Object.defineProperty(c, 'boom', { enumerable: true, get: () => { throw new Error('kaboom'); } });
    const { services: s } = setup(() => [record(c)]);
    expect(s.listRegistrations('root:0')).toEqual({ error: 'kaboom' });
  });
});

describe('services: lifetime and instantiation', () => {
  const lifetimes = ['instance', 'singleton', 'transient', 'callback', 'array', 'alias'];
  const stateFor = (s: number) => (s === 4 ? [{}, {}, {}] : s === 5 ? IAuth : s === 1 ? AuthService : {});

  for (const make of [resolver, mangled]) {
    it(`maps strategies 0..5 (${make === resolver ? '_strategy' : 'mangled'})`, () => {
      const c = container(lifetimes.map((_, s) => [iface(`IS${s}`), make(s, stateFor(s))]));
      const { services } = setup(() => [record(c)]);
      const rows = (services.listRegistrations('root:0') as any[]).slice(1);
      expect(rows.map((r) => r.lifetime)).toEqual(lifetimes);
      expect(rows.map((r) => r.instantiated)).toEqual([true, false, null, null, null, null]);
      expect(rows[4].count).toBe(3);
      expect(rows[5].aliasOf).toBe('IAuth');
    });
  }

  it('reports unknown for other resolver classes and ambiguous strategies', () => {
    const c = container([
      [INode, new InstanceProvider()],
      [IController, mangled(2, {}, { q: 3 })],
    ]);
    const { services } = setup(() => [record(c)]);
    const rows = (services.listRegistrations('root:0') as any[]).slice(1);
    expect(rows.map((r) => [r.lifetime, r.instantiated])).toEqual([['unknown', null], ['unknown', null]]);
  });

  it('reads a resolved singleton as singleton/instantiated and a registered instance as instance', () => {
    const c = container([
      [AuthService, mangled(0, new AuthService(), { c: countingFactory })],
      [IAppConfig, mangled(0, { apiUrl: '/api' }, { c: null })],
    ]);
    const { services } = setup(() => [record(c)]);
    const rows = (services.listRegistrations('root:0') as any[]).slice(1);
    expect(rows.map((r) => [r.lifetime, r.instantiated])).toEqual([['singleton', true], ['instance', true]]);
  });

  it('never constructs a service while listing or reading state', () => {
    constructed = 0;
    const c = container([[AuthService, resolver(1, AuthService, { _cachedFactory: null, factory: countingFactory })]]);
    (c as any).get = () => { throw new Error('container.get called'); };
    const { services } = setup(() => [record(c)]);
    services.listContainers();
    expect((services.listRegistrations('root:0') as any[])[1].instantiated).toBe(false);
    expect(services.getServiceState('root:0', 'AuthService')).toEqual({ error: 'not-instantiated' });
    expect(constructed).toBe(0);
  });
});

describe('services: containers', () => {
  const appRegs = () => container([[AuthService, resolver(1, AuthService)], [ApiClient, resolver(2, ApiClient)]]);

  it('lists roots per app, skipping records without a container but keeping the index', () => {
    const { services } = setup(() => [record(appRegs()), record(null, null, 1), record(appRegs())]);
    const list = services.listContainers() as any[];
    expect(list.map((c) => [c.containerId, c.label, c.parentId, c.componentId])).toEqual([
      ['root:0', 'Root container', null, null],
      ['root:2', 'Root container (app 3)', null, null],
    ]);
  });

  it('returns an empty list for an Aurelia 1 app that has no container yet', () => {
    const { services } = setup(() => [record(null, null, 1)]);
    expect(services.listContainers()).toEqual([]);
  });

  it('names own registrations per listed origin', () => {
    const c = container([
      [AuthService, resolver(1, AuthService)],
      [ApiClient, resolver(2, ApiClient)],
      ['au:resource:custom-element:counter', resolver(2, {})],
      [IEventAggregator, resolver(1, {})],
      [INode, new InstanceProvider()],
      [IController, new InstanceProvider()],
      [IPlatform, resolver(0, {})],
    ]);
    const { services } = setup(() => [record(c)]);
    const { ownNames } = (services.listContainers() as any[])[0];
    expect(Object.keys(ownNames)).toEqual(['app', 'framework']);
    expect(ownNames.app).toEqual(['AuthService', 'ApiClient']);
    expect(ownNames.framework).toHaveLength(5);
    expect(ownNames.framework).toContain('IEventAggregator');
  });

  it('lists component containers with app registrations, nested by ancestry', () => {
    const root = appRegs();
    const fwOnly = () => container([[INode, new InstanceProvider()], [IController, new InstanceProvider()]]);
    const b = element('inner-scope', container([[ScopedCounter, resolver(1, ScopedCounter)]]));
    const between = element('plain', fwOnly(), [b]);
    const a = element('outer-scope', container([[AuthService, resolver(1, AuthService)]]), [between]);
    const app = element('app', fwOnly(), [a]);
    const { services, getInstanceId } = setup(() => [record(root, app)]);
    const list = services.listContainers() as any[];
    expect(list.map((c) => [c.label, c.parentId])).toEqual([
      ['Root container', null],
      ['outer-scope', 'root:0'],
      ['inner-scope', getInstanceId(a)],
    ]);
    expect(list[2]).toMatchObject({ containerId: getInstanceId(b), componentId: getInstanceId(b) });
    expect(list.some((c) => c.label === 'plain' || c.label === 'app')).toBe(false);
  });

  it('does not list a component whose only resource is its own definition key', () => {
    const counter = element('counter', container([[INode, new InstanceProvider()], ['au:resource:custom-element:counter', resolver(1, {})]]));
    counter.definition.key = 'au:resource:custom-element:counter';
    const { services } = setup(() => [record(appRegs(), element('app', container([]), [counter]))]);
    expect((services.listContainers() as any[]).map((c) => c.label)).toEqual(['Root container']);
  });

  it('does not list a component that registers only local resources and points it at the nearest listed container', () => {
    const local = element('local-deps', container([[INode, new InstanceProvider()], ['au:resource:custom-element:x', resolver(2, {})]]));
    const { services, getInstanceId } = setup(() => [record(appRegs(), element('app', container([]), [local]))]);
    expect((services.listContainers() as any[]).map((c) => c.label)).toEqual(['Root container']);
    expect(services.findContainerId(getInstanceId(local))).toEqual({ containerId: 'root:0', own: false });
  });

  it('finds the own container or the nearest listed ancestor', () => {
    const root = appRegs();
    const leaf = element('leaf', container([[INode, new InstanceProvider()]]));
    const scope = element('service-scope', container([[ScopedCounter, resolver(1, ScopedCounter)]]), [leaf]);
    const other = element('other', container([[INode, new InstanceProvider()]]));
    const app = element('app', container([]), [scope, other]);
    const { services, getInstanceId } = setup(() => [record(root, app)]);
    expect(services.findContainerId(getInstanceId(scope))).toEqual({ containerId: getInstanceId(scope), own: true });
    expect(services.findContainerId(getInstanceId(leaf))).toEqual({ containerId: getInstanceId(scope), own: false });
    expect(services.findContainerId(getInstanceId(other))).toEqual({ containerId: 'root:0', own: false });
    expect(services.findContainerId('aui-999')).toEqual({ error: 'component-not-found' });
  });

  it('returns { error } when a container throws', () => {
    const c: any = { parent: null };
    Object.defineProperty(c, 'boom', { enumerable: true, get: () => { throw new Error('kaboom'); } });
    const { services } = setup(() => [record(c)]);
    expect(services.listContainers()).toEqual({ error: 'kaboom' });
  });
});

describe('services: a page that throws', () => {
  it('answers { error } from every read of a container', () => {
    const throws = (): never => { throw new Error('kaboom'); };
    const services = createServices({ getAppRecords: throws, getControllerByInstanceId: throws } as any);
    const answers = {
      listContainers: services.listContainers(),
      listRegistrations: services.listRegistrations('root:0'),
      getServiceState: services.getServiceState('root:0', 'A'),
      getServiceSource: services.getServiceSource('root:0', 'A'),
      getRegistrationConsumers: services.getRegistrationConsumers('root:0', 'A'),
      findContainerId: services.findContainerId('aui-1'),
    };
    for (const [name, answer] of Object.entries(answers)) expect({ name, answer }).toEqual({ name, answer: { error: 'kaboom' } });
  });
});

describe('services: state', () => {
  const auth = Object.assign(new AuthService(), { loggedIn: true });
  const setup2 = () => {
    const c = container([
      [AuthService, resolver(0, auth, { _cachedFactory: countingFactory })],
      [IAppConfig, resolver(0, { apiUrl: '/api' })],
      [ApiClient, resolver(2, ApiClient)],
      [ScopedCounter, resolver(1, ScopedCounter)],
    ]);
    return setup(() => [record(c)]).services;
  };

  it('reads the cached instance of a singleton and an instance', () => {
    const services = setup2();
    expect(services.getServiceState('root:0', 'AuthService')).toEqual([{ name: 'loggedIn', value: true, type: 'boolean' }]);
    expect(services.getServiceState('root:0', 'IAppConfig')).toEqual([{ name: 'apiUrl', value: '/api', type: 'string' }]);
  });

  it('refuses state for not instantiated or unknown services', () => {
    const services = setup2();
    expect(services.getServiceState('root:0', 'ScopedCounter')).toEqual({ error: 'not-instantiated' });
    expect(services.getServiceState('root:0', 'ApiClient')).toEqual({ error: 'not-instantiated' });
    expect(services.getServiceState('root:0', 'Nope')).toEqual({ error: 'service-not-found' });
    expect(services.setServiceProperty('root:0', 'ScopedCounter', 'count', 1)).toEqual({ error: 'not-instantiated' });
  });

  it('edits through an observer when present, else assigns', () => {
    const services = setup2();
    expect(services.setServiceProperty('root:0', 'AuthService', 'loggedIn', false)).toEqual({ ok: true });
    expect(auth.loggedIn).toBe(false);
    const setValue = (v: unknown) => ((auth as any).observed = `via observer ${v}`);
    (auth as any).$observers = { loggedIn: { setValue } };
    services.setServiceProperty('root:0', 'AuthService', 'loggedIn', true);
    expect((auth as any).observed).toBe('via observer true');
    expect(auth.loggedIn).toBe(false);
  });
});

describe('services: inspector available services', () => {
  it('describes each container in the chain once and maps rows', () => {
    const root = container([[AuthService, resolver(1, AuthService)], [IEventAggregator, resolver(1, {})], ['au:resource:custom-element:x', resolver(2, {})]]);
    const middle = container([[ScopedCounter, resolver(0, new ScopedCounter(), { _cachedFactory: countingFactory })]], root);
    const own = container([[INode, new InstanceProvider()]], middle);
    const { services } = setup(() => [record(root)]);
    const spy = spyOn(services, 'describeContainer');
    const list = services.availableServices(own);
    expect(spy.mock.calls.map(([c]) => c)).toEqual([own, middle, root]);
    expect(list.find((s) => s.name === 'au:resource:custom-element:x')).toBeUndefined();
    expect(list.filter((s) => s.name === 'IContainer')).toHaveLength(1);
    expect(list.find((s) => s.name === 'INode')).toMatchObject({ isFromAncestor: false, lifetime: 'unknown', origin: 'framework' });
    expect(list.find((s) => s.name === 'ScopedCounter')).toMatchObject({ isFromAncestor: true, lifetime: 'singleton', instantiated: true, type: 'service' });
    expect(list.find((s) => s.name === 'AuthService')).toMatchObject({ origin: 'app', instantiated: false, key: String(AuthService) });
    expect(list.find((s) => s.name === 'IEventAggregator')).toMatchObject({ origin: 'framework', type: 'interface' });
  });

  it('marks minified class keys the way the Services tab does', () => {
    class Qz {}
    class Wp {
      static $au = { type: 'custom-element', name: 'user-card' };
    }
    const root = container([[Qz, resolver(1, Qz)], [Wp, resolver(1, Wp)], [AuthService, resolver(1, AuthService)]]);
    const { services } = setup(() => [record(root)]);
    const list = services.availableServices(root);
    expect(list.find((s) => s.name === 'Qz')?.minified).toBe(true);
    expect(list.find((s) => s.name === 'user-card')?.minified).toBeUndefined();
    expect(list.find((s) => s.name === 'AuthService')?.minified).toBeUndefined();
  });
});

describe('services: console log root', () => {
  it('resolves the live instance and gives not-found for an uninstantiated or unknown service', () => {
    const auth = new AuthService();
    const c = container([
      [AuthService, resolver(0, auth, { _cachedFactory: countingFactory })],
      [ScopedCounter, resolver(1, ScopedCounter)],
    ]);
    const { services } = setup(() => [record(c)]);

    expect(services.serviceRoot('root:0', 'AuthService')).toEqual({ root: auth });
    expect((services.serviceRoot('root:0', 'AuthService') as { root: unknown }).root).toBe(auth);
    expect(services.serviceRoot('root:0', 'ScopedCounter')).toEqual({ error: 'not-found' });
    expect(services.serviceRoot('root:0', 'Nope')).toEqual({ error: 'not-found' });
    expect(services.serviceRoot('root:9', 'AuthService')).toEqual({ error: 'not-found' });
  });
});

describe('services: class source', () => {
  it('returns the registered class, factory or instance constructor, without constructing anything', () => {
    const factory = function makeClient() {
      return {};
    };
    constructed = 0;
    const c = container([
      [ScopedCounter, mangled(1, ScopedCounter)],
      [ApiClient, resolver(3, factory)],
      [AuthService, resolver(0, new AuthService(), { _cachedFactory: countingFactory })],
      [IAppConfig, resolver(0, { apiUrl: '/api' })],
      [IAuth, resolver(5, AuthService)],
      [IEventAggregator, resolver(5, IAppConfig)],
      [INode, new InstanceProvider()],
    ]);
    const { services } = setup(() => [record(c)]);
    expect(services.getServiceSource('root:0', 'ScopedCounter') === ScopedCounter).toBe(true);
    expect(services.getServiceSource('root:0', 'ApiClient') === factory).toBe(true);
    expect(services.getServiceSource('root:0', 'AuthService') === AuthService).toBe(true);
    expect(services.getServiceSource('root:0', 'IAuth') === AuthService).toBe(true);
    expect(services.getServiceSource('root:0', 'IAppConfig')).toEqual({ error: 'no-class' });
    expect(services.getServiceSource('root:0', 'IEventAggregator')).toEqual({ error: 'no-class' });
    expect(services.getServiceSource('root:0', 'INode')).toEqual({ error: 'no-class' });
    expect(services.getServiceSource('root:0', 'Nope')).toEqual({ error: 'service-not-found' });
    expect(services.getServiceSource('root:9', 'ScopedCounter')).toEqual({ error: 'container-not-found' });
    expect(constructed).toBe(0);
  });
});

describe('services: Aurelia 1', () => {
  // aurelia-dependency-injection's StrategyResolver keeps public strategy and state; templating's per-element ProviderResolver has neither
  const v1 = (strategy: number, state: unknown) => ({ strategy, state, get() {} });
  const provider = () => ({ get() {} });
  const v1Container = (entries: Array<[unknown, unknown]>, parent: any = null) => ({ _resolvers: new Map(entries), parent });
  class SessionStore {
    user = 'Ana';
  }
  class EventAggregator {}
  class OneTimeBindingBehavior {}
  class RequestId {}
  class DiModes {}
  class Counter {}
  function createClock() {}

  class ReportService {}
  // aurelia-templating controllers: the own view's controllers plus a router-view's ViewSlot children, as the v1 tree walk reads them
  const ctrl = (elementName: string, container: any, children: any[] = []) => ({ behavior: { elementName }, container, view: { controllers: children } });

  function v1App() {
    const root = v1Container([
      [AuthService, v1(1, AuthService)],
      [SessionStore, v1(0, new SessionStore())],
      [ApiClient, v1(2, ApiClient)],
      ['IAppConfig', v1(0, { apiUrl: '/api' })],
      ['IClock', v1(3, createClock)],
      ['ISettings', v1(5, 'IAppConfig')],
      ['IGreeter', v1(4, [v1(1, AuthService), v1(1, ApiClient)])],
      [EventAggregator, v1(0, new EventAggregator())],
      [OneTimeBindingBehavior, v1(0, new OneTimeBindingBehavior())],
      ['aurelia-dom-boundary', v1(0, document.body)],
    ]);
    const modesContainer = v1Container([[DiModes, provider()], [RequestId, v1(2, RequestId)]], root);
    const inner = ctrl('counter', v1Container([[Counter, provider()], [ScopedCounter, v1(0, new ScopedCounter())]], modesContainer));
    const modes = ctrl('di-modes', modesContainer, [inner]);
    const outer = ctrl('counter', v1Container([[Counter, provider()]], root));
    const app = ctrl('app', v1Container([], root), [outer, modes]);
    return { root, app, outer, modes, inner };
  }

  const v1Record = (app: ReturnType<typeof v1App>): AppRecord => ({ aurelia: { root: app.app }, container: app.root, host: null, version: 1 }) as AppRecord;

  it('names every v1 registration with its lifetime and origin', () => {
    const app = v1App();
    const { services } = setup(() => [v1Record(app)]);
    const rows = services.listRegistrations('root:0') as any[];
    expect(rows.map((r) => [r.name, r.lifetime, r.instantiated, r.origin, r.aliasOf ?? r.count ?? null])).toEqual([
      ['AuthService', 'singleton', false, 'app', null],
      ['SessionStore', 'singleton', true, 'app', null],
      ['ApiClient', 'transient', null, 'app', null],
      ['IAppConfig', 'instance', true, 'app', null],
      ['IClock', 'callback', null, 'app', null],
      ['ISettings', 'alias', null, 'app', 'IAppConfig'],
      ['IGreeter', 'array', null, 'app', 2],
      ['EventAggregator', 'singleton', true, 'framework', null],
      ['OneTimeBindingBehavior', 'singleton', true, 'resource', null],
      ['aurelia-dom-boundary', 'instance', true, 'framework', null],
    ]);
    expect(services.getServiceState('root:0', 'SessionStore')).toEqual([{ name: 'user', value: 'Ana', type: 'string' }]);
  });

  it('counts a keyless instance of a framework class as framework', () => {
    class PipelineSlot {}
    const root = v1Container([[{}, v1(0, new PipelineSlot())]]);
    const { services } = setup(() => [{ aurelia: { root: {} }, container: root, host: document.createElement('div'), version: 1 } as AppRecord]);
    expect((services.listRegistrations('root:0') as any[]).map((r) => [r.name, r.origin])).toEqual([['instance of PipelineSlot', 'framework']]);
  });

  it('lists the root and the component containers that hold app registrations, nested like the component tree', () => {
    const app = v1App();
    const { services, getInstanceId } = setup(() => [v1Record(app)]);
    const modesId = getInstanceId(app.modes);
    const innerId = getInstanceId(app.inner);
    expect((services.listContainers() as any[]).map((c) => [c.containerId, c.label, c.parentId, c.componentId, c.ownNames.app.length])).toEqual([
      ['root:0', 'Root container', null, null, 7],
      [modesId, 'di-modes', 'root:0', modesId, 1],
      [innerId, 'counter', modesId, innerId, 1],
    ]);
    expect((services.listRegistrations(modesId) as any[]).map((r) => [r.name, r.lifetime, r.origin])).toEqual([
      ['DiModes', 'unknown', 'framework'],
      ['RequestId', 'transient', 'app'],
    ]);
  });

  it('lists a routed component with registrations that has no host element', () => {
    const app = v1App();
    const reportPage = ctrl('report-page', v1Container([[ReportService, v1(1, ReportService)]], app.root));
    const routerView = { behavior: { elementName: 'router-view' }, container: { ...v1Container([], app.root), viewSlot: { children: [{ controllers: [reportPage] }] } }, view: null };
    app.app.view.controllers.push(routerView);
    const { services, getInstanceId } = setup(() => [v1Record(app)]);
    const reportId = getInstanceId(reportPage);
    expect((services.listContainers() as any[]).map((c) => [c.label, c.parentId])).toContainEqual(['report-page', 'root:0']);
    expect(services.findContainerId(reportId)).toEqual({ containerId: reportId, own: true });
  });

  it('finds a v1 component container through the component tree', () => {
    const app = v1App();
    const note = ctrl('plain-note', { ...v1Container([], app.modes.container), element: document.createComment('anchor') });
    app.modes.view.controllers.push(note);
    const stray = ctrl('stray-el', v1Container([], app.root));
    const { services, getInstanceId } = setup(() => [v1Record(app)]);
    const modesId = getInstanceId(app.modes);
    const innerId = getInstanceId(app.inner);
    expect(services.findContainerId(innerId)).toEqual({ containerId: innerId, own: true });
    expect(services.findContainerId(getInstanceId(note))).toEqual({ containerId: modesId, own: false });
    expect(services.findContainerId(getInstanceId(app.outer))).toEqual({ containerId: 'root:0', own: false });
    expect(services.findContainerId(getInstanceId(stray))).toEqual({ containerId: 'root:0', own: false });
  });
});

describe('services: own instances (child event aggregators)', () => {
  class Ag {
    eventLookup: Record<string, Function[]> = {};
    messageHandlers: unknown[] = [];
    publish() {}
    subscribe() {}
  }
  const isAggregator = (value: any) => typeof value.publish === 'function' && Array.isArray(value.messageHandlers);

  it('lists an instantiated aggregator in a component container with its owner, but not the root one', () => {
    const child = new Ag();
    const root = container([[IEventAggregator, resolver(0, new Ag())]]);
    const scope = element('service-scope', container([[INode, new InstanceProvider()], [IEventAggregator, resolver(0, child, { f: { construct() {} } })]]));
    const app = element('app', container([]), [scope]);
    const { services, getInstanceId } = setup(() => [record(root, app)]);
    const found = services.ownInstances(isAggregator);
    expect(found.map((f) => [f.appIndex, f.containerId, f.owner])).toEqual([[0, getInstanceId(scope), 'service-scope']]);
    expect(found[0].instance === child).toBe(true);
    expect(services.ownInstance(getInstanceId(scope), isAggregator) === child).toBe(true);
    expect(services.ownInstance('aui-999', isAggregator)).toBeNull();
  });

  it('does not list or create an aggregator that was registered but never resolved', () => {
    let built = 0;
    const scope = element('service-scope', container([[IEventAggregator, resolver(1, Ag, { f: { construct: () => (built++, new Ag()) } })]]));
    const { services, getInstanceId } = setup(() => [record(container([]), element('app', container([]), [scope]))]);
    expect(services.ownInstances(isAggregator)).toEqual([]);
    expect(services.ownInstance(getInstanceId(scope), isAggregator)).toBeNull();
    expect(built).toBe(0);
  });

  it('lists a singleton EventAggregator in an Aurelia 1 child container', () => {
    const v1 = (strategy: number, state: unknown) => ({ strategy, state, get() {} });
    const v1Container = (entries: Array<[unknown, unknown]>, parent: any = null) => ({ _resolvers: new Map(entries), parent });
    const child = new Ag();
    const root = v1Container([[Ag, v1(0, new Ag())]]);
    const scope = { behavior: { elementName: 'service-scope' }, container: v1Container([[Ag, v1(0, child)]], root), view: { controllers: [] } };
    const app = { behavior: { elementName: 'app' }, container: v1Container([], root), view: { controllers: [scope] } };
    const { services, getInstanceId } = setup(() => [{ aurelia: { root: app }, container: root, host: null, version: 1 } as AppRecord]);
    const found = services.ownInstances(isAggregator);
    expect(found.map((f) => [f.appIndex, f.containerId, f.owner])).toEqual([[0, getInstanceId(scope), 'service-scope']]);
    expect(found[0].instance === child).toBe(true);
  });
});

describe('services: framework-only containers', () => {
  it('lists a feature container whose only registration is its own event aggregator singleton', () => {
    const feature = element('ea-feature', container([[INode, new InstanceProvider()], [IController, new InstanceProvider()], [IEventAggregator, resolver(1, class EventAggregator {})]]));
    const { services, getInstanceId } = setup(() => [record(container([]), element('app', container([]), [feature]))]);
    const list = services.listContainers() as any[];
    expect(list.map((c) => c.label)).toEqual(['Root container', 'ea-feature']);
    expect(list[1]).toMatchObject({ containerId: getInstanceId(feature), ownNames: { app: [], framework: ['IContainer', 'INode', 'IController', 'IEventAggregator'] } });
  });

  it('keeps per-component providers and framework instances such as the route context out', () => {
    const IRouteContext = iface('IRouteContext');
    const routed = element('app', container([[INode, new InstanceProvider()], [IRouteContext, resolver(0, {})]]));
    const { services } = setup(() => [record(container([]), routed)]);
    expect((services.listContainers() as any[]).map((c) => c.label)).toEqual(['Root container']);
  });

  it('lists an Aurelia 1 child container with its own EventAggregator singleton but not a shadow DOM boundary', () => {
    class EventAggregator {}
    const v1 = (strategy: number, state: unknown) => ({ strategy, state, get() {} });
    const v1Container = (entries: Array<[unknown, unknown]>, parent: any = null) => ({ _resolvers: new Map(entries), parent });
    const root = v1Container([]);
    const feature = { behavior: { elementName: 'ea-feature' }, container: v1Container([[EventAggregator, v1(0, new EventAggregator())]], root), view: { controllers: [] } };
    const shadow = { behavior: { elementName: 'shadow-card' }, container: v1Container([['aurelia-dom-boundary', v1(0, document.createElement('div'))]], root), view: { controllers: [] } };
    const app = { behavior: { elementName: 'app' }, container: v1Container([], root), view: { controllers: [feature, shadow] } };
    const { services } = setup(() => [{ aurelia: { root: app }, container: root, host: null, version: 1 } as AppRecord]);
    expect((services.listContainers() as any[]).map((c) => c.label)).toEqual(['Root container', 'ea-feature']);
  });
});

describe('services: registration consumers', () => {
  class UserService {}
  const withVm = (c: any, Type: any, viewModel: object, bindables?: object) => Object.assign(c, { viewModel, definition: { ...c.definition, Type, bindables } });

  function app() {
    let built = 0;
    const ea = { publish() {} };
    const root = container([
      [IEventAggregator, resolver(0, ea, { f: { construct() {} } })],
      [UserService, resolver(1, UserService, { f: { construct: () => (built++, new UserService()) } })],
    ]);
    const counter = withVm(element('counter', container([])), class Counter {}, { ea, value: 1 });
    const profile = withVm(element('profile-card', container([])), class Profile { static inject = [UserService]; }, { count: 0 });
    const bound = withVm(element('bound-ea', container([])), class Bound {}, { ea, $controller: ea }, { ea: {} });
    const listing = withVm(element('listing', container([])), class Listing { static inject = [IEventAggregator]; }, { all: [ea] });
    const top = withVm(element('app', container([]), [counter, profile, bound, listing]), class App {}, {});
    return { root, ea, counter, profile, listing, top, built: () => built };
  }

  it('lists components that hold the instance in an own field or declare the key, and creates nothing', () => {
    const a = app();
    const other = withVm(element('second-app', container([])), class Second {}, { ea: a.ea });
    const { services, getInstanceId } = setup(() => [record(a.root, a.top), record(container([]), other)]);
    expect(services.getRegistrationConsumers('root:0', 'IEventAggregator')).toEqual([
      { componentId: getInstanceId(a.counter), name: 'counter', how: 'field', field: 'ea' },
      { componentId: getInstanceId(a.listing), name: 'listing', how: 'field', field: 'all' },
    ]);
    expect(services.getRegistrationConsumers('root:0', 'UserService')).toEqual([{ componentId: getInstanceId(a.profile), name: 'profile-card', how: 'declared' }]);
    expect(a.built()).toBe(0);
  });

  it('walks only the subtree of a component container and answers errors', () => {
    const a = app();
    const { services, getInstanceId } = setup(() => [record(a.root, a.top)]);
    expect(services.getRegistrationConsumers(getInstanceId(a.listing), 'IContainer')).toEqual([]);
    expect(services.getRegistrationConsumers('root:0', 'Nope')).toEqual({ error: 'service-not-found' });
    expect(services.getRegistrationConsumers('aui-999', 'IEventAggregator')).toEqual({ error: 'container-not-found' });
  });

  it('lists an Aurelia 1 component that declares and holds the key once, as a field', () => {
    class EventAggregator {}
    class Lazy {
      constructor(public key: unknown) {}
      get() {}
    }
    const ea = new EventAggregator();
    const root = { _resolvers: new Map<unknown, unknown>([[EventAggregator, { strategy: 0, state: ea, get() {} }]]), parent: null };
    class Counter {
      static inject = [EventAggregator];
    }
    const counter = { behavior: { elementName: 'counter', target: Counter, properties: [] }, viewModel: { ea }, container: { _resolvers: new Map(), parent: root }, view: { controllers: [] } };
    class Later {
      static inject = [new Lazy(EventAggregator)];
    }
    const later = { behavior: { elementName: 'later', target: Later, properties: [] }, viewModel: {}, container: { _resolvers: new Map(), parent: root }, view: { controllers: [] } };
    const top = { behavior: { elementName: 'app', properties: [] }, viewModel: {}, container: { _resolvers: new Map(), parent: root }, view: { controllers: [counter, later] } };
    const { services, getInstanceId } = setup(() => [{ aurelia: { root: top }, container: root, host: null, version: 1 } as AppRecord]);
    expect(services.getRegistrationConsumers('root:0', 'EventAggregator')).toEqual([
      { componentId: getInstanceId(counter), name: 'counter', how: 'field', field: 'ea' },
      { componentId: getInstanceId(later), name: 'later', how: 'declared' },
    ]);
  });

  it('follows an alias to its target for the instance and the declared keys', () => {
    class HttpClient {}
    const IHttpClient = { friendlyName: 'IHttpClient' };
    const http = new HttpClient();
    const root = { _resolvers: new Map<unknown, unknown>([[IHttpClient, { strategy: 5, state: HttpClient, get() {} }], [HttpClient, { strategy: 0, state: http, get() {} }]]), parent: null };
    class Users {}
    const users = { behavior: { elementName: 'users', target: Users, properties: [] }, viewModel: { http }, container: { _resolvers: new Map(), parent: root }, view: { controllers: [] } };
    class Orders {
      static inject = [HttpClient];
    }
    const orders = { behavior: { elementName: 'orders', target: Orders, properties: [] }, viewModel: {}, container: { _resolvers: new Map(), parent: root }, view: { controllers: [] } };
    const top = { behavior: { elementName: 'app', properties: [] }, viewModel: {}, container: { _resolvers: new Map(), parent: root }, view: { controllers: [users, orders] } };
    const { services, getInstanceId } = setup(() => [{ aurelia: { root: top }, container: root, host: null, version: 1 } as AppRecord]);
    expect(services.getRegistrationConsumers('root:0', 'IHttpClient')).toEqual([
      { componentId: getInstanceId(users), name: 'users', how: 'field', field: 'http' },
      { componentId: getInstanceId(orders), name: 'orders', how: 'declared' },
    ]);
  });
});
