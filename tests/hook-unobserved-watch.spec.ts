import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration, resolve } from 'aurelia';
import { install } from '@/hook/install';

const LOG = { log: true, break: false };
const PAUSE = { log: false, break: true };
const OFF = { log: false, break: false };
const HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';
const SERVICE = 'service#root:0#CartStore';

const isData = (holder: object, key: string) => 'value' in Object.getOwnPropertyDescriptor(holder, key)!;
const row = (rows: any[], name: string) => rows.find((r) => r.name === name);
let log: ReturnType<typeof spyOn>;
const lines = () => log.mock.calls.filter((call: unknown[]) => String(call[0]).includes('[Aurelia DevTools]')).map(([head, , , ...rest]: unknown[]) => [String(head).split('%c').at(-1)!.trim(), ...rest.filter((value) => !(value instanceof Error))]);
const closeDevtools = () =>
  window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));

class CartStore {
  shown = 'a';
  note = '';
  get size() { return 1; }
}

function holders() {
  const sealed = Object.seal({ a: 1 });
  const fixed = Object.defineProperties({}, { readOnly: { value: 1, enumerable: true, configurable: true }, hidden: { value: 1, writable: true, configurable: true } });
  return { limits: Object.freeze({ max: 9 }), sealed, closed: Object.preventExtensions({ a: 1 }), fixed, user: { name: 'Ada' } };
}

beforeEach(() => {
  log = spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  closeDevtools();
  log.mockRestore();
  document.body.innerHTML = '';
});

