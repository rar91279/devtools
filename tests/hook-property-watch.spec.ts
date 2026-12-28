import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { createPropertyWatch } from '@/hook/property-watch';
import { parseStack } from '@/shared/stack';
import type { Property } from '@/shared/types';

const HINT = '(paused by Aurelia DevTools, step out (Shift+F11) to see the write)';

function observer() {
  const subscribers = new Set<{ handleChange(n: unknown, o: unknown): void }>();
  return {
    subscribers,
    subs: { get count() { return subscribers.size; } },
    subscribe: mock((s: any) => subscribers.add(s)),
    unsubscribe: mock((s: any) => subscribers.delete(s)),
    change(n: unknown, o: unknown) {
      [...subscribers].forEach((s) => s.handleChange(n, o));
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

function v2(vm: Record<string, any>) {
  return { isActive: true, definition: { name: 'counter' }, viewModel: vm };
}

/** What the row of a value shows */
const shownWatch = (pw: ReturnType<typeof createPropertyWatch>, holder: object, name: string) => {
  const rows = [{ name }] as Property[];
  pw.annotateNested(holder, rows);
  return rows[0].watch;
};

describe('hook property watch', () => {
  let registry: Map<string, any>;
  let pageLog: ReturnType<typeof mock>;
  let pause: ReturnType<typeof mock>;
  let selfWrite: boolean;
  let writer: string;
  let bound: true | undefined;
  let onChange: ReturnType<typeof mock>;
  let pw: ReturnType<typeof createPropertyWatch>;
  let value: ReturnType<typeof observer>;
  let vm: Record<string, any>;

  beforeEach(() => {
    registry = new Map();
    pageLog = mock();
    pause = mock();
    selfWrite = false;
    writer = '';
    bound = undefined;
    onChange = mock();
    value = observer();
    vm = { value: 0, note: '', $observers: { value } };
    registry.set('aui-3', v2(vm));
    pw = createPropertyWatch({
      getController: (id) => {
        const c = registry.get(id);
        return c?.isActive ? c : null;
      },
      isSelfWrite: () => selfWrite,
      pageLog,
      pause,
      writer: () => {
        const frame = parseStack(writer)[0];
        return frame && { ...frame, bound };
      },
      onChange,
    });
  });

  describe('subscription', () => {
    it('subscribes once for two on-calls', () => {
      expect(pw.setPropertyWatch('aui-3', 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(pw.setPropertyWatch('aui-3', 'value', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(value.subs.count).toBe(1);
    });

    it('unsubscribes when both flags are off', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      expect(pw.setPropertyWatch('aui-3', 'value', { log: false, break: false })).toEqual({ log: false, break: false });
      expect(value.subs.count).toBe(0);
      expect(shownWatch(pw, vm, 'value')).toBeNull();
    });

    it('keeps one subscriber when switching modes and follows the new mode', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      pw.setPropertyWatch('aui-3', 'value', { log: false, break: true });
      expect(value.subs.count).toBe(1);
      value.change(1, 0);
      expect(pause).toHaveBeenCalledTimes(1);
    });

    it('reports an unobserved property without touching the view-model', () => {
      const before = Object.getOwnPropertyDescriptor(vm, 'note');
      expect(pw.setPropertyWatch('aui-3', 'note', { log: true, break: false })).toEqual({ error: 'note is not observed yet' });
      expect(Object.getOwnPropertyDescriptor(vm, 'note')).toEqual(before!);
    });

    it('reports a non-subscribable observer as not observed', () => {
      vm.$observers.odd = {};
      expect(pw.setPropertyWatch('aui-3', 'odd', { log: true, break: false })).toEqual({ error: 'odd is not observed yet' });
    });

    it('reports unknown and inactive ids as detached', () => {
      expect(pw.setPropertyWatch('aui-99', 'value', { log: true, break: false })).toEqual({ error: 'This component is no longer on the page.' });
      registry.get('aui-3').isActive = false;
      expect(pw.setPropertyWatch('aui-3', 'value', { log: true, break: false })).toEqual({ error: 'This component is no longer on the page.' });
    });

    it('logs and breaks on an Aurelia 1 property through vm.__observers__', () => {
      const v1Value = v1Observer();
      registry.set('aui-4', { isActive: true, behavior: { elementName: 'counter' }, viewModel: { value: 1, __observers__: { value: v1Value } } });
      expect(pw.setPropertyWatch('aui-4', 'value', { log: true, break: true })).toEqual({ log: true, break: true });
      v1Value.change(2, 1);
      expect(pageLog.mock.calls).toEqual([['counter.value:', 1, '→', 2, HINT]]);
      expect(pause).toHaveBeenCalledTimes(1);
      pw.setPropertyWatch('aui-4', 'value', { log: false, break: false });
      expect(v1Value.subscribers.size).toBe(0);
    });
  });

  describe('log output', () => {
    it('logs one line per change with old and new values as separate arguments', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      value.change(1, 0);
      expect(pageLog.mock.calls).toEqual([['counter.value:', 0, '→', 1]]);
      expect(pause).not.toHaveBeenCalled();
    });

    it('passes object references through', () => {
      const a = { x: 1 };
      const b = { x: 2 };
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      value.change(b, a);
      expect(pageLog.mock.calls[0][1]).toBe(a);
      expect(pageLog.mock.calls[0][3]).toBe(b);
    });

    it('stops logging after off', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      pw.setPropertyWatch('aui-3', 'value', { log: false, break: false });
      value.change(1, 0);
      expect(pageLog).not.toHaveBeenCalled();
    });

    it('never calls console directly', async () => {
      const source = await Bun.file(new URL('../src/hook/property-watch.ts', import.meta.url)).text();
      expect(source).not.toMatch(/\bconsole\./);
    });
  });

  describe('the line that wrote', () => {
    const FRAME = 'at App.increment (http://localhost:4173/src/app.ts:101:7)';

    it('ends the line with the frame as an Error, which DevTools maps to the original file, without the word Error', () => {
      writer = FRAME;
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      value.change(1, 0);
      const [label, before, arrow, after, place, ...rest] = pageLog.mock.calls[0];
      expect([label, before, arrow, after, rest]).toEqual(['counter.value:', 0, '→', 1, []]);
      expect(place).toBeInstanceOf(Error);
      expect([place.name, place.message, place.stack]).toEqual([' ', '', `\n    ${FRAME}`]);
    });

    it('puts it before the hint of a pause, and gives the Timeline its site', () => {
      writer = FRAME;
      pw.setPropertyWatch('aui-3', 'value', { log: false, break: true });
      value.change(1, 0);
      expect(pageLog.mock.calls[0].slice(4).map((arg: any) => arg.stack ?? arg)).toEqual([`\n    ${FRAME}`, HINT]);
      expect(onChange.mock.calls[0].slice(1)).toEqual(['value', 0, 1, { url: 'http://localhost:4173/src/app.ts', line: 101, column: 7 }]);
    });

    it('says that the value came through a binding, before the place and the hint', () => {
      writer = FRAME;
      bound = true;
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: true });
      value.change(4, 3);
      expect(pageLog.mock.calls[0].map((arg: any) => arg.stack ?? arg)).toEqual(['counter.value:', 3, '→', 4, 'through a binding', `\n    ${FRAME}`, HINT]);
    });

    it('adds nothing when nobody is known', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      value.change(1, 0);
      expect(pageLog.mock.calls).toEqual([['counter.value:', 0, '→', 1]]);
      expect(onChange.mock.calls[0].slice(1)).toEqual(['value', 0, 1, undefined]);
    });
  });

  describe('the last write on the row', () => {
    const last = () => shownWatch(pw, vm, 'value')?.last;

    it('keeps the last write whose line is known, as text', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      expect(last()).toBeUndefined();
      writer = 'at Basket.settle (http://localhost:4173/src/voucher.ts:16:7)';
      value.change(1, 3);
      expect(last()).toEqual({ from: '3', to: '1', fn: 'Basket.settle', site: { url: 'http://localhost:4173/src/voucher.ts', line: 16, column: 7 } });
      writer = 'at http://localhost:4173/src/app.ts:5:2';
      bound = true;
      value.change({ total: 2, name: 'x'.repeat(100) }, 1);
      expect(last()).toMatchObject({ from: '1', fn: null, bound: true, site: { line: 5 } });
      expect(last()!.to).toMatch(/^\{total: 2, name: "x+$/);
      expect(last()!.to).toHaveLength(60);
    });

    it('drops it when the next writer is not known', () => {
      writer = 'at Basket.settle (http://localhost:4173/src/voucher.ts:16:7)';
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      value.change(1, 3);
      writer = '';
      value.change(2, 1);
      expect(last()).toBeUndefined();
    });

    it('stays when Pause joins, and starts anew after off and on', () => {
      writer = 'at Basket.settle (http://localhost:4173/src/voucher.ts:16:7)';
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      value.change(1, 3);
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: true });
      expect(last()).toMatchObject({ from: '3', to: '1' });
      pw.setPropertyWatch('aui-3', 'value', { log: false, break: false });
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      expect(last()).toBeUndefined();
    });
  });

  describe('break on change', () => {
    it('logs the hint line once and pauses', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: false, break: true });
      value.change(1, 0);
      expect(pageLog.mock.calls).toEqual([['counter.value:', 0, '→', 1, HINT]]);
      expect(pause).toHaveBeenCalledTimes(1);
    });

    it('logs one line when both toggles are on', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: true });
      value.change(1, 0);
      expect(pageLog).toHaveBeenCalledTimes(1);
      expect(pause).toHaveBeenCalledTimes(1);
    });

    it('logs but never pauses on the inspector\'s own writes', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: false, break: true });
      selfWrite = true;
      value.change(5, 0);
      expect(pageLog.mock.calls).toEqual([['counter.value:', 0, '→', 5]]);
      expect(pause).not.toHaveBeenCalled();
    });
  });

  describe('cleanup on detach', () => {
    it('unsubscribes silently when the controller is no longer active', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: true });
      registry.get('aui-3').isActive = false;
      value.change(1, 0);
      expect(pageLog).not.toHaveBeenCalled();
      expect(pause).not.toHaveBeenCalled();
      expect(value.subs.count).toBe(0);
      expect(shownWatch(pw, vm, 'value')).toBeNull();
    });

    it('dropComponent releases every subscription of the component', () => {
      const label = observer();
      vm.$observers.label = label;
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      pw.setPropertyWatch('aui-3', 'label', { log: false, break: true });
      registry.get('aui-3').isActive = false;
      pw.dropComponent('aui-3');
      expect(value.subs.count).toBe(0);
      expect(label.subs.count).toBe(0);
      expect(pw.setPropertyWatch('aui-3', 'value', { log: true, break: false })).toEqual({ error: 'This component is no longer on the page.' });
    });

    it('dropComponent ignores ids it does not know', () => {
      expect(() => pw.dropComponent('aui-42')).not.toThrow();
    });
  });

  describe('snapshot annotation', () => {
    const row = (name: string, extra: Partial<Property> = {}): Property => ({ name, type: 'number', value: 0, ...extra });

    it('marks rows watchable with their current state, also a field that nothing observes yet', () => {
      const rows = [row('value'), row('note')];
      pw.annotate(registry.get('aui-3'), rows);
      expect(rows[0]).toMatchObject({ watchable: true, watch: null });
      expect(rows[0].watchReason).toBeUndefined();
      expect(rows[1]).toMatchObject({ watchable: true, watch: null });
      expect(rows[1].watchReason).toBeUndefined();
      expect('value' in Object.getOwnPropertyDescriptor(vm, 'note')!).toBe(true);
    });

    it('reflects an active watch', () => {
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      const rows = [row('value')];
      pw.annotate(registry.get('aui-3'), rows);
      expect(rows[0].watch).toEqual({ log: true, break: false });
    });

    it('leaves nested values and rows that are not view-model fields alone', () => {
      const nested = row('inner');
      const rows = [row('value', { expandedValue: { properties: [nested] } }), row('bindings')];
      pw.annotate(registry.get('aui-3'), rows);
      expect(nested.watchable).toBeUndefined();
      expect(rows[1].watchable).toBeUndefined();
    });

    it('marks Aurelia 1 rows watchable, except a getter that nothing observes', () => {
      const rows = [row('value'), row('note')];
      pw.annotate({ isActive: true, behavior: {}, viewModel: { value: 1, get note() { return ''; }, __observers__: { value: v1Observer() } } }, rows);
      expect(rows[0]).toMatchObject({ watchable: true, watch: null });
      expect(rows[1]).toMatchObject({ watchable: false, watchReason: 'getter' });
    });

    describe('observe marks', () => {
      const dirtyV2 = (obj: object, key: string, count: number) => ({ obj, key, isDirty: () => false, subs: { count }, subscribe() {}, unsubscribe() {} });
      const dirtyV1 = (obj: object, propertyName: string, subscribed: boolean) => ({ obj, propertyName, isDirty: () => false, hasSubscribers: () => subscribed, subscribe() {}, unsubscribe() {} });

      it('marks a property with no observer or no subscriber as not observed and leaves a read one alone', () => {
        const idle = observer();
        const v = { value: 0, note: '', idle: 1, $observers: { value, idle } };
        value.subscribe({ handleChange() {} });
        const rows = [row('value'), row('note'), row('idle')];
        pw.annotate(v2(v), rows);
        expect(rows.map((r) => r.observe)).toEqual([undefined, 'none', 'none']);
        expect(Object.keys(v.$observers)).toEqual(['value', 'idle']);
      });

      it('leaves $- and _-prefixed names unmarked', () => {
        const rows = [row('_cache'), row('$controller')];
        pw.annotate(v2({ _cache: 1, $controller: 2 }), rows);
        expect(rows.map((r) => r.observe)).toEqual([undefined, undefined]);
      });

      it('marks an Aurelia 2 getter the dirty checker polls, without running it', () => {
        let runs = 0;
        const v: Record<string, any> = {};
        Object.defineProperty(v, 'total', { get: () => ++runs, configurable: false, enumerable: true });
        const tracked = [dirtyV2(v, 'total', 1)];
        v.$observers = { total: tracked[0] };
        const rows = [{ name: 'total', hasGetter: true, hasSetter: false } as any];
        pw.annotate(v2(v), rows);
        expect(rows[0].observe).toBe('dirty');
        expect(runs).toBe(0);
        expect(tracked).toHaveLength(1);
        expect(Object.keys(v.$observers)).toEqual(['total']);
      });

      it('marks an Aurelia 1 getter without @computedFrom that a binding reads as dirty-checked', () => {
        let runs = 0;
        const v: Record<string, any> = {};
        Object.defineProperty(v, 'displayName', { get: () => String(++runs), enumerable: true });
        Object.defineProperty(v, '__observers__', { value: { displayName: dirtyV1(v, 'displayName', true) } });
        const rows = [{ name: 'displayName', hasGetter: true, hasSetter: false } as any];
        pw.annotate({ isActive: true, behavior: {}, viewModel: v }, rows);
        expect(rows[0].observe).toBe('dirty');
        expect(runs).toBe(0);
      });

      it('marks a dirty-check observer nothing reads any more as not observed, on Aurelia 1', () => {
        const v: Record<string, any> = { note: '' };
        v.__observers__ = { note: dirtyV1(v, 'note', false), value: { hasSubscribers: () => true, subscribe() {} } };
        v.value = 1;
        const rows = [row('note'), row('value')];
        pw.annotate({ isActive: true, behavior: {}, viewModel: v }, rows);
        expect(rows.map((r) => r.observe)).toEqual(['none', undefined]);
      });

      it('marks a bindable or @observable field nothing reads as unread, not as not observed', () => {
        const idle = observer();
        const v = { config: 1, note: '', $observers: { config: idle } };
        const controller = { ...v2(v), definition: { name: 'counter', bindables: { config: {} } } };
        const rows = [row('config'), row('note')];
        pw.annotate(controller, rows);
        expect(rows.map((r) => r.observe)).toEqual(['unread', 'none']);
      });

      it('marks an Aurelia 1 bindable nothing reads as unread', () => {
        const v: Record<string, any> = { config: 1 };
        Object.defineProperty(v, '__observers__', { value: { config: { hasSubscribers: () => false, subscribe() {} } } });
        const rows = [row('config')];
        pw.annotate({ isActive: true, behavior: { properties: [{ name: 'config' }] }, viewModel: v }, rows);
        expect(rows[0].observe).toBe('unread');
      });

      it('does not mark the children of an expanded value', () => {
        const rows = [row('a')];
        pw.annotateNested({ a: 1 }, rows);
        expect(rows[0].observe).toBeUndefined();
      });
    });
  });
});

