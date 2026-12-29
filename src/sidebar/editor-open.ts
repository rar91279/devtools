import { JETBRAINS_PORTS, belowBase, editorName, editorTemplate, editorUrl, findJetBrainsIdes, isJetBrainsUrl, jetbrainsNavigateUrl, jetbrainsProject, openEditorUrl, projectFile, sendToVite, type EditorPrefs, type SourcePath } from '../shared/editor-link';
import type { EditorOpenOutcome, MessagingGroup, RouteSourceTarget, SourceSite } from '../shared/types';
import type { Located } from './source-locator';

export type EditorTarget =
  | { kind: 'component'; id: string; componentName?: string }
  | { kind: 'lifecycle'; id: string; hook: string; classIndex?: number; componentName?: string }
  | { kind: 'member'; id: string; member: string; componentName?: string }
  | { kind: 'watch'; id: string; index: number; componentName?: string }
  | { kind: 'route'; routeId: string; target?: RouteSourceTarget; componentName?: string }
  | { kind: 'messaging'; appIndex: number; group: MessagingGroup; name: string; index: number; containerId?: string }
  | { kind: 'service'; containerId: string; name: string }
  | { kind: 'resource'; key: string; name: string }
  | { kind: 'leak'; name: string }
  | { kind: 'site'; site: SourceSite }
  | { kind: 'template'; file: SourcePath };

function editorChoice(root: string, match: SourcePath): EditorFileChoice {
  const file = projectFile(root, match);
  const raw = 'relative' in match ? match.relative : match.absolute;
  return file ? { path: file.relative, absolute: file.absolute } : { path: raw, absolute: raw };
}

const capital = (text: string) => `${text[0].toUpperCase()}${text.slice(1)}`;

function noFileService(product: string | null, project: string, handedOver: boolean, copiedNote: string): string {
  const ide = product ?? 'your JetBrains IDE';
  const link = `jetbrains:// link for the project "${project}"`;
  const fix = `set the project root in Settings to the folder ${ide} has open, or on 2026 IDEs install the "IDE Remote Control" plugin (Settings > Plugins).${copiedNote}`;
  return handedOver
    ? `${capital(ide)} has no open-file service for the browser, so the file went to ${ide} through a ${link}. If it does not open, ${fix}`
    : `${capital(ide)} has no open-file service for the browser and the ${link} could not be opened. ${capital(fix)}`;
}

function notOpened(outcome: Exclude<EditorOpenOutcome, { kind: 'opened' | 'no-file-service' }>, link: string, copiedNote: string): string {
  const jetbrains = isJetBrainsUrl(link);
  if (outcome.kind === 'refused') {
    if (!jetbrains) return `Your editor answered ${outcome.status}${NOT_OPENED}.${copiedNote}`;
    return `${JETBRAINS_REFUSED} In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again.${copiedNote}`;
  }
  if (!jetbrains) return `Your editor did not answer.${copiedNote}`;
  const others = outcome.others.slice(0, 3).map(({ port, product }) => ` ${product} answers on port ${port}.`).join('');
  return `No JetBrains IDE answers on port ${new URL(link).port || 80}. Start the IDE, or choose another IDE in Settings.${copiedNote}${others}`;
}

export const noResourceClass = (name: string): string => `The extension found no class for ${name}, so there is nothing to open.`;

export const noServiceClass =(name: string): string => `${name} is registered as a value, so there is no class to open.`;

export interface EditorFileChoice {
  path: string;
  absolute: string;
}

export interface EditorOpenResult {
  ok: boolean;
  message: string;
  /** The file that did not open, when it was found */
  file?: string;
  /** Same-named files to pick from when the exact one cannot be found */
  choices?: EditorFileChoice[];
}

export const JETBRAINS_REFUSED = 'Your JetBrains IDE did not open the file.';
export const NO_VITE = 'This page does not come from a Vite dev server.';
export const VITE_NOT_LOCAL = 'The extension can ask a Vite dev server only on http://localhost and http://127.0.0.1.';
const NOT_OPENED = ' and did not open the file';
const PICK_ONE = ' Pick one:';

