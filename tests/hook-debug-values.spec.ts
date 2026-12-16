import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';
import { createDebugValues } from '@/hook/debug-values';
import { rowType, serializePropertyValue } from '@/hook/sanitize';

function component(name: string, vmProps: Record<string, unknown>) {
  const el = document.createElement(name);
  const controller: any = {
    definition: { name, key: `au:resource:custom-element:${name}`, bindables: {} },
    viewModel: { ...vmProps },
    host: el,
    isActive: true,
  };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return { el, controller };
}

describe('hook debug value lookup', () => {
  let lookup: Record<number, any>;
  let hooks: ReturnType<typeof install>['hooks'];
  const read = (el: Element) => hooks.getCustomElementInfo(el, false).customElementInfo;
  const row = (el: Element, name: string) => read(el).properties.find((p: any) => p.name === name);
  const size = () => Object.keys(lookup).length;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    lookup = {};
    hooks = install(lookup).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('lists named and anonymous functions as functions with the formatter text, never {}', () => {
    const anonymous = (() => () => 1)();
    const { el } = component('fn-card', { run: function run() {}, getApi: anonymous });
    expect([row(el, 'run'), row(el, 'getApi')].map((r: any) => [r.type, r.value, r.canEdit, r.canExpand])).toEqual([
      ['function', 'function run', false, false],
      ['function', 'function', false, false],
    ]);
  });

  it('keeps the lookup size constant over 1000 re-reads of one component', () => {
    const { el } = component('re-read', { user: { name: 'Ann' }, count: 1 });
    read(el);
    const after = size();
    for (let i = 0; i < 1000; i++) read(el);
    expect(size()).toBe(after);
    expect(row(el, 'user').debugId).toBe(row(el, 'user').debugId);
  });

  it('keeps the entries of the last 16 components read only', () => {
    const els = Array.from({ length: 20 }, (_, i) => component(`comp-${i}`, { value: { i } }).el);
    const ids = els.map((el) => row(el, 'value').debugId);
    expect(hooks.getExpandedDebugValueForId(ids[0])).toBeNull();
    expect(hooks.getExpandedDebugValueForId(ids[3])).toBeNull();
    expect(hooks.getExpandedDebugValueForId(ids[4])!.properties.map((p: any) => p.name)).toEqual(['i']);
    expect(hooks.getExpandedDebugValueForId(ids[19])!.properties.map((p: any) => p.name)).toEqual(['i']);
  });

  it('keeps an expanded child expandable after 10 re-reads', () => {
    const { el } = component('deep', { user: { address: { city: 'Bern' } } });
    const user = hooks.getExpandedDebugValueForId(row(el, 'user').debugId)!;
    const address = user.properties.find((p: any) => p.name === 'address');
    for (let i = 0; i < 10; i++) read(el);
    expect(hooks.getExpandedDebugValueForId(address.debugId)!.properties.map((p: any) => p.name)).toEqual(['city']);
  });

  it('drops the entries of the roots that are gone, also their expanded children', () => {
    const values = createDebugValues({ debugValueLookup: lookup, denyListProps: [] });
    const gone = { user: { name: 'Ann' } };
    const kept = { user: { name: 'Bo' } };
    const [goneRow] = values.readRoot('aui-1', () => values.convertObjectToDebugInfo(gone).properties);
    const [keptRow] = values.readRoot('aui-2', () => values.convertObjectToDebugInfo(kept).properties);
    const [child] = values.expandId(goneRow.debugId)!.properties;
    values.readRoot('aui-1#scope', () => values.convertObjectToDebugInfo({ item: gone }));

    values.dropDeadRoots((root) => root.split('#')[0] !== 'aui-1');

    expect(Object.values(lookup).map((entry: any) => entry.root)).toEqual(['aui-2']);
    expect(lookup[goneRow.debugId] ?? lookup[child.debugId]).toBeUndefined();
    expect(lookup[keptRow.debugId]).toBeDefined();
  });

  it('keeps no reference to the last component read on the hook', () => {
    const { el, controller } = component('last-read', { a: 1 });
    read(el);
    expect(Object.values(hooks).some((value) => value === controller)).toBe(false);
    expect('currentElement' in hooks).toBe(false);
  });

  it('gives a synthetic row its own id next to a real property of the same name', () => {
    const values = createDebugValues({ debugValueLookup: lookup, denyListProps: [] });
    const owner = { bindings: ['own'] };
    const synthetic = values.setValueOnDebugInfo({ name: 'bindings' }, ['view'], owner, { canEdit: false });
    const [own] = values.convertObjectToDebugInfo(owner).properties;
    expect(synthetic.debugId).not.toBe(own.debugId);
    expect(lookup[synthetic.debugId].expandableValue).toEqual(['view']);
    expect(lookup[own.debugId].expandableValue).toEqual(['own']);
  });

  it('expands and copies an unknown id to null', () => {
    expect(hooks.getExpandedDebugValueForId(123456)).toBeNull();
    expect(hooks.copyValueForId(123456)).toBeNull();
  });

  describe('Map and Set entry writes', () => {
    const expand = (id: number) => hooks.getExpandedDebugValueForId(id)!.properties as any[];

    it('edits a Map entry value by the shown row and makes only that value editable', () => {
      const roleCounts = new Map<unknown, number>([['user', 1], ['admin', 2]]);
      const { el } = component('role-board', { roleCounts });
      const info = read(el);
      const entry = expand(row(el, 'roleCounts').debugId)[2];
      const [key, value] = expand(entry.debugId);
      expect([entry.canEdit, key.canEdit, value.canEdit]).toEqual([false, false, true]);
      expect(hooks.setPropertyPath(info.instanceId, ['roleCounts', { entry: 1, id: entry.debugId }, 'value'], 5)).toEqual({ ok: true });
      expect(roleCounts.get('admin')).toBe(5);
      roleCounts.delete('admin');
      expect(hooks.setPropertyPath(info.instanceId, ['roleCounts', { entry: 1, id: entry.debugId }, 'value'], 6)).toEqual({ error: 'The value at roleCounts[1].value is no longer there' });
      expect(roleCounts.has('admin')).toBe(false);
    });

    it('deletes a Set item by the shown row', () => {
      const tags = new Set(['a', 'b']);
      const { el } = component('tag-board', { tags });
      const info = read(el);
      const item = expand(row(el, 'tags').debugId)[2];
      expect(item.canEdit).toBe(false);
      expect(hooks.deletePropertyEntry(info.instanceId, ['tags', { entry: 1, id: item.debugId }])).toEqual({ ok: true });
      expect([...tags]).toEqual(['a']);
    });
  });
});

describe('rowType', () => {
  const samples: Array<[string, unknown]> = [
    ['null', null],
    ['undefined', undefined],
    ['array', [1, 2]],
    ['typed array', new Uint8Array(2)],
    ['Map', new Map([[1, 2]])],
    ['Set', new Set([1])],
    ['Date', new Date(0)],
    ['number', 1],
    ['string', 'a'],
    ['boolean', true],
    ['bigint', 1n],
    ['symbol', Symbol('s')],
    ['function', function named() {}],
    ['object', { a: 1 }],
  ];

  for (const [label, value] of samples) {
    it(`gives a ${label} the type a row read gives it`, () => {
      const values = createDebugValues({ debugValueLookup: {}, denyListProps: [] });
      const row = values.setValueOnDebugInfo({ name: 'x' }, value, {});
      expect(rowType(value)).toBe(row.type);
      expect(serializePropertyValue(value).type).toBe(row.type);
      if (typeof value === 'function') expect(serializePropertyValue(value).value).toBe(row.value);
    });
  }
});
