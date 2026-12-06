import { bindable, INode, queueTask, resolve } from 'aurelia';
import { EDITOR_PRESETS, isValidTemplate, type EditorPrefs } from '../../shared/editor-link';
import { SHORTCUTS, type Shortcut } from '../../shared/shortcuts';
import type { TreeHide } from '../preferences';

export type SettingKey = 'follow' | 'highlight' | 'updateHighlight' | 'performanceTrack' | 'recordOrigins' | 'bufferSize' | 'treeHide' | 'editor';
export type SettingValue = boolean | number | TreeHide | EditorPrefs;
export type SettingChange = (key: SettingKey, value: SettingValue) => void;
export const BUFFER_FIELD_ID = 'timeline-buffer-size';
export const RECORD_ORIGINS_FIELD_ID = 'record-origins';
export const PERFORMANCE_TRACK_HELP = 'Adds an Aurelia track to Performance recordings. Turn on "Show custom tracks" in the Performance capture settings.';
export const PERFORMANCE_TRACK_UNSUPPORTED = 'Needs Chrome 128 or later.';
export const PERFORMANCE_TRACK_V1_NOTE = 'Aurelia 1: only navigation and messages are shown.';
export const UPDATE_HIGHLIGHT_HELP = 'Outlines a component on the page when it re-renders, counts updates in the tree and lists them under Updates. (Alt+U)';
export const UPDATE_HIGHLIGHT_V1 = 'Not available for Aurelia 1.';

export const TEMPLATE_FIELD_ID = 'editor-template';
export const ROOT_FIELD_ID = 'editor-root';
export const ROOT_HINT_ID = 'editor-root-hint';
export const ROOT_PLACEHOLDER = 'C:\\dev\\my-app';
export const WORKSPACE_HINT = 'To edit files on disk from Sources, connect this folder in Sources > Workspace.';
const folderKey = (path: string) => path.trim().replace(/\\/g, '/').replace(/\/+$/, '');
export const EDITOR_HINT = 'Placeholders: {path}, {relativePath}, {line}, {column}';
export const JETBRAINS_HINT = 'Needs the IDE built-in server with Settings > Build, Execution, Deployment > Debugger > "Allow unsigned requests" on.';
export const INVALID_TEMPLATE = 'The template needs {path} or {relativePath}';
export const SHORTCUTS_FOCUS = 'shortcuts';
export const USER_GUIDE_URL = 'https://github.com/aurelia/devtools/blob/main/docs/user-guide.md';

const SHORTCUT_GROUPS = [...new Set(SHORTCUTS.map((s) => s.where))].map((where) => ({ where, rows: SHORTCUTS.filter((s) => s.where === where) }));


export class SettingsPage {
  @bindable follow = true;
  @bindable highlight = true;
  @bindable bufferSize: number | null = null;
  @bindable updateHighlight = false;
  @bindable updateHighlightError: string | null = null;
  @bindable onUpdateHighlightRetry: (() => void) | null = null;
  @bindable performanceTrack = false;
  @bindable performanceTrackSupported = true;
  @bindable performanceTrackError: string | null = null;
  /** Record where actions and messages come from; shown only where bound (the panel, which has Store and Messaging) */
  @bindable recordOrigins: boolean | null = null;
  @bindable aureliaVersion: number | null = null;
  @bindable extensionVersion = '';
  /** Components tree row filters; the group shows only where a tree is (the panel) */
  @bindable treeHide: TreeHide | null = null;
  /** Editor settings for Open in editor; the group shows only when bound */
  @bindable editor: EditorPrefs | null = null;
  /** The project folder the dev server publishes in com.chrome.devtools.json */
  @bindable detectedRoot: string | null = null;
  @bindable onChange: SettingChange | null = null;
  @bindable onClose: (() => void) | null = null;
  @bindable backLabel = 'Back';
  /** A field id, 'shortcuts', or null for the heading */
  @bindable focusTarget: string | null = null;

  readonly bufferFieldId = BUFFER_FIELD_ID;
  readonly recordOriginsFieldId = RECORD_ORIGINS_FIELD_ID;

  readonly presets = EDITOR_PRESETS;
  readonly templateFieldId = TEMPLATE_FIELD_ID;
  readonly rootFieldId = ROOT_FIELD_ID;
  readonly rootHintId = ROOT_HINT_ID;
  readonly workspaceHint = WORKSPACE_HINT;
  readonly shortcutGroups: { where: string; rows: Shortcut[] }[] = SHORTCUT_GROUPS;
  readonly docsUrl = USER_GUIDE_URL;
  templateInvalid = false;
  /** The Keyboard shortcuts view replaces the settings; `?` opens it straight, so its Back closes the page */
  showShortcuts = false;
  private shortcutsFromSettings = false;

  private readonly host = resolve(INode) as HTMLElement;

  binding(): void {
    this.showShortcuts = this.focusTarget === SHORTCUTS_FOCUS;
  }

  attached(): void {
    this.focusById(this.headingOrField(this.focusTarget));
  }

  get headingId(): string {
    return this.showShortcuts ? 'shortcuts-heading' : 'settings-heading';
  }

  get shortcutsBackLabel(): string {
    return this.shortcutsFromSettings ? 'Back to Settings' : this.backLabel;
  }

  /** Focuses a field by id, the Keyboard shortcuts view, or the page heading */
  focus(target: string | null): void {
    const shortcuts = target === SHORTCUTS_FOCUS;
    if (shortcuts !== this.showShortcuts) this.shortcutsFromSettings = false;
    this.showShortcuts = shortcuts;
    queueTask(() => this.focusById(this.headingOrField(target)));
  }

