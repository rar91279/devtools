import { ICustomElementViewModel, computed, observable, queueTask } from 'aurelia';
import type { StatusItem, StatusSource } from './status';
import { DevtoolsShell, type PickedElementInfo } from '../sidebar/devtools-shell';
import {
  DEFAULT_TIMELINE_BUFFER,
  PREF_FIRST_RUN_HINT,
  PREF_PANEL_TAB,
  PREF_TIMELINE_BUFFER,
  clampBufferSize,
  parseBoolean,
  parseBufferSize,
  readPref,
  writePref,
} from '../sidebar/preferences';
import { SHORTCUTS_FOCUS, type SettingKey, type SettingValue } from '../sidebar/components/settings-page';
import { SHORTCUTS } from '../shared/shortcuts';
import type { PaletteEntry } from './command-palette';
import { type AppSummary, ContainerLookup, HookEvent, InspectedFrame, OPEN_REQUEST_EVENT, OPEN_REQUEST_KEY, OpenPanelMessage, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail, ProfileSnapshotV3, type SavedProfile, type HookCallError, type PluginInfo, type TimelineRow, isHookCallError } from '../shared/types';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from './tabs/navigation-retry';
import { ComponentsTab } from './tabs/components-tab';
import { OverviewTab, TREE_COALESCE_MS, appCards, type AppCard } from './tabs/overview-tab';
import { focusLeavesMenu, menuButtonKeydown, menuKeydown } from '../sidebar/components/property-list';
import { frameKey, splitFrameKey } from '../shared/frame-key';
import { TimelineTab } from './tabs/timeline-tab';
import { ProfilerTab, type OpenedProfile } from './tabs/profiler-tab';
import { readProfileFile } from './profile-file';
import { noticeHeading } from '../sidebar/components/state-notice';
import { MemoryTab } from './tabs/memory-tab';
import { RouterTab, type NavigationTarget } from './tabs/router-tab';
import { ServicesTab, servicesOf, type PendingContainer } from './tabs/services-tab';
import { ResourcesTab } from './tabs/resources-tab';
import { StoreTab } from './tabs/store-tab';
import { MessagingTab } from './tabs/messaging-tab';
import { PluginsTab } from './tabs/plugins-tab';
import { I18nTab } from './tabs/i18n-tab';
import { ValidationTab } from './tabs/validation-tab';
import { ProblemsTab } from './tabs/problems-tab';
import { ProblemLog } from './problem-log';
import { couldNot } from '../shared/sentences';

export interface PanelTab {
  id: string;
  label: string;
  component: unknown;
  title: string;
  recording?: boolean;
  group?: string;
  icon?: string;
}

export const PANEL_TABS: PanelTab[] = [
  { id: 'overview', group: 'overview', label: 'Overview', icon: 'images/48.png', title: 'Overview: each Aurelia app on this page with its route, store and components, and what the page is doing', component: OverviewTab },
  { id: 'components', group: 'inspect', label: 'Components', title: "Components: the component tree and the selected component's state", component: ComponentsTab },
  { id: 'services', group: 'inspect', label: 'Services', title: 'Services: DI registrations per container, with their lifetime and state', component: ServicesTab },
  { id: 'resources', group: 'inspect', label: 'Resources', title: 'Resources: the custom elements, attributes, value converters and binding behaviors the app registered', component: ResourcesTab },
  { id: 'timeline', group: 'performance', label: 'Timeline', title: 'Timeline: DOM events, messages, navigations, errors and warnings over time', component: TimelineTab },
  { id: 'messaging', group: 'performance', label: 'Messaging', title: 'Messaging: event aggregator messages and their subscribers', component: MessagingTab },
  { id: 'profiler', group: 'performance', label: 'Profiler', title: 'Profiler: how long components take to activate, deactivate and update while recording', component: ProfilerTab },
  { id: 'memory', group: 'performance', label: 'Memory', title: 'Memory: exact counts of components, bindings, DOM nodes and listeners, snapshot by snapshot', component: MemoryTab },
  { id: 'router', group: 'app', label: 'Router', title: 'Router: the current route, the route table and the navigation history', component: RouterTab },
  { id: 'store', group: 'app', label: 'Store', title: 'Store: state and dispatched actions of @aurelia/state and aurelia-store stores, with time travel', component: StoreTab },
  { id: 'i18n', group: 'app', label: 'i18n', title: 'i18n: the message catalog per locale, missing translations and the i18n configuration', component: I18nTab },
  { id: 'validation', group: 'app', label: 'Validation', title: 'Validation: validation controllers, their rules, fields and errors', component: ValidationTab },
  { id: 'plugins', group: 'plugins', label: 'Plugins', title: 'Plugins: panels added by Aurelia plugins and by this app', component: PluginsTab },
  { id: 'problems', group: 'problems', label: 'Problems', title: 'Problems: errors, warnings and unregistered elements of this page', component: ProblemsTab },
];

/** After the tabs' 150 ms filter debounce, so the count is the settled one */
export const MATCH_ANNOUNCE_MS = 300;

/** Most apps have a router and a store, so those two stay listed until the app list says otherwise; few have plugin panels */
const OPTIONAL_TABS: Array<{ id: string; label: string; thing: string; flag: 'hasPluginPanels' | 'hasRouter' | 'hasStore' | 'hasI18n' | 'hasValidation' | 'hasProblems'; whileUnknown: boolean }> = [
  { id: 'plugins', label: 'Plugins', thing: 'plugin panels', flag: 'hasPluginPanels', whileUnknown: false },
  { id: 'router', label: 'Router', thing: 'router', flag: 'hasRouter', whileUnknown: true },
  { id: 'store', label: 'Store', thing: 'store', flag: 'hasStore', whileUnknown: true },
  { id: 'i18n', label: 'i18n', thing: 'i18n', flag: 'hasI18n', whileUnknown: false },
  { id: 'validation', label: 'Validation', thing: 'validation', flag: 'hasValidation', whileUnknown: false },
  { id: 'problems', label: 'Problems', thing: 'problems', flag: 'hasProblems', whileUnknown: false },
];

