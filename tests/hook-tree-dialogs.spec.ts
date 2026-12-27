import { describe, it, expect, beforeEach, afterEach, jest, mock } from 'bun:test';
import { buildTree, buildV1Tree, collectIds, createTreeObserver, walkAll, walkV1Controllers } from '@/hook/tree';
import type { ComponentNode, ComponentTreeSnapshot } from '@/shared/types';

type Fake = Record<string, any>;
type Row = [name: string, dialog: true | undefined, appIndex: number, children: Row[]];

let ids: WeakMap<object, string>;
let next: number;
const getId = (c: object) => {
  if (!ids.has(c)) ids.set(c, `aui-${++next}`);
  return ids.get(c)!;
};
const rows = (nodes: ComponentNode[]): Row[] => nodes.map((n) => [n.name, n.dialog, n.appIndex, rows(n.children)]);
const appsOf = (tree: unknown) => rows((tree as ComponentTreeSnapshot).apps);

const iface = (friendlyName: string) => ({ friendlyName });
const resolver = (state: unknown) => ({ $isResolver: true, _strategy: 0, _state: state });
function v2Container(service?: object) {
  return { parent: null, _r: new Map<unknown, unknown>([[iface('IContainer'), resolver(null)], ...(service ? [[iface('IDialogService'), resolver(service)] as [unknown, unknown]] : [])]) };
}
function v2(name: string, more: Fake = {}): Fake {
  const host = document.createElement(name) as any;
  const c: Fake = { vmKind: 'customElement', definition: { name }, viewModel: {}, host, isActive: true, children: null, parent: null, ...more };
  host.$au = { 'au:resource:custom-element': c };
  for (const child of c.children ?? []) child.parent = c;
  return c;
}
const v1View = (controllers: Fake[], firstChild: Node | null = null) => ({ controllers, controller: null, firstChild, lastChild: firstChild });
const v1 = (name: string, children: Fake[] = [], more: Fake = {}): Fake => ({ behavior: { properties: [], elementName: name }, viewModel: {}, container: {}, view: v1View(children), ...more });
const v1Container = (service: object) => ({ parent: null, _resolvers: new Map([['key', { strategy: 0, state: service }]]) });
const v1Service = (controllers: Fake[]) => ({ controllers, open() {}, hasOpenDialog: controllers.length > 0 });

beforeEach(() => {
  ids = new WeakMap();
  next = 0;
  document.body.innerHTML = '';
});

describe('open dialogs in the tree of Aurelia 2', () => {
  const app = (...open: Fake[]) => {
    const service = { controllers: open.map((controller) => ({ controller })) };
    const root = v2('app', { container: v2Container(service), children: [v2('counter')] });
    document.body.append(root.host, ...open.map((c) => c.host));
    return { root, service };
  };

  it('lists each with everything below it under the root of its app, and not once it is closed', () => {
    const { root, service } = app(v2('fixture-dialog', { children: [v2('user-card')] }), v2('second-dialog'));
    expect(appsOf(buildTree([root], getId))).toEqual([['app', undefined, 0, [
      ['counter', undefined, 0, []],
      ['fixture-dialog', true, 0, [['user-card', undefined, 0, []]]],
      ['second-dialog', true, 0, []],
    ]]]);
    service.controllers.length = 0;
    expect(appsOf(buildTree([root], getId))).toEqual([['app', undefined, 0, [['counter', undefined, 0, []]]]]);
  });

  it('finds what is composed late inside a dialog', () => {
    const dialog = v2('fixture-dialog');
    const { root } = app(dialog);
    const late = v2('late-card', { parent: dialog });
    dialog.host.append(late.host);
    expect(appsOf(buildTree([root], getId))[0][3][1]).toEqual(['fixture-dialog', true, 0, [['late-card', undefined, 0, []]]]);
  });

  it('marks a dialog whose host stands inside the app, and lists it once', () => {
    const dialog = v2('fixture-dialog');
    const { root } = app(dialog);
    root.host.append(dialog.host);
    expect(appsOf(buildTree([root], getId))[0][3].map(([name, mark]) => [name, mark])).toEqual([['counter', undefined], ['fixture-dialog', true]]);
  });

  it('puts a dialog under the app that owns the service, and leaves out one that closes', () => {
    const { root } = app(v2('fixture-dialog'), v2('closing-dialog', { isActive: false }));
    const other = v2('other-app', { container: v2Container() });
    expect(appsOf(buildTree([other, root], getId))).toEqual([['other-app', undefined, 0, []], ['app', undefined, 1, [['counter', undefined, 1, []], ['fixture-dialog', true, 1, []]]]]);
  });

  it('gives the ids walk and the walk of all components the same ones', () => {
    const { root } = app(v2('fixture-dialog'));
    const listed = JSON.stringify(buildTree([root], getId)).match(/aui-\d+/g);
    expect(collectIds([root], getId).ids).toEqual(listed!);
    expect(walkAll([root], []).map(({ controller }) => getId(controller))).toEqual(listed!);
  });
});

