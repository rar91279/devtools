import { observable, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { withinTimeout } from '../../sidebar/sidebar-debug-host';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { noServiceClass } from '../../sidebar/editor-open';
import { detailKeydown, listKeydown, LoadAtRest } from '../../sidebar/list-keys';
import { TypingPause } from '../../sidebar/typing-pause';
import { parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { INVALID_REGEX, regexPrefKey, textMatcher, TextMatcher } from '../../sidebar/text-match';
import type { TreeItem, TreeView } from '../../sidebar/components/tree-view';
import { TableColumns } from '../table-columns';
import { countWatched, isLogShortcut, keepProperties, type WatchTarget } from '../../sidebar/components/property-list';
import { formatNumber, plural } from '../../shared/notation';
import { matchesText, withHidden } from '../status';
import { Fact, facts } from '../facts';
import {
  ConsoleLogTarget,
  ContainerLookup,
  PANEL_VISIBILITY_EVENT,
  PanelVisibilityDetail,
  Property,
  RegistrationConsumer,
  ServiceContainerInfo,
  ServiceOrigin,
  ServiceRegistration,
  SetPropertyResult,
  isHookCallError,
} from '../../shared/types';
import { couldNot, couldNotOpen, noMatch } from '../../shared/sentences';
import { isTyping } from '../../shared/shortcuts';

export const LOADING_DELAY_MS = 300;
export const TREE_COALESCE_MS = 250;
export const POLL_MS = 2000;
export const POLL_TIMEOUT_MS = POLL_MS * 2;
export const PREF_SERVICES_FILTERS = 'au-devtools.services.filters';
const TYPE_AHEAD_RESET_MS = 500;

/** Resource registrations are listed in the Resources tab, so Services has no category for them */
type ListedOrigin = Exclude<ServiceOrigin, 'resource'>;
export type ServiceFilters = Record<ListedOrigin, boolean>;
const DEFAULT_FILTERS: ServiceFilters = { app: true, framework: false };
const USED_BY_CAP = 200;

interface UsedByGroup { componentId: string; name: string; text: string; title: string; count: number }

const groupConsumers = (consumers: RegistrationConsumer[]): UsedByGroup[] => {
  const groups = new Map<string, UsedByGroup>();
  for (const c of consumers) {
    const text = c.field ? `field ${c.field}` : 'in inject';
    const key = `${c.name} ${text}`;
    const group = groups.get(key);
    if (group) group.count++;
    else groups.set(key, { componentId: c.componentId, name: c.name, text, title: '', count: 1 });
  }
  return [...groups.values()].map((g) => ({ ...g, title: `Select ${g.name} in Components${g.count > 1 ? ` (the first of ${formatNumber(g.count)})` : ''}` }));
};

const ORIGINS: ListedOrigin[] = ['app', 'framework'];
const ORIGIN_WORDS: Record<ServiceOrigin, { badge: string; title: string }> = {
  app: { badge: '', title: 'Registered by the app' },
  framework: { badge: 'Aurelia', title: 'Registered by Aurelia' },
  resource: { badge: 'Resource', title: 'Registered as a resource' },
};
// A resource row is listed only while it is pinned as the target of Show in Services from Resources
const listed = (rows: ServiceRegistration[], pinned: string | null): ServiceRegistration[] => rows.filter((r) => r.origin !== 'resource' || r.name === pinned);
const servicesWord = (n: number) => plural(n, 'service');

const STATE_NOTES: Partial<Record<ServiceRegistration['lifetime'], string>> = {
  transient: 'A new instance is created on every resolve.',
  callback: 'Value comes from a factory callback.',
};

export interface PendingContainer {
  lookup: ContainerLookup;
  componentName?: string;
  key?: string;
}

export interface ServicesShell {
  status: { version: number | null };
  activeTab?: string;
  settingsOpen?: boolean;
  onTreeChanged(listener: () => void): () => void;
  servicesTab?: ServicesTab | null;
  pendingContainer?: PendingContainer | null;
  /** The app the toolbar switcher picked, as its index; null or absent shows every app */
  appScope?: number | null;
  showAllApps?(): void;
  selectComponent?(componentId: string): void;
}

export interface ServiceRow {
  registration: ServiceRegistration;
  name: string;
  domId: string;
  ariaLabel: string;
  lifetime: string;
  marker: string;
  markerTitle: string;
  spread: string;
  originBadge: string;
  originTitle: string;
  title: string;
  matchBefore: string;
  match: string;
  matchAfter: string;
}

export function parseFilters(raw: string): ServiceFilters | undefined {
  try {
    const value = JSON.parse(raw);
    return ORIGINS.every((o) => typeof value?.[o] === 'boolean') ? { app: true, framework: value.framework } : undefined;
  } catch {
    return undefined;
  }
}

const byGroupThenName = (a: ServiceRegistration, b: ServiceRegistration): number =>
  ORIGINS.indexOf(a.origin as ListedOrigin) - ORIGINS.indexOf(b.origin as ListedOrigin) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });

