import { bindable, INode, queueTask, resolve } from 'aurelia';
import { EDITOR_PRESETS, findJetBrainsIdes, isValidTemplate, JETBRAINS_PORTS, type EditorPrefs } from '../../shared/editor-link';
import { SHORTCUTS, type Shortcut } from '../../shared/shortcuts';
import { AGENT_ACTIONS_LABEL } from '../../shared/agent-actions';
import { secretPattern } from '../../shared/hide-secrets';
import { nameRulePattern, type TreeHide } from '../preferences';
import { AURELIA_DOCS_URL, AURELIA_HOME_URL } from '../../shared/docs-url';
import { aureliaPackageVersion, versionTitle, type NamedVersion, type PackageVersions } from '../../shared/package-versions';

export type SettingKey = 'follow' | 'highlight' | 'updateHighlight' | 'updateOutline' |'performanceTrack' | 'recordOrigins' | 'bufferSize' | 'treeHide' | 'treeCached' | 'editor' | 'hideKeys' | 'agentActions';
export type SettingValue = boolean | number | string | TreeHide | EditorPrefs;
export type SettingChange = (key: SettingKey, value: SettingValue) => void;
export const BUFFER_FIELD_ID = 'timeline-buffer-size';
export const RECORD_ORIGINS_FIELD_ID = 'record-origins';
export const HIDE_KEYS_FIELD_ID = 'hide-keys';
export const HIDE_KEYS_HINT = 'Values of these keys are replaced with [hidden] in exported files, copied JSON and agent tools. Leave empty to keep every value.';
export const AGENT_ACTIONS_FIELD_ID = 'agent-actions';
export const AGENT_ACTIONS_HINT = 'Set a property, force a branch, publish, dispatch, validate, switch the locale, reload to record the start. Prevents accidents; an agent that controls Chrome can run any script anyway.';
export const INVALID_HIDE_KEYS = 'Not a valid pattern; still using the last one.';
export const PERFORMANCE_TRACK_HELP = 'Adds an Aurelia track to Performance recordings. Turn on "Show custom tracks" in the Performance capture settings.';
export const UPDATE_HIGHLIGHT_HELP = 'Counts updates in the tree and lists them under Updates. (Alt+U)';

export const TEMPLATE_FIELD_ID = 'editor-template';
export const ROOT_FIELD_ID = 'editor-root';
export const ROOT_HINT_ID = 'editor-root-hint';
export const ROOT_PLACEHOLDER = 'C:\\dev\\my-app';
export const WORKSPACE_HINT = 'To edit files on disk from Sources, connect this folder in Sources > Workspace.';
const folderKey = (path: string) => path.trim().replace(/\\/g, '/').replace(/\/+$/, '');
export const EDITOR_HINT = 'Placeholders: {path}, {relativePath}, {line}, {column}';
export const JETBRAINS_HINT = 'Turn on "Allow unsigned requests" in the IDE\'s Settings (search for it). IDEs from 2026 also need the "IDE Remote Control" plugin to open files directly. Each running JetBrains IDE uses its own port from 63342.';
export const SCANNING_IDES = 'Searching for JetBrains IDEs…';
export const SEARCH_AGAIN_TITLE = 'Look for running JetBrains IDEs on ports 63342 to 63352';
export const INVALID_TEMPLATE = 'The template needs {path} or {relativePath}';
export const SHORTCUTS_FOCUS = 'shortcuts';
export const NAME_RULE_ERROR_ID = 'name-rule-error';
export const INVALID_NAME_RULE = 'Not a valid regular expression';
const NAME_RULE_DELAY = 300;
export const USER_GUIDE_URL = 'https://rar91279.github.io/devtools/';
export const ORIGINAL_URL = 'https://github.com/aurelia/devtools';

const SHORTCUT_GROUPS = [...new Set(SHORTCUTS.map((s) => s.where))].map((where) => ({ where, rows: SHORTCUTS.filter((s) => s.where === where) }));


export class SettingsPage {
  @bindable follow = true;
  @bindable highlight = true;
  @bindable bufferSize: number | null = null;
  /** The Hide values pattern; the field shows only where bound */
  @bindable hideKeys: string | null = null;
  @bindable agentActions = false;
  @bindable updateHighlight = false;
  @bindable updateOutline = false;
  @bindable updateHighlightError: string | null = null;
  @bindable onUpdateHighlightRetry: (() => void) | null = null;
  @bindable performanceTrack = false;
  @bindable performanceTrackError: string | null = null;
  /** Record where actions and messages come from; shown only where bound (the panel, which has Store and Messaging) */
  @bindable recordOrigins: boolean | null = null;
  @bindable aureliaVersion: number | null = null;
  /** Package versions the page's script URLs or its Vite dev server prove; the exact Aurelia version shows only from these */
  @bindable packageVersions: PackageVersions | null = null;
  @bindable extensionVersion = '';
  /** Components tree row filters; the group shows only where a tree is (the panel) */
  @bindable treeHide: TreeHide | null = null;
  /** List cached components in the tree; the box shows only where bound (the panel) */
  @bindable treeCached: boolean | null = null;
  /** Editor settings for Open in editor; the group shows only when bound */
  @bindable editor: EditorPrefs | null = null;
  /** The project folder the dev server publishes in com.chrome.devtools.json */
  @bindable detectedRoot: string | null = null;
  /** The inspected page origin the root is kept for */
  @bindable editorOrigin: string | null = null;
  @bindable onChange: SettingChange | null = null;
  @bindable onClose: (() => void) | null = null;
  @bindable backLabel = 'Back';
  /** A field id, 'shortcuts', or null for the heading */
  @bindable focusTarget: string | null = null;

