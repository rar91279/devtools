import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { frameKey } from '../../shared/frame-key';
import { SHORTCUTS } from '../../shared/shortcuts';
import { isHookCallError, type AppSummary, type ComponentNode, type InspectedFrame, type RouteNodeInfo } from '../../shared/types';

export const TREE_COALESCE_MS = 250;

export interface OverviewShell {
  activeTab: string;
  settingsOpen?: boolean;
  overviewTab?: OverviewTab | null;
  tabs?: { id: string; recording?: boolean }[];
  barTabs?: { id: string }[];
  frames?: InspectedFrame[];
  selectedFrame?: string | null;
  onTreeChanged(listener: () => void): () => void;
  selectComponent(componentId: string): void;
  showTab(id: string): void;
  searchComponents(text: string): void;
  firstRunHint?: boolean;
  hideFirstRunHint?(): void;
}

export interface AppCard {
  name: string;
  hostTag: string | null;
  notStarted: boolean;
  hydrated: boolean;
  label: string;
  version: string;
  rootId: string | null;
  path: string | null;
  routes: string | null;
  router: boolean;
  stores: string;
  plugins: string[];
  bare: boolean;
  counts: string;
  errors: string | null;
}

export interface RouterFacts {
  path: string;
  routes: number;
}

export interface PageItem {
  text: string;
  dot: 'danger' | 'accent' | 'ok' | 'faint';
  tab?: string;
  link?: string;
  errors?: boolean;
}

export interface PluginLink {
  tab: string;
  title: string;
}

const PLUGIN_TABS: Record<string, string> = { i18n: 'i18n', Validation: 'validation' };

const shortcutKeys = (action: string) => SHORTCUTS.find((shortcut) => shortcut.action.startsWith(action))!.keys;

