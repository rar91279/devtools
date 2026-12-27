import { observable, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { noResourceClass } from '../../sidebar/editor-open';
import { parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { INVALID_REGEX, regexPrefKey, textMatcher, TextMatcher } from '../../sidebar/text-match';
import type { TreeBadge, TreeItem, TreeView } from '../../sidebar/components/tree-view';
import { ContainerLookup, ConverterCalls, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail, ResourceKind, ResourceRow, ResourceUsage, isHookCallError } from '../../shared/types';
import { TypingPause } from '../../sidebar/typing-pause';
import { TableColumns } from '../table-columns';
import { formatNumber, plural } from '../../shared/notation';
import { matchesText, withHidden } from '../status';

export const TREE_COALESCE_MS = 250;
export const LOADING_DELAY_MS = 300;
export const PREF_RESOURCES_FRAMEWORK = 'au-devtools.resourcesFramework';
export const PREF_RESOURCES_NOT_IN_USE = 'au-devtools.resourcesNotInUse';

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
  if (isRendered(row.kind)) return n ? `${formatNumber(n)} rendered` : 'not rendered';
  return n ? `used ${plural(n, 'time')}` : 'not used';
}

function badgesOf(row: ResourceRow): TreeBadge[] {
  const badges: TreeBadge[] = [];
  if (row.templateController) badges.push(TC_BADGE);
  if (row.localTo) badges.push({ text: 'local', word: `local to ${row.localTo.name}`, title: `local to ${row.localTo.name}: registered only for ${row.localTo.name} and its view` });
  if (row.rendered !== undefined) {
    badges.push({ text: row.rendered ? formatNumber(row.rendered) : '', word: countWord(row), count: true, className: 'num resources-count', title: row.kind === 'element' || row.kind === 'attribute' ? 'How many are on the page now' : 'How many bindings on the page use it now' });
  }
  return badges;
}

export class ResourcesTab {
  readonly formatNumber = formatNumber;
  shell: ResourcesShell | null = null;
  rows: ResourceRow[] = [];
  version: 1 | 2 | null = null;
  error: string | null = null;
  loaded = false;
  loadingShown = false;
  busy = false;
  framework = readPref(PREF_RESOURCES_FRAMEWORK, parseBoolean, false);
  notInUse = readPref(PREF_RESOURCES_NOT_IN_USE, parseBoolean, false);
  regex = readPref(regexPrefKey('resources'), parseBoolean, false);
  @observable filterText = '';
  query = '';
  selectedKey: string | null = null;
  usage: ResourceUsage | null = null;
  usageError: string | null = null;
  usedInExpanded = true;
  calls: ConverterCalls | null = null;
  callsExpanded = true;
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
  readonly typing = new TypingPause((text) => (this.query = text));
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
    for (const timer of [this.treeTimer, this.loadingTimer]) if (timer) clearTimeout(timer);
    this.treeTimer = this.loadingTimer = null;
    this.typing.cancel();
    if (this.shell?.resourcesTab === this) this.shell.resourcesTab = null;
  }

  get isVisible(): boolean {
    const active = this.shell?.activeTab;
    return this.panelVisible && !this.shell?.settingsOpen && (active === undefined || active === 'resources');
  }

  /** Called by the panel when the active tab changes: reads only when shown and something changed since the last read */
  onTabActive(): void {
    if (!this.isVisible) return;
    if (this.stale) void this.refresh();
    else if (this.selectedKey) void this.loadCalls(this.selectedKey);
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
    if (this.selectedKey) {
      void this.loadUsage(this.selectedKey);
      void this.loadCalls(this.selectedKey);
    }
  }

  // Counted only while the Timeline records, so it is read on demand: on select, refresh and when the tab is shown
  private async loadCalls(key: string): Promise<void> {
    const row = this.rows.find((r) => r.key === key);
    if (row?.kind !== 'value-converter') {
      this.calls = null;
      return;
    }
    const result = await this.debugHost.getConverterCalls(row.name);
    if (this.selectedKey === key) this.calls = isHookCallError(result) ? null : result;
  }

  get callsShown(): boolean {
    return !!this.calls?.calls.length;
  }

  get callsCount(): string {
    return this.calls ? formatNumber(this.calls.calls.length + this.calls.more) : '';
  }

  get callItems(): Array<{ componentId?: string; componentName?: string; text: string }> {
    return (this.calls?.calls ?? []).map(({ componentId, componentName, expression, target, mode, count }) => ({
      componentId,
      componentName,
      text: `${componentId ? '· ' : ''}${expression}${target ? ` → ${target}` : ''}${mode === 'fromView' ? ' · fromView' : ''} · ${plural(count, 'call')}`,
    }));
  }

  get usedInTitle(): string {
    const title = 'Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted.';
    return this.selected?.kind === 'value-converter' ? `${title} Record the Timeline to see which bindings call it.` : title;
  }

  get callsTitle(): string {
    const title = `Bindings that called ${this.selected?.name} while the Timeline recorded.`;
    return this.version === 1 ? `${title} Aurelia 1 does not pass the binding to a converter, so the target is not known.` : title;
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
    return (this.usage?.components ?? []).map(({ componentId, name, count, instances }) => ({ componentId, name, countText: rendered ? `${plural(instances, 'instance')} · ${formatNumber(count)} rendered` : `used ${plural(count, 'time')}` }));
  }

  get usageEmpty(): boolean {
    return !!this.usage && !this.usage.components.length;
  }

  get usedInCount(): string {
    if (!this.usage) return '';
    return this.usageEmpty ? 'none' : formatNumber(this.usage.instances);
  }

  get usedInOpen(): boolean {
    return this.usedInExpanded && !this.usageEmpty;
  }

  showComponent(componentId: string): void {
    this.shell?.selectComponent?.(componentId);
  }

  readonly columns = new TableColumns('resources', 'name', [
    { id: 'name', label: 'Name' },
    { id: 'count', label: 'In use' },
  ]);

  private get shownRows(): ResourceRow[] {
    return this.rows.filter((r) => this.framework || !r.framework);
  }

  // A row without a count is not known to be unused, so it is left out
  private get listedRows(): ResourceRow[] {
    return this.notInUse ? this.shownRows.filter((r) => r.rendered === 0) : this.shownRows;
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

  get matchText(): string {
    return this.query ? matchesText(this.matchedRows.length) : '';
  }

  get statusItems(): string[] {
    return [plural(this.listedRows.length, 'resource')];
  }

  get frameworkTitle(): string {
    return withHidden("Show Aurelia's own resources (if, repeat, au-compose, ...)", this.rows.length - this.shownRows.length);
  }

  get treeItems(): TreeItem[] {
    const shown = this.matchedRows;
    return GROUPS.map(([kind, label]) => {
      const children = shown.filter((r) => r.kind === kind).map((r): TreeItem => ({ id: r.key, label: r.name, badges: badgesOf(r), children: [], title: r.className ? `${r.name} (${r.className})` : r.name }));
      return { id: `group:${kind}`, label: `${label} (${formatNumber(children.length)})`, heading: true, children };
    }).filter((group) => group.children.length);
  }

  get emptyMessage(): string | null {
    if (!this.loaded || this.error || this.treeItems.length) return null;
    if (this.notInUseHidesAll) return this.query ? `No resources that are not in use match "${this.query}".` : 'Every resource shown here is in use.';
    const hidden = this.hiddenFrameworkMatches;
    if (hidden) return this.query ? `No app resources match "${this.query}". Aurelia has ${hidden}.` : 'No app resources.';
    return this.query ? `No resources match "${this.query}".` : 'This app registers no resources.';
  }

  /** The list is empty only because of Not in use */
  get notInUseHidesAll(): boolean {
    const matcher = this.matcher;
    return this.notInUse && !this.matchedRows.length && this.shownRows.some((r) => matcher.test(r.name));
  }

  private get hiddenFrameworkMatches(): number {
    if (this.framework || this.notInUseHidesAll) return 0;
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
    return r.rendered !== undefined ? `${kind} · ${countWord(r)}` : kind;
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
    return this.noClassReason ?? this.editor.titleOf(`Open the ${this.selected?.name} class`);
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
    this.usage = this.usageError = this.calls = null;
    void this.loadUsage(id);
    void this.loadCalls(id);
  }

  toggleFramework(): void {
    this.framework = !this.framework;
    writePref(PREF_RESOURCES_FRAMEWORK, String(this.framework));
  }

  toggleNotInUse(): void {
    this.notInUse = !this.notInUse;
    writePref(PREF_RESOURCES_NOT_IN_USE, String(this.notInUse));
  }

  filterTextChanged(): void {
    this.typing.run(this.filterText);
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('resources'), String(this.regex));
  }

  clearFilter(): void {
    this.filterText = this.query = '';
    this.filterInput?.focus();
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
