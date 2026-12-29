import type { EditorOpenOutcome } from './types';

export type EditorPreset = 'jetbrains' | 'vscode' | 'cursor' | 'windsurf' | 'zed' | 'vite' | 'custom';

export interface EditorPrefs {
  root: string;
  preset: EditorPreset;
  template: string;
  /** The JetBrains IDE's port, 63342 to 63352; only the JetBrains preset uses it */
  port?: number;
  /** The IDE's name on that port when the user picked it, shown in Settings without a scan */
  product?: string;
}

export const DEFAULT_EDITOR: EditorPrefs = { root: '', preset: 'jetbrains', template: '' };

export const EDITOR_PRESETS: { value: EditorPreset; label: string; template: string }[] = [
  { value: 'jetbrains', label: 'JetBrains IDEs', template: 'http://localhost:63342/api/file/{path}:{line}:{column}' },
  { value: 'vscode', label: 'VS Code', template: 'vscode://file/{path}:{line}:{column}' },
  { value: 'cursor', label: 'Cursor', template: 'cursor://file/{path}:{line}:{column}' },
  { value: 'windsurf', label: 'Windsurf', template: 'windsurf://file/{path}:{line}:{column}' },
  { value: 'zed', label: 'Zed', template: 'zed://file/{path}:{line}:{column}' },
  { value: 'vite', label: 'Dev server (Vite)', template: '' },
  { value: 'custom', label: 'Custom URL', template: '' },
];

export const isValidTemplate = (template: string): boolean => /\{(path|relativePath)\}/.test(template);

export const JETBRAINS_PORTS = Array.from({ length: 11 }, (_, index) => 63342 + index);

export function editorTemplate(prefs: EditorPrefs): string {
  if (prefs.preset === 'custom') return prefs.template;
  const template = EDITOR_PRESETS.find((preset) => preset.value === prefs.preset)?.template ?? '';
  return prefs.preset === 'jetbrains' && prefs.port ? template.replace(':63342/', `:${prefs.port}/`) : template;
}

export const editorName = (prefs: EditorPrefs): string =>
  prefs.preset === 'custom' || prefs.preset === 'vite' ? 'your editor' : (EDITOR_PRESETS.find((preset) => preset.value === prefs.preset)?.label ?? 'your editor');

// The manifest allows only these two; another site would need a permission of its own
const mayAskVite = (base: string | null): base is string => !!base && /^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(base);

/** The editor while nobody chose one; never stored */
export const defaultPreset = (viteBase: string | null): EditorPreset => (mayAskVite(viteBase) ? 'vite' : DEFAULT_EDITOR.preset);

/** The editor that counts: the chosen one, else the default of the page */
export const editorInUse = (prefs: EditorPrefs, chosen: boolean, viteBase: string | null): EditorPrefs =>
  (chosen ? prefs : { ...prefs, preset: defaultPreset(viteBase) });

/** What Settings must still hold before a file can go to this editor, or null */
export function missingSetting(prefs: EditorPrefs, root: string): 'root' | 'template' | null {
  if (prefs.preset === 'vite') return null;
  if (!root) return 'root';
  return isValidTemplate(editorTemplate(prefs)) ? null : 'template';
}

export function parseEditorPrefs(raw: string): EditorPrefs | undefined {
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== 'object') return undefined;
    const preset = EDITOR_PRESETS.some((option) => option.value === value.preset) ? value.preset as EditorPreset : DEFAULT_EDITOR.preset;
    const prefs: EditorPrefs = { root: typeof value.root === 'string' ? value.root : '', preset, template: typeof value.template === 'string' ? value.template : '' };
    if (JETBRAINS_PORTS.includes(value.port)) prefs.port = value.port;
    if (typeof value.product === 'string') prefs.product = value.product;
    return prefs;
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

const safeDecode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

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
  const path = safeDecode(url.pathname);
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

/** A served path without the `base` of Vite, which is no folder of the project */
export function belowBase(path: SourcePath, viteBase: string | null): SourcePath {
  const base = viteBase ? safeDecode(new URL(viteBase).pathname).slice(1) : '';
  if (!base || !('relative' in path) || !path.relative.startsWith(base)) return path;
  const relative = path.relative.slice(base.length);
  return relative.startsWith('@fs/') ? fromFsPath(relative.slice(3)) : { relative };
}

/** What Vite resolves against the folder it runs in; null when the file is outside the project folder, if there is one */
function viteFilePath(root: string, path: SourcePath): string | null {
  if (root.trim()) return projectFile(root, path)?.absolute ?? null;
  return 'relative' in path ? path.relative : path.absolute;
}

const viteOpenUrl = (viteBase: string, path: string, line: number, column: number): string =>
  `${viteBase}__open-in-editor?file=${encodeURIComponent(`${path}:${line}:${column}`)}`;

const encodePath = (path: string) => path.split('/').map((segment) => encodeURIComponent(segment).replace(/%3A/g, ':')).join('/');

// The tags CopyTBXReferenceAction.IDE_TAGS gives each product; IntelliJ IDEA and unlisted IDEs use idea
const JETBRAINS_TOOLS: Record<string, string> = { webstorm: 'web-storm', phpstorm: 'php-storm', pycharm: 'pycharm', rubymine: 'rubymine', rider: 'rd', goland: 'goland', datagrip: 'dbe', clion: 'clion', appcode: 'appcode' };

