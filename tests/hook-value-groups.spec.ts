import { describe, it, expect, beforeEach, afterEach, jest, spyOn } from 'bun:test';
import { ProxyObservable } from '@aurelia/runtime';
import { install } from '@/hook/install';
import { createDebugValues } from '@/hook/debug-values';
import { groupName, valueGroups } from '@/shared/value-groups';

function component(vmProps: Record<string, unknown>) {
  const el = document.createElement('big-list');
  const controller: any = {
    definition: { name: 'big-list', key: 'au:resource:custom-element:big-list', bindables: {} },
    viewModel: { ...vmProps },
    host: el,
  };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return el;
}

const numbers = (length: number) => Array.from({ length }, (_, i) => i);

describe('valueGroups', () => {
  it('has no groups up to 100 entries', () => {
    expect(valueGroups(0, 100)).toBeNull();
  });

  it('groups by 100 above 100 entries and by 10 000 above 10 000', () => {
    expect(valueGroups(0, 250)).toEqual([[0, 99], [100, 199], [200, 249]]);
    expect(valueGroups(0, 25000)).toEqual([[0, 9999], [10000, 19999], [20000, 24999]]);
    expect(valueGroups(10000, 20000)).toHaveLength(100);
    expect(groupName(200, 249)).toBe('[200 … 249]');
  });
});

describe('hook value groups', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  const rowOf = (vm: Record<string, unknown>, name: string) =>
    hooks.getCustomElementInfo(component(vm), false).customElementInfo.properties.find((p: any) => p.name === name);
  const expand = (row: any) => hooks.getExpandedDebugValueForId(row.debugId).properties;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('expands a 250-item array into three groups without values or edit controls', () => {
    const groups = expand(rowOf({ items: numbers(250) }, 'items'));
    expect(groups.map((p: any) => p.name)).toEqual(['[0 … 99]', '[100 … 199]', '[200 … 249]']);
    expect(groups[0]).toMatchObject({ type: 'group', groupOf: 'array', canExpand: true, canEdit: false, value: '' });
  });

  it('returns only the rows of an opened group', () => {
    const groups = expand(rowOf({ items: numbers(250) }, 'items'));
    const rows = expand(groups[1]);
    expect(rows.map((p: any) => p.name)).toEqual(numbers(100).map((i) => String(100 + i)));
    expect(rows[50]).toMatchObject({ type: 'number', value: 150, canEdit: true });
  });

  it('opens a group of 10 000 into groups of 100', () => {
    const groups = expand(rowOf({ items: numbers(25000) }, 'items'));
    expect(groups.map((p: any) => p.name)).toEqual(['[0 … 9999]', '[10000 … 19999]', '[20000 … 24999]']);
    const inner = expand(groups[2]);
    expect(inner).toHaveLength(50);
    expect(inner[0].name).toBe('[20000 … 20099]');
  });

  it('keeps 100 items as plain rows', () => {
    const rows = expand(rowOf({ items: numbers(100) }, 'items'));
    expect(rows).toHaveLength(100);
    expect(rows.some((p: any) => p.type === 'group')).toBe(false);
  });

  it('keeps the size row of a Map and a Set before their groups', () => {
    const map = new Map(numbers(150).map((i) => [`k${i}`, i]));
    const mapRows = expand(rowOf({ map }, 'map'));
    expect(mapRows.map((p: any) => p.name)).toEqual(['size', '[0 … 99]', '[100 … 149]']);
    expect(mapRows[1].groupOf).toBe('map');
    const entries = expand(mapRows[2]);
    expect(entries.map((p: any) => p.name)).toEqual(numbers(50).map((i) => `[${100 + i}]`));
    expect(entries[0].value).toBe('"k100" => 100');

    const setRows = expand(rowOf({ set: new Set(numbers(150)) }, 'set'));
    expect(setRows.map((p: any) => p.name)).toEqual(['size', '[0 … 99]', '[100 … 149]']);
    expect(expand(setRows[1])[99]).toMatchObject({ name: '[99]', value: 99 });
  });

  it('reads a group again after the array shrank', () => {
    const items = numbers(250);
    const groups = expand(rowOf({ items }, 'items'));
    items.length = 220;
    expect(expand(groups[2]).map((p: any) => p.name)).toEqual(numbers(20).map((i) => String(200 + i)));
  });
});