describe('open dialogs in the tree of Aurelia 1', () => {
  const app = (...open: Fake[]) => v1('app', [v1('counter')], { container: v1Container(v1Service(open.map((controller) => ({ controller })))) });

  it('lists each with everything below it under the root of its app', () => {
    const root = app(v1('fixture-dialog', [v1('ux-dialog')]), v1('second-dialog'));
    expect(appsOf(buildV1Tree([root], getId))).toEqual([['app', undefined, 0, [
      ['counter', undefined, 0, []],
      ['fixture-dialog', true, 0, [['ux-dialog', undefined, 0, []]]],
      ['second-dialog', true, 0, []],
    ]]]);
    expect(walkAll([], [root])).toHaveLength(5);
  });

  it('passes over a dialog that has only a view', () => {
    expect(appsOf(buildV1Tree([app(v1View([]))], getId))).toEqual([['app', undefined, 0, [['counter', undefined, 0, []]]]]);
  });

  it('stay out of the walk below one component', () => {
    expect([...walkV1Controllers([app(v1('fixture-dialog'))])]).toHaveLength(2);
  });
});

describe('tree observer and open dialogs', () => {
  const observers: FakeObserver[] = [];
  class FakeObserver {
    targets: Array<[Node, boolean]> = [];
    constructor(public callback: (records: unknown[]) => void) {
      observers.push(this);
    }
    observe(target: Node, options: MutationObserverInit) {
      this.targets.push([target, !!options.subtree]);
    }
    disconnect() {
      this.targets = [];
    }
  }
  const watched = (target: Node) => observers.flatMap((o) => o.targets).filter(([node]) => node === target).map(([, subtree]) => subtree);
  const fire = (target: Node) => observers.filter((o) => o.targets.some(([node]) => node === target)).forEach((o) => o.callback([{ target }]));
  const observe = (roots: Fake[], v1Roots?: Fake[]) => {
    const emit = mock();
    const timers: number[] = [];
    const observer = createTreeObserver({
      getRoots: () => roots,
      getV1Roots: () => (v1Roots ? { roots: v1Roots, hosts: [document.body.appendChild(document.createElement('main'))] } : null),
      getId,
      emit,
      setTimeout: (fn, ms) => (timers.push(ms), setTimeout(fn, ms)),
      clearTimeout: (h) => clearTimeout(h),
      MutationObserver: FakeObserver as unknown as typeof MutationObserver,
    });
    observer.setActive(true);
    return { emit, timers, observer };
  };

  beforeEach(() => {
    jest.useFakeTimers();
    observers.length = 0;
  });
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('sends a tree change when a dialog opens, also one listed only after its transition, and when it closes', () => {
    const service: Fake = { controllers: [] };
    const root = v2('app', { container: v2Container(service) });
    document.body.append(root.host);
    const { emit } = observe([root]);
    expect(watched(document.body)).toEqual([false]);

    const dialog = v2('fixture-dialog');
    document.body.append(dialog.host);
    fire(document.body);
    jest.advanceTimersByTime(200);
    expect(emit).not.toHaveBeenCalled();
    service.controllers = [{ controller: dialog }];
    jest.advanceTimersByTime(200);
    expect(emit.mock.calls.map(([, payload]) => payload)).toEqual([{ added: [getId(dialog)], removed: [] }]);
    expect(watched(dialog.host)).toEqual([true]);

    dialog.host.remove();
    service.controllers = [];
    fire(document.body);
    jest.advanceTimersByTime(100);
    expect(emit.mock.calls.at(-1)![1]).toEqual({ added: [], removed: [getId(dialog)] });
    expect(watched(dialog.host)).toEqual([]);
  });

  it('sends the same on Aurelia 1', () => {
    const service = v1Service([]);
    const { emit } = observe([], [v1('app', [], { container: v1Container(service) })]);
    const anchor = document.createElement('div');
    const dialog = v1('fixture-dialog', [], { view: v1View([], anchor.appendChild(document.createElement('ux-dialog'))) });
    service.controllers.push({ controller: dialog });
    fire(document.body);
    jest.advanceTimersByTime(100);
    expect(emit.mock.calls.map(([, payload]) => payload)).toEqual([{ added: [getId(dialog)], removed: [] }]);
    expect(watched(anchor)).toEqual([true]);
  });

  it('reads the components for a change of the body only when other dialogs are open, and keeps one timer', () => {
    const first = v2('first-dialog');
    const service: Fake = { controllers: [{ controller: first }] };
    const root = v2('app', { container: v2Container(service) });
    document.body.append(root.host, first.host);
    const { emit, timers } = observe([root]);
    for (let i = 0; i < 3; i++) fire(document.body);
    expect(timers).toEqual([300, 300, 300]);
    expect(jest.getTimerCount()).toBe(1);
    jest.advanceTimersByTime(20_000);
    expect(timers).toEqual([300, 300, 300, 900, 2700, 8100]);
    expect(emit).not.toHaveBeenCalled();

    const second = v2('second-dialog');
    service.controllers = [{ controller: second }];
    fire(document.body);
    jest.advanceTimersByTime(100);
    expect(emit.mock.calls.map(([, payload]) => payload)).toEqual([{ added: [getId(second)], removed: [getId(first)] }]);
  });

  it('reads the components for every change of the body when the body is the app host', () => {
    const { timers } = observe([v2('app', { host: document.body, container: v2Container() })]);
    fire(document.body);
    expect(timers).toEqual([100]);
  });

  it('leaves a change of the body alone in an app without a dialog service, and stops with the observer', () => {
    const root = v2('app', { container: v2Container() });
    document.body.append(root.host);
    const { timers, observer } = observe([root]);
    fire(document.body);
    expect(timers).toEqual([]);
    observer.setActive(false);
    expect(watched(document.body)).toEqual([]);
  });
});
