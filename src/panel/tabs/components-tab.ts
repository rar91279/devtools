import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import type { DevtoolsShell } from '../../sidebar/devtools-shell';
import { ComponentTreeNode, ComponentTreeRow } from '../../shared/types';

export class ComponentsTab {
  shell: DevtoolsShell | null = null;

  componentTree: ComponentTreeNode[] = [];
  expandedTreeKeys: Record<string, boolean> = {};
  selectedTreeNodeKey: string | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private unsubscribe: (() => void) | null = null;
  private selectionBase: string | null = null;

  activate(shell: DevtoolsShell): void {
    this.shell = shell;
  }

  attaching(): void {
    this.unsubscribe = this.debugHost.onRuntimeMessage('au-devtools:tree-change', () => this.loadComponentTree());
    this.loadComponentTree();
  }

  detaching(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  async loadComponentTree(): Promise<void> {
    try {
      this.componentTree = await this.debugHost.getComponentTree();
      this.announcer.announceThrottled(`Component tree updated, ${this.componentTreeCount} components`);
    } catch {
      this.componentTree = [];
    }
  }

  get selectedKey(): string | null {
    const shellKey = this.shell?.selectedComponentKey ?? null;
    // a clicked row stays highlighted until the inspected selection changes
    if (this.selectedTreeNodeKey && shellKey === this.selectionBase) return this.selectedTreeNodeKey;
    return shellKey ?? this.selectedTreeNodeKey;
  }

  get breadcrumb(): ComponentTreeNode[] {
    const key = this.selectedKey;
    const find = (nodes: ComponentTreeNode[]): ComponentTreeNode[] | null => {
      for (const node of nodes) {
        if (node.key === key) return [node];
        const path = node.children?.length ? find(node.children) : null;
        if (path) return [node, ...path];
      }
      return null;
    };
    return key ? (find(this.componentTree) ?? []) : [];
  }

  toggleTreeNode(node: ComponentTreeNode, event?: Event): void {
    event?.stopPropagation();
    if (!node.hasChildren) return;

    this.expandedTreeKeys[node.key] = !this.expandedTreeKeys[node.key];
  }

  selectTreeNode(node: ComponentTreeNode): void {
    this.selectionBase = this.shell?.selectedComponentKey ?? null;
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
    return this.selectedKey === node.key;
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
