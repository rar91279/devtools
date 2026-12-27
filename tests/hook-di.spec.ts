import { describe, it, expect, beforeEach, afterEach, jest, mock, spyOn } from 'bun:test';
import { all, DI, InstanceProvider, lazy, newInstanceForScope, newInstanceOf, Registration } from '@aurelia/kernel';
import { resolverMap, getByName, listRegistrations, resolverInstance, protoOf } from '@/hook/di';
import { install } from '@/hook/install';

function iface(friendlyName: string) {
  return { $isInterface: true, friendlyName, toString: () => `InterfaceSymbol<${friendlyName}>` };
}

const IContainer = iface('IContainer');
const IEventAggregator = iface('IEventAggregator');

function resolver(state: unknown) {
  return { $isResolver: true, _strategy: 0, _state: state };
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

  it('creates no registered singleton nothing resolved yet and returns it once resolved', () => {
    let created = 0;
    class EventAggregator { constructor() { created++; } }
    const IEA = DI.createInterface('IEventAggregator');
    const container = DI.createContainer();
    container.register(Registration.singleton(IEA, EventAggregator));
    expect(getByName(container, 'IEventAggregator')).toBeUndefined();
    expect(created).toBe(0);
    const ea = container.get(IEA);
    expect(getByName(container, 'IEventAggregator') === ea).toBe(true);
    expect(created).toBe(1);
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

  it('names an owned container after its owner, not a local element it registers', () => {
    const root = fakeContainer([]);
    const appContainer = fakeContainer([], root);
    appContainer.res = { 'au:resource:custom-element:team-chip': {} };
    const app = mountV2('my-app', appContainer);
    const child = mountV2('child-el', fakeContainer([], appContainer));
    child.parent = app;
    const { ancestors } = (hooks.getEnhancedDISnapshot(child.host.localName) as any).containerHierarchy;
    expect(ancestors.map((a: any) => a.ownerName)).toEqual(['my-app', 'Root container']);
  });

  it('gives a cached component no owners it cannot see: Aurelia clears the parent of a deactivated controller', () => {
    const root = fakeContainer([]);
    const appContainer = fakeContainer([], root);
    appContainer.res = { 'au:resource:custom-element:team-chip': {} };
    const panelContainer = fakeContainer([], appContainer);
    mountV2('my-app', appContainer);
    const cached = mountV2('cached-el', fakeContainer([], panelContainer));
    cached.parent = null;
    const { current, ancestors } = (hooks.getEnhancedDISnapshot(cached.host.localName) as any).containerHierarchy;
    expect(current.ownerName).toBe('cached-el');
    expect(ancestors.map((a: any) => [a.ownerName ?? null, a.ownerId ?? null])).toEqual([[null, null], [null, null], ['Root container', null]]);
  });

  it('reports build when no registration map exists', () => {
    mountV2('my-app', { parent: null, get: () => undefined });
    expect((hooks.getEnhancedDISnapshot('my-app') as any).unavailableReason).toBe('build');
  });

  describe('Aurelia 1', () => {
    // aurelia-dependency-injection: Container {_resolvers, parent}, StrategyResolver {strategy, state}
    const v1 = (strategy: number, state: unknown) => ({ strategy, state, get() {} });
    function v1Container(entries: Array<[unknown, unknown]>, parent: any = null) {
      return { _resolvers: new Map(entries), parent, get: mock(() => { throw new Error('never call get'); }) };
    }
    class EventAggregator {
      subscribers = 2;
    }
    class ScopedCounter {}
    class ApiClient {}
    class NewInstance {
      constructor(public key: unknown) {}
      get() {}
    }

    function mountV1(name: string, Type: unknown, container: any, parent: Element = document.body) {
      const el = document.createElement(name);
      const controller: any = { behavior: { elementName: name, target: Type }, viewModel: {}, container };
      container.element = el;
      (el as any).au = { controller };
      parent.appendChild(el);
      return controller;
    }

    it('lists array inject keys with their providing container and existing instance, never calling get', () => {
      const ea = new EventAggregator();
      const root = v1Container([[EventAggregator, v1(0, ea)], [ApiClient, v1(2, ApiClient)]]);
      const own = v1Container([], root);
      class Counter {
        static inject = [EventAggregator, ApiClient];
      }
      mountV1('counter', Counter, own);
      const di = hooks.getEnhancedDISnapshot('counter') as any;
      expect(di.version).toBe(1);
      expect('unavailableReason' in di).toBe(false);
      expect(di.dependencies.map((d: any) => [d.name, d.instanceName ?? null, d.instancePreview ?? null, d.containerDepth, d.containerInfo?.isRoot])).toEqual([
        ['EventAggregator', 'EventAggregator', { subscribers: 2 }, 1, true],
        ['ApiClient', null, null, 1, true],
      ]);
      expect(root.get).not.toHaveBeenCalled();
      expect(own.get).not.toHaveBeenCalled();
      expect(di.availableServices.map((s: any) => s.name)).toEqual(['EventAggregator', 'ApiClient']);
    });

    it('calls a static inject() and walks base classes', () => {
      const root = v1Container([[EventAggregator, v1(0, new EventAggregator())], [ApiClient, v1(2, ApiClient)]]);
      class Base {
        static inject() {
          return [ApiClient];
        }
      }
      class Child extends Base {
        static override inject() {
          return [EventAggregator];
        }
      }
      class Broken {
        static inject() {
          throw new Error('boom');
        }
      }
      mountV1('child-el', Child, v1Container([], root));
      mountV1('broken-el', Broken, v1Container([], root));
      expect((hooks.getEnhancedDISnapshot('child-el') as any).dependencies.map((d: any) => d.name)).toEqual(['EventAggregator', 'ApiClient']);
      expect((hooks.getEnhancedDISnapshot('broken-el') as any).dependencies).toEqual([]);
    });

    describe('decorators and design:paramtypes', () => {
      const R = Reflect as any;
      const original = R.getOwnMetadata;
      class SessionStore {}
      class Lazy {
        constructor(public _key: unknown) {}
        get() {}
      }
      let metadata: ReturnType<typeof mock>;
      beforeEach(() => {
        metadata = mock((key: string, Type: any) => (key === 'design:paramtypes' ? Type.paramtypes : undefined));
        R.getOwnMetadata = metadata;
      });
      afterEach(() => {
        R.getOwnMetadata = original;
      });
      const names = (name: string, Type: unknown) => {
        mountV1(name, Type, v1Container([], v1Container([])));
        return (hooks.getEnhancedDISnapshot(name) as any).dependencies.map((d: any) => d.name);
      };

      it('lists the design:paramtypes of a class with no inject in its chain', () => {
        class Card {
          static paramtypes = [EventAggregator, SessionStore];
        }
        expect(names('meta-card', Card)).toEqual(['EventAggregator', 'SessionStore']);
      });

      it('lists the inject that autoinject and a parameter decorator leave and does not read the metadata', () => {
        class Card {
          static inject = [EventAggregator, new Lazy(ApiClient)];
          static paramtypes = [SessionStore, Function];
        }
        expect(names('auto-card', Card)).toEqual(['EventAggregator', 'Lazy.of(ApiClient)']);
        expect(metadata).not.toHaveBeenCalled();
      });

      it('lists the inherited autoinject keys and does not read the metadata', () => {
        class Base {
          static inject = [EventAggregator];
        }
        class Child extends Base {
          static paramtypes = [SessionStore];
        }
        expect(names('child-card', Child)).toEqual(['EventAggregator']);
        expect(metadata).not.toHaveBeenCalled();
      });

      it('lists nothing without Reflect.getOwnMetadata', () => {
        R.getOwnMetadata = undefined;
        class Card {
          static paramtypes = [EventAggregator];
        }
        expect(names('bare-card', Card)).toEqual([]);
      });
    });

    it('names a resolver key Kind.of(key) and finds the instance it registered', () => {
      const root = v1Container([]);
      const scoped = new ScopedCounter();
      class ServiceScope {
        static inject = [new NewInstance(ScopedCounter)];
      }
      mountV1('service-scope', ServiceScope, v1Container([[ScopedCounter, v1(0, scoped)]], root));
      const [dep] = (hooks.getEnhancedDISnapshot('service-scope') as any).dependencies;
      expect([dep.name, dep.registrationName, dep.instanceName, dep.containerDepth]).toEqual(['NewInstance.of(ScopedCounter)', 'ScopedCounter', 'ScopedCounter', 0]);
    });

    it('own registration hides the root one: answered by the component, root shadowed', () => {
      const root = v1Container([[EventAggregator, v1(0, new EventAggregator())]]);
      const app = mountV1('my-app', class App {}, v1Container([], root));
      class ServiceScope {
        static inject = [EventAggregator];
      }
      const scope = mountV1('service-scope', ServiceScope, v1Container([[EventAggregator, v1(0, new EventAggregator())]], app.container), app.container.element);
      const [dep] = (hooks.getEnhancedDISnapshot('service-scope') as any).dependencies;
      expect([dep.answeredBy.ownerName, dep.answeredBy.isRoot, dep.answeredBy.lifetime]).toEqual(['service-scope', false, 'singleton']);
      expect((hooks.getComponentHost(dep.answeredBy.ownerId) as Element | null)?.localName).toBe('service-scope');
      expect(dep.shadowed.map((s: any) => [s.ownerName, s.isRoot])).toEqual([['Root container', true]]);
      expect(dep.resolverText).toBeUndefined();
      expect(root.get).not.toHaveBeenCalled();
      expect(scope.container.get).not.toHaveBeenCalled();
    });

    it('describes a resolver key and still answers its inner key', () => {
      const root = v1Container([]);
      class ServiceScope {
        static inject = [new NewInstance(ScopedCounter)];
      }
      mountV1('service-scope', ServiceScope, v1Container([[ScopedCounter, v1(0, new ScopedCounter())]], root));
      const [dep] = (hooks.getEnhancedDISnapshot('service-scope') as any).dependencies;
      expect(dep.resolverText).toBe('a new instance for this component');
      expect([dep.answeredBy.ownerName, dep.answeredBy.isRoot]).toEqual(['service-scope', false]);
    });

    it('answers Lazy.of(key) from the nearest registration even when that singleton is not created yet', () => {
      class Lazy {
        constructor(public _key: unknown) {}
        get() {}
      }
      const root = v1Container([[ScopedCounter, v1(0, new ScopedCounter())]]);
      const app = mountV1('my-app', class App {}, v1Container([], root));
      class ServiceScope {
        static inject = [new Lazy(ScopedCounter)];
      }
      mountV1('service-scope', ServiceScope, v1Container([[ScopedCounter, v1(1, ScopedCounter)]], app.container), app.container.element);
      const [dep] = (hooks.getEnhancedDISnapshot('service-scope') as any).dependencies;
      expect([dep.answeredBy.ownerName, dep.answeredBy.lifetime, dep.shadowed.map((s: any) => s.ownerName)]).toEqual(['service-scope', 'singleton', ['Root container']]);
    });

    it('answers Parent.of(key) from the parent container even when the own container registers the key', () => {
      class Parent {
        constructor(public _key: unknown) {}
        get() {}
      }
      const parentStore = new ScopedCounter();
      const root = v1Container([[ScopedCounter, v1(0, parentStore)]]);
      const app = mountV1('my-app', class App {}, v1Container([], root));
      class ServiceScope {
        static inject = [new Parent(ScopedCounter)];
      }
      mountV1('service-scope', ServiceScope, v1Container([[ScopedCounter, v1(0, new ScopedCounter())]], app.container), app.container.element);
      const [dep] = (hooks.getEnhancedDISnapshot('service-scope') as any).dependencies;
      expect([dep.name, dep.resolverText, dep.answeredBy.ownerName, dep.answeredBy.isRoot, dep.containerDepth, dep.shadowed]).toEqual([
        'Parent.of(ScopedCounter)', 'from the parent container', 'Root container', true, 2, []
      ]);
    });

    it('says a class nobody registers is registered in the root on first use, and the Container key is the own container', () => {
      class Container {}
      const root = Object.assign(new Container(), v1Container([]));
      const own = Object.assign(new Container(), v1Container([], root));
      class Lonely {
        static inject = [ApiClient, Container];
      }
      mountV1('lonely-el', Lonely, own);
      const [api, container] = (hooks.getEnhancedDISnapshot('lonely-el') as any).dependencies;
      expect([api.answeredBy, api.resolverText]).toEqual([undefined, 'not registered: Aurelia registers a class in the root container on first use']);
      expect([container.answeredBy, container.resolverText]).toEqual([undefined, "this component's container"]);
    });

    it('follows the DOM for the container hierarchy', () => {
      const root = v1Container([]);
      const app = mountV1('my-app', class App {}, v1Container([], root));
      const scopeContainer = v1Container([[ScopedCounter, v1(0, new ScopedCounter())]], app.container);
      const scope = mountV1('service-scope', class Scope {}, scopeContainer, app.container.element);
      const plain = document.createElement('div');
      scope.container.element.appendChild(plain);
      mountV1('leaf-el', class Leaf {}, v1Container([], scopeContainer), plain);
      const { current, ancestors } = (hooks.getEnhancedDISnapshot('leaf-el') as any).containerHierarchy;
      expect([current.ownerName, current.ownerId, current.isRoot]).toEqual(['leaf-el', undefined, false]);
      expect(ancestors.map((a: any) => [a.ownerName, (hooks.getComponentHost(a.ownerId) as Element | null)?.localName ?? null, a.isRoot])).toEqual([
        ['service-scope', 'service-scope', false],
        ['my-app', 'my-app', false],
        ['Root container', null, true],
      ]);
    });
  });

  it('returns an error object when reading throws', () => {
    const container: any = { parent: null };
    Object.defineProperty(container, 'boom', { enumerable: true, get() { throw new Error('kaboom'); } });
    mountV2('my-app', container);
    expect(hooks.getEnhancedDISnapshot('my-app')).toEqual({ error: 'kaboom' });
  });
});

describe('Aurelia 2 dependencies are read without creating instances', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  let created: string[];

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
    created = [];
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  function mount(name: string, inject: unknown[], container: any) {
    const el = document.createElement(name);
    const controller: any = { definition: { name, key: `au:resource:custom-element:${name}`, Type: class { static inject = inject; } }, viewModel: {}, host: el, container };
    (el as any).$au = { 'au:resource:custom-element': controller };
    document.body.appendChild(el);
    return () => (hooks.getEnhancedDISnapshot(name) as any).dependencies as any[];
  }

  const counted = (log: string[], name: string) =>
    ({ [name]: class { readonly label = name; constructor() { log.push(name); } } })[name];

  it('never constructs a transient and shows no instance', () => {
    const Transient = counted(created, 'Transient');
    const root = DI.createContainer().register(Registration.transient(Transient, Transient));
    const read = mount('my-el', [Transient], root.createChild());
    read(); read();
    const [dep] = read();
    expect(created).toEqual([]);
    expect([dep.name, dep.instanceName, dep.instancePreview, dep.containerInfo?.isRoot]).toEqual(['Transient', null, null, true]);
  });

  it('shows a singleton the app already created', () => {
    const Store = counted(created, 'Store');
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    root.get(Store);
    const [dep] = mount('my-el', [Store], root)();
    expect([dep.instanceName, dep.instancePreview]).toEqual(['Store', { label: 'Store' }]);
    expect(created).toEqual(['Store']);
  });

  it('leaves a singleton that is not created yet uncreated', () => {
    const Store = counted(created, 'Store');
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    const [dep] = mount('my-el', [Store], root)();
    expect(dep.instanceName).toBeNull();
    expect(created).toEqual([]);
    root.get(Store);
    expect(created).toEqual(['Store']);
  });

  it('follows an alias and reads an instance provider', () => {
    const Store = counted(created, 'Store');
    const Scoped = counted(created, 'Scoped');
    const IStore = DI.createInterface<object>('IStore');
    const root = DI.createContainer().register(Registration.singleton(Store, Store), Registration.aliasTo(Store, IStore));
    root.get(Store);
    const child = root.createChild();
    child.get(newInstanceForScope(Scoped));
    const read = mount('my-el', [IStore, Scoped], child);
    expect(read().map((d) => d.instanceName)).toEqual(['Store', 'Scoped']);
    expect(created).toEqual(['Store', 'Scoped']);
  });

  it('shows no instance for a resolver key and does not create its target', () => {
    const Foo = counted(created, 'Foo');
    const IFoo = DI.createInterface<object>('IFoo');
    const callback = mock(() => ({}));
    const root = DI.createContainer().register(Registration.singleton(IFoo, Foo), Registration.callback('cb', callback));
    const deps = mount('my-el', [lazy(IFoo), newInstanceOf(Foo), all(IFoo), 'cb'], root)();
    expect(deps.map((d) => d.instanceName)).toEqual([null, null, null, null]);
    expect(created).toEqual([]);
    expect(callback).not.toHaveBeenCalled();
  });

  it('never calls container.get', () => {
    const Store = counted(created, 'Store');
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    root.get(Store);
    const child = root.createChild();
    const get = spyOn(child, 'get');
    const rootGet = spyOn(root, 'get');
    mount('my-el', [Store, lazy(Store), 'missing'], child)();
    expect(get).not.toHaveBeenCalled();
    expect(rootGet).not.toHaveBeenCalled();
  });
});

