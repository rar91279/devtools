import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';

function component(vmProps: Record<string, unknown>) {
  const el = document.createElement('map-holder');
  const controller: any = {
    definition: { name: 'map-holder', key: 'au:resource:custom-element:map-holder', bindables: {} },
    viewModel: { ...vmProps },
    host: el,
  };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return el;
}

const numbers = (length: number) => Array.from({ length }, (_, i) => i);

describe('hook collectionStamps', () => {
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

  it('reports an added entry once with the new rows and preview', () => {
    const roles = new Map([['admin', 1]]);
    const row = rowOf({ roles }, 'roles');
    expand(row);
    expect(hooks.collectionStamps([row.debugId])).toEqual([]);
    roles.set('editor', 2);
    const [answer]: any[] = hooks.collectionStamps([row.debugId]);
    expect(answer.id).toBe(row.debugId);
    expect(answer.preview).toBe('Map(2) {"admin" => 1, "editor" => 2}');
    expect(answer.properties.map((p: any) => p.name)).toEqual(['size', '[0]', '[1]']);
    expect(answer.properties[2].value).toBe('"editor" => 2');
    expect(hooks.collectionStamps([row.debugId])).toEqual([]);
  });

  it('reports a changed value under an existing key and a Set that gains an item', () => {
    const roles = new Map([['admin', 1]]);
    const tags = new Set(['a']);
    const mapRow = rowOf({ roles, tags }, 'roles');
    const setRow = hooks.getCustomElementInfo(document.querySelector('map-holder')!, false).customElementInfo.properties.find((p: any) => p.name === 'tags');
    hooks.collectionStamps([mapRow.debugId, setRow.debugId]);
    roles.set('admin', 5);
    tags.add('b');
    expect(hooks.collectionStamps([mapRow.debugId, setRow.debugId]).map((a: any) => a.id)).toEqual([mapRow.debugId, setRow.debugId]);
  });

  it('does not report an unchanged Map and forgets an id left out of the ask', () => {
    const roles = new Map([['admin', 1]]);
    const row = rowOf({ roles }, 'roles');
    hooks.collectionStamps([row.debugId]);
    expect(hooks.collectionStamps([row.debugId])).toEqual([]);
    hooks.collectionStamps([]);
    roles.set('editor', 2);
    expect(hooks.collectionStamps([row.debugId])).toEqual([]);
  });

  it('ignores ids that are not a Map, a Set or one of their groups', () => {
    const row = rowOf({ list: [1, 2] }, 'list');
    expect(hooks.collectionStamps([row.debugId, 999999])).toEqual([]);
  });

  it('compares the shown group of a 10 000-entry Map in under 2 ms', () => {
    const big = new Map(numbers(10000).map((i) => [`k${i}`, { n: i }]));
    const first = expand(rowOf({ big }, 'big'))[1];
    expect(first.name).toBe('[0 … 99]');
    hooks.collectionStamps([first.debugId]);
    const times: number[] = [];
    for (let run = 0; run < 7; run++) {
      const start = performance.now();
      hooks.collectionStamps([first.debugId]);
      times.push(performance.now() - start);
    }
    expect(times.sort((a, b) => a - b)[3]).toBeLessThan(2);
    big.set('k5', { n: -1 });
    const [answer]: any[] = hooks.collectionStamps([first.debugId]);
    expect(answer.properties).toHaveLength(100);
    expect(answer.properties[5].value).toBe('"k5" => {n: -1}');
  });

  it('answers an error for a collection whose entry throws, and still answers the others', () => {
    const bad = new Map<string, unknown>([['a', 1]]);
    const good = new Map([['x', 1]]);
    const badRow = rowOf({ bad, good }, 'bad');
    const goodRow = hooks.getCustomElementInfo(document.querySelector('map-holder')!, false).customElementInfo.properties.find((p: any) => p.name === 'good');
    hooks.collectionStamps([badRow.debugId, goodRow.debugId]);
    bad.forEach = () => { throw new Error('boom'); };
    (bad as any).entries = () => { throw new Error('boom'); };
    good.set('y', 2);
    const answers: any[] = hooks.collectionStamps([badRow.debugId, goodRow.debugId]);
    expect(answers).toContainEqual({ id: badRow.debugId, error: 'boom' });
    expect(answers.find((a: any) => a.id === goodRow.debugId).properties).toHaveLength(3);
  });
});
