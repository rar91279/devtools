import { resolve } from 'aurelia';
import { ProxyObservable } from '@aurelia/runtime';
import { IDebugHost } from '../../sidebar/di';
import { frameKey } from '../../shared/frame-key';
import { SHORTCUTS } from '../../shared/shortcuts';
import { AURELIA_1_DOCS_URL, AURELIA_1_REPO_URL, AURELIA_COMMUNITY_URL, AURELIA_DOCS_URL, AURELIA_HOME_URL, AURELIA_REPO_URL } from '../../shared/docs-url';
import { aureliaPackageVersion, libraries, versionTitle, type Libraries, type PageVersions } from '../../shared/package-versions';
import { isHookCallError, type AppSummary, type ComponentNode, type HookCallError, type InspectedFrame, type RouteNodeInfo } from '../../shared/types';
import type { ProblemLog } from '../problem-log';
import type { Problem } from '../problems';

export const TREE_COALESCE_MS = 250;
export const ACTIVATING_TICK_MS = 1000;

export interface OverviewShell {
  activeTab: string;
  settingsOpen?: boolean;
  overviewTab?: OverviewTab | null;
  tabs?: { id: string; recording?: boolean }[];
  barTabs?: { id: string }[];
  frames?: InspectedFrame[];
  selectedFrame?: string | null;
  problems: Pick<ProblemLog, 'rows' | 'page'>;
  onTreeChanged(listener: () => void): () => void;
  onActivations(listener: () => void): () => void;
  selectComponent(componentId: string): void;
  showTab(id: string): void;
  searchComponents(text: string): void;
  firstRunHint?: boolean;
  hideFirstRunHint?(): void;
}

export interface Tile {
  /** The tab it opens */
  id: string;
  label: string;
  count: number;
  detail: string;
  title: string;
  name: string;
  tone: 'error' | 'warning' | 'plain';
}

export interface AppCard {
  key: string;
  name: string;
  hostTag: string | null;
  notStarted: boolean;
  hydrated: boolean;
  label: string;
  major: number;
  rootId: string | null;
  router: boolean;
  stores: string;
  plugins: string[];
  counts: string;
  tiles: Tile[];
  frequent: { name: string; text: string } | null;
  /** since: the start of the longest activation; null when all began before tracking */
  activating: { count: number; since: number | null } | null;
}

export interface VersionFacts {
  text: string;
  /** What proves the exact version, or why only the major is known */
  title: string;
  libraries: Libraries | null;
}

export interface AureliaLink {
  text: string;
  url: string;
  icon: string;
}

export interface PageFact {
  id: string;
  text: string;
  title: string;
}

export interface RouterFacts {
  path: string;
  routes: number;
}

