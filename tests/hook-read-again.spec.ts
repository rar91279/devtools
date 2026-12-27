import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { Scope } from '@aurelia/runtime';
import { install } from '@/hook/install';

function component(viewModel: Record<string, unknown>) {
  const el = document.createElement('row-holder');
  (el as any).$au = { 'au:resource:custom-element': { definition: { name: 'row-holder', key: 'au:resource:custom-element:row-holder', bindables: {} }, viewModel, scope: Scope.create(viewModel, null, true), host: el } };
  document.body.appendChild(el);
  return el;
}

describe('A component read again and again', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  let lookup: Record<number, any>;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    ({ hooks, debugValueLookup: lookup } = install(undefined as any));
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  const read = (id: string) => Object.fromEntries((hooks.getComponentByKey(id) as any).properties.map((p: any) => [p.name, p]));
  const open = (row: any): any[] => hooks.getExpandedDebugValueForId(row.debugId)!.properties;
  const idOf = (el: Element) => hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;

  it('gives the rows of open lists, objects and Map entries the same ids, and keeps nothing of older reads', () => {
    const vm = { users: [{ name: 'Ann' }, { name: 'Ben' }], order: { status: 'new' }, roles: new Map([['admin', { n: 1 }]]) };
    const id = idOf(component(vm));
    const all = () => {
      const { users, order, roles } = read(id);
      const [first] = open(users);
      const entry = open(roles)[1];
      return [...open(users), ...open(first), ...open(order), ...open(entry), ...open(open(entry)[1])].map((row) => [row.name, row.debugId]);
    };
    const before = all();
    const kept = Object.keys(lookup).length;
    for (let i = 0; i < 20; i++) all();
    expect(all()).toEqual(before);
    expect(Object.keys(lookup)).toHaveLength(kept);
  });

  it('lists the items of an array as before: holes and functions are left out', () => {
    const list: unknown[] = ['a', () => 1, 'c'];
    list.length = 5;
    list[4] = null;
    const { list: row } = read(idOf(component({ list })));
    expect(open(row).map((r) => [r.name, r.value, r.canEdit])).toEqual([['0', 'a', true], ['2', 'c', true], ['4', 'null', true]]);
  });

  it('forgets the children of an object the page replaces at every read, and keeps those read a moment ago', () => {
    const vm = { order: { status: 0 } };
    const id = idOf(component(vm));
    const counts: number[] = [];
    for (let i = 0; i < 200; i++) {
      vm.order = { status: i };
      open(read(id).order);
      counts.push(Object.keys(lookup).length);
    }
    expect(counts[199]).toBe(counts[99]);
    const [status] = open(read(id).order);
    for (let i = 0; i < 5; i++) read(id);
    expect(lookup[status.debugId].value).toBe(199);
  });

  it('opens the value of a getter that ran on request after any number of reads', () => {
    class Picker {
      order = { customer: { name: 'Ann' } };
      get picked() {
        return this.order;
      }
      set picked(order) {
        this.order = order;
      }
    }
    const id = idOf(component(new Picker() as any));
    const { row } = hooks.readComputed(id, 'picked') as any;
    for (let i = 0; i < 150; i++) hooks.getComputedProperties(id);
    expect(open(row).map((r) => r.name)).toEqual(['customer']);
    expect(hooks.copyValueForId(row.debugId)).toContain('Ann');
  });

  it('keeps the children open in the Scope chain while the component is read on', () => {
    const id = idOf(component({ order: { customer: { address: { city: 'Bonn' } } } }));
    const chain = hooks.getScopeChain({ componentId: id }) as any;
    const [customer] = open(chain.frames[0].rows.find((r: any) => r.name === 'order'));
    open(read(id).order);
    const [address] = open(customer);
    for (let i = 0; i < 150; i++) read(id);
    expect(open(customer).map((r) => r.name)).toEqual(['address']);
    expect(open(address).map((r) => r.value)).toEqual(['Bonn']);
  });

  it('holds nothing in the Scope chain for the reads that follow a replaced object', () => {
    const vm = { order: { status: 0 } };
    const id = idOf(component(vm));
    const chain = hooks.getScopeChain({ componentId: id }) as any;
    open(chain.frames[0].rows.find((r: any) => r.name === 'order'));
    const counts: number[] = [];
    for (let i = 0; i < 200; i++) {
      vm.order = { status: i };
      hooks.getExpandedDebugValueForId(read(id).order.debugId, true);
      counts.push(Object.keys(lookup).length);
    }
    expect(counts[199]).toBe(counts[99]);
  });

  it('runs no getter that Aurelia does not run itself', () => {
    let runs = 0;
    class Cart {
      items = [1];
      get total() {
        return ++runs;
      }
    }
    const id = idOf(component(new Cart() as any));
    for (let i = 0; i < 10; i++) {
      read(id);
      expect((hooks.getComputedProperties(id) as any[]).map((c) => [c.name, c.pending])).toEqual([['total', true]]);
    }
    expect(runs).toBe(0);
  });
});
