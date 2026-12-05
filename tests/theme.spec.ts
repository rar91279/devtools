import { describe, it, expect } from 'bun:test';
import { applyTheme, resolveTheme } from '@/sidebar/theme';

describe('resolveTheme', () => {
  it('follows the DevTools theme', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('default', true)).toBe('light');
  });

  it('falls back to the OS preference without a DevTools theme', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });
});

describe('applyTheme', () => {
  it('sets exactly one theme class', () => {
    const root = document.createElement('html');
    applyTheme(root, 'dark');
    expect(root.className).toBe('dark');
    applyTheme(root, 'light');
    expect(root.className).toBe('light');
  });
});
