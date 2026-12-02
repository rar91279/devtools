import { ICustomElementViewModel, resolve } from 'aurelia';
import { DebugHostConsumer, SearchResult } from './sidebar-debug-host';
import { IDebugHost } from './di';
import { applyTheme, resolveTheme } from './theme';
import { PREF_FOLLOW_SELECTION, parseBoolean, readPref, writePref } from './preferences';
import { DetectionState, DetectionStatus } from './detection-status';
import { IAnnouncer } from './announcer';
import { noticeHeading } from './components/state-notice';
import { SelectedNodeType, componentKeyOf } from './components/inspector-view';
import {
  AureliaInfo,
  ComponentTreeNode,
  ComponentTreeRow,
  IControllerInfo,
  PropertyChangeRecord,
  PropertySnapshot,
} from '../shared/types';

export type { DetectionState } from './detection-status';
export type { SelectedNodeType } from './components/inspector-view';

export interface PickedElementInfo extends AureliaInfo {
  __selectedElement?: string | null;
  __isBindingContext?: boolean;
}

const DETECTION_POLL_MS = 2000;
const PROPERTY_POLL_MS = 500;

export class SidebarApp implements ICustomElementViewModel, DebugHostConsumer {
  readonly status = new DetectionStatus();
  readonly announcer = resolve(IAnnouncer);

  selectedElement: IControllerInfo | null = null;
  selectedElementAttributes: IControllerInfo[] = [];
  selectedNodeType: SelectedNodeType = 'custom-element';
  selectedElementTagName: string | null = null;
  isShowingBindingContext = false;

  isElementPickerActive = false;
  followChromeSelection = true;

  componentTree: ComponentTreeNode[] = [];
  expandedTreeKeys: Record<string, boolean> = {};
  selectedTreeNodeKey: string | null = null;
  isTreePanelExpanded = true;

  searchQuery = '';
  searchResults: SearchResult[] = [];
  isSearchOpen = false;
  activeSearchIndex = -1;

  private readonly debugHost = resolve(IDebugHost);
  private detectionTimer: ReturnType<typeof setInterval> | null = null;
  private unsubscribers: Array<() => void> = [];
  private searchSequence = 0;
  private darkQuery: MediaQueryList | null = null;
  private readonly onColorSchemeChange = () => this.applyTheme();

  attaching(): void {
    this.darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
    this.darkQuery?.addEventListener('change', this.onColorSchemeChange);
    this.applyTheme();
    this.followChromeSelection = readPref(PREF_FOLLOW_SELECTION, parseBoolean, this.followChromeSelection);

    this.unsubscribers.push(
      this.debugHost.onRuntimeMessage('au-devtools:property-change', (message) =>
        this.onPropertyChanges(message.changes, message.snapshot)
      ),
      this.debugHost.onRuntimeMessage('au-devtools:tree-change', () => this.loadComponentTree())
    );

    this.debugHost.attach(this);
    this.status.start();
    this.refreshDetectionState();
    this.detectionTimer = setInterval(() => this.pollDetection(), DETECTION_POLL_MS);
    this.loadComponentTree();
  }

  detaching(): void {
    if (this.detectionTimer) {
      clearInterval(this.detectionTimer);
      this.detectionTimer = null;
    }
    this.status.stop();
    this.announcer.dispose();
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.darkQuery?.removeEventListener('change', this.onColorSchemeChange);
    this.debugHost.detach();
  }

  private applyTheme(): void {
    applyTheme(document.documentElement, resolveTheme('auto', this.debugHost.getThemeName(), this.darkQuery?.matches === true));
  }

  // Detection

  get detectionState(): DetectionState {
    return this.status.state;
  }

  set detectionState(state: DetectionState) {
    this.status.state = state;
  }

  get extensionInvalidated(): boolean {
    return this.status.invalidated;
  }

  set extensionInvalidated(invalidated: boolean) {
    this.status.invalidated = invalidated;
  }

  get hasPreHook(): boolean {
    return this.status.hasPreHook;
  }

  set hasPreHook(hasPreHook: boolean) {
    this.status.hasPreHook = hasPreHook;
  }

  get aureliaVersion(): number | null {
    return this.status.version;
  }

  get earlyEventsNote(): string | null {
    const { count, dropped } = this.status.earlyEvents;
    if (!count) return null;
    const events = `${count} early ${count === 1 ? 'event' : 'events'}`;
    return dropped > 0 ? `${events}, ${dropped} dropped (buffer limit)` : events;
  }

