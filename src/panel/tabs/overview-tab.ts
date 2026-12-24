import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { frameKey } from '../../shared/frame-key';
import { SHORTCUTS } from '../../shared/shortcuts';
import { AURELIA_1_DOCS_URL, AURELIA_DOCS_URL, AURELIA_HOME_URL } from '../../shared/docs-url';
import { aureliaPackageVersion, libraries, versionTitle, type Libraries, type PackageVersions } from '../../shared/package-versions';
import { isHookCallError, type AppSummary, type ComponentNode, type InspectedFrame, type RouteNodeInfo, type UnknownElement } from '../../shared/types';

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
  /** What proves the exact version, or why only the major is known */
  versionTitle: string;
  libraries: Libraries | null;
  rootId: string | null;
  path: string | null;
  routes: string | null;
  router: boolean;
  stores: string;
  plugins: string[];
  counts: string;
  errors: string | null;
}

export interface RouterFacts {
  path: string;
  routes: number;
}

export interface PageItem {
  text: string;
  dot: 'accent' | 'faint';
  title?: string;
  tab?: string;
  link?: string;
  /** Set when the link selects a component instead of showing a tab */
  componentId?: string;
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
  else if (node.kind === 'custom-attribute') sum.attributes++;
  sum.errors += errors[node.componentId] ?? 0;
  for (const child of node.children) tally(child, errors, sum);
  return sum;
}

const routeCount = (node: RouteNodeInfo): number => node.children.reduce((n, child) => n + 1 + routeCount(child), 0);

export const NO_VERSION_PROOF = 'No loaded file path or Vite dev server names one exact version.';

const majorOnlyTitle = (apps: AppSummary[], major: number): string =>
  apps.filter((app) => app.version === major).length > 1 ? `This page has more than one Aurelia ${major} app, so the exact version of each is not certain.` : NO_VERSION_PROOF;

export function appCards(apps: AppSummary[], roots: ComponentNode[], router: RouterFacts | null, errors: Record<string, number>, versions: PackageVersions = {}): AppCard[] {
  const routerAt = apps.findIndex((app) => app.router);
  return apps.map((app, i) => {
    const root = roots.find((node) => node.componentId === app.rootId);
    const sum = tally(root, errors);
    const stores = app.stores ?? [];
    const name = root?.name ?? (app.host ? `<${app.host}>` : 'App');
    const facts = i === routerAt ? router : null;
    const exact = aureliaPackageVersion(versions, app.version);
    return {
      name,
      hostTag: root && app.host && app.host !== root.name ? `<${app.host}>` : null,
      notStarted: !root,
      hydrated: !!app.hydrated,
      label: `${name} app`,
      version: `Aurelia ${exact?.version ?? app.version}`,
      versionTitle: exact ? versionTitle(exact) : majorOnlyTitle(apps, app.version),
      libraries: libraries(versions, app.version, exact),
      rootId: root?.componentId ?? null,
      path: facts ? `/${facts.path}` : null,
      routes: facts ? plural(facts.routes, 'route') : null,
      router: !!app.router,
      stores: stores.length ? `${plural(stores.length, 'store')} · ${stores.join(', ')}` : '',
      plugins: app.plugins ?? [],
      counts: sum.attributes ? `${plural(sum.elements, 'component')} · ${plural(sum.attributes, 'attribute')}` : plural(sum.elements, 'component'),
      errors: sum.errors ? plural(sum.errors, 'error') : null,
    };
  });
}

/** Only what is going on: recording tabs, apps in iframes and unregistered elements; empty on a quiet page */
export function pageStatus(tabs: { id: string; recording?: boolean }[], frames: InspectedFrame[], unknown: UnknownElement[] = []): PageItem[] {
  const recording = (id: string) => !!tabs.find((tab) => tab.id === id)?.recording;
  const iframes = frames.filter((frame) => frame.url !== null && frame.apps > 0).map((frame) => `${plural(frame.apps, 'app')} in ${frame.label}`);
  const items: PageItem[] = [];
  if (recording('timeline')) items.push({ text: 'Timeline is recording', dot: 'accent', tab: 'timeline', link: 'Timeline' });
  if (recording('profiler')) items.push({ text: 'Profiler is recording', dot: 'accent', tab: 'profiler', link: 'Profiler' });
  if (iframes.length) items.push({ text: iframes.join(', '), dot: 'faint' });
  for (const { tag, componentId, componentName, count } of unknown) {
    items.push({
      text: `<${tag}> in ${componentName} is not registered`,
      title: `No component of this name is registered, so it renders nothing (${count} on the page). Import or register it, or check the spelling.`,
      dot: 'faint',
      link: componentName,
      componentId,
    });
  }
  return items;
}

const otherFrameApps = (frames: InspectedFrame[], selected: string | null): number => frames.reduce((n, frame) => n + (frame.url !== selected ? frame.apps : 0), 0);

/** One section per app on the page and the page status; read while the tab is shown and when the tree changes */
export class OverviewTab {
  cards: AppCard[] = [];
  unknown: UnknownElement[] = [];
  error: string | null = null;
  loaded = false;
  docsUrl = AURELIA_DOCS_URL;
  readonly homeUrl = AURELIA_HOME_URL;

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
    const appsRead = this.debugHost.getApps();
    const [apps, tree, counts, versions, unknown] = await Promise.all([appsRead, this.debugHost.getComponentTreeV2(), this.debugHost.getErrorCounts(), this.debugHost.getPackageVersions(appsRead), this.debugHost.getUnknownElements()]);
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
    this.cards = appCards(apps, roots, router, errors, versions);
    this.unknown = isHookCallError(unknown) ? [] : unknown;
    this.docsUrl = apps.length && apps.every((app) => app.version === 1) ? AURELIA_1_DOCS_URL : AURELIA_DOCS_URL;
    this.loaded = true;
  }

  get pageItems(): PageItem[] {
    const shell = this.shell;
    return pageStatus(shell?.tabs ?? [], shell?.frames ?? [], this.unknown);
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

  showRoot(card: AppCard): void {
    if (card.rootId) this.showComponent(card.rootId);
  }

  showComponent(componentId: string): void {
    this.shell?.selectComponent(frameKey(componentId, this.debugHost.frameURL));
  }

  showTab(id: string): void {
    this.shell?.showTab(id);
  }

  showErrors(): void {
    this.shell?.searchComponents('has:errors');
  }
}
