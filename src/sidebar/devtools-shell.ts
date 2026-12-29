import { queueTask, resolve } from 'aurelia';
import { DebugHostConsumer, type OpenRows, type ShownValues, type ShownValuesAsk } from './sidebar-debug-host';
import { IDebugHost } from './di';
import { applyTheme, resolveTheme } from './theme';
import {
  PREF_FOLLOW_SELECTION,
  PREF_HOVER_HIGHLIGHT,
  PREF_PERFORMANCE_TRACK,
  PREF_RECORD_ORIGINS,
  PREF_UPDATE_HIGHLIGHT,
  PREF_UPDATE_OUTLINE,
  PREF_TREE_HIDE,
  PREF_TREE_CACHED,
  PREF_EDITOR,
  PREF_FIRST_RUN_HINT,
  SHOW_ALL_ROWS,
  type TreeHide,
  parseTreeHide,
  nameRulePattern,
  parseBoolean,
  readPref,
  writePref,
  PREF_HIDE_KEYS,
  readHideKeys,
  PREF_AGENT_ACTIONS,
  PREF_EXCLUDE_RULES,
  readExcludeRules,
  parseStars,
  starKeyOf,
  editorRootKey,
  starsKey,
  toggledStars,
} from './preferences';
import { SHORTCUTS_FOCUS, type SettingKey, type SettingValue, type SettingsPage } from './components/settings-page';
import { DetectionState, DetectionStatus } from './detection-status';
import { isTyping } from '../shared/shortcuts';
import { pressKeyButton } from './button-keys';
import { IAnnouncer } from './announcer';
import { IEditorOpener } from './editor-opener';
import type { EditorPrefs } from '../shared/editor-link';
import { AGENT_ACTIONS_LABEL } from '../shared/agent-actions';
import { DEFAULT_HIDE_KEYS } from '../shared/hide-secrets';
import { MAX_EXCLUDE_RULES, excludeRuleKey, excludeRuleName } from '../shared/exclude-rules';
import { IHighlightService } from './highlight-service';
import { noticeHeading } from './components/state-notice';
import { InspectorView, SelectedNodeType, componentKeyOf } from './components/inspector-view';
import { type ElementBinding, type ExcludeRule, AureliaInfo, ConsoleSlots, ErrorEntry, HookCallError, isHookCallError, HookEvent, IControllerInfo, PANEL_VISIBILITY_EVENT, Property, PanelVisibilityDetail, SELECTION_REPORT_EVENT, type SelectionReport, PickerHoverPayload, PropertyChangedPayload, RouterNavigationEvent, StoreActionRecord, TimelineRow, TreeChangedPayload, UpdateCountsPayload, WATCH_RESTORED_EVENT, type ActivationSettledPayload, type ActivationsPendingPayload, type WatchStoppedPayload } from '../shared/types';
import { applyPushedValue, heldRows, keepProperties } from './components/property-list';
import type { PackageVersions } from '../shared/package-versions';
import { couldNot } from '../shared/sentences';

export interface PickedElementInfo extends AureliaInfo {
  __selectedElement?: string | null;
  __isBindingContext?: boolean;
  __ownBindings?: ElementBinding[] | null;
}

const DETECTION_POLL_MS = 2000;
const VALUES_PAUSE_MS = 1000;
/** A read that took the page longer than this is followed by a pause of 100 times as long, at least two seconds */
const VALUES_SLOW_MS = 8;
const VALUES_SLOW_FACTOR = 100;
const ORIGIN_RETRIES = 10;
const ORIGIN_RETRY_MS = 200;


/** State and wiring shared by the Elements sidebar and the Aurelia panel: detection, selection, theme and the live region. */
export abstract class DevtoolsShell implements DebugHostConsumer {
  readonly status = new DetectionStatus();
  readonly announcer = resolve(IAnnouncer);
  readonly editor = Object.assign(resolve(IEditorOpener), { openSettings: (fieldId: string) => this.openSettings(fieldId) });
  settings: Pick<SettingsPage, 'focus'> | null = null;
  settingsOpen = false;
  /** Where the Settings page puts focus when it opens: a field id, 'shortcuts', or null for its heading */
  settingsFocus: string | null = null;
  settingsButton: HTMLButtonElement | null = null;
  /** Package versions the page's script URLs prove; read when Settings opens */
  packageVersions: PackageVersions | null = null;
  private scrollBeforeSettings = 0;

  selectedElement: IControllerInfo | null = null;
  inspector: Pick<InspectorView, 'notifyPropertyChanged' | 'notifyErrors' | 'dropErrors' | 'notifyPluginsChanged' | 'notifyUpdateCounts' | 'loadUpdates' | 'dropUpdates' | 'notifyActivations' | 'component' | 'dataFlow' | 'flow' | 'sectionErrors' | 'showFlowRow' | 'currentComputed' | 'computedProperties' | 'followsComputed' | 'followComputed' | 'openMember' | 'memberEditorReason' | 'openPickedInEditor'> | null = null;
  selectedElementAttributes: IControllerInfo[] = [];
  selectedNodeType: SelectedNodeType = 'custom-element';
  selectedElementTagName: string | null = null;
  isShowingBindingContext = false;
  /** The selected element's own bindings in the component shown for it */
  selectionBindings: ElementBinding[] = [];

