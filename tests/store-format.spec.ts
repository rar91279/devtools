import { describe, it, expect } from 'bun:test';
import { actionLabel, actionPayload, expandedPaths, findInState, stateSize, storeActionTest, toProperties } from '@/sidebar/store-format';
import { flattenProperties } from '@/sidebar/format';
import { statePath } from '@/shared/state-diff';
import type { Property } from '@/shared/types';

/** The rows a closed row builds when it is opened */
const built = (row: Property): Property[] => row.expandedValue!.build?.() ?? row.expandedValue!.properties;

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
    const [first] = built(todos);
    expect(first).toMatchObject({ name: '0', type: 'object', canExpand: true });
    expect(built(first).map((p) => p.name)).toEqual(['id', 'text']);
  });

  it('only lets non-empty containers expand', () => {
    const props = toProperties({ a: [], o: {} });
    expect(props.map((p) => p.canExpand)).toEqual([false, false]);
  });

  it('groups arrays over 100 items so every item can be reached', () => {
    const [list] = toProperties({ list: Array.from({ length: 250 }, (_, i) => i) });
    const groups = built(list);
    expect(groups.map((p) => p.name)).toEqual(['[0 … 99]', '[100 … 199]', '[200 … 249]']);
    expect(groups[2]).toMatchObject({ type: 'group', groupOf: 'array', value: '', canExpand: true, canEdit: false });
    const items = built(groups[2]);
    expect(items.at(-1)).toMatchObject({ name: '249', value: 249 });
    expect(items).toHaveLength(50);
    expect(flattenProperties([{ ...list, isExpanded: true, expandedValue: { properties: groups } }]).some((r) => r.property.name === '…')).toBe(false);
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

  it('builds a 50 000-item array only down to its first-level groups', () => {
    const [list] = toProperties({ list: Array.from({ length: 50000 }, (_, i) => ({ i })) }, new Set(['list']));
    const groups = list.expandedValue!.properties;
    expect(groups.map((g) => g.expandedValue!.key)).toEqual([0, 1, 2, 3, 4].map((n) => `list.[${n * 10000}…${n * 10000 + 9999}]`));
    expect(groups.every((g) => g.canExpand && !g.isExpanded && g.expandedValue!.properties.length === 0)).toBe(true);
    const hundreds = built(groups[4]);
    expect([hundreds.length, hundreds[0].expandedValue!.key, hundreds[0].expandedValue!.properties.length]).toEqual([100, 'list.[40000…40099]', 0]);
    expect(built(hundreds[99]).at(-1)).toMatchObject({ name: '49999', canExpand: true });
  });

  it('builds closed nested objects without their children', () => {
    const rows = toProperties(Object.fromEntries(Array.from({ length: 1000 }, (_, i) => [`k${i}`, { inner: { deep: i } }])));
    expect(rows).toHaveLength(1000);
    expect(rows.every((r) => r.canExpand && !r.isExpanded && r.expandedValue!.properties.length === 0)).toBe(true);
    expect(built(rows[7])[0]).toMatchObject({ name: 'inner', canExpand: true, isExpanded: false });
  });

  it('knows whether a closed container can open without building it', () => {
    const rows = toProperties({ a: [], o: {}, full: [0], obj: { x: undefined } });
    expect(rows.map((r) => r.canExpand)).toEqual([false, false, true, true]);
    expect(rows.map((r) => r.expandedValue?.key)).toEqual(['a', 'o', 'full', 'obj']);
  });

  it('builds an open path in a new state and leaves the closed paths below it unbuilt', () => {
    const [todos] = toProperties({ todos: [{ id: 1, tags: ['a'] }, { id: 2 }] }, new Set(['todos', 'todos.0']));
    const [first, second] = todos.expandedValue!.properties;
    expect([first.isExpanded, second.isExpanded, second.expandedValue!.properties.length]).toEqual([true, false, 0]);
    const tags = first.expandedValue!.properties.find((p) => p.name === 'tags')!;
    expect([tags.isExpanded, tags.expandedValue!.properties.length]).toEqual([false, 0]);
  });
});

describe('state edits', () => {
  it('labels an edit row with its path', () => {
    expect(actionLabel({ type: '@edit', path: 'user.name', value: 'Ann' })).toBe('@edit user.name');
    expect(statePath(['items', 0, 'done'])).toBe('items[0].done');
  });
});

