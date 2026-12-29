import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, IContainer, IPlatform, PLATFORM, Registration, resolve } from 'aurelia';
import { install } from '@/hook/install';

const LOG = { log: true, break: false };
const PAUSE = { log: false, break: true };
const OFF = { log: false, break: false };
const HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';
const ID = 'service#root:0#SessionStore';

class SessionStore {
  user: string | null = 'Ada';
  profile = { name: 'Ada' };
  internal = 1;
}
let created = 0;
class LazyStore {
  constructor() {
    created++;
  }
}
class ScopedStore {
  count = 1;
}

let log: ReturnType<typeof spyOn>;
const lines = () => log.mock.calls.filter((call: unknown[]) => String(call[0]).includes('[Aurelia DevTools]')).map(([head, , , ...rest]: unknown[]) => [String(head).split('%c').at(-1)!.trim(), ...rest.filter((value) => !(value instanceof Error))]);
const closeDevtools = () =>
  window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
const listeners = (holder: object, key: string): number => (holder as any).$observers[key].subs.count;
const row = (rows: any[], name: string) => rows.find((r) => r.name === name);

async function setup() {
  document.body.innerHTML = '';
  const session = new SessionStore();
  const scoped = new ScopedStore();
  const hooks: any = install({}).hooks;
  const view = (name: string) => CustomElement.define({ name, template: '${session.user} ${session.profile.name}' }, class {
    session = resolve(SessionStore);
  });
  const ScopedView = CustomElement.define({ name: 'scoped-view', template: '${store.count}' }, class {
    static inject = [IContainer];
    store = scoped;
    constructor(container: IContainer) {
      container.register(Registration.instance(ScopedStore, scoped));
    }
  });
  const fixture = createFixture('<first-view></first-view><second-view></second-view><scoped-view if.bind="show"></scoped-view>', class { show = true; }, [
    Registration.instance(IPlatform, PLATFORM),
    Registration.instance(SessionStore, session),
    Registration.singleton(LazyStore, LazyStore),
    view('first-view'),
    view('second-view'),
    ScopedView,
  ]);
  await fixture.startPromise;
  const app = (fixture.appHost as any).$au['au:resource:custom-element'];
  (fixture.appHost as any).$aurelia = { root: { controller: app }, container: fixture.container };
  const idOf = (name: string): string => {
    const find = (nodes: any[]): string | undefined => nodes.map((n) => (n.name === name ? n.componentId : find(n.children))).find(Boolean);
    return find(hooks.getComponentTreeV2().apps)!;
  };
  return { hooks, session, scoped, fixture, idOf, state: (name = 'SessionStore', container = 'root:0') => hooks.getServiceState(container, name) as any[] };
}