  isElementPickerActive = false;
  pickerError: string | null = null;
  pickerHoverId: string | null = null;
  followChromeSelection = true;
  /** The Sources pane shows the last selection of the other surfaces, never the Elements selection */
  protected readonly followsElements: boolean = true;
  hoverHighlight = true;
  performanceTrack = false;
  performanceTrackError: string | null = null;
  updateHighlight = false;
  updateOutline = false;
  recordOrigins = true;
  updateHighlightError: string | null = null;
  extensionVersion = '';
  treeHide: TreeHide = SHOW_ALL_ROWS;
  treeCached = false;
  hideKeys = DEFAULT_HIDE_KEYS;
  /** Let AI agents change the app; the devtools page hands it to the page */
  agentActions = false;
  /** Saved Timeline and Messaging exclude rules; the devtools page sends them to the hook */
  excludeRules: ExcludeRule[] = [];
  /** componentId -> N of the page global $auN */
  consoleSlots: Record<string, number> = {};
  /** Starred component names of the inspected origin, oldest first */
  stars: string[] = [];
  starsOrigin: string | null = null;
  private originTimer: ReturnType<typeof setTimeout> | null = null;
  private originRead = 0;

  private watchedId: string | null = null;
  private announcePick = false;
  /** The component picked with Shift, until it is selected */
  private pickedForEditor: string | null = null;
  private readonly treeListeners = new Set<(payload: TreeChangedPayload) => void>();
  private readonly timelineListeners = new Set<(rows: TimelineRow[], dropped: number) => void>();
  private readonly recordingListeners = new Set<(recording: boolean, agent?: boolean, at?: number) => void>();
  private readonly navigationListeners = new Set<(events: HookEvent<RouterNavigationEvent>[]) => void>();
  private readonly storeListeners = new Set<(events: HookEvent<StoreActionRecord>[], dropped: number) => void>();
  private readonly messageListeners = new Set<() => void>();
  private readonly pageListeners = new Set<(frameOnly: boolean) => void>();
  private readonly updateCountListeners = new Set<(counts: Record<string, number>, replace: boolean, last?: UpdateCountsPayload['last']) => void>();
  private readonly errorListeners = new Set<(entries: ErrorEntry[]) => void>();
  private readonly pluginListeners = new Set<() => void>();
  private readonly activationListeners = new Set<(pending: ActivationsPendingPayload['items'], settled: ActivationSettledPayload[]) => void>();