const stateWord = (r: ServiceRegistration): string | null => (r.lifetime === 'singleton' ? (r.instantiated ? 'created' : 'not created yet') : null);

export function lifetimeLabel(r: ServiceRegistration): string {
  if (r.lifetime === 'alias' && r.aliasOf) return `alias → ${r.aliasOf}`;
  if (r.lifetime === 'array' && r.count !== undefined) return `array (${formatNumber(r.count)})`;
  return r.lifetime;
}

const domIdOf = (name: string): string => `service-${name.replace(/[^\w-]/g, '_')}`;

// Aurelia 2 registers these in every component container, so two containers holding them says nothing (probe in services-double-registrations)
const PER_COMPONENT_PROVIDERS = new Set(['IContainer', 'INode', 'Element', 'HTMLElement', 'IController', 'Instruction', 'IRenderLocation', 'IViewFactory', 'IAuSlotsInfo', 'IHydrationContext']);
const baseName = (name: string): string => name.replace(/#\d+$/, '');
type Holders = Record<ListedOrigin, Map<string, ServiceContainerInfo[]>>;

/** Every service of the app (all apps without one), the app's own before the framework's; containers come parents first */
export function servicesOf(containers: ServiceContainerInfo[], appIndex: number | null): { name: string; container: ServiceContainerInfo }[] {
  const listed = new Set<string>();
  const inApp = containers.filter((c) => {
    const own = c.parentId === null ? appIndex === null || c.containerId === `root:${appIndex}` : listed.has(c.parentId);
    if (own) listed.add(c.containerId);
    return own;
  });
  return ORIGINS.flatMap((origin) => inApp.flatMap((container) => container.ownNames[origin].map((name) => ({ name, container }))));
}

export interface DuplicateNotice {
  origin: ListedOrigin;
  text: string;
  names: { name: string; containerId: string }[];
  more: number;
}

export interface RegisteredIn {
  containerId: string;
  name: string;
  text: string;
  registration: ServiceRegistration;
  label: string;
}

export class ServicesTab {
  readonly formatNumber = formatNumber;
  shell: ServicesShell | null = null;
  containers: ServiceContainerInfo[] = [];
  registrations: ServiceRegistration[] = [];
  selectedContainerId: string | null = null;
  selectedName: string | null = null;
  stateProperties: Property[] | null = null;
  errors: Record<'containers' | 'registrations' | 'state' | 'usedBy', string | null> = { containers: null, registrations: null, state: null, usedBy: null };
  filters: ServiceFilters = readPref(PREF_SERVICES_FILTERS, parseFilters, DEFAULT_FILTERS);
  @observable filterText = '';
  query = '';
  regex = readPref(regexPrefKey('services'), parseBoolean, false);
  loadingShown = false;
  busy = false;
  expandedSections: Record<'registration' | 'usedBy' | 'state', boolean> = { registration: true, usedBy: true, state: true };
  focusedName: string | null = null;
  pinnedName: string | null = null;
  registeredIn: RegisteredIn[] | null = null;
  usedBy: RegistrationConsumer[] | null = null;
  usedByRows: UsedByGroup[] = [];
  usedByMore = 0;

  treeView: TreeView | null = null;
  filterInput: HTMLInputElement | null = null;
  list: HTMLElement | null = null;
  detail: HTMLElement | null = null;
  private readonly loads = new LoadAtRest();

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private panelVisible = true;
  private loaded = false;
  private stopTree: (() => void) | null = null;
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private pollPending = false;
  private containersLoad: Promise<void> = Promise.resolve();
  /** Each read takes the next number; an answer whose number is no longer the latest is dropped */
  private readonly reads = { containers: 0, registrations: 0, state: 0 };
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  readonly typing = new TypingPause((text) => (this.query = text));
  private typed = '';
  private typedTimer: ReturnType<typeof setTimeout> | null = null;
  // Its button stands in a closed menu, which button-keys.ts cannot press
  private readonly onShortcut = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !isLogShortcut(event) || isTyping(event.target) || !this.isVisible || !this.showStateSection || document.activeElement?.closest('.property-row')) return;
    event.preventDefault();
    event.stopPropagation();
    void this.logService();
  };
  private readonly onVisibility = (event: Event) => {
    this.panelVisible = (event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false;
    this.syncVisibility();
  };

  readonly onSelectContainer = (id: string) => this.selectContainer(id);
  readonly setStateValue = (name: string, value: unknown) => this.editState(name, value);

  activate(shell: ServicesShell): void {
    this.shell = shell;
    shell.servicesTab = this;
  }

  attaching(): void {
    this.stopTree = this.shell?.onTreeChanged(() => this.scheduleTreeRefresh()) ?? null;
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.addEventListener('keydown', this.onShortcut, true);
    this.syncVisibility();
  }

  detaching(): void {
    this.stopTree?.();
    this.stopTree = null;
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.removeEventListener('keydown', this.onShortcut, true);
    this.stopTimers();
    this.typing.cancel();
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = null;
    if (this.shell?.servicesTab === this) this.shell.servicesTab = null;
  }

  // Visibility: the panel must be shown and the Services tab active

  get isVisible(): boolean {
    const active = this.shell?.activeTab;
    return this.panelVisible && !this.shell?.settingsOpen && (active === undefined || active === 'services');
  }

  /** Called by the panel when the active tab changes. */
  onTabActive(): void {
    this.syncVisibility();
  }

  private syncVisibility(): void {
    if (!this.isVisible) {
      this.stopTimers();
      this.pinnedName = null;
      return;
    }
    const pending = this.shell?.pendingContainer;
    if (pending && this.shell) this.shell.pendingContainer = null;
    void this.refresh().then(() => {
      if (pending?.key) return this.showRegistration(pending.lookup, pending.key, pending.componentName);
      return pending ? this.showContainer(pending.lookup, pending.componentName) : undefined;
    });
    this.pollTimer ??= setInterval(() => void this.poll(), POLL_MS);
  }

  private stopTimers(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    for (const timer of [this.treeTimer, this.loadingTimer]) if (timer) clearTimeout(timer);
    this.pollTimer = this.treeTimer = this.loadingTimer = null;
  }

  private scheduleTreeRefresh(): void {
    if (this.treeTimer || !this.isVisible) return;
    this.treeTimer = setTimeout(() => {
      this.treeTimer = null;
      void this.refresh();
    }, TREE_COALESCE_MS);
  }

  // Derived view state

  get selectedContainer(): ServiceContainerInfo | null {
    return this.containers.find((c) => c.containerId === this.selectedContainerId) ?? null;
  }

  get containerLabel(): string {
    return this.selectedContainer?.label ?? '';
  }

  get listLabel(): string {
    return `Registrations in ${this.containerLabel}`;
  }

  get matcher(): TextMatcher {
    return textMatcher(this.query, this.regex);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : '';
  }

  private matches(registration: ServiceRegistration): boolean {
    if (registration.origin === 'resource') return registration.name === this.pinnedName;
    return this.filters[registration.origin] && this.matcher.test(registration.name);
  }

  private countFor(container: ServiceContainerInfo): number {
    const matcher = this.matcher;
    return ORIGINS.reduce((sum, origin) => sum + (this.filters[origin] ? container.ownNames[origin].filter((name) => matcher.test(name)).length : 0), 0);
  }

  get pinNote(): string | null {
    return this.pinnedName && this.registrations.some((r) => r.name === this.pinnedName) ? `${this.pinnedName.replace(/^au:resource:[^:]+:/, '')} is a resource; shown because you came from Resources.` : null;
  }

  get treeItems(): TreeItem[] {
    const toItem = (container: ServiceContainerInfo): TreeItem[] => {
      const count = this.countFor(container);
      const children = this.containers.filter((c) => c.parentId === container.containerId).flatMap(toItem);
      if (this.query && !count && !children.length && container.containerId !== this.selectedContainerId) return [];
      const word = count === 0 && !this.query && !this.filters.framework && container.ownNames.framework.length ? 'framework only' : servicesWord(count);
      return [{
        id: container.containerId,
        label: container.label,
        badges: [{ text: word, word }],
        children,
        highlightId: container.componentId,
      }];
    };
    const root = this.scopeRoot;
    return this.containers.filter((c) => c.parentId === null && (root === null || c.containerId === root)).flatMap(toItem);
  }

  /** None beside an error notice, which needs the room of the default size */
  get treeHeight(): number | undefined {
    return this.errors.containers ? undefined : this.treeView?.fullHeight;
  }

  private get scopeRoot(): string | null {
    const scope = this.shell?.appScope;
    return scope === null || scope === undefined ? null : `root:${scope}`;
  }

  /** The switcher picked an app: a selected container of another app gives way to that app's root container */
  onScopeChanged(): void {
    const root = this.scopeRoot;
    if (root && this.appOf(this.selectedContainerId) !== root && this.containers.some((c) => c.containerId === root)) this.selectContainer(root);
  }

  private appOf(id: string | null): string | null {
    let c = this.containers.find((x) => x.containerId === id);
    while (c?.parentId) c = this.containers.find((x) => x.containerId === c!.parentId);
    return c?.containerId ?? null;
  }

  /** Names of the selected container's app that more than one of its containers registers, with those containers in list order */
  get holders(): Holders {
    const app = this.appOf(this.selectedContainerId);
    const out: Holders = { app: new Map(), framework: new Map() };
    for (const c of this.containers) {
      if (this.appOf(c.containerId) !== app) continue;
      for (const origin of ORIGINS) {
        for (const own of c.ownNames[origin]) {
          const name = baseName(own);
          if (origin === 'framework' && PER_COMPONENT_PROVIDERS.has(name)) continue;
          const list = out[origin].get(name) ?? [];
          if (!list.includes(c)) list.push(c);
          out[origin].set(name, list);
        }
      }
    }
    for (const map of Object.values(out)) for (const [name, list] of map) if (list.length < 2) map.delete(name);
    return out;
  }

  private holdersOf(r: ServiceRegistration, holders = this.holders): ServiceContainerInfo[] | null {
    if (r.origin === 'resource' || (r.origin === 'framework' && !this.filters.framework)) return null;
    return holders[r.origin].get(baseName(r.name)) ?? null;
  }

  /** A notice is a way to rows out of view: none when the list shows every name it would list */
  get duplicateNotices(): DuplicateNotice[] {
    const holders = this.holders;
    const inView = new Set(this.registrations.filter((r) => this.matches(r)).map((r) => baseName(r.name)));
    return ORIGINS.filter((origin) => origin === 'app' || this.filters.framework).flatMap((origin) => {
      const names = [...holders[origin].keys()].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
      if (names.every((name) => inView.has(name))) return [];
      const text = `${origin === 'framework' ? 'Framework: ' : ''}${servicesWord(names.length)} registered in more than one container:`;
      return [{ origin, text, names: names.slice(0, 3).map((name) => ({ name, containerId: holders[origin].get(name)![0].containerId })), more: Math.max(0, names.length - 3) }];
    });
  }

  get visibleRegistrations(): ServiceRow[] {
    const matcher = this.matcher;
    const holders = this.holders;
    return this.registrations
      .filter((r) => this.matches(r))
      .sort(byGroupThenName)
      .map((registration) => {
        const name = registration.name;
        const hit = matcher.find(name);
        const state = stateWord(registration);
        const lifetime = lifetimeLabel(registration);
        const spreadIn = this.holdersOf(registration, holders);
        const spread = spreadIn ? `in ${formatNumber(spreadIn.length)} containers` : '';
        const also = spreadIn ? `also registered in ${spreadIn.filter((c) => c.containerId !== this.selectedContainerId).map((c) => c.label).join(', ')}` : '';
        const title = registration.minified ? `${name} (minified: the bundler shortened this class name)` : name;
        return {
          registration,
          name,
          domId: domIdOf(name),
          title: also ? `${title}, ${also}` : title,
          lifetime,
          ariaLabel: [name, registration.minified && 'minified', lifetime, registration.origin, state, spread, also].filter(Boolean).join(', '),
          spread,
          marker: state ? (registration.instantiated ? 'yes' : 'no') : '',
          markerTitle: state ? state[0].toUpperCase() + state.slice(1) : '',
          originBadge: ORIGIN_WORDS[registration.origin].badge,
          originTitle: ORIGIN_WORDS[registration.origin].title,
          matchBefore: hit ? name.slice(0, hit.at) : name,
          match: hit ? name.slice(hit.at, hit.at + hit.length) : '',
          matchAfter: hit ? name.slice(hit.at + hit.length) : '',
        };
      });
  }

  readonly statusRefresh = { things: 'services', run: () => this.refresh() };

  get matchText(): string {
    return this.query ? matchesText(this.visibleRegistrations.length) : '';
  }

  /** The selected container's services the chip shows */
  get statusItems(): string[] {
    return [servicesWord(this.registrations.filter((r) => r.origin !== 'resource' && this.filters[r.origin]).length)];
  }

  get frameworkTitle(): string {
    const hidden = this.filters.framework ? 0 : this.registrations.filter((r) => r.origin === 'framework').length;
    return withHidden('Show registrations made by Aurelia', hidden);
  }

  readonly columns = new TableColumns('services', 'name', [
    { id: 'name', label: 'Service' },
    { id: 'lifetime', label: 'Registration' },
    { id: 'origin', label: 'Origin' },
    { id: 'created', label: 'Created' },
  ]);

  get showOrigin(): boolean {
    return ORIGINS.filter((origin) => this.filters[origin]).length >= 2;
  }

  get emptyMessage(): string | null {
    if (!this.selectedContainer || this.errors.registrations || this.visibleRegistrations.length) return null;
    if (!this.registrations.length) return 'No registrations in this container.';
    if (this.query) return noMatch('services', this.filterText.trim());
    return 'No services match the filters.';
  }

  get foundElsewhere(): ServiceContainerInfo[] {
    if (!this.query || !this.emptyMessage) return [];
    return this.containers.filter((c) => c.containerId !== this.selectedContainerId && this.countFor(c) > 0);
  }

  goToContainer(id: string): void {
    this.selectContainer(id);
    this.treeView?.reveal(id);
  }

  showIn(containerId: string, name: string): Promise<void> {
    return this.showRegistration({ containerId, own: true }, name);
  }

  get registeredInSentence(): string | null {
    const rows = this.registeredIn;
    if (!rows) return null;
    const created = rows.filter((r) => r.registration.instantiated === true);
    if (created.length >= 2) return `${formatNumber(created.length)} instances exist, one per container.`;
    const waiting = rows.filter((r) => r.registration.lifetime === 'singleton' && r.registration.instantiated === false);
    if (created.length !== 1 || waiting.length !== rows.length - 1) return null;
    return `One instance, in ${created[0].label}. ${waiting.map((r) => r.label).join(', ')} registered it too, but nothing resolved it there yet; the first resolve there creates a second instance.`;
  }

  private async loadRegisteredIn(): Promise<void> {
    const selected = this.selected;
    const id = this.selectedContainerId;
    const holders = selected && this.holdersOf(selected);
    if (!selected || !holders) {
      this.registeredIn = null;
      return;
    }
    const name = baseName(selected.name);
    const rows = await Promise.all(holders.map(async (c) => {
      if (c.containerId === id) return selected;
      const result = await this.debugHost.listRegistrations(c.containerId);
      return isHookCallError(result) ? undefined : result.find((r) => r.origin === selected.origin && baseName(r.name) === name);
    }));
    if (id !== this.selectedContainerId || selected.name !== this.selectedName) return;
    this.registeredIn = holders.flatMap((c, i) => {
      const r = rows[i];
      return r ? [{ containerId: c.containerId, name: r.name, label: c.label, registration: r, text: [c.label, lifetimeLabel(r), stateWord(r)].filter(Boolean).join(' · ') }] : [];
    });
  }

  get showClearFilter(): boolean {
    return !!this.query && !!this.emptyMessage && this.registrations.length > 0;
  }

  clearFilter(): void {
    this.filterText = this.query = '';
    this.filterInput?.focus();
  }

  get showFrameworkButton(): boolean {
    return !!this.emptyMessage && !this.filters.framework && this.registrations.some((r) => r.origin === 'framework' && this.matcher.test(r.name));
  }

  get tabStopName(): string | null {
    const rows = this.visibleRegistrations;
    const has = (name: string | null) => !!name && rows.some((r) => r.name === name);
    if (has(this.focusedName)) return this.focusedName;
    if (has(this.selectedName)) return this.selectedName;
    return rows[0]?.name ?? null;
  }

  get selected(): ServiceRegistration | null {
    return this.registrations.find((r) => r.name === this.selectedName) ?? null;
  }

  get selectedHeading(): string {
    const selected = this.selected;
    return selected ? `${selected.name}${selected.minified ? ' (minified)' : ''}` : '';
  }

  get selectedLifetime(): string {
    const selected = this.selected;
    if (!selected) return '';
    const keyKind = this.keyKindOnly ? this.registrationFacts[0].value : null;
    return [lifetimeLabel(selected), stateWord(selected), keyKind, this.containerLabel && `in ${this.containerLabel}`].filter(Boolean).join(' · ');
  }

  get keyKindOnly(): boolean {
    const selected = this.selected;
    return this.registrationFacts.length === 1 && !(selected && this.holdersOf(selected));
  }

  get registrationFacts(): Fact[] {
    const r = this.selected;
    if (!r) return [];
    return facts({ Origin: r.origin === 'app' ? undefined : ORIGIN_WORDS[r.origin].badge, 'Key kind': `${r.keyKind}${r.minified ? ', minified' : ''}`, 'Alias of': r.aliasOf || undefined, Count: r.count || undefined });
  }

  get noClassReason(): string | null {
    return this.selected?.noClass ? noServiceClass(this.selected.name) : null;
  }

  get sourcesTitle(): string {
    return this.noClassReason ?? `Open the ${this.selectedName} class in Sources (Alt+O)`;
  }

  get editorTitle(): string {
    return this.noClassReason ?? this.editor.titleOf(`Open the ${this.selectedName} class`, 'Alt+Shift+O');
  }

  async openSource(): Promise<void> {
    const containerId = this.selectedContainerId;
    const name = this.selectedName;
    if (!containerId || !name) return;
    const result = await this.debugHost.openServiceSource(containerId, name);
    if (result === true) return;
    this.announcer.announce(isHookCallError(result) && result.error === 'no-class' ? noServiceClass(name) : couldNotOpen(`the ${name} class`, result));
  }

  async openInEditor(): Promise<void> {
    const containerId = this.selectedContainerId;
    const name = this.selectedName;
    if (containerId && name) await this.editor.open({ kind: 'service', containerId, name });
  }

  get stateLogTarget(): ConsoleLogTarget | null {
    const containerId = this.selectedContainerId;
    const name = this.selectedName;
    return containerId && name ? { kind: 'service', containerId, name } : null;
  }

  get stateWatchTarget(): WatchTarget | null {
    const { selectedContainerId: container, selectedName: name } = this;
    return container && name ? { id: `service#${container}#${name}`, name } : null;
  }

  get stateLogLabel(): string {
    return `Services › ${this.selectedName ?? ''}`;
  }

  async logService(): Promise<void> {
    const target = this.stateLogTarget;
    if (!target || !this.showStateSection) return;
    const name = this.selectedName!;
    const result = await this.debugHost.logToConsole(target, [], this.stateLogLabel);
    this.announcer.announce(isHookCallError(result) ? couldNot(`log ${name}`, result.error) : `Logged ${name} to console`);
  }

  toggleSection(name: 'registration' | 'usedBy' | 'state'): void {
    this.expandedSections[name] = !this.expandedSections[name];
  }

  get showStateSection(): boolean {
    return this.selected?.instantiated === true;
  }

  get stateNote(): string | null {
    const r = this.selected;
    if (!r || this.showStateSection) return null;
    if (r.lifetime === 'singleton') return 'Not created yet. It is created the first time something resolves it.';
    return STATE_NOTES[r.lifetime] ?? null;
  }

  get stateWatched(): number {
    return countWatched(this.stateProperties);
  }

  get stateCount(): number {
    return this.stateProperties?.length ?? 0;
  }

  // Pulls

  async refresh(): Promise<void> {
    if (!this.loaded && !this.loadingTimer) this.loadingTimer = setTimeout(() => (this.loadingShown = !this.loaded), LOADING_DELAY_MS);
    await this.loadContainers();
    await this.loadRegistrations();
  }

  // A read overtaken by a newer one waits for that one, so callers always go on with the newest list
  loadContainers(): Promise<void> {
    return (this.containersLoad = this.readContainers());
  }

  private async readContainers(): Promise<void> {
    const read = ++this.reads.containers;
    this.busy = true;
    const result = await this.debugHost.listContainers();
    if (read !== this.reads.containers) return this.containersLoad;
    this.busy = false;
    this.loaded = true;
    this.loadingShown = false;
    if (this.loadingTimer) clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
    if (isHookCallError(result)) {
      this.errors.containers = result.error;
      return;
    }
    this.errors.containers = null;
    const previous = this.containers;
    this.containers = result;
    this.reconcileContainer(previous);
  }

  private reconcileContainer(previous: ServiceContainerInfo[]): void {
    const has = (id: string | null) => !!id && this.containers.some((c) => c.containerId === id);
    if (has(this.selectedContainerId)) return;
    const removed = this.selectedContainerId;
    let fallback: string | null = null;
    for (let id = previous.find((c) => c.containerId === removed)?.parentId ?? null; id && !fallback; id = previous.find((c) => c.containerId === id)?.parentId ?? null) {
      if (has(id)) fallback = id;
    }
    const root = this.scopeRoot;
    this.selectedContainerId = fallback ?? (has(root) ? root : null) ?? this.containers[0]?.containerId ?? null;
    if (removed) {
      this.selectedName = null;
      this.registrations = [];
      if (this.selectedContainer) this.announcer.announce(`Container removed, showing ${this.selectedContainer.label}`);
    }
  }

  async loadRegistrations(): Promise<void> {
    const id = this.selectedContainerId;
    if (!id) return;
    const read = ++this.reads.registrations;
    const result = await this.debugHost.listRegistrations(id);
    if (read !== this.reads.registrations || id !== this.selectedContainerId) return;
    if (isHookCallError(result)) {
      this.errors.registrations = result.error;
      return;
    }
    this.errors.registrations = null;
    const before = new Map(this.registrations.map((r) => [r.name, r]));
    this.registrations = listed(result, this.pinnedName);
    const flipped = result.filter((r) => r.lifetime === 'singleton' && r.instantiated && before.get(r.name)?.instantiated === false);
    for (const r of flipped) this.announcer.announce(`${r.name} created`);
    if (this.selectedName && !this.selected) this.selectedName = null;
    void this.loadRegisteredIn();
    if (this.showStateSection) await this.loadState();
    else this.stateProperties = null;
  }

  async loadState(): Promise<void> {
    const id = this.selectedContainerId;
    const name = this.selectedName;
    if (!id || !name) return;
    const read = ++this.reads.state;
    const result = await this.debugHost.getServiceState(id, name);
    if (read !== this.reads.state || id !== this.selectedContainerId || name !== this.selectedName) return;
    if (isHookCallError(result)) {
      this.errors.state = result.error;
      return;
    }
    this.errors.state = null;
    this.stateProperties = keepProperties(this.stateProperties, result);
    await this.readExpandedAgain(this.stateProperties);
  }

  // Each read replaces the page values behind the debug ids, so open rows read their children again
  private async readExpandedAgain(rows: Property[]): Promise<void> {
    for (const row of rows) {
      if (!row.isExpanded || row.debugId === undefined) continue;
      const expanded = await this.debugHost.getExpandedValue(row.debugId);
      if (!expanded) continue;
      row.expandedValue = { ...expanded, properties: keepProperties(row.expandedValue?.properties, expanded.properties) };
      await this.readExpandedAgain(row.expandedValue.properties);
    }
  }

  private async poll(): Promise<void> {
    if (!this.isVisible || this.pollPending) return;
    this.pollPending = true;
    // An empty container list is read again, so a first read that came too early does not stick
    // A read that never answers ends the poll after the call timeout, so the next poll reads again
    await withinTimeout(this.containers.length ? this.loadRegistrations() : this.refresh(), POLL_TIMEOUT_MS).finally(() => { this.pollPending = false; });
  }

  private async editState(name: string, value: unknown): Promise<SetPropertyResult> {
    const id = this.selectedContainerId;
    const service = this.selectedName;
    if (!id || !service) return { error: 'No service selected' };
    const result = await this.debugHost.setServiceProperty(id, service, name, value);
    void this.loadRegistrations();
    return result;
  }

  // Selection

  selectContainer(id: string): void {
    const root = this.scopeRoot;
    if (root && this.appOf(id) !== root) this.shell?.showAllApps?.();
    if (id === this.selectedContainerId) return;
    this.selectedContainerId = id;
    this.pinnedName = null;
    this.selectedName = null;
    this.focusedName = null;
    this.registrations = [];
    this.stateProperties = null;
    this.errors.registrations = this.errors.state = null;
    void this.loadRegistrations();
  }

  selectService(name: string, held = false): void {
    this.selectedName = name;
    this.focusedName = name;
    this.stateProperties = null;
    this.errors.state = null;
    this.registeredIn = null;
    this.usedBy = this.errors.usedBy = null;
    this.loads.run(() => {
      void this.loadRegisteredIn();
      void this.loadUsedBy();
      if (this.showStateSection) void this.loadState();
    }, held);
  }

  get usedByEmpty(): boolean {
    return this.usedBy?.length === 0;
  }

  get usedByShown(): boolean {
    return !!this.usedBy?.length || !!this.errors.usedBy;
  }

  // Read once per selected registration: walking every component on each refresh would cost the page too much
  async loadUsedBy(): Promise<void> {
    const id = this.selectedContainerId;
    const name = this.selectedName;
    this.usedBy = this.errors.usedBy = null;
    this.usedByRows = [];
    this.usedByMore = 0;
    if (!id || !name) return;
    const result = await this.debugHost.getRegistrationConsumers(id, name);
    if (id !== this.selectedContainerId || name !== this.selectedName) return;
    if (isHookCallError(result)) this.errors.usedBy = result.error;
    else {
      const groups = groupConsumers(result);
      this.usedByRows = groups.slice(0, USED_BY_CAP);
      this.usedByMore = groups.length - this.usedByRows.length;
      this.usedBy = result;
    }
  }

  selectComponent(componentId: string): void {
    this.shell?.selectComponent?.(componentId);
  }

  /** Entry point for "Show container": selects and focuses the container row, keeping the filters. */
  async showContainer(lookup: ContainerLookup, componentName?: string): Promise<void> {
    if (!this.containers.some((c) => c.containerId === lookup.containerId)) await this.loadContainers();
    this.selectContainer(lookup.containerId);
    this.treeView?.reveal(lookup.containerId);
    this.treeView?.focusLater(lookup.containerId);
    if (!lookup.own && componentName) this.announcer.announce(`${componentName} has no own registrations, showing ${this.containerLabel}`);
  }

  /** Entry point for "Show in Services": selects the registration in the nearest container, from the component's up, that has it. */
  async showRegistration(lookup: ContainerLookup, key: string, componentName?: string): Promise<void> {
    if (!this.containers.some((c) => c.containerId === lookup.containerId)) await this.loadContainers();
    let id: string | null = lookup.fromRoot ? this.appOf(lookup.containerId) ?? lookup.containerId : lookup.containerId;
    let found: ServiceRegistration | undefined;
    let rows: ServiceRegistration[] = [];
    while (id && !found) {
      const result = await this.debugHost.listRegistrations(id);
      rows = isHookCallError(result) ? [] : listed(result, key);
      found = rows.find((r) => r.name === key);
      if (!found) id = this.containers.find((c) => c.containerId === id)?.parentId ?? null;
    }
    if (!id || !found) {
      // A local resource of a component with no listed container sits in that unlisted container, so the fallback names the component
      const unlistedResource = !lookup.own && !!componentName && key.startsWith('au:resource:');
      await this.showContainer(lookup, unlistedResource ? componentName : undefined);
      if (!unlistedResource) this.announcer.announce(`${key} is not registered in this container or its parents.`);
      return;
    }
    this.selectContainer(id);
    this.pinnedName = found.origin === 'resource' ? key : null;
    this.registrations = listed(rows, this.pinnedName);
    this.treeView?.reveal(id);
    if (found.origin !== 'resource' && !this.filters[found.origin]) this.toggleFilter(found.origin);
    if (found.origin !== 'resource' && !this.matcher.test(key)) this.filterText = this.query = '';
    this.selectService(key);
    this.focusOption(key);
  }

  // Filters

  toggleFilter(origin: ListedOrigin): void {
    this.filters = { ...this.filters, [origin]: !this.filters[origin] };
    writePref(PREF_SERVICES_FILTERS, JSON.stringify(this.filters));
  }

  showFramework(): void {
    if (!this.filters.framework) this.toggleFilter('framework');
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('services'), String(this.regex));
  }

  filterTextChanged(): void {
    this.typing.run(this.filterText);
  }

  focusList(first: boolean): void {
    this.focusOption(first ? (this.visibleRegistrations[0]?.name ?? null) : this.tabStopName);
  }

  // Keyboard

  onListKeydown(event: KeyboardEvent): boolean {
    const rows = this.visibleRegistrations;
    const at = rows.findIndex((r) => r.name === this.tabStopName);
    const select = (name: string, held: boolean): void => {
      this.selectService(name, held);
      this.focusOption(name);
    };
    const used = !listKeydown(event, {
      count: rows.length,
      at,
      select: (index, held) => select(rows[index].name, held),
      detail: () => this.detail,
    });
    if (used) return false;
    if (event.key.length !== 1 || event.ctrlKey || event.metaKey || event.altKey) return true;
    const target = this.typeAhead(event.key, rows, at);
    if (target) select(target, false);
    event.preventDefault();
    return false;
  }

  private typeAhead(key: string, rows: ServiceRow[], at: number): string | undefined {
    this.typed += key.toLowerCase();
    if (this.typedTimer) clearTimeout(this.typedTimer);
    this.typedTimer = setTimeout(() => {
      this.typed = '';
      this.typedTimer = null;
    }, TYPE_AHEAD_RESET_MS);
    const ordered = [...rows.slice(at + 1), ...rows.slice(0, at + 1)];
    return ordered.find((r) => r.name.toLowerCase().startsWith(this.typed))?.name;
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => this.focusOption(this.selectedName));
  }

  private focusOption(name: string | null): void {
    if (!name) return;
    this.focusedName = name;
    queueTask(() => this.list?.querySelector<HTMLElement>(`[id="${domIdOf(name)}"]`)?.focus());
  }
}