describe('which container answers each Aurelia 2 dependency', () => {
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

  function mount(name: string, inject: unknown[], container: any, parent?: any) {
    const el = document.createElement(name);
    const controller: any = { definition: { name, key: `au:resource:custom-element:${name}`, Type: class { static inject = inject; } }, viewModel: {}, host: el, container, parent };
    (el as any).$au = { 'au:resource:custom-element': controller };
    document.body.appendChild(el);
    return controller;
  }
  const deps = (name: string) => (hooks.getEnhancedDISnapshot(name) as any).dependencies as any[];
  const ownerTag = (id?: string) => (id ? (hooks.getComponentHost(id) as Element | null)?.localName : undefined);

  it('own registration hides the root one', () => {
    class Store {}
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    const app = mount('my-app', [], root);
    const own = root.createChild().register(Registration.transient(Store, Store));
    mount('my-el', [Store], own, app);
    const [dep] = deps('my-el');
    expect([dep.answeredBy.ownerName, ownerTag(dep.answeredBy.ownerId), dep.answeredBy.isRoot, dep.answeredBy.lifetime]).toEqual(['my-el', 'my-el', false, 'transient']);
    expect(dep.shadowed.map((s: any) => [s.ownerName, ownerTag(s.ownerId), s.isRoot])).toEqual([['Root container', 'my-app', true]]);
  });

  it('own singleton never created: the root that holds the instance answers', () => {
    class Store {}
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    root.get(Store);
    const app = mount('my-app', [], root);
    const own = root.createChild().register(Registration.singleton(Store, Store));
    mount('my-el', [Store], own, app);
    const [dep] = deps('my-el');
    expect([dep.answeredBy.ownerName, dep.answeredBy.isRoot, dep.answeredBy.lifetime, dep.containerDepth]).toEqual(['Root container', true, 'singleton', 0]);
    expect(dep.shadowed.map((s: any) => [s.ownerName, s.isRoot])).toEqual([['my-el', false]]);
  });

  it('own singleton already created keeps the answer', () => {
    class Store {}
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    root.get(Store);
    const app = mount('my-app', [], root);
    const own = root.createChild().register(Registration.singleton(Store, Store));
    own.get(Store);
    mount('my-el', [Store], own, app);
    const [dep] = deps('my-el');
    expect([dep.answeredBy.ownerName, dep.answeredBy.isRoot]).toEqual(['my-el', false]);
    expect(dep.shadowed.map((s: any) => s.ownerName)).toEqual(['Root container']);
  });

  it('own singleton never created and no created farther one keeps the nearest answer', () => {
    class Store {}
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    const app = mount('my-app', [], root);
    mount('my-el', [Store], root.createChild().register(Registration.singleton(Store, Store)), app);
    expect(deps('my-el')[0].answeredBy.ownerName).toBe('my-el');
  });

  it('root singleton', () => {
    class Store {}
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    const app = mount('my-app', [], root);
    mount('my-el', [Store], root.createChild(), app);
    const [dep] = deps('my-el');
    expect([dep.answeredBy.ownerName, dep.answeredBy.isRoot, dep.answeredBy.lifetime, dep.shadowed]).toEqual(['Root container', true, 'singleton', []]);
  });

  it('not registered: a class gets the first-use text, an interface the short one, a resolver key what it does, IContainer the own container', () => {
    class Lonely {}
    const IMissing = DI.createInterface<object>('IMissing');
    const IContainerKey = DI.createInterface<object>('IContainer');
    const root = DI.createContainer();
    const [IContainerReal] = [...resolverMap(root)!.keys()].filter((k: any) => k?.friendlyName === 'IContainer');
    mount('my-el', [Lonely, IMissing, lazy(Lonely), IContainerReal ?? IContainerKey], root.createChild());
    expect(deps('my-el').map((d) => [d.answeredBy ?? null, d.resolverText])).toEqual([
      [null, 'not registered: Aurelia registers a class in the root container on first use'],
      [null, 'not registered'],
      [null, 'a resolver (lazy, all, optional, factory or a new instance), not a registration'],
      [null, "this component's container"],
    ]);
  });

  it('reads registrations without calling get', () => {
    class Store {}
    const root = DI.createContainer().register(Registration.singleton(Store, Store));
    const child = root.createChild();
    const get = spyOn(child, 'get');
    const rootGet = spyOn(root, 'get');
    mount('my-el', [Store, lazy(Store), 'missing'], child);
    expect(deps('my-el')[0].answeredBy.lifetime).toBe('singleton');
    expect(get).not.toHaveBeenCalled();
    expect(rootGet).not.toHaveBeenCalled();
  });
});

