import { describe, expect, it } from 'bun:test';
import * as natives from '../src/hook/natives';

describe('hook natives', () => {
  it('are the built-in functions themselves', () => {
    expect(natives.isArray === Array.isArray).toBe(true);
  });
});
