import { describe, it, expect } from 'bun:test';
import type { AppRecord } from '@/hook/apps';
import { v1Records, v1Roots } from '@/hook/v1';

describe('v1Roots', () => {
  it('keeps only Aurelia 1 records whose root is a controller', () => {
    const root = { behavior: {}, viewModel: {} };
    const complete = { version: 1, aurelia: { root } };
    const records = [
      { version: 2, aurelia: { root: { behavior: {} } } },
      { version: 1, aurelia: {} },
      { version: 1, aurelia: { root: { viewModel: {} } } },
      complete,
    ] as unknown as AppRecord[];
    expect(v1Records(records).map((record) => records.indexOf(record))).toEqual([3]);
    expect(v1Roots(records).length).toBe(1);
    expect(v1Roots(records)[0] === root).toBe(true);
  });
});
