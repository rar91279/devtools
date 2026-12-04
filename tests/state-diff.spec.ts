import { describe, it, expect } from 'bun:test';
import { diffStates } from '@/shared/state-diff';

describe('diffStates', () => {
  it('lists added, removed and changed keys', () => {
    expect(diffStates({ a: 1, b: 2 }, { a: 2, c: 3 })).toEqual({
      changes: [
        { path: 'a', kind: 'changed', before: 1, after: 2 },
        { path: 'b', kind: 'removed', before: 2 },
        { path: 'c', kind: 'added', after: 3 },
      ],
      total: 3,
    });
  });

  it('walks nested objects and arrays by index', () => {
    const { changes } = diffStates({ user: { token: 'x', name: 'a' }, items: [1, 2] }, { user: { name: 'a' }, items: [1, 5, 9] });
    expect(changes.map((c) => [c.kind, c.path])).toEqual([
      ['removed', 'user.token'],
      ['changed', 'items[1]'],
      ['added', 'items[2]'],
    ]);
  });

  it('reports a type change as one changed path', () => {
    expect(diffStates({ a: [1] }, { a: { 0: 1 } }).changes).toEqual([{ path: 'a', kind: 'changed', before: [1], after: { 0: 1 } }]);
  });

  it('finds nothing in identical states', () => {
    expect(diffStates({ a: [{ b: 1 }] }, { a: [{ b: 1 }] })).toEqual({ changes: [], total: 0 });
  });

  it('reports a changed root primitive under an empty path', () => {
    expect(diffStates(1, 2).changes).toEqual([{ path: '', kind: 'changed', before: 1, after: 2 }]);
  });

  it('keeps the first paths up to the cap and counts the rest', () => {
    const after = Object.fromEntries(Array.from({ length: 234 }, (_, i) => [`k${i}`, i]));
    const result = diffStates({}, after, 200);
    expect(result.changes).toHaveLength(200);
    expect(result.total).toBe(234);
  });
});
