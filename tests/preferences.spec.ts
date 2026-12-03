import { describe, it, expect, beforeEach } from 'bun:test';
import {
  PREF_FOLLOW_SELECTION,
  PREF_HOVER_HIGHLIGHT,
  PREF_PERFORMANCE_TRACK,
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

  it('stores the performance track flag under its own key and falls back to off', () => {
    expect(PREF_PERFORMANCE_TRACK).toBe('au-devtools.performanceTrack');
    expect(readPref(PREF_PERFORMANCE_TRACK, parseBoolean, false)).toBe(false);
    localStorage.setItem(PREF_PERFORMANCE_TRACK, 'yes');
    expect(readPref(PREF_PERFORMANCE_TRACK, parseBoolean, false)).toBe(false);
    writePref(PREF_PERFORMANCE_TRACK, 'true');
    expect(readPref(PREF_PERFORMANCE_TRACK, parseBoolean, false)).toBe(true);
  });

  it('returns the fallback for missing or invalid values', () => {
    expect(readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true)).toBe(true);
    localStorage.setItem(PREF_HOVER_HIGHLIGHT, 'maybe');
    expect(readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true)).toBe(true);
    localStorage.setItem(PREF_THEME, 'purple');
    expect(readPref(PREF_THEME, parseTheme, 'auto')).toBe('auto');
  });

  it('never throws when storage fails', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')!;
    const deny = () => {
      throw new Error('denied');
    };
    Object.defineProperty(globalThis, 'localStorage', { value: { getItem: deny, setItem: deny }, configurable: true });
    try {
      expect(() => writePref(PREF_THEME, 'dark')).not.toThrow();
      expect(readPref(PREF_THEME, parseTheme, 'auto')).toBe('auto');
    } finally {
      Object.defineProperty(globalThis, 'localStorage', original);
    }
  });

  it('names the keys', () => {
    expect(PREF_FOLLOW_SELECTION).toBe('au-devtools.followChromeSelection');
    expect(PREF_HOVER_HIGHLIGHT).toBe('au-devtools.hoverHighlight');
    expect(PREF_THEME).toBe('au-devtools.theme');
    expect(splitPrefKey('components', 'v')).toBe('au-devtools.split.components.v');
  });
});

describe('update highlight preference', () => {
  beforeEach(() => localStorage.clear());

  it('defaults off for a missing or invalid value', async () => {
    const { PREF_UPDATE_HIGHLIGHT } = await import('@/sidebar/preferences');
    expect(PREF_UPDATE_HIGHLIGHT).toBe('au-devtools.updateHighlight');
    expect(readPref(PREF_UPDATE_HIGHLIGHT, parseBoolean, false)).toBe(false);
    localStorage.setItem(PREF_UPDATE_HIGHLIGHT, 'maybe');
    expect(readPref(PREF_UPDATE_HIGHLIGHT, parseBoolean, false)).toBe(false);
  });
});
