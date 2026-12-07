import { describe, it, expect } from 'bun:test';
import { actionLabel, expandedPaths, findInState, formatSize, stateSizeText, toProperties } from '@/sidebar/store-format';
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

describe('findInState', () => {
  const names = (rows: ReturnType<typeof toProperties>) => flattenProperties(rows).map((r) => r.property.name);

  it('keeps a value match with its ancestors, expanded', () => {
    const found = findInState(toProperties({ users: [{ name: 'Ada' }, { name: 'Bob' }], count: 3 }), 'ada');
    expect(names(found.rows)).toEqual(['users', '0', 'name']);
    expect([found.count, found.capped]).toEqual([1, false]);
  });

  it('keeps a key match with its full value, closed', () => {
    const found = findInState(toProperties({ count: { a: 1 }, todos: [] }), 'COUNT');
    expect(names(found.rows)).toEqual(['count']);
    expect(found.rows[0].isExpanded).toBe(false);
    expect(found.rows[0].expandedValue!.properties.map((p) => p.name)).toEqual(['a']);
  });

  it('keeps every child of a key match, the ones without a match closed', () => {
    const found = findInState(toProperties({ user: { name: 'user1', tags: ['a'] } }), 'user');
    expect(names(found.rows)).toEqual(['user', 'name', 'tags']);
    const [name, tags] = found.rows[0].expandedValue!.properties;
    expect([found.rows[0].isExpanded, name.name, tags.name, tags.isExpanded, tags.expandedValue!.properties.length]).toEqual([true, 'name', 'tags', false, 1]);
    expect(found.count).toBe(2);
  });

  it('keeps only the matching children of a parent that matches by value only', () => {
    expect(names(findInState(toProperties({ list: { name: 'ada', age: 3 } }), 'ada').rows)).toEqual(['list', 'name']);
  });

  it('matches numbers as written, booleans and null', () => {
    expect(names(findInState(toProperties({ a: 1.5, b: true, c: null, d: 'x' }), '1.5').rows)).toEqual(['a']);
    expect(names(findInState(toProperties({ a: 1.5, b: true, c: null, d: 'x' }), 'true').rows)).toEqual(['b']);
    expect(names(findInState(toProperties({ a: 1.5, b: true, c: null, d: 'x' }), 'null').rows)).toEqual(['c']);
  });

  it('opens the groups that hold a match', () => {
    const items = Array.from({ length: 250 }, (_, i) => (i === 150 ? 'needle' : 'hay'));
    const found = findInState(toProperties({ items }), 'needle');
    expect(names(found.rows)).toEqual(['items', '[100 … 199]', '150']);
  });

  it('stops at 200 matches and says it was capped', () => {
    const found = findInState(toProperties({ items: Array.from({ length: 250 }, () => 'hit') }), 'hit');
    expect([found.count, found.capped]).toEqual([200, true]);
    expect(names(found.rows).filter((n) => /^\d+$/.test(n))).toHaveLength(200);
  });

  it('finds nothing and leaves the source rows untouched', () => {
    const rows = toProperties({ a: { b: 1 } });
    expect(findInState(rows, 'zzz')).toEqual({ rows: [], count: 0, capped: false });
    expect(rows[0].isExpanded).toBe(false);
  });
});

describe('state sizes', () => {
  it('formats B, whole KB and MB with one decimal', () => {
    expect([formatSize(1023), formatSize(1500), formatSize(2048), formatSize(1024 * 1024 * 1.25)]).toEqual(['1023 B', '1 KB', '2 KB', '1.3 MB']);
  });

  it('names the three largest top-level keys of an object state', () => {
    const state = { ui: 'x'.repeat(298), entities: 'y'.repeat(1498), tiny: 1, users: 'z'.repeat(98) };
    expect(stateSizeText(state)).toBe(`State size: ${formatSize(JSON.stringify(state).length)}. Largest: entities 1 KB, ui 300 B, users 100 B.`);
  });

  it('names fewer keys when the state has fewer', () => {
    expect(stateSizeText({ a: 1 })).toBe('State size: 7 B. Largest: a 1 B.');
  });

  it('gives only the size for an array or primitive state', () => {
    const state = ['x'.repeat(496)];
    expect(stateSizeText(state)).toBe('State size: 500 B.');
    expect(stateSizeText(5)).toBe('State size: 1 B.');
  });
});
