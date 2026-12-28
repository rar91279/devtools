import type { ExcludeRule } from '../shared/types';
import { parsePanelExcludeRules } from '../shared/exclude-rules';
import { DEFAULT_EDITOR, parseEditorPrefs, type EditorPrefs } from '../shared/editor-link';
import { DEFAULT_HIDE_KEYS, secretPattern } from '../shared/hide-secrets';

export const PREF_FOLLOW_SELECTION = 'au-devtools.followChromeSelection';
export const PREF_HOVER_HIGHLIGHT = 'au-devtools.hoverHighlight';
export const PREF_PERFORMANCE_TRACK = 'au-devtools.performanceTrack';
export const PREF_UPDATE_HIGHLIGHT = 'au-devtools.updateHighlight';
export const PREF_UPDATE_OUTLINE = 'au-devtools.updateOutline';
export const PREF_RECORD_ORIGINS = 'au-devtools.recordOrigins';
export const PREF_AGENT_ACTIONS = 'au-devtools.agentActions';
export const PREF_SECTIONS = 'au-devtools.sections';
export const PREF_PANEL_TAB = 'au-devtools.panel.tab';
export const PREF_FIRST_RUN_HINT = 'au-devtools.panel.first-run-hint';
export const PREF_PROFILER_GROUP = 'au-devtools.profiler.group';
export const PREF_STORE_KEEP_ON_RELOAD = 'au-devtools.store-keep-on-reload';

export const PREF_TREE_HIDE = 'au-devtools.tree.hide';
export const PREF_TREE_CACHED = 'au-devtools.tree.cached';
export const PREF_EDITOR = 'au-devtools.editor';
/** The project root per inspected origin; the editor choice in PREF_EDITOR is global */
export const editorRootKey = (origin: string): string => `au-devtools.editor-root.${origin}`;

export interface TreeHide {
  templateControllers: boolean;
  attributes: boolean;
  framework: boolean;
  /** A case-insensitive regular expression for row names and written tags */
  names: string;
  namesOn: boolean;
}

export const SHOW_ALL_ROWS: TreeHide = { templateControllers: false, attributes: false, framework: false, names: '', namesOn: false };

let nameRule: { text: string; pattern: RegExp | null } = { text: '', pattern: null };

/** The rule's expression, built once per text; null when empty or invalid */
export function nameRulePattern(text: string): RegExp | null {
  if (nameRule.text !== text) {
    let pattern: RegExp | null = null;
    try {
      pattern = text ? new RegExp(text, 'i') : null;
    } catch {
      /* an invalid rule hides nothing */
    }
    nameRule = { text, pattern };
  }
  return nameRule.pattern;
}

export const parseTreeHide: PrefParser<TreeHide> = (raw) => {
  try {
    const value = JSON.parse(raw);
    return {
      templateControllers: value?.templateControllers === true,
      attributes: value?.attributes === true,
      framework: value?.framework === true,
      names: typeof value?.names === 'string' ? value.names : '',
      namesOn: value?.namesOn === true,
    };
  } catch {
    return undefined;
  }
};

export const splitPrefKey = (key: string, orientation: 'h' | 'v'): string => `au-devtools.split.${key}.${orientation}`;

export type PrefParser<T> = (raw: string) => T | undefined;

export const parseBoolean: PrefParser<boolean> = (raw) => (raw === 'true' ? true : raw === 'false' ? false : undefined);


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
export const PREF_TIMELINE_LAYERS_OFF = 'au-devtools.timeline.layers-off';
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

export const PREF_HIDE_KEYS = 'au-devtools.hideKeys';

export const readHideKeys = (): string => readPref(PREF_HIDE_KEYS, (raw) => (secretPattern(raw) === 'invalid' ? undefined : raw), DEFAULT_HIDE_KEYS);

/** Read at each export, so a change on either surface applies to the next file or copy. */
export const readHidePattern = (): RegExp | null => secretPattern(readHideKeys()) as RegExp | null;