describe('watches on fields Aurelia does not observe, Aurelia 2', () => {
  let stop: () => unknown;
  afterEach(() => stop());

  async function setup() {
    document.body.innerHTML = '';
    const cart = new CartStore();
    const hooks: any = install({}).hooks;
    const View = CustomElement.define({ name: 'order-view', template: '${value} ${cart.shown} <i if.bind="more">${note}</i>' }, class {
      cart = resolve(CartStore);
      value = 0;
      note: unknown = '';
      more = false;
      data = holders();
      get total() { return 1; }
    });
    const fixture = createFixture('<order-view></order-view>', class {}, [Registration.instance(IPlatform, PLATFORM), Registration.instance(CartStore, cart), View]);
    await fixture.startPromise;
    stop = () => fixture.stop(true);
    (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] }, container: fixture.container };
    const id: string = hooks.getComponentTreeV2().apps[0].children[0].componentId;
    const vm = (fixture.appHost.querySelector('order-view') as any).$au['au:resource:custom-element'].viewModel;
    const properties = () => hooks.getCustomElementInfo(fixture.appHost.querySelector('order-view'), false).customElementInfo.properties as any[];
    const expand = (name: string) => hooks.getExpandedDebugValueForId(row(hooks.getExpandedDebugValueForId(row(properties(), 'data').debugId).properties, name).debugId).properties as any[];
    const observeIn = (property: string) => hooks.getDataFlow(id).chains.find((chain: any) => chain.property === property)?.observe;
    return { hooks, id, vm, cart, properties, expand, observeIn };
  }

  it('offers the watch and creates nothing by reading, showing, following or a call without the flag', async () => {
    const { hooks, id, vm, cart, properties } = await setup();
    expect(row(properties(), 'note')).toMatchObject({ watchable: true, watch: null, observe: 'none' });
    expect(row(properties(), 'note').watchReason).toBeUndefined();
    expect(row(hooks.getServiceState('root:0', 'CartStore'), 'note')).toMatchObject({ watchable: true, watch: null });
    hooks.watchComponent(id);
    expect(hooks.setPropertyWatch(id, 'note', LOG)).toEqual({ error: 'note is not observed yet' });
    expect(hooks.setPropertyWatch(id, 'note', OFF, true)).toEqual(OFF);
    expect([isData(vm, 'note'), isData(cart, 'note')]).toEqual([true, true]);
  });

  it('logs the changes of a field after the click and keeps saying that it is not observed', async () => {
    const { hooks, id, vm, properties } = await setup();
    expect(hooks.setPropertyWatch(id, 'note', LOG, true)).toEqual(LOG);
    vm.note = 'x';
    expect(lines()).toEqual([['order-view.note:', '', '→', 'x']]);
    expect(row(properties(), 'note')).toMatchObject({ value: 'x', watchable: true, watch: LOG, observe: 'none' });
    // the panel follows the new observer too when the component is selected again
    hooks.watchComponent(id);
    expect(row(properties(), 'note').observe).toBe('none');
    hooks.setPropertyWatch(id, 'note', OFF, true);
    expect(row(properties(), 'note')).toMatchObject({ watchable: true, watch: null, observe: 'none' });
    vm.note = 'y';
    expect(lines()).toHaveLength(1);
    expect(vm.$observers.note.subs.count).toBe(1);
    hooks.unwatchComponent(id);
    expect(vm.$observers.note.subs.count).toBe(0);
  });

  it('counts the field as observed as soon as a binding reads it, and not observed when it ends', async () => {
    const { hooks, id, vm, properties, observeIn } = await setup();
    hooks.setPropertyWatch(id, 'note', LOG, true);
    vm.more = true;
    await new Promise((done) => setTimeout(done, 20));
    expect(row(properties(), 'note').observe).toBeUndefined();
    expect(observeIn('note')).toBeUndefined();
    vm.more = false;
    await new Promise((done) => setTimeout(done, 20));
    expect(row(properties(), 'note').observe).toBe('none');
    expect(row(properties(), 'value').observe).toBeUndefined();
  });

  it('watches a field of a service and a nested one', async () => {
    const { hooks, id, vm, cart } = await setup();
    expect(hooks.setPropertyWatch(SERVICE, 'note', LOG, true)).toEqual(LOG);
    cart.note = 'b';
    expect(hooks.setPropertyWatch(id, ['data', 'user', 'name'], LOG, true)).toEqual(LOG);
    vm.data.user.name = 'Bo';
    expect(lines()).toEqual([['CartStore.note:', '', '→', 'b'], ['order-view.data.user.name:', 'Ada', '→', 'Bo']]);
    // the parents stay as they were
    expect([isData(vm, 'data'), isData(vm.data, 'user')]).toEqual([true, true]);
  });

  it('pauses on a change of the page, not on an edit in the panel', async () => {
    const { hooks, id, vm } = await setup();
    hooks.setPropertyWatch(id, 'note', PAUSE, true);
    expect(hooks.setPropertyById(id, 'note', 'x')).toEqual({ ok: true });
    await Promise.resolve();
    vm.note = 'y';
    expect(lines()).toEqual([['order-view.note:', '', '→', 'x'], ['order-view.note:', 'x', '→', 'y', HINT]]);
  });

  it('says why no observer is possible and leaves the object as it is', async () => {
    const { hooks, id, vm, expand } = await setup();
    const { limits, sealed, closed, fixed } = vm.data;
    const cases: Array<[string, any, string, string]> = [['limits', limits, 'max', 'frozen'], ['sealed', sealed, 'a', 'fixed'], ['closed', closed, 'a', 'fixed'], ['fixed', fixed, 'readOnly', 'frozen'], ['fixed', fixed, 'hidden', 'fixed']];
    for (const [holder, object, key, watchReason] of cases) {
      const before = Object.getOwnPropertyDescriptors(object);
      expect(row(expand(holder), key)).toMatchObject({ watchable: false, watchReason });
      expect(hooks.setPropertyWatch(id, ['data', holder, key], LOG, true)).toEqual({ error: `data.${holder}.${key} is not observed yet` });
      expect(Object.getOwnPropertyDescriptors(object)).toEqual(before);
    }
  });

  it('creates no observer for a getter that nothing observes', async () => {
    const { hooks, id, vm } = await setup();
    expect(row(hooks.getComputedProperties(id), 'total')).toMatchObject({ watchable: false, watchReason: 'getter' });
    expect(hooks.setPropertyWatch(id, 'total', LOG, true)).toEqual({ error: 'total is not observed yet' });
    expect([Object.hasOwn(vm, 'total'), !!vm.$observers.total]).toEqual([false, false]);
  });
});