  readonly bufferFieldId = BUFFER_FIELD_ID;
  readonly recordOriginsFieldId = RECORD_ORIGINS_FIELD_ID;
  readonly hideKeysFieldId = HIDE_KEYS_FIELD_ID;
  readonly hideKeysHint = HIDE_KEYS_HINT;
  readonly invalidHideKeys = INVALID_HIDE_KEYS;
  readonly invalidTemplate = INVALID_TEMPLATE;
  hideKeysInvalid = false;
  readonly agentActionsFieldId = AGENT_ACTIONS_FIELD_ID;
  readonly agentActionsLabel = AGENT_ACTIONS_LABEL;
  readonly agentActionsHint = AGENT_ACTIONS_HINT;

  readonly presets = EDITOR_PRESETS;
  readonly templateFieldId = TEMPLATE_FIELD_ID;
  readonly rootFieldId = ROOT_FIELD_ID;
  readonly rootHintId = ROOT_HINT_ID;
  readonly workspaceHint = WORKSPACE_HINT;
  readonly shortcutGroups: { where: string; rows: Shortcut[] }[] = SHORTCUT_GROUPS;
  readonly docsUrl = USER_GUIDE_URL;
  readonly originalUrl = ORIGINAL_URL;
  readonly aureliaHomeUrl = AURELIA_HOME_URL;
  readonly aureliaDocsUrl = AURELIA_DOCS_URL;
  templateInvalid = false;
  readonly searchAgainTitle = SEARCH_AGAIN_TITLE;
  readonly scanningLabel = SCANNING_IDES;
  /** The ports the IDE scan asks; e2e points it at stub servers */
  readonly jetbrainsPorts = JETBRAINS_PORTS;
  /** The JetBrains IDEs the last scan found; null before the first scan */
  ides: Array<{ port: number; product: string }> | null = null;
  scanningIdes = false;
  private scans = 0;
  /** The Keyboard shortcuts view replaces the settings; `?` opens it straight, so its Back closes the page */
  showShortcuts = false;
  private shortcutsFromSettings = false;

  private readonly host = resolve(INode) as HTMLElement;

  readonly nameRuleErrorId = NAME_RULE_ERROR_ID;
  readonly invalidNameRule = INVALID_NAME_RULE;
  nameRuleText = '';
  private nameRuleTimer: ReturnType<typeof setTimeout> | null = null;

  binding(): void {
    this.showShortcuts = this.focusTarget === SHORTCUTS_FOCUS;
    this.nameRuleText = this.treeHide?.names ?? '';
  }

  detaching(): void {
    if (this.nameRuleTimer) this.emitNameRule();
  }

  treeHideChanged(hide: TreeHide | null): void {
    if (!this.nameRuleTimer) this.nameRuleText = hide?.names ?? '';
  }

  get nameRuleInvalid(): boolean {
    return !!this.nameRuleText && !nameRulePattern(this.nameRuleText);
  }

  get nameRuleDescribedBy(): string | null {
    return this.nameRuleInvalid ? NAME_RULE_ERROR_ID : null;
  }

  typeNameRule(event: Event): void {
    this.nameRuleText = (event.target as HTMLInputElement).value;
    if (this.nameRuleTimer) clearTimeout(this.nameRuleTimer);
    this.nameRuleTimer = setTimeout(() => this.emitNameRule(), NAME_RULE_DELAY);
  }

  private emitNameRule(): void {
    if (this.nameRuleTimer) clearTimeout(this.nameRuleTimer);
    this.nameRuleTimer = null;
    this.emit('treeHide', { ...this.treeHide!, names: this.nameRuleText });
  }

  attached(): void {
    this.focusById(this.headingOrField(this.focusTarget));
  }

  get isJetBrainsEditor(): boolean {
    return this.editor?.preset === 'jetbrains';
  }

  get selectedPort(): string {
    return String(this.editor?.port ?? JETBRAINS_PORTS[0]);
  }

