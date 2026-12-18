import { describe, expect, it } from 'bun:test';
import { facts } from '../src/panel/facts';

describe('facts', () => {
  it('keeps values as plain text and leaves out empty, none and 0 rows', () => {
    expect(facts({ Key: 'IFoo', Count: 0, Alias: undefined, Note: '', Kind: 'none', Size: 3, Flag: true })).toEqual([
      { term: 'Key', value: 'IFoo' },
      { term: 'Size', value: '3' },
      { term: 'Flag', value: 'true' },
    ]);
  });
});
