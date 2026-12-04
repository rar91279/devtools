import { ICustomElementViewModel, observable } from 'aurelia';
import { DevtoolsShell } from '../sidebar/devtools-shell';
import {
  DEFAULT_TIMELINE_BUFFER,
  PREF_PANEL_TAB,
  PREF_TIMELINE_BUFFER,
  clampBufferSize,
  parseBufferSize,
  readPref,
  writePref,
} from '../sidebar/preferences';
import type { SettingKey, SettingValue, SettingsPopover } from '../sidebar/components/settings-popover';
import { InspectedFrame, OpenPanelMessage, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail, isHookCallError } from '../shared/types';
import { ComponentsTab } from './tabs/components-tab';
import { TimelineTab } from './tabs/timeline-tab';
import { ProfilerTab } from './tabs/profiler-tab';
import { RouterTab } from './tabs/router-tab';
import { ServicesTab, type PendingContainer } from './tabs/services-tab';
import { StoreTab } from './tabs/store-tab';
import { MessagingTab } from './tabs/messaging-tab';
import { PluginsTab } from './tabs/plugins-tab';

export interface PanelTab {
  id: string;
  label: string;
  component: unknown;
  title: string;
  recording?: boolean;
}

export const PANEL_TABS: PanelTab[] = [
  { id: 'components', label: 'Components', title: "Components: the component tree and the selected component's state (Alt+[ / Alt+] to switch tabs)", component: ComponentsTab },
  { id: 'timeline', label: 'Timeline', title: 'Timeline: DOM events, event bus messages, lifecycle hooks and navigations over time (Alt+[ / Alt+] to switch tabs)', component: TimelineTab },
  { id: 'profiler', label: 'Profiler', title: 'Profiler: how long components take to activate, deactivate and update while recording (Alt+[ / Alt+] to switch tabs)', component: ProfilerTab },
  { id: 'router', label: 'Router', title: 'Router: the current route, the route table and the navigation history (Alt+[ / Alt+] to switch tabs)', component: RouterTab },
  { id: 'services', label: 'Services', title: 'Services: DI registrations per container, with their lifetime and state (Alt+[ / Alt+] to switch tabs)', component: ServicesTab },
  { id: 'store', label: 'Store', title: 'Store: state and dispatched actions of @aurelia/state and aurelia-store stores, with time travel (Alt+[ / Alt+] to switch tabs)', component: StoreTab },
  { id: 'messaging', label: 'Messaging', title: 'Messaging: event aggregator messages and their subscribers (Alt+[ / Alt+] to switch tabs)', component: MessagingTab },
];

const PLUGINS_TAB: PanelTab = { id: 'plugins', label: 'Plugins', title: 'Plugins: panels added by Aurelia plugins and by this app (Alt+[ / Alt+] to switch tabs)', component: PluginsTab };

const PLUGIN_RETRIES = 5;
const PLUGIN_RETRY_MS = 1000;

const parseTab = (raw: string): string | undefined => (PANEL_TABS.some((tab) => tab.id === raw) ? raw : undefined);
// Physical keys, so de-DE (Ü and +) works; Ctrl+[ / Ctrl+] stay with DevTools panel switching
const CYCLE_CODES: Record<string, number> = { BracketLeft: -1, BracketRight: 1 };
const isTextField = (target: EventTarget | null) => target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

export class PanelApp extends DevtoolsShell implements ICustomElementViewModel {
  readonly tabs: PanelTab[] = PANEL_TABS.map((tab) => ({ ...tab }));
  @observable activeTab = readPref(PREF_PANEL_TAB, parseTab, 'components');
  componentsTab: ComponentsTab | null = null;
  pendingComponentId: string | null = null;
  servicesTab: ServicesTab | null = null;
  messagingTab: MessagingTab | null = null;
  pluginsTab: PluginsTab | null = null;
  private pluginRetries = 0;
  pendingContainer: PendingContainer | null = null;
  timelineBufferSize = readPref(PREF_TIMELINE_BUFFER, parseBufferSize, DEFAULT_TIMELINE_BUFFER);
  timelineTab: { onBufferSizeChanged(size: number): void } | null = null;
  settings: SettingsPopover | null = null;
  frames: InspectedFrame[] = [];
  /** url of the inspected iframe, null for the top frame */
  selectedFrame: string | null = null;
  /** false while switching frames, so every tab mounts again against the new frame */
  tabsShown = true;
  private visible = true;

  private readonly onVisibility = (event: Event) =>
    this.setVisible((event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false);

  readonly cycleShortcuts = 'Alt+BracketLeft Alt+BracketRight';

  private readonly onKeydown = (event: KeyboardEvent) => {
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || isTextField(event.target)) return;
    const step = CYCLE_CODES[event.code];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    const index = this.tabs.findIndex((tab) => tab.id === this.activeTab);
    this.activeTab = this.tabs[(index + step + this.tabs.length) % this.tabs.length].id;
  };

  get showFrameSelect(): boolean {
    return this.frames.some((frame) => frame.url !== null && frame.apps > 0);
  }

  get showTabs(): boolean {
    return this.isDetected && this.tabsShown;
  }