  /** Found IDEs plus the port in use when it does not answer, in port order; before a scan only the stored IDE */
  get ideOptions(): Array<{ value: string; label: string; selected: true | null }> {
    const port = Number(this.selectedPort);
    if (!this.ides) return [{ value: String(port), label: this.editor?.product ? `${this.editor.product} (port ${port})` : `Port ${port}`, selected: true }];
    const options = this.ides.map((ide) => ({ port: ide.port, label: `${ide.product} (port ${ide.port})` }));
    if (!this.ides.some((ide) => ide.port === port)) {
      const reason = this.ides.length > 0 || this.editor?.port ? 'not answering' : 'no IDE found';
      options.push({ port, label: `Port ${port} (${reason})` });
    }
    return options.sort((a, b) => a.port - b.port).map((option) => ({ value: String(option.port), label: option.label, selected: option.port === port || null }));
  }

  async searchIdes(): Promise<void> {
    const scan = ++this.scans;
    this.scanningIdes = true;
    const ides = await findJetBrainsIdes(this.jetbrainsPorts);
    if (scan !== this.scans) return;
    this.ides = ides;
    this.scanningIdes = false;
  }

  emitIdePort(event: Event): void {
    const port = Number((event.target as HTMLSelectElement).value);
    const product = this.ides?.find((ide) => ide.port === port)?.product;
    const { product: _stored, ...editor } = this.editor!;
    this.emit('editor', product ? { ...editor, port, product } : { ...editor, port });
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

  readonly performanceTrackHelp = PERFORMANCE_TRACK_HELP;

  readonly updateHighlightHelp = UPDATE_HIGHLIGHT_HELP;

  retryUpdateHighlight(): void {
    this.onUpdateHighlightRetry?.();
  }

  get extensionLabel(): string {
    return `Aurelia DevTools ${this.extensionVersion}`.trim();
  }

  get exactVersion(): NamedVersion | null {
    return aureliaPackageVersion(this.packageVersions ?? {}, this.aureliaVersion);
  }

  get pageVersionLabel(): string | null {
    if (!this.aureliaVersion) return null;
    return `Aurelia ${this.exactVersion?.version ?? this.aureliaVersion} on this page`;
  }

  get pageVersionTitle(): string | null {
    const exact = this.exactVersion;
    return exact && versionTitle(exact);
  }

  get hasRecordOrigins(): boolean {
    return this.recordOrigins !== null;
  }

  get hasBufferSize(): boolean {
    return this.bufferSize !== null;
  }

  onKeydown(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return true;
    event.preventDefault();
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

  get rootLabel(): string {
    return this.editorOrigin ? `Project root for ${new URL(this.editorOrigin).host}` : 'Project root';
  }

  get rootPlaceholder(): string {
    return this.detectedRoot ?? ROOT_PLACEHOLDER;
  }

  get rootFromServer(): boolean {
    return !!this.detectedRoot && !!this.editor && !this.editor.root.trim();
  }

  get rootFieldValue(): string {
    return this.rootFromServer ? this.detectedRoot! : this.editor?.root ?? '';
  }

  /** Offers the dev server's folder while the saved root is different */
  get differentRootHint(): string | null {
    const detected = this.detectedRoot;
    const root = this.editor?.root.trim();
    if (!detected || !root || folderKey(root) === folderKey(detected)) return null;
    return `Your dev server reports a different folder: ${detected}.`;
  }

  get rootDescribedBy(): string | null {
    return this.rootFromServer || this.differentRootHint ? ROOT_HINT_ID : null;
  }

  useDetectedRoot(): void {
    this.emit('editor', { ...this.editor!, root: this.detectedRoot! });
    queueTask(() => this.host.querySelector<HTMLElement>(`#${ROOT_FIELD_ID}`)?.focus());
  }

  emitEditorRoot(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.emit('editor', { ...this.editor!, root: input.value });
    if (!input.value.trim() && this.detectedRoot) input.value = this.detectedRoot;
  }

  emitEditorPreset(event: Event): void {
    const preset = (event.target as HTMLSelectElement).value as EditorPrefs['preset'];
    this.templateInvalid = false;
    this.emit('editor', { ...this.editor!, preset });
    if (preset === 'jetbrains') void this.searchIdes();
    if (preset === 'custom') queueTask(() => this.host.querySelector<HTMLElement>(`#${TEMPLATE_FIELD_ID}`)?.focus());
  }

  emitEditorTemplate(event: Event): void {
    const template = (event.target as HTMLInputElement).value.trim();
    this.templateInvalid = !isValidTemplate(template);
    if (!this.templateInvalid) this.emit('editor', { ...this.editor!, template });
  }

  get hasHideKeys(): boolean {
    return this.hideKeys !== null;
  }

  emitHideKeys(event: Event): void {
    const text = (event.target as HTMLInputElement).value.trim();
    this.hideKeysInvalid = secretPattern(text) === 'invalid';
    if (!this.hideKeysInvalid) this.emit('hideKeys', text);
  }

  emitBufferSize(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.value) this.emit('bufferSize', Number(input.value));
    // a value that is refused or corrected to the current one changes no binding
    queueTask(() => (input.value = String(this.bufferSize)));
  }

  emit(key: SettingKey, value: SettingValue): void {
    this.onChange?.(key, value);
  }
}
