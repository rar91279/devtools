import { describe, it, expect, beforeEach, afterEach, jest, mock } from 'bun:test';
import { diffIds, createTreeObserver } from '@/hook/tree';

type Fake = Record<string, any>;

const observers: FakeObserver[] = [];
class FakeObserver {
  targets: Node[] = [];
  disconnected = false;
  constructor(public callback: (records: unknown[]) => void) {
    observers.push(this);
  }
  observe(target: Node) {
    this.targets.push(target);
  }
  disconnect() {
    this.disconnected = true;
  }
}

const live = (target: Node) => observers.filter((o) => !o.disconnected && o.targets.includes(target));
const fire = (target: Node) => live(target).forEach((o) => o.callback([]));

let ids: WeakMap<object, string>;
let next: number;
const getId = (c: object) => {
  if (!ids.has(c)) ids.set(c, `aui-${++next}`);
  return ids.get(c)!;
};

function ce(name: string, parent: Fake | null = null): Fake {
  const host = document.createElement(name) as any;
  const c = { vmKind: 'customElement', definition: { name }, viewModel: {}, host, isActive: true, children: null, parent };
  host.$au = { 'au:resource:custom-element': c };
  return c;
}

describe('diffIds', () => {
  it('lists added and removed ids', () => {
    expect(diffIds(['a', 'b'], ['b', 'c'])).toEqual({ added: ['c'], removed: ['a'] });
    expect(diffIds(['a'], ['a'])).toEqual({ added: [], removed: [] });
  });
});

