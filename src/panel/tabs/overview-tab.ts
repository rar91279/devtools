import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { frameKey } from '../../shared/frame-key';
import { isHookCallError, type AppSummary, type ComponentNode, type RouteNodeInfo } from '../../shared/types';

export const TREE_COALESCE_MS = 250;

export interface OverviewShell {
  activeTab: string;
  settingsOpen?: boolean;
  overviewTab?: OverviewTab | null;
  onTreeChanged(listener: () => void): () => void;
  selectComponent(componentId: string): void;
  showTab(id: string): void;
}

export interface AppCard {
  title: string;
  version: string;
  rootId: string | null;
  root: string;
  router: string;
  hasRouter: boolean;
  stores: string;
  hasStore: boolean;
  plugins: string;
  counts: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function countKinds(node: ComponentNode | undefined, counts = { 'custom-element': 0, 'custom-attribute': 0 } as Record<string, number>): Record<string, number> {
  if (!node) return counts;
  if (node.kind in counts) counts[node.kind]++;
  for (const child of node.children) countKinds(child, counts);
  return counts;
}

const routeCount = (node: RouteNodeInfo): number => node.children.reduce((n, child) => n + 1 + routeCount(child), 0);

export function appCards(apps: AppSummary[], roots: ComponentNode[], routes: number | null): AppCard[] {
  const routerAt = apps.findIndex((app) => app.router);
  return apps.map((app, i) => {
    const root = roots.find((node) => node.componentId === app.rootId);
    const counts = countKinds(root);
    const stores = app.stores ?? [];
    return {
      title: `App ${i + 1}`,
      version: `Aurelia ${app.version}`,
      rootId: root?.componentId ?? null,
      root: root ? (app.host && app.host !== root.name ? `${root.name} <${app.host}>` : root.name) : app.host ? `<${app.host}>` : 'Not started',
      router: !app.router ? 'No router' : i === routerAt && routes !== null ? `Router, ${plural(routes, 'route')}` : 'Router',
      hasRouter: !!app.router,
      stores: stores.join(', ') || 'No store',
      hasStore: stores.length > 0,
      plugins: app.plugins?.join(', ') || 'None',
      counts: `${plural(counts['custom-element'], 'custom element')}, ${plural(counts['custom-attribute'], 'custom attribute')}`,
    };
  });
}

/** One card per app on the page; read while the tab is shown and when the tree changes */
export class OverviewTab {
  cards: AppCard[] = [];
  error: string | null = null;
  loaded = false;

  private shell: OverviewShell | null = null;
  private stopTree: (() => void) | null = null;
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private stale = true;
  private loads = 0;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();

  activate(shell: OverviewShell): void {
    this.shell = shell;
    shell.overviewTab = this;
  }

  attaching(): void {
    this.stopTree = this.shell?.onTreeChanged(() => this.onTreeChanged()) ?? null;
    this.onTabActive();
  }

  detaching(): void {
    this.stopTree?.();
    if (this.treeTimer) clearTimeout(this.treeTimer);
    this.treeTimer = null;
    if (this.shell?.overviewTab === this) this.shell.overviewTab = null;
  }

  private get isActive(): boolean {
    return this.shell?.activeTab === 'overview' && !this.shell.settingsOpen;
  }

  onTabActive(): void {
    if (this.isActive && this.stale) void this.load();
  }

  private onTreeChanged(): void {
    this.stale = true;
    if (!this.isActive || this.treeTimer) return;
    this.treeTimer = setTimeout(() => {
      this.treeTimer = null;
      this.onTabActive();
    }, TREE_COALESCE_MS);
  }

  get empty(): boolean {
    return this.loaded && !this.error && !this.cards.length;
  }

  async load(): Promise<void> {
    this.stale = false;
    const load = ++this.loads;
    const [apps, tree] = await Promise.all([this.debugHost.getApps(), this.debugHost.getComponentTreeV2()]);
    if (load !== this.loads) return;
    if (isHookCallError(apps)) {
      this.error = apps.error;
      return;
    }
    const roots = tree && !isHookCallError(tree) ? tree.apps : [];
    const snapshot = apps.some((app) => app.router) ? await this.debugHost.getRouterSnapshot() : null;
    if (load !== this.loads) return;
    const routes = snapshot && !isHookCallError(snapshot) && snapshot.tree ? routeCount(snapshot.tree) : null;
    this.error = null;
    this.cards = appCards(apps, roots, routes);
    this.loaded = true;
  }

  showRoot(card: AppCard): void {
    if (card.rootId) this.shell?.selectComponent(frameKey(card.rootId, this.debugHost.frameURL));
  }

  showTab(id: string): void {
    this.shell?.showTab(id);
  }
}
