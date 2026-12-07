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

  it('groups arrays over 100 items so every item can be reached', () => {
    const [list] = toProperties({ list: Array.from({ length: 250 }, (_, i) => i) });
    const groups = list.expandedValue!.properties;
    expect(groups.map((p) => p.name)).toEqual(['[0 … 99]', '[100 … 199]', '[200 … 249]']);
    expect(groups[2]).toMatchObject({ type: 'group', groupOf: 'array', value: '', canExpand: true, canEdit: false });
    const items = groups[2].expandedValue!.properties;
    expect(items.at(-1)).toMatchObject({ name: '249', value: 249 });
    expect(items).toHaveLength(50);
    expect(flattenProperties([{ ...list, isExpanded: true }]).some((r) => r.property.name === '…')).toBe(false);
  });

  it('keeps an open group open when the rows are built again', () => {
    const state = { list: Array.from({ length: 250 }, (_, i) => i) };
    const [list] = toProperties(state, new Set(['list']));
    list.expandedValue!.properties[1].isExpanded = true;
    const [again] = toProperties(state, expandedPaths([list]));
    expect(again.expandedValue!.properties.map((p) => !!p.isExpanded)).toEqual([false, true, false]);
    expect(flattenProperties([again]).find((r) => r.property.name === '150')!.path).toEqual(['list', 150]);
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
  it('labels an edit row with its path', () => {
    expect(actionLabel({ type: '@edit', path: 'user.name', value: 'Ann' })).toBe('@edit user.name');
    expect(statePath(['items', 0, 'done'])).toBe('items[0].done');
  });
});
