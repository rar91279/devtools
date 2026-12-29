import { describe, it, expect, mock } from 'bun:test';
import { ChromeTest } from './setup';
import { createFixture } from '@aurelia/testing';
import { IObserverLocator, tasksSettled } from '@aurelia/runtime';
import { computed, IPlatform, observable, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { memberSource, watchSource } from '@/hook/reactivity';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';

type Getter = (this: any) => unknown;

const NAMES = ['listed', 'asked', 'synced', 'both', 'plain'];

// The decorator is called by hand, so the test holds the getter the app wrote and not only the one Aurelia puts in its place
function orderClass() {
  const runs = mock((_name: string) => {});
  const written: Record<string, Getter> = {};
  class Order { amount = 1; }
  const add = (name: string, decorate?: any, set?: (this: any, value: number) => void) => {
    const getter: Getter = function () { runs(name); return this.amount * 2; };
    written[name] = getter;
    Object.defineProperty(Order.prototype, name, { get: decorate ? decorate(getter, { kind: 'getter', name }) : getter, set, configurable: true });
  };
  add('listed', computed({ deps: ['amount'], flush: 'sync' }));
  add('asked', computed(((order: any) => order.amount) as any));
  add('synced', computed({ flush: 'sync' }));
  add('both', computed({ deps: ['amount'] }), function (value) { this.amount = value / 2; });
  add('plain');
  return { Order, written, runs };
}

async function render(template = '') {
  const { Order, written, runs } = orderClass();
  const { appHost, component, container, startPromise, stop } = createFixture(template, Order, [Registration.instance(IPlatform, PLATFORM)]);
  await startPromise;
  return { appHost, order: component as any, written, runs, stop, locator: container.get(IObserverLocator) };
}

const isAppGetter = (order: object, name: string, getter: Getter) => memberSource({ viewModel: order }, name) === getter;

describe('memberSource of an Aurelia 2 getter with @computed', () => {
  it.each(NAMES)('finds the getter %s while nothing observes it, runs nothing and adds nothing', async (name) => {
    const { order, written, runs, stop } = await render();
    const keys = Reflect.ownKeys(order).join();
    expect(isAppGetter(order, name, written[name])).toBe(true);
    expect(Reflect.ownKeys(order).join()).toBe(keys);
    expect(runs).not.toHaveBeenCalled();
    await stop(true);
  });

  it.each(NAMES)('leaves the observer of the app for %s to the app, and finds the getter then too', async (name) => {
    const { order, written, runs, stop, locator } = await render();
    expect(isAppGetter(order, name, written[name])).toBe(true);
    const handleChange = mock();
    const observer = locator.getObserver(order, name) as any;
    observer.subscribe({ handleChange });
    void observer.getValue();
    expect(order[name]).toBe(2);
    runs.mockClear();
    expect(isAppGetter(order, name, written[name])).toBe(true);
    expect(runs).not.toHaveBeenCalled();
    expect(locator.getObserver(order, name) === observer).toBe(true);
    order.amount = 4;
    await tasksSettled();
    expect(handleChange.mock.calls.map(([value]) => value)).toEqual([8]);
    expect(order[name]).toBe(8);
    await stop(true);
  });

  it('finds the getters that a template reads, and the view still follows', async () => {
    const { appHost, order, written, stop } = await render('${listed} ${asked} ${synced} ${both} ${plain}');
    expect(appHost.textContent).toBe('2 2 2 2 2');
    expect(NAMES.filter((name) => !isAppGetter(order, name, written[name]))).toEqual([]);
    order.amount = 3;
    await tasksSettled();
    expect(appHost.textContent).toBe('6 6 6 6 6');
    await stop(true);
  });

  it('finds the getter behind a watch that names it', async () => {
    const { order, written, stop } = await render();
    expect(watchSource({ viewModel: order, definition: { watches: [{ expression: 'amount', callback: 'listed' }] } }, 0) === written.listed).toBe(true);
    await stop(true);
  });

  it('answers with an error, never a throw, when an accessor makes its observer in another way', () => {
    class Status { @observable state = 'open'; }
    const odd = (getObserver: unknown) => Object.defineProperty({}, 'state', { get: Object.assign(() => 1, { getObserver }) });
    const error = { error: 'state is not a method or getter of this component' };
    expect(memberSource({ viewModel: new Status() }, 'state')).toEqual(error);
    expect(memberSource({ viewModel: odd(() => undefined) }, 'state')).toEqual(error);
    expect(memberSource({ viewModel: odd((_: unknown, locator: any) => locator.getObserver()) }, 'state')).toEqual(error);
  });
});

describe('Sources and Editor of a Computed row with @computed', () => {
  it('open the getter of the app through the code the panel sends', async () => {
    document.body.innerHTML = '';
    const { Order, written, runs } = orderClass();
    const el = document.body.appendChild(document.createElement('order-page')) as any;
    el.$au = { 'au:resource:custom-element': { definition: { name: 'order-page' }, viewModel: new Order(), vmKind: 'customElement', bindings: [], children: [], host: el } };
    const page = globalThis as any;
    const before = { hook: page.__AURELIA_DEVTOOLS_GLOBAL_HOOK__, inspect: page.inspect };
    page.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = install(undefined as any).hooks;
    page.inspect = mock();
    ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
    try {
      const id = page.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getCustomElementInfo(el, false).customElementInfo.instanceId;
      const host = new SidebarDebugHost();
      expect(await host.openMemberSource(id, 'listed')).toBe(true);
      expect(page.inspect.mock.calls.map(([fn]: [Getter]) => fn === written.listed)).toEqual([true]);
      const find = mock(async (_text: string) => null);
      await host.locateForEditor({ kind: 'member', id, member: 'listed', componentName: 'order-page' }, find);
      expect(find.mock.calls).toEqual([[String(written.listed)]]);
      expect(runs.mock.calls.filter(([name]) => name === 'plain')).toEqual([]);
    } finally {
      page.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = before.hook;
      page.inspect = before.inspect;
    }
  });
});
