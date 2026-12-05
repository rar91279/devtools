import { DI, resolve } from 'aurelia';
import { DEFAULT_EDITOR, editorTemplate, isValidTemplate, parseEditorPrefs, type EditorPrefs } from '../shared/editor-link';
import { IAnnouncer } from './announcer';
import { IDebugHost } from './di';
import { PREF_EDITOR, readPref, writePref } from './preferences';
import type { EditorOpenResult, EditorTarget } from './sidebar-debug-host';
import { ROOT_FIELD_ID, TEMPLATE_FIELD_ID } from './components/settings-popover';

export const NO_PROJECT_ROOT = 'Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.';
export const FROM_DEV_SERVER = '(project folder from your dev server)';
export const NO_TEMPLATE = 'Set a URL template in Settings to open files in your editor.';

/** The Editor settings of this surface and the one Open in editor path every view uses. */
export class EditorOpener {
  prefs: EditorPrefs = readPref(PREF_EDITOR, parseEditorPrefs, DEFAULT_EDITOR);
  /** Set by the shell from com.chrome.devtools.json; never saved on its own */
  detectedRoot: string | null = null;
  /** Set by the shell: opens Settings at the missing field */
  openSettings: ((fieldId: string) => void) | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);

  load(): void {
    this.prefs = readPref(PREF_EDITOR, parseEditorPrefs, DEFAULT_EDITOR);
  }

  save(prefs: EditorPrefs): void {
    this.prefs = prefs;
    writePref(PREF_EDITOR, JSON.stringify(prefs));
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

  async open(target: EditorTarget): Promise<EditorOpenResult> {
    const reason = this.unavailableReason;
    if (reason) this.openSettings?.(reason === NO_PROJECT_ROOT ? ROOT_FIELD_ID : TEMPLATE_FIELD_ID);
    const detected = !this.prefs.root.trim();
    const result = reason ? { ok: false, message: reason } : await this.debugHost.openInEditor(target, { ...this.prefs, root: this.effectiveRoot });
    if (!reason && detected && result.ok && result.message.startsWith('Opened ')) result.message = `${result.message} ${FROM_DEV_SERVER}`;
    this.announcer.announce(result.message);
    return result;
  }
}

export const IEditorOpener = DI.createInterface<EditorOpener>('IEditorOpener', (x) => x.singleton(EditorOpener));
