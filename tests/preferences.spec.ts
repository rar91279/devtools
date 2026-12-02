import { describe, it, expect, beforeEach, spyOn } from 'bun:test';
import {
  PREF_FOLLOW_SELECTION,
  PREF_HOVER_HIGHLIGHT,
  PREF_THEME,
  parseBoolean,
  parseTheme,
  readPref,
  splitPrefKey,
  writePref,
} from '@/sidebar/preferences';

describe('preferences', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips values', () => {
    writePref(PREF_FOLLOW_SELECTION, 'false');
    expect(readPref(PREF_FOLLOW_SELECTION, parseBoolean, true)).toBe(false);
    writePref(PREF_THEME, 'dark');
    expect(readPref(PREF_THEME, parseTheme, 'auto')).toBe('dark');
  });

  it('returns the fallback for missing or invalid values', () => {
    expect(readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true)).toBe(true);
    localStorage.setItem(PREF_HOVER_HIGHLIGHT, 'maybe');
    expect(readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true)).toBe(true);
    localStorage.setItem(PREF_THEME, 'purple');
    expect(readPref(PREF_THEME, parseTheme, 'auto')).toBe('auto');
  });

  it('never throws when storage fails', () => {
    const get = spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const set = spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() => writePref(PREF_THEME, 'dark')).not.toThrow();
    expect(readPref(PREF_THEME, parseTheme, 'auto')).toBe('auto');
    get.mockRestore();
    set.mockRestore();
  });

  it('names the keys', () => {
    expect(PREF_FOLLOW_SELECTION).toBe('au-devtools.followChromeSelection');
    expect(PREF_HOVER_HIGHLIGHT).toBe('au-devtools.hoverHighlight');
    expect(PREF_THEME).toBe('au-devtools.theme');
    expect(splitPrefKey('components', 'v')).toBe('au-devtools.split.components.v');
  });
});