describe('hook property watch: onChange', () => {
  function watch(onChange = mock()) {
    const order: string[] = [];
    const value = observer();
    const controller = v2({ value: 1, $observers: { value } });
    const pw = createPropertyWatch({
      getController: () => controller,
      isSelfWrite: () => false,
      pageLog: mock(() => order.push('log')),
      pause: mock(() => order.push('pause')),
      onChange: mock((...args: unknown[]) => {
        order.push('change');
        onChange(...args);
      }),
    });
    return { pw, value, controller, onChange, order };
  }

  it('reports each change with controller, property, old and new value', () => {
    const s = watch();
    s.pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
    s.value.change(2, 1);
    expect(s.onChange.mock.calls).toHaveLength(1);
    const [controller, prop, oldValue, newValue] = s.onChange.mock.calls[0];
    expect(controller === s.controller).toBe(true);
    expect([prop, oldValue, newValue]).toEqual(['value', 1, 2]);
  });

  it('reports the change before the pause with Break on change', () => {
    const s = watch();
    s.pw.setPropertyWatch('aui-3', 'value', { log: false, break: true });
    s.value.change(2, 1);
    expect(s.order).toEqual(['change', 'log', 'pause']);
  });
});

describe('hook property watch: nested paths', () => {
  function nested() {
    const user = { name: 'Ada', age: 3, $observers: { name: observer() } } as Record<string, any>;
    const selectedUser = observer();
    const vm = { selectedUser: user, $observers: { selectedUser } };
    const controller = { isActive: true, definition: { name: 'toggled-panel' }, viewModel: vm };
    const pageLog = mock();
    const onChange = mock();
    const onStop = mock();
    const pw = createPropertyWatch({ getController: () => controller, isSelfWrite: () => false, pageLog, pause: mock(), onChange, onStop });
    return { pw, user, name: user.$observers.name as ReturnType<typeof observer>, selectedUser, vm, controller, pageLog, onChange, onStop };
  }

  it('subscribes once to the observer of the object holding the last key', () => {
    const s = nested();
    expect(s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false })).toEqual({ log: true, break: false });
    s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false });
    expect(s.name.subs.count).toBe(1);
    expect(shownWatch(s.pw, s.user, 'name')).toEqual({ log: true, break: false });
  });

  it('answers not observed for a nested key without an observer and creates nothing', () => {
    const s = nested();
    expect(s.pw.setPropertyWatch('aui-5', ['selectedUser', 'age'], { log: true, break: false })).toEqual({ error: 'selectedUser.age is not observed yet' });
    expect(Object.keys(s.user.$observers)).toEqual(['name']);
    expect(s.selectedUser.subs.count).toBe(0);
  });

  it('logs one line labelled with the path and reports the change with the path', () => {
    const s = nested();
    s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false });
    s.name.change('Bo', 'Ada');
    expect(s.pageLog.mock.calls).toEqual([['toggled-panel.selectedUser.name:', 'Ada', '→', 'Bo']]);
    expect(s.onChange.mock.calls[0].slice(1)).toEqual(['selectedUser.name', 'Ada', 'Bo']);
  });

  it('stops when a parent is replaced, releases both listeners and reports why', () => {
    const s = nested();
    s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false });
    expect(s.selectedUser.subs.count).toBe(1);
    s.selectedUser.change({ name: 'Bo' }, s.user);
    expect(s.name.subs.count).toBe(0);
    expect(s.selectedUser.subs.count).toBe(0);
    expect(s.onStop.mock.calls).toEqual([['aui-5', ['selectedUser', 'name'], 'selectedUser']]);
    expect(shownWatch(s.pw, s.user, 'name')).toBeNull();
  });

  it('moves to the new object when nothing reported that the parent was replaced', () => {
    const s = nested();
    delete (s.vm.$observers as any).selectedUser;
    s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false });
    const next = { name: 'Bo', $observers: { name: observer() } };
    s.vm.selectedUser = next;
    expect(shownWatch(s.pw, next, 'name')).toBeNull();
    expect(s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false })).toEqual({ log: true, break: false });
    expect([s.name.subs.count, next.$observers.name.subs.count]).toEqual([0, 1]);
  });

  it('keeps the watch when the parent observer reports the same object', () => {
    const s = nested();
    s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false });
    s.selectedUser.change(s.user, s.user);
    expect(s.onStop).not.toHaveBeenCalled();
    expect(s.name.subs.count).toBe(1);
  });

  it('dropComponent releases nested listeners', () => {
    const s = nested();
    s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: true, break: false });
    s.pw.dropComponent('aui-5');
    expect(s.name.subs.count).toBe(0);
    expect(s.selectedUser.subs.count).toBe(0);
  });

  it('marks nested rows watchable, with the watch state, but not those of a frozen object', () => {
    const s = nested();
    s.pw.setPropertyWatch('aui-5', ['selectedUser', 'name'], { log: false, break: true });
    const rows: Property[] = [{ name: 'name', type: 'string', value: 'Ada' }, { name: 'age', type: 'number', value: 3 }];
    s.pw.annotateNested(s.user, rows);
    expect(rows[0]).toMatchObject({ watchable: true, watch: { log: false, break: true } });
    expect(rows[1]).toMatchObject({ watchable: true, watch: null });
    const frozen: Property[] = [{ name: 'max', type: 'number', value: 9 }];
    s.pw.annotateNested(Object.freeze({ max: 9 }), frozen);
    expect(frozen[0]).toMatchObject({ watchable: false, watch: null, watchReason: 'frozen' });
  });

  it('marks Aurelia 1 nested rows by __observers__', () => {
    const s = nested();
    const rows: Property[] = [{ name: 'name', type: 'string', value: 'Ada' }];
    s.pw.annotateNested({ name: 'Ada', __observers__: { name: v1Observer() } }, rows);
    expect(rows[0].watchable).toBe(true);
  });

  it('leaves rows of arrays and rows that are not keys of the holder alone', () => {
    const s = nested();
    const rows: Property[] = [{ name: '0', type: 'string', value: 'a' }];
    s.pw.annotateNested(['a'], rows);
    expect(rows[0].watchable).toBeUndefined();
    const other: Property[] = [{ name: 'missing', type: 'string', value: '' }];
    s.pw.annotateNested(s.user, other);
    expect(other[0].watchable).toBeUndefined();
  });

  it('marks a Computed getter watchable when the view-model has its observer, on both versions', () => {
    const s = nested();
    const v2vm = { get doubled() { return 2; }, $observers: { doubled: observer() } };
    const rows = [{ name: 'doubled', value: 2, type: 'number', hasGetter: true, hasSetter: false } as any];
    s.pw.annotate({ isActive: true, definition: {}, viewModel: v2vm }, rows);
    expect(rows[0].watchable).toBe(true);
    const v1vm = { get doubled() { return 2; }, __observers__: { doubled: v1Observer() } };
    const v1rows = [{ name: 'doubled', value: 2, type: 'number' } as any];
    s.pw.annotate({ isActive: true, behavior: {}, viewModel: v1vm }, v1rows);
    expect(v1rows[0].watchable).toBe(true);
  });
});

