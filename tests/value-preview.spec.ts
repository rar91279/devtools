import { describe, it, expect, mock } from 'bun:test';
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