export interface AppMenuItem {
  index: number | null;
  name: string;
  facts: string;
}

/** Reads after a reload, one per detection poll of 2 s, before a page that does not answer counts as such */
const STALE_TRIES = 5;
const ALL_APPS = 'Components, Services and Messaging show every app.';

const parseTab = (raw: string): string | undefined => (PANEL_TABS.some((tab) => tab.id === raw) ? raw : undefined);
// Physical keys, so de-DE (Ü and +) works; Ctrl+[ / Ctrl+] stay with DevTools panel switching
const CYCLE_CODES: Record<string, number> = { BracketLeft: -1, BracketRight: 1 };
const MODIFIER_KEYS = new Set(['Alt', 'AltGraph', 'Control', 'Meta', 'Shift']);
const isTextField = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
const isPaletteKey = (event: KeyboardEvent) => (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'k';

export class PanelApp extends DevtoolsShell implements ICustomElementViewModel {
  tabs: PanelTab[] = PANEL_TABS.map((tab) => ({ ...tab }));
  @observable activeTab = readPref(PREF_PANEL_TAB, parseTab, 'overview');
  componentsTab: ComponentsTab | null = null;
  overviewTab: OverviewTab | null = null;
  pendingComponentId: string | null = null;
  pendingSearch: string | null = null;
  servicesTab: ServicesTab | null = null;
  resourcesTab: ResourcesTab | null = null;
  routerTab: RouterTab | null = null;
  messagingTab: MessagingTab | null = null;
  pluginsTab: PluginsTab | null = null;
  i18nTab: I18nTab | null = null;
  validationTab: ValidationTab | null = null;
  storeTab: StoreTab | null = null;
  pendingContainer: PendingContainer | null = null;
  /** The Overview's one-line hint until the picker or the palette is first used, or it is dismissed */
  firstRunHint = readPref(PREF_FIRST_RUN_HINT, parseBoolean, true);
  timelineBufferSize = readPref(PREF_TIMELINE_BUFFER, parseBufferSize, DEFAULT_TIMELINE_BUFFER);
  timelineTab: Pick<TimelineTab, 'recording' | 'loaded' | 'toggleRecording' | 'onBufferSizeChanged' | 'showMoment' | 'hasRowNear' | 'showRow' | 'errorRowId' | 'onTabActive' | 'syncPluginRows'> | null = null;
  profilerTab: { toggleRecording(): Promise<void>; readRecordingEnd(): Promise<void>; profile: ProfileSnapshotV3 | null; recording: boolean; pageProfile: SavedProfile | null; showMoment(t: number, navigation: boolean): void; showStartup(name: string, componentId: string, saved: SavedProfile): void } | null = null;
  readonly problems = new ProblemLog(this.debugHost);
  private unknownTimer: ReturnType<typeof setTimeout> | null = null;
  private dialogsTimer: ReturnType<typeof setTimeout> | null = null;
  private frameTimer: ReturnType<typeof setTimeout> | null = null;
  /** Reads of the frame list left for a reloaded frame to start its app */
  private frameRetries = 0;
  /** Checks in a row that no document of the frame answered */
  private frameMisses = 0;
  private frameReloads = 0;
  /** The elements of a page are rendered after its first read */
  private treePending = true;
  frames: InspectedFrame[] = [];
  /** The frame of the selected component, where every tab but Components reads; null for the top frame */
  selectedFrame: string | null = null;
  /** A saved profile is shown while no app is detected: only the Profiler tab */
  fileOnly = false;
  openedProfile: OpenedProfile | null = null;
  private visible = true;
  private matchTimer: ReturnType<typeof setTimeout> | null = null;
  /** The open command palette's entries, built when it opens; null while closed */
  paletteEntries: PaletteEntry[] | null = null;
  /** Each mounted tab's composition, so the status bar reads the active tab */
  compositions: Record<string, { controller: { viewModel: unknown } } | undefined> = {};

  private readonly onOpenRequest = () => {
    const message = (window as any)[OPEN_REQUEST_KEY] as OpenPanelMessage | undefined;
    delete (window as any)[OPEN_REQUEST_KEY];
    if (message) void this.onOpenPanel(message);
  };

  private readonly onVisibility = (event: Event) =>
    this.setVisible((event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false);

  private readonly onAction = (event: Event) => {
    if (!MODIFIER_KEYS.has((event as KeyboardEvent).key)) this.editor.dropFailure();
  };

  readonly cycleShortcuts = 'Alt+BracketLeft Alt+BracketRight';

  private readonly onKeydown = (event: KeyboardEvent) => {
    if (this.shortcutsOff) return;
    if (isPaletteKey(event) && this.hasTabs && !this.settingsOpen) {
      event.preventDefault();
      event.stopPropagation();
      if (this.paletteEntries) this.closePalette();
      else {
        this.hideFirstRunHint();
        this.paletteEntries = this.buildPaletteEntries();
        if (this.status.isDetected) void this.addPaletteServices(this.paletteEntries);
      }
      return;
    }
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || this.settingsOpen || isTextField(event.target)) return;
    const step = CYCLE_CODES[event.code];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const tabs = this.barTabs;
    const index = tabs.findIndex((tab) => tab.id === this.activeTab);
    this.activeTab = tabs[(index + step + tabs.length) % tabs.length].id;
  };

  protected override get shortcutsOff(): boolean {
    return this.componentsTab?.graph != null;
  }

  readonly closePalette = (): void => {
    this.paletteEntries = null;
  };

  private showReactivityGraph(): void {
    this.activeTab = 'components';
    // Once the palette is gone and the focus is back, so that closing the graph returns it there too
    queueTask(() => this.componentsTab?.showGraph(''));
  }

  private buildPaletteEntries(): PaletteEntry[] {
    const keys = (action: string) => SHORTCUTS.find((shortcut) => shortcut.action === action)?.keys;
    const action = (label: string, run: () => void, shortcut?: string): PaletteEntry => ({ group: 'Actions', label, run, ...(shortcut ? { shortcut } : {}) });
    return [
      ...this.barTabs.map((tab): PaletteEntry => ({ group: 'Tabs', label: `Go to ${tab.label}`, run: () => this.showTab(tab.id) })),
      ...(this.status.isDetected ? [action(this.isElementPickerActive ? 'Stop the picker' : 'Start the picker', () => void this.togglePicker(), keys('Start or stop the picker'))] : []),
      action(this.hoverHighlight ? 'Turn off Highlight on hover' : 'Turn on Highlight on hover', () => this.toggleHoverHighlight(), keys('Toggle hover highlight')),
      action(this.updateHighlight ? 'Turn off Track updates' : 'Turn on Track updates', () => this.toggleUpdateHighlight(), keys('Toggle Track updates')),
      action('Open Settings', () => this.openSettings(null)),
      action('Show keyboard shortcuts', () => this.openSettings(SHORTCUTS_FOCUS), keys('Show the keyboard shortcuts (not while typing in a text field)')),
      ...(this.selectedElement && !this.componentsTab?.inspectorReadonly ? [action('Show reactivity graph', () => this.showReactivityGraph())] : []),
      ...this.recordEntries(action),
      ...(this.componentsTab?.paletteRows() ?? []).map(({ id, name, detail, whenTyped }): PaletteEntry => ({ group: 'Components', label: name, detail, ...(whenTyped && { whenTyped }), run: () => this.selectComponent(splitFrameKey(id).frame ? id : `${id}@`) })),
    ];
  }

  /** Only while the tab shows its Record button: not without an app, and not over a loaded Timeline */
  private recordEntries(action: (label: string, run: () => void) => PaletteEntry): PaletteEntry[] {
    const { profilerTab, timelineTab } = this;
    if (!this.status.isDetected) return [];
    const entry = (tabId: string, label: string, tab: { toggleRecording(): Promise<void> }) =>
      action(label, () => {
        this.showTab(tabId);
        void tab.toggleRecording();
      });
    return [
      ...(profilerTab ? [entry('profiler', profilerTab.recording ? 'Stop recording the profile' : 'Record a profile', profilerTab)] : []),
      ...(timelineTab && !timelineTab.loaded ? [entry('timeline', timelineTab.recording ? 'Stop recording the Timeline' : 'Record the Timeline', timelineTab)] : []),
    ];
  }

  /** The page answers after the palette opened, so the services join at its end */
  private async addPaletteServices(entries: PaletteEntry[]): Promise<void> {
    const containers = await this.debugHost.listContainers();
    if (isHookCallError(containers) || this.paletteEntries !== entries) return;
    const services = servicesOf(containers, this.appScope).map(({ name, container }): PaletteEntry => ({
      group: 'Services',
      label: name,
      detail: container.label,
      whenTyped: true,
      run: () => this.showRegistrationLookup({ containerId: container.containerId, own: true }, name),
    }));
    this.paletteEntries = [...entries, ...services];
  }

  /** The apps of the selected frame, from the last app list read */
  apps: AppSummary[] = [];
  /** What the switcher calls each app; empty while not known */
  appNames: string[] = [];
  /** The app the switcher picked, as its index in `apps`; null shows every app. Not saved. */
  appScope: number | null = null;
  private scopeRoot: string | null = null;
  private scopeName = '';
  /** The open switcher menu's items, read when it opens; null while closed */
  appMenu: AppMenuItem[] | null = null;
  appSwitcherButton: HTMLButtonElement | null = null;

  get appSwitcherShown(): boolean {
    return this.status.isDetected && !this.settingsOpen && this.apps.length >= 2;
  }

  get appSwitcherText(): string {
    return this.appScope === null ? 'All apps' : this.scopeName;
  }

  get appSwitcherOf(): string {
    return this.appScope === null ? '' : `${this.appScope + 1} of ${this.apps.length}`;
  }

  get appSwitcherLabel(): string {
    return `App: ${this.appSwitcherText}${this.appScope === null ? '' : `, ${this.appSwitcherOf}`}`;
  }

  /** The Components root row of the picked app; null shows every app */
  get scopeRootId(): string | null {
    return this.appScope === null || this.scopeRoot === null ? null : frameKey(this.scopeRoot, this.selectedFrame);
  }

  async toggleAppMenu(): Promise<void> {
    if (this.appMenu) {
      this.appMenu = null;
      return;
    }
    const cards = await this.readAppCards();
    this.appMenu = [
      { index: null, name: 'All apps', facts: '' },
      ...cards.map((card, index) => ({ index, name: card.name, facts: [card.counts, ...(card.router ? ['router'] : []), ...(card.stores ? [card.stores] : [])].join(' · ') })),
    ];
    queueTask(() => document.querySelector<HTMLElement>('.app-menu [aria-checked="true"]')?.focus());
  }

  private async readAppCards(): Promise<AppCard[]> {
    const { apps } = this;
    const tree = await this.debugHost.getComponentTreeV2();
    const roots = tree && !isHookCallError(tree) ? tree.apps : [];
    const cards = appCards(apps, roots);
    if (roots.length && apps === this.apps) this.appNames = cards.map((card) => card.name);
    return cards;
  }

  /** The other tabs name the apps as the switcher does; one app has no name there */
  private readAppNames(): void {
    if (this.apps.length > 1) void this.readAppCards();
  }

  onAppButtonKeydown(event: KeyboardEvent): boolean {
    return menuButtonKeydown(event, () => this.appMenu ?? this.toggleAppMenu());
  }

  onAppMenuKeydown(event: KeyboardEvent): boolean {
    return menuKeydown(event, () => (this.appMenu = null));
  }

  onAppMenuFocusout(event: FocusEvent): void {
    if (focusLeavesMenu(event)) this.appMenu = null;
  }

  pickApp(item: AppMenuItem): void {
    this.appMenu = null;
    this.appSwitcherButton?.focus();
    if (item.index === null) return this.showAllApps();
    this.appScope = item.index;
    this.scopeRoot = this.apps[item.index]?.rootId ?? null;
    this.scopeName = item.name;
    this.servicesTab?.onScopeChanged();
    const key = this.componentsTab?.selectedKey;
    const root = key && this.componentsTab?.rootOf(key);
    if (root && root !== this.scopeRootId) this.clearSelection();
    if (this.messagingTab?.selectedKey && this.messagingTab.selectedKey.appIndex !== item.index) this.messagingTab.selectedKey = null;
    this.announcer.announce(`Components, Services and Messaging now show ${item.name}.`);
  }

  /** Back to every app, announced; a no-op while no app is picked */
  readonly showAllApps = (note = ''): void => {
    if (this.appScope === null) return;
    this.resetScope();
    this.announcer.announce(note + ALL_APPS);
  };

  private resetScope(): void {
    this.appScope = this.scopeRoot = null;
    this.appMenu = null;
  }

  /** A selection outside the picked app widens the scope first, so it is never hidden */
  private widenScopeFor(key: string): void {
    const root = this.scopeRootId && this.componentsTab?.rootOf(key);
    if (root && root !== this.scopeRootId) this.showAllApps();
  }

  /** "App in <frame>" while the other tabs read an iframe */
  get frameLabel(): string | null {
    const url = this.selectedFrame;
    return url === null ? null : this.frames.find((frame) => frame.url === url)?.label ?? url;
  }

  get frameTitle(): string | null {
    const url = this.selectedFrame;
    return url === null ? null : this.frames.find((frame) => frame.url === url)?.title ?? url;
  }

  get hasTabs(): boolean {
    return this.status.isDetected || this.fileOnly || this.reloadingDetected;
  }

  /** A reload of a detected page passes through checking; unmounting there would mount every tab a second time */
  private get reloadingDetected(): boolean {
    return this.status.state === 'checking' && this.status.version !== null && !this.status.invalidated;
  }

  /** The active tab when it has stats; null without tabs or while Settings is open */
  @computed({ deps: ['hasTabs', 'settingsOpen', 'activeTab', 'compositions[activeTab].controller.viewModel'] })
  get statusSource(): StatusSource | null {
    if (!this.hasTabs || this.settingsOpen) return null;
    const source = this.compositions[this.activeTab]?.controller.viewModel as Partial<StatusSource> | undefined;
    return source && 'statusItems' in source ? (source as StatusSource) : null;
  }

  /** What Open in editor left to say, before the active tab's totals */
  @computed({ deps: ['hasTabs', 'settingsOpen', 'editor.note', 'statusSource', 'statusSource.statusItems'] })
  get statusEntries(): { text: string; title: string; note?: boolean }[] {
    const { note } = this.editor;
    const totals = (this.statusSource?.statusItems ?? []).map((item: StatusItem) => (typeof item === 'string' ? { text: item, title: item } : item));
    return note && this.hasTabs && !this.settingsOpen ? [{ text: note, title: note, note: true }, ...totals] : totals;
  }

  /** Without a total, a Refresh and an editor message there is no bar */
  @computed({ deps: ['statusEntries.length', 'statusSource.statusRefresh'] })
  get statusShown(): boolean {
    return !!this.statusEntries.length || !!this.statusSource?.statusRefresh;
  }

  /** Every item's full text, also the ones a narrow panel hides */
  get statusTitle(): string {
    return this.statusEntries.map((entry) => entry.text).join(' · ');
  }

  /** The separate logo stands in for the Overview tab while the bar does not show it */
  get logoShown(): boolean {
    return !this.hasTabs || this.settingsOpen || !this.barTabs.some((tab) => tab.icon);
  }

  get showNotice(): boolean {
    return !!this.status.notice && !this.fileOnly;
  }

  /** The tabs that are mounted: every tab with an app, the Profiler alone for a file */
  get mountedTabs(): PanelTab[] {
    return this.fileOnly ? this.tabs.filter((tab) => tab.id === 'profiler') : this.tabs;
  }

  /** From the no-app notice: opens a saved profile in the Profiler; resolves to Load's error text, or null */
  readonly openProfile = async (file: File): Promise<string | null> => {
    const saved = await readProfileFile(file);
    if ('error' in saved) return saved.error;
    this.openedProfile = { name: file.name, saved };
    this.fileOnly = true;
    this.showTab('profiler');
    return null;
  };

  closeFileOnly(): void {
    this.fileOnly = false;
    const heading = noticeHeading(this.status.notice);
    if (heading) this.announcer.announce(heading);
    queueTask(() => document.querySelector<HTMLElement>('state-notice .notice-open-profile')?.focus());
  }

  async refreshFrames(): Promise<void> {
    const reloads = this.frameReloads;
    const frames = await this.debugHost.listFrames();
    // A reload reported meanwhile lists the frames itself
    if (reloads !== this.frameReloads) return;
    const read = this.debugHost.frameURL ?? null;
    if (read === null || frames.some((frame) => frame.url === read && frame.apps > 0)) this.frameRetries = this.frameMisses = 0;
    else if (await this.awaitsFrameApp(read)) return;
    if (JSON.stringify(frames) !== JSON.stringify(this.frames)) {
      this.frames = frames;
      this.componentsTab?.onFramesChanged();
    }
    const current = this.debugHost.frameURL ?? null;
    if (current !== null && !frames.some((frame) => frame.url === current && frame.apps > 0)) return this.onFrameGone();
    this.selectedFrame = current;
    // A top frame without an app leaves the other tabs nothing to show, so they read the first iframe app
    const first = frames[0]?.apps === 0 && current === null ? frames.find((frame) => frame.url !== null && frame.inspectable && frame.apps > 0) : undefined;
    if (first) await this.followFrame(first.url, false);
  }

  /** A reloaded frame has no app until its new document has started one; it is gone when none starts in time */
  private async awaitsFrameApp(frame: string): Promise<boolean> {
    const reloads = this.frameReloads;
    const answered = await this.debugHost.documentsChecked();
    // Between two documents nothing tells a reload; the debug host says when the iframe is removed
    if (!answered) await this.debugHost.awaitsFrame(frame);
    // The page or the frame has reloaded or the selection moved on, and the frames are listed again for that
    if (reloads !== this.frameReloads || (this.debugHost.frameURL ?? null) !== frame) return true;
    if (answered ? this.frameRetries-- <= 0 : ++this.frameMisses > NAVIGATION_RETRIES) return false;
    if (this.frameTimer) clearTimeout(this.frameTimer);
    this.frameTimer = setTimeout(() => void this.refreshFrames(), NAVIGATION_RETRY_MS);
    return true;
  }

  /** The selected component's frame: the debug host reads there and every tab but Components mounts again */
  async followFrame(url: string | null, announce = true): Promise<void> {
    if (url === this.selectedFrame && url === (this.debugHost.frameURL ?? null)) return;
    this.selectedFrame = url;
    this.resetScope();
    this.appNames = [];
    this.clearSelection();
    this.resetProblems();
    await this.debugHost.selectFrame(url, 'panel');
    this.tabs = this.tabs.map((tab) => (tab.id === 'components' ? tab : { ...tab }));
    void this.refreshStars();
    await this.refreshDetectionState();
    void this.refreshOptionalTabs();
    if (announce) this.announcer.announce(`Other tabs now show the app in ${this.frameLabel ?? 'the top frame'}.`);
  }

  override async onFrameGone(): Promise<void> {
    await this.followFrame(null, false);
    this.componentsTab?.selectFirstTopComponent();
    this.announcer.announce('The frame of the selected component is gone.');
    void this.refreshFrames();
  }

  onFrameTreeChanged(): void {
    this.componentsTab?.onFrameTreeChanged();
  }

  private async enterFrame(url: string | null): Promise<boolean> {
    if (url !== null) {
      await this.refreshFrames();
      if (this.frames.find((frame) => frame.url === url)?.inspectable === false) {
        this.announcer.announce('This component is in a frame the panel cannot inspect.');
        return false;
      }
    }
    await this.followFrame(url, false);
    return true;
  }

  override togglePicker(): Promise<void> {
    this.hideFirstRunHint();
    return super.togglePicker();
  }

  hideFirstRunHint(): void {
    if (!this.firstRunHint) return;
    this.firstRunHint = false;
    writePref(PREF_FIRST_RUN_HINT, 'false');
  }

  override onElementPicked(info: PickedElementInfo | null): void {
    // DevTools selects an element of a reloaded page by itself, on a slow page after the restore; only Elements reports name the element
    if (this.visible && info?.__selectedElement !== undefined && this.componentsTab?.keepsSelection) return;
    super.onElementPicked(info);
    const key = this.selectedComponentKey;
    // While the panel shows, a selection comes from DevTools itself (on Aurelia 1 the default <body> hosts an app), not the user
    if (key && !this.visible) this.widenScopeFor(frameKey(key, this.selectedFrame));
    this.componentsTab?.followShell();
  }

  // The hook tells no panel that a profile ended, and a hidden Profiler does not poll
  override onHookEvents(events: HookEvent[], dropped = 0): void {
    super.onHookEvents(events, dropped);
    if (events.some((event) => event.kind === 'agents-recorded')) void this.profilerTab?.readRecordingEnd();
  }

  override onInspectedPageNavigated(): void {
    super.onInspectedPageNavigated();
    this.resetScope();
    this.appNames = [];
    this.clearSelection();
    this.resetProblems();
    this.selectedFrame = null;
    void this.refreshFrames();
  }

  override onSelectedFrameReloaded(): void {
    super.onSelectedFrameReloaded();
    this.clearSelection();
    this.frameRetries = NAVIGATION_RETRIES;
    this.frameReloads++;
    this.resetProblems();
    void this.readProblems();
    void this.refreshFrames();
  }

  onTimelineCleared(): void {
    this.componentsTab?.onTimelineCleared();
  }

  protected override onStarsChanged(): void {
    this.componentsTab?.onStarsChanged();
  }

  protected override onTreeCachedChanged(): void {
    void this.componentsTab?.loadComponentTree();
  }

  protected override onDetected(): void {
    this.fileOnly = false;
    if (!this.staleTabs) this.pluginsTab?.onTabActive();
    this.showAvailableTab();
    void this.refreshOptionalTabs();
  }

  /** null until the plugin list is read */
  hasPluginPanels: boolean | null = null;
  hasI18n: boolean | null = null;
  hasValidation: boolean | null = null;
  /** Whether an app of the inspected frame has a router, a store; null until the app list is read */
  hasRouter: boolean | null = null;
  hasStore: boolean | null = null;
  /** A plugin adds Timeline rows: the Timeline shows its Plugins chip */
  hasTimelinePlugins = false;
  // A reload keeps the detection state at detected, so onDetected does not run for the new page
  private staleTabs: { tries: number } | null = null;

  override async refreshDetectionState(): Promise<void> {
    await super.refreshDetectionState();
    if (!this.staleTabs || this.status.state !== 'detected') return;
    await this.refreshOptionalTabs();
  }

  /** Plugins, Router, Store, i18n and Validation are listed only when the page has them */
  async refreshOptionalTabs(): Promise<void> {
    const stale = this.staleTabs;
    const appsRead = this.debugHost.getApps();
    if (this.problems.found === null) void this.readProblems(appsRead);
    const [plugins, apps] = await Promise.all([this.debugHost.getPlugins(), appsRead]);
    // These are answers of the page before the reload
    if (stale !== this.staleTabs) return;
    const started = !isHookCallError(apps) && apps.length > 0;
    const waits = !!stale && !started && stale.tries + 1 < STALE_TRIES;
    if (!isHookCallError(plugins) && !waits) {
      if (stale) void this.profilerTab?.readRecordingEnd();
      this.staleTabs = null;
      this.applyPlugins(plugins);
    }
    if (!isHookCallError(apps)) {
      this.hasRouter = apps.some((app) => app.router);
      // The Router tab's read right after a page change can come before the new app started; nothing else reads it again
      if (this.hasRouter) void this.routerTab?.refresh();
      this.hasStore = apps.some((app) => !!app.stores?.length);
      this.apps = apps;
      this.readAppNames();
      if (this.appScope !== null && apps[this.appScope]?.rootId !== this.scopeRoot) this.showAllApps('The picked app is gone. ');
    }
    this.closeMissingTab();
    // A page that does not answer shows the error of the tab once, and the tab is read again when it does
    if (stale && (!this.staleTabs || ++stale.tries === STALE_TRIES)) this.readShownTab();
  }

  /** The tabs that nothing else reads again after a reload */
  private readShownTab(): void {
    this.pluginsTab?.onTabActive();
    if (!this.visible || this.settingsOpen) return;
    if (this.activeTab === 'i18n') void this.i18nTab?.refresh();
    if (this.activeTab === 'validation') void this.validationTab?.refresh();
  }

  private applyPlugins(plugins: PluginInfo[]): void {
    this.hasI18n = plugins.some((plugin) => plugin.id === 'au:i18n');
    this.hasValidation = plugins.some((plugin) => plugin.id === 'au:validation');
    this.hasPluginPanels = plugins.some((plugin) => plugin.hasPanel);
    this.hasTimelinePlugins = this.hasI18n || this.hasValidation || plugins.some((plugin) => plugin.hasTimeline);
    this.timelineTab?.syncPluginRows();
  }

  // An Aurelia 1 app creates its DialogService with the first component that injects it, and nothing announces it
  private onTreeChangedForDialogs(): void {
    if (this.dialogsTimer || this.hasPluginPanels !== false || !this.apps.some((app) => app.version === 1)) return;
    this.dialogsTimer = setTimeout(async () => {
      this.dialogsTimer = null;
      const plugins = await this.debugHost.getPlugins();
      if (!isHookCallError(plugins) && plugins.some((plugin) => plugin.hasPanel)) this.applyPlugins(plugins);
    }, TREE_COALESCE_MS);
  }

  private closeMissingTab(): void {
    const missing = OPTIONAL_TABS.find((tab) => tab.id === this.activeTab && this[tab.flag] === false);
    if (!missing) return;
    this.activeTab = 'overview';
    this.announcer.announce(`${missing.label} tab closed: no ${missing.thing} on this page`);
  }

  get hasProblems(): boolean | null {
    return this.problems.found;
  }

  private resetProblems(): void {
    this.problems.reset();
    this.treePending = true;
    this.stopUnknownTimer();
  }

  private stopUnknownTimer(): void {
    if (this.unknownTimer) clearTimeout(this.unknownTimer);
    this.unknownTimer = null;
  }

  async readProblems(apps?: Promise<AppSummary[] | HookCallError>): Promise<void> {
    await this.problems.read(apps);
    this.closeMissingTab();
  }

  onTimelineWarnings(rows: TimelineRow[]): void {
    this.problems.setWarnings(rows);
  }

  /** The page's error log was emptied from the Problems tab */
  onProblemsCleared(): void {
    this.componentsTab?.onAllErrorsCleared();
    this.inspector?.dropErrors();
  }

  private get problemsShown(): boolean {
    return this.visible && !this.settingsOpen && (this.activeTab === 'overview' || this.activeTab === 'problems');
  }

  // Unregistered elements change with the tree: read once for a page, then only while a tab that shows problems is open
  private onTreeChangedForProblems(): void {
    if (this.unknownTimer || !(this.treePending || this.problemsShown)) return;
    this.unknownTimer = setTimeout(() => {
      this.unknownTimer = null;
      this.treePending = false;
      void this.problems.readUnknown();
    }, TREE_COALESCE_MS);
  }

  private showAvailableTab(): void {
    if (!this.barTabs.some((tab) => tab.id === this.activeTab)) this.activeTab = 'overview';
  }

  get shell(): PanelApp {
    return this;
  }

  activeTabChanged(id: string): void {
    writePref(PREF_PANEL_TAB, id);
    this.editor.dropFailure();
    if (id === 'messaging') this.readAppNames();
    this.syncTabActivity();
  }

  /** The tabs this page can use: Plugins, Router, Store, i18n and Validation only when the page has them (kept while unknown and open) */
  get barTabs(): PanelTab[] {
    if (this.fileOnly) return this.mountedTabs;
    const left = new Set(OPTIONAL_TABS.filter((tab) => !(this[tab.flag] ?? (tab.whileUnknown || this.activeTab === tab.id))).map((tab) => tab.id));
    return this.tabs.filter((tab) => !left.has(tab.id));
  }

  showTab(id: string): void {
    // An Overview card of another frame's app can link to a Router or Store tab this frame leaves out
    if (!this.barTabs.some((tab) => tab.id === id)) return;
    this.activeTab = id;
    setTimeout(() => {
      // Ctrl+K may have opened the palette by now, and losing the focus closes it
      if (!this.paletteEntries) document.getElementById(`tab-${id}`)?.focus();
    });
  }

  /** Cross-tab entry point from the Overview: shows the Plugins tab with that plugin selected. */
  showPlugin(id: string): void {
    this.pluginsTab?.select(id);
    this.showTab('plugins');
  }

  protected override get settingsReturnName(): string {
    return this.tabs.find((tab) => tab.id === this.activeTab)?.label ?? 'Components';
  }

  protected override onSettingsToggled(): void {
    this.syncTabActivity();
  }

  protected override get inspectorShown(): boolean {
    return super.inspectorShown && this.visible && this.activeTab === 'components';
  }

  private syncTabActivity(): void {
    this.overviewTab?.onTabActive();
    this.servicesTab?.onTabActive();
    this.resourcesTab?.onTabActive();
    this.messagingTab?.onTabActive();
    this.pluginsTab?.onTabActive();
    this.syncShownTabs();
  }

  // Services and Messaging follow panel visibility themselves
  private syncShownTabs(): void {
    const shown = this.visible && !this.settingsOpen;
    this.componentsTab?.onTabActive(shown && this.activeTab === 'components');
    this.timelineTab?.onTabActive(shown && this.activeTab === 'timeline');
    this.storeTab?.onTabActive(shown && this.activeTab === 'store');
    this.i18nTab?.onTabActive(shown && this.activeTab === 'i18n');
    this.validationTab?.onTabActive(shown && this.activeTab === 'validation');
    this.pluginsTab?.onTabShown(shown && this.activeTab === 'plugins');
    if (this.problems.found !== null && this.problemsShown) void (this.activeTab === 'problems' ? this.problems.read() : this.problems.readUnknown());
    // A recording that reached its limit ends without a message
    void this.profilerTab?.readRecordingEnd();
    void this.readValues();
  }

  /** Cross-tab entry point from the Timeline: shows the Messaging tab filtered to one channel. */
  readonly showMessagingChannel = (name: string): void => {
    this.activeTab = 'messaging';
    void this.messagingTab?.showChannel(name);
  };

  /** Cross-tab entry point from the inspector: shows the Services tab with the component's nearest listed container. */
  readonly showContainer = async (componentId: string, componentName?: string): Promise<void> => {
    const lookup = await this.debugHost.findContainerId(componentId);
    if (isHookCallError(lookup)) {
      this.announcer.announce(couldNot(`find the container of ${componentName ?? componentId}`));
      return;
    }
    this.showContainerLookup(lookup, componentName);
  };

  /** Shows the Services tab with a known container selected. */
  readonly showContainerLookup = (lookup: ContainerLookup, componentName?: string): void => {
    this.activeTab = 'services';
    if (this.servicesTab) void this.servicesTab.showContainer(lookup, componentName);
    else this.pendingContainer = { lookup, componentName };
  };

  /** Cross-tab entry point from the inspector: shows the Services tab with one injected registration selected. */
  readonly showRegistration = async (componentId: string, componentName: string, key: string, fromRoot = false): Promise<void> => {
    const lookup = await this.debugHost.findContainerId(componentId);
    if (isHookCallError(lookup)) {
      this.announcer.announce(couldNot(`find the container of ${componentName}`));
      return;
    }
    this.showRegistrationLookup(fromRoot ? { ...lookup, fromRoot } : lookup, key, componentName);
  };

  /** Cross-tab entry point from Resources: shows the Services tab with a registration of a known container selected. */
  readonly showRegistrationLookup = (lookup: ContainerLookup, key: string, componentName?: string): void => {
    this.activeTab = 'services';
    if (this.servicesTab) void this.servicesTab.showRegistration(lookup, key, componentName);
    else this.pendingContainer = { lookup, componentName, key };
  };

  override attaching(): void {
    super.attaching();
    this.unsubscribers.push(
      this.onPageNavigated(() => (this.staleTabs = { tries: 0 })),
      this.onPluginsChanged(() => void this.refreshOptionalTabs()),
      this.onErrors((entries) => this.problems.add(entries)),
      this.onTreeChanged(() => this.onTreeChangedForProblems()),
      this.onTreeChanged(() => this.onTreeChangedForDialogs()),
      this.debugHost.onFrameDocumentAdded(() => {
        if (this.visible) void this.refreshFrames();
      })
    );
    void this.refreshFrames();
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.addEventListener('click', this.onAction, true);
    window.addEventListener('keydown', this.onAction, true);
    window.addEventListener('keydown', this.onKeydown, true);
    window.addEventListener(OPEN_REQUEST_EVENT, this.onOpenRequest);
    this.onOpenRequest();
  }

  /** Every search field is described by the count in its row, so one place announces it */
  onFilterInput(event: Event): void {
    const countId = (event.target as Element | null)?.getAttribute('aria-describedby');
    if (!countId?.startsWith('search-count-')) return;
    if (this.matchTimer) clearTimeout(this.matchTimer);
    this.matchTimer = setTimeout(() => {
      this.matchTimer = null;
      const text = document.getElementById(countId)?.textContent?.trim();
      if (text && !text.includes(' of ')) this.announcer.announceThrottled(text);
    }, MATCH_ANNOUNCE_MS);
  }

  override detaching(): void {
    if (this.matchTimer) clearTimeout(this.matchTimer);
    if (this.dialogsTimer) clearTimeout(this.dialogsTimer);
    if (this.frameTimer) clearTimeout(this.frameTimer);
    this.stopUnknownTimer();
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.removeEventListener('click', this.onAction, true);
    window.removeEventListener('keydown', this.onAction, true);
    window.removeEventListener('keydown', this.onKeydown, true);
    window.removeEventListener(OPEN_REQUEST_EVENT, this.onOpenRequest);
    super.detaching();
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.syncShownTabs();
    if (visible) {
      void this.refreshFrames();
      this.status.start();
    } else {
      this.status.stop();
      this.announcer.dispose();
    }
  }

  protected override selectPicked(componentId: string): void {
    this.selectComponent(componentId);
  }

  /** Cross-tab entry point: shows the Components tab and selects, reveals and focuses the row; an unknown id waits for one more tree read. A plain id is one of the selected frame, which the other tabs read. */
  readonly selectComponent = (componentId: string): void => {
    const { id, frame = this.selectedFrame } = splitFrameKey(componentId);
    const key = frameKey(id, frame);
    this.activeTab = 'components';
    this.widenScopeFor(key);
    if (this.componentsTab) this.componentsTab.selectComponent(key);
    else this.pendingComponentId = key;
  };

  /** Cross-tab entry point: shows the Components tab with the search set to the text */
  readonly searchComponents = (text: string): void => {
    this.activeTab = 'components';
    if (this.componentsTab) this.componentsTab.setSearch(text);
    else this.pendingSearch = text;
  };

  /** Cross-tab entry point from the inspector: shows the Router tab with the component's route selected. */
  readonly showRoute = (componentId: string): void => {
    this.activeTab = 'router';
    void this.routerTab?.showComponentRoute(componentId);
  };

  /** Cross-tab entry point from the inspector: shows the Validation tab with the component's first controller selected. */
  readonly showValidation = (componentId: string): void => {
    this.activeTab = 'validation';
    void this.validationTab?.showController(componentId);
  };

  /** Cross-tab entry point from the Timeline: shows the Router tab with a recorded navigation. */
  readonly showNavigation = (target: NavigationTarget): void => {
    this.activeTab = 'router';
    void this.routerTab?.showNavigation(target);
  };


  /** Cross-tab entry point from the Timeline: shows the Store tab with a recorded action. */
  readonly showStoreAction = (store: string, index: number, t: number): void => {
    this.activeTab = 'store';
    void this.storeTab?.showAction(store, index, t);
  };

  /** Cross-tab entry point from the Profiler: shows the Timeline tab at a moment. */
  readonly showTimelineAt = (t: number): void => {
    this.activeTab = 'timeline';
    this.timelineTab?.showMoment(t);
  };

  /** Cross-tab entry point: shows a Timeline row, such as the one that caused an update or the one of a store action, or the moment when the Timeline does not hold the row. pagesAgo: reloads since the page that recorded it. */
  readonly showTimelineRow = (rowId: string, t: number, pagesAgo = 0): void => {
    this.activeTab = 'timeline';
    if (!this.timelineTab?.showRow(rowId, pagesAgo)) this.timelineTab?.showMoment(t);
  };

  /** Cross-tab entry point from the Timeline: shows the Profiler at the activity and row of a moment. */
  readonly showProfilerAt = (t: number, navigation: boolean): void => {
    this.activeTab = 'profiler';
    this.profilerTab?.showMoment(t, navigation);
  };

  /** Cross-tab entry point from the inspector: shows the Profiler with the recording a startup comes from */
  readonly showStartup = (name: string, componentId: string, saved: SavedProfile): void => {
    this.showTab('profiler');
    this.profilerTab?.showStartup(name, componentId, saved);
  };

  /** Components records the page start for one component; the Profiler's own recording has to wait */
  get measuringStartup(): boolean {
    return !!this.componentsTab?.startup.running;
  }

  override applySetting(key: SettingKey, value: SettingValue): void {
    if (key !== 'bufferSize') {
      super.applySetting(key, value);
      return;
    }
    this.timelineBufferSize = clampBufferSize(Number(value), this.timelineBufferSize);
    writePref(PREF_TIMELINE_BUFFER, String(this.timelineBufferSize));
    this.announcer.announce(`Timeline limit set to ${this.timelineBufferSize}`);
    this.timelineTab?.onBufferSizeChanged(this.timelineBufferSize);
  }

  setRecording(tabId: string, recording: boolean): void {
    const tab = this.tabs.find((t) => t.id === tabId);
    if (tab) tab.recording = recording;
  }

  private async onOpenPanel(message: OpenPanelMessage): Promise<void> {
    if (message.tabId !== this.debugHost.getInspectedTabId()) return;
    if (message.frameUrl !== undefined && message.frameUrl !== this.selectedFrame && !(await this.enterFrame(message.frameUrl))) return;
    if (message.componentId) this.selectComponent(`${message.componentId}@${message.frameUrl ?? ''}`);
  }
}
