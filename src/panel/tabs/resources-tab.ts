import { observable, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { noResourceClass } from '../../sidebar/editor-open';
import { parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { INVALID_REGEX, regexPrefKey, textMatcher, TextMatcher } from '../../sidebar/text-match';
import type { TreeBadge, TreeItem, TreeView } from '../../sidebar/components/tree-view';
import { ContainerLookup, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail, ResourceKind, ResourceRow, ResourceUsage, isHookCallError } from '../../shared/types';
import { isFindShortcut } from '../../shared/shortcuts';
import { TableColumns } from '../table-columns';
import { count, matchesText } from '../status';

export const TREE_COALESCE_MS = 250;
export const FILTER_DEBOUNCE_MS = 150;
export const LOADING_DELAY_MS = 300;
export const PREF_RESOURCES_FRAMEWORK = 'au-devtools.resourcesFramework';

const GROUPS: Array<[ResourceKind, string]> = [
  ['element', 'Custom elements'],
  ['attribute', 'Custom attributes'],
  ['value-converter', 'Value converters'],
  ['binding-behavior', 'Binding behaviors'],
];
/** Aurelia 2 registers a resource under the key au:resource:<kind>:<name> */
const REGISTRATION_KINDS: Record<ResourceKind, string> = { element: 'custom-element', attribute: 'custom-attribute', 'value-converter': 'value-converter', 'binding-behavior': 'binding-behavior' };
const TC_BADGE: TreeBadge = { text: 'tc', word: 'template controller', title: 'Template controller: it adds or removes the content it sits on (if, repeat, ...)' };

export interface ResourcesShell {
  activeTab?: string;
  settingsOpen?: boolean;
  onTreeChanged(listener: () => void): () => void;
  resourcesTab?: ResourcesTab | null;
  showRegistration?(componentId: string, componentName: string, key: string): Promise<void> | void;
  showRegistrationLookup?(lookup: ContainerLookup, key: string): void;
  selectComponent?(componentId: string): void;
}

const isRendered = (kind: ResourceRow['kind']): boolean => kind === 'element' || kind === 'attribute';

function countWord(row: ResourceRow): string {
  const n = row.rendered!;
  if (isRendered(row.kind)) return n ? `${n} rendered` : 'not rendered';
  return n ? `used ${n} ${n === 1 ? 'time' : 'times'}` : 'not used';
}

function badgesOf(row: ResourceRow): TreeBadge[] {
  const badges: TreeBadge[] = [];
  if (row.templateController) badges.push(TC_BADGE);
  if (row.localTo) badges.push({ text: 'local', word: `local to ${row.localTo.name}`, title: `local to ${row.localTo.name}: registered only for ${row.localTo.name} and its view` });
  if (row.rendered !== undefined) {
    const text = countWord(row);
    badges.push({ text, word: text, count: true, className: 'resources-count', title: row.kind === 'element' || row.kind === 'attribute' ? 'How many are on the page now' : 'How many bindings on the page use it now' });
  }
  return badges;
}

export class ResourcesTab {
  shell: ResourcesShell | null = null;
  rows: ResourceRow[] = [];
  version: 1 | 2 | null = null;
  error: string | null = null;
  loaded = false;
  loadingShown = false;
  busy = false;
  framework = readPref(PREF_RESOURCES_FRAMEWORK, parseBoolean, false);
  regex = readPref(regexPrefKey('resources'), parseBoolean, false);
  @observable filterText = '';
  query = '';
  selectedKey: string | null = null;
  usage: ResourceUsage | null = null;
  usageError: string | null = null;
  usedInExpanded = true;
  filterInput: HTMLInputElement | null = null;
  treeView: TreeView | null = null;
  detail: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private panelVisible = true;
  private stale = true;
  private stopTree: (() => void) | null = null;
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private filterTimer: ReturnType<typeof setTimeout> | null = null;
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly onVisibility = (event: Event) => {
    this.panelVisible = (event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false;
    this.onTabActive();
  };

  readonly onSelect = (id: string) => this.select(id);

  activate(shell: ResourcesShell): void {
    this.shell = shell;
    shell.resourcesTab = this;
  }

  attaching(): void {
    this.stopTree = this.shell?.onTreeChanged(() => this.onTreeChanged()) ?? null;
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    this.onTabActive();
  }

  detaching(): void {
    this.stopTree?.();
    this.stopTree = null;
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    for (const timer of [this.treeTimer, this.filterTimer, this.loadingTimer]) if (timer) clearTimeout(timer);
    this.treeTimer = this.filterTimer = this.loadingTimer = null;
    if (this.shell?.resourcesTab === this) this.shell.resourcesTab = null;
  }

  get isVisible(): boolean {
    const active = this.shell?.activeTab;
    return this.panelVisible && !this.shell?.settingsOpen && (active === undefined || active === 'resources');
  }

  /** Called by the panel when the active tab changes: reads only when shown and something changed since the last read */
  onTabActive(): void {
    if (this.isVisible && this.stale) void this.refresh();
  }

  private onTreeChanged(): void {
    this.stale = true;
    if (!this.isVisible || this.treeTimer) return;
    this.treeTimer = setTimeout(() => {
      this.treeTimer = null;
      this.onTabActive();
    }, TREE_COALESCE_MS);
  }

  async refresh(): Promise<void> {
    this.stale = false;
    if (!this.loaded && !this.loadingTimer) this.loadingTimer = setTimeout(() => (this.loadingShown = !this.loaded), LOADING_DELAY_MS);
    this.busy = true;
    const result = await this.debugHost.listResources();
    this.busy = false;
    this.loaded = true;
    this.loadingShown = false;
    if (this.loadingTimer) clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
    if (isHookCallError(result)) {
      this.error = result.error;
      return;
    }
    this.error = null;
    this.rows = result.rows;
    this.version = result.version;
    if (this.selectedKey && !this.selected) this.selectedKey = null;
    if (this.selectedKey) void this.loadUsage(this.selectedKey);
  }

  private async loadUsage(key: string): Promise<void> {
    const result = await this.debugHost.getResourceUsage(key);
    if (this.selectedKey !== key) return;
    const failed = isHookCallError(result);
    this.usage = failed ? null : result;
    this.usageError = failed ? `Could not read where ${this.selected?.name ?? key} is used: ${result.error}` : null;
  }

  get usageItems(): Array<{ componentId: string; name: string; countText: string }> {
    const rendered = !!this.selected && isRendered(this.selected.kind);
    return (this.usage?.components ?? []).map(({ componentId, name, count }) => ({ componentId, name, countText: rendered ? `${count} rendered` : `used ${count} ${count === 1 ? 'time' : 'times'}` }));
  }

  get usageEmpty(): boolean {
    return !!this.usage && !this.usage.components.length;
  }

  get usedInCount(): string {
    if (!this.usage) return '';
    return this.usageEmpty ? 'none' : String(this.usage.components.length + this.usage.more);
  }

  get usedInOpen(): boolean {
    return this.usedInExpanded && !this.usageEmpty;
  }

  showComponent(componentId: string): void {
    this.shell?.selectComponent?.(componentId);
  }

  readonly columns = new TableColumns('resources', 'name', [
    { id: 'name', label: 'Name' },
    { id: 'count', label: 'On page' },
  ]);

  private get listedRows(): ResourceRow[] {
    return this.rows.filter((r) => this.framework || !r.framework);
  }

  get matcher(): TextMatcher {
    return textMatcher(this.query, this.regex);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : '';
  }

  private get matchedRows(): ResourceRow[] {
    const matcher = this.matcher;
    return this.listedRows.filter((r) => matcher.test(r.name));
  }

  readonly statusRefresh = { things: 'resources', run: () => this.refresh() };

  get statusMatch(): string {
    return this.query ? matchesText(this.matchedRows.length) : '';
  }

  get statusItems(): string[] {
    const listed = this.listedRows.length;
    const hidden = this.rows.length - listed;
    return [count(listed, 'resource'), ...(hidden ? [`${hidden} hidden`] : [])];
  }

  get treeItems(): TreeItem[] {
    const shown = this.matchedRows;
    return GROUPS.map(([kind, label]) => {
      const children = shown.filter((r) => r.kind === kind).map((r): TreeItem => ({ id: r.key, label: r.name, badges: badgesOf(r), children: [], title: r.className ? `${r.name} (${r.className})` : r.name }));
      return { id: `group:${kind}`, label: `${label} (${children.length})`, children };
    }).filter((group) => group.children.length);
  }

  get emptyMessage(): string | null {
    if (!this.loaded || this.error || this.treeItems.length) return null;
    const hidden = this.hiddenFrameworkMatches;
    if (hidden) return this.query ? `No app resources match "${this.query}". Aurelia has ${hidden}.` : 'No app resources.';
    return this.query ? `No resources match "${this.query}".` : 'This app registers no resources.';
  }

  private get hiddenFrameworkMatches(): number {
    if (this.framework) return 0;
    const matcher = this.matcher;
    return this.rows.filter((r) => r.framework && matcher.test(r.name)).length;
  }

  get showFrameworkButton(): boolean {
    return !!this.emptyMessage && this.hiddenFrameworkMatches > 0;
  }

  get summary(): string {
    const r = this.selected;
    if (!r) return '';
    const kind = REGISTRATION_KINDS[r.kind].replace('-', ' ');
    return isRendered(r.kind) && r.rendered !== undefined ? `${kind} · ${countWord(r)}` : kind;
  }

  get selected(): ResourceRow | null {
    return this.rows.find((r) => r.key === this.selectedKey) ?? null;
  }

  // shortcut: no class name counts as no class, though an anonymous class could still open; read a has-source flag from the hook if one shows up
  get noClassReason(): string | null {
    const r = this.selected;
    return r && !r.className ? noResourceClass(r.name) : null;
  }

  get sourcesTitle(): string {
    return this.noClassReason ?? `Open the ${this.selected?.name} class in Sources`;
  }

  get editorTitle(): string {
    return this.noClassReason ?? this.editor.unavailableReason ?? `Open the ${this.selected?.name} class in your editor`;
  }

  async openInEditor(): Promise<void> {
    const r = this.selected;
    if (r) await this.editor.open({ kind: 'resource', key: r.key, name: r.name });
  }

  get aliasesText(): string {
    const aliases = this.selected?.aliases ?? [];
    return aliases.join(', ');
  }

  get showServicesLink(): boolean {
    return this.version === 2 && !!this.selected?.containerId;
  }

  select(id: string): void {
    if (id.startsWith('group:') || id === this.selectedKey) return;
    this.selectedKey = id;
    this.usage = this.usageError = null;
    void this.loadUsage(id);
  }

  toggleFramework(): void {
    this.framework = !this.framework;
    writePref(PREF_RESOURCES_FRAMEWORK, String(this.framework));
  }

  filterTextChanged(): void {
    if (this.filterTimer) clearTimeout(this.filterTimer);
    this.filterTimer = setTimeout(() => {
      this.filterTimer = null;
      this.query = this.filterText.trim();
    }, FILTER_DEBOUNCE_MS);
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('resources'), String(this.regex));
  }

  clearFilter(): void {
    if (this.filterTimer) clearTimeout(this.filterTimer);
    this.filterTimer = null;
    this.filterText = this.query = '';
    this.filterInput?.focus();
  }

  onFilterKeydown(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return true;
    if (this.filterText) this.filterText = this.query = '';
    else this.treeView?.focusRow(this.treeView.tabbableId);
    event.preventDefault();
    return false;
  }

  onTreeKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Enter' && !event.altKey && this.selectedKey && this.treeView?.tabbableId === this.selectedKey) this.detail?.focus();
    return true;
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return true;
    this.treeView?.focusRow(this.selectedKey);
    event.preventDefault();
    return false;
  }

  onKeydown(event: KeyboardEvent): boolean {
    if (!isFindShortcut(event)) return true;
    this.filterInput?.focus();
    event.preventDefault();
    return false;
  }

  async openSource(): Promise<void> {
    const r = this.selected;
    if (!r) return;
    const result = await this.debugHost.openResourceSource(r.key);
    if (result === true) return;
    this.announcer.announce(isHookCallError(result) ? `Could not open ${r.name} in Sources: ${result.error}` : `Could not open the ${r.name} class in Sources. Reload the page with DevTools open and try again.`);
  }

  showInServices(): void {
    const r = this.selected;
    if (!r?.containerId) return;
    const key = `au:resource:${REGISTRATION_KINDS[r.kind]}:${r.name}`;
    if (r.containerId.startsWith('root:')) this.shell?.showRegistrationLookup?.({ containerId: r.containerId, own: true }, key);
    else void this.shell?.showRegistration?.(r.containerId, r.containerLabel, key);
  }
}