  protected readonly debugHost = resolve(IDebugHost);
  protected readonly highlighter = resolve(IHighlightService);
  protected unsubscribers: Array<() => void> = [];
  private detectionTimer: ReturnType<typeof setInterval> | null = null;
  private valuesTimer: ReturnType<typeof setTimeout> | null = null;
  private valuesRead: Promise<void> | null = null;
  private valuesCycle = 0;
  private valuesGone = false;
  private readAgain = false;
  private readAlways = false;
  /** Properties of the selected component pushed since the open read was asked */
  private readonly pushedNames = new Set<string>();
  private surfaceVisible = true;
  // The component may have been read before its watch was set again
  private readonly onWatchRestored = (event: Event) => {
    const { componentId, frameUrl } = (event as CustomEvent<SelectionReport>).detail;
    if (componentId === this.selectedComponentKey && frameUrl === (this.debugHost.frameURL ?? null)) void this.readValues();
  };
  private darkQuery: MediaQueryList | null = null;
  private readonly onColorSchemeChange = () => this.applyTheme();
  private readonly onDocumentVisibility = () => {
    if (document.visibilityState !== 'hidden') this.applyTheme();
  };
  private readonly onStorage = (event: StorageEvent) => {
    if (this.starsOrigin && event.key === starsKey(this.starsOrigin)) this.readStars();
    else if (this.editor.origin && event.key === editorRootKey(this.editor.origin)) this.editor.load();
    else this.syncSetting(event.key);
  };
  private readonly onSurfaceVisibility = (event: Event) => {
    const visible = (event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false;
    this.debugHost.setActive(visible);
    this.surfaceVisible = visible;
    void this.readValues();
    if (!visible) {
      this.stopDetectionPolling();
      this.onSurfaceHidden();
    } else {
      this.startDetectionPolling();
      this.applyTheme();
      void this.refreshConsoleSlots();
      this.inspector?.loadUpdates();
    }
  };

  /** While a view covers the surface */
  protected get shortcutsOff(): boolean {
    return false;
  }

  /** False on the Sources pane: the keys of both do nothing there */
  protected readonly hasSettingsAndPicker: boolean = true;

  // Capture phase, so Escape cancels the picker before any view's own Escape handling
  private readonly onShortcut = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && this.pickerRequested) {
      event.preventDefault();
      event.stopPropagation();
      this.cancelPicker();
      return;
    }
    if (pressKeyButton(event) || this.shortcutsOff) return;
    // By key, not code, so Shift+ß on de-DE works too
    if (this.hasSettingsAndPicker && event.key === '?' && !event.ctrlKey && !event.altKey && !event.metaKey && !this.settingsOpen && !isTyping(event.target)) {
      event.preventDefault();
      this.openSettings(SHORTCUTS_FOCUS);
      return;
    }
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || isTyping(event.target)) return;
    if (event.code === 'KeyP') {
      if (!this.hasSettingsAndPicker || this.settingsOpen) return;
      void this.togglePicker();
    }
    else if (event.code === 'KeyH') this.toggleHoverHighlight();
    else if (event.code === 'KeyU') this.toggleUpdateHighlight();
    else return;
    event.preventDefault();
  };

  attaching(): void {
    this.darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
    this.darkQuery?.addEventListener('change', this.onColorSchemeChange);
    window.addEventListener('storage', this.onStorage);
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onSurfaceVisibility);
    window.addEventListener(WATCH_RESTORED_EVENT, this.onWatchRestored);
    window.addEventListener('keydown', this.onShortcut, true);
    document.addEventListener('visibilitychange', this.onDocumentVisibility);
    this.restoreSettings();
    this.extensionVersion = this.debugHost.getExtensionVersion();
    this.applyTheme();
    this.unsubscribers.push(this.debugHost.onThemeChange(this.onColorSchemeChange));

    this.debugHost.attach(this);
    void this.refreshStars();
    this.status.start();
    this.refreshDetectionState();
    this.startDetectionPolling();
  }

  detaching(): void {
    this.stopDetectionPolling();
    this.status.stop();
    this.announcer.dispose();
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.darkQuery?.removeEventListener('change', this.onColorSchemeChange);
    window.removeEventListener('storage', this.onStorage);
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onSurfaceVisibility);
    window.removeEventListener(WATCH_RESTORED_EVENT, this.onWatchRestored);
    this.forgetValueReads();
    window.removeEventListener('keydown', this.onShortcut, true);
    document.removeEventListener('visibilitychange', this.onDocumentVisibility);
    if (this.originTimer) clearTimeout(this.originTimer);
    this.originTimer = null;
    this.originRead++;
    this.debugHost.detach();
  }

  protected applyTheme(): void {
    applyTheme(document.documentElement, resolveTheme(this.debugHost.getThemeName(), this.darkQuery?.matches === true));
  }

  // Detection

  get versionLabel(): string {
    return this.status.version ? `Aurelia ${this.status.version}` : '';
  }

  reloadPage(): void {
    this.debugHost.reloadInspectedPage();
  }

  async refreshDetectionState(): Promise<void> {
    const snapshot = await this.debugHost.getDetectionState();
    if (!snapshot) return;

    const previous = this.status.state;
    const previousNotice = this.status.notice;
    this.status.update(snapshot);
    this.announceDetection(previous, previousNotice);
    if (this.status.notice === 'not-found' && previousNotice !== 'not-found') this.onNotFound();

    if (previous !== 'detected' && this.status.state === 'detected') {
      this.editor.claimOldRoot();
      void this.editor.readDefault();
      if (this.followChromeSelection) this.debugHost.refreshSelection();
      this.onDetected();
    }
  }

  protected onDetected(): void {}

  protected onNotFound(): void {}

  private announceDetection(previous: DetectionState, previousNotice: string | null): void {
    if (this.status.isDetected) {
      if (previous !== 'detected') this.announcer.announce(`${this.versionLabel || 'Aurelia'} app detected`);
      return;
    }
    const notice = this.status.notice;
    if (notice && notice !== previousNotice) this.announcer.announce(noticeHeading(notice)!);
  }

  protected startDetectionPolling(): void {
    this.detectionTimer ??= setInterval(() => this.pollDetection(), DETECTION_POLL_MS);
  }

  protected stopDetectionPolling(): void {
    if (this.detectionTimer) clearInterval(this.detectionTimer);
    this.detectionTimer = null;
  }

  private pollDetection(): void {
    if (this.checkExtensionInvalidated()) {
      this.stopDetectionPolling();
      return;
    }
    this.refreshDetectionState();
  }

  checkExtensionInvalidated(): boolean {
    if (this.debugHost.isRuntimeAvailable()) return false;
    this.status.invalidated = true;
    return true;
  }

  protected onSurfaceHidden(): void {
    this.highlighter.clear();
    if (this.pickerRequested) this.cancelPicker();
    else this.debugHost.stopPicker();
  }

  // Picker: the page draws and hit-tests; the UI only toggles it and selects the result

  /** The start the page has not answered yet: until then a click goes to the app, so the picker is not shown as on */
  private pickerStart: object | null = null;

  private get pickerRequested(): boolean {
    return this.isElementPickerActive || this.pickerStart !== null;
  }

  private endPicker(): void {
    this.isElementPickerActive = false;
    this.pickerStart = null;
    this.pickerHoverId = null;
  }

  async togglePicker(): Promise<void> {
    if (this.pickerRequested) {
      this.cancelPicker();
      return;
    }
    if (!this.status.isDetected) return;
    writePref(PREF_FIRST_RUN_HINT, 'false');
    this.pickerError = null;
    const start = (this.pickerStart = {});
    const started = await this.debugHost.startPicker();
    if (this.pickerStart !== start) return;
    this.pickerStart = null;
    if (!started) return;
    this.isElementPickerActive = true;
    this.announcer.announce('Picker on. Click a component, Esc to cancel');
  }

  cancelPicker(): void {
    if (!this.pickerRequested) return;
    this.endPicker();
    this.debugHost.stopPicker();
    this.announcer.announce('Picker cancelled');
  }

  onComponentPicked(componentId: string, openInEditor = false): void {
    this.endPicker();
    this.announcePick = true;
    this.pickedForEditor = openInEditor ? componentId : null;
    this.selectPicked(componentId);
  }

  onPickerCancelled(): void {
    const requested = this.pickerRequested;
    this.endPicker();
    if (!requested) return;
    this.announcer.announce('Picker cancelled');
  }

  onPickerInterrupted(): void {
    this.endPicker();
    this.pickerError = 'Picker stopped: page reloaded';
  }

  protected selectPicked(componentId: string): void {
    this.debugHost.selectComponentByKey(componentId);
  }

  /** Where focus goes once a picked component is selected; the panel focuses its tree row instead. */
  protected focusPicked(): void {}

  toggleHoverHighlight(): void {
    this.applySetting('highlight', !this.hoverHighlight);
  }

  toggleUpdateHighlight(): void {
    this.applySetting('updateHighlight', !this.updateHighlight);
  }

  turnOnUpdateHighlight(): void {
    this.applySetting('updateHighlight', true);
  }

  turnOffUpdateHighlight(): void {
    this.applySetting('updateHighlight', false);
  }

  readonly retryUpdateHighlight = () => {
    void this.applyUpdateHighlight();
  };

  // The pref is kept on failure; the status only drives the error and Retry
  private async applyUpdateHighlight(): Promise<void> {
    const result = await this.debugHost.enableUpdateHighlight(this.updateHighlight, this.updateOutline);
    this.updateHighlightError = isHookCallError(result) ? couldNot('attach to bindings', result.error) : null;
  }

  // Selection

  onElementPicked(info: PickedElementInfo | null): void {
    if (!info) {
      this.clearSelection();
      return;
    }

    this.forgetValueReads();
    const element = info.customElementInfo;
    const attributes = info.customAttributesInfo ?? [];
    const shown = this.selectedElement;

    this.selectedElementTagName = info.__selectedElement ?? null;
    this.isShowingBindingContext = info.__isBindingContext === true;
    this.selectionBindings = this.isShowingBindingContext && Array.isArray(info.__ownBindings) ? info.__ownBindings : [];

    if (element) {
      this.selectedElement = normalizeControllerInfo(element);
      this.selectedElementAttributes = attributes;
      this.selectedNodeType = 'custom-element';
    } else if (attributes.length > 0) {
      this.selectedElement = normalizeControllerInfo(attributes[0]);
      this.selectedElementAttributes = [];
      this.selectedNodeType = 'custom-attribute';
    } else {
      this.clearSelection();
      this.selectedElementTagName = info.__selectedElement ?? null;
      return;
    }

    const componentKey = this.selectedComponentKey;
    if (shown && componentKey && componentKeyOf(shown) === componentKey) this.keepShownRows(shown, this.selectedElement!);
    if (componentKey) {
      this.watchSelected(componentKey);
      window.dispatchEvent(new CustomEvent<SelectionReport>(SELECTION_REPORT_EVENT, { detail: { componentId: componentKey, frameUrl: this.debugHost.frameURL ?? null } }));
    }
    this.scheduleValues();
    if (this.announcePick) {
      this.announcePick = false;
      this.announcer.announce(`Selected ${this.selectedElement?.name ?? ''}`);
      this.focusPicked();
    }
    if (this.pickedForEditor !== null && this.pickedForEditor === componentKey) {
      this.pickedForEditor = null;
      // The inspector has the component after the render
      queueTask(() => void this.inspector?.openPickedInEditor());
    }
  }

  /** Elements reports a component selected in the tree once more: its rows stay, and with them the focus and what is open */
  private keepShownRows(shown: IControllerInfo, next: IControllerInfo): void {
    const held = heldRows();
    for (const list of ['bindables', 'properties', 'overrideContext'] as const) next[list] = keepProperties(shown[list], next[list] ?? [], held);
  }

  get selectedComponentKey(): string | null {
    return componentKeyOf(this.selectedElement);
  }

  get selectedConsoleSlot(): number | null {
    const key = this.selectedComponentKey;
    return key ? this.consoleSlots[key] ?? null : null;
  }

  get outsideComponentLabel(): string | null {
    return this.selectedElement ? null : this.selectedElementTagName;
  }

  get bindingContextTag(): string | null {
    return this.isShowingBindingContext ? this.selectedElementTagName : null;
  }

  clearSelection(): void {
    this.watchSelected(null);
    this.forgetValueReads();
    this.selectedElement = null;
    this.selectedElementAttributes = [];
    this.selectedElementTagName = null;
    this.isShowingBindingContext = false;
    this.selectionBindings = [];
  }

  // Live state: pushes through vm.$observers when the hook can watch; everything else follows with the next read of the values

  private watchSelected(id: string | null): void {
    if (this.watchedId && this.watchedId !== id) void this.debugHost.unwatchComponent(this.watchedId);
    if (id && id !== this.watchedId) void this.debugHost.selectConsoleReference(id).then((slots) => this.applyConsoleSlots(slots));
    this.watchedId = id;
    if (id) void this.debugHost.watchComponent(id);
  }

  /** Whether the inspector can be seen; the panel also needs its Components tab */
  protected get inspectorShown(): boolean {
    return this.surfaceVisible && !this.settingsOpen;
  }

  // Shown values: read once a second while the inspector is shown; a row the user edits, or that a push changed during the read, stays

  /** Reads the values of the selected component at once; a read asked for while one is open follows it. `always` reads also while the page is stopped at a breakpoint */
  readValues(always = false): Promise<void> {
    this.clearValuesTimer();
    if (!this.valuesReadable) return Promise.resolve();
    this.readAlways ||= always;
    this.readAgain = true;
    return (this.valuesRead ??= this.runReads(this.valuesCycle));
  }

  private async runReads(cycle: number): Promise<void> {
    let pause: number | null = null;
    while (this.readAgain && cycle === this.valuesCycle) {
      this.readAgain = false;
      pause = this.valuesReadable ? await this.askValues(cycle) : null;
    }
    if (cycle !== this.valuesCycle) return;
    this.valuesRead = null;
    if (pause !== null && this.valuesReadable) this.scheduleValues(pause);
  }

  private get valuesReadable(): boolean {
    return this.inspectorShown && !!this.selectedElement && this.selectedElement.key !== '__binding_context__';
  }

  private scheduleValues(pause = VALUES_PAUSE_MS): void {
    this.clearValuesTimer();
    this.valuesTimer = setTimeout(() => void this.readValues(), pause);
  }

  private clearValuesTimer(): void {
    if (this.valuesTimer) clearTimeout(this.valuesTimer);
    this.valuesTimer = null;
  }

  /** Another selection or page: an answer still on its way is not shown, and the read may never answer */
  private forgetValueReads(): void {
    this.clearValuesTimer();
    this.valuesCycle++;
    this.valuesRead = null;
    this.readAgain = this.readAlways = this.valuesGone = false;
  }

  /** The pause before the next read, or null when the component is gone */
  private async askValues(cycle: number): Promise<number | null> {
    const key = this.selectedComponentKey!;
    const always = this.readAlways;
    this.readAlways = false;
    this.pushedNames.clear();
    const computed = this.inspector?.followsComputed ? this.inspector.computedProperties.flatMap(({ row }) => row ?? []) : null;
    const answer = await this.debugHost.readShownValues(key, {
      element: openLists(this.selectedElement!),
      attributes: this.selectedElementAttributes.filter((attr) => attr.instanceId).map((attr) => ({ id: attr.instanceId!, open: openLists(attr) })),
      computed: computed && openRows(computed),
      computedIds: Object.fromEntries((computed ?? []).filter((row) => row.isExpanded && row.debugId !== undefined).map((row) => [row.name, row.debugId!])),
      always,
    });
    if (cycle !== this.valuesCycle || key !== this.selectedComponentKey) return null;
    this.valuesGone = !answer;
    if (!answer) return null;
    if (isHookCallError(answer) || 'stopped' in answer) return VALUES_PAUSE_MS;
    this.showValues(key, answer);
    return answer.ms > VALUES_SLOW_MS ? Math.max(2 * VALUES_PAUSE_MS, answer.ms * VALUES_SLOW_FACTOR) : VALUES_PAUSE_MS;
  }

  private showValues(key: string, { element, attributes, computed }: ShownValues): void {
    const shown = this.selectedElement!;
    const held = heldRows();
    for (const row of [...(shown.bindables ?? []), ...(shown.properties ?? [])]) if (this.pushedNames.has(row.name)) held.add(row);
    let changed = false;
    const keepRows = (info: IControllerInfo, list: 'bindables' | 'properties' | 'overrideContext', next: Property[]) => {
      const rows = keepProperties(info[list], next, held, () => (changed = true));
      if (rows !== info[list]) info[list] = rows;
    };
    keepRows(shown, 'bindables', element.bindables);
    keepRows(shown, 'properties', element.properties);
    if (changed) this.inspector?.notifyPropertyChanged(key);
    // The context of a selected element can come from its own place in the page, which this read does not know
    if (element.overrideContext.length) keepRows(shown, 'overrideContext', element.overrideContext);
    if (shown.controller && element.controller.length) shown.controller.properties = keepProperties(shown.controller.properties, element.controller, held);
    for (const next of attributes) {
      const attribute = this.selectedElementAttributes.find((attr) => attr.instanceId === next.instanceId);
      if (!attribute) continue;
      keepRows(attribute, 'bindables', next.bindables);
      keepRows(attribute, 'properties', next.properties);
    }
    if (Array.isArray(computed)) this.inspector?.followComputed(computed, held);
  }

  async refreshConsoleSlots(): Promise<void> {
    this.applyConsoleSlots(await this.debugHost.getConsoleReferences());
  }

  private applyConsoleSlots(slots: ConsoleSlots | HookCallError): void {
    if (!Array.isArray(slots)) return;
    const mapped: Record<string, number> = {};
    slots.forEach((id, n) => {
      if (id) mapped[id] = n;
    });
    this.consoleSlots = mapped;
  }

  /** Also after dropped events, which may have been such a change */
  onTreeChanged(listener: (payload: TreeChangedPayload) => void): () => void {
    this.treeListeners.add(listener);
    return () => this.treeListeners.delete(listener);
  }

  onTimelineRows(listener: (rows: TimelineRow[], dropped: number) => void): () => void {
    this.timelineListeners.add(listener);
    return () => this.timelineListeners.delete(listener);
  }

  /** at: when the page turned it, on the clock of the events */
  onTimelineRecording(listener: (recording: boolean, agent?: boolean, at?: number) => void): () => void {
    this.recordingListeners.add(listener);
    return () => this.recordingListeners.delete(listener);
  }

  onNavigationEvents(listener: (events: HookEvent<RouterNavigationEvent>[]) => void): () => void {
    this.navigationListeners.add(listener);
    return () => this.navigationListeners.delete(listener);
  }

  onStoreActions(listener: (events: HookEvent<StoreActionRecord>[], dropped: number) => void): () => void {
    this.storeListeners.add(listener);
    return () => this.storeListeners.delete(listener);
  }

  /** Messages were logged since the last read; dropped events may have been such a notice too */
  onMessagesLogged(listener: () => void): () => void {
    this.messageListeners.add(listener);
    return () => this.messageListeners.delete(listener);
  }

  /** replace: drop every known count first (the setting changed) */
  onUpdateCounts(listener: (counts: Record<string, number>, replace: boolean, last?: UpdateCountsPayload['last']) => void): () => void {
    this.updateCountListeners.add(listener);
    return () => this.updateCountListeners.delete(listener);
  }

  private resetUpdateCounts(): void {
    this.updateCountListeners.forEach((listener) => listener({}, true));
  }

  onActivations(listener: (pending: ActivationsPendingPayload['items'], settled: ActivationSettledPayload[]) => void): () => void {
    this.activationListeners.add(listener);
    return () => this.activationListeners.delete(listener);
  }

  onErrors(listener: (entries: ErrorEntry[]) => void): () => void {
    this.errorListeners.add(listener);
    return () => this.errorListeners.delete(listener);
  }

  /** The plugin registry changed, or an app started and may bring built-in plugins */
  onPluginsChanged(listener: () => void): () => void {
    this.pluginListeners.add(listener);
    return () => this.pluginListeners.delete(listener);
  }

  /** frameOnly: the selected frame has reloaded, the page around it has not */
  onPageNavigated(listener: (frameOnly: boolean) => void): () => void {
    this.pageListeners.add(listener);
    return () => this.pageListeners.delete(listener);
  }

  /** The selected frame went away; the debug host already targets the top frame again */
  onFrameGone(): void | Promise<void> {
    void this.refreshDetectionState();
  }

  /** The sidebar moved to the frame of the Elements selection */
  onFrameChanged(): void {
    void this.refreshDetectionState();
    void this.refreshStars();
  }

  /** Reads the stars and root of the inspected page's origin; a failed read keeps the last origin and tries again */
  async refreshStars(retries = ORIGIN_RETRIES): Promise<void> {
    if (this.originTimer) clearTimeout(this.originTimer);
    this.originTimer = null;
    const read = ++this.originRead;
    let origin: string;
    try {
      origin = new URL(await this.debugHost.getPageUrl()).origin;
    } catch {
      // The reloading page may not answer an eval yet
      if (read === this.originRead && retries > 0) this.originTimer = setTimeout(() => void this.refreshStars(retries - 1), ORIGIN_RETRY_MS);
      return;
    }
    if (read !== this.originRead) return;
    this.editor.setOrigin(origin);
    void this.editor.readDefault();
    void this.refreshWorkspaceRoot(origin);
    if (this.status.isDetected) this.editor.claimOldRoot();
    if (origin === this.starsOrigin) return;
    this.starsOrigin = origin;
    this.readStars();
  }

  private readStars(): void {
    this.stars = this.starsOrigin ? readPref(starsKey(this.starsOrigin), parseStars, []) : [];
    this.onStarsChanged();
  }

  protected onStarsChanged(): void {}

  protected onTreeCachedChanged(): void {}

  /** No Star button while the page's origin is unknown */
  get starToggle(): (() => void) | null {
    return this.starsOrigin ? this.toggleStar : null;
  }

  get selectedStarred(): boolean {
    return !!this.selectedElement && this.stars.includes(starKeyOf(this.selectedElement));
  }

  readonly toggleStar = (): void => {
    if (!this.selectedElement?.name || !this.starsOrigin) return;
    const name = starKeyOf(this.selectedElement);
    this.stars = toggledStars(this.stars, name);
    writePref(starsKey(this.starsOrigin), JSON.stringify(this.stars));
    this.announcer.announce(`${this.stars.includes(name) ? 'Starred' : 'Unstarred'} ${name}`);
    this.onStarsChanged();
  };

  addExcludeRule(rule: ExcludeRule): void {
    const key = excludeRuleKey(rule);
    if (this.excludeRules.some((r) => excludeRuleKey(r) === key)) return;
    if (this.excludeRules.length >= MAX_EXCLUDE_RULES) {
      this.announcer.announce(`At most ${MAX_EXCLUDE_RULES} rules. Remove one first.`);
      return;
    }
    this.saveExcludeRules([...this.excludeRules, rule]);
    this.announcer.announce(`${excludeRuleName(rule)} rows will not be recorded`);
  }

  removeExcludeRule(rule: ExcludeRule): void {
    const key = excludeRuleKey(rule);
    this.saveExcludeRules(this.excludeRules.filter((r) => excludeRuleKey(r) !== key));
    this.announcer.announce(`${excludeRuleName(rule)} rows recorded again`);
  }

  private saveExcludeRules(rules: ExcludeRule[]): void {
    this.excludeRules = rules;
    writePref(PREF_EXCLUDE_RULES, JSON.stringify(rules));
  }

  /** The project folder the dev server publishes, used by Open in editor while no root is saved */
  protected async refreshWorkspaceRoot(origin: string): Promise<void> {
    this.editor.detectedRoot = await this.debugHost.detectWorkspaceRoot(origin);
  }

  onInspectedPageNavigated(): void {
    this.packageVersions = null;
    this.forgetValueReads();
    void this.refreshStars();
    this.pickerHoverId = null;
    this.pickedForEditor = null;
    this.pageListeners.forEach((listener) => listener(false));
  }

  onSelectedFrameReloaded(): void {
    this.pageListeners.forEach((listener) => listener(true));
  }

  onHookEvents(events: HookEvent[], dropped = 0): void {
    // an app that starts late would otherwise wait for the next detection poll
    if (!this.status.isDetected && events.some((event) => event.kind === 'app-started' || event.kind === 'tree-changed')) void this.refreshDetectionState();
    // A reload keeps the detection state, and its first read can come before the scripts of the page
    if (events.some((event) => event.kind === 'app-started')) void this.editor.readDefault();
    const rows = events.filter((event) => event.kind === 'timeline').map((event) => event.payload as TimelineRow);
    if (rows.length) this.timelineListeners.forEach((listener) => listener(rows, dropped));
    const turned = events.filter((event): event is HookEvent<{ recording: boolean; agent?: boolean }> => event.kind === 'timeline-config').pop();
    if (turned) this.recordingListeners.forEach((listener) => listener(turned.payload.recording, turned.payload.agent, turned.t));
    const navigations = events.filter((event): event is HookEvent<RouterNavigationEvent> => event.kind === 'navigation');
    if (navigations.length) this.navigationListeners.forEach((listener) => listener(navigations));
    const actions = events.filter((event): event is HookEvent<StoreActionRecord> => event.kind === 'store-action');
    if (actions.length) this.storeListeners.forEach((listener) => listener(actions, dropped));
    if (dropped || events.some((event) => event.kind === 'message-logged')) this.messageListeners.forEach((listener) => listener());
    const errors = events.filter((event) => event.kind === 'error').map((event) => event.payload as ErrorEntry);
    if (errors.length) {
      this.errorListeners.forEach((listener) => listener(errors));
      this.inspector?.notifyErrors(errors);
    }
    if (dropped && !events.some((event) => event.kind === 'tree-changed')) this.treeListeners.forEach((listener) => listener({ added: [], removed: [] }));
    let readAgain = false;
    for (const event of events) {
      if (event.kind === 'tree-changed') this.treeListeners.forEach((listener) => listener(event.payload as TreeChangedPayload));
      else if (event.kind === 'property-changed') readAgain = this.applyPropertyPush(event.payload as PropertyChangedPayload) || readAgain;
      else if (event.kind === 'watch-stopped') this.applyWatchStopped(event.payload as WatchStoppedPayload);
      else if (event.kind === 'picker-hover' && this.pickerRequested) this.pickerHoverId = (event.payload as PickerHoverPayload).componentId;
      else if (event.kind === 'update-counts') {
        const { counts, last } = event.payload as UpdateCountsPayload;
        this.updateCountListeners.forEach((listener) => listener(counts, false, last));
        this.inspector?.notifyUpdateCounts(counts);
      }
    }
    // A component that was gone may be back in the page
    if (readAgain || (this.valuesGone && events.some((event) => event.kind === 'tree-changed'))) void this.readValues();
    const pending = events.filter((event) => event.kind === 'activations-pending').flatMap((event) => (event.payload as ActivationsPendingPayload).items);
    const settled = events.filter((event) => event.kind === 'activation-settled').map((event) => event.payload as ActivationSettledPayload);
    if (pending.length || settled.length) {
      this.activationListeners.forEach((listener) => listener(pending, settled));
      this.inspector?.notifyActivations(pending.map((item) => item.componentId), settled);
    }
    if (events.some((event) => event.kind === 'plugins-changed' || event.kind === 'app-started')) {
      this.inspector?.notifyPluginsChanged();
      this.pluginListeners.forEach((listener) => listener());
    }
  }

  onValueWritten(componentKey: string): void {
    if (componentKey === this.selectedComponentKey) void this.readValues(true);
  }

  private applyWatchStopped({ componentId, path, segment }: WatchStoppedPayload): void {
    this.announcer.announce(`Stopped the watch on ${path.join('.')}: ${segment} was replaced.`);
    if (componentId !== this.selectedComponentKey || !this.selectedElement) return;
    let rows: Property[] | undefined = [...(this.selectedElement.bindables ?? []), ...(this.selectedElement.properties ?? [])];
    let row: Property | undefined;
    for (const name of path) {
      row = rows?.find((p) => p.name === name);
      rows = row?.expandedValue?.properties;
    }
    if (row) row.watch = null;
  }

  /** True when the pushed row turned into an object or collection, so its values must be read again for it to expand */
  private applyPropertyPush(payload: PropertyChangedPayload): boolean {
    const element = this.selectedElement;
    if (!element || payload.componentId !== this.selectedComponentKey) return false;
    this.inspector?.notifyPropertyChanged(payload.componentId);
    this.pushedNames.add(payload.propertyName);
    const row = [...(element.bindables ?? []), ...(element.properties ?? [])].find((p) => p.name === payload.propertyName);
    return !!row && applyPushedValue(row, payload.newValue, payload.newType);
  }

  // Settings

  readonly onSettingChange = (key: SettingKey, value: SettingValue) => this.applySetting(key, value);
  readonly onSettingsClose = () => this.closeSettings();

  /** What the Settings page covers and Back returns to */
  protected get settingsReturnName(): string {
    return 'inspector';
  }

  get settingsBackLabel(): string {
    return `Back to ${this.settingsReturnName}`;
  }

  toggleSettings(): void {
    if (this.settingsOpen) this.closeSettings();
    else this.openSettings(null);
  }

  closeSettings(): void {
    this.performanceTrackError = null;
    if (!this.settingsOpen) return;
    this.settingsOpen = false;
    this.onSettingsToggled();
    this.settingsButton?.focus();
    const top = this.scrollBeforeSettings;
    queueTask(() => document.scrollingElement?.scrollTo(0, top));
    const name = this.settingsReturnName;
    this.announcer.announce(name.charAt(0).toUpperCase() + name.slice(1));
  }

  protected onSettingsToggled(): void {
    void this.readValues();
  }

  applySetting(key: SettingKey, value: SettingValue): void {
    switch (key) {
      case 'follow':
        this.followChromeSelection = value === true;
        writePref(PREF_FOLLOW_SELECTION, String(this.followChromeSelection));
        if (this.followChromeSelection) this.debugHost.refreshSelection();
        this.announcer.announce(`Follow Elements selection ${this.followChromeSelection ? 'on' : 'off'}`);
        break;
      case 'highlight':
        this.hoverHighlight = value === true;
        writePref(PREF_HOVER_HIGHLIGHT, String(this.hoverHighlight));
        this.announcer.announce(`Highlight on hover ${this.hoverHighlight ? 'on' : 'off'}`);
        break;
      case 'performanceTrack':
        void this.applyPerformanceTrack(value === true);
        break;
      case 'updateHighlight':
        this.updateHighlight = value === true;
        writePref(PREF_UPDATE_HIGHLIGHT, String(this.updateHighlight));
        this.announcer.announce(`Track updates ${this.updateHighlight ? 'on' : 'off'}`);
        this.resetUpdateCounts();
        void this.applyUpdateHighlight();
        break;
      case 'updateOutline':
        this.updateOutline = value === true;
        writePref(PREF_UPDATE_OUTLINE, String(this.updateOutline));
        this.announcer.announce(`Outline updates ${this.updateOutline ? 'on' : 'off'}`);
        if (this.updateHighlight) void this.applyUpdateHighlight();
        break;
      case 'recordOrigins':
        this.recordOrigins = value === true;
        writePref(PREF_RECORD_ORIGINS, String(this.recordOrigins));
        void this.debugHost.setOriginCapture(this.recordOrigins);
        this.announcer.announce(`Record where actions and messages come from ${this.recordOrigins ? 'on' : 'off'}`);
        break;
      case 'treeHide':
        this.treeHide = value as TreeHide;
        writePref(PREF_TREE_HIDE, JSON.stringify(this.treeHide));
        this.announcer.announce(treeHideAnnouncement(this.treeHide));
        break;
      case 'treeCached':
        this.treeCached = value === true;
        writePref(PREF_TREE_CACHED, String(this.treeCached));
        this.announcer.announce(`Hidden (cached) components ${this.treeCached ? 'shown' : 'not shown'}`);
        this.onTreeCachedChanged();
        break;
      case 'hideKeys':
        this.hideKeys = value as string;
        writePref(PREF_HIDE_KEYS, this.hideKeys);
        this.announcer.announce(this.hideKeys ? `Hiding values of keys matching ${this.hideKeys}` : 'Exports keep every value');
        break;
      case 'agentActions':
        this.agentActions = value === true;
        writePref(PREF_AGENT_ACTIONS, String(this.agentActions));
        this.announcer.announce(`${AGENT_ACTIONS_LABEL} ${this.agentActions ? 'on' : 'off'}`);
        break;
      case 'editor': {
        const root = (value as EditorPrefs).root.trim();
        const rootChanged = root !== this.editor.prefs.root.trim();
        this.editor.save(value as EditorPrefs);
        this.announcer.announce(rootChanged && root ? `Project root set to ${root}` : 'Editor settings saved');
        break;
      }
    }
  }

  // Optimistic: the box flips at once and reverts only when the page rejects the flag
  private async applyPerformanceTrack(enabled: boolean): Promise<void> {
    this.performanceTrack = enabled;
    const result = await this.debugHost.configurePerformanceTrack({ enabled });
    if (isHookCallError(result)) {
      this.performanceTrack = !enabled;
      this.performanceTrackError = result.error;
      return;
    }
    this.performanceTrack = result.enabled;
    this.performanceTrackError = null;
    writePref(PREF_PERFORMANCE_TRACK, String(result.enabled));
    this.announcer.announce(`Aurelia performance track ${result.enabled ? 'on' : 'off'}`);
  }

  /** Opens the Settings page with focus on one field, for links such as "Change limit" or an unset editor. */
  openSettings(fieldId: string | null): void {
    this.settingsFocus = fieldId;
    if (this.settingsOpen) {
      this.settings?.focus(fieldId);
      return;
    }
    this.cancelPicker();
    this.scrollBeforeSettings = document.scrollingElement?.scrollTop ?? 0;
    this.settingsOpen = true;
    void this.editor.readDefault();
    void this.debugHost.getPackageVersions().then((versions) => (this.packageVersions = versions));
    this.onSettingsToggled();
    this.announcer.announce('Settings');
  }

  private restoreSettings(): void {
    this.followChromeSelection = this.followsElements && readPref(PREF_FOLLOW_SELECTION, parseBoolean, true);
    this.hoverHighlight = readPref(PREF_HOVER_HIGHLIGHT, parseBoolean, true);
    this.performanceTrack = readPref(PREF_PERFORMANCE_TRACK, parseBoolean, false);
    this.updateHighlight = readPref(PREF_UPDATE_HIGHLIGHT, parseBoolean, false);
    this.updateOutline = readPref(PREF_UPDATE_OUTLINE, parseBoolean, false);
    this.recordOrigins = readPref(PREF_RECORD_ORIGINS, parseBoolean, true);
    this.treeHide = readPref(PREF_TREE_HIDE, parseTreeHide, SHOW_ALL_ROWS);
    this.treeCached = readPref(PREF_TREE_CACHED, parseBoolean, false);
    this.hideKeys = readHideKeys();
    this.agentActions = readPref(PREF_AGENT_ACTIONS, parseBoolean, false);
    this.excludeRules = readExcludeRules();
    this.editor.load();
  }

  private syncSetting(key: string | null): void {
    if (![PREF_FOLLOW_SELECTION, PREF_HOVER_HIGHLIGHT, PREF_PERFORMANCE_TRACK, PREF_UPDATE_HIGHLIGHT, PREF_UPDATE_OUTLINE, PREF_RECORD_ORIGINS, PREF_TREE_HIDE, PREF_TREE_CACHED, PREF_EDITOR, PREF_HIDE_KEYS, PREF_AGENT_ACTIONS, PREF_EXCLUDE_RULES].includes(key ?? '')) return;
    const { updateHighlight, updateOutline } = this;
    this.restoreSettings();
    this.applyTheme();
    if (updateHighlight !== this.updateHighlight) this.resetUpdateCounts();
    else if (updateOutline !== this.updateOutline && this.updateHighlight) void this.applyUpdateHighlight();
  }
}

function treeHideAnnouncement(hide: TreeHide): string {
  const hidden = [
    hide.templateControllers && 'template controllers',
    hide.attributes && 'custom attributes',
    hide.framework && 'framework elements',
    hide.namesOn && nameRulePattern(hide.names) && `components matching ${hide.names}`,
  ].filter(Boolean);
  return hidden.length ? `Tree rows hidden: ${hidden.join(', ')}` : 'All tree rows shown';
}

function normalizeControllerInfo(info: IControllerInfo): IControllerInfo {
  info.bindables = info.bindables ?? [];
  info.properties = info.properties ?? [];
  info.overrideContext = info.overrideContext ?? [];
  return info;
}

const openRows = (rows: Array<Property | undefined> | undefined): OpenRows =>
  (rows ?? []).flatMap((row): OpenRows => (row?.isExpanded && row.debugId !== undefined ? [[row.name, openRows(row.expandedValue?.properties)]] : []));

const openLists = (info: IControllerInfo): ShownValuesAsk['element'] => ({
  bindables: openRows(info.bindables),
  properties: openRows(info.properties),
  overrideContext: openRows(info.overrideContext),
  controller: openRows(info.controller?.properties),
});