describe('tree observer', () => {
  let root: Fake;
  let emit: ReturnType<typeof mock>;
  let observer: ReturnType<typeof createTreeObserver>;
  const calls = () => emit.mock.calls.map(([kind, payload]) => [kind, payload]);

  beforeEach(() => {
    jest.useFakeTimers();
    observers.length = 0;
    ids = new WeakMap();
    next = 0;
    document.body.innerHTML = '';
    root = ce('app');
    document.body.appendChild(root.host);
    emit = mock();
    observer = createTreeObserver({
      getRoots: () => [root],
      getId,
      emit,
      setTimeout,
      clearTimeout,
      MutationObserver: FakeObserver as any,
    });
  });

  afterEach(() => {
    observer.setActive(false);
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('attaches on setActive(true) and disconnects on setActive(false)', () => {
    expect(live(root.host)).toHaveLength(0);
    observer.setActive(true);
    expect(live(root.host)).toHaveLength(1);
    observer.setActive(false);
    expect(live(root.host)).toHaveLength(0);
  });

  it('emits tree-changed once, 100 ms after mutations, when ids differ', () => {
    observer.setActive(true);
    const child = ce('counter', root);
    root.host.appendChild(child.host);
    fire(root.host);
    fire(root.host);
    jest.advanceTimersByTime(99);
    expect(emit).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);

    expect(calls()).toEqual([['tree-changed', { added: [getId(child)], removed: [] }]]);
  });

  it('walks each controller once per burst and hands the added controllers to emit', () => {
    let reads = 0;
    const counted = (c: Fake) => {
      let children = c.children;
      Object.defineProperty(c, 'children', { get: () => (reads++, children), set: (v) => (children = v) });
    };
    const kids = Array.from({ length: 199 }, (_, i) => ce(`item-${i}`, root));
    root.children = kids;
    [root, ...kids].forEach(counted);
    observer.setActive(true);
    const added = ce('added', root);
    counted(added);
    root.children = [...kids, added];
    reads = 0;
    fire(root.host);
    jest.advanceTimersByTime(100);

    expect(reads).toBe(201);
    const [, payload, controllers] = emit.mock.calls[0];
    expect(payload).toEqual({ added: [getId(added)], removed: [] });
    expect(controllers.map(getId)).toEqual([getId(added)]);
  });

  it('diffs when the tree is read during a burst, so a hide and show in one burst still reach the reader', () => {
    const panel = ce('toggled-panel', root);
    root.children = [panel];
    observer.setActive(true);
    root.children = [];
    fire(root.host);
    observer.flush();
    root.children = [panel];
    fire(root.host);
    jest.advanceTimersByTime(100);

    expect(calls()).toEqual([
      ['tree-changed', { added: [], removed: [getId(panel)] }],
      ['tree-changed', { added: [getId(panel)], removed: [] }],
    ]);
  });

  it('collects nothing when the tree is read with no burst pending', () => {
    let reads = 0;
    Object.defineProperty(root, 'children', { get: () => (reads++, null) });
    observer.setActive(true);
    reads = 0;
    observer.flush();

    expect(reads).toBe(0);
  });

  it('emits nothing when the id set is unchanged', () => {
    observer.setActive(true);
    root.host.appendChild(document.createElement('span'));
    fire(root.host);
    jest.advanceTimersByTime(200);

    expect(emit).not.toHaveBeenCalled();
  });

  it('emits an empty tree-changed when a promise branch swaps without new controllers', () => {
    const vm: Fake = { pending: { view: { isActive: true } }, fulfilled: { view: { isActive: false } } };
    const promise = { vmKind: 'customAttribute', definition: { name: 'promise', isTemplateController: true }, viewModel: vm, isActive: true, children: null, parent: root };
    root.children = [promise];
    observer.setActive(true);
    vm.pending.view.isActive = false;
    vm.fulfilled.view.isActive = true;
    fire(root.host);
    jest.advanceTimersByTime(100);
    expect(calls()).toEqual([['tree-changed', { added: [], removed: [] }]]);
    expect(emit.mock.calls[0][2]).toBeUndefined();
  });

  it('emits nothing while inactive', () => {
    observer.setActive(true);
    observer.setActive(false);
    root.host.appendChild(ce('counter', root).host);
    fire(root.host);
    jest.advanceTimersByTime(200);

    expect(emit).not.toHaveBeenCalled();
  });

  it('observes a shadow root added after the first collect and drops it when gone', () => {
    observer.setActive(true);
    const card = ce('shadow-card', root);
    const shadow = card.host.attachShadow({ mode: 'open' });
    root.host.appendChild(card.host);
    fire(root.host);
    jest.advanceTimersByTime(100);
    expect(live(shadow)).toHaveLength(1);

    const inner = ce('shadow-child', card);
    shadow.appendChild(inner.host);
    fire(shadow);
    jest.advanceTimersByTime(100);
    expect(calls().at(-1)).toEqual(['tree-changed', { added: [getId(inner)], removed: [] }]);

    card.host.remove();
    fire(root.host);
    jest.advanceTimersByTime(100);
    expect(calls().at(-1)).toEqual(['tree-changed', { added: [], removed: [getId(card), getId(inner)] }]);
    expect(live(shadow)).toHaveLength(0);
  });
});

describe('tree observer on Aurelia 1', () => {
  const v1 = (name: string, views: Fake[] = []): Fake => ({ behavior: { elementName: name }, view: { controllers: [] }, container: { viewSlot: { children: views } } });

  beforeEach(() => {
    jest.useFakeTimers();
    observers.length = 0;
    ids = new WeakMap();
    next = 0;
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('emits tree-changed when a router-view swaps its page', () => {
    const host = document.createElement('body-host');
    const home = v1('home-page');
    const routerView = v1('router-view', [{ controllers: [home] }]);
    const app = v1('app');
    app.view.controllers.push(routerView);
    const emit = mock();
    const observer = createTreeObserver({
      getRoots: () => [],
      getV1Roots: () => ({ roots: [app], hosts: [host] }),
      getId,
      emit,
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (h) => clearTimeout(h),
      MutationObserver: FakeObserver as unknown as typeof MutationObserver,
    });
    observer.setActive(true);
    const about = v1('about-page');
    routerView.container.viewSlot.children = [{ controllers: [about] }];
    fire(host);
    jest.advanceTimersByTime(150);
    expect(emit).toHaveBeenCalledWith('tree-changed', { added: [getId(about)], removed: [getId(home)] }, undefined);
  });

  it("starts observing an app that composes after activation once refresh() is called", () => {
    const host = document.createElement("body-host");
    const app = v1("app");
    let ready = false;
    const emit = mock();
    const observer = createTreeObserver({
      getRoots: () => [],
      getV1Roots: () => (ready ? { roots: [app], hosts: [host] } : null),
      getId,
      emit,
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (h) => clearTimeout(h),
      MutationObserver: FakeObserver as unknown as typeof MutationObserver,
    });
    observer.setActive(true);
    ready = true;
    observer.refresh();
    jest.advanceTimersByTime(150);
    expect(emit).toHaveBeenCalledWith('tree-changed', { added: [getId(app)], removed: [] }, undefined);
    expect(live(host)).toHaveLength(1);
  });

  it('emits tree-changed when a component inside a shadow root adds a child', () => {
    const host = document.createElement('body-host');
    const cardHost = document.createElement('shadow-card');
    const shadow = cardHost.attachShadow({ mode: 'open' });
    const inner = document.createElement('div');
    shadow.appendChild(inner);
    const card = v1('shadow-card');
    card.container.element = inner;
    const app = v1('app');
    app.view.controllers.push(card);
    const emit = mock();
    const observer = createTreeObserver({
      getRoots: () => [],
      getV1Roots: () => ({ roots: [app], hosts: [host] }),
      getId,
      emit,
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (h) => clearTimeout(h),
      MutationObserver: FakeObserver as unknown as typeof MutationObserver,
    });
    observer.setActive(true);
    expect(live(shadow)).toHaveLength(1);
    const item = v1('shadow-item');
    card.view.controllers.push(item);
    fire(shadow);
    jest.advanceTimersByTime(150);
    expect(emit).toHaveBeenCalledWith('tree-changed', { added: [getId(item)], removed: [] }, undefined);
    observer.setActive(false);
    expect(live(shadow)).toHaveLength(0);
  });
});