  openShortcuts(): void {
    this.shortcutsFromSettings = true;
    this.showShortcuts = true;
    queueTask(() => this.focusById('shortcuts-heading'));
  }

  back(): void {
    if (!this.showShortcuts || !this.shortcutsFromSettings) {
      this.onClose?.();
      return;
    }
    this.showShortcuts = false;
    this.shortcutsFromSettings = false;
    queueTask(() => this.focusById('settings-shortcuts-link'));
  }

  private headingOrField(target: string | null): string {
    return target === SHORTCUTS_FOCUS ? 'shortcuts-heading' : target ?? 'settings-heading';
  }

  private focusById(id: string): void {
    this.host.querySelector<HTMLElement>(`#${id}`)?.focus();
  }

  get hasPerformanceTrackError(): boolean {
    return !!this.performanceTrackError;
  }

  get performanceTrackHelp(): string {
    if (!this.performanceTrackSupported) return PERFORMANCE_TRACK_UNSUPPORTED;
    return this.aureliaVersion === 1 ? `${PERFORMANCE_TRACK_HELP} ${PERFORMANCE_TRACK_V1_NOTE}` : PERFORMANCE_TRACK_HELP;
  }

  get performanceTrackAriaDisabled(): 'true' | null {
    return this.performanceTrackSupported ? null : 'true';
  }

  guardPerformanceTrack(event: Event): boolean {
    if (this.performanceTrackSupported) return true;
    event.preventDefault();
    return false;
  }

  get updateHighlightUnavailable(): boolean {
    return this.aureliaVersion === 1;
  }

  get updateHighlightHelp(): string {
    return this.updateHighlightUnavailable ? UPDATE_HIGHLIGHT_V1 : UPDATE_HIGHLIGHT_HELP;
  }

  get updateHighlightAriaDisabled(): 'true' | null {
    return this.updateHighlightUnavailable ? 'true' : null;
  }

  get hasUpdateHighlightError(): boolean {
    return !!this.updateHighlightError && !this.updateHighlightUnavailable;
  }

  guardUpdateHighlight(event: Event): boolean {
    if (!this.updateHighlightUnavailable) return true;
    event.preventDefault();
    return false;
  }

  retryUpdateHighlight(): void {
    this.onUpdateHighlightRetry?.();
  }

  get extensionLabel(): string {
    return `Aurelia DevTools ${this.extensionVersion}`.trim();
  }

  get pageVersionLabel(): string | null {
    return this.aureliaVersion ? `Aurelia ${this.aureliaVersion} on this page` : null;
  }

  get hasRecordOrigins(): boolean {
    return this.recordOrigins !== null;
  }

  get hasBufferSize(): boolean {
    return this.bufferSize !== null;
  }

  onKeydown(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return true;
    event.stopPropagation();
    this.back();
    return false;
  }

  emitTreeHide(key: keyof TreeHide, event: Event): void {
    this.emit('treeHide', { ...this.treeHide!, [key]: (event.target as HTMLInputElement).checked });
  }

  get isCustomEditor(): boolean {
    return this.editor?.preset === 'custom';
  }

  get editorHint(): string | null {
    if (this.editor?.preset === 'custom') return EDITOR_HINT;
    return this.editor?.preset === 'jetbrains' ? JETBRAINS_HINT : null;
  }

  get templateTitle(): string | null {
    return this.templateInvalid ? INVALID_TEMPLATE : null;
  }

  get rootPlaceholder(): string {
    return this.detectedRoot ?? ROOT_PLACEHOLDER;
  }

  /** Offers the dev server's folder while the saved root is empty or different */
  get detectedRootHint(): string | null {
    const detected = this.detectedRoot;
    if (!detected || !this.editor) return null;
    const root = this.editor.root.trim();
    if (!root) return `Detected from your dev server: ${detected}.`;
    return folderKey(root) === folderKey(detected) ? null : `Your dev server reports a different folder: ${detected}.`;
  }

  get rootDescribedBy(): string | null {
    return this.detectedRootHint ? ROOT_HINT_ID : null;
  }

  useDetectedRoot(): void {
    this.emit('editor', { ...this.editor!, root: this.detectedRoot! });
    queueTask(() => this.host.querySelector<HTMLElement>(`#${ROOT_FIELD_ID}`)?.focus());
  }

  emitEditorRoot(event: Event): void {
    this.emit('editor', { ...this.editor!, root: (event.target as HTMLInputElement).value });
  }

  emitEditorPreset(event: Event): void {
    const preset = (event.target as HTMLSelectElement).value as EditorPrefs['preset'];
    this.templateInvalid = false;
    this.emit('editor', { ...this.editor!, preset });
    if (preset === 'custom') queueTask(() => this.host.querySelector<HTMLElement>(`#${TEMPLATE_FIELD_ID}`)?.focus());
  }

  emitEditorTemplate(event: Event): void {
    const template = (event.target as HTMLInputElement).value.trim();
    this.templateInvalid = !isValidTemplate(template);
    if (!this.templateInvalid) this.emit('editor', { ...this.editor!, template });
  }

  emitBufferSize(event: Event): void {
    this.emit('bufferSize', Number((event.target as HTMLInputElement).value));
  }

  emit(key: SettingKey, value: SettingValue): void {
    this.onChange?.(key, value);
  }
}