describe('watches on values of services', () => {
  let s: Awaited<ReturnType<typeof setup>>;
  beforeEach(async () => {
    log = spyOn(console, 'log').mockImplementation(() => {});
    s = await setup();
  });
  afterEach(async () => {
    closeDevtools();
    s.hooks.setStreaming(false);
    log.mockRestore();
    await s.fixture.stop(true);
  });

  it('offers a watch on every row of State, without the marks of a component', () => {
    const rows = s.state();
    expect(row(rows, 'user')).toMatchObject({ watchable: true, watch: null });
    expect(row(rows, 'internal')).toMatchObject({ watchable: true, watch: null });
    expect(rows.map((r) => r.observe)).toEqual([undefined, undefined, undefined]);
    expect('value' in Object.getOwnPropertyDescriptor(s.session, 'internal')!).toBe(true);
  });

  it('logs a change with the name of the service and keeps the badge at every read', () => {
    const before = listeners(s.session, 'user');
    expect(s.hooks.setPropertyWatch(ID, 'user', LOG)).toEqual(LOG);
    s.session.user = null;
    expect(lines()).toEqual([['SessionStore.user:', 'Ada', '→', null]]);
    expect(row(s.state(), 'user').watch).toEqual(LOG);
    expect(listeners(s.session, 'user')).toBe(before + 1);
    expect(s.hooks.setPropertyWatch(ID, 'user', OFF)).toEqual(OFF);
    expect(listeners(s.session, 'user')).toBe(before);
    expect(row(s.state(), 'user').watch).toBeNull();
  });

  it('watches a nested value, and says when its parent is replaced', async () => {
    const posted = spyOn(window, 'postMessage');
    s.hooks.setStreaming(true);
    expect(s.hooks.setPropertyWatch(ID, ['profile', 'name'], LOG)).toEqual(LOG);
    const nested = s.hooks.getExpandedDebugValueForId(row(s.state(), 'profile').debugId).properties;
    expect(row(nested, 'name')).toMatchObject({ watchable: true, watch: LOG });
    s.session.profile.name = 'Bo';
    expect(lines()).toEqual([['SessionStore.profile.name:', 'Ada', '→', 'Bo']]);
    const { profile } = s.session;
    const before = listeners(profile, 'name');
    s.session.profile = { name: 'Cy' };
    expect(listeners(profile, 'name')).toBeLessThan(before);
    await new Promise((done) => setTimeout(done, 100));
    s.hooks.setStreaming(false);
    const stopped = posted.mock.calls.flatMap(([data]: any[]) => data?.events ?? []).filter((event: any) => event.kind === 'watch-stopped');
    posted.mockRestore();
    expect(stopped.map((event: any) => event.payload)).toEqual([{ componentId: ID, path: ['profile', 'name'], segment: 'profile' }]);
  });

  it('has one listener and one line for a value that two components and Services show', () => {
    const [first, second] = [s.idOf('first-view'), s.idOf('second-view')];
    const path = ['session', 'user'];
    const before = listeners(s.session, 'user');
    expect(s.hooks.setPropertyWatch(first, path, LOG)).toEqual(LOG);
    expect(row(s.state(), 'user').watch).toEqual(LOG);
    expect(s.hooks.setPropertyWatch(second, path, { log: true, break: true })).toEqual({ log: true, break: true, setBy: { id: first, path } });
    expect(listeners(s.session, 'user')).toBe(before + 1);
    s.session.user = 'Bo';
    expect(lines()).toEqual([['first-view.session.user:', 'Ada', '→', 'Bo', HINT]]);
    expect(s.hooks.setPropertyWatch(ID, 'user', OFF)).toEqual({ ...OFF, setBy: { id: first, path } });
    s.session.user = 'Cy';
    expect(lines()).toHaveLength(1);
    expect(listeners(s.session, 'user')).toBe(before);
  });

  it('logs an edit of a service and of a nested component value without a pause', async () => {
    s.hooks.setPropertyWatch(ID, 'user', PAUSE);
    expect(s.hooks.setServiceProperty('root:0', 'SessionStore', 'user', 'Bo')).toEqual({ ok: true });
    s.hooks.setPropertyWatch(ID, ['profile', 'name'], PAUSE);
    expect(s.hooks.setPropertyPath(s.idOf('first-view'), ['session', 'profile', 'name'], 'Bo')).toEqual({ ok: true });
    expect(lines()).toEqual([['SessionStore.user:', 'Ada', '→', 'Bo'], ['SessionStore.profile.name:', 'Ada', '→', 'Bo']]);
    await Promise.resolve();
    s.session.user = 'Cy';
    expect(lines().at(-1)).toEqual(['SessionStore.user:', 'Bo', '→', 'Cy', HINT]);
  });

  it('ends with the component that owns the container', async () => {
    s.hooks.setStreaming(true);
    const owner = s.idOf('scoped-view');
    expect(s.hooks.setPropertyWatch(`service#${owner}#ScopedStore`, 'count', LOG)).toEqual(LOG);
    const watched = listeners(s.scoped, 'count');
    s.scoped.count = 2;
    expect(lines()).toHaveLength(1);
    s.fixture.component.show = false;
    await tasksSettled();
    await new Promise((done) => setTimeout(done, 300));
    // the template's own listener goes too
    expect(listeners(s.scoped, 'count')).toBe(watched - 2);
    s.scoped.count = 3;
    expect(lines()).toHaveLength(1);
    expect(s.hooks.setPropertyWatch(`service#${owner}#ScopedStore`, 'count', LOG)).toEqual({ error: 'container-not-found' });
  });

  it('lists the container of a component that was composed late, and watches its service', async () => {
    const own = new ScopedStore();
    const Late = CustomElement.define({ name: 'late-view', template: '${store.count}' }, class {
      static inject = [IContainer];
      store = own;
      constructor(container: IContainer) {
        container.register(Registration.instance(ScopedStore, own));
      }
    });
    const fixture = createFixture('<au-compose component.bind="page"></au-compose>', class { page = Late; }, [Registration.instance(IPlatform, PLATFORM)]);
    await fixture.startPromise;
    (s.fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] }, container: fixture.container };
    const listed = s.hooks.listContainers().find((entry: any) => entry.label === 'late-view');
    expect(listed).toMatchObject({ parentId: 'root:0', ownNames: { app: ['ScopedStore'] } });
    expect(s.hooks.setPropertyWatch(`service#${listed.containerId}#ScopedStore`, 'count', LOG)).toEqual(LOG);
    own.count = 2;
    expect(lines()).toHaveLength(1);
    await fixture.stop(true);
  });

  it('stops at the next change when the owner went while nothing was streamed', async () => {
    s.hooks.setPropertyWatch(`service#${s.idOf('scoped-view')}#ScopedStore`, 'count', LOG);
    s.fixture.component.show = false;
    await tasksSettled();
    s.scoped.count = 3;
    expect(lines()).toEqual([]);
    expect(listeners(s.scoped, 'count')).toBe(0);
  });

  it('creates no service and no observer', () => {
    expect(s.hooks.setPropertyWatch('service#root:0#LazyStore', 'x', LOG)).toEqual({ error: 'not-instantiated' });
    expect(created).toBe(0);
    expect(s.hooks.setPropertyWatch('service#root:0#Nope', 'x', LOG)).toEqual({ error: 'service-not-found' });
    expect(s.hooks.setPropertyWatch(ID, 'internal', LOG)).toEqual({ error: 'internal is not observed yet' });
    expect('value' in Object.getOwnPropertyDescriptor(s.session, 'internal')!).toBe(true);
  });

  it('ends when DevTools closes', () => {
    const before = listeners(s.session, 'user');
    s.hooks.setPropertyWatch(ID, 'user', LOG);
    closeDevtools();
    expect(listeners(s.session, 'user')).toBe(before);
  });

  it('names the service and no component in the Timeline', () => {
    s.hooks.configureTimeline({ recording: true, layers: ['events'], bufferSize: 500 });
    s.hooks.setPropertyWatch(ID, 'user', LOG);
    s.session.user = 'Bo';
    const [change] = s.hooks.getTimeline().rows;
    expect(change).toMatchObject({ title: 'SessionStore.user', detail: { change: 'watched' } });
    expect([change.componentId, change.componentName]).toEqual([undefined, undefined]);
  });
});