describe('findInState', () => {
  const names = (rows: Property[]) => flattenProperties(rows).map((r) => r.property.name);

  it('keeps a value match with its ancestors, expanded', () => {
    const found = findInState({ users: [{ name: 'Ada' }, { name: 'Bob' }], count: 3 }, 'ada');
    expect(names(found.rows)).toEqual(['users', '0', 'name']);
    expect([found.count, found.capped]).toEqual([1, false]);
  });

  it('keeps a key match with its full value, closed', () => {
    const found = findInState({ count: { a: 1 }, todos: [] }, 'COUNT');
    expect(names(found.rows)).toEqual(['count']);
    expect(found.rows[0].isExpanded).toBe(false);
    expect(built(found.rows[0]).map((p) => p.name)).toEqual(['a']);
  });

  it('keeps every child of a key match, the ones without a match closed', () => {
    const found = findInState({ user: { name: 'user1', tags: ['a'] } }, 'user');
    expect(names(found.rows)).toEqual(['user', 'name', 'tags']);
    const [name, tags] = found.rows[0].expandedValue!.properties;
    expect([found.rows[0].isExpanded, name.name, tags.name, tags.isExpanded, built(tags).length]).toEqual([true, 'name', 'tags', false, 1]);
    expect(found.count).toBe(2);
  });

  it('keeps only the matching children of a parent that matches by value only', () => {
    expect(names(findInState({ list: { name: 'ada', age: 3 } }, 'ada').rows)).toEqual(['list', 'name']);
  });

  it('matches numbers as written, booleans and null', () => {
    expect(names(findInState({ a: 1.5, b: true, c: null, d: 'x' }, '1.5').rows)).toEqual(['a']);
    expect(names(findInState({ a: 1.5, b: true, c: null, d: 'x' }, 'true').rows)).toEqual(['b']);
    expect(names(findInState({ a: 1.5, b: true, c: null, d: 'x' }, 'null').rows)).toEqual(['c']);
  });

  it('opens the groups that hold a match', () => {
    const items = Array.from({ length: 250 }, (_, i) => (i === 150 ? 'needle' : 'hay'));
    const found = findInState({ items }, 'needle');
    expect(names(found.rows)).toEqual(['items', '[100 … 199]', '150']);
  });

  it('stops at 200 matches and says it was capped', () => {
    const found = findInState({ items: Array.from({ length: 250 }, () => 'hit') }, 'hit');
    expect([found.count, found.capped]).toEqual([200, true]);
    expect(names(found.rows).filter((n) => /^\d+$/.test(n))).toHaveLength(200);
  });

  it('finds nothing', () => {
    expect(findInState({ a: { b: 1 } }, 'zzz')).toEqual({ rows: [], count: 0, capped: false });
  });

  it('builds rows only on the paths to matches and leaves a match closed and unbuilt', () => {
    const rows = Array.from({ length: 50000 }, (_, id) => ({ id, name: `row ${id}`, tags: ['t'] }));
    const found = findInState({ rows }, 'row 49999');
    expect(names(found.rows)).toEqual(['rows', '[40000 … 49999]', '[49900 … 49999]', '49999', 'name']);
    const row = found.rows[0].expandedValue!.properties[0].expandedValue!.properties[0].expandedValue!.properties[0];
    expect(row.expandedValue!.properties.map((p) => p.name)).toEqual(['name']);
    expect(found.rows[0].expandedValue!.properties).toHaveLength(1);
  });

  it('keeps the children of a match closed and unbuilt, opening with the paths that were open before', () => {
    const found = findInState({ user: { id: 'user', prefs: { theme: { dark: true } } } }, 'user', new Set(['user.prefs', 'user.prefs.theme']));
    const prefs = found.rows[0].expandedValue!.properties[1];
    expect([prefs.name, prefs.isExpanded, prefs.expandedValue!.properties.length]).toEqual(['prefs', false, 0]);
    const [theme] = built(prefs);
    expect([theme.isExpanded, theme.expandedValue!.properties.map((p) => p.name)]).toEqual([true, ['dark']]);
  });

  it('counts key and value matches across groups and open matches', () => {
    const state = { users: Array.from({ length: 150 }, (_, i) => ({ name: i % 7 ? 'bob' : 'ada', ada: i })), adapter: 'x' };
    const found = findInState(state, 'ada');
    expect([found.count, found.capped]).toEqual([173, false]);
    expect(names(found.rows).filter((n) => n === 'name')).toHaveLength(22);
  });
});

