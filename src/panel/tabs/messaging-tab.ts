import { observable, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from './navigation-retry';
import type { TreeBadge, TreeItem, TreeView } from '../../sidebar/components/tree-view';
import {
  ConsoleLogTarget,
  HookEvent,
  MessagingApp,
  MessagingChannel,
  MessagingGroup,
  MessagingListener,
  MessagingListeners,
  MessagingName,
  MessagingPart,
  MessagingSnapshot,
  PANEL_VISIBILITY_EVENT,
  PanelVisibilityDetail,
  RouterNavigationEvent,
  isHookCallError,
} from '../../shared/types';

export const LOADING_DELAY_MS = 300;
export const NAVIGATION_COALESCE_MS = 250;
export const PREF_MESSAGING_FRAMEWORK = 'au-devtools.messaging.framework';
const NAVIGATION_END = 'au:router:navigation-end';
const NO_ROW = 'Select a subscriber';
const GROWTH_TITLE = 'More than in the previous snapshot. Growth on a first visit to a route is normal; only growth on every repeated visit suggests a leak.';
const TYPE_TITLE = 'Class name in this build (may be minified)';
const UNAVAILABLE = 'Not available in this Aurelia version.';

export interface MessagingShell {
  aureliaVersion: number | null;
  activeTab?: string;
  messagingTab?: MessagingTab | null;
  onNavigationEvents(listener: (events: HookEvent<RouterNavigationEvent>[]) => void): () => void;
  onPageNavigated(listener: () => void): () => void;
  selectComponent(componentId: string): void;
}

interface NameEntry {
  id: string;
  appIndex: number;
  group: MessagingGroup;
  name: string;
  label: string;
  count: number;
  opaque: boolean;
}

export interface ListenerRow {
  index: number;
  domId: string;
  label: string;
  ariaLabel: string;
  kind: string;
  owner: string;
  keyshortcuts: string | null;
  listener: MessagingListener;
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;
const unitOf = (group: MessagingGroup) => (group === 'signal' ? 'listener' : 'subscriber');
const nameId = (appIndex: number, group: MessagingGroup, name: string) => `${appIndex}:${group}:${name}`;
const listOf = <T>(part: MessagingPart<T>): T[] => (Array.isArray(part) ? part : []);

export class MessagingTab {
  shell: MessagingShell | null = null;
  snapshot: MessagingSnapshot | null = null;
  snapshotError: string | null = null;
  unsupportedByHook = false;
  loadingShown = false;
  busy = false;
  showFramework = readPref(PREF_MESSAGING_FRAMEWORK, parseBoolean, true);
  @observable filterText = '';
  filter = '';
  selectedId: string | null = null;
  selectedKey: { appIndex: number; group: MessagingGroup; name: string } | null = null;
  listeners: MessagingListeners | null = null;
  listenerError: string | null = null;
  rowIndex: number | null = null;
  growth: Record<string, number> = {};
  menuOpen = false;

  root: HTMLElement | null = null;
  treeView: TreeView | null = null;
  filterInput: HTMLInputElement | null = null;
  list: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private panelVisible = true;
  private counts = new Map<string, number>();
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  private navigationTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retriesLeft = 0;
  private unsubscribers: Array<() => void> = [];
  private readonly onVisibility = (event: Event) => {
    this.panelVisible = (event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false;
    this.syncVisibility();
  };

  readonly onSelect = (id: string) => this.select(id);
  readonly onOpen = (id: string) => {
    if (!this.entries.has(id)) return;
    void this.select(id).then(() => this.focusFirstListener());
  };

  // Window capture so the keys work with focus anywhere in the visible tab and never reach the DevTools keyboard forwarder on document
  private readonly onShortcut = (event: KeyboardEvent) => {
    if (this.root?.closest('[hidden]') || !this.isVisible || this.unsupported) return;
    const mod = event.ctrlKey || event.metaKey;
    const alt = event.altKey && !mod && !event.shiftKey;
    if (mod && !event.altKey && !event.shiftKey && event.code === 'KeyF') this.focusFilter();
    else if (alt && event.code === 'KeyO' && this.canOpenSource) void this.openSource();
    else if (alt && event.code === 'KeyC' && this.canSelectComponent) void this.selectOwner();
    else if (alt && event.code === 'KeyL' && this.canLog) void this.log();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  activate(shell: MessagingShell): void {
    this.shell = shell;
    shell.messagingTab = this;
  }

  attaching(): void {
    const shell = this.shell;
    if (shell) {
      this.unsubscribers.push(
        shell.onNavigationEvents((events) => this.onNavigation(events)),
        shell.onPageNavigated(() => this.onPageNavigated()),
      );
    }
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.addEventListener('keydown', this.onShortcut, true);
    this.syncVisibility();
  }

  detaching(): void {
    this.unsubscribers.forEach((stop) => stop());
    this.unsubscribers = [];
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.removeEventListener('keydown', this.onShortcut, true);
    for (const timer of [this.loadingTimer, this.navigationTimer, this.retryTimer]) if (timer) clearTimeout(timer);
    this.loadingTimer = this.navigationTimer = this.retryTimer = null;
    if (this.shell?.messagingTab === this) this.shell.messagingTab = null;
  }

  // Visibility: the panel must be shown and the Messaging tab active

  get isVisible(): boolean {
    const active = this.shell?.activeTab;
    return this.panelVisible && (active === undefined || active === 'messaging');
  }

  /** Called by the panel when the active tab changes. */
  onTabActive(): void {
    this.syncVisibility();
  }

  private syncVisibility(): void {
    if (this.isVisible && !this.unsupported) void this.refresh();
    else this.clearTimers();
  }

  private clearTimers(): void {
    for (const timer of [this.navigationTimer, this.retryTimer]) if (timer) clearTimeout(timer);
    this.navigationTimer = this.retryTimer = null;
  }

  // The new page answers only once it has loaded and its app has started, so retry until then
  private onPageNavigated(): void {
    this.retriesLeft = NAVIGATION_RETRIES;
    this.syncVisibility();
  }

  private onNavigation(events: HookEvent<RouterNavigationEvent>[]): void {
    if (!this.isVisible || this.navigationTimer || !events.some((event) => event.payload?.channel === NAVIGATION_END)) return;
    this.navigationTimer = setTimeout(() => {
      this.navigationTimer = null;
      void this.refresh();
    }, NAVIGATION_COALESCE_MS);
  }

  // Derived view state

  get unsupported(): boolean {
    return this.shell?.aureliaVersion === 1 || this.unsupportedByHook;
  }

  get apps(): MessagingApp[] {
    return this.snapshot?.apps ?? [];
  }

  get entries(): Map<string, NameEntry> {
    const entries = new Map<string, NameEntry>();
    const add = (appIndex: number, group: MessagingGroup, item: MessagingName, opaque = false) => {
      const id = nameId(appIndex, group, item.name);
      entries.set(id, { id, appIndex, group, name: item.name, label: group === 'type' ? `class ${item.name}` : item.name, count: item.count, opaque });
    };
    for (const app of this.apps) {
      listOf(app.channels).forEach((c) => add(app.appIndex, 'channel', c, c.opaque));
      listOf(app.types).forEach((t) => add(app.appIndex, 'type', t));
      listOf(app.signals).forEach((s) => add(app.appIndex, 'signal', s));
    }
    return entries;
  }

  get treeItems(): TreeItem[] {
    const growth = this.growth;
    const nameItem = (appIndex: number, group: MessagingGroup, item: MessagingName): TreeItem => {
      const id = nameId(appIndex, group, item.name);
      const disposed = group !== 'signal' && item.count === 0;
      const badges: TreeBadge[] = [{ text: String(item.count), word: plural(item.count, unitOf(group)) + (disposed ? ', disposed' : ''), count: true, className: 'messaging-count' }];
      if (growth[id]) badges.push({ text: `+${growth[id]}`, word: `${growth[id]} more than the previous snapshot`, count: true, className: 'messaging-growth', title: GROWTH_TITLE });
      return {
        id,
        label: group === 'type' ? `class ${item.name}` : item.name,
        badges,
        children: [],
        className: disposed ? 'messaging-muted' : undefined,
        title: group === 'type' ? TYPE_TITLE : undefined,
        keyshortcuts: 'Alt+Enter',
        highlightId: null,
      };
    };
    const group = (id: string, label: string, children: TreeItem[], extra: Partial<TreeItem> = {}): TreeItem => ({ id, label, children, highlightId: null, ...extra });
    const groupsOf = (app: MessagingApp): TreeItem[] => {
      const n = app.appIndex;
      const channels = listOf<MessagingChannel>(app.channels);
      const groups = [
        group(`${n}:channels`, 'Channels', channels.filter((c) => !c.framework).map((c) => nameItem(n, 'channel', c)), { title: 'Root container only' }),
        group(`${n}:types`, 'Message types', listOf(app.types).map((t) => nameItem(n, 'type', t))),
      ];
      if (this.showFramework) groups.push(group(`${n}:framework`, 'Framework channels', channels.filter((c) => c.framework).map((c) => nameItem(n, 'channel', c)), { collapsed: true }));
      groups.push(group(`${n}:signals`, 'Signals', listOf(app.signals).map((s) => nameItem(n, 'signal', s))));
      return groups;
    };
    const apps = this.apps;
    if (apps.length === 1) return groupsOf(apps[0]);
    return apps.map((app, i) => group(`app:${app.appIndex}`, `App ${i + 1}`, groupsOf(app)));
  }

  get emptyMessages(): string[] {
    if (this.filter) return [];
    const multi = this.apps.length > 1;
    return this.apps.flatMap((app, i) => {
      const prefix = multi ? `App ${i + 1}: ` : '';
      const lines: string[] = [];
      const part = (value: MessagingPart<unknown>, title: string, empty: string | null) => {
        if (value === 'unavailable') lines.push(`${title}: ${UNAVAILABLE}`);
        else if (isHookCallError(value)) lines.push(`${title} could not be read: ${value.error}`);
        else if (Array.isArray(value) && !value.length && empty) lines.push(empty);
      };
      if (app.channels === null) lines.push('No event aggregator. Nothing in this app has resolved IEventAggregator.');
      else {
        const appChannels = Array.isArray(app.channels) ? app.channels.filter((c) => !c.framework) : app.channels;
        part(appChannels, 'Channels', 'No channels. Nothing has called ea.subscribe yet.');
        part(app.types, 'Message types', 'No message types. Nothing has subscribed with a message class yet.');
      }
      if (app.signals === null) lines.push('No signals. ISignaler is created by the first & signal binding.');
      else part(app.signals, 'Signals', 'No signals. ISignaler is created by the first & signal binding.');
      return lines.map((line) => prefix + line);
    });
  }

  get noMatches(): boolean {
    const query = this.filter.toLowerCase();
    if (!query || !this.snapshot) return false;
    return ![...this.entries.values()].some((entry) => entry.label.toLowerCase().includes(query) && (this.showFramework || !this.isFrameworkEntry(entry)));
  }

  private isFrameworkEntry(entry: NameEntry): boolean {
    const app = this.apps.find((a) => a.appIndex === entry.appIndex);
    return entry.group === 'channel' && !!listOf<MessagingChannel>(app?.channels ?? null).find((c) => c.name === entry.name)?.framework;
  }

  get noMatchText(): string {
    return `No channels or signals match "${this.filter}".`;
  }

  get showFirstError(): boolean {
    return !!this.snapshotError;
  }

  get selected(): NameEntry | null {
    return this.selectedId ? this.entries.get(this.selectedId) ?? null : null;
  }

  get selectedGone(): boolean {
    return !!this.selectedKey && !!this.snapshot && !this.selected;
  }

  get goneText(): string {
    return `${this.selectedKey?.name ?? ''} is no longer subscribed.`;
  }

  get showDetail(): boolean {
    return !!this.selected;
  }

  get selectedTitle(): string {
    return this.selected?.label ?? '';
  }

  get selectedSummary(): string {
    const entry = this.selected;
    if (!entry) return '';
    const kind = entry.group === 'type' ? 'message type' : entry.group;
    return `${kind} · ${plural(entry.count, unitOf(entry.group))}`;
  }

  get isOpaque(): boolean {
    return !!this.selected?.opaque;
  }

  get opaqueText(): string {
    return `${plural(this.selected?.count ?? 0, 'subscriber')} through the router's event wrapper. They cannot be named, and Open in Sources would show router code.`;
  }

  get isSignal(): boolean {
    return this.selected?.group === 'signal';
  }

  get listLabel(): string {
    const entry = this.selected;
    return entry ? `${entry.group === 'signal' ? 'Listeners' : 'Subscribers'} of ${entry.name}` : '';
  }

  get listenerRows(): ListenerRow[] {
    const signal = this.isSignal;
    return (this.listeners?.rows ?? []).map((listener, index) => {
      const owner = listener.ownerName ? `<${listener.ownerName}>` : '';
      const primary = signal ? !!listener.ownerId : true;
      return {
        index,
        domId: `messaging-listener-${index}`,
        label: listener.label,
        ariaLabel: [listener.label, listener.bound ? 'bound' : '', listener.kind ?? '', owner].filter(Boolean).join(', '),
        kind: listener.kind ?? '',
        owner,
        keyshortcuts: primary ? 'Alt+Enter' : null,
        listener,
      };
    });
  }

  get noListeners(): boolean {
    return !!this.listeners && !this.listeners.opaque && this.listeners.rows.length === 0;
  }

  get selectedRow(): ListenerRow | null {
    return this.rowIndex === null ? null : this.listenerRows[this.rowIndex] ?? null;
  }

  get tabStopIndex(): number {
    return this.rowIndex ?? 0;
  }

  get canOpenSource(): boolean {
    return !!this.selectedRow && !this.isSignal && !this.isOpaque;
  }

  get canSelectComponent(): boolean {
    return !!this.selectedRow?.listener.ownerId;
  }

  get canLog(): boolean {
    return !!this.selectedRow && !this.isOpaque;
  }

  get rowReason(): string | null {
    if (this.selectedRow) return null;
    return this.isSignal ? 'Select a listener' : NO_ROW;
  }

  get openTitle(): string {
    return this.rowReason ?? 'Open in Sources (Alt+O)';
  }

  get openLabel(): string {
    return this.selectedRow ? `Open ${this.selectedRow.label} in Sources` : 'Open in Sources';
  }

  get selectTitle(): string {
    if (this.rowReason) return this.rowReason;
    return this.canSelectComponent ? 'Select component (Alt+C)' : 'This listener has no component';
  }

  get selectLabel(): string {
    const name = this.selectedRow?.listener.ownerName;
    return name ? `Select ${name} in Components` : 'Select component';
  }

  get logTitle(): string {
    return this.rowReason ?? 'Log to console (Alt+L)';
  }

  get logLabel(): string {
    return this.selectedRow ? `Log ${this.selectedRow.label} to console` : 'Log to console';
  }

  get dispatchLabel(): string {
    return `Dispatch signal ${this.selected?.name ?? ''}`;
  }

  get chipLabel(): string {
    return 'Show framework channels';
  }

  // Snapshot pulls

  async refresh(): Promise<void> {
    if (this.unsupported) return;
    this.clearTimers();
    this.busy = true;
    if (!this.snapshot && !this.loadingTimer) this.loadingTimer = setTimeout(() => (this.loadingShown = true), LOADING_DELAY_MS);
    const result = await this.debugHost.getMessagingSnapshot();
    this.busy = false;
    if (this.loadingTimer) clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
    this.loadingShown = false;
    const answered = isHookCallError(result) ? result.error === 'unsupported' : result.apps.length > 0;
    if (!answered && this.retriesLeft > 0) {
      this.retriesLeft--;
      this.retryTimer = setTimeout(() => void this.refresh(), NAVIGATION_RETRY_MS);
      return;
    }
    this.retriesLeft = 0;
    if (isHookCallError(result)) {
      if (result.error === 'unsupported') this.unsupportedByHook = true;
      else this.snapshotError = result.error;
      return;
    }
    this.snapshotError = null;
    this.applySnapshot(result);
    if (this.selected) await this.loadListeners();
    else this.listeners = null;
  }

  private applySnapshot(snapshot: MessagingSnapshot): void {
    const counts = new Map<string, number>();
    const growth: Record<string, number> = {};
    this.snapshot = snapshot;
    for (const entry of this.entries.values()) {
      counts.set(entry.id, entry.count);
      const before = this.counts.get(entry.id);
      if (before !== undefined && entry.count > before) growth[entry.id] = entry.count - before;
    }
    this.counts = counts;
    this.growth = growth;
  }

  // Selection

  async select(id: string): Promise<void> {
    const entry = this.entries.get(id);
    if (!entry) return;
    this.selectedId = id;
    this.selectedKey = { appIndex: entry.appIndex, group: entry.group, name: entry.name };
    this.rowIndex = null;
    this.listeners = null;
    this.menuOpen = false;
    await this.loadListeners();
  }

  async loadListeners(): Promise<void> {
    const key = this.selectedKey;
    if (!key) return;
    const result = await this.debugHost.getMessagingListeners(key.appIndex, key.group, key.name);
    if (this.selectedKey !== key) return;
    if (isHookCallError(result)) {
      this.listenerError = result.error;
      this.listeners = null;
      return;
    }
    this.listenerError = null;
    this.listeners = result;
    if (this.rowIndex !== null && this.rowIndex >= result.rows.length) this.rowIndex = null;
  }

  selectRow(index: number): void {
    this.rowIndex = index;
  }

  private focusFirstListener(): void {
    if (!this.listenerRows.length) return;
    this.rowIndex ??= 0;
    queueTask(() => this.list?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')?.focus());
  }

  runPrimary(index: number): void {
    this.rowIndex = index;
    if (this.isSignal) {
      if (this.canSelectComponent) void this.selectOwner();
    } else if (this.canOpenSource) void this.openSource();
  }

  onListKeydown(event: KeyboardEvent): boolean {
    const last = this.listenerRows.length - 1;
    const at = this.rowIndex ?? 0;
    const moves: Record<string, number> = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: last };
    if (event.key in moves && last >= 0) {
      this.rowIndex = Math.max(0, Math.min(last, moves[event.key]));
      queueTask(() => this.list?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')?.focus());
    } else if (event.key === 'Enter' && event.altKey) {
      this.runPrimary(at);
      event.stopPropagation();
    }
    else if (event.key === 'Enter' || event.key === ' ') this.rowIndex = at;
    else return true;
    event.preventDefault();
    return false;
  }

  // Actions

  async openSource(): Promise<void> {
    const key = this.selectedKey;
    const row = this.selectedRow;
    if (!key || !row || !this.canOpenSource) return;
    this.menuOpen = false;
    const result = await this.debugHost.openMessagingSource(key.appIndex, key.group, key.name, row.index);
    if (result === true) return;
    if (isHookCallError(result) && result.error === 'DevTools not available') this.announcer.announce('Open in Sources needs DevTools');
    else {
      this.announcer.announce(`Could not open ${row.label} in Sources`);
      void this.loadListeners();
    }
  }

  async selectOwner(): Promise<void> {
    const ownerId = this.selectedRow?.listener.ownerId;
    if (!ownerId) return;
    this.menuOpen = false;
    await this.loadListeners();
    if (!this.listeners?.rows.some((row) => row.ownerId === ownerId)) {
      this.announcer.announce('Component was detached');
      return;
    }
    this.shell?.selectComponent(ownerId);
  }

  async log(): Promise<void> {
    const key = this.selectedKey;
    const row = this.selectedRow;
    if (!key || !row || !this.canLog) return;
    this.menuOpen = false;
    const target: ConsoleLogTarget = { kind: 'listener', appIndex: key.appIndex, group: key.group, name: key.name, index: row.index };
    const result = await this.debugHost.logToConsole(target, [], `${key.name} ${row.label}`);
    if (isHookCallError(result)) this.announcer.announce(`Could not log ${row.label}: ${result.error}`);
    else if (!result.found) {
      this.announcer.announce(`${row.label} is no longer subscribed`);
      void this.loadListeners();
    } else this.announcer.announce(`Logged ${row.label} to the console`);
  }

  async dispatch(): Promise<void> {
    const key = this.selectedKey;
    if (!key || key.group !== 'signal') return;
    const result = await this.debugHost.dispatchSignal(key.appIndex, key.name);
    this.announcer.announce(isHookCallError(result) ? `Could not dispatch ${key.name}: ${result.error}` : `Dispatched ${key.name}`);
  }

  toggleMenu(): void {
    this.menuOpen = !this.menuOpen;
  }

  // Toolbar

  toggleFramework(): void {
    this.showFramework = !this.showFramework;
    writePref(PREF_MESSAGING_FRAMEWORK, String(this.showFramework));
  }

  filterTextChanged(): void {
    this.applyFilter();
  }

  applyFilter(): void {
    this.filter = this.filterText.trim();
    if (this.noMatches) this.announcer.announce(this.noMatchText);
  }

  clearFilter(): void {
    this.filterText = '';
    this.applyFilter();
  }

  focusFilter(): void {
    queueTask(() => {
      this.filterInput?.focus();
      this.filterInput?.select();
    });
  }

  private focusTree(): void {
    this.treeView?.focusRow(this.treeView.tabbableId);
  }

  onFilterKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Escape' && this.filterText) this.clearFilter();
    else if (event.key === 'Escape' || event.key === 'ArrowDown') this.focusTree();
    else return true;
    event.preventDefault();
    return false;
  }

  /** Cross-tab entry point from the Timeline: filter to one channel, select and focus it. */
  async showChannel(name: string): Promise<void> {
    this.filterText = name;
    this.applyFilter();
    if (!this.snapshot) await this.refresh();
    const entry = [...this.entries.values()].find((e) => e.name === name || e.label === name);
    if (!entry) {
      this.applyFilter();
      return;
    }
    if (this.isFrameworkEntry(entry) && !this.showFramework) this.toggleFramework();
    await this.select(entry.id);
    this.treeView?.reveal(entry.id);
    this.treeView?.focusLater(entry.id);
  }
}
