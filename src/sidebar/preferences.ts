import type { ThemeSetting } from '../shared/types';

export const PREF_FOLLOW_SELECTION = 'au-devtools.followChromeSelection';
export const PREF_HOVER_HIGHLIGHT = 'au-devtools.hoverHighlight';
export const PREF_THEME = 'au-devtools.theme';
export const PREF_SECTIONS = 'au-devtools.sections';
export const PREF_PANEL_TAB = 'au-devtools.panel.tab';

export const splitPrefKey = (key: string, orientation: 'h' | 'v'): string => `au-devtools.split.${key}.${orientation}`;

export type PrefParser<T> = (raw: string) => T | undefined;

export const parseBoolean: PrefParser<boolean> = (raw) => (raw === 'true' ? true : raw === 'false' ? false : undefined);

export const parseTheme: PrefParser<ThemeSetting> = (raw) =>
  raw === 'auto' || raw === 'light' || raw === 'dark' ? raw : undefined;

export function readPref<T>(key: string, parse: PrefParser<T>, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw == null) return fallback;
    return parse(raw) ?? fallback;
  } catch {
    return fallback;
  }
}

export function writePref(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* preferences are optional */
  }
}
