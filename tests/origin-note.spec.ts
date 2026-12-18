import { describe, it, expect } from 'bun:test';
import { causeParent } from '@/panel/tabs/origin-note';

describe('causeParent', () => {
  it('names the parent cause, and nothing without one', () => {
    expect(causeParent({ parent: 'click button' })).toBe(' ← click button');
    expect(causeParent({})).toBe('');
    expect(causeParent()).toBe('');
  });
});
