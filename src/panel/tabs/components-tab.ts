import { observable, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import type { DevtoolsShell } from '../../sidebar/devtools-shell';
import type { TreeBadge, TreeItem, TreeView } from '../../sidebar/components/tree-view';
import { ComponentNode, ComponentTreeSnapshot, isHookCallError } from '../../shared/types';

export const TREE_CHANGED_DEBOUNCE_MS = 100;
export const SEARCH_DEBOUNCE_MS = 150;
export const LOOKING_DELAY_MS = 300;

export type ComponentsShell = DevtoolsShell & { componentsTab?: ComponentsTab | null; pendingComponentId?: string | null };

const BADGE_WORDS: Record<string, TreeBadge> = {
  tc: { text: 'tc', word: 'template controller' },
  containerless: { text: 'containerless', word: 'containerless' },
  shadow: { text: '#shadow', word: 'shadow' },
  attr: { text: 'attr', word: 'attribute' },
};

export function badgesOf(node: ComponentNode): TreeBadge[] {
  const badges: TreeBadge[] = [];
  if (node.kind === 'template-controller') badges.push(BADGE_WORDS.tc);
  if (node.kind === 'custom-attribute') badges.push(BADGE_WORDS.attr);
  if (node.containerless) badges.push(BADGE_WORDS.containerless);
  if (node.inShadowRoot) badges.push(BADGE_WORDS.shadow);
  if (node.name === 'repeat') badges.push({ text: `×${node.children.length}`, word: `${node.children.length} items` });
  return badges;
}

export function toTreeItems(nodes: ComponentNode[]): TreeItem[] {
  return nodes.map((node) => ({ id: node.componentId, label: node.name, badges: badgesOf(node), children: toTreeItems(node.children) }));
}

function indexParents(nodes: ComponentNode[], parentId: string | null, out: Map<string, string | null>) {
  for (const node of nodes) {
    out.set(node.componentId, parentId);
    indexParents(node.children, node.componentId, out);
  }
  return out;
}

export class ComponentsTab {
  shell: ComponentsShell | null = null;

  snapshot: ComponentTreeSnapshot | null = null;
  items: TreeItem[] = [];
  error: string | null = null;
  busy = false;
  looking = false;
  selectedId: string | null = null;
  @observable searchText = '';
  filter = '';
  treeView: TreeView | null = null;
  searchInput: HTMLInputElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private parents = new Map<string, string | null>();
  private knownParents = new Map<string, string | null>();
  private stopTreeListener: (() => void) | null = null;
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private lookingTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSelection: string | null = null;
  private lastCount: number | null = null;
  private staleId: string | null = null;

  activate(shell: ComponentsShell): void {
    this.shell = shell;
    shell.componentsTab = this;
    this.pendingSelection = shell.pendingComponentId ?? null;
    shell.pendingComponentId = null;
  }

  attaching(): void {
    this.stopTreeListener = this.shell?.onTreeChanged(() => this.scheduleReload()) ?? null;
    this.lookingTimer = setTimeout(() => (this.looking = !this.snapshot && !this.error), LOOKING_DELAY_MS);
    void this.loadComponentTree();
  }

  detaching(): void {
    this.stopTreeListener?.();
    this.stopTreeListener = null;
    for (const timer of [this.treeTimer, this.searchTimer, this.lookingTimer]) if (timer) clearTimeout(timer);
    this.treeTimer = this.searchTimer = this.lookingTimer = null;
    if (this.shell?.componentsTab === this) this.shell.componentsTab = null;
  }

  private scheduleReload(): void {
    if (this.treeTimer) clearTimeout(this.treeTimer);
    this.treeTimer = setTimeout(() => {
      this.treeTimer = null;
      void this.loadComponentTree();
    }, TREE_CHANGED_DEBOUNCE_MS);
  }

  async loadComponentTree(): Promise<void> {
    this.busy = true;
    const result = await this.debugHost.getComponentTreeV2();
    this.busy = false;
    if (isHookCallError(result)) {
      this.error = result.error.split('\n')[0];
      return;
    }
    if (!result) {
      this.error = 'DevTools hook not available';
      return;
    }
    this.error = null;
    this.looking = false;
    this.applySnapshot(result);
    void this.shell?.refreshConsoleSlots();
  }

  private applySnapshot(snapshot: ComponentTreeSnapshot): void {
    this.snapshot = snapshot;
    this.items = toTreeItems(snapshot.apps);
    this.parents = indexParents(snapshot.apps, null, new Map());
    for (const [id, parent] of this.parents) this.knownParents.set(id, parent);

    const count = this.parents.size;
    if (this.lastCount !== null && count !== this.lastCount) this.announcer.announceThrottled(`Tree updated, ${count} components.`);
    this.lastCount = count;

    this.trackStale();
    if (this.pendingSelection) {
      const id = this.pendingSelection;
      this.pendingSelection = null;
      this.selectComponent(id);
    }
  }

  private trackStale(): void {
    const id = this.selectedKey;
    if (!id) return;
    if (!this.parents.has(id) && this.knownParents.has(id) && this.staleId !== id) {
      this.staleId = id;
      void this.debugHost.unwatchComponent(id);
      this.announcer.announce('Selected component was detached.');
    } else if (this.parents.has(id) && this.staleId === id) {
      this.staleId = null;
      this.debugHost.selectComponentByKey(id);
    }
  }

  get selectedKey(): string | null {
    return this.selectedId ?? this.shell?.selectedComponentKey ?? null;
  }

  get isStale(): boolean {
    const id = this.selectedKey;
    return !!this.snapshot && !!id && this.knownParents.has(id) && !this.parents.has(id);
  }

  get consoleHints(): Record<string, string> {
    return this.mapConsoleSlots((n) => `$au${n}`);
  }

  get consoleHintDescriptions(): Record<string, string> {
    return this.mapConsoleSlots((n) => `Console: $au${n}`);
  }

  private mapConsoleSlots(text: (n: number) => string): Record<string, string> {
    const slots = this.shell?.consoleSlots ?? {};
    return Object.fromEntries(Object.entries(slots).map(([id, n]) => [id, text(n)]));
  }

  get componentTreeCount(): number {
    return this.parents.size;
  }

  get hasComponentTree(): boolean {
    return this.items.length > 0;
  }

  get isEmpty(): boolean {
    return !!this.snapshot && !this.hasComponentTree && !this.error;
  }

  get searchCount(): string {
    return this.filter ? `${this.treeView?.matchCount ?? 0} / ${this.componentTreeCount}` : '';
  }

  get noMatches(): boolean {
    return !!this.filter && (this.treeView?.matchCount ?? 0) === 0;
  }

  get noMatchText(): string {
    return `No components match "${this.filter}".`;
  }

  get breadcrumb(): Array<{ id: string; name: string }> {
    const names = new Map<string, string>();
    const visit = (items: TreeItem[]) => items.forEach((item) => (names.set(item.id, item.label), visit(item.children)));
    visit(this.items);
    const path: Array<{ id: string; name: string }> = [];
    for (let id = this.selectedKey; id && names.has(id); id = this.parents.get(id) ?? null) path.unshift({ id, name: names.get(id)! });
    return path;
  }

  readonly onSelect = (id: string) => this.selectTreeNode(id);
  readonly onOpen = (id: string) => this.openTreeNode(id);

  selectTreeNode(id: string): void {
    this.selectedId = id;
    this.debugHost.selectComponentByKey(id);
  }

  openTreeNode(id: string): void {
    this.selectTreeNode(id);
    void this.debugHost.revealInElements(id);
  }

  /** Selects, reveals and focuses the row; the shell's one entry point for cross-tab links. */
  selectComponent(id: string): void {
    if (!this.snapshot) {
      this.pendingSelection = id;
      return;
    }
    if (!this.parents.has(id)) return;
    this.filter = this.searchText = '';
    this.treeView?.reveal(id);
    this.selectTreeNode(id);
    this.treeView?.focusLater(id);
  }

  selectParent(): void {
    let parent = this.knownParents.get(this.selectedKey ?? '') ?? null;
    while (parent && !this.parents.has(parent)) parent = this.knownParents.get(parent) ?? null;
    if (parent) this.selectComponent(parent);
  }

  searchTextChanged(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => {
      this.searchTimer = null;
      this.filter = this.searchText.trim();
    }, SEARCH_DEBOUNCE_MS);
  }

  clearSearch(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchTimer = null;
    this.searchText = '';
    this.filter = '';
  }

  onSearchKeydown(event: KeyboardEvent): void {
    const tree = this.treeView;
    const visible = tree?.visibleRows ?? [];
    const matches = visible.filter((row) => row.match);
    let target: string | undefined;
    if (event.key === 'Enter') target = (event.shiftKey ? matches[matches.length - 1] : matches[0])?.id;
    else if (event.key === 'ArrowDown' && !this.searchText) target = visible[0]?.id;
    else if (event.key === 'Escape') this.clearSearch();
    else return;
    event.preventDefault();
    if (target) tree?.focusRow(target);
  }

  onKeydown(event: KeyboardEvent): void {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      this.searchInput?.focus();
    }
  }
}
