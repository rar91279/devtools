import { describe, expect, it } from 'bun:test';
import { facts } from '../src/panel/facts';

describe('facts', () => {
  it('keeps values as plain text and leaves out undefined and null rows', () => {
    expect(facts({ Key: 'IFoo', Alias: undefined, Note: null, Size: 3, Flag: true })).toEqual([
      { term: 'Key', value: 'IFoo' },
      { term: 'Size', value: '3' },
      { term: 'Flag', value: 'true' },
    ]);
  });

  it('keeps user values of 0, empty text and none', () => {
    expect(facts({ order: 0, label: '', mode: 'none', Subscribers: 0 })).toEqual([
      { term: 'order', value: '0' },
      { term: 'label', value: '' },
      { term: 'mode', value: 'none' },
      { term: 'Subscribers', value: '0' },
    ]);
  });
});