export const MAX_STARS = 200;

/** Starred component names per inspected origin, oldest first */
export const starsKey = (origin: string): string => `au-devtools.stars.${origin}`;

export const parseStars: PrefParser<string[]> = (raw) => {
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : undefined;
  } catch {
    return undefined;
  }
};

/** A component written under another tag is starred as "tag (name)", so starring it leaves the plain name alone */
export const starKeyOf = (node: { name: string; tag?: string }): string => (node.tag ? `${node.tag} (${node.name})` : node.name);

export const toggledStars = (stars: string[], name: string): string[] =>
  stars.includes(name) ? stars.filter((star) => star !== name) : [...stars, name].slice(-MAX_STARS);

/** The pinned Store path per store name, per inspected origin */
export const storePinKey = (origin: string): string => `au-devtools.store-pin.${origin}`;

export type StorePins = Record<string, Array<string | number>>;

export const parseStorePins: PrefParser<StorePins> = (raw) => {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const isPath = (path: unknown): path is Array<string | number> =>
      Array.isArray(path) && path.length > 0 && path.every((key) => typeof key === 'string' || typeof key === 'number');
    return Object.fromEntries(Object.entries(value).filter(([, path]) => isPath(path)));
  } catch {
    return undefined;
  }
};

/** The editor choice with the root of one origin; claimOldRoot (only for an origin running Aurelia) moves a root still in the global key to it */
export function readEditorPrefs(origin: string | null, claimOldRoot = false): EditorPrefs {
  const prefs = readPref(PREF_EDITOR, parseEditorPrefs, { ...DEFAULT_EDITOR });
  if (!origin || origin === 'null') return { ...prefs, root: '' };
  const own = readPref<string | null>(editorRootKey(origin), (raw) => raw, null);
  if (claimOldRoot && own === null && prefs.root.trim()) {
    writeEditorPrefs(origin, prefs);
    return prefs;
  }
  return { ...prefs, root: own ?? '' };
}

/** False while every reader gets the default editor */
export const hasEditorChoice = (): boolean => readPref<boolean>(PREF_EDITOR, () => true, false);

export function writeEditorPrefs(origin: string | null, { root, ...choice }: EditorPrefs): void {
  writePref(PREF_EDITOR, JSON.stringify(choice));
  writeEditorRoot(origin, root);
}

export function writeEditorRoot(origin: string | null, root: string): void {
  if (!origin || origin === 'null') return;
  if (root.trim()) writePref(editorRootKey(origin), root);
  else removePref(editorRootKey(origin));
}

function removePref(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* preferences are optional */
  }
}

/** Saved column widths in px and hidden column ids of one panel table */
export interface ColumnPrefs {
  w: Record<string, number>;
  h: string[];
  /** Columns that are off at first and that the user shows */
  s?: string[];
}

export const columnsPrefKey = (table: string): string => `au-devtools.columns.${table}`;

export const parseColumnPrefs = (columns: readonly string[], main: string): PrefParser<ColumnPrefs> => (raw) => {
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== 'object') return undefined;
    const { w, h, s } = value as { w?: unknown; h?: unknown; s?: unknown };
    const ids = (list: unknown): string[] => (Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string' && id !== main && columns.includes(id)) : []);
    const widths = w && typeof w === 'object' ? Object.entries(w) : [];
    return {
      w: Object.fromEntries(widths.filter(([id, px]) => columns.includes(id) && typeof px === 'number' && Number.isFinite(px) && px > 0)),
      h: ids(h),
      ...(s ? { s: ids(s) } : {}),
    };
  } catch {
    return undefined;
  }
};

export const PREF_EXCLUDE_RULES = 'au-devtools.excludeRules';

export const readExcludeRules = (): ExcludeRule[] =>
  readPref(PREF_EXCLUDE_RULES, (raw) => {
    try {
      return parsePanelExcludeRules(JSON.parse(raw));
    } catch {
      return undefined;
    }
  }, []);