/** The reason alone, for a sentence that already says that the file did not open and has no files to pick from */
export const withoutNotOpened = (message: string): string => message.replace(`${JETBRAINS_REFUSED} `, '').replace(NOT_OPENED, '').replace(PICK_ONE, '');

export type OpenExternal = (link: string) => Promise<boolean>;

export async function openLocated(located: Located | { error: string; choices: SourcePath[] }, prefs: EditorPrefs, openExternal: OpenExternal, viteBase: string | null = null): Promise<EditorOpenResult> {
  if ('choices' in located) return { ok: false, message: located.error, choices: located.choices.map((match) => editorChoice(prefs.root, belowBase(match, viteBase))) };
  if ('error' in located) return { ok: false, message: located.error };
  return openEditorAt(located.file, located.line, located.column, prefs, openExternal, viteBase);
}

const rawPath = (path: SourcePath): string => ('relative' in path ? path.relative : path.absolute);
const outsideRoot = (path: SourcePath, root: string): string => `The file ${rawPath(path)} is outside the project folder ${root}. Check the project root in Settings.`;
const copyPath = async (text: string): Promise<string> => ((await navigator.clipboard?.writeText(text).then(() => true, () => false)) ? ' The path is copied.' : '');

async function openThroughVite(path: SourcePath, line: number, column: number, root: string, viteBase: string | null): Promise<EditorOpenResult> {
  const name = rawPath(path).split(/[\\/]/).pop();
  const outcome = await sendToVite(path, line, column, root, viteBase);
  switch (outcome.kind) {
    case 'sent': return { ok: true, message: `Sent ${name}:${line} to the dev server. Nothing opened? Settings > Editor` };
    case 'no-vite': return { ok: false, file: name, message: NO_VITE };
    case 'not-local': return { ok: false, file: name, message: VITE_NOT_LOCAL };
    case 'outside-root': return { ok: false, file: name, message: outsideRoot(outcome.path, root) };
    case 'failed': return { ok: false, file: name, message: `${outcome.reason}${await copyPath(`${outcome.file}:${line}:${column}`)}` };
  }
}

export async function openEditorAt(path: SourcePath, line: number, column: number, prefs: EditorPrefs, openExternal: OpenExternal, viteBase: string | null = null): Promise<EditorOpenResult> {
  if (prefs.preset === 'vite') return openThroughVite(path, line, column, prefs.root, viteBase);
  const file = projectFile(prefs.root, path);
  const name = rawPath(path).split(/[\\/]/).pop();
  if (!file) return { ok: false, file: name, message: outsideRoot(path, prefs.root) };
  const label = `${file.relative}:${line}`;
  const link = editorUrl(editorTemplate(prefs), file, line, column);
  const outcome = await openEditorUrl(link, openExternal);
  if (outcome.kind === 'opened' && !/^https?:/i.test(link)) return { ok: true, message: `Sent ${label} to ${editorName(prefs)}. If nothing opens, check that ${editorName(prefs)} is installed.` };
  if (outcome.kind === 'opened') return { ok: true, message: `Opened ${label} in ${outcome.product ?? (prefs.preset === 'jetbrains' ? 'your JetBrains IDE' : editorName(prefs))}` };
  if (outcome.kind === 'no-answer' && isJetBrainsUrl(link)) {
    const target = new URL(link);
    outcome.others = await findJetBrainsIdes(JETBRAINS_PORTS.filter((port) => String(port) !== target.port), `${target.protocol}//${target.hostname}`);
  }
  const copiedNote = await copyPath(`${file.absolute}:${line}:${column}`);
  if (outcome.kind === 'no-file-service') {
    const handedOver = await openExternal(jetbrainsNavigateUrl(outcome.product, prefs.root, file.relative, line, column)).catch(() => false);
    const message = noFileService(outcome.product, jetbrainsProject(prefs.root), handedOver, copiedNote);
    return handedOver ? { ok: true, message } : { ok: false, file: name, message };
  }
  return { ok: false, file: name, message: notOpened(outcome, link, copiedNote) };
}
