import { describe, it, expect } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { sanitizeForTransport } from '@/hook/sanitize';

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
