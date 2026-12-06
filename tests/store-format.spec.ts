import { describe, it, expect } from 'bun:test';
import { actionLabel, expandedPaths, toProperties } from '@/sidebar/store-format';
import { flattenProperties } from '@/sidebar/format';
import { statePath } from '@/shared/state-diff';

describe('actionLabel', () => {
  it('prefers type, then name, then a string action, then the formatted value', () => {
    expect(actionLabel({ type: 'add' })).toBe('add');
    expect(actionLabel({ name: 'toggle' })).toBe('toggle');
    expect(actionLabel('reset')).toBe('reset');
    expect(actionLabel({ value: 1 })).toBe('{value: 1}');
    expect(actionLabel(3)).toBe('3');
  });
});

describe('toProperties (store state)', () => {
  it('maps primitives without expansion', () => {
    const props = toProperties({ n: 1, s: 'x', b: true, z: null });
    expect(props.map((p) => [p.name, p.type, p.canExpand])).toEqual([
      ['n', 'number', false],
      ['s', 'string', false],
      ['b', 'boolean', false],
      ['z', 'null', false],
    ]);
    expect(props.every((p) => p.debugId === undefined)).toBe(true);
  });

  it('nests objects and arrays in expandedValue.properties', () => {
    const [todos] = toProperties({ todos: [{ id: 1, text: 'a' }] });
    expect(todos).toMatchObject({ name: 'todos', type: 'array', canExpand: true, isExpanded: false });
    const [first] = todos.expandedValue!.properties;
    expect(first).toMatchObject({ name: '0', type: 'object', canExpand: true });
    expect(first.expandedValue!.properties.map((p) => p.name)).toEqual(['id', 'text']);
  });

  it('only lets non-empty containers expand', () => {
    const props = toProperties({ a: [], o: {} });
    expect(props.map((p) => p.canExpand)).toEqual([false, false]);
  });

  it('cuts arrays over 100 items', () => {
    const [list] = toProperties({ list: Array.from({ length: 105 }, (_, i) => i) });
    const items = list.expandedValue!.properties;
    expect(items).toHaveLength(101);
    expect(items[100]).toMatchObject({ name: '…', value: '5 more', canExpand: false });
  });

  it('marks paths in the expanded set as expanded and reads them back', () => {
    const props = toProperties({ todos: [{ id: 1 }], other: { x: 1 } }, new Set(['todos', 'todos.0']));
    expect(props[0].isExpanded).toBe(true);
    expect(props[0].expandedValue!.properties[0].isExpanded).toBe(true);
    expect(props[1].isExpanded).toBe(false);
    expect(flattenProperties(props).map((r) => r.property.name)).toEqual(['todos', '0', 'id', 'other']);
    expect([...expandedPaths(props)]).toEqual(['todos', 'todos.0']);
  });

  it('returns no rows for a primitive state', () => {
    expect(toProperties(5)).toEqual([]);
  });
});

describe('state edits', () => {
  it('labels an edit row with its path and keeps the more row read only', () => {
    expect(actionLabel({ type: '@edit', path: 'user.name', value: 'Ann' })).toBe('@edit user.name');
    expect(toProperties(Array.from({ length: 101 }, (_, i) => i)).at(-1)).toMatchObject({ name: '…', canEdit: false });
    expect(statePath(['items', 0, 'done'])).toBe('items[0].done');
  });
});