describe('injected services the hook finds', () => {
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

  function mount(name: string, Type: any, container: any, viewModel: object = {}, extra: object = {}) {
    const el = document.createElement(name);
    const controller: any = { definition: { name, key: `au:resource:custom-element:${name}`, Type, ...extra }, viewModel, host: el, container };
    (el as any).$au = { 'au:resource:custom-element': controller };
    document.body.appendChild(el);
    return controller;
  }
  const snap = (name: string) => hooks.getEnhancedDISnapshot(name) as any;
  const held = (name: string) => (snap(name).held as any[]).map((h) => [h.field, h.keys.join(', '), h.ownerName, h.lifetime]);

  it('reads the declared list from the DI cache Aurelia writes on the class', () => {
    const IEA = DI.createInterface<object>('IEventAggregator');
    const root = DI.createContainer().register(Registration.instance(IEA, {}));
    class Decorated {}
    (Decorated as any)[(Symbol as any).metadata] = { 'au:annotation:di:dependencies': [IEA] };
    mount('my-el', Decorated, root);
    expect(snap('my-el').dependencies.map((d: any) => d.name)).toEqual(['IEventAggregator']);
  });

  it('falls back to static inject without a DI cache', () => {
    class RequestId {}
    mount('my-el', class { static inject = [RequestId]; }, DI.createContainer());
    expect(snap('my-el').dependencies.map((d: any) => d.name)).toEqual(['RequestId']);
  });

  it('lists a field holding a created singleton, an instance provider and an alias, skipping bindables, transients and $controller', () => {
    const created: string[] = [];
    class Store { constructor() { created.push('Store'); } }
    class Fresh { constructor() { created.push('Fresh'); } }
    class Scoped {}
    const IAppConfig = DI.createInterface<object>('IAppConfig');
    const ISettings = DI.createInterface<object>('ISettings');
    const config = { debug: true };
    const root = DI.createContainer().register(Registration.singleton(Store, Store), Registration.transient(Fresh, Fresh), Registration.instance(IAppConfig, config), Registration.aliasTo(IAppConfig, ISettings));
    const store = root.get(Store);
    const fresh = root.get(Fresh);
    const own = root.createChild();
    const scoped = own.get(newInstanceForScope(Scoped));
    created.length = 0;
    const get = spyOn(own, 'get');
    const rootGet = spyOn(root, 'get');
    const vm = { store, fresh, config, scoped, bound: store, $controller: {}, count: 1 };
    mount('my-el', class {}, own, vm, { bindables: { bound: {} } });
    expect(held('my-el')).toEqual([
      ['store', 'Store', 'Root container', 'singleton'],
      ['config', 'IAppConfig, ISettings', 'Root container', 'instance'],
      ['scoped', 'Scoped', 'my-el', 'instance'],
    ]);
    expect(created).toEqual([]);
    expect(get).not.toHaveBeenCalled();
    expect(rootGet).not.toHaveBeenCalled();
  });

  it('lists an array field whose items are all held', () => {
    const IPlugin = DI.createInterface<object>('IPlugin');
    const a = { a: 1 };
    const b = { b: 2 };
    const root = DI.createContainer().register(Registration.instance(IPlugin, a), Registration.instance(IPlugin, b));
    mount('my-el', class {}, root, { plugins: [a, b], mixed: [a, {}] });
    expect(held('my-el')).toEqual([['plugins', 'IPlugin', 'Root container', 'array']]);
  });

  it('lists no empty array field when an instance provider has no instance yet', () => {
    const IController = DI.createInterface<object>('IController');
    const root = DI.createContainer();
    root.registerResolver(IController, new InstanceProvider('IController'));
    mount('my-el', class {}, root, { items: [] });
    expect(held('my-el')).toEqual([]);
  });

  it('Aurelia 1: lists a field holding a root singleton', () => {
    class EventAggregator {}
    const ea = new EventAggregator();
    const root = { _resolvers: new Map<unknown, unknown>([[EventAggregator, { strategy: 0, state: ea, get() {} }]]), parent: null, get: mock(() => { throw new Error('never call get'); }) };
    const own = { _resolvers: new Map(), parent: root, get: root.get };
    const el = document.createElement('counter-el');
    const controller: any = { behavior: { elementName: 'counter-el', target: class {}, properties: [{ name: 'bound' }] }, viewModel: { ea, bound: ea }, container: own };
    (el as any).au = { controller };
    document.body.appendChild(el);
    expect(held('counter-el')).toEqual([['ea', 'EventAggregator', 'Root container', 'singleton']]);
    expect(root.get).not.toHaveBeenCalled();
  });

  it('Aurelia 1: the root container is named Root container even when an app root component uses it as its own', () => {
    class SecondService {}
    const service = new SecondService();
    const root = { _resolvers: new Map<unknown, unknown>([[SecondService, { strategy: 0, state: service, get() {} }]]), parent: null };
    const el = document.createElement('second-app');
    const controller: any = { behavior: { elementName: 'second-app', target: class { static inject = [SecondService]; } }, viewModel: { service }, container: root };
    (el as any).au = { controller };
    document.body.appendChild(el);
    expect(held('second-app')).toEqual([['service', 'SecondService', 'Root container', 'singleton']]);
    expect(snap('second-app').dependencies[0].answeredBy.ownerName).toBe('Root container');
  });
});
