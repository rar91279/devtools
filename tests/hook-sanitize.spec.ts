import { describe, it, expect } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { sanitizeForTransport, serializePropertyValue } from '@/hook/sanitize';

describe('sanitizeForTransport', () => {
  it('sends a Date, RegExp and URL as their text', () => {
    expect(sanitizeForTransport(new Date(0))).toBe('1970-01-01T00:00:00.000Z');
    expect(sanitizeForTransport(new Date('x'))).toBe('Invalid Date');
    expect(sanitizeForTransport({ pattern: /a+/g, link: new URL('https://example.com/a?b=1') }))
      .toEqual({ pattern: '/a+/g', link: 'https://example.com/a?b=1' });
  });

  it('keeps an Error as name, message and stack', () => {
    const error = new TypeError('boom');
    expect(sanitizeForTransport(error)).toEqual({ message: 'boom', stack: error.stack, name: 'TypeError' });
  });

  it('keeps the cause of an Error', () => {
    const copy = sanitizeForTransport(new Error('a', { cause: new Error('b') })) as { message: string; cause: { message: string } };
    expect(copy.message).toBe('a');
    expect(copy.cause.message).toBe('b');
  });

  it('keeps an Error from another frame as name, message and stack', () => {
    const error = runInNewContext("new TypeError('boom')");
    expect(sanitizeForTransport(error)).toEqual({ message: 'boom', stack: error.stack, name: 'TypeError' });
  });

  it('marks cycles and skips private keys', () => {
    const value: Record<string, unknown> = { a: 1, _b: 2 };
    value.self = value;
    expect(sanitizeForTransport(value)).toEqual({ a: 1, self: '[Circular]' });
  });
});

describe('sanitizeForTransport built-in values', () => {
  it('sends typed arrays as capped arrays, buffers by size, Temporal as text and weak values by name', () => {
    expect(sanitizeForTransport({ bytes: new Uint8Array([1, 2]), buffer: new ArrayBuffer(4), view: new DataView(new ArrayBuffer(2)), day: (globalThis as any).Temporal.PlainDate.from('2026-12-08'), cache: new WeakMap(), refs: new WeakSet(), ref: new WeakRef({}), ready: Promise.resolve(1) }))
      .toEqual({ bytes: [1, 2], buffer: { byteLength: 4 }, view: { byteLength: 2 }, day: '2026-12-08', cache: '[WeakMap]', refs: '[WeakSet]', ref: '[WeakRef]', ready: '[Promise]' });
    const samples = sanitizeForTransport(new Float64Array(1_000_000));
    expect(samples).toHaveLength(51);
    expect(samples[50]).toBe('[...999950 more]');
  });
});

describe('sanitizeForTransport copy budget', () => {
  it('copies a shared non-circular graph within budget and marks the rest too large', () => {
    let level: any = 1;
    for (let d = 0; d < 6; d++) {
      const list = Array.from({ length: 50 }, () => level);
      const obj: any = {};
      for (let k = 0; k < 30; k++) obj[`k${k}`] = list;
      level = obj;
    }
    const start = performance.now();
    const copy = sanitizeForTransport(level);
    expect(performance.now() - start).toBeLessThan(50);
    expect(JSON.stringify(copy)).toContain('[Too large]');
    expect(JSON.stringify(copy)).not.toContain('[Circular]');
  });

  it('leaves a small payload unchanged', () => {
    expect(sanitizeForTransport({ user: { name: 'Ann', tags: ['a', 'b'] } })).toEqual({ user: { name: 'Ann', tags: ['a', 'b'] } });
  });

  it('copies the same object twice when it is shared but not circular', () => {
    const shared = { x: 1 };
    expect(sanitizeForTransport({ a: shared, b: shared })).toEqual({ a: { x: 1 }, b: { x: 1 } });
  });
});

describe('sanitizeForTransport transportable values', () => {
  it('copies symbols, bigints, maps and sets so they can be cloned', () => {
    const copy = structuredClone(sanitizeForTransport({ a: Symbol('id'), b: [10n], m: new Map([[1, 2]]), s: new Set(['x']) }));
    expect(copy).toEqual({ a: 'Symbol(id)', b: ['10n'], m: { '1': 2 }, s: ['x'] });
  });

  it('caps map entries and set values', () => {
    const map = new Map(Array.from({ length: 40 }, (_, i) => [i, i]));
    const set = new Set(Array.from({ length: 60 }, (_, i) => i));
    const copy = sanitizeForTransport({ map, set });
    expect(Object.keys(copy.map)).toHaveLength(31);
    expect(copy.map['...']).toBe('10 more keys');
    expect(copy.set).toHaveLength(51);
    expect(copy.set[50]).toBe('[...10 more]');
  });

  it('serializes symbols and bigints as text and keeps their type', () => {
    expect(serializePropertyValue(Symbol('x'))).toEqual({ value: 'Symbol(x)', type: 'symbol' });
    expect(serializePropertyValue(10n)).toEqual({ value: '10n', type: 'bigint' });
  });
});
