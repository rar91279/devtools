import { askVite, belowBase, defaultPreset, editorTemplate, editorUrl, isValidTemplate, jetbrainsNavigateUrl, mayAskVite, openEditorUrl, projectFile, sourcePath, viteFilePath, viteOpenUrl, type EditorPrefs, type SourcePath } from '../shared/editor-link';
import type { Located } from '../sidebar/source-locator';

export type LinkOutcome =
  | { opened: 'editor'; url: string }
  | { opened: 'sources'; reason: 'no-editor' | 'compiled' | 'other-origin' | 'outside-root' | 'not-found' };

export interface LinkHandlerDeps {
  prefs(): EditorPrefs | Promise<EditorPrefs>;
  /** False while nobody chose an editor, so `prefs` names the default of a page without Vite */
  hasChoice(): boolean;
  /** Where the Vite dev server that serves the page answers */
  viteBase(): Promise<string | null>;
  detectRoot(): Promise<string | null>;
  /** 0-based line and column */
  locate(url: string, line: number, column: number): Promise<Located>;
  inspectedOrigin(): Promise<string | null>;
  /** Hands a non-http editor link (vscode://, zed://) to the OS */
  openExternal(url: string): Promise<boolean>;
  /** 0-based line and column */
  openResource(url: string, line: number, column: number): Promise<boolean>;
}

const COMPILED = /\.[cm]?js$/i;

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** Resolves a DevTools link (1-based line and column, missing = 1) to a project file in the editor, else reveals it in Sources. */
export function createLinkHandler(deps: LinkHandlerDeps) {
  return async (resource: { url: string }, lineNumber?: number, columnNumber?: number): Promise<LinkOutcome> => {
    const { url } = resource;
    const line = lineNumber || 1;
    const column = columnNumber || 1;
    const sources = async (reason: Extract<LinkOutcome, { opened: 'sources' }>['reason']): Promise<LinkOutcome> => {
      await deps.openResource(url, line - 1, column - 1);
      return { opened: 'sources', reason };
    };

    const stored = await deps.prefs();
    const chosen = deps.hasChoice();
    const viteBase = !chosen || stored.preset === 'vite' ? await deps.viteBase() : null;
    const prefs = chosen ? stored : { ...stored, preset: defaultPreset(viteBase) };
    const throughVite = prefs.preset === 'vite';
    const root = prefs.root.trim() || (await deps.detectRoot()) || '';
    const template = editorTemplate(prefs);
    if (throughVite ? !mayAskVite(viteBase) : !root || !isValidTemplate(template)) return sources('no-editor');

    const located = await deps.locate(url, line - 1, column - 1);
    let path: SourcePath;
    let at = { line, column };
    if ('file' in located) {
      path = located.file;
      at = located;
    } else {
      const parsed = parse(url);
      const original = /^(webpack|file):/i.test(url);
      if (!original && COMPILED.test(parsed?.pathname ?? url)) return sources('compiled');
      if (!original && (!parsed || parsed.origin === 'null' || parsed.origin !== (await deps.inspectedOrigin()))) return sources('other-origin');
      path = sourcePath(url, '', url);
    }

    if (throughVite) {
      const file = viteFilePath(root, belowBase(path, viteBase));
      if (!file) return sources('outside-root');
      const request = viteOpenUrl(viteBase!, file, at.line, at.column);
      return (await askVite(request)) ? sources('not-found') : { opened: 'editor', url: request };
    }

    const file = projectFile(root, path);
    if (!file) return sources('outside-root');
    const link = editorUrl(template, file, at.line, at.column);
    const outcome = await openEditorUrl(link, deps.openExternal);
    // shortcut: Chrome gives no answer for an external protocol, so a handed-over custom-scheme link counts as opened; upgrade if Chrome exposes protocol-handler results
    if (outcome.kind === 'opened') return { opened: 'editor', url: link };
    if (outcome.kind !== 'no-file-service') return sources('not-found');
    const navigate = jetbrainsNavigateUrl(outcome.product, root, file.relative, at.line, at.column);
    return (await deps.openExternal(navigate).catch(() => false)) ? { opened: 'editor', url: navigate } : sources('not-found');
  };
}
