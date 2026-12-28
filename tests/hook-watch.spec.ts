import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { createWatcher } from '@/hook/watch';
import { isOwnWrite } from '@/hook/own-write';

function observer() {
  const subscribers = new Set<{ handleChange(n: unknown, o: unknown): void }>();
  return {
    subscribers,
    subscribe: mock((s: any) => subscribers.add(s)),
    unsubscribe: mock((s: any) => subscribers.delete(s)),
    setValue: mock((_v: unknown) => undefined),
    change(n: unknown, o: unknown) {
      subscribers.forEach((s) => s.handleChange(n, o));
    },
  };
}


// aurelia-binding's subscriber collection: subscribe(context, callable) and callable.call(context, newValue, oldValue)
function v1Observer() {
  const subscribers = new Map<any, string>();
  return {
    subscribers,
    subscribe: mock((context: string, callable: any) => subscribers.set(callable, context)),
    unsubscribe: mock((_context: string, callable: any) => subscribers.delete(callable)),
    change(n: unknown, o: unknown) {
      [...subscribers].forEach(([callable, context]) => callable.call(context, n, o));
    },
  };
}

function controller(vm: Record<string, any>, bindables: Record<string, unknown> = {}) {
  return { vmKind: 'customElement', isActive: true, definition: { name: 'counter', bindables }, viewModel: vm };
}

