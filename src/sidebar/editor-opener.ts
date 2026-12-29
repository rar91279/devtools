import { DI, resolve } from 'aurelia';
import { defaultPreset, editorName, editorTemplate, isValidTemplate, type EditorPrefs } from '../shared/editor-link';
import { IAnnouncer } from './announcer';
import { IDebugHost } from './di';
import { hasEditorChoice, readEditorPrefs, writeEditorPrefs, writeEditorRoot } from './preferences';
import { couldNotOpenInEditor } from '../shared/sentences';
import { fileOf } from '../shared/stack';
import { withoutNotOpened, type EditorFileChoice, type EditorOpenResult, type EditorTarget } from './editor-open';
import { ROOT_FIELD_ID, TEMPLATE_FIELD_ID } from './components/settings-page';

export const NO_PROJECT_ROOT = 'Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.';
export const CHANGE_EDITOR = 'Change it in Settings > Editor.';
export const FROM_DEV_SERVER = '(project folder from your dev server)';
export const NO_TEMPLATE = 'Set a URL template in Settings to open files in your editor.';

/** How long a hand-over without an answer stays in sight */
export const HAND_OVER_MS = 6000;

function subjectOf(target: EditorTarget): string {
  switch (target.kind) {
    case 'site': return fileOf(target.site.url);
    case 'template': return fileOf('relative' in target.file ? target.file.relative : target.file.absolute);
    case 'member': return target.member;
    case 'lifecycle': return target.hook;
    case 'watch': return 'the watch callback';
    case 'component': return target.componentName ?? 'the component class';
    case 'route': return target.componentName ?? 'the route';
    default: return target.name;
  }
}

/** The Editor settings of this surface and the one Open in editor path every view uses. */
export class EditorOpener {
  prefs: EditorPrefs = readEditorPrefs(null);
  /** Nothing was ever saved, so `prefs` names an editor nobody chose */
  private isDefault = !hasEditorChoice();
  /** Where the Vite dev server that serves the page answers */
  private viteBase: string | null = null;
  private viteRead = 0;
  private newestRead: Promise<void> = Promise.resolve();
  /** The inspected page origin the root belongs to; null while it cannot be read */
  origin: string | null = null;
  /** Set by the shell from com.chrome.devtools.json; never saved on its own */
  detectedRoot: string | null = null;
  /** Set by the shell: opens Settings at the missing field */
  openSettings: ((fieldId: string) => void) | null = null;

  /** What the last call left to say: a failure until the next action, a hand-over for a while */
  note: string | null = null;
  private handOverTimer: ReturnType<typeof setTimeout> | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);

  /** An opaque origin (about:blank, file:) keeps no root */
  setOrigin(origin: string | null): void {
    if (origin === 'null') origin = null;
    if (origin === this.origin) return;
    this.origin = origin;
    this.viteBase = null;
    this.load();
  }

  load(): void {
    this.read(false);
  }

  private read(claimOldRoot: boolean): void {
    const prefs = readEditorPrefs(this.origin, claimOldRoot);
    this.isDefault = !hasEditorChoice();
    this.prefs = this.isDefault ? { ...prefs, preset: defaultPreset(this.viteBase) } : prefs;
  }

  /** The default depends on the page; read again at a click, because the page can load its scripts after it was read */
  readDefault(): Promise<void> {
    if (this.isDefault) this.newestRead = this.readViteBase(++this.viteRead);
    return this.newestRead;
  }

  private async readViteBase(read: number): Promise<void> {
    const viteBase = await this.debugHost.viteBase().catch(() => null);
    if (read !== this.viteRead) return this.newestRead;
    if (viteBase === this.viteBase) return;
    this.viteBase = viteBase;
    this.load();
  }

  /** Called once Aurelia is detected, so a root saved before roots were kept per site moves to an app, not any page */
  claimOldRoot(): void {
    this.read(true);
  }

  save(prefs: EditorPrefs): void {
    this.prefs = prefs;
    // A project root alone chooses no editor
    if (this.isDefault && prefs.preset === defaultPreset(this.viteBase) && !prefs.template && !prefs.port) return writeEditorRoot(this.origin, prefs.root);
    this.isDefault = false;
    writeEditorPrefs(this.origin, prefs);
  }

  /** The saved root, else the one the dev server publishes */
  get effectiveRoot(): string {
    return this.prefs.root.trim() || this.detectedRoot || '';
  }

  /** Why Open in editor cannot run yet, or null */
  get unavailableReason(): string | null {
    if (this.prefs.preset === 'vite') return null;
    if (!this.effectiveRoot) return NO_PROJECT_ROOT;
    return isValidTemplate(editorTemplate(this.prefs)) ? null : NO_TEMPLATE;
  }

  /** The title of an Editor button: the reason it cannot run yet, else the action with the program it opens */
  titleOf(action: string, shortcut = ''): string {
    const title = `${action} in ${editorName(this.prefs)}${shortcut && ` (${shortcut})`}`;
    return this.unavailableReason ?? (this.isDefault ? `${title}. ${CHANGE_EDITOR}` : title);
  }

  open(target: EditorTarget): Promise<EditorOpenResult> {
    return this.run(subjectOf(target), (prefs) => this.debugHost.openInEditor(target, prefs));
  }

  /** One of the same-named files an earlier open offered */
  openFile(choice: EditorFileChoice): Promise<EditorOpenResult> {
    return this.run(fileOf(choice.path), (prefs) => this.debugHost.openFileInEditor(choice, prefs));
  }

  /** Also for a caller that shows the result in a line of its own */
  dropNote(): void {
    if (this.handOverTimer) clearTimeout(this.handOverTimer);
    this.handOverTimer = null;
    this.note = null;
  }

  dropFailure(): void {
    if (!this.handOverTimer) this.note = null;
  }

  private setNote(subject: string, { ok, message, file }: EditorOpenResult): void {
    this.dropNote();
    if (ok && message.startsWith('Opened ')) return;
    this.note = ok ? message : couldNotOpenInEditor(file ?? subject, withoutNotOpened(message));
    if (ok) this.handOverTimer = setTimeout(() => this.dropNote(), HAND_OVER_MS);
  }

  private async run(subject: string, call: (prefs: EditorPrefs) => Promise<EditorOpenResult>): Promise<EditorOpenResult> {
    this.dropNote();
    await this.readDefault();
    const reason = this.unavailableReason;
    if (reason) this.openSettings?.(reason === NO_PROJECT_ROOT ? ROOT_FIELD_ID : TEMPLATE_FIELD_ID);
    const detected = !this.prefs.root.trim();
    const result = reason ? { ok: false, message: reason } : await call({ ...this.prefs, root: this.effectiveRoot });
    if (!reason && detected && result.ok && result.message.startsWith('Opened ')) result.message = `${result.message} ${FROM_DEV_SERVER}`;
    if (!reason) this.setNote(subject, result);
    this.announcer.announce(result.message);
    return result;
  }
}

export const IEditorOpener = DI.createInterface<EditorOpener>('IEditorOpener', (x) => x.singleton(EditorOpener));
