import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';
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
