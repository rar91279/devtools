import { describe, it, expect, beforeEach } from 'bun:test';
import {
  PREF_FOLLOW_SELECTION,
  PREF_HOVER_HIGHLIGHT,
  PREF_PERFORMANCE_TRACK,
  parseBoolean,
  readPref,
  splitPrefKey,
  parseTreeHide,
  starsKey,
  parseStars,
  toggledStars,
  MAX_STARS,
  writePref,
  PREF_EXCLUDE_RULES,
  readExcludeRules,
} from '@/sidebar/preferences';

describe('preferences', () => {
  beforeEach(() => localStorage.clear());

  it('round-trips values', () => {
    writePref(PREF_FOLLOW_SELECTION, 'false');
    expect(readPref(PREF_FOLLOW_SELECTION, parseBoolean, true)).toBe(false);
    writePref(PREF_HOVER_HIGHLIGHT, 'false');
    expect(readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true)).toBe(false);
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
  });

  it('never throws when storage fails', () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')!;
    const deny = () => {
      throw new Error('denied');
    };
    Object.defineProperty(globalThis, 'localStorage', { value: { getItem: deny, setItem: deny }, configurable: true });
    try {
      expect(() => writePref(PREF_HOVER_HIGHLIGHT, 'false')).not.toThrow();
      expect(readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true)).toBe(true);
    } finally {
      Object.defineProperty(globalThis, 'localStorage', original);
    }
  });

  it('names the keys', () => {
    expect(PREF_FOLLOW_SELECTION).toBe('au-devtools.followChromeSelection');
    expect(PREF_HOVER_HIGHLIGHT).toBe('au-devtools.hoverHighlight');
    expect(splitPrefKey('components', 'v')).toBe('au-devtools.split.components.v');
  });

  it('Stored value from before: a tree setting without name rule fields parses with an empty rule that is off', () => {
    expect(parseTreeHide('{"templateControllers":true,"attributes":false,"framework":true}')).toEqual({ templateControllers: true, attributes: false, framework: true, names: '', namesOn: false });
    expect(parseTreeHide('{"names":"^ux-","namesOn":true}')).toMatchObject({ names: '^ux-', namesOn: true });
    expect(parseTreeHide('{"names":3,"namesOn":"yes"}')).toMatchObject({ names: '', namesOn: false });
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

  it('keys stars by origin and drops the oldest name past the cap', () => {
    expect(starsKey('http://localhost:4173')).toBe('au-devtools.stars.http://localhost:4173');
    const full = Array.from({ length: MAX_STARS }, (_, i) => `c${i}`);
    expect(MAX_STARS).toBe(200);
    const next = toggledStars(full, 'c200');
    expect(next.length).toBe(200);
    expect(next[0]).toBe('c1');
    expect(next[199]).toBe('c200');
    expect(toggledStars(['a', 'b'], 'a')).toEqual(['b']);
    expect(parseStars('["a",1,"b"]')).toEqual(['a', 'b']);
    expect(parseStars('{}')).toBeUndefined();
    expect(parseStars('nope')).toBeUndefined();
  });
});

describe('exclude rules preference', () => {
  beforeEach(() => localStorage.clear());

  it('reads the valid rules only and no rules for a missing or broken value', () => {
    expect(readExcludeRules()).toEqual([]);
    localStorage.setItem(PREF_EXCLUDE_RULES, JSON.stringify([{ on: 'event', layer: 'events', title: 'input' }, { on: 'event', layer: 'events' }, 'x', { on: 'message', name: 'tick' }]));
    expect(readExcludeRules()).toEqual([{ on: 'event', layer: 'events', title: 'input' }, { on: 'message', name: 'tick' }]);
    localStorage.setItem(PREF_EXCLUDE_RULES, '{nope');
    expect(readExcludeRules()).toEqual([]);
  });
});