  async refreshFrames(): Promise<void> {
    const frames = await this.debugHost.listFrames();
    if (JSON.stringify(frames) !== JSON.stringify(this.frames)) this.frames = frames;
    const current = this.debugHost.frameURL ?? null;
    if (current !== null && !frames.some((frame) => frame.url === current && frame.apps > 0)) return this.onFrameGone();
    this.selectedFrame = current;
  }

  async chooseFrame(): Promise<void> {
    const frame = this.frames.find((f) => f.url === this.selectedFrame);
    await this.switchFrame(this.selectedFrame);
    this.announcer.announce(`Inspecting ${frame?.label ?? 'Top frame'}.`);
  }

  override async onFrameGone(): Promise<void> {
    await this.switchFrame(null);
    this.announcer.announce('The selected frame is gone. Showing the top frame.');
    void this.refreshFrames();
  }

  private async switchFrame(url: string | null): Promise<void> {
    this.selectedFrame = url;
    this.tabsShown = false;
    this.clearSelection();
    await this.debugHost.selectFrame(url, 'panel');
    await this.refreshDetectionState();
    this.tabsShown = true;
    void this.refreshPluginsTab();
  }

  override onInspectedPageNavigated(): void {
    super.onInspectedPageNavigated();
    this.selectedFrame = null;
    void this.refreshFrames();
  }

  get shell(): PanelApp {
    return this;
  }

  activeTabChanged(id: string): void {
    writePref(PREF_PANEL_TAB, id);
    this.servicesTab?.onTabActive();
    this.messagingTab?.onTabActive();
    this.pluginsTab?.onTabActive();
  }

  /** Shows the Plugins tab only while a plugin panel exists; plugins are listed without calling them */
  async refreshPluginsTab(): Promise<void> {
    const list = await this.debugHost.getPlugins();
    // shortcut: detection can finish before DevTools installs the hook, so retry a few times; a hook-ready event would replace this
    if (!Array.isArray(list)) {
      if (this.pluginRetries++ < PLUGIN_RETRIES) setTimeout(() => void this.refreshPluginsTab(), PLUGIN_RETRY_MS);
      return;
    }
    this.pluginRetries = 0;
    const show = Array.isArray(list) && list.some((plugin) => plugin.hasPanel);
    const index = this.tabs.findIndex((tab) => tab.id === PLUGINS_TAB.id);
    if (show && index < 0) this.tabs.push({ ...PLUGINS_TAB });
    if (show || index < 0) return;
    this.tabs.splice(index, 1);
    if (this.activeTab !== PLUGINS_TAB.id) return;
    this.activeTab = 'components';
    this.announcer.announce('Plugins tab closed: no plugin panels on this page.');
  }

  protected override onDetected(): void {
    void this.refreshPluginsTab();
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
      this.announcer.announce(`Could not find the container of ${componentName ?? componentId}`);
      return;
    }
    this.activeTab = 'services';
    if (this.servicesTab) void this.servicesTab.showContainer(lookup, componentName);
    else this.pendingContainer = { lookup, componentName };
  };

  override attaching(): void {
    super.attaching();
    this.unsubscribers.push(
      this.debugHost.onRuntimeMessage('au-devtools:open-panel', (message) => this.onOpenPanel(message as OpenPanelMessage)),
      this.onPluginsChanged(() => void this.refreshPluginsTab()),
      this.onPageNavigated(() => void this.refreshPluginsTab()),
      this.debugHost.onFrameDocumentAdded(() => {
        if (this.visible) void this.refreshFrames();
      })
    );
    void this.refreshFrames();
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.addEventListener('keydown', this.onKeydown, true);
  }

  override detaching(): void {
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.removeEventListener('keydown', this.onKeydown, true);
    super.detaching();
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) {
      void this.refreshFrames();
      this.startDetectionPolling();
      this.status.start();
    } else {
      this.stopDetectionPolling();
      this.status.stop();
      this.announcer.dispose();
    }
    this.debugHost.setActive(visible);
  }

  protected override selectPicked(componentId: string): void {
    this.selectComponent(componentId);
  }

  /** Cross-tab entry point: shows the Components tab and selects, reveals and focuses the row. */
  selectComponent(componentId: string): void {
    this.activeTab = 'components';
    if (this.componentsTab) this.componentsTab.selectComponent(componentId);
    else this.pendingComponentId = componentId;
  }

  override applySetting(key: SettingKey, value: SettingValue): void {
    if (key !== 'bufferSize') {
      super.applySetting(key, value);
      return;
    }
    this.timelineBufferSize = clampBufferSize(Number(value), this.timelineBufferSize);
    writePref(PREF_TIMELINE_BUFFER, String(this.timelineBufferSize));
    this.announcer.announce(`Timeline buffer size set to ${this.timelineBufferSize}`);
    this.timelineTab?.onBufferSizeChanged(this.timelineBufferSize);
  }

  /** Opens the settings with focus on one field, for in-tab links such as "Change buffer size". */
  openSettings(fieldId: string): void {
    this.settings?.open(fieldId);
  }

  setTimelineRecording(recording: boolean): void {
    const tab = this.tabs.find((t) => t.id === 'timeline');
    if (tab) tab.recording = recording;
  }

  private onOpenPanel(message: OpenPanelMessage): void {
    if (!message.componentId || message.tabId !== this.debugHost.getInspectedTabId()) return;
    this.selectComponent(message.componentId);
  }
}