describe('hook built-in value rows', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  const read = (vm: Record<string, unknown>) => {
    const info = hooks.getCustomElementInfo(component(vm), false).customElementInfo;
    return { id: info.instanceId, row: (name: string) => info.properties.find((p: any) => p.name === name) };
  };
  const expand = (row: any) => hooks.getExpandedDebugValueForId(row.debugId).properties;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('expands a million-item typed array into 100 groups of 10 000', () => {
    const { row } = read({ samples: new Float64Array(1_000_000) });
    expect(row('samples')).toMatchObject({ type: 'array', canExpand: true, canEdit: false, fixedSize: true });
    const groups = expand(row('samples'));
    expect(groups).toHaveLength(100);
    expect(groups[0]).toMatchObject({ name: '[0 … 9999]', type: 'group', groupOf: 'array', fixedSize: true });
    expect(expand(expand(groups[1])[0]).map((p: any) => p.name).slice(0, 2)).toEqual(['10000', '10001']);
  });

  it('edits a typed array item through the path edit', () => {
    const bytes = new Uint8Array(4);
    const { id, row } = read({ bytes });
    const item = expand(row('bytes'))[0];
    expect(item).toMatchObject({ name: '0', type: 'number', canEdit: true });
    expect(hooks.setPropertyPath(id, ['bytes', '0'], 7)).toEqual({ ok: true });
    expect(bytes[0]).toBe(7);
  });

  it('marks frozen and sealed lists and objects, but no Map, Set, open value or one that only cannot grow', () => {
    const { row } = read({
      frozen: Object.freeze(['a']), limits: Object.freeze({ max: 9 }), none: Object.freeze([]),
      sealed: Object.seal(['a']), holder: Object.seal({ a: 1 }), bytes: new Uint8Array(1),
      open: ['a'], user: {}, closed: Object.preventExtensions({ a: 1 }), lookup: Object.freeze(new Map([['a', 1]])), items: Object.freeze(new Set(['a'])), text: 'a', gone: null,
    });
    const marks = (names: string[]) => names.map((name) => row(name).fixedSize);
    expect(marks(['frozen', 'limits', 'none'])).toEqual(['frozen', 'frozen', 'frozen']);
    expect(marks(['sealed', 'holder', 'bytes'])).toEqual([true, true, true]);
    expect(marks(['open', 'user', 'closed', 'lookup', 'items', 'text', 'gone']).filter(Boolean)).toEqual([]);
  });

  it('marks the groups of a long frozen or sealed list, but not those of a long Map or an open list', () => {
    const many = numbers(250);
    const { row } = read({ frozen: Object.freeze([...many]), sealed: Object.seal([...many]), open: many, lookup: Object.freeze(new Map(many.map((i) => [i, i]))) });
    const marks = (name: string) => expand(row(name)).filter((p: any) => p.type === 'group').map((p: any) => p.fixedSize || false);
    expect(['frozen', 'sealed', 'open', 'lookup'].map(marks)).toEqual([['frozen', 'frozen', 'frozen'], [true, true, true], [false, false, false], [false, false, false]]);
  });

  it('sees through the proxy that Aurelia 2 puts around a frozen list', () => {
    const { row } = read({ frozen: ProxyObservable.wrap(Object.freeze(['a']) as any), open: ProxyObservable.wrap(['a']) });
    expect([row('frozen').fixedSize, row('open').fixedSize || false]).toEqual(['frozen', false]);
  });

  it('keeps BigInt64Array items read-only', () => {
    const { row } = read({ big: new BigInt64Array([1n, 2n]) });
    expect(expand(row('big')).map((p: any) => [p.type, p.canEdit])).toEqual([['bigint', false], ['bigint', false]]);
  });

  it('expands a buffer to byteLength and a DataView to byteLength and byteOffset, read-only', () => {
    const buffer = new ArrayBuffer(16);
    const { row } = read({ buffer, view: new DataView(buffer, 4) });
    expect(row('buffer')).toMatchObject({ value: 'ArrayBuffer(16)', canExpand: true, canEdit: false });
    expect(expand(row('buffer')).map((p: any) => [p.name, p.value, p.canEdit])).toEqual([['byteLength', 16, false]]);
    expect(expand(row('view')).map((p: any) => [p.name, p.value, p.canEdit])).toEqual([['byteLength', 12, false], ['byteOffset', 4, false]]);
  });

  it('shows Temporal, weak collections and promises as leaves with a reason', () => {
    const { row } = read({ cache: new WeakMap(), refs: new WeakSet(), ref: new WeakRef({}), ready: Promise.resolve(1), day: (globalThis as any).Temporal.PlainDate.from('2026-12-08') });
    expect(row('cache')).toMatchObject({ value: 'WeakMap', canExpand: false, canEdit: false, title: 'Entries of a WeakMap cannot be listed.' });
    expect(row('refs')).toMatchObject({ canExpand: false, title: 'Items of a WeakSet cannot be listed.' });
    expect(row('ref')).toMatchObject({ canExpand: false, title: "A WeakRef's target is not read." });
    expect(row('ready')).toMatchObject({ canExpand: false, title: "A promise's state cannot be read without waiting for it." });
    expect(row('day')).toMatchObject({ value: 'Temporal.PlainDate 2026-12-08', canExpand: false, canEdit: false });
  });
});

describe('getDebugPropertyKeys', () => {
  it('lists 50 000 own keys in linear time', () => {
    const { getDebugPropertyKeys } = createDebugValues({ debugValueLookup: {}, denyListProps: [] });
    const wide = Object.fromEntries(numbers(50000).map((i) => [`k${i}`, i]));
    const indexOf = spyOn(Array.prototype, 'indexOf');
    const start = performance.now();
    const keys = getDebugPropertyKeys(wide);
    const took = performance.now() - start;
    expect(indexOf).not.toHaveBeenCalled();
    indexOf.mockRestore();
    expect(keys).toHaveLength(50000);
    expect(took).toBeLessThan(50);
  });
});
