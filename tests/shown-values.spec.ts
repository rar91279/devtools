import { describe, it, expect, beforeEach, afterEach, mock, jest, type Mock } from 'bun:test';
import { ChromeTest } from './setup';
import { DI, INode, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { SidebarApp } from '@/sidebar/sidebar-app';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { InspectorView } from '@/sidebar/components/inspector-view';
import { PANEL_VISIBILITY_EVENT, type Property } from '@/shared/types';

const HOOK = '__AURELIA_DEVTOOLS_GLOBAL_HOOK__';
const w = window as any;

/** A real hook and a page component behind the debug host of a real shell; evals answer by value, as in DevTools */
describe('Shown values follow the page', () => {
  let app: any;
  let evals: string[];
  let answers: { hold: boolean; waiting: Array<() => void> };
  let running: boolean;

  const settle = async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  /** Lets the page run: the message of the last read arrives */
  const pageRuns = async () => {
    await new Promise<void>((resolve) => {
      const { port1, port2 } = new MessageChannel();
      port1.onmessage = () => (port1.close(), resolve());
      port2.postMessage(0);
    });
    await settle();
  };
  const seconds = async (n: number) => {
    for (let i = 0; i < n; i++) {
      if (running) await pageRuns();
      jest.advanceTimersByTime(1000);
      await settle();
    }
  };
  const reads = () => evals.filter((code) => code.includes('ask.element')).length;
  const row = (name: string, rows: Property[] = [...app.selectedElement.bindables, ...app.selectedElement.properties]) => rows.find((r) => r.name === name)!;
  const child = (parent: Property, name: string) => row(name, parent.expandedValue!.properties);
  const open = async (target: Property) => {
    target.expandedValue = (await app.debugHost.getExpandedValue(target.debugId))!;
    target.isExpanded = true;
  };

  function component(viewModel: object, attributes: Record<string, object> = {}) {
    const el = document.createElement('page-part') as any;
    const controller = (kind: string, name: string, vm: any) => ({ definition: { name, key: `au:resource:${kind}:${name}`, bindables: vm.bindables ?? {} }, viewModel: vm, host: el });
    el.$au = { 'au:resource:custom-element': controller('custom-element', 'page-part', viewModel) };
    for (const [name, vm] of Object.entries(attributes)) el.$au[`au:resource:custom-attribute:${name}`] = controller('custom-attribute', name, vm);
    document.body.append(el);
    return el;
  }
  const select = async (viewModel: object, attributes?: Record<string, object>) => {
    const info = JSON.parse(JSON.stringify(w[HOOK].getCustomElementInfo(component(viewModel, attributes), false)));
    app.onElementPicked(info);
    await settle();
    return info.customElementInfo.instanceId as string;
  };

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    document.body.innerHTML = '';
    running = true;
    evals = [];
    answers = { hold: false, waiting: [] };
    w[HOOK] = install(undefined as any).hooks;
    ChromeTest.setEvalImplementation((expression: string, callback: (result: any) => void) => {
      evals.push(expression);
      const result = (0, eval)(expression);
      const answer = () => callback?.(result === undefined ? undefined : JSON.parse(JSON.stringify(result)));
      if (answers.hold && expression.includes('ask.element')) answers.waiting.push(answer);
      else answer();
    });
    const host = new SidebarDebugHost();
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, host)).get(SidebarApp) as any;
    app.followChromeSelection = false;
    window.addEventListener(PANEL_VISIBILITY_EVENT, app.onSurfaceVisibility);
  });

  afterEach(() => {
    window.removeEventListener(PANEL_VISIBILITY_EVENT, app.onSurfaceVisibility);
    app.clearSelection();
    delete w[HOOK];
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  const show = (visible: boolean) => window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible } }));

  it('shows a plain field without an observer within a second, and leaves the other rows alone', async () => {
    const vm = { quantity: 3, label: 'a', items: [1, 2] };
    await select(vm);
    app.inspector = { notifyPropertyChanged: mock() };
    const [quantity, label, items] = [row('quantity'), row('label'), row('items')];
    const before = JSON.stringify([label, items]);
    vm.quantity = 1;
    await seconds(1);
    expect([row('quantity') === quantity, quantity.value, quantity.isChanged]).toEqual([true, 1, true]);
    expect(JSON.stringify([label, items])).toBe(before);
    expect(app.inspector.notifyPropertyChanged).toHaveBeenCalledTimes(1);
    vm.items.push(3);
    await seconds(1);
    expect(items.value).toBe('Array(3) [1, 2, 3]');
    await seconds(3);
    expect(app.inspector.notifyPropertyChanged).toHaveBeenCalledTimes(2);
  });

  it('reads the updates again when the surface is shown', () => {
    app.inspector = { notifyPropertyChanged: mock(), loadUpdates: mock() };
    show(false);
    expect(app.inspector.loadUpdates).not.toHaveBeenCalled();
    show(true);
    expect(app.inspector.loadUpdates).toHaveBeenCalledTimes(1);
  });

  it('keeps the rows and what is open when Elements reports the selected component once more, not for another one', async () => {
    const vm = { quantity: 3, order: { status: 'new' } };
    const el = component(vm);
    const read = () => JSON.parse(JSON.stringify(w[HOOK].getCustomElementInfo(el, false)));
    app.onElementPicked(read());
    await settle();
    const [quantity, order] = [row('quantity'), row('order')];
    await open(order);
    vm.quantity = 4;
    app.onElementPicked({ ...read(), __selectedElement: 'page-part' });
    expect([row('quantity') === quantity, quantity.value, row('order') === order, order.isExpanded, child(order, 'status').value]).toEqual([true, 4, true, true, 'new']);
    await select({ quantity: 9 });
    expect([row('quantity') === quantity, row('quantity').value]).toEqual([false, 9]);
  });

  it('follows open objects, lists and Map entries at every level and keeps them open', async () => {
    const vm: any = { order: { status: 'new', lines: [{ n: 1 }] }, roles: new Map([['admin', { n: 1 }]]) };
    await select(vm);
    const order = row('order');
    await open(order);
    const lines = child(order, 'lines');
    await open(lines);
    const line = child(lines, '0');
    await open(line);
    const roles = row('roles');
    await open(roles);
    const entry = child(roles, '[0]');
    await open(entry);
    vm.order.status = 'paid';
    vm.order.lines[0].n = 2;
    vm.roles.set('admin', { n: 5 });
    await seconds(1);
    expect(order.value).toBe('{status: "paid", lines: […]}');
    expect([child(order, 'status').value, child(line, 'n').value, child(entry, 'value').value]).toEqual(['paid', 2, '{n: 5}']);

    vm.order = { status: 'sent', lines: [{ n: 7 }, { n: 8 }] };
    vm.roles.set('guest', { n: 0 });
    await seconds(1);
    expect([order.isExpanded, lines.isExpanded, line.isExpanded, child(line, 'n').value]).toEqual([true, true, true, 7]);
    expect(lines.expandedValue!.properties.map((r) => [r.name, r === line, r.value])).toEqual([['0', true, '{n: 7}'], ['1', false, '{n: 8}']]);
    expect(roles.expandedValue!.properties.map((r) => r.name)).toEqual(['size', '[0]', '[1]']);
    expect(row('[1]', roles.expandedValue!.properties).isChanged).toBe(true);
  });

  it('adds a field the page adds and drops one it deletes', async () => {
    const vm: any = { a: 1, b: 2 };
    await select(vm);
    const a = row('a');
    delete vm.b;
    vm.c = null;
    await seconds(1);
    expect(app.selectedElement.properties.map((r: Property) => [r.name, r === a])).toEqual([['a', true], ['c', false]]);
    vm.c = new Date(0);
    await seconds(1);
    expect([row('c').type, row('c').value]).toEqual(['date', 'Date 1970-01-01T00:00:00.000Z']);
    vm.c = { n: 1 };
    await seconds(1);
    await open(row('c'));
    expect(child(row('c'), 'n').value).toBe(1);
  });

  it('follows the bindables of custom attributes', async () => {
    const tip = { bindables: { text: {} }, text: 'a' };
    await select({ x: 1 }, { tip });
    tip.text = 'b';
    await seconds(1);
    expect(app.selectedElementAttributes[0].bindables[0].value).toBe('b');
  });

  it('keeps the text of an open field and shows the page value once it closes', async () => {
    const vm = { quantity: 3, other: 1 };
    await select(vm);
    const quantity = row('quantity');
    quantity.isEditing = true;
    vm.quantity = 1;
    vm.other = 2;
    await seconds(1);
    expect([quantity.isEditing, quantity.value, quantity.heldValue?.value, row('other').value]).toEqual([true, 3, 1, 2]);
    vm.quantity = 3;
    await seconds(1);
    expect(quantity.heldValue).toBeNull();
    delete (vm as any).quantity;
    await seconds(1);
    expect(row('quantity') === quantity).toBe(true);
    quantity.isEditing = false;
    await seconds(1);
    expect(app.selectedElement.properties.map((r: Property) => r.name)).toEqual(['other']);
  });

  it('leaves a value whose write is on its way', async () => {
    const vm = { quantity: 3 };
    await select(vm);
    Object.assign(row('quantity'), { value: 9, isPending: true });
    await seconds(1);
    expect(row('quantity').value).toBe(9);
  });

  it('never rolls back a push that came while the read was open', async () => {
    const vm = { value: 1, other: 1 };
    const id = await select(vm);
    answers.hold = true;
    vm.other = 2;
    await seconds(1);
    app.onHookEvents([{ kind: 'property-changed', seq: 1, t: 0, payload: { componentId: id, propertyName: 'value', propertyType: 'property', oldValue: 1, newValue: 2, newType: 'number', timestamp: 0 } }]);
    answers.waiting.shift()!();
    await settle();
    expect([row('value').value, row('other').value]).toEqual([2, 2]);
  });

  it('asks nothing while a read is open, and nothing while the inspector is hidden or Settings covers it', async () => {
    await select({ x: 1 });
    answers.hold = true;
    await seconds(5);
    expect(reads()).toBe(1);
    answers.hold = false;
    answers.waiting.shift()!();
    await settle();
    await seconds(1);
    expect(reads()).toBe(2);
    show(false);
    await seconds(5);
    expect(reads()).toBe(2);
    show(true);
    await settle();
    expect(reads()).toBe(3);
    app.openSettings(null);
    await seconds(5);
    expect(reads()).toBe(3);
  });

  it('does not ask again while the page stands at a breakpoint; Refresh does', async () => {
    const vm = { x: 1 };
    await select(vm);
    await seconds(1);
    running = false;
    await seconds(1);
    vm.x = 2;
    const before = w[HOOK].getComponentByKey;
    w[HOOK].getComponentByKey = mock(before);
    w[HOOK].valueReads.add(location.pathname);
    await seconds(5);
    expect(w[HOOK].getComponentByKey).not.toHaveBeenCalled();
    await app.readValues(true);
    expect(row('x').value).toBe(2);
    vm.x = 5;
    app.onValueWritten(app.selectedComponentKey);
    await settle();
    expect(row('x').value).toBe(5);
    running = true;
    vm.x = 3;
    await seconds(2);
    expect(row('x').value).toBe(3);
  });

  it('stops for a component that is gone and starts when it is back or another one is selected', async () => {
    await select({ x: 1 });
    const el = document.querySelector('page-part') as any;
    const controller = el.$au['au:resource:custom-element'];
    controller.isActive = false;
    await seconds(1);
    const stopped = reads();
    await seconds(5);
    expect(reads()).toBe(stopped);
    controller.isActive = true;
    controller.viewModel.x = 2;
    app.onHookEvents([{ kind: 'tree-changed', seq: 1, t: 0, payload: { added: [], removed: [] } }]);
    await settle();
    expect(row('x').value).toBe(2);
    await seconds(1);
    expect(reads()).toBe(stopped + 2);
  });

  it('gives a slow page a longer pause', async () => {
    await select({ x: 1 });
    app.debugHost.readShownValues = mock(async () => ({ element: { bindables: [], properties: [{ name: 'x', type: 'number', value: 1 }], overrideContext: [], controller: [] }, attributes: [], computed: null, ms: 30 }));
    const asked = app.debugHost.readShownValues as Mock<any>;
    await seconds(1);
    expect(asked).toHaveBeenCalledTimes(1);
    await seconds(2);
    expect(asked).toHaveBeenCalledTimes(1);
    await seconds(1);
    expect(asked).toHaveBeenCalledTimes(2);
  });

  it('reads at once after a write, and drops the answer of a component that is no longer selected', async () => {
    const vm = { step: 1, changes: 0 };
    const id = await select(vm);
    vm.changes = 1;
    app.onValueWritten('aui-999');
    expect(reads()).toBe(0);
    app.onValueWritten(id);
    await settle();
    expect(row('changes').value).toBe(1);
    answers.hold = true;
    vm.changes = 2;
    app.onValueWritten(id);
    await select({ changes: 7 });
    answers.waiting.shift()!();
    await settle();
    expect(row('changes').value).toBe(7);
  });

  describe('Computed', () => {
    let runs: number;
    class Cart {
      value = 1;
      $observers = { doubled: {} };
      get doubled() {
        return this.value * 2;
      }
      get total() {
        return ++runs;
      }
    }
    const inspect = async (vm: object) => {
      runs = 0;
      await select(vm);
      const view = DI.createContainer().register(Registration.instance(SidebarDebugHost, app.debugHost), Registration.instance(INode, document.createElement('div'))).get(InspectorView) as any;
      view.component = app.selectedElement;
      await view.loadEnhancedInfo();
      app.inspector = view;
      return view;
    };
    const values = (view: any) => view.computedProperties.map((c: any) => [c.name, c.row.value, !!c.pending]);

    it('follows its source while the section is open, and never runs a getter shown as (…)', async () => {
      const vm = new Cart();
      const view = await inspect(vm);
      const [doubled] = view.computedProperties;
      view.expandedSections.computed = false;
      vm.value = 4;
      await seconds(1);
      expect(values(view)[0][1]).toBe(2);
      view.expandedSections.computed = true;
      await seconds(10);
      expect(values(view)).toEqual([['doubled', 8, false], ['total', undefined, true]]);
      expect([view.computedProperties[0] === doubled, runs]).toEqual([true, 0]);
      expect(view.currentComputed.map((c: any) => [c.name, c.value])).toEqual([['doubled', '8'], ['total', undefined]]);
    });

    it('keeps the value of a getter that ran on request without running it again', async () => {
      const view = await inspect(new Cart());
      view.expandedSections.computed = true;
      await view.readComputed('total');
      await seconds(3);
      expect(values(view)).toEqual([['doubled', 2, false], ['total', 1, false]]);
      expect(runs).toBe(1);
    });

    it('follows the open value of a getter that ran on request without running it again', async () => {
      const order = { status: 'new', customer: { name: 'Ann' } };
      class Picker {
        get picked() {
          runs++;
          return order;
        }
        set picked(_order) {}
      }
      const view = await inspect(new Picker());
      view.expandedSections.computed = true;
      await view.readComputed('picked');
      const { row: picked } = view.computedProperties[0];
      await open(picked);
      await open(child(picked, 'customer'));
      await seconds(70);
      order.status = 'paid';
      order.customer.name = 'Ben';
      await seconds(1);
      expect([child(picked, 'status').value, child(child(picked, 'customer'), 'name').value]).toEqual(['paid', 'Ben']);
      expect([picked.value, view.currentComputed[0].value]).toEqual(Array(2).fill('{status: "paid", customer: {…}}'));
      expect([view.computedProperties[0].row === picked, runs]).toEqual([true, 1]);
    });
  });
});