  reloadPage(): void {
    this.debugHost.reloadInspectedPage();
  }

  get isDetected(): boolean {
    return this.status.isDetected;
  }

  get versionLabel(): string {
    return this.aureliaVersion ? `Aurelia ${this.aureliaVersion}` : 'Aurelia';
  }

  async refreshDetectionState(): Promise<void> {
    const snapshot = await this.debugHost.getDetectionState();
    if (!snapshot) return;

    const previous = this.detectionState;
    const previousNotice = this.status.notice;
    this.status.update(snapshot);
    this.announceDetection(previous, previousNotice);

    if (previous !== 'detected' && this.detectionState === 'detected') {
      this.loadComponentTree();
      if (this.followChromeSelection) this.debugHost.refreshSelection();
    }
  }

  private announceDetection(previous: DetectionState, previousNotice: string | null): void {
    if (this.status.isDetected) {
      if (previous !== 'detected') this.announcer.announce(`${this.versionLabel} app detected`);
      return;
    }
    const notice = this.status.notice;
    if (notice && notice !== previousNotice) this.announcer.announce(noticeHeading(notice)!);
  }

  private pollDetection(): void {
    if (this.checkExtensionInvalidated()) {
      if (this.detectionTimer) clearInterval(this.detectionTimer);
      this.detectionTimer = null;
      return;
    }
    this.refreshDetectionState();
  }

  checkExtensionInvalidated(): boolean {
    if (this.debugHost.isRuntimeAvailable()) return false;
    this.extensionInvalidated = true;
    return true;
  }

  // Selection

  onElementPicked(info: PickedElementInfo | null): void {
    this.isElementPickerActive = false;
    this.debugHost.stopElementPicker();

    if (!info) {
      this.clearSelection();
      return;
    }

    const element = info.customElementInfo;
    const attributes = info.customAttributesInfo ?? [];

    this.selectedElementTagName = info.__selectedElement ?? null;
    this.isShowingBindingContext = info.__isBindingContext === true;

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
      return;
    }

    const componentKey = this.selectedComponentKey;
    if (componentKey) {
      this.debugHost.startPropertyWatching({ componentKey, pollInterval: PROPERTY_POLL_MS });
      this.selectedTreeNodeKey = componentKey;
    }