describe('hook watch', () => {
  let registry: Map<string, any>;
  let emit: ReturnType<typeof mock>;
  let watcher: ReturnType<typeof createWatcher>;
  const sanitize = (v: unknown) => (typeof v === 'function' ? '[fn]' : v);

  beforeEach(() => {
    registry = new Map();
    emit = mock();
    watcher = createWatcher({ getController: (id) => registry.get(id) ?? null, emit, sanitize, now: () => 7 });
  });

  it('subscribes to every $observers entry and emits property-changed', () => {
    const value = observer();
    const label = observer();
    registry.set('aui-1', controller({ $observers: { value, label } }, { value: {} }));

    expect(watcher.watchComponent('aui-1')).toBe(true);
    expect(value.subscribe).toHaveBeenCalledTimes(1);
    expect(label.subscribe).toHaveBeenCalledTimes(1);

    value.change(2, 1);
    label.change(() => 0, 'a');

    expect(emit.mock.calls).toEqual([
      ['property-changed', { componentId: 'aui-1', propertyName: 'value', propertyType: 'bindable', oldValue: 1, newValue: 2, newType: 'number', timestamp: 7 }],
      ['property-changed', { componentId: 'aui-1', propertyName: 'label', propertyType: 'property', oldValue: 'a', newValue: '[fn]', newType: 'function', timestamp: 7 }],
    ]);
    expect(emit.mock.calls[0][1]).not.toHaveProperty('componentKey');
  });

  it('subscribes to an Aurelia 1 view-model through vm.__observers__', () => {
    const value = v1Observer();
    const label = v1Observer();
    registry.set('aui-2', { behavior: { elementName: 'counter', properties: [{ name: 'value' }] }, viewModel: { __observers__: { value, label } } });

    expect(watcher.watchComponent('aui-2')).toBe(true);
    value.change(2, 1);
    label.change('b', 'a');
    expect(emit.mock.calls).toEqual([
      ['property-changed', { componentId: 'aui-2', propertyName: 'value', propertyType: 'bindable', oldValue: 1, newValue: 2, newType: 'number', timestamp: 7 }],
      ['property-changed', { componentId: 'aui-2', propertyName: 'label', propertyType: 'property', oldValue: 'a', newValue: 'b', newType: 'string', timestamp: 7 }],
    ]);
    expect(watcher.unwatchComponent('aui-2')).toBe(true);
    expect(value.subscribers.size + label.subscribers.size).toBe(0);
  });

  it('sends the row type of a value that turns from null into a Date, on Aurelia 2 and Aurelia 1', () => {
    const v2 = observer();
    const v1 = v1Observer();
    registry.set('aui-1', controller({ $observers: { createdAt: v2 } }));
    registry.set('aui-2', { behavior: { elementName: 'note', properties: [] }, viewModel: { __observers__: { createdAt: v1 } } });
    watcher.watchComponent('aui-1');
    watcher.watchComponent('aui-2');
    v2.change(new Date(0), null);
    v1.change(new Date(0), null);
    expect(emit.mock.calls.map(([, payload]) => [payload.componentId, payload.newType])).toEqual([['aui-1', 'date'], ['aui-2', 'date']]);
  });

  it('does not duplicate subscriptions on a second watch', () => {
    const value = observer();
    registry.set('aui-1', controller({ $observers: { value } }));
    watcher.watchComponent('aui-1');
    watcher.watchComponent('aui-1');
    value.change(2, 1);

    expect(value.subscribe).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledTimes(1);
  });

  it('unsubscribes each observer once on unwatch', () => {
    const value = observer();
    const label = observer();
    registry.set('aui-1', controller({ $observers: { value, label } }));
    watcher.watchComponent('aui-1');

    expect(watcher.unwatchComponent('aui-1')).toBe(true);
    expect(watcher.unwatchComponent('aui-1')).toBe(false);
    value.change(2, 1);

    expect(value.unsubscribe).toHaveBeenCalledTimes(1);
    expect(label.unsubscribe).toHaveBeenCalledTimes(1);
    expect(emit).not.toHaveBeenCalled();
  });

  it('keeps pushing while another surface still watches the component', () => {
    const value = observer();
    registry.set('aui-1', controller({ $observers: { value } }));
    expect(watcher.watchComponent('aui-1', '/panel.html')).toBe(true);
    expect(watcher.watchComponent('aui-1', '/sidebar.html')).toBe(true);
    expect(value.subscribe).toHaveBeenCalledTimes(1);

    expect(watcher.unwatchComponent('aui-1', '/panel.html')).toBe(true);
    value.change(2, 1);
    expect(emit).toHaveBeenCalledTimes(1);
    expect(value.unsubscribe).not.toHaveBeenCalled();

    expect(watcher.unwatchComponent('aui-1', '/sidebar.html')).toBe(true);
    expect(value.unsubscribe).toHaveBeenCalledTimes(1);
    expect(watcher.unwatchComponent('aui-1', '/sidebar.html')).toBe(false);
  });

  it('treats calls without an owner as one default owner and drops every owner of a removed component', () => {
    const value = observer();
    registry.set('aui-1', controller({ $observers: { value } }));
    watcher.watchComponent('aui-1');
    watcher.watchComponent('aui-1', '/panel.html');
    watcher.unwatchComponent('aui-1');
    expect(value.unsubscribe).not.toHaveBeenCalled();

    watcher.dropComponent('aui-1');
    expect(value.unsubscribe).toHaveBeenCalledTimes(1);
    expect(watcher.unwatchComponent('aui-1', '/panel.html')).toBe(false);
  });

  it('keeps other watched components when watching a new one', () => {
    const a = observer();
    const b = observer();
    registry.set('aui-1', controller({ $observers: { a } }));
    registry.set('aui-2', controller({ $observers: { b } }));
    watcher.watchComponent('aui-1');
    watcher.watchComponent('aui-2');
    a.change(1, 0);

    expect(emit).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['an unknown id', 'aui-999999', undefined],
    ['a detached id', 'aui-1', null],
    ['a v1 controller', 'aui-1', { behavior: {}, viewModel: { $observers: { a: observer() } } }],
    ['a view model without $observers', 'aui-1', controller({ value: 1 })],
    ['empty $observers', 'aui-1', controller({ $observers: {} })],
  ])('returns false for %s', (_label, id, entry) => {
    if (entry !== undefined) registry.set('aui-1', entry);

    expect(watcher.watchComponent(id)).toBe(false);
  });

  describe('setPropertyById', () => {
    it('writes through the observer and not the property setter', () => {
      const count = observer();
      const vm: Record<string, any> = { $observers: { count } };
      const setter = mock();
      Object.defineProperty(vm, 'count', { get: () => 1, set: setter, configurable: true });
      registry.set('aui-1', controller(vm));

      expect(watcher.setPropertyById('aui-1', 'count', 42)).toEqual({ ok: true });
      expect(count.setValue.mock.calls).toEqual([[42]]);
      expect(setter).not.toHaveBeenCalled();
    });

    it('assigns the field when there is no observer', () => {
      const vm: Record<string, any> = { $observers: {}, note: 'a' };
      registry.set('aui-1', controller(vm));

      expect(watcher.setPropertyById('aui-1', 'note', 'b')).toEqual({ ok: true });
      expect(vm.note).toBe('b');
    });

    it('returns { error } for a detached id', () => {
      expect(watcher.setPropertyById('aui-5', 'x', 1)).toEqual({ error: expect.any(String) });
    });

    it('returns { error } when the setter throws', () => {
      const vm: Record<string, any> = {};
      Object.defineProperty(vm, 'x', { set() { throw new Error('read-only'); } });
      registry.set('aui-1', controller(vm));

      expect(watcher.setPropertyById('aui-1', 'x', 1)).toEqual({ error: 'read-only' });
    });

    it('marks its own write while the observer notifies, now or in the next microtask', async () => {
      const count = observer();
      const during: boolean[] = [];
      count.setValue.mockImplementation(() => {
        during.push(isOwnWrite());
        void Promise.resolve().then(() => during.push(isOwnWrite()));
      });
      registry.set('aui-1', controller({ $observers: { count } }));

      watcher.setPropertyById('aui-1', 'count', 1);
      await new Promise((done) => setTimeout(done, 0));
      expect(during).toEqual([true, true]);
      expect(isOwnWrite()).toBe(false);
    });

    it('clears the self-write mark after a throwing setValue', async () => {
      const count = observer();
      count.setValue.mockImplementation(() => { throw new Error('boom'); });
      registry.set('aui-1', controller({ $observers: { count } }));

      expect(watcher.setPropertyById('aui-1', 'count', 1)).toEqual({ error: 'boom' });
      await Promise.resolve();
      expect(isOwnWrite()).toBe(false);
    });
  });
});
