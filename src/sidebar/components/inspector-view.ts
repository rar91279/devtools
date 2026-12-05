import { TROUBLESHOOTING_URL } from './state-notice';
import { bindable, INode, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../di';
import { IHighlightService } from '../highlight-service';
import { IAnnouncer } from '../announcer';
import { IEditorOpener } from '../editor-opener';
import { isLogShortcut } from './property-list';
import type { SettingKey, SettingValue } from './settings-page';
import type { EditorFileChoice, SidebarDebugHost } from '../sidebar-debug-host';
import type { TreeBadge, TreeItem, TreeView } from './tree-view';
import type { PluginActionResult, PluginInfo, PluginResult } from '../../shared/types';
import { BINDING_TYPE_LABELS, formatExpandedValue, formatPath, formatTimestamp, serializeProperties, siteLabel } from '../format';
import { ENTRY_WORDS, nodeId, plural, type GraphVertex } from '../reactivity-graph';
import { parseReactivityView, PREF_REACTIVITY_VIEW, PREF_SECTIONS, readPref, writePref, type ReactivityView } from '../preferences';
import {
  AvailableService,
  ComputedPropertyInfo,
  ConsoleLogTarget,
  ConsolePathSegment,
  ContainerInfo,
  DISnapshot,
  DIUnavailableReason,
  EnhancedDISnapshot,
  ErrorEntry,
  IControllerInfo,
  LifecycleHooksSnapshot,
  RouteSnapshot,
  SlotInfo,
  SlotSnapshot,
  DefinitionInfo,
  TemplateBinding,
  TemplateControllerInfo,
  TemplateSnapshot,
  Property,
  ReactivityEntry,
  ReactivityNode,
  ReactivitySnapshot,
  RecentUpdate,
  type ActivationSettledPayload,
  type PendingActivation,
  isHookCallError,
} from '../../shared/types';

const countWatched = (rows: Property[] | undefined): number => rows?.filter((row) => row.watch?.log || row.watch?.break).length ?? 0;

export type SelectedNodeType = 'custom-element' | 'custom-attribute';
export type SectionId =
  | 'bindables'
  | 'properties'
  | 'context'
  | 'controller'
  | 'attributes'
  | 'updates'
  | 'errors'
  | 'lifecycle'
  | 'computed'
  | 'reactivity'
  | 'dependencies'
  | 'route'
  | 'slots'
  | 'template'
  | 'definition'
  | 'expression';
export type LoadedSection = 'lifecycle' | 'computed' | 'reactivity' | 'dependencies' | 'route' | 'slots' | 'template' | 'definition';

export interface SnapshotRow {
  key: string;
  value: string;
}

type NavAction = 'reveal' | 'open' | 'scroll' | 'editor';
// A hook error names the failed action; a plain false gets the likely reason and one next step
const NAV_FAILED: Record<NavAction, string> = {
  reveal: 'Could not reveal the component in Elements',
  open: 'Could not open the component class in Sources',
  scroll: 'Could not scroll the component into view',
  editor: 'Could not open the component class in your editor',
};
const NAV_ERRORS: Record<Exclude<NavAction, 'editor'>, string> = {
  reveal: 'This component is no longer on the page. Select it again.',
  open: 'Could not open the component class in Sources. Reload the page with DevTools open and try again.',
  scroll: 'This component has nothing rendered to scroll to.',
};
const GONE_NOTICE = 'This component is no longer on the page.';
const NO_PARENT_NOTICE = 'Its parent is no longer on the page either. Select a component on the page.';
const MAX_CHOICES = 5;
const NO_TYPE_TITLE = 'This Aurelia version does not report the component class, so there is nothing to open.';

const COPIED_FEEDBACK_MS = 1500;
export const PENDING_TICK_MS = 1000;
const RECENT_UPDATES_THROTTLE_MS = 250;
export const DETACHED_NOTICE = 'Component is no longer attached. Select it again.';

const isEditable = (element: Element | null): boolean =>
  !!element && (element.matches('input, textarea, select') || (element as HTMLElement).isContentEditable || element.closest('[contenteditable="true"], [contenteditable=""]') !== null);
const EXPRESSION_HISTORY_LIMIT = 10;

const DEFAULT_SECTIONS: Record<SectionId, boolean> = {
  bindables: true,
  properties: true,
  context: true,
  controller: false,
  attributes: true,
  updates: false,
  errors: true,
  lifecycle: false,
  computed: false,
  reactivity: false,
  dependencies: false,
  route: false,
  slots: false,
  template: false,
  definition: false,
  expression: false,
};

const LOADED_SECTIONS: LoadedSection[] = ['lifecycle', 'computed', 'dependencies', 'route', 'slots', 'template', 'definition'];

const LOADERS: Record<LoadedSection, (host: SidebarDebugHost, key: string) => Promise<unknown>> = {
  lifecycle: (host, key) => host.getLifecycleHooks(key),
  computed: (host, key) => host.getComputedProperties(key),
  reactivity: (host, key) => host.getReactivity(key),
  dependencies: (host, key) => host.getEnhancedDISnapshot(key),
  route: (host, key) => host.getRouteInfo(key),
  slots: (host, key) => host.getSlotInfo(key),
  template: (host, key) => host.getTemplateSnapshot(key),
  definition: (host, key) => host.getDefinition(key),
};

const MISSING = '–';
const yesNo = (value: boolean | null): string => (value === null ? MISSING : value ? 'Yes' : 'No');

export interface DefinitionRow {
  label: string;
  value: string;
  title: string | null;
}

const DI_UNAVAILABLE_MESSAGES: Record<'none' | DIUnavailableReason, string> = {
  none: 'No dependencies.',
  build: 'Not available for this build.',
  v1: 'Not available for Aurelia 1.',
};

const BINDING_MODE_LABELS: Record<string, string> = {
  oneTime: 'one-time',
  toView: '←',
  fromView: '→',
  twoWay: '⇄',
  default: '←',
};

const BINDING_MODE_CLASSES: Record<string, string> = {
  oneTime: 'mode-one-time',
  toView: 'mode-to-view',
  fromView: 'mode-from-view',
  twoWay: 'mode-two-way',
  default: 'mode-default',
};


interface FilteredSection<T> {
  rows: T[];
  count: string;
  shown: boolean;
}

type Named = { name: string };

export interface FilteredSections {
  query: string;
  none: boolean;
  bindables: FilteredSection<Property>;
  properties: FilteredSection<Property>;
  context: FilteredSection<Property>;
  controller: FilteredSection<Property>;
  computed: FilteredSection<ComputedPropertyInfo>;
  attributes: FilteredSection<IControllerInfo>;
}

function matching<T extends Named>(rows: T[] | undefined, query: string): T[] {
  return (rows ?? []).filter((row) => row.name.toLowerCase().includes(query));
}

function section<T extends Named>(rows: T[] | undefined, query: string): FilteredSection<T> {
  const all = rows ?? [];
  const kept = query ? matching(all, query) : all;
  return { rows: kept, count: query ? `${kept.length} of ${all.length}` : String(all.length), shown: kept.length > 0 };
}

export function componentKeyOf(info: IControllerInfo | null): string | null {
  if (!info) return null;
  return info.instanceId || info.key || info.name || null;
}

function restoreSections(): Record<SectionId, boolean> {
  const sections = { ...DEFAULT_SECTIONS };
  const stored = readPref<Partial<Record<SectionId, unknown>>>(PREF_SECTIONS, (raw) => JSON.parse(raw), {});
  for (const id of Object.keys(DEFAULT_SECTIONS) as SectionId[]) {
    if (typeof stored[id] === 'boolean') sections[id] = stored[id] as boolean;
  }
  return sections;
}

const PLUGIN_PREFIX = 'plugin:';

function restorePluginSections(): Record<string, boolean> {
  const stored = readPref<Record<string, unknown>>(PREF_SECTIONS, (raw) => JSON.parse(raw), {});
  return Object.fromEntries(Object.entries(stored).filter(([key, value]) => key.startsWith(PLUGIN_PREFIX) && typeof value === 'boolean').map(([key, value]) => [key.slice(PLUGIN_PREFIX.length), value as boolean]));
}

function emptyErrors(): Record<LoadedSection, string | null> {
  return { lifecycle: null, computed: null, reactivity: null, dependencies: null, route: null, slots: null, template: null, definition: null };
}

export const REACTIVITY_DEBOUNCE_MS = 150;
const REACTIVITY_COLLAPSE_ABOVE = 8;
const OPEN_SHORTCUT = 'Alt+Enter';
const CLASS_HINT_TITLE = 'Class name in this build (may be minified)';

interface ReactivityItem extends TreeItem {
  entry?: ReactivityEntry;
  children: ReactivityItem[];
}

function nodeBadges(node: ReactivityNode): TreeBadge[] {
  const reads = node.reads.length;
  const used = node.usedBy.length;
  const badges: TreeBadge[] = [];
  if (node.isGetter) badges.push({ text: 'get', word: 'getter' });
  if (node.foreign?.classHint) badges.push({ text: node.foreign.classHint, word: `class ${node.foreign.classHint}`, className: 'muted', title: CLASS_HINT_TITLE });
  if (reads) badges.push({ text: `${reads} reads`, word: plural(reads, 'read'), className: 'full-count' });
  if (used) badges.push({ text: `${used} used by`, word: `${used} used by`, className: 'full-count' });
  if (reads || used) badges.push({ text: `${reads}·${used}`, word: '', className: 'compact-count', title: `${plural(reads, 'read')}, ${used} used by` });
  return badges;
}

const isOpenable = (entry: ReactivityEntry) => !!entry.bindingId || ((entry.kind === 'get' || entry.kind === 'this') && !!entry.key);

function reactivityItems(snapshot: ReactivitySnapshot | null): ReactivityItem[] {
  const nodes = snapshot?.nodes ?? [];
  const collapsed = nodes.length > REACTIVITY_COLLAPSE_ABOVE;
  return nodes.map((node) => {
    const id = nodeId(node);
    const group = (name: 'reads' | 'usedBy', label: string, entries: ReactivityEntry[]): ReactivityItem => ({
      id: `${id}:${name}`,
      label,
      highlightId: null,
      children: entries.map((entry, index) => ({
        id: `${id}:${name}:${entry.bindingId ?? entry.key ?? index}`,
        label: entry.label,
        title: entry.label,
        highlightId: null,
        badges: [{ text: BINDING_TYPE_LABELS[entry.kind] ?? entry.kind, word: ENTRY_WORDS[entry.kind] ?? entry.kind }],
        keyshortcuts: isOpenable(entry) ? OPEN_SHORTCUT : undefined,
        entry,
        children: [],
      })),
    });
    const groups = [group('reads', 'Reads', node.reads), group('usedBy', 'Used by', node.usedBy)].filter((g) => g.children.length);
    return { id, label: node.label, title: node.label, highlightId: null, badges: nodeBadges(node), collapsed, children: groups };
  });
}

function findItem(items: ReactivityItem[], id: string): ReactivityItem | undefined {
  for (const item of items) {
    if (item.id === id) return item;
    const found = findItem(item.children, id);
    if (found) return found;
  }
  return undefined;
}

export interface ServiceRowView {
  service: AvailableService;
  ariaLabel: string;
  nameTitle: string;
  marker: string | null;
  markerTitle: string;
}

export class InspectorView {
  @bindable component: IControllerInfo | null = null;
  @bindable attributes: IControllerInfo[] = [];
  @bindable nodeType: SelectedNodeType = 'custom-element';
  @bindable contextTag: string | null = null;
  @bindable compact = false;
  @bindable liveNotice: string | null = null;
  @bindable readonly = false;
  @bindable aureliaVersion: number | null = null;
  @bindable showContainer: ((componentId: string, componentName: string) => void) | null = null;
  @bindable showRegistration: ((componentId: string, componentName: string, key: string) => void) | null = null;
  @bindable consoleSlot: number | null = null;
  /** Panel only: selects a component in the Components tab; false when it is gone */
  @bindable selectComponent: ((componentId: string) => boolean) | null = null;
  /** Selects the nearest ancestor still on the page; false when there is none */
  @bindable selectParent: ((componentId: string) => boolean | Promise<boolean>) | null = null;
  /** Panel only: shows the component's route in the Router tab */
  @bindable showInRouter: ((componentId: string) => void) | null = null;
  @bindable updateHighlight = false;
  @bindable onSettingChange: ((key: SettingKey, value: SettingValue) => void) | null = null;
  @bindable showTimeline: (() => void) | null = null;

  expandedSections: Record<SectionId, boolean> = restoreSections();
  expandedPlugins: Record<string, boolean> = restorePluginSections();
  pluginSections: PluginInfo[] = [];
  pluginResults: Record<string, PluginResult | undefined> = {};
  sectionErrors: Record<LoadedSection, string | null> = emptyErrors();
  isLoading = false;
  isMoreOpen = false;
  navBusy: NavAction | null = null;
  navError: string | null = null;
  navChoices: EditorFileChoice[] = [];
  navGone = false;
  hookError: string | null = null;
  moreButton: HTMLButtonElement | null = null;

  lifecycleHooks: LifecycleHooksSnapshot | null = null;
  computedProperties: ComputedPropertyInfo[] = [];
  dependencies: DISnapshot | null = null;
  enhancedDI: EnhancedDISnapshot | null = null;
  showAvailableServices = false;
  routeInfo: RouteSnapshot | null = null;
  slotInfo: SlotSnapshot | null = null;
  templateSnapshot: TemplateSnapshot | null = null;
  definition: DefinitionInfo | null = null;
  reactivity: ReactivitySnapshot | null = null;
  errors: ErrorEntry[] = [];
  recentUpdates: RecentUpdate[] = [];
  pendingActivation: PendingActivation | null = null;
  pendingNow = Date.now();
  isReactivityLoading = false;
  reactivitySelectedId: string | null = null;
  reactivityView: ReactivityView = readPref(PREF_REACTIVITY_VIEW, parseReactivityView, 'list');
  reactivityTree: TreeView | null = null;
  expandedBindingIds: Record<string, boolean> = {};
  expandedControllerIds: Record<string, boolean> = {};

  expressionInput = '';
  expressionResult = '';
  expressionResultType = '';
  expressionError = '';
  expressionHistory: string[] = [];

  isExportCopied = false;
  isLogConfirmed = false;

  propertyFilter = '';
  filterInput: HTMLInputElement | null = null;
  private filterOwnerKey: string | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly highlighter = resolve(IHighlightService);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  // A window listener: the Components tab stays attached while another tab is shown
  private readonly onShortcut = (event: KeyboardEvent) => {
    if (this.host.closest('[hidden]')) return;
    if (!event.altKey || event.ctrlKey || event.metaKey || !this.component) return;
    if (event.shiftKey) {
      if (event.code !== 'KeyO' || isEditable(document.activeElement)) return;
      void this.openInEditor();
    } else if (isLogShortcut(event)) {
      const active = document.activeElement;
      if (event.defaultPrevented || active?.closest('.property-row') || isEditable(active)) return;
      void this.logComponent();
    } else if (event.code === 'KeyE') void this.revealInElements();
    else if (event.code === 'KeyO') void this.openInSources();
    else if (event.code === 'KeyS' && this.canShowContainer) this.showOwnContainer();
    else return;
    event.preventDefault();
  };
  private readonly host = resolve(INode) as HTMLElement;
  private exportCopiedTimer: ReturnType<typeof setTimeout> | null = null;
  private logConfirmedTimer: ReturnType<typeof setTimeout> | null = null;
  private reactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private recentUpdatesTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingTicker: ReturnType<typeof setInterval> | null = null;

  componentChanged(): void {
    if (this.componentKey !== this.filterOwnerKey) this.propertyFilter = '';
    this.filterOwnerKey = this.componentKey;
    this.setNavNotice(null);
    this.hookError = null;
    this.isMoreOpen = false;
    this.clearReactivityTimer();
    this.reactivity = null;
    this.reactivitySelectedId = null;
    this.sectionErrors.reactivity = null;
    this.loadEnhancedInfo();
    void this.loadReactivity();
    void this.loadErrors();
    void this.loadRecentUpdates();
    void this.loadPendingActivation();
    void this.loadPlugins();
  }

  binding(): void {
    this.filterOwnerKey = this.componentKey;
    if (!this.component) return;
    this.loadEnhancedInfo();
    void this.loadReactivity();
    void this.loadErrors();
    void this.loadRecentUpdates();
    void this.loadPendingActivation();
    void this.loadPlugins();
  }

  updateHighlightChanged(): void {
    void this.loadRecentUpdates();
  }

  attached(): void {
    window.addEventListener('keydown', this.onShortcut);
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onShortcut);
    if (this.exportCopiedTimer) clearTimeout(this.exportCopiedTimer);
    this.exportCopiedTimer = null;
    if (this.logConfirmedTimer) clearTimeout(this.logConfirmedTimer);
    this.logConfirmedTimer = null;
    this.clearReactivityTimer();
    if (this.recentUpdatesTimer) clearTimeout(this.recentUpdatesTimer);
    this.recentUpdatesTimer = null;
    this.setPendingActivation(null);
  }

  get componentKey(): string | null {
    return componentKeyOf(this.component);
  }

  get kindLabel(): string {
    return this.nodeType === 'custom-attribute' ? 'custom attribute' : 'custom element';
  }

  get busy(): string | null {
    return this.isLoading ? 'true' : null;
  }

  private persistSections(): void {
    const plugins = Object.fromEntries(Object.entries(this.expandedPlugins).map(([id, open]) => [PLUGIN_PREFIX + id, open]));
    writePref(PREF_SECTIONS, JSON.stringify({ ...this.expandedSections, ...plugins }));
  }

  toggleSection(id: SectionId): void {
    this.expandedSections[id] = !this.expandedSections[id];
    this.persistSections();
    if (id === 'updates') void this.loadRecentUpdates();
    if (id !== 'reactivity') return;
    if (this.expandedSections.reactivity) void this.loadReactivity();
    else this.clearReactivityTimer();
  }

  toggleMoreActions(): void {
    this.isMoreOpen = !this.isMoreOpen;
  }

  // Loaded sections

  async loadEnhancedInfo(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) {
      this.clearEnhancedInfo();
      return;
    }

    this.isLoading = true;
    try {
      const results = await Promise.all(LOADED_SECTIONS.map((section) => LOADERS[section](this.debugHost, componentKey)));
      if (componentKey !== this.componentKey) return;

      this.expandedBindingIds = {};
      this.expandedControllerIds = {};
      LOADED_SECTIONS.forEach((section, index) => this.apply(section, results[index]));
    } catch {
      this.clearEnhancedInfo();
    } finally {
      if (componentKey === this.componentKey) this.isLoading = false;
    }
  }

  async retry(section: LoadedSection): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) return;
    const result = await LOADERS[section](this.debugHost, componentKey);
    if (componentKey !== this.componentKey) return;
    this.apply(section, result);
    if (!this.sectionErrors[section]) {
      this.host.querySelector<HTMLElement>(`[data-section="${section}"]`)?.focus();
    }
  }

  private apply(section: LoadedSection, result: unknown): void {
    const error = isHookCallError(result) ? result.error : null;
    this.sectionErrors[section] = error;
    const data = error ? null : result;
    switch (section) {
      case 'lifecycle':
        this.lifecycleHooks = data as LifecycleHooksSnapshot | null;
        break;
      case 'computed':
        this.computedProperties = (data as ComputedPropertyInfo[] | null) ?? [];
        break;
      case 'dependencies':
        this.applyDI(data as EnhancedDISnapshot | DISnapshot | null);
        break;
      case 'route':
        this.routeInfo = data as RouteSnapshot | null;
        break;
      case 'slots':
        this.slotInfo = data as SlotSnapshot | null;
        break;
      case 'template':
        this.templateSnapshot = data as TemplateSnapshot | null;
        break;
      case 'reactivity':
        this.reactivity = data as ReactivitySnapshot | null;
        break;
      case 'definition':
        this.definition = data as DefinitionInfo | null;
        break;
    }
  }

  // Reactivity: loaded only while expanded, refreshed after property changes of the selected component

  private get canLoadReactivity(): boolean {
    return !!this.componentKey && this.expandedSections.reactivity && this.aureliaVersion !== 1 && !this.readonly;
  }

  private async loadReactivity(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || !this.canLoadReactivity) return;
    this.isReactivityLoading = true;
    try {
      const result = await LOADERS.reactivity(this.debugHost, componentKey);
      if (componentKey === this.componentKey) this.apply('reactivity', result);
    } finally {
      if (componentKey === this.componentKey) this.isReactivityLoading = false;
    }
  }

  // Plugin sections: listed without calling the plugin, pulled only while expanded

  private async loadPlugins(): Promise<void> {
    const componentKey = this.componentKey;
    this.pluginResults = {};
    if (!componentKey || this.readonly) {
      this.pluginSections = [];
      return;
    }
    const list = await this.debugHost.getPlugins();
    if (componentKey !== this.componentKey) return;
    this.pluginSections = Array.isArray(list) ? list.filter((plugin) => plugin.hasInspector) : [];
    for (const plugin of this.pluginSections) this.expandedPlugins[plugin.id] ??= false;
    const open = this.pluginSections.filter((plugin) => this.expandedPlugins[plugin.id]).map((plugin) => plugin.id);
    if (open.length) await this.loadPluginSections(open);
  }

  async loadPluginSections(ids: string[]): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) return;
    const results = await this.debugHost.getPluginSections(componentKey, ids);
    if (componentKey !== this.componentKey) return;
    for (const id of ids) {
      const plugin = this.pluginSections.find((p) => p.id === id);
      const result = isHookCallError(results) ? undefined : results.find((r) => r.id === id);
      this.pluginResults[id] = result ?? (plugin && { ...plugin, error: isHookCallError(results) ? results.error : 'No longer registered' });
    }
  }

  togglePlugin(id: string): void {
    this.expandedPlugins[id] = !this.expandedPlugins[id];
    this.persistSections();
    if (this.expandedPlugins[id]) void this.loadPluginSections([id]);
  }

  runPluginAction(pluginId: string, actionId: string, value?: string): Promise<PluginActionResult> {
    return this.debugHost.runPluginAction(pluginId, actionId, value, this.componentKey ?? undefined);
  }

  notifyPluginsChanged(): void {
    void this.loadPlugins();
  }

  // Errors: recorded by the hook from install on, pushed as they happen

  private async loadErrors(): Promise<void> {
    const componentKey = this.componentKey;
    this.errors = [];
    if (!componentKey) return;
    const result = await this.debugHost.getErrors(componentKey);
    if (componentKey === this.componentKey && Array.isArray(result)) this.errors = result;
  }

  notifyErrors(entries: ErrorEntry[]): void {
    const key = this.componentKey;
    const own = entries.filter((entry) => key && entry.componentId === key);
    if (own.length) this.errors = [...this.errors, ...own];
  }

  get hasErrors(): boolean {
    return this.errors.length > 0;
  }

  get errorItems(): Array<{ entry: ErrorEntry; time: string; siteName: string }> {
    return [...this.errors].reverse().map((entry) => ({ entry, time: formatTimestamp(entry.t), siteName: entry.site ? siteLabel(entry.site) : '' }));
  }

  async openErrorSite(entry: ErrorEntry): Promise<void> {
    if (!entry.site) return;
    this.announcer.announce((await this.debugHost.openSourceSite(entry.site)).message);
  }

  async clearErrors(): Promise<void> {
    const key = this.componentKey;
    if (!key) return;
    await this.debugHost.clearErrors(key);
    this.errors = [];
    this.host.dispatchEvent(new CustomEvent('errors-cleared', { bubbles: true, detail: key }));
    this.announcer.announce('Errors cleared');
  }

  // Recent updates: pulled only while expanded, refreshed when the selected component's update count changes

  get recentUpdatesState(): 'v1' | 'off' | 'empty' | 'list' {
    if (this.aureliaVersion === 1) return 'v1';
    if (!this.updateHighlight) return 'off';
    return this.recentUpdates.length ? 'list' : 'empty';
  }

  get recentUpdateRows(): Array<RecentUpdate & { time: string }> {
    return this.recentUpdates.map((update) => ({ ...update, time: formatTimestamp(update.t) }));
  }

  private async loadRecentUpdates(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || !this.expandedSections.updates || this.recentUpdatesState === 'v1' || !this.updateHighlight) {
      this.recentUpdates = [];
      return;
    }
    const result = await this.debugHost.getRecentUpdates(componentKey);
    if (componentKey === this.componentKey) this.recentUpdates = Array.isArray(result) ? result : [];
  }

  notifyUpdateCounts(componentIds: string[]): void {
    const key = this.componentKey;
    if (!key || !this.expandedSections.updates || this.recentUpdatesTimer || !componentIds.includes(key)) return;
    this.recentUpdatesTimer = setTimeout(() => {
      this.recentUpdatesTimer = null;
      void this.loadRecentUpdates();
    }, RECENT_UPDATES_THROTTLE_MS);
  }

  // Activation pending: pulled on selection and on activation events; a ticker counts the seconds while shown

  private async loadPendingActivation(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || this.aureliaVersion === 1) {
      this.setPendingActivation(null);
      return;
    }
    const result = await this.debugHost.getPendingActivation(componentKey);
    if (componentKey === this.componentKey) this.setPendingActivation(result && !isHookCallError(result) ? result : null);
  }

  private setPendingActivation(pending: PendingActivation | null): void {
    this.pendingActivation = pending;
    this.pendingNow = Date.now();
    if (pending?.since == null) {
      if (this.pendingTicker) clearInterval(this.pendingTicker);
      this.pendingTicker = null;
    } else {
      this.pendingTicker ??= setInterval(() => (this.pendingNow = Date.now()), PENDING_TICK_MS);
    }
  }

  get pendingText(): string {
    const since = this.pendingActivation?.since;
    return since == null ? 'Activation pending.' : `Activation pending for ${(Math.max(0, this.pendingNow - since) / 1000).toFixed(1)} s.`;
  }

  notifyActivations(pendingIds: string[], settled: ActivationSettledPayload[]): void {
    const key = this.componentKey;
    if (!key) return;
    const own = settled.find((entry) => entry.componentId === key);
    if (own) this.announcer.announce(`${this.component?.name ?? 'Component'} finished activating after ${(own.after / 1000).toFixed(1)} s`);
    if (pendingIds.includes(key) || this.pendingActivation) void this.loadPendingActivation();
  }

  async selectWaitingFor(): Promise<void> {
    const child = this.pendingActivation?.waitingFor;
    if (child) await this.selectById(child.componentId);
  }

  turnOnUpdateHighlight(): void {
    this.onSettingChange?.('updateHighlight', true);
  }

  notifyPropertyChanged(componentKey: string): void {
    if (componentKey !== this.componentKey || !this.canLoadReactivity) return;
    this.clearReactivityTimer();
    this.reactivityTimer = setTimeout(() => {
      this.reactivityTimer = null;
      void this.loadReactivity();
    }, REACTIVITY_DEBOUNCE_MS);
  }

  private clearReactivityTimer(): void {
    if (this.reactivityTimer) clearTimeout(this.reactivityTimer);
    this.reactivityTimer = null;
  }

  get showReactivity(): boolean {
    return !!this.component;
  }

  get reactivityNodes(): TreeItem[] {
    return reactivityItems(this.reactivity);
  }

  get reactivityCount(): number | null {
    if (this.aureliaVersion === 1) return null;
    return this.reactivity?.nodes.length ?? null;
  }

  get reactivityUnavailableMessage(): string | null {
    return this.aureliaVersion === 1 ? 'Not available for Aurelia 1.' : null;
  }

  get reactivityEmpty(): boolean {
    return this.aureliaVersion !== 1 && this.reactivity?.nodes.length === 0;
  }

  get hasReactivityNodes(): boolean {
    return this.aureliaVersion !== 1 && (this.reactivity?.nodes.length ?? 0) > 0;
  }

  get showReactivityGraph(): boolean {
    return this.hasReactivityNodes && this.reactivityView === 'graph';
  }

  setReactivityView(view: ReactivityView): void {
    this.reactivityView = view;
    writePref(PREF_REACTIVITY_VIEW, view);
  }

  readonly showReactivityList = (): void => {
    this.setReactivityView('list');
  };

  readonly openGraphVertex = (vertex: GraphVertex): void => {
    if (this.readonly) return;
    if (vertex.bindingId) {
      void this.showBinding(vertex.bindingId);
      return;
    }
    const tree = this.reactivityTree;
    if (!tree) return;
    const id = vertex.id.slice(2);
    this.reactivityView = 'list';
    tree.setCollapsed(id, false);
    tree.focusLater(id);
  };

  readonly selectReactivity = (id: string): void => {
    this.reactivitySelectedId = id;
  };

  readonly openReactivity = (id: string): void => {
    if (this.readonly) return;
    const entry = findItem(reactivityItems(this.reactivity), id)?.entry;
    if (!entry || !isOpenable(entry)) return;
    if (entry.bindingId) {
      void this.showBinding(entry.bindingId);
      return;
    }
    const tree = this.reactivityTree;
    if (!tree || !entry.key) return;
    tree.setCollapsed(entry.key, false);
    tree.focusLater(entry.key);
  };

  private hasTemplateBinding(id: string): boolean {
    return this.templateBindings.some((binding) => binding.id === id);
  }

  private async showBinding(id: string): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) return;
    if (!this.hasTemplateBinding(id)) {
      const result = await LOADERS.template(this.debugHost, componentKey);
      if (componentKey !== this.componentKey) return;
      this.apply('template', result);
    }
    if (!this.hasTemplateBinding(id)) {
      this.announcer.announce('Binding is no longer in the template');
      return;
    }
    if (!this.expandedSections.template) this.toggleSection('template');
    this.expandedBindingIds[id] = true;
    queueTask(() => {
      const row = this.host.querySelector<HTMLElement>(`[data-binding-id="${CSS.escape(id)}"]`);
      row?.scrollIntoView?.({ block: 'nearest' });
      row?.focus();
      this.announcer.announce('Showing binding in Template');
    });
  }

  private applyDI(di: EnhancedDISnapshot | DISnapshot | null): void {
    if (di && 'version' in di && di.version === 2) {
      this.enhancedDI = di as EnhancedDISnapshot;
      this.dependencies = null;
    } else {
      this.enhancedDI = null;
      this.dependencies = (di as DISnapshot | null) ?? null;
    }
  }

  clearEnhancedInfo(): void {
    this.isLoading = false;
    this.sectionErrors = { ...emptyErrors(), reactivity: this.sectionErrors.reactivity };
    this.lifecycleHooks = null;
    this.computedProperties = [];
    this.dependencies = null;
    this.enhancedDI = null;
    this.showAvailableServices = false;
    this.routeInfo = null;
    this.slotInfo = null;
    this.templateSnapshot = null;
    this.definition = null;
    this.expandedBindingIds = {};
    this.expandedControllerIds = {};
  }

  // Property filter

  get filtered(): FilteredSections {
    const query = this.propertyFilter.trim().toLowerCase();
    const attributes = query
      ? this.attributes.map((attr) => ({ ...attr, bindables: matching(attr.bindables, query) })).filter((attr) => attr.bindables.length)
      : this.attributes;
    const attributeTotal = this.attributes.reduce((total, attr) => total + (attr.bindables?.length ?? 0), 0);
    const attributeKept = attributes.reduce((total, attr) => total + (attr.bindables?.length ?? 0), 0);
    const computed = section(this.computedProperties, query);
    const sections = {
      bindables: section(this.component?.bindables, query),
      properties: section(this.component?.properties, query),
      context: section(this.component?.overrideContext, query),
      controller: section(this.component?.controller?.properties, query),
      computed: { ...computed, shown: query ? computed.shown : this.showComputed },
      attributes: { rows: attributes, count: query ? `${attributeKept} of ${attributeTotal}` : String(this.attributes.length), shown: attributes.length > 0 },
    };
    return { ...sections, query, none: !!query && !Object.values(sections).some((s) => s.shown) };
  }

  onFilterKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !this.propertyFilter) return;
    event.preventDefault();
    event.stopPropagation();
    this.clearFilter();
  }

  clearFilter(): void {
    this.propertyFilter = '';
    this.filterInput?.focus();
  }

  onInspectorKeydown(event: KeyboardEvent): void {
    if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'f') return;
    event.preventDefault();
    event.stopPropagation();
    this.filterInput?.focus();
    this.filterInput?.select();
  }

  // Watch and Break counts

  get bindablesWatched(): number {
    return this.readonly ? 0 : countWatched(this.component?.bindables);
  }

  get propertiesWatched(): number {
    return this.readonly ? 0 : countWatched(this.component?.properties);
  }

  get attributesWatched(): number {
    return this.readonly ? 0 : this.attributes.reduce((total, attr) => total + countWatched(attr.bindables), 0);
  }

  readonlyChanged(readonly: boolean): void {
    if (!readonly) return;
    const count = countWatched(this.component?.bindables) + countWatched(this.component?.properties) + this.attributes.reduce((total, attr) => total + countWatched(attr.bindables), 0);
    if (count > 0) this.announcer.announce(`Stopped ${count} watches on ${this.component?.name ?? 'component'}: component was detached.`);
  }

  get implementedHooksCount(): number {
    return this.lifecycleHooks?.hooks?.filter((h) => h.implemented).length ?? 0;
  }

  get totalHooksCount(): number {
    return this.lifecycleHooks?.hooks?.length ?? 0;
  }

  get hasLifecycleHooks(): boolean {
    return this.totalHooksCount > 0;
  }

  get showLifecycle(): boolean {
    return this.hasLifecycleHooks || !!this.sectionErrors.lifecycle;
  }

  get hasComputedProperties(): boolean {
    return this.computedProperties.length > 0;
  }

  get showComputed(): boolean {
    return this.hasComputedProperties || !!this.sectionErrors.computed;
  }

  get hasDependencies(): boolean {
    return (this.dependencies?.dependencies?.length ?? 0) > 0;
  }

  get isEnhancedDI(): boolean {
    return this.enhancedDI?.version === 2;
  }

  get hasEnhancedDependencies(): boolean {
    return (this.enhancedDI?.dependencies?.length ?? 0) > 0;
  }

  get hasContainerHierarchy(): boolean {
    return !!this.enhancedDI?.containerHierarchy;
  }

  get canShowContainer(): boolean {
    return !!this.showContainer && this.nodeType === 'custom-element' && this.aureliaVersion !== 1 && !this.readonly && !!this.componentKey;
  }

  get serviceRows(): ServiceRowView[] {
    return (this.enhancedDI?.availableServices ?? []).map((service) => {
      const state = service.lifetime === 'singleton' ? (service.instantiated ? 'instantiated' : 'not instantiated') : null;
      return {
        service,
        ariaLabel: [service.name, service.minified && 'minified', service.lifetime, service.origin, state].filter(Boolean).join(', '),
        nameTitle: service.minified ? 'Class names are minified in production builds' : service.name,
        marker: state ? (service.instantiated ? '●' : '○') : null,
        markerTitle: state ?? '',
      };
    });
  }

  get canShowRegistration(): boolean {
    return !!this.showRegistration && this.canShowContainer;
  }

  showDependency(key: string): void {
    const id = this.componentKey;
    if (id && this.canShowRegistration) this.showRegistration!(id, this.component?.name ?? id, key);
  }

  showOwnContainer(): void {
    const id = this.componentKey;
    if (id && this.canShowContainer) this.showContainer!(id, this.component?.name ?? id);
  }

  get availableServicesCount(): number {
    return this.enhancedDI?.availableServices?.length ?? 0;
  }

  get hasAnyDIInfo(): boolean {
    return this.hasEnhancedDependencies || this.hasContainerHierarchy || this.availableServicesCount > 0;
  }

  get containerAncestorsReversed(): ContainerInfo[] {
    const ancestors = this.enhancedDI?.containerHierarchy?.ancestors ?? [];
    return [...ancestors].reverse();
  }

  async selectOwner(owner: ContainerInfo): Promise<void> {
    if (owner.ownerId) await this.selectById(owner.ownerId);
  }

  /** Panel: selects in Components; Elements pane: opens the panel at the component */
  private async selectById(id: string): Promise<void> {
    if (this.selectComponent) {
      if (!this.selectComponent(id)) this.announcer.announce(NAV_ERRORS.reveal);
      return;
    }
    if (!(await this.debugHost.openPanel(id))) this.announcer.announce('Switch to the Aurelia tab to see the component');
  }

  get canShowInRouter(): boolean {
    return !!this.showInRouter && !!this.componentKey && !this.readonly;
  }

  showRouteInRouter(): void {
    const id = this.componentKey;
    if (id && this.canShowInRouter) this.showInRouter!(id);
  }

  async revealSlot(slot: SlotInfo, index: number): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    const name = slot.name || 'default';
    const result = await this.debugHost.revealSlot(id, index);
    if (result === true) this.announcer.announce(`Revealed the ${name} slot content in Elements`);
    else if (isHookCallError(result)) this.announcer.announce(result.error === 'empty' ? 'This slot has no content on the page anymore.' : `Could not reveal the slot content in Elements: ${result.error}`);
    else this.announcer.announce(NAV_ERRORS.reveal);
  }

  get currentContainerLabel(): string {
    return this.enhancedDI?.containerHierarchy?.current?.ownerName || 'current';
  }

  get diUnavailableReason(): 'none' | DIUnavailableReason | null {
    const di = this.enhancedDI ?? this.dependencies;
    if (!di) return null;
    if (di.unavailableReason === 'build') return 'build';
    if (di.dependencies?.length) return null;
    return di.unavailableReason ?? 'none';
  }

  get diUnavailableMessage(): string | null {
    const reason = this.diUnavailableReason;
    return reason ? DI_UNAVAILABLE_MESSAGES[reason] : null;
  }

  get showDISection(): boolean {
    return this.isEnhancedDI || !!this.sectionErrors.dependencies || !!this.dependencies;
  }

  get diSectionTitle(): string {
    return this.isEnhancedDI || this.sectionErrors.dependencies ? 'Dependency injection' : 'Dependencies';
  }

  toggleAvailableServices(): void {
    this.showAvailableServices = !this.showAvailableServices;
  }

  snapshotRows(snapshot: Record<string, unknown> | null | undefined): SnapshotRow[] {
    if (!snapshot) return [];
    return Object.entries(snapshot).map(([key, value]) => ({ key, value: formatExpandedValue(value) }));
  }

  previewRows(preview: Record<string, unknown> | undefined): SnapshotRow[] {
    return this.snapshotRows(preview);
  }

  get hasRouteInfo(): boolean {
    return !!this.routeInfo?.currentRoute;
  }

  get showRoute(): boolean {
    return this.hasRouteInfo || !!this.sectionErrors.route;
  }

  get hasSlots(): boolean {
    return (this.slotInfo?.slots?.length ?? 0) > 0;
  }

  get showSlots(): boolean {
    return this.hasSlots || !!this.sectionErrors.slots;
  }

  get activeSlotCount(): number {
    return this.slotInfo?.slots?.filter((s) => s.hasContent).length ?? 0;
  }

  // Template debugger

  get hasTemplateInfo(): boolean {
    return this.templateBindingsCount > 0 || this.templateControllersCount > 0;
  }

  get showDefinition(): boolean {
    return !!this.definition || !!this.sectionErrors.definition;
  }

  get definitionRows(): DefinitionRow[] {
    const d = this.definition;
    if (!d) return [];
    const row = (label: string, value: string, title: string | null = null): DefinitionRow => ({ label, value, title });
    return [
      row('Name', d.name || MISSING),
      row('Aliases', d.aliases?.length ? d.aliases.join(', ') : MISSING),
      row('Containerless', yesNo(d.containerless)),
      row('Shadow DOM', d.shadow ?? MISSING),
      row('Has slots', yesNo(d.hasSlots)),
      row('Capture', yesNo(d.capture)),
      row('Dependencies', d.dependencies ? String(d.dependencies.length) : MISSING, d.dependencies?.length ? d.dependencies.join(', ') : null),
      row('Watches', d.watches === null ? MISSING : String(d.watches)),
    ];
  }

  get showTemplate(): boolean {
    return this.hasTemplateInfo || !!this.sectionErrors.template;
  }

  get templateBindings(): TemplateBinding[] {
    return this.templateSnapshot?.bindings ?? [];
  }

  get templateControllers(): TemplateControllerInfo[] {
    return this.templateSnapshot?.controllers ?? [];
  }

  get templateBindingsCount(): number {
    return this.templateSnapshot?.bindings?.length ?? 0;
  }

  get templateControllersCount(): number {
    return this.templateSnapshot?.controllers?.length ?? 0;
  }

  get hasTemplateMeta(): boolean {
    const snapshot = this.templateSnapshot;
    return !!snapshot && (snapshot.hasSlots || snapshot.shadowMode !== 'none' || snapshot.isContainerless);
  }

  toggleBindingExpand(binding: TemplateBinding): void {
    this.expandedBindingIds[binding.id] = !this.expandedBindingIds[binding.id];
  }

  isBindingExpanded(binding: TemplateBinding): boolean {
    return this.expandedBindingIds[binding.id] === true;
  }

  toggleControllerExpand(controller: TemplateControllerInfo): void {
    this.expandedControllerIds[controller.id] = !this.expandedControllerIds[controller.id];
  }

  isControllerExpanded(controller: TemplateControllerInfo): boolean {
    return this.expandedControllerIds[controller.id] === true;
  }

  bindingTypeLabel(type: string): string {
    return BINDING_TYPE_LABELS[type] ?? type;
  }

  bindingModeLabel(mode: string | undefined, type?: string): string {
    if (type === 'listener') return '→';
    return BINDING_MODE_LABELS[mode ?? 'default'] ?? BINDING_MODE_LABELS.default;
  }

  bindingModeClass(mode: string | undefined): string {
    return BINDING_MODE_CLASSES[mode ?? 'default'] ?? BINDING_MODE_CLASSES.default;
  }

  formatBindingValue(value: unknown): string {
    return formatExpandedValue(value);
  }

  isConditionalController(controller: TemplateControllerInfo): boolean {
    return controller.type === 'if' || controller.type === 'else';
  }

  hasRepeatItems(controller: TemplateControllerInfo): boolean {
    return controller.type === 'repeat' && (controller.items?.length ?? 0) > 0;
  }

  // Expression evaluation

  get canEvaluate(): boolean {
    return !!this.componentKey && this.expressionInput.trim().length > 0;
  }

  onExpressionKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.evaluateExpression();
    }
  }

  async evaluateExpression(): Promise<void> {
    const expression = this.expressionInput.trim();
    const componentKey = this.componentKey;
    if (!expression) return;

    this.expressionError = '';
    this.expressionResult = '';
    this.expressionResultType = '';

    if (!componentKey) {
      this.expressionError = 'No component selected';
      return;
    }

    if (!this.expressionHistory.includes(expression)) {
      this.expressionHistory = [expression, ...this.expressionHistory.slice(0, EXPRESSION_HISTORY_LIMIT - 1)];
    }

    const result = await this.debugHost.evaluateExpression(componentKey, expression);
    if (!result.success) {
      this.expressionError = result.error || 'Evaluation failed';
      return;
    }

    this.expressionResultType = result.type || typeof result.value;
    this.expressionResult = formatExpandedValue(result.value);
  }

  async logExpression(): Promise<void> {
    const expression = this.expressionInput.trim();
    const componentKey = this.componentKey;
    if (!expression || !componentKey) return;
    this.expressionError = '';
    const result = await this.debugHost.logExpression(componentKey, expression);
    if (isHookCallError(result)) this.expressionError = result.error;
    else this.announcer.announce('Logged to the Console');
  }

  get evaluateHint(): string {
    return this.consoleSlot === null || this.consoleSlot === undefined
      ? 'For a full object viewer, use Log result to console.'
      : `For a full object viewer, use the Console: $au${this.consoleSlot} is this component.`;
  }

  selectHistoryExpression(expression: string): void {
    this.expressionInput = expression;
  }

  clearExpressionResult(): void {
    this.expressionResult = '';
    this.expressionResultType = '';
    this.expressionError = '';
  }

  // Console references

  get consoleHint(): string | null {
    return this.consoleSlot === null || this.consoleSlot === undefined ? null : `== $au${this.consoleSlot} in the Console`;
  }

  get canLog(): boolean {
    return !!this.component?.instanceId;
  }

  get moreActionsTitle(): string {
    return `More actions: reveal in Elements, scroll into view, open in Sources or your editor, copy as JSON${this.canLog ? ', log to console' : ''}`;
  }

  get componentLogTarget(): ConsoleLogTarget | null {
    const id = this.component?.instanceId;
    return id ? { kind: 'component', componentId: id } : null;
  }

  get contextLogTarget(): ConsoleLogTarget | null {
    const id = this.component?.instanceId;
    return id ? { kind: 'context', componentId: id } : null;
  }

  logComponent(): Promise<void> {
    this.isMoreOpen = false;
    return this.log([], this.component?.name ?? '', () => {
      this.isLogConfirmed = true;
      if (this.logConfirmedTimer) clearTimeout(this.logConfirmedTimer);
      this.logConfirmedTimer = setTimeout(() => {
        this.isLogConfirmed = false;
        this.logConfirmedTimer = null;
      }, COPIED_FEEDBACK_MS);
    });
  }

  logComputed(computed: ComputedPropertyInfo): Promise<void> {
    return this.log([computed.name], computed.name);
  }

  onConsoleDetached(): void {
    this.setNavNotice(DETACHED_NOTICE);
  }

  private async log(path: ConsolePathSegment[], name: string, confirm?: () => void): Promise<void> {
    const target = this.componentLogTarget;
    if (!target) return;
    const result = await this.debugHost.logToConsole(target, path, formatPath(`<${this.component?.name ?? ''}>`, path));
    if (isHookCallError(result)) {
      if (result.error === 'detached') this.onConsoleDetached();
      else this.announcer.announce(`Couldn't log ${name}: ${result.error}`);
      return;
    }
    if (!result.found) {
      this.announcer.announce(`${name} no longer exists`);
      return;
    }
    this.announcer.announce(`Logged ${name} to console`);
    confirm?.();
  }

  // Export and reveal

  async exportComponentAsJson(): Promise<void> {
    this.isMoreOpen = false;
    if (!this.component) return;

    const exportData = {
      meta: {
        name: this.component.name,
        type: this.nodeType,
        key: this.component.key,
        exportedAt: new Date().toISOString(),
      },
      bindables: serializeProperties(this.component.bindables),
      properties: serializeProperties(this.component.properties),
      overrideContext: serializeProperties(this.component.overrideContext),
      customAttributes: this.attributes.map((attr) => ({
        name: attr.name,
        bindables: serializeProperties(attr.bindables),
        properties: serializeProperties(attr.properties),
      })),
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(exportData, null, 2));
    } catch {
      return;
    }

    this.isExportCopied = true;
    if (this.exportCopiedTimer) clearTimeout(this.exportCopiedTimer);
    this.exportCopiedTimer = setTimeout(() => {
      this.isExportCopied = false;
      this.exportCopiedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }

  // Source navigation: Reveal in Elements and Open in Sources, both by component id

  get revealUnavailable(): boolean {
    return this.readonly;
  }

  get openUnavailable(): boolean {
    return this.readonly || this.aureliaVersion === 1 || this.definition?.hasType === false;
  }

  get revealDisabled(): 'true' | null {
    return this.revealUnavailable || this.navBusy === 'reveal' ? 'true' : null;
  }

  get scrollDisabled(): 'true' | null {
    return this.revealUnavailable || this.navBusy === 'scroll' ? 'true' : null;
  }

  get openDisabled(): 'true' | null {
    return this.openUnavailable || this.navBusy === 'open' ? 'true' : null;
  }

  readonly troubleshootingUrl = TROUBLESHOOTING_URL;

  get revealTitle(): string {
    return this.readonly ? 'Component was detached' : 'Reveal the host element in the Elements panel (Alt+E)';
  }

  get openTitle(): string {
    if (this.aureliaVersion === 1) return 'Not supported in Aurelia 1';
    if (this.readonly) return 'Component was detached';
    return this.definition?.hasType === false ? NO_TYPE_TITLE : 'Open the component class in Sources (Alt+O)';
  }

  get editorDisabled(): 'true' | null {
    return this.openUnavailable || this.navBusy === 'editor' ? 'true' : null;
  }

  get editorTitle(): string {
    if (this.openUnavailable) return this.openTitle;
    return this.editor.unavailableReason ?? 'Open the component class in your editor (Alt+Shift+O)';
  }

  get hookRows(): Array<{ name: string; implemented: boolean; isAsync: boolean; sourcesTitle: string; editorTitle: string }> {
    const owner = this.component?.name ?? 'component';
    const reason = this.editor.unavailableReason;
    return (this.lifecycleHooks?.hooks ?? []).map((hook) => ({
      ...hook,
      sourcesTitle: `Open ${owner}.${hook.name}() in Sources`,
      editorTitle: reason ?? `Open ${owner}.${hook.name}() in your editor`,
    }));
  }

  async openHookInSources(hook: string): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.hookError = null;
    const result = await this.debugHost.openLifecycleHook(id, hook);
    if (result === true || id !== this.componentKey) return;
    this.hookError = isHookCallError(result) ? `Could not open ${hook} in Sources: ${result.error}` : `Could not open ${hook} in Sources. Reload the page with DevTools open and try again.`;
  }

  async openHookInEditor(hook: string): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.hookError = null;
    const opened = await this.editor.open({ kind: 'lifecycle', id, hook, componentName: this.component?.name });
    if (!opened.ok && id === this.componentKey && !this.editor.unavailableReason) this.hookError = `Could not open ${hook} in your editor: ${opened.message}`;
  }

  get errorEditorTitle(): string {
    return this.editor.unavailableReason ?? 'Open this error in your editor';
  }

  openInEditor(): Promise<void> {
    return this.navigate('editor');
  }

  async openErrorSiteInEditor(entry: ErrorEntry): Promise<void> {
    if (entry.site) await this.editor.open({ kind: 'site', site: entry.site });
  }

  revealInElements(): Promise<void> {
    return this.navigate('reveal');
  }

  openInSources(): Promise<void> {
    return this.navigate('open');
  }

  scrollIntoView(): Promise<void> {
    return this.navigate('scroll');
  }

  onMenuKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    this.isMoreOpen = false;
    this.moreButton?.focus();
  }

  private async navigate(action: NavAction): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const unavailable = action === 'open' ? this.openUnavailable : action === 'editor' ? !!this.editorDisabled : this.revealUnavailable;
    if (!id || unavailable || this.navBusy) return;
    this.navBusy = action;
    this.setNavNotice(null);
    this.highlighter.clear();
    if (action === 'editor') {
      const opened = await this.editor.open({ kind: 'component', id, componentName: this.component?.name });
      this.navBusy = null;
      if (!opened.ok && id === this.componentKey) this.setNavNotice(opened.choices ? opened.message : `${NAV_FAILED.editor}: ${opened.message}`, { choices: opened.choices });
      return;
    }
    const result = await (action === 'reveal' ? this.debugHost.revealInElements(id) : action === 'open' ? this.debugHost.openInSources(id) : this.debugHost.scrollIntoView(id));
    this.navBusy = null;
    if (result === true || id !== this.componentKey) return;
    const gone = action !== 'open' && (action === 'reveal' ? result === false : isHookCallError(result) && result.error === 'gone');
    if (gone) this.setNavNotice(this.selectParent ? GONE_NOTICE : NAV_ERRORS.reveal, { gone: !!this.selectParent });
    else this.setNavNotice(isHookCallError(result) ? `${NAV_FAILED[action]}: ${result.error}` : NAV_ERRORS[action]);
  }

  get shownNavChoices(): EditorFileChoice[] {
    return this.navChoices.slice(0, MAX_CHOICES);
  }

  get moreNavChoices(): string {
    const more = this.navChoices.length - MAX_CHOICES;
    return more > 0 ? `and ${more} more. Turn on source maps so the exact file can be found.` : '';
  }

  async openChoice(choice: EditorFileChoice): Promise<void> {
    const id = this.componentKey;
    const opened = await this.editor.openFile(choice);
    if (id === this.componentKey) this.setNavNotice(opened.ok ? null : `${NAV_FAILED.editor}: ${opened.message}`);
  }

  async selectGoneParent(): Promise<void> {
    const id = this.componentKey;
    if (!id || !this.selectParent) return;
    const found = await this.selectParent(id);
    if (id === this.componentKey) this.setNavNotice(found ? null : NO_PARENT_NOTICE);
  }

  private setNavNotice(message: string | null, extras: { choices?: EditorFileChoice[]; gone?: boolean } = {}): void {
    this.navError = message;
    this.navChoices = extras.choices ?? [];
    this.navGone = !!extras.gone;
  }
}