    if (!this.componentTree.length) {
      this.loadComponentTree();
    }
  }

  get selectedComponentKey(): string | null {
    return componentKeyOf(this.selectedElement);
  }

  get selectedKindLabel(): string {
    return this.selectedNodeType === 'custom-attribute' ? 'custom attribute' : 'custom element';
  }

  get bindingContextTag(): string | null {
    return this.isShowingBindingContext ? this.selectedElementTagName : null;
  }

  clearSelection(): void {
    this.debugHost.stopPropertyWatching();
    this.selectedElement = null;
    this.selectedElementAttributes = [];
    this.selectedElementTagName = null;
    this.isShowingBindingContext = false;
  }

  onPropertyChanges(changes: PropertyChangeRecord[] | undefined, snapshot: PropertySnapshot | undefined): void {
    if (!changes?.length || !this.selectedElement) return;

    const selectedKey = this.selectedComponentKey;
    if (!selectedKey || snapshot?.componentKey !== selectedKey) return;

    for (const change of changes) {
      const bindable = this.selectedElement.bindables?.find((b) => b.name === change.propertyName);
      if (bindable) {
        bindable.value = change.newValue;
        continue;
      }
      const property = this.selectedElement.properties?.find((p) => p.name === change.propertyName);
      if (property) {
        property.value = change.newValue;
      }
    }
  }

  // Toolbar

  toggleElementPicker(): void {
    this.isElementPickerActive = !this.isElementPickerActive;
    if (this.isElementPickerActive) {
      this.debugHost.startElementPicker();
    } else {
      this.debugHost.stopElementPicker();
    }
  }

  toggleFollowChromeSelection(): void {
    this.followChromeSelection = !this.followChromeSelection;
    writePref(PREF_FOLLOW_SELECTION, String(this.followChromeSelection));
    if (this.followChromeSelection) {
      this.debugHost.refreshSelection();
    }
  }

  // Search

  onSearchInput(event: Event): void {
    this.searchQuery = (event.target as HTMLInputElement).value;
    this.runSearch();
  }

  async runSearch(): Promise<void> {
    const query = this.searchQuery.trim().toLowerCase();
    const sequence = ++this.searchSequence;

    if (!query) {
      this.searchResults = [];
      this.isSearchOpen = false;
      this.activeSearchIndex = -1;
      return;
    }

    const results = await this.debugHost.searchComponents(query);
    if (sequence !== this.searchSequence) return;

    this.searchResults = results;
    this.isSearchOpen = true;
    this.activeSearchIndex = results.length ? 0 : -1;
  }

  openSearch(): void {
    if (this.searchQuery.trim() && this.searchResults.length) {
      this.isSearchOpen = true;
    }
  }

  closeSearch(): void {
    this.isSearchOpen = false;
  }

  onSearchKeydown(event: KeyboardEvent): void {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.openSearch();
        this.moveSearchSelection(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.moveSearchSelection(-1);
        break;
      case 'Enter': {
        const result = this.searchResults[this.activeSearchIndex] ?? this.searchResults[0];
        if (result) {
          event.preventDefault();
          this.selectSearchResult(result);
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        this.clearSearch();
        break;
    }
  }

  private moveSearchSelection(delta: number): void {
    const count = this.searchResults.length;
    if (!count) return;
    this.activeSearchIndex = (this.activeSearchIndex + delta + count) % count;
  }

  setActiveSearchIndex(index: number): void {
    this.activeSearchIndex = index;
  }

  isActiveSearchResult(index: number): boolean {
    return this.activeSearchIndex === index;
  }

  selectSearchResult(result: SearchResult, event?: Event): void {
    event?.preventDefault();
    this.debugHost.selectComponentByKey(result.key);
    this.clearSearch();
  }

  clearSearch(): void {
    this.searchSequence++;
    this.searchQuery = '';
    this.searchResults = [];
    this.isSearchOpen = false;
    this.activeSearchIndex = -1;
  }

  // Component tree

  async loadComponentTree(): Promise<void> {
    try {
      this.componentTree = await this.debugHost.getComponentTree();
    } catch {
      this.componentTree = [];
    }
  }

  toggleTreePanel(): void {
    this.isTreePanelExpanded = !this.isTreePanelExpanded;
  }

  toggleTreeNode(node: ComponentTreeNode, event?: Event): void {
    event?.stopPropagation();
    if (!node.hasChildren) return;

    this.expandedTreeKeys[node.key] = !this.expandedTreeKeys[node.key];
  }

  selectTreeNode(node: ComponentTreeNode): void {
    this.selectedTreeNodeKey = node.key;
    this.debugHost.selectComponentByKey(node.key);
  }

  onTreeKeydown(event: KeyboardEvent, node: ComponentTreeNode): void {
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.selectTreeNode(node);
        break;
      case 'ArrowRight':
        if (node.hasChildren && !this.expandedTreeKeys[node.key]) {
          event.preventDefault();
          this.expandedTreeKeys[node.key] = true;
        }
        break;
      case 'ArrowLeft':
        if (this.expandedTreeKeys[node.key]) {
          event.preventDefault();
          this.expandedTreeKeys[node.key] = false;
        }
        break;
    }
  }

  get treeRows(): ComponentTreeRow[] {
    return this.flattenTreeNodes(this.componentTree, 0);
  }

  private flattenTreeNodes(nodes: ComponentTreeNode[], depth: number): ComponentTreeRow[] {
    const rows: ComponentTreeRow[] = [];
    for (const node of nodes) {
      if (!node) continue;
      rows.push({ node, depth });
      if (this.expandedTreeKeys[node.key] && node.children?.length) {
        rows.push(...this.flattenTreeNodes(node.children, depth + 1));
      }
    }
    return rows;
  }

  isTreeNodeExpanded(node: ComponentTreeNode): boolean {
    return this.expandedTreeKeys[node.key] === true;
  }

  isTreeNodeSelected(node: ComponentTreeNode): boolean {
    return this.selectedTreeNodeKey === node.key;
  }

  get hasComponentTree(): boolean {
    return this.componentTree.length > 0;
  }

  get componentTreeCount(): number {
    const countNodes = (nodes: ComponentTreeNode[]): number =>
      nodes.reduce((total, node) => total + 1 + (node.children?.length ? countNodes(node.children) : 0), 0);
    return countNodes(this.componentTree);
  }
}

function normalizeControllerInfo(info: IControllerInfo): IControllerInfo {
  info.bindables = info.bindables ?? [];
  info.properties = info.properties ?? [];
  info.overrideContext = info.overrideContext ?? [];
  return info;
}
