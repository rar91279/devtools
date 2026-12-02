import { describe, it, expect } from 'bun:test';
import { applyTheme, resolveTheme } from '@/sidebar/theme';

describe('resolveTheme', () => {
  it('lets an explicit setting win', () => {
    expect(resolveTheme('light', 'dark', true)).toBe('light');
    expect(resolveTheme('dark', 'default', false)).toBe('dark');
  });

  it('follows the DevTools theme on auto', () => {
    expect(resolveTheme('auto', 'dark', false)).toBe('dark');
    expect(resolveTheme('auto', 'default', true)).toBe('light');
  });

  it('falls back to the OS preference without a DevTools theme', () => {
    expect(resolveTheme('auto', null, true)).toBe('dark');
    expect(resolveTheme('auto', null, false)).toBe('light');
  });

  it('treats an invalid setting as auto', () => {
    expect(resolveTheme('purple' as any, null, true)).toBe('dark');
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