describe('state sizes', () => {
  it('names the three largest top-level keys of an object state', () => {
    const state = { ui: 'x'.repeat(298), entities: 'y'.repeat(1498), tiny: 1, users: 'z'.repeat(98) };
    expect(stateSize(state)).toEqual({ bytes: JSON.stringify(state).length, largest: 'entities 1 KB, ui 300 B, users 100 B' });
  });

  it('sums the top-level keys to the full JSON length, skipping keys JSON leaves out', () => {
    const state = { a: undefined, 'k"ey': 'é"\n', f: () => 1, n: null, list: [1, undefined, { x: 'y' }], deep: { z: 'w'.repeat(1100) } };
    expect(stateSize(state).largest).toBe('deep 1 KB, list 18 B, k"ey 7 B');
    expect(stateSize(state).bytes).toBe(JSON.stringify(state).length);
    expect(stateSize({})).toEqual({ bytes: 2, largest: '' });
  });

  it('names fewer keys when the state has fewer', () => {
    expect(stateSize({ a: 1 })).toEqual({ bytes: 7, largest: 'a 1 B' });
  });

  it('gives only the size for an array or primitive state', () => {
    const state = ['x'.repeat(496)];
    expect(stateSize(state)).toEqual({ bytes: 500, largest: '' });
    expect(stateSize(5)).toEqual({ bytes: 1, largest: '' });
  });
});

describe('storeActionTest', () => {
  const v2 = { store: 'default', index: 2, t: 0, action: { type: 'add', amount: 2 }, prev: 1 };
  const v1 = { store: 'default', index: 2, t: 0, action: { name: 'increment', params: [2], pipedActions: [{ name: 'increment', params: [2] }] }, prev: 1 };

  it('Aurelia 2 text: both states, the action and the handler assertion', () => {
    expect(storeActionTest(v2, { total: 1 }, { total: 3 }, false, null).split('\n')).toEqual([
      '// default action #2: add',
      'const before = {', '  "total": 1', '};',
      'const action = {', '  "type": "add",', '  "amount": 2', '};',
      'const after = {', '  "total": 3', '};',
      'expect(handler(before, action)).toEqual(after);',
    ]);
  });

  it('Aurelia 1 text: awaits the named action with its params', () => {
    const text = storeActionTest(v1, { count: 1 }, { count: 3 }, true, null);
    expect(text).toStartWith('// default action #2: increment\nconst before = {');
    expect(text).not.toContain('const action');
    expect(text).toEndWith('expect(await increment(before, 2)).toEqual(after);');
    expect(storeActionTest({ ...v1, action: { name: 'add item', params: [] } }, 1, 2, true, null)).toEndWith('expect(await handler(before)).toEqual(after);');
  });

  it('Secrets hidden: a key matching the pattern is hidden in both states', () => {
    const text = storeActionTest(v2, { token: 'a1', n: 1 }, { token: 'b2', n: 2 }, false, /token/i);
    expect(text).not.toContain('a1');
    expect(text).not.toContain('b2');
    expect(text.match(/"token": "\[hidden\]"/g)).toHaveLength(2);
  });

  it('cuts a text over 1 MB with a last line', () => {
    const text = storeActionTest(v2, { big: 'x'.repeat(1_200_000) }, {}, false, null);
    expect(text.length).toBeLessThan(1_000_100);
    expect(text).toEndWith('\n// cut at 1 MB');
  });
});

describe('actionPayload', () => {
  it('leaves out what the label says and what says nothing', () => {
    expect(actionPayload({ type: 'addItem', text: 'x' })).toEqual({ text: 'x' });
    expect(actionPayload({ name: 'addTodo', params: ['a'], type: undefined, pipedActions: [{}] })).toEqual({ params: ['a'] });
    expect(actionPayload({ name: 'both', pipedActions: [{}, {}] })).toEqual({ pipedActions: [{}, {}] });
  });

  it('is undefined when nothing else is left', () => {
    for (const action of [{ type: 'increment' }, 'increment', null, undefined, 3]) expect(actionPayload(action)).toBeUndefined();
  });
});
