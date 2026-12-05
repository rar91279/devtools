export type EditorPreset = 'jetbrains' | 'vscode' | 'zed' | 'custom';

export interface EditorPrefs {
  root: string;
  preset: EditorPreset;
  template: string;
}

export const DEFAULT_EDITOR: EditorPrefs = { root: '', preset: 'jetbrains', template: '' };

export const EDITOR_PRESETS: { value: EditorPreset; label: string; template: string }[] = [
  { value: 'jetbrains', label: 'JetBrains IDEs', template: 'http://localhost:63342/api/file/{path}:{line}:{column}' },
  { value: 'vscode', label: 'VS Code', template: 'vscode://file/{path}:{line}:{column}' },
  { value: 'zed', label: 'Zed', template: 'zed://file/{path}:{line}:{column}' },
  { value: 'custom', label: 'Custom URL', template: '' },
];

export const isValidTemplate = (template: string): boolean => /\{(path|relativePath)\}/.test(template);

export const editorTemplate = (prefs: EditorPrefs): string =>
  prefs.preset === 'custom' ? prefs.template : (EDITOR_PRESETS.find((preset) => preset.value === prefs.preset)?.template ?? '');

export const editorName = (prefs: EditorPrefs): string =>
  prefs.preset === 'custom' ? 'your editor' : (EDITOR_PRESETS.find((preset) => preset.value === prefs.preset)?.label ?? 'your editor');

export function parseEditorPrefs(raw: string): EditorPrefs | undefined {
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object') return undefined;
    const preset = EDITOR_PRESETS.some((option) => option.value === value.preset) ? value.preset as EditorPreset : DEFAULT_EDITOR.preset;
    return { root: typeof value.root === 'string' ? value.root : '', preset, template: typeof value.template === 'string' ? value.template : '' };
  } catch {
    return undefined;
  }
}

export type SourcePath = { relative: string } | { absolute: string };

export interface ProjectFile {
  /** Forward slashes, drive letter kept */
  absolute: string;
  /** Relative to the project root */
  relative: string;
}

const DRIVE = /^[A-Za-z]:\//;
const slashes = (path: string) => path.replace(/\\/g, '/');

function fromFsPath(path: string): SourcePath {
  return { absolute: DRIVE.test(path.slice(1)) ? path.slice(1) : path };
}

/** Where a map source lives: relative to the project (served paths, webpack ids) or absolute (`/@fs/`, `file:`, drive letters). */
export function sourcePath(source: string, sourceRoot: string, mapUrl: string): SourcePath {
  const clean = slashes(source).replace(/[?#].*$/, '');
  if (clean.startsWith('webpack://')) return { relative: clean.replace(/^webpack:\/\/[^/]*\//, '').replace(/^(\.\/)+/, '') };
  if (DRIVE.test(clean)) return { absolute: clean };
  const joined = sourceRoot ? `${sourceRoot.replace(/\/?$/, '/')}${clean}` : clean;
  const url = new URL(joined, mapUrl);
  const path = decodeURIComponent(url.pathname);
  if (url.protocol === 'file:') return fromFsPath(path);
  if (path.startsWith('/@fs/')) return fromFsPath(path.slice(4));
  return { relative: path.replace(/^\/+/, '') };
}

function normalize(path: string): string {
  const [first, ...rest] = path.split('/');
  const out = [first];
  for (const segment of rest) {
    if (segment === '..') out.pop();
    else if (segment && segment !== '.') out.push(segment);
  }
  return out.join('/');
}

/** Joins a source with the project root; null when the result leaves the root. */
export function projectFile(rootSetting: string, path: SourcePath): ProjectFile | null {
  const root = slashes(rootSetting.trim()).replace(/\/+$/, '');
  if (!root) return null;
  const absolute = normalize('absolute' in path ? path.absolute : `${root}/${path.relative}`);
  const fold = (value: string) => (DRIVE.test(`${root}/`) ? value.toLowerCase() : value);
  if (!fold(absolute).startsWith(`${fold(root)}/`)) return null;
  return { absolute, relative: absolute.slice(root.length + 1) };
}

const encodePath = (path: string) => path.split('/').map((segment) => encodeURIComponent(segment).replace(/%3A/g, ':')).join('/');

export function editorUrl(template: string, file: ProjectFile, line: number, column: number): string {
  const http = /^https?:/i.test(template);
  const absolute = http ? encodePath(file.absolute) : file.absolute.startsWith('/') && template.includes('/{path}') ? file.absolute.slice(1) : file.absolute;
  return template
    .replace(/\{path\}/g, absolute)
    .replace(/\{relativePath\}/g, http ? encodePath(file.relative) : file.relative)
    .replace(/\{line\}/g, String(line))
    .replace(/\{column\}/g, String(column));
}

const pascal = (name: string) => name.replace(/(^|-)([a-z0-9])/g, (_, __, char: string) => char.toUpperCase());

/** `user-card` matches `user-card.ts` and `UserCard.js`, not `user-card.$au.ts`. */
export function nameMatches(source: string, name: string): boolean {
  const base = source.replace(/[?#].*$/, '').split('/').pop() ?? '';
  return [name, pascal(name)].some((candidate) => /^\.[cm]?[jt]sx?$/.test(base.slice(candidate.length)) && base.startsWith(candidate));
}

export const fetchText = (url: string): Promise<string | null> => fetch(url).then((response) => (response.ok ? response.text() : null), () => null);

// http(s) editor endpoints (JetBrains built-in server) answer opaque requests; other schemes go to the OS through window.open
export async function openEditorUrl(url: string, openExternal: (link: string) => boolean | Promise<boolean> = (link) => !!window.open(link, '_blank')): Promise<boolean> {
  try {
    if (/^https?:/i.test(url)) await fetch(url, { mode: 'no-cors' });
    else if (!(await openExternal(url))) return false;
    return true;
  } catch {
    return false;
  }
}