export function firstRunHint(mac = /Mac|iPhone|iPad/.test(navigator.platform)): string {
  const palette = shortcutKeys('Run a command').split(' / ')[mac ? 1 : 0];
  return `${shortcutKeys('Start or stop the picker')} picks a component. ${palette} finds any tab or component.`;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function tally(node: ComponentNode | undefined, errors: Record<string, number>, sum = { elements: 0, attributes: 0, errors: 0 }) {
  if (!node) return sum;
  if (node.kind === 'custom-element') sum.elements++;
  else if (node.kind !== 'synthetic') sum.attributes++;
  sum.errors += errors[node.componentId] ?? 0;
  for (const child of node.children) tally(child, errors, sum);
  return sum;
}

const routeCount = (node: RouteNodeInfo): number => node.children.reduce((n, child) => n + 1 + routeCount(child), 0);

export function appCards(apps: AppSummary[], roots: ComponentNode[], router: RouterFacts | null, errors: Record<string, number>, inFrame = false): AppCard[] {
  const routerAt = apps.findIndex((app) => app.router);
  const showVersion = inFrame || apps.some((app) => app.version !== apps[0].version);
  return apps.map((app, i) => {
    const root = roots.find((node) => node.componentId === app.rootId);
    const sum = tally(root, errors);
    const stores = app.stores ?? [];
    const name = root?.name ?? (app.host ? `<${app.host}>` : 'App');
    const facts = i === routerAt ? router : null;
    return {
      name,
      hostTag: root && app.host && app.host !== root.name ? `<${app.host}>` : null,
      notStarted: !root,
      hydrated: !!app.hydrated,
      label: `${name} app`,
      version: showVersion ? `Aurelia ${app.version}` : '',
      rootId: root?.componentId ?? null,
      path: facts ? `/${facts.path}` : null,
      routes: facts ? plural(facts.routes, 'route') : null,
      router: !!app.router,
      stores: stores.length ? `${plural(stores.length, 'store')} · ${stores.join(', ')}` : '',
      plugins: app.plugins ?? [],
      bare: !app.router && !stores.length,
      counts: sum.attributes ? `${plural(sum.elements, 'component')} · ${plural(sum.attributes, 'attribute')}` : plural(sum.elements, 'component'),
      errors: sum.errors ? plural(sum.errors, 'error') : null,
    };
  });
}

/** Only what is going on: lifecycle errors, recording tabs and apps in iframes; empty on a quiet page */
export function pageStatus(errors: number, tabs: { id: string; recording?: boolean }[], frames: InspectedFrame[]): PageItem[] {
  const recording = (id: string) => !!tabs.find((tab) => tab.id === id)?.recording;
  const iframes = frames.filter((frame) => frame.url !== null && frame.apps > 0).map((frame) => `${plural(frame.apps, 'app')} in ${frame.label}`);
  const items: PageItem[] = [];
  if (errors) items.push({ text: plural(errors, 'lifecycle error'), dot: 'danger', tab: 'components', link: 'Components', errors: true });
  if (recording('timeline')) items.push({ text: 'Timeline is recording', dot: 'accent', tab: 'timeline', link: 'Timeline' });
  if (recording('profiler')) items.push({ text: 'Profiler is recording', dot: 'accent', tab: 'profiler', link: 'Profiler' });
  if (iframes.length) items.push({ text: iframes.join(', '), dot: 'faint' });
  return items;
}

const otherFrameApps = (frames: InspectedFrame[], selected: string | null): number => frames.reduce((n, frame) => n + (frame.url !== selected ? frame.apps : 0), 0);

/** One section per app on the page and the page status; read while the tab is shown and when the tree changes */
export class OverviewTab {
  cards: AppCard[] = [];
  errorTotal = 0;
  error: string | null = null;
  loaded = false;

  private shell: OverviewShell | null = null;
  private stopTree: (() => void) | null = null;
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private stale = true;
  private loads = 0;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();
  readonly statusRefresh = { things: 'apps', run: this.refresh };
  readonly hintText = firstRunHint();

  get showHint(): boolean {
    return !!this.shell?.firstRunHint && this.cards.length > 0;
  }

  dismissHint(): void {
    this.shell?.hideFirstRunHint?.();
  }

  get statusItems(): string[] {
    const selected = this.shell?.selectedFrame ?? null;
    const others = otherFrameApps(this.shell?.frames ?? [], selected);
    return [plural(this.cards.length, 'app'), ...(others ? [`${others} in ${selected === null ? 'iframes' : 'other frames'}`] : [])];
  }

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
    // Lifecycle errors change without a tree change, so every visit reads again
    if (!this.isActive) this.stale = true;
    else if (this.stale) void this.load();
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
    const [apps, tree, counts] = await Promise.all([this.debugHost.getApps(), this.debugHost.getComponentTreeV2(), this.debugHost.getErrorCounts()]);
    if (load !== this.loads) return;
    if (isHookCallError(apps)) {
      this.error = apps.error;
      return;
    }
    const roots = tree && !isHookCallError(tree) ? tree.apps : [];
    const snapshot = apps.some((app) => app.router) ? await this.debugHost.getRouterSnapshot() : null;
    if (load !== this.loads) return;
    const router = snapshot && !isHookCallError(snapshot) && snapshot.tree ? { path: snapshot.current?.path ?? '', routes: routeCount(snapshot.tree) } : null;
    const errors = counts && !isHookCallError(counts) ? counts : {};
    this.error = null;
    this.cards = appCards(apps, roots, router, errors, (this.shell?.selectedFrame ?? null) !== null);
    this.errorTotal = roots.reduce((n, root) => n + tally(root, errors).errors, 0);
    this.loaded = true;
  }

  get pageItems(): PageItem[] {
    const shell = this.shell;
    return pageStatus(this.errorTotal, shell?.tabs ?? [], shell?.frames ?? []);
  }

  /** Per plugin name: i18n and Validation open their own tab when the bar shows it, the rest Plugins */
  get pluginLinks(): Record<string, PluginLink> {
    const shown = new Set((this.shell?.barTabs ?? []).map((tab) => tab.id));
    const links: Record<string, PluginLink> = {};
    for (const name of this.cards.flatMap((card) => card.plugins)) {
      const own = PLUGIN_TABS[name];
      links[name] = own && shown.has(own) ? { tab: own, title: `Show ${name} in the ${name} tab` } : { tab: 'plugins', title: `Show ${name} in the Plugins tab` };
    }
    return links;
  }

  openPageItem(item: PageItem): void {
    if (item.errors) this.showErrors();
    else if (item.tab) this.showTab(item.tab);
  }

  showRoot(card: AppCard): void {
    if (card.rootId) this.shell?.selectComponent(frameKey(card.rootId, this.debugHost.frameURL));
  }

  showTab(id: string): void {
    this.shell?.showTab(id);
  }

  showErrors(): void {
    this.shell?.searchComponents('has:errors');
  }
}
