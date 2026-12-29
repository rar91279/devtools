import { describe, expect, it, jest } from 'bun:test';
import * as natives from '../src/hook/natives';

describe('hook natives', () => {
  it('are the built-in functions themselves', () => {
    const pairs: [unknown, unknown][] = [
      [natives.isArray, Array.isArray],
      [natives.listFrom, Array.from],
      [natives.getProto, Object.getPrototypeOf],
      [natives.ownDesc, Object.getOwnPropertyDescriptor],
      [natives.ownDescs, Object.getOwnPropertyDescriptors],
      [natives.ownNames, Object.getOwnPropertyNames],
      [natives.keysOf, Object.keys],
      [natives.valuesOf, Object.values],
      [natives.entriesOf, Object.entries],
      [natives.fromEntries, Object.fromEntries],
      [natives.assign, Object.assign],
      [natives.hasOwn, Object.hasOwn],
      [natives.defineProp, Object.defineProperty],
      [natives.toText, JSON.stringify],
      [natives.fromText, JSON.parse],
      [natives.maxOf, Math.max],
      [natives.minOf, Math.min],
      [natives.round, Math.round]
    ];
    expect(pairs.map(([name, native]) => name === native)).toEqual(pairs.map(() => true));
  });

  it('tells a custom element from an attribute, a view and nothing', () => {
    expect([{ vmKind: 'customElement' }, { vmKind: 'customAttribute' }, { vmKind: 'synthetic' }, {}, null, undefined].map(natives.isCustomElement)).toEqual([true, false, false, false, false, false]);
  });

  it('reads the clock of fake timers', () => {
    jest.useFakeTimers();
    try {
      jest.setSystemTime(1_000);
      expect(natives.timeNow()).toBe(1_000);
    } finally {
      jest.useRealTimers();
    }
  });
});