describe('hook property watch: an agent', () => {
  const setUp = (v1: boolean) => {
    const value = v1 ? v1Observer() : observer();
    const vm = { value: 0, [v1 ? '__observers__' : '$observers']: { value } };
    const controller = v1 ? { isActive: true, behavior: { elementName: 'counter' }, viewModel: vm } : v2(vm);
    const pageLog = mock();
    const pw = createPropertyWatch({ getController: (id) => (id === 'aui-3' && controller.isActive ? controller : null), isSelfWrite: () => false, pageLog });
    return { value, controller, pageLog, pw, agent: mock() };
  };

  for (const v1 of [true, false]) {
    it(`reports old and new value beside the user's watch, on Aurelia ${v1 ? 1 : 2}`, () => {
      const { value, controller, pageLog, pw, agent } = setUp(v1);
      expect(pw.follow('aui-3', ['value'], agent)).toBeUndefined();
      expect(shownWatch(pw, controller.viewModel, 'value')).toBeNull();
      value.change(1, 0);
      expect(agent.mock.calls.map((call) => call.slice(1, 4))).toEqual([['value', 0, 1]]);
      expect(agent.mock.calls[0][0] === controller).toBe(true);
      expect(pageLog).not.toHaveBeenCalled();
      pw.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      pw.unfollow();
      value.change(2, 1);
      expect(agent).toHaveBeenCalledTimes(1);
      expect(pageLog).toHaveBeenCalledTimes(1);
      expect(value.subscribers.size).toBe(1);
    });
  }

  it('keeps one watch at a time and is over when the component goes', () => {
    const { value, pw, controller, agent } = setUp(false);
    pw.follow('aui-3', ['value'], agent);
    pw.follow('aui-3', ['value'], agent);
    expect(value.subscribers.size).toBe(1);
    expect(pw.following()).toBe(true);
    controller.isActive = false;
    expect(pw.following()).toBe(false);
    pw.dropComponent('aui-3');
    expect(value.subscribers.size).toBe(0);
  });
});
