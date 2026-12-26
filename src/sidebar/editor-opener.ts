import { DI, resolve } from 'aurelia';
import { editorName, editorTemplate, isValidTemplate, type EditorPrefs } from '../shared/editor-link';
import { IAnnouncer } from './announcer';
import { IDebugHost } from './di';
import { hasEditorChoice, readEditorPrefs, writeEditorPrefs } from './preferences';
import type { EditorFileChoice, EditorOpenResult, EditorTarget } from './editor-open';
import { ROOT_FIELD_ID, TEMPLATE_FIELD_ID } from './components/settings-page';

export const NO_PROJECT_ROOT = 'Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.';
export const CHANGE_EDITOR = 'Change it in Settings > Editor.';
export const FROM_DEV_SERVER = '(project folder from your dev server)';
export const NO_TEMPLATE = 'Set a URL template in Settings to open files in your editor.';

/** The Editor settings of this surface and the one Open in editor path every view uses. */
export class EditorOpener {
  prefs: EditorPrefs = readEditorPrefs(null);
  /** Nothing was ever saved, so `prefs` names an editor nobody chose */
  private isDefault = !hasEditorChoice();
  /** The inspected page origin the root belongs to; null while it cannot be read */
  origin: string | null = null;
  /** Set by the shell from com.chrome.devtools.json; never saved on its own */
  detectedRoot: string | null = null;
  /** Set by the shell: opens Settings at the missing field */
  openSettings: ((fieldId: string) => void) | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);

  /** An opaque origin (about:blank, file:) keeps no root */
  setOrigin(origin: string | null): void {
    if (origin === 'null') origin = null;
    if (origin === this.origin) return;
    this.origin = origin;
    this.load();
  }

  load(): void {
    this.prefs = readEditorPrefs(this.origin);
    this.isDefault = !hasEditorChoice();
  }

  /** Called once Aurelia is detected, so a root saved before roots were kept per site moves to an app, not any page */
  claimOldRoot(): void {
    this.prefs = readEditorPrefs(this.origin, true);
  }

  save(prefs: EditorPrefs): void {
    this.prefs = prefs;
    this.isDefault = false;
    writeEditorPrefs(this.origin, prefs);
  }

  /** The saved root, else the one the dev server publishes */
  get effectiveRoot(): string {
    return this.prefs.root.trim() || this.detectedRoot || '';
  }

  /** Why Open in editor cannot run yet, or null */
  get unavailableReason(): string | null {
    if (!this.effectiveRoot) return NO_PROJECT_ROOT;
    return isValidTemplate(editorTemplate(this.prefs)) ? null : NO_TEMPLATE;
  }

  /** The title of an Editor button: the reason it cannot run yet, else the action with the program it opens */
  titleOf(action: string, shortcut = ''): string {
    const title = `${action} in ${editorName(this.prefs)}${shortcut && ` (${shortcut})`}`;
    return this.unavailableReason ?? (this.isDefault ? `${title}. ${CHANGE_EDITOR}` : title);
  }

  open(target: EditorTarget): Promise<EditorOpenResult> {
    return this.run((prefs) => this.debugHost.openInEditor(target, prefs));
  }

  /** One of the same-named files an earlier open offered */
  openFile(choice: EditorFileChoice): Promise<EditorOpenResult> {
    return this.run((prefs) => this.debugHost.openFileInEditor(choice, prefs));
  }

  private async run(call: (prefs: EditorPrefs) => Promise<EditorOpenResult>): Promise<EditorOpenResult> {
    const reason = this.unavailableReason;
    if (reason) this.openSettings?.(reason === NO_PROJECT_ROOT ? ROOT_FIELD_ID : TEMPLATE_FIELD_ID);
    const detected = !this.prefs.root.trim();
    const result = reason ? { ok: false, message: reason } : await call({ ...this.prefs, root: this.effectiveRoot });
    if (!reason && detected && result.ok && result.message.startsWith('Opened ')) result.message = `${result.message} ${FROM_DEV_SERVER}`;
    this.announcer.announce(result.message);
    return result;
  }
}

export const IEditorOpener = DI.createInterface<EditorOpener>('IEditorOpener', (x) => x.singleton(EditorOpener));
