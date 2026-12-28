import { describe, it, expect, mock, spyOn } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { builtinKind, builtinText, previewValue, toJson } from '@/shared/value-preview';

describe('previewValue', () => {
  it('lists the own data properties of a plain object', () => {
    expect(previewValue({ name: 'User 6', email: 'user6@example.com', role: 'user' }))
      .toBe('{name: "User 6", email: "user6@example.com", role: "user"}');
  });

  it('prefixes class instances with their class name', () => {
    class User { name = 'Ann'; age = 3; }
    expect(previewValue(new User())).toBe('User {name: "Ann", age: 3}');
  });

  it('shows the length and items of an array, nesting as {…} and […]', () => {
    expect(previewValue([{ a: 1 }, [1], 'x', 2, null, undefined, true])).toBe('Array(7) [{…}, […], "x", 2, null, undefined, true]');
  });

  it('renders empty containers', () => {
    expect(previewValue({})).toBe('{}');
    expect(previewValue([])).toBe('Array(0) []');
  });

  it('truncates long previews with an ellipsis', () => {
    const preview = previewValue({ a: 'x'.repeat(50), b: 'y'.repeat(50), c: 1 });
    expect(preview.length).toBeLessThanOrEqual(83);
    expect(preview).toStartWith('{a: "xxxx');
    expect(preview).toEndWith('…}');
  });

  it('truncates long arrays without reading every item', () => {
    const preview = previewValue(Array.from({ length: 10000 }, (_, i) => i));
    expect(preview).toStartWith('Array(10000) [0, 1, 2');
    expect(preview).toEndWith('…]');
  });

  it('never invokes getters and skips functions and private keys', () => {
    const get = mock(() => 1);
    const value = { id: 1, _secret: 2, run() {}, get computed() { return get(); } };
    expect(previewValue(value)).toBe('{id: 1}');
    expect(get).not.toHaveBeenCalled();
  });

  it('survives objects whose reflection throws', () => {
    const hostile = new Proxy({}, { ownKeys() { throw new Error('no'); } });
    expect(previewValue(hostile)).toBe('{…}');
  });

  it('reads properties that Aurelia turned into observed accessors without running the getter', () => {
    const get = mock(() => 'Ann');
    const user: Record<string, unknown> = {};
    Object.defineProperty(user, '$observers', { value: { name: { getValue: () => 'Ann' } } });
    Object.defineProperty(user, 'name', { get, enumerable: true, configurable: true });
    const v1: Record<string, unknown> = {};
    Object.defineProperty(v1, '__observers__', { value: { age: { getValue: () => 31 } } });
    Object.defineProperty(v1, 'age', { get, enumerable: true, configurable: true });
    expect(previewValue(user)).toBe('{name: "Ann"}');
    expect(previewValue(v1)).toBe('{age: 31}');
    expect(get).not.toHaveBeenCalled();
  });

  it('leaves out a property whose observer would run the getter of the app', () => {
    const get = mock(() => 1);
    const literal: Record<string, unknown> = { id: 1 };
    Object.defineProperty(literal, '$observers', { value: { total: { $get: get, getValue: get } } });
    Object.defineProperty(literal, 'total', { get, enumerable: true });
    const v1: Record<string, unknown> = { id: 2 };
    Object.defineProperty(v1, '__observers__', { value: { total: { dirtyChecker: {}, getValue: get } } });
    Object.defineProperty(v1, 'total', { get, enumerable: true });
    expect([previewValue(literal), previewValue(v1)]).toEqual(['{id: 1}', '{id: 2}']);
    expect(get).not.toHaveBeenCalled();
  });

  it('previews Maps and Sets like the console', () => {
    expect(previewValue(new Map([['ann', 1]]))).toBe('Map(1) {"ann" => 1}');
    expect(previewValue(new Set([1, 'a']))).toBe('Set(2) {1, "a"}');
  });
});

describe('toJson', () => {
  it('pretty-prints Maps as objects, Sets as arrays, cycles and functions as markers', () => {
    const value: Record<string, unknown> = { map: new Map([['a', 1]]), set: new Set([2]), fn: function run() {} };
    value.self = value;
    expect(JSON.parse(toJson(value))).toEqual({ map: { a: 1 }, set: [2], fn: 'ƒ run', self: '[Circular]' });
    expect(toJson([1])).toBe('[\n  1\n]');
  });

  it('keeps Map entries with a Symbol key', () => {
    expect(JSON.parse(toJson(new Map<unknown, unknown>([[Symbol('token'), 'abc'], ['a', 1]])))).toEqual({ 'Symbol(token)': 'abc', a: 1 });
  });

  it('stops at 1 MB', () => {
    expect(toJson('x'.repeat(2_000_000)).length).toBeLessThanOrEqual(1_000_001);
  });
});

