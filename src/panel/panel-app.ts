import { ICustomElementViewModel, observable } from 'aurelia';
import { DevtoolsShell } from '../sidebar/devtools-shell';
import { PREF_PANEL_TAB, readPref, writePref } from '../sidebar/preferences';
import { OpenPanelMessage, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail } from '../shared/types';
import { ComponentsTab } from './tabs/components-tab';
import { PlaceholderTab } from './tabs/placeholder-tab';

export interface PanelTab {
  id: string;
  label: string;
  component: unknown;
}

export const PANEL_TABS: PanelTab[] = [
  { id: 'components', label: 'Components', component: ComponentsTab },
  { id: 'timeline', label: 'Timeline', component: PlaceholderTab },
  { id: 'router', label: 'Router', component: PlaceholderTab },
  { id: 'services', label: 'Services', component: PlaceholderTab },
  { id: 'store', label: 'Store', component: PlaceholderTab },
];

const parseTab = (raw: string): string | undefined => (PANEL_TABS.some((tab) => tab.id === raw) ? raw : undefined);
const CYCLE_KEYS: Record<string, number> = { '[': -1, ']': 1 };

export class PanelApp extends DevtoolsShell implements ICustomElementViewModel {
  readonly tabs = PANEL_TABS;
  @observable activeTab = readPref(PREF_PANEL_TAB, parseTab, 'components');
  componentsTab: ComponentsTab | null = null;
  pendingComponentId: string | null = null;

  private readonly onVisibility = (event: Event) =>
    this.setVisible((event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false);

  private readonly onKeydown = (event: KeyboardEvent) => {
    const step = event.ctrlKey ? CYCLE_KEYS[event.key] : undefined;
    if (!step) return;
    event.preventDefault();
    const index = this.tabs.findIndex((tab) => tab.id === this.activeTab);
    this.activeTab = this.tabs[(index + step + this.tabs.length) % this.tabs.length].id;
  };

  get shell(): PanelApp {
    return this;
  }

  activeTabChanged(id: string): void {
    writePref(PREF_PANEL_TAB, id);
  }

  override attaching(): void {
    super.attaching();
    this.unsubscribers.push(
      this.debugHost.onRuntimeMessage('au-devtools:open-panel', (message) => this.onOpenPanel(message as OpenPanelMessage))
    );
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.addEventListener('keydown', this.onKeydown);
  }

  override detaching(): void {
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.removeEventListener('keydown', this.onKeydown);
    super.detaching();
  }

  setVisible(visible: boolean): void {
    if (visible) {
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

  private onOpenPanel(message: OpenPanelMessage): void {
    if (!message.componentId || message.tabId !== this.debugHost.getInspectedTabId()) return;
    this.selectComponent(message.componentId);
  }
}