export interface PageItem {
  text: string;
  dot: 'accent' | 'danger' | 'faint';
  tab?: string;
  link?: string;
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

interface Tally {
  names: Map<string, number>;
  elements: number;
  attributes: number;
  activating: number;
  since: number | null;
}

function tally(node: ComponentNode | undefined, seen: (id: string) => void, sum: Tally = { names: new Map(), elements: 0, attributes: 0, activating: 0, since: null }): Tally {
  if (!node) return sum;
  seen(node.componentId);
  if (node.kind === 'custom-element') {
    sum.elements++;
    sum.names.set(node.name, (sum.names.get(node.name) ?? 0) + 1);
    if (node.pending || node.pendingSince !== undefined) sum.activating++;
    if (node.pendingSince !== undefined) sum.since = Math.min(sum.since ?? node.pendingSince, node.pendingSince);
  } else if (node.kind === 'custom-attribute') sum.attributes++;
  for (const child of node.children) tally(child, seen, sum);
  return sum;
}

function mostFrequent(names: Map<string, number>): AppCard['frequent'] {
  const [name, count] = [...names].reduce((best, entry) => (entry[1] > best[1] ? entry : best), ['', 1]);
  return name ? { name, text: `${name} (${count})` } : null;
}

const tile = (id: string, label: string, count: number, detail: string, title: string, tone: Tile['tone'] = 'plain'): Tile =>
  ({ id, label, count, detail, title, tone, name: [label, count, detail].filter(Boolean).join(', ') });

function problemsTile(problems: Problem[]): Tile {
  const errors = problems.filter(({ severity }) => severity === 'error').length;
  const warnings = problems.length - errors;
  const detail = [errors && plural(errors, 'error'), warnings && plural(warnings, 'warning')].filter(Boolean).join(', ');
  return tile('problems', 'Problems', problems.length, detail, 'Show the problems in the Problems tab', errors ? 'error' : 'warning');
}

const routeCount = (node: RouteNodeInfo): number => node.children.reduce((n, child) => n + 1 + routeCount(child), 0);

export const NO_VERSION_PROOF = 'No loaded file path or Vite dev server names one exact version.';

const majorOnlyTitle = (cards: AppCard[], major: number): string =>
  cards.filter((card) => card.major === major).length > 1 ? `This page has more than one Aurelia ${major} app, so the exact version of each is not certain.` : NO_VERSION_PROOF;

/** owners receives the app index of every component id */
export function appCards(apps: AppSummary[], roots: ComponentNode[], router: RouterFacts | null = null, owners = new Map<string, number>()): AppCard[] {
  const routerAt = apps.findIndex((app) => app.router);
  return apps.map((app, i) => {
    const root = roots.find((node) => node.componentId === app.rootId);
    const sum = tally(root, (id) => owners.set(id, i));
    const stores = app.stores ?? [];
    const name = root?.name ?? (app.host ? `<${app.host}>` : 'App');
    const attributes = sum.attributes ? plural(sum.attributes, 'attribute') : '';
    const routes = i === routerAt ? router : null;
    return {
      key: app.rootId ?? `app-${i}`,
      name,
      hostTag: root && app.host && app.host !== root.name ? `<${app.host}>` : null,
      notStarted: !root,
      hydrated: !!app.hydrated,
      label: `${name} app`,
      major: app.version,
      rootId: root?.componentId ?? null,
      router: !!app.router,
      stores: stores.length ? `${plural(stores.length, 'store')} · ${stores.join(', ')}` : '',
      plugins: app.plugins ?? [],
      counts: [plural(sum.elements, 'component'), ...(attributes ? [attributes] : [])].join(' · '),
      tiles: [
        tile('components', 'Components', sum.elements, attributes, 'Show the tree in the Components tab'),
        tile('router', 'Routes', routes?.routes ?? 0, `/${routes?.path ?? ''}`, 'Show the routes in the Router tab'),
        tile('store', 'Store', stores.length, stores.join(', '), 'Show the state in the Store tab'),
      ].filter(({ count }) => count),
      frequent: mostFrequent(sum.names),
      activating: sum.activating ? { count: sum.activating, since: sum.since } : null,
    };
  });
}

/** Without the query, which can hold a token */
export const pageAddress = (url: string): string => url.replace(/^https?:\/\/|[?#].*$/g, '').replace(/\/$/, '');

/** Only what is going on: recording tabs and apps in iframes; empty on a quiet page */
export function pageStatus(tabs: { id: string; recording?: boolean }[], frames: InspectedFrame[]): PageItem[] {
  const recording = (id: string) => !!tabs.find((tab) => tab.id === id)?.recording;
  const iframes = frames.filter((frame) => frame.url !== null && frame.apps > 0).map((frame) => `${plural(frame.apps, 'app')} in ${frame.label}`);
  const items: PageItem[] = [];
  if (recording('timeline')) items.push({ text: 'Timeline is recording', dot: 'accent', tab: 'timeline', link: 'Timeline' });
  if (recording('profiler')) items.push({ text: 'Profiler is recording', dot: 'accent', tab: 'profiler', link: 'Profiler' });
  if (iframes.length) items.push({ text: iframes.join(', '), dot: 'faint' });
  return items;
}

const otherFrameApps = (frames: InspectedFrame[], selected: string | null): number => frames.reduce((n, frame) => n + (frame.url !== selected ? frame.apps : 0), 0);

const NO_VERSIONS: PageVersions = { versions: {}, vite: false };

/** Aurelia, one section per app on the page and the page status; read while the tab is shown and when the tree changes */
export class OverviewTab {
  cards: AppCard[] = [];
  error: string | null = null;
  loaded = false;
  url = '';
  page: PageVersions = NO_VERSIONS;
  now = 0;

  private shell: OverviewShell | null = null;
  private owners = new Map<string, number>();
  private stops: Array<() => void> = [];
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private ticker: ReturnType<typeof setTimeout> | null = null;
  private stale = true;
  private loads = 0;
  /** The page the versions belong to, as the problem log counts them */
  private versionsPage = -1;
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
    const changed = () => this.onTreeChanged();
    if (this.shell) this.stops = [this.shell.onTreeChanged(changed), this.shell.onActivations(changed)];
    this.onTabActive();
  }

  detaching(): void {
    this.loads++;
    this.stops.forEach((stop) => stop());
    if (this.treeTimer) clearTimeout(this.treeTimer);
    if (this.ticker) clearTimeout(this.ticker);
    this.treeTimer = this.ticker = null;
    if (this.shell?.overviewTab === this) this.shell.overviewTab = null;
  }

  private get isActive(): boolean {
    return this.shell?.activeTab === 'overview' && !this.shell.settingsOpen;
  }

  onTabActive(): void {
    // The route and the stores change without a tree change, so every visit reads again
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
    // On its own: a dev server that stalls holds it back for seconds
    void this.readVersions(appsRead, load);
    const [apps, tree, url] = await Promise.all([appsRead, this.debugHost.getComponentTreeV2(), this.debugHost.getPageUrl()]);
    if (load !== this.loads) return;
    if (isHookCallError(apps)) {
      this.error = apps.error;
      return;
    }
    const roots = tree && !isHookCallError(tree) ? tree.apps : [];
    const snapshot = apps.some((app) => app.router) ? await this.debugHost.getRouterSnapshot() : null;
    if (load !== this.loads) return;
    const router = snapshot && !isHookCallError(snapshot) && snapshot.tree ? { path: snapshot.current?.path ?? '', routes: routeCount(snapshot.tree) } : null;
    const owners = new Map<string, number>();
    this.error = null;
    this.url = url;
    this.cards = appCards(apps, roots, router, owners);
    this.owners = owners;
    this.loaded = true;
    this.tick();
  }

  private async readVersions(apps: Promise<AppSummary[] | HookCallError>, load: number): Promise<void> {
    const page = this.shell?.problems.page ?? 0;
    if (page !== this.versionsPage) this.page = NO_VERSIONS;
    this.versionsPage = page;
    const read = await this.debugHost.getPageVersions(apps);
    if (load === this.loads) this.page = read;
  }

  /** Counts on in the panel while a component activates; its end is pushed */
  private tick(): void {
    if (this.ticker) clearTimeout(this.ticker);
    this.ticker = null;
    if (!this.isActive || !this.cards.some(({ activating }) => activating?.since)) return;
    this.now = Date.now();
    this.ticker = setTimeout(() => this.tick(), ACTIVATING_TICK_MS);
  }

  get majors(): number[] {
    return [...new Set(this.cards.map(({ major }) => major))].sort((a, b) => b - a);
  }

  get mixedMajors(): boolean {
    return this.majors.length > 1;
  }

  get heading(): string {
    return this.majors.length === 1 ? `Aurelia ${this.majors[0]}` : 'Aurelia';
  }

  get links(): AureliaLink[] {
    const { majors } = this;
    const docs = (major: number) => ({ text: majors.length > 1 ? `Aurelia ${major} docs` : 'Docs', url: major === 1 ? AURELIA_1_DOCS_URL : AURELIA_DOCS_URL, icon: 'book' });
    return [
      { text: 'Home page', url: AURELIA_HOME_URL, icon: 'home' },
      ...(majors.length ? majors : [2]).map(docs),
      { text: 'GitHub', url: majors[0] === 1 ? AURELIA_1_REPO_URL : AURELIA_REPO_URL, icon: 'branch' },
      { text: 'Community', url: AURELIA_COMMUNITY_URL, icon: 'chat' },
    ];
  }

  /** By major */
  get versions(): Record<number, VersionFacts> {
    // Listing the keys of an observed object adds one to it, so the plain one is read
    const versions = ProxyObservable.unwrap(this.page.versions);
    return Object.fromEntries(this.majors.map((major) => {
      const exact = aureliaPackageVersion(versions, major);
      return [major, { text: `Aurelia ${exact?.version ?? major}`, title: exact ? versionTitle(exact) : majorOnlyTitle(this.cards, major), libraries: libraries(versions, major, exact) }];
    }));
  }

  /** The version box: what is true of the page, whichever app */
  get pageFacts(): PageFact[] {
    const { majors } = this;
    const version = majors.length === 1 ? this.versions[majors[0]] : null;
    const address = pageAddress(this.url);
    return [
      ...(version ? [{ id: 'version', text: version.text, title: version.title }] : []),
      ...(this.page.vite ? [{ id: 'vite', text: 'Vite dev server', title: 'A Vite dev server serves this page' }] : []),
      ...(address ? [{ id: 'address', text: address, title: this.url }] : []),
    ];
  }

  /** The problems of each app, last those no listed component stands for; a single app owns them all */
  private get problemsByApp(): Problem[][] {
    const { owners, cards } = this;
    const groups: Problem[][] = [...cards.map(() => []), []];
    for (const problem of this.shell?.problems.rows ?? []) {
      const owner = cards.length === 1 ? 0 : owners.get(problem.componentId ?? '');
      groups[owner ?? cards.length].push(problem);
    }
    return groups;
  }

  get tiles(): Tile[][] {
    const groups = this.problemsByApp;
    return this.cards.map((card, i) => (groups[i].length ? [...card.tiles, problemsTile(groups[i])] : card.tiles));
  }

  get activating(): string[] {
    return this.cards.map(({ activating }) => {
      if (!activating) return '';
      const longest = activating.since === null ? '' : `, longest ${(Math.max(0, this.now - activating.since) / 1000).toFixed(1)} s`;
      return `${activating.count} still activating${longest}`;
    });
  }

  get pageItems(): PageItem[] {
    const shell = this.shell;
    const loose = this.problemsByApp[this.cards.length].length;
    const items = pageStatus(shell?.tabs ?? [], shell?.frames ?? []);
    return loose ? [{ text: `${plural(loose, 'problem')} not tied to an app`, dot: 'danger', tab: 'problems', link: 'Problems' }, ...items] : items;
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
    if (card.rootId) this.shell?.selectComponent(frameKey(card.rootId, this.debugHost.frameURL));
  }

  showTab(id: string): void {
    this.shell?.showTab(id);
  }

  search(text: string): void {
    this.shell?.searchComponents(text);
  }
}
