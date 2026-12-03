import { describe, it, expect, mock } from 'bun:test';
import { previewValue } from '@/shared/value-preview';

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
});
