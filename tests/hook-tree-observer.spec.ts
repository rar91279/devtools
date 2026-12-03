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

    expect(emit.mock.calls).toEqual([['tree-changed', { added: [getId(child)], removed: [] }]]);
  });

  it('emits nothing when the id set is unchanged', () => {
    observer.setActive(true);
    root.host.appendChild(document.createElement('span'));
    fire(root.host);
    jest.advanceTimersByTime(200);

    expect(emit).not.toHaveBeenCalled();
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
    expect(emit.mock.calls.at(-1)).toEqual(['tree-changed', { added: [getId(inner)], removed: [] }]);

    card.host.remove();
    fire(root.host);
    jest.advanceTimersByTime(100);
    expect(emit.mock.calls.at(-1)).toEqual(['tree-changed', { added: [], removed: [getId(card), getId(inner)] }]);
    expect(live(shadow)).toHaveLength(0);
  });
});