describe('built-in values', () => {
  it('shows a Date, RegExp, URL and Error as readable text', () => {
    expect(previewValue(new Date(Date.UTC(2026, 11, 7, 10)))).toBe('Date 2026-12-07T10:00:00.000Z');
    expect(previewValue(/a+/g)).toBe('/a+/g');
    expect(previewValue(new URL('https://example.com/a?b=1'))).toBe('URL https://example.com/a?b=1');
    expect(previewValue(new TypeError('boom'))).toBe('TypeError: boom');
    expect(previewValue(new Error(''))).toBe('Error');
  });

  it('names an invalid date', () => {
    expect(previewValue(new Date('x'))).toBe('Invalid Date');
  });

  it('uses the same text inside an object preview', () => {
    expect(previewValue({ created: new Date(0) })).toBe('{created: Date 1970-01-01T00:00:00.000Z}');
  });

  it('recognises a Date from another realm', () => {
    const date = runInNewContext('new Date(0)');
    expect(date instanceof Date).toBe(false);
    expect(builtinText(date)).toBe('Date 1970-01-01T00:00:00.000Z');
  });

  it('leaves other objects alone', () => {
    expect(builtinText({})).toBeNull();
    expect(builtinText({ [Symbol.toStringTag]: 'Date' })).toBeNull();
  });

  it('copies a RegExp as its text and an Error as its name and message', () => {
    expect(JSON.parse(toJson(/a/g))).toBe('/a/g');
    expect(JSON.parse(toJson(new TypeError('x')))).toEqual({ name: 'TypeError', message: 'x' });
  });
});

describe('builtinKind', () => {
  it('names real built-ins and ignores objects that only borrow the tag', () => {
    expect(builtinKind(new Date(0))).toBe('Date');
    expect(builtinKind(new RangeError('x'))).toBe('Error');
    expect(builtinKind({ [Symbol.toStringTag]: 'Date' })).toBeNull();
    expect(builtinKind('Date')).toBeNull();
  });
});

describe('more built-in values', () => {
  const day = (globalThis as any).Temporal.PlainDate.from('2026-12-08');

  it('previews typed arrays, buffers, Temporal values, weak collections and promises', () => {
    expect(previewValue(new Uint8Array(1024))).toBe(previewValue(new Array(1024).fill(0)).replace('Array', 'Uint8Array'));
    expect(previewValue(new Float64Array([1, 2, 3]))).toBe('Float64Array(3) [1, 2, 3]');
    expect(previewValue(new BigInt64Array([1n]))).toBe('BigInt64Array(1) [1n]');
    expect(previewValue(new ArrayBuffer(16))).toBe('ArrayBuffer(16)');
    expect(previewValue(new SharedArrayBuffer(8))).toBe('SharedArrayBuffer(8)');
    expect(previewValue(new DataView(new ArrayBuffer(16)))).toBe('DataView(16)');
    expect(previewValue(day)).toBe('Temporal.PlainDate 2026-12-08');
    expect(previewValue(new WeakMap())).toBe('WeakMap');
    expect(previewValue(new WeakSet())).toBe('WeakSet');
    expect(previewValue(new WeakRef({}))).toBe('WeakRef');
    expect(previewValue(Promise.resolve(1))).toBe('Promise');
  });

  it('uses short texts inside an object preview', () => {
    expect(previewValue({ bytes: new Uint8Array(2), cache: new WeakMap(), day })).toBe('{bytes: Uint8Array(2), cache: WeakMap, day: Temporal.PlainDate 2026-12-08}');
  });

  it('recognises a typed array from another realm', () => {
    expect(previewValue(runInNewContext('new Int16Array([5])'))).toBe('Int16Array(1) [5]');
  });

  it('falls back to the tag when a Temporal value cannot be turned into text', () => {
    const broken = Object.create({ [Symbol.toStringTag]: 'Temporal.Instant', toString() { throw new Error('x'); } });
    expect(previewValue(broken)).toBe('Temporal.Instant');
  });

  it('previews a million-item typed array without listing its keys', () => {
    const samples = new Float64Array(1_000_000);
    const keys = spyOn(Object, 'keys');
    const start = performance.now();
    previewValue(samples);
    const took = performance.now() - start;
    expect(keys).not.toHaveBeenCalled();
    keys.mockRestore();
    expect(took).toBeLessThan(1);
  });

  it('copies typed arrays as arrays, buffers by size, Temporal as text and weak values by name', () => {
    expect(JSON.parse(toJson({ bytes: new Uint8Array([1, 2]), big: new BigInt64Array([3n]), buffer: new ArrayBuffer(4), view: new DataView(new ArrayBuffer(2)), day, cache: new WeakMap(), ready: Promise.resolve(1) })))
      .toEqual({ bytes: [1, 2], big: ['3n'], buffer: { byteLength: 4 }, view: { byteLength: 2 }, day: '2026-12-08', cache: '[WeakMap]', ready: '[Promise]' });
  });
});