/** aurelia-binding: ObserverLocator, SetterObserver and its subscriber collection, copied down to what the hook touches */
class V1SetterObserver {
  _context0: any; _callable0: any; _context1: any; _callable1: any; _context2: any; _callable2: any;
  observing = false;
  constructor(private obj: any, private name: string) {}
  hasSubscribers() { return !!(this._context0 || this._context1 || this._context2); }
  subscribe(context: any, callable: any) {
    if (!this.observing) {
      this.observing = true;
      let current = this.obj[this.name];
      Object.defineProperty(this.obj, this.name, {
        configurable: true,
        enumerable: true,
        get: () => current,
        set: (next) => {
          const old = current;
          current = next;
          void Promise.resolve().then(() => ([0, 1, 2] as const).forEach((i) => this[`_context${i}`] && this[`_callable${i}`].call(this[`_context${i}`], next, old)));
        },
      });
    }
    const free = ([0, 1, 2] as const).find((i) => !this[`_context${i}`])!;
    this[`_context${free}`] = context;
    this[`_callable${free}`] = callable;
  }
  unsubscribe(context: any, callable: any) {
    for (const i of [0, 1, 2] as const) if (this[`_context${i}`] === context && this[`_callable${i}`] === callable) this[`_context${i}`] = this[`_callable${i}`] = null;
  }
}
class V1Locator {
  getArrayObserver() {}
  getObserver(obj: any, name: string) {
    if (!obj.__observers__) Object.defineProperty(obj, '__observers__', { value: {} });
    return (obj.__observers__[name] ??= new V1SetterObserver(obj, name));
  }
}

describe('watches on fields Aurelia does not observe, Aurelia 1', () => {
  it('uses the ObserverLocator of the app and keeps the mark, for a component and a service', async () => {
    document.body.innerHTML = '<div id="host"></div>';
    const cart = new CartStore();
    const viewModel = { note: '', limits: Object.freeze({ max: 9 }) } as any;
    const host = document.getElementById('host') as any;
    const root = { parent: null, _resolvers: new Map<unknown, unknown>([[CartStore, { strategy: 0, state: cart }], [V1Locator, { strategy: 0, state: new V1Locator() }]]) };
    const controller = { behavior: { elementName: 'app' }, viewModel, view: { bindings: [], controllers: [], children: [] }, container: { parent: root, element: host, _resolvers: new Map() }, isBound: true, isAttached: true };
    host.au = { controller };
    host.aurelia = { root: controller, container: root, host };
    const { hooks } = install({}) as any;
    const id = hooks.getComponentTreeV2().apps[0].componentId;
    const note = () => row(hooks.getComponentByKey(id).properties, 'note');
    const turn = () => new Promise((done) => setTimeout(done, 0));

    expect(note()).toMatchObject({ watchable: true, observe: 'none' });
    expect(hooks.setPropertyWatch(id, 'note', LOG)).toEqual({ error: 'note is not observed yet' });
    expect([isData(viewModel, 'note'), '__observers__' in viewModel]).toEqual([true, false]);
    expect(hooks.setPropertyWatch(id, ['limits', 'max'], LOG, true)).toEqual({ error: 'limits.max is not observed yet' });

    expect(hooks.setPropertyWatch(id, 'note', LOG, true)).toEqual(LOG);
    hooks.watchComponent(id);
    expect(note()).toMatchObject({ watch: LOG, observe: 'none' });
    viewModel.note = 'x';
    await turn();
    const binding = { call() {} };
    viewModel.__observers__.note.subscribe('Binding:source', binding);
    expect(note().observe).toBeUndefined();
    viewModel.__observers__.note.unsubscribe('Binding:source', binding);
    hooks.setPropertyWatch(id, 'note', OFF);
    expect(note()).toMatchObject({ watch: null, observe: 'none' });

    expect(hooks.setPropertyWatch(SERVICE, 'note', LOG, true)).toEqual(LOG);
    cart.note = 'b';
    await turn();
    expect(lines()).toEqual([['app.note:', '', '→', 'x'], ['CartStore.note:', '', '→', 'b']]);
  });
});