describe('watches on values of services, Aurelia 1', () => {
  it('logs in the words of Aurelia 2, and an edit does not pause although the change is reported later', async () => {
    document.body.innerHTML = '<div id="host"></div>';
    log = spyOn(console, 'log').mockImplementation(() => {});
    // a SetterObserver of aurelia-binding: the listeners run in the next microtask
    const calls: Array<[string, any]> = [];
    let current = 'Ada';
    const user = {
      subscribe: mock((context: string, callable: any) => void calls.push([context, callable])),
      unsubscribe: mock((_context: string, callable: any) => void calls.splice(calls.findIndex(([, c]) => c === callable), 1)),
    };
    class CartStore {}
    const store = Object.defineProperties(new CartStore(), {
      user: {
        enumerable: true,
        get: () => current,
        set(next: string) {
          const old = current;
          current = next;
          void Promise.resolve().then(() => calls.forEach(([context, callable]) => callable.call(context, next, old)));
        },
      },
      __observers__: { value: { user } },
    }) as any;
    const host = document.getElementById('host') as any;
    const container = { parent: null, _resolvers: new Map<unknown, unknown>([[CartStore, { strategy: 0, state: store }]]) };
    const root = { behavior: { elementName: 'app' }, viewModel: {}, view: { bindings: [], controllers: [], children: [] }, container };
    host.aurelia = { root, container, host };
    const { hooks } = install({}) as any;
    const id = 'service#root:0#CartStore';
    expect(row(hooks.getServiceState('root:0', 'CartStore'), 'user')).toMatchObject({ watchable: true });
    expect(hooks.setPropertyWatch(id, 'user', PAUSE)).toEqual(PAUSE);
    hooks.setServiceProperty('root:0', 'CartStore', 'user', 'Bo');
    await new Promise((done) => setTimeout(done, 0));
    store.user = 'Cy';
    await new Promise((done) => setTimeout(done, 0));
    expect(lines()).toEqual([['CartStore.user:', 'Ada', '→', 'Bo'], ['CartStore.user:', 'Bo', '→', 'Cy', HINT]]);
    hooks.setPropertyWatch(id, 'user', OFF);
    expect(calls).toHaveLength(0);
    log.mockRestore();
    document.body.innerHTML = '';
  });
});