/** The project name a jetbrains:// link carries: the root's folder name */
export const jetbrainsProject = (root: string): string => slashes(root.trim()).replace(/\/+$/, '').split('/').pop() ?? '';

/** The IDE's own navigate link: project by name, a project-relative path (no ":"), 0-based line and column (LogicalPosition) */
export function jetbrainsNavigateUrl(product: string | null, root: string, relative: string, line: number, column: number): string {
  const tool = JETBRAINS_TOOLS[product?.split(' ')[0].toLowerCase() ?? ''] ?? 'idea';
  return `jetbrains://${tool}/navigate/reference?project=${encodeURIComponent(jetbrainsProject(root))}&path=${encodePath(relative)}:${Math.max(0, line - 1)}:${Math.max(0, column - 1)}`;
}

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

const NOT_FETCHED = { text: null, sourceMap: null };

/** A script's text with the source map its response header names, for scripts without a `sourceMappingURL` comment */
export const fetchScript = (url: string): Promise<{ text: string | null; sourceMap: string | null }> => fetch(url).then(
  async (response) => (response.ok && !response.headers.get('Content-Type')?.includes('text/html') ? { text: await response.text(), sourceMap: response.headers.get('SourceMap') ?? response.headers.get('X-SourceMap') } : NOT_FETCHED),
  () => NOT_FETCHED,
);

const ANSWER_MS = 3000;

/** The JetBrains built-in server opens files under `/api/file` */
export const isJetBrainsUrl = (url: string): boolean => /^https?:\/\/[^/]+\/api\/file/i.test(url);

// The JetBrains built-in server answers 404 to a chrome-extension:// referrer unless "Allow unsigned requests" is on
function ask(url: string): Promise<Response | null> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(null);
    }, ANSWER_MS);
  });
  const answer = fetch(url, { referrerPolicy: 'no-referrer', credentials: 'omit', cache: 'no-store', signal: controller.signal }).catch(() => null);
  return Promise.race([answer, late]).finally(() => clearTimeout(timer));
}

/** Why the dev server did not take the file, or null. It says nothing about whether an editor opened. */
async function askVite(url: string): Promise<string | null> {
  const response = await ask(url);
  if (!response) return 'The dev server did not answer.';
  if (!response.ok) return `The dev server answered ${response.status} and did not open the file.`;
  return response.headers.get('Content-Type')?.includes('text/html') ? 'The dev server answered with a page and did not open the file.' : null;
}

export type ViteOutcome =
  | { kind: 'sent'; url: string }
  | { kind: 'no-vite' | 'not-local' }
  | { kind: 'outside-root'; path: SourcePath }
  | { kind: 'failed'; reason: string; file: string };

/** Sends a served file to the Vite dev server of the page. The callers say in their own words what happened. */
export async function sendToVite(served: SourcePath, line: number, column: number, root: string, viteBase: string | null): Promise<ViteOutcome> {
  if (!viteBase) return { kind: 'no-vite' };
  if (!mayAskVite(viteBase)) return { kind: 'not-local' };
  const path = belowBase(served, viteBase);
  const file = viteFilePath(root, path);
  if (!file) return { kind: 'outside-root', path };
  const url = viteOpenUrl(viteBase, file, line, column);
  const reason = await askVite(url);
  return reason ? { kind: 'failed', reason, file } : { kind: 'sent', url };
}

// Not cached: it runs alongside the file request, and the IDE on a port can change. Null when /api/about is not 2xx.
async function about(origin: string): Promise<{ product: string | null } | null> {
  const response = await ask(`${origin}/api/about`);
  if (!response?.ok) return null;
  const info = await response.json().catch(() => null);
  return { product: typeof info?.productName === 'string' && info.productName ? info.productName as string : null };
}

/** The JetBrains IDEs whose /api/about answers with a product name, in port order */
export async function findJetBrainsIdes(ports: number[] = JETBRAINS_PORTS, base = 'http://localhost'): Promise<Array<{ port: number; product: string }>> {
  const sorted = [...ports].sort((a, b) => a - b);
  const names = await Promise.all(sorted.map(async (port) => (await about(`${base}:${port}`))?.product ?? null));
  return sorted.flatMap((port, index) => (names[index] ? [{ port, product: names[index] }] : []));
}

// http(s) editor endpoints (JetBrains built-in server) are asked directly; other schemes go to the OS through openExternal
export async function openEditorUrl(url: string, openExternal: (link: string) => boolean | Promise<boolean>): Promise<EditorOpenOutcome> {
  if (!/^https?:/i.test(url)) {
    // shortcut: Chrome gives no answer for an external protocol, so a custom-scheme open counts as sent; upgrade if Chrome exposes protocol-handler results
    const opened = await Promise.resolve().then(() => openExternal(url)).catch(() => false);
    return opened ? { kind: 'opened', product: null } : { kind: 'no-answer', others: [] };
  }
  const jetbrains = isJetBrainsUrl(url);
  const target = new URL(url);
  const [ide, response] = await Promise.all([jetbrains ? about(target.origin) : null, ask(url)]);
  const product = ide?.product ?? null;
  if (response?.ok) return { kind: 'opened', product };
  // The IDE took an unsigned /api/about, so a 403/404 for the file means it has no /api/file (2026 IDEs without "IDE Remote Control")
  if (response && ide && (response.status === 403 || response.status === 404)) return { kind: 'no-file-service', product };
  if (response) return { kind: 'refused', product, status: response.status };
  return { kind: 'no-answer', others: [] };
}
