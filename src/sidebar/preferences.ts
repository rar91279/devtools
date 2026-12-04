import type { ThemeSetting } from '../shared/types';

export const PREF_FOLLOW_SELECTION = 'au-devtools.followChromeSelection';
export const PREF_HOVER_HIGHLIGHT = 'au-devtools.hoverHighlight';
export const PREF_THEME = 'au-devtools.theme';
export const PREF_PERFORMANCE_TRACK = 'au-devtools.performanceTrack';
export const PREF_UPDATE_HIGHLIGHT = 'au-devtools.updateHighlight';
export const PREF_SECTIONS = 'au-devtools.sections';
export const PREF_PANEL_TAB = 'au-devtools.panel.tab';
export const PREF_ROUTER_FULL_PATH = 'aurelia-devtools.router.fullPath';

export const PREF_TREE_HIDE = 'au-devtools.tree.hide';
export const PREF_REACTIVITY_VIEW = 'au-devtools.reactivity.view';
export const PREF_EDITOR = 'au-devtools.editor';

export type ReactivityView = 'list' | 'graph';

export const parseReactivityView: PrefParser<ReactivityView> = (raw) => (raw === 'list' || raw === 'graph' ? raw : undefined);

export interface TreeHide {
  templateControllers: boolean;
  attributes: boolean;
  framework: boolean;
}

export const SHOW_ALL_ROWS: TreeHide = { templateControllers: false, attributes: false, framework: false };

export const parseTreeHide: PrefParser<TreeHide> = (raw) => {
  try {
    const value = JSON.parse(raw);
    return { templateControllers: value?.templateControllers === true, attributes: value?.attributes === true, framework: value?.framework === true };
  } catch {
    return undefined;
  }
};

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

export const PREF_TIMELINE_BUFFER = 'au-devtools.timeline.bufferSize';
export const PREF_TIMELINE_LAYERS = 'au-devtools.timeline.layers';
export const DEFAULT_TIMELINE_BUFFER = 500;
const BUFFER_MIN = 50;
const BUFFER_MAX = 5000;
const BUFFER_STEP = 50;

export const clampBufferSize = (value: number, fallback = DEFAULT_TIMELINE_BUFFER): number =>
  Number.isFinite(value) ? Math.min(BUFFER_MAX, Math.max(BUFFER_MIN, Math.round(value / BUFFER_STEP) * BUFFER_STEP)) : fallback;

export const parseBufferSize: PrefParser<number> = (raw) => {
  const value = Number(raw);
  return raw.trim() !== '' && Number.isFinite(value) ? clampBufferSize(value) : undefined;
};
