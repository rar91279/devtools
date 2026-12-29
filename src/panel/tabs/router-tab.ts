import { observable, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { formatTimestamp } from '../../sidebar/format';
import { detailKeydown, focusRow, listKeydown, LoadAtRest, treeKeydown } from '../../sidebar/list-keys';
import { TypingPause } from '../../sidebar/typing-pause';
import type { TreeBadge, TreeItem, TreeView } from '../../sidebar/components/tree-view';
import { nextMatch } from '../../sidebar/components/tree-search';
import { TableColumns } from '../table-columns';
import { selectTitle } from '../select-title';
import { formatNumber, formatWholeMs, plural } from '../../shared/notation';
import { matchesText, type StatusRefresh } from '../status';
import { Fact, facts } from '../facts';
import { cancelledText, cancelText, NO_ROUTE_OR_ERROR, redirectText } from '../../shared/cancel-text';
import { triggerWords } from '../../shared/trigger-words';
import { rootedPath } from '../../shared/route-path';
import type { TabDefinition } from '../../sidebar/components/tab-bar';
import {
  HookEvent,
  PANEL_VISIBILITY_EVENT,
  PanelVisibilityDetail,
  RouteNodeInfo,
  RouteSourceTarget,
  RouterNavigationEvent,
  RouterSnapshot,
  RouteTestResult,
  isHookCallError,
} from '../../shared/types';
import { clearTitle, couldNot, couldNotOpen, noMatch } from '../../shared/sentences';

export const LOADING_DELAY_MS = 300;
export const REFRESH_COALESCE_MS = 100;
export const LOAD_START_TIMEOUT_MS = 5000;
const NOT_LOADED = 'Component is not loaded yet';
const REDIRECT_NO_COMPONENT = 'Redirect routes have no component';
const CHANNEL_PREFIX = 'au:router:navigation-';
const ACTIVE_DESC_ID = 'route-active-desc';
const REFRESH_KINDS = ['end', 'cancel', 'error'];
const ORIGIN_RETRIES = 10;
const ORIGIN_RETRY_MS = 200;
/** The label "Path" in the header needs this many characters */
const MIN_PATH_CHARS = 6;
/** A route pattern's parameter with its colon, constraint and optional mark */
const PARAM = /:\w+(\{\{.*?\}\})?\??/;
/** A pattern with a segment the user has to fill in: a parameter or a wildcard */
const NEEDS_INPUT = /(^|\/)[:*]/;
/** The hook's name for a route whose path is known only after its import */
const UNKNOWN_PATH = '(lazy)';

export interface RouterShell {
  timelineBufferSize: number;
  status: { version: number | null };
  onNavigationEvents(listener: (events: HookEvent<RouterNavigationEvent>[]) => void): () => void;
  onPageNavigated(listener: () => void): () => void;
  selectComponent(componentId: string): void;
  routerTab?: RouterTab | null;
}

export interface HistoryItem {
  key: string;
  /** The page it ran on: the ids of navigations count again from 1 after a reload */
  page: number;
  time: string;
  shortTime: string;
  id: number | null;
  /** start, end, cancel, error or page load: the navigation's last event */
  kind: string;
  channel: string;
  /** The path as the router gives it, which a route's final path is compared with */
  instructions: string;
  path: string;
  extra: string;
  /** What became of it in full when it did not arrive where it was sent: "/admin redirected to orders by a guard" */
  sentence: string | null;
  isError: boolean;
  isCancel: boolean;
  /** The router's own way back to the old route after the navigation before it failed */
  wayBack?: boolean;
}

export interface HookRow {
  index: number;
  name: string;
  owner: string;
}

interface DetailSection {
  key: string;
  title: string;
  facts: Fact[];
}

/** A navigation named by another tab: the router's navigation id, else the path it went to. */
export interface NavigationTarget {
  id?: number;
  path?: string;
  /** Reloads since the navigation, absent on the current page */
  pagesAgo?: number;
}

export interface NavigateResult {
  kind: 'cancel' | 'error' | 'test';
  text: string;
  /** Of the check while typing, which stays until the next answer */
  check?: true;
}

/** A navigation that ended elsewhere, whose route is asked once the route tree is read again */
interface Redirect { item: HistoryItem; path: string; reason?: string; guard?: string }

/** The router's part of an address: behind #/ with hash routing, without query and fragment */
const routeOf = (address: string): string => rootedPath(address.replace(/^[^#]*#(?=\/)/, '').replace(/[?#].*/, '').replace(/\/+$/, ''));

function levelsOf(result: RouteTestResult): RouteTestResult[] {
  const levels = [result];
  for (let level = result.child; level; level = level.child) levels.push(level);
  return levels;
}

const segmentCount = (route: string | null): number => (route ?? '').split('/').filter(Boolean).length;

// open: whether the deepest matched route is the active one, so an unchecked rest is ignored rather than waiting for a child router
function describeTest(result: RouteTestResult, path: string, open: boolean): string {
  const levels = levelsOf(result);
  const last = levels[levels.length - 1];
  const parents = levels.slice(0, -1);
  const bare = path.split(/[?#]/)[0].replace(/^\/+|\/+$/g, '');
  // The rest the last parent passed down is what its child saw; without one, pattern segments are counted
  const parentRest = parents.at(-1)?.rest?.replace(/^\/+|\/+$/g, '');
  const parentLength = parents.reduce((sum, level) => sum + segmentCount(level.route), 0);
  const byRest = parentRest != null && bare.endsWith(parentRest);
  const consumed = byRest ? bare.slice(0, bare.length - parentRest.length).replace(/\/+$/, '') : bare.split('/').slice(0, parentLength).join('/');
  const unmatched = byRest ? parentRest : bare.split('/').slice(parentLength).join('/');
  if (last.redirectTo != null) return `Redirects to /${consumed ? `${consumed}/` : ''}${last.redirectTo.replace(/^\/+/, '')}`;
  if (result.route === null) return [`No route matches ${path.split('?')[0]}`, ...(result.fallback != null ? [`Falls back to ${result.fallback}`] : [])].join(' · ');
  const matched = last.route === null ? parents : levels;
  const name = matched.map((level) => level.route).join('/').replace(/\/+$/, '');
  const params = matched.flatMap((level) => Object.entries(level.params).map(([key, value]) => `${key} = ${value}`));
  const query = Object.entries(result.query).map(([key, value]) => `query ${key} = ${value}`);
  const note =
    last.error != null ? `${name} could not check ${unmatched}: ${last.error}`
    : last.route === null ? `no route in ${name} matches ${unmatched}`
    : last.rest == null ? null
    : open ? `${last.rest} is ignored: ${name} has no child routes`
    : `open ${name} to check ${last.rest}`;
  return [`Matches ${name}`, ...params, ...query, ...(note ? [note] : [])].join(' · ');
}

function findNode(node: RouteNodeInfo | null | undefined, id: string | null): RouteNodeInfo | null {
  if (!node || !id) return null;
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function chainTo(node: RouteNodeInfo | null | undefined, id: string): RouteNodeInfo[] {
  if (!node) return [];
  if (node.id === id) return [node];
  for (const child of node.children) {
    const chain = chainTo(child, id);
    if (chain.length) return [node, ...chain];
  }
  return [];
}

// Aurelia 1 gives an active parent the whole fragment ("reports/q1"); its own part ends before the active child's
function ownSegment(node: RouteNodeInfo): string {
  const tail = node.children.find((child) => child.active && child.finalPath)?.finalPath;
  return tail && node.finalPath.endsWith(`/${tail}`) ? node.finalPath.slice(0, -tail.length - 1) : node.finalPath || node.path;
}

// Without its outer slashes a segment cannot make "//about", which Aurelia 1 opens as another site
const routePath = (chain: RouteNodeInfo[]): string => `/${chain.map((node) => ownSegment(node).replace(/^\/+|\/+$/g, '')).filter(Boolean).join('/')}`;

function findWhere(node: RouteNodeInfo | null | undefined, test: (node: RouteNodeInfo) => boolean): RouteNodeInfo | null {
  if (!node) return null;
  if (test(node)) return node;
  for (const child of node.children) {
    const found = findWhere(child, test);
    if (found) return found;
  }
  return null;
}

function deepestActive(root: RouteNodeInfo | null | undefined): RouteNodeInfo | null {
  let node = root?.active ? root : null;
  for (let next = node?.children.find((c) => c.active); next; next = next.children.find((c) => c.active)) node = next;
  return node;
}

const routeLabel = (path: string, isRoot: boolean): string => (path !== '' ? path : isRoot ? '(root)' : '(default)');

// Full path: ancestors' configured paths joined, root and empty segments skipped; an empty own path reads "<parent> (default)"
function fullLabel(path: string, parentPath: string, isRoot: boolean): string {
  if (isRoot) return '(root)';
  if (path === '') return parentPath ? `${parentPath} (default)` : '(default)';
  return parentPath ? `${parentPath}/${path}` : path;
}

const CONFIG_DEFAULTS = {
  1: { viewport: 'default', transitionPlan: 'no-change', caseSensitive: false, nav: false },
  2: { viewport: 'default', transitionPlan: 'replace', caseSensitive: false, nav: true },
};

const isRedirect = (node: RouteNodeInfo | null | undefined): boolean => node?.config?.redirectTo != null;
const isUnloaded = (node: RouteNodeInfo | null | undefined): boolean => !!node && node.hooks === null;

function badgesOf(node: RouteNodeInfo): TreeBadge[] {
  const badges: TreeBadge[] = [];
  if (node.lazy) badges.push({ text: 'lazy', word: 'lazy', className: 'route-lazy' });
  if (isRedirect(node)) {
    const target = node.config.redirectTo!;
    badges.push({ text: `→ ${target}`, word: `redirects to ${target}`, className: 'route-redirect' });
  } else if (node.component) badges.push({ text: node.component, word: node.component, className: 'route-component' });
  else if (isUnloaded(node)) badges.push({ text: '(not loaded)', word: 'not loaded', className: 'route-component' });
  return badges;
}

const routeCount = (node: RouteNodeInfo | null | undefined): number => (node ? node.children.reduce((n, child) => n + 1 + routeCount(child), 0) : 0);

export class RouterTab {
  shell: RouterShell | null = null;
  snapshot: RouterSnapshot | null = null;
  error: string | null = null;
  loadingShown = false;
  pending = false;
  selectedId: string | null = null;
  lastSelected: RouteNodeInfo | null = null;
  history: HistoryItem[] = [];
  dropped = 0;
  @observable subTab = 'routes';
  navigateValue = '';
  result: NavigateResult | null = null;
  loadPending = false;
  historyFocusKey: string | null = null;
  historyKey: string | null = null;
  expanded: Record<string, boolean> = { route: true, config: true, hooks: true, params: true, query: true, data: true };
  @observable searchText = '';
  filter = '';
  matchId: string | null = null;
  openError: string | null = null;
  openPending = false;
  treeView: TreeView | null = null;
  searchInput: HTMLInputElement | null = null;

  input: HTMLInputElement | null = null;
  historyList: HTMLElement | null = null;
  detail: HTMLElement | null = null;
  private readonly loads = new LoadAtRest();
  root: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  readonly editor = resolve(IEditorOpener);
  private manualSelection = false;
  /** The route selection from before History chose a row by itself; null once the user chose one */
  private beforeHistory: Pick<RouterTab, 'selectedId' | 'lastSelected'> & { manualSelection: boolean } | null = null;
  private visible = true;
  private load: { path: string; id: number | null } | null = null;
  private readonly starts = new Map<number, { t: number; trigger: string | null }>();
  /** Ids of failed navigations; an id counts again from 1 after a reload, so its next start removes it */
  private readonly failed = new Set<number>();
  /** Whether a navigation of this page ended, so the router has an old route to go back to. Assumed when the page's first one was not seen */
  private arrived = true;
  /** The router goes back right after it cancelled a navigation that failed or found no route: the next start is its own */
  private goesBack = false;
  /** Counts page loads */
  private page = 0;
  private historyRows = 0;
  private refreshTimer: ReturnType<typeof setTimeout> | null = null;
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  private loadTimer: ReturnType<typeof setTimeout> | null = null;
  private stopEvents: (() => void) | null = null;
  private stopPage: (() => void) | null = null;
  private pageOrigin: string | null = null;
  readonly typing = new TypingPause((text) => this.applyFilter(text));
  private readonly checking = new TypingPause((path) => void this.check(path));
  /** Counts checks and edits of the field; the answer to an older one is dropped */
  private checks = 0;
  private redirects: Redirect[] = [];
  /** The cancelled Navigate call the result line tells of */
  private cancelled: { item: HistoryItem; path: string; result: NavigateResult } | null = null;
  private originTimer: ReturnType<typeof setTimeout> | null = null;
  /** Each snapshot read takes the next number; an answer whose number is no longer the latest is dropped */
  private snapshotRead = 0;
  private readonly onVisibility = (event: Event) =>
    this.setVisible((event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false);

  readonly onSelect = (id: string) => this.select(id);
  readonly onOpen = (id: string) => {
    this.select(id);
    this.prefill();
  };

  activate(shell: RouterShell): void {
    this.shell = shell;
    shell.routerTab = this;
  }

  attaching(): void {
    this.stopEvents = this.shell?.onNavigationEvents((events) => this.onNavigation(events)) ?? null;
    this.stopPage = this.shell?.onPageNavigated(() => this.turnPage()) ?? null;
    void this.readPageOrigin().then((origin) => (this.pageOrigin ??= origin));
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    void this.refresh();
  }

  detaching(): void {
    this.stopEvents?.();
    this.stopPage?.();
    this.stopEvents = this.stopPage = null;
    if (this.shell?.routerTab === this) this.shell.routerTab = null;
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    for (const timer of [this.refreshTimer, this.loadingTimer, this.loadTimer, this.originTimer]) if (timer) clearTimeout(timer);
    this.refreshTimer = this.loadingTimer = this.loadTimer = this.originTimer = null;
    this.typing.cancel();
    this.dropCheck();
  }

  // Derived view state

  get isReady(): boolean {
    return this.snapshot?.status === 'ok';
  }

  get noticeTitle(): string | null {
    if (this.snapshot?.status === 'no-router') return 'No router registered';
    if (this.snapshot?.status === 'unsupported') return 'This router is not supported';
    return null;
  }

  get noticeText(): string {
    if (this.snapshot?.status === 'no-router' && this.shell?.status.version === 1) return 'This app does not use aurelia-router. Configure it with configureRouter to inspect routes.';
    if (this.snapshot?.status === 'no-router') return 'This app does not use @aurelia/router. Register RouterConfiguration to inspect routes.';
    return 'The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual.';
  }

  get showFirstError(): boolean {
    return !this.snapshot && !!this.error;
  }

  get current(): RouterSnapshot['current'] {
    return this.snapshot?.current ?? null;
  }

  get currentPath(): string {
    return rootedPath(this.current?.path ?? '');
  }

  get currentUrl(): string {
    return this.current?.url ?? '';
  }

  /** The url only when it adds something to the path, such as a query or fragment */
  get showCurrentUrl(): boolean {
    const url = this.currentUrl.replace(/^\/+/, '');
    return !!url && url !== this.currentPath.replace(/^\/+/, '');
  }

  get isNavigating(): boolean {
    return !!this.snapshot?.isNavigating;
  }

  get currentPathTitle(): string {
    const title = this.current?.title;
    return ['Select the current route', this.showCurrentUrl && `URL ${this.currentUrl}`, title && `Title ${title}`].filter(Boolean).join('\n');
  }

  get busy(): boolean {
    return this.pending || this.loadPending || !!this.snapshot?.isNavigating;
  }

  get deepestId(): string | null {
    return deepestActive(this.snapshot?.tree)?.id ?? null;
  }

  get items(): TreeItem[] {
    const tree = this.snapshot?.tree;
    const deepest = this.deepestId;
    const toItem = (node: RouteNodeInfo, isRoot: boolean, parentPath: string): TreeItem => ({
      id: node.id,
      label: fullLabel(node.path, parentPath, isRoot),
      badges: badgesOf(node),
      children: node.children.map((child) => toItem(child, false, isRoot ? '' : [parentPath, node.path].filter(Boolean).join('/'))),
      current: node.id === deepest ? 'location' : undefined,
      describedBy: node.active ? ACTIVE_DESC_ID : undefined,
      keyshortcuts: 'Alt+Enter',
      opens: 'Use in Navigate',
      highlightId: node.componentId ?? null,
    });
    return tree ? [toItem(tree, true, '')] : [];
  }

  // Stale: the route was active when it was last seen and is no longer, so its last values stay on screen
  get isStale(): boolean {
    const last = this.lastSelected;
    return !!last?.active && last.id === this.selectedId && !findNode(this.snapshot?.tree, this.selectedId)?.active;
  }

  get selected(): RouteNodeInfo | null {
    if (this.isStale) return this.lastSelected;
    return findNode(this.snapshot?.tree, this.selectedId) ?? (this.lastSelected?.id === this.selectedId ? this.lastSelected : null);
  }

  get selectedLabel(): string {
    const node = this.selected;
    return node ? routeLabel(node.path, node.id === this.snapshot?.tree?.id) : '';
  }

  get staleText(): string {
    return this.isStale ? 'Route is no longer active' : '';
  }

  get canSelectInComponents(): boolean {
    const node = this.selected;
    return !!node?.componentId && node.active && !this.isStale;
  }

  get selectInComponentsTitle(): string {
    return this.canSelectInComponents ? selectTitle(this.selected?.component) : 'Route is not active';
  }

  get selectedNavigation(): HistoryItem | null {
    return this.history.find((item) => item.key === this.historyKey) ?? null;
  }

  /** What became of the selected navigation when it did not arrive */
  get outcome(): string | null {
    return this.selectedNavigation?.sentence ?? null;
  }

  /** The navigation that ended last; the failed one rather than the router's way back, a redirected one rather than its target that arrived */
  private get lastNavigation(): HistoryItem | null {
    const { history } = this;
    let at = 0;
    for (; at + 1 < history.length; at++) {
      const item = history[at];
      const before = history[at + 1];
      const isTarget = !item.sentence && before.isCancel && before.extra.startsWith('redirected');
      if (before.page !== item.page || !(item.wayBack || isTarget)) break;
    }
    return history[at] ?? null;
  }

  get lastTrouble(): HistoryItem | null {
    const last = this.lastNavigation;
    return last?.sentence && !this.result && !this.historyShown ? last : null;
  }

  private get openPath(): string {
    return routePath(chainTo(this.snapshot?.tree, this.deepestId ?? '').slice(1));
  }

  /** The route tree holds the open page's values, so those of another navigation are not known */
  get valuesShown(): boolean {
    const item = this.selectedNavigation;
    if (!item) return true;
    if (item.key !== this.history.find(({ kind }) => kind === 'end' || kind === 'page load')?.key) return false;
    if (item.kind === 'end') return true;
    // the app may have navigated on before DevTools listened; a base path or #/ stands in front of the route's path
    const loaded = item.instructions.replace(/\?.*|#(?!\/).*/, '');
    return [this.openPath, this.currentPath].some((path) => loaded.endsWith(path));
  }

  get routeFacts(): Fact[] {
    const node = this.selected;
    if (!node) return [];
    const component = isUnloaded(node) && node.lazy ? '(lazy, not loaded)' : node.component;
    const route: Record<string, unknown> = {
      Path: node.path && node.path !== this.selectedLabel ? node.path : undefined,
      'Final path': this.valuesShown && node.finalPath && node.finalPath !== node.path ? node.finalPath : undefined,
      Component: component || undefined,
      Title: node.title && node.title !== this.selectedLabel ? node.title : undefined,
    };
    if (isRedirect(node)) delete route.Component;
    return facts(route);
  }

  get fallbackIsFunction(): boolean {
    return !!this.selected?.config?.fallback?.startsWith('ƒ');
  }

  get configFacts(): Fact[] {
    const config = this.selected?.config;
    if (!config) return [];
    const defaults: Record<string, unknown> = CONFIG_DEFAULTS[this.isV1Router ? 1 : 2];
    // Observation defines read-but-missing keys as undefined, so optional keys are kept only when set
    const shown = Object.entries(config).filter(([key, value]) => value != null && value !== '' && value !== defaults[key] && !(key === 'fallback' && this.fallbackIsFunction));
    return facts(Object.fromEntries(shown));
  }

  get configShown(): boolean {
    return this.configFacts.length > 0 || this.fallbackIsFunction || !!this.configError;
  }

  get fallbackText(): string {
    return this.selected?.config?.fallback ?? '';
  }

  get configError(): string | null {
    return this.selected?.configError ?? null;
  }

  get hooksError(): string | null {
    return this.selected?.hooksError ?? null;
  }

  get hookRows(): HookRow[] {
    return (this.selected?.hooks ?? []).map((hook, index) => {
      const owner = hook.source === 'component' ? hook.owner : `${hook.owner} (${hook.source})`;
      return { index, name: hook.name, owner };
    });
  }

  get hooksCount(): string {
    return this.hookRows.length ? String(this.hookRows.length) : '';
  }

  get hooksShown(): boolean {
    return this.hookRows.length > 0 || !!this.hooksNotice || !!this.hooksError;
  }

  get hooksNotice(): string {
    const node = this.selected;
    if (!node || this.hookRows.length || node.hooks === undefined) return '';
    if (isRedirect(node)) return REDIRECT_NO_COMPONENT;
    if (node.hooks === null) return this.isV1Router ? 'Hooks are shown while this route is active.' : 'Hooks are known after the route loads.';
    return '';
  }

  get sourceName(): string {
    return this.selected?.component ?? this.selectedLabel;
  }

  get isV1Router(): boolean {
    return this.snapshot?.version === 1;
  }

  get openSourceReason(): string | null {
    const node = this.selected;
    if (!node) return 'Select a route';
    if (isRedirect(node)) return REDIRECT_NO_COMPONENT;
    if (this.isV1Router && node.id === this.snapshot?.tree?.id && !node.component) return 'The root route has no component';
    if (isUnloaded(node) && this.isV1Router) return "Open the route first: Aurelia 1 keeps only the active route's component";
    if (isUnloaded(node) || !node.component) return NOT_LOADED;
    return null;
  }

  get openSourceDisabled(): boolean {
    return this.openPending || !!this.openSourceReason;
  }

  get openSourceTitle(): string {
    return this.openSourceReason ?? `Open ${this.sourceName} in Sources (Alt+O)`;
  }

  get openEditorDisabled(): boolean {
    return this.openPending || !!this.openSourceReason;
  }

  get fallbackEditorTitle(): string {
    return this.editor.titleOf('Open the fallback function');
  }

  async openInEditor(target?: RouteSourceTarget): Promise<void> {
    const node = this.selected;
    if (!node || this.openEditorDisabled) return;
    this.openPending = true;
    this.openError = null;
    const result = await this.editor.open(target === undefined ? { kind: 'route', routeId: node.id, componentName: node.component ?? undefined } : { kind: 'route', routeId: node.id, target });
    this.openPending = false;
    if (result.ok) return;
    this.openError = result.message;
    this.editor.dropNote();
  }

  get detailSections(): DetailSection[] {
    const node = this.valuesShown ? this.selected : null;
    return [
      { key: 'params', title: 'Params', facts: facts(node?.params ?? {}) },
      { key: 'query', title: 'Query params', facts: facts(node?.queryParams ?? {}) },
      { key: 'data', title: 'Data', facts: facts(typeof node?.data === 'object' && node.data ? (node.data as Record<string, unknown>) : { value: node?.data }) },
    ].filter((part) => part.facts.length);
  }

  get detailClass(): string {
    return [this.isStale ? 'router-stale' : '', this.busy ? 'router-dim' : ''].join(' ').trim();
  }

  get selectDisabled(): boolean {
    return !this.canSelectInComponents;
  }

  get historyShown(): boolean {
    return this.subTab === 'history';
  }

  get canClearHistory(): boolean {
    return this.history.length > 0 || this.dropped > 0;
  }

  get clearTitle(): string {
    return clearTitle(this.canClearHistory, 'Clear the navigation history');
  }

  readonly subTabs: TabDefinition[] = [
    { id: 'routes', label: 'Routes' },
    { id: 'history', label: 'History' },
  ];

  readonly historyColumns = new TableColumns('router-history', 'path', [
    { id: 'time', label: 'Time' },
    { id: 'path', label: 'Path' },
    { id: 'extra', label: 'Details' },
  ]);

  /** One path width for the header and all rows; a width the user set for Details wins */
  get historyStyle(): string {
    const chars = Math.max(MIN_PATH_CHARS, ...this.history.map((item) => item.path.length));
    return [`--path: ${chars}ch`, this.historyColumns.style].filter(Boolean).join('; ');
  }

  get historyClass(): string {
    return [this.historyColumns.hiddenClass, this.historyColumns.widths.extra === undefined ? '' : 'col-sized-extra'].filter(Boolean).join(' ');
  }

  private get historyFocus(): number {
    return Math.max(0, this.history.findIndex((item) => item.key === this.historyFocusKey));
  }

  get historyTabKey(): string | null {
    return this.history[this.historyFocus]?.key ?? null;
  }

  get historyEmpty(): boolean {
    return this.history.length === 0;
  }

  get droppedText(): string {
    return `${plural(this.dropped, 'navigation')} dropped`;
  }

  get canGo(): boolean {
    return this.navigateValue.trim().length > 0;
  }

  get goDisabled(): boolean {
    return !this.canGo;
  }

  get goTitle(): string {
    return this.canGo ? 'Navigate the app to this path (Enter)' : 'Type a path to navigate to';
  }

  // Search

  get searchMatches(): string[] {
    return this.filter ? (this.treeView?.matchIds ?? []) : [];
  }

  get matchPosition(): number {
    return this.matchId ? this.searchMatches.indexOf(this.matchId) + 1 : 0;
  }

  private readonly routesRefresh = { things: 'routes', run: () => this.refreshRoutes() };

  get statusRefresh(): StatusRefresh | null {
    return this.historyShown ? null : this.routesRefresh;
  }

  /** "N matches" until the user steps, then "k of N"; History has no search */
  get matchText(): string {
    if (!this.filter || this.historyShown) return '';
    const total = this.searchMatches.length;
    return this.matchPosition ? `${formatNumber(this.matchPosition)} of ${formatNumber(total)}` : matchesText(total);
  }

  get statusItems(): string[] {
    return [this.historyShown ? plural(this.history.length, 'navigation') : plural(routeCount(this.snapshot?.tree), 'route')];
  }

  get noMatches(): boolean {
    return !!this.filter && this.searchMatches.length === 0;
  }

  get noMatchText(): string {
    return noMatch('routes', this.filter);
  }

  get stepDisabled(): boolean {
    return this.searchMatches.length === 0;
  }

  get resultRole(): string | null {
    return this.result?.kind === 'error' ? 'alert' : null;
  }

  // Snapshot pulls

  async refresh(): Promise<boolean> {
    if (!this.visible) return false;
    if (this.refreshTimer) clearTimeout(this.refreshTimer);
    this.refreshTimer = null;
    this.pending = true;
    if (!this.snapshot && !this.loadingTimer) {
      this.loadingTimer = setTimeout(() => (this.loadingShown = true), LOADING_DELAY_MS);
    }
    const read = ++this.snapshotRead;
    const result = await this.debugHost.getRouterSnapshot();
    if (read !== this.snapshotRead) return false;
    this.pending = false;
    if (this.loadingTimer) clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
    this.loadingShown = false;
    if (isHookCallError(result)) {
      this.error = result.error;
      return true;
    }
    this.error = null;
    this.snapshot = result;
    this.endLoadOfOpenPath();
    this.reconcile();
    void this.explainRedirects();
    return true;
  }

  async refreshRoutes(): Promise<void> {
    if ((await this.refresh()) && !this.error) this.announcer.announce('Routes reloaded');
  }

  private scheduleRefresh(): void {
    if (this.refreshTimer) return;
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null;
      void this.refresh();
    }, REFRESH_COALESCE_MS);
  }

  private setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) void this.refresh();
    else if (this.refreshTimer) {
      clearTimeout(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  // Selection

  private reconcile(): void {
    if (!this.manualSelection) this.selectedId = this.deepestId;
    const found = findNode(this.snapshot?.tree, this.selectedId);
    if (found && !this.isStale) this.lastSelected = found;
  }

  select(id: string): void {
    this.historyKey = null;
    this.pick(id);
  }

  private pick(id: string): void {
    this.openError = null;
    this.manualSelection = true;
    this.selectedId = id;
    this.lastSelected = findNode(this.snapshot?.tree, id) ?? this.lastSelected;
  }

  selectCurrentRoute(): void {
    this.historyKey = this.beforeHistory = null;
    this.manualSelection = false;
    this.reconcile();
  }

  /** Cross-tab entry point: selects and focuses the route node of a component, else the current route. */
  async showComponentRoute(componentId: string): Promise<void> {
    this.subTab = 'routes';
    if (this.searchText || this.filter) this.clearSearch();
    await this.refresh();
    const node = findWhere(this.snapshot?.tree, (n) => n.componentId === componentId);
    if (node) this.select(node.id);
    else {
      this.selectCurrentRoute();
      this.announcer.announce('This component has no route of its own. Showing the current route.');
    }
    this.revealSelected();
  }

  /** Cross-tab entry point from the Timeline: the navigation in History, else the route its path matches, else the current route. */
  async showNavigation({ id, path, pagesAgo = 0 }: NavigationTarget): Promise<void> {
    const page = this.page - pagesAgo;
    await this.refresh();
    const item = id == null ? null : this.history.find((entry) => entry.id === id && entry.page === page);
    if (item) return this.showHistoryItem(item);
    this.subTab = 'routes';
    if (this.searchText || this.filter) this.clearSearch();
    const node = path ? await this.routeForPath(path) : null;
    if (node) this.select(node.id);
    else {
      this.selectCurrentRoute();
      this.announcer.announce('This navigation is no longer in the Router history. Showing the current route.');
    }
    this.revealSelected();
  }

  showHistoryItem(item: HistoryItem): void {
    void this.selectHistory(item);
    this.subTab = 'history';
    setTimeout(() => focusRow(this.historyList));
  }

  private async routeForPath(path: string): Promise<RouteNodeInfo | null> {
    const result = await this.debugHost.testRoute(path.split(/[?#]/)[0] || '/');
    if (isHookCallError(result) || result.route === null) return null;
    return findWhere(this.snapshot?.tree, (n) => n.path === result.route);
  }

  private revealSelected(): void {
    const id = this.selectedId;
    if (!id) return;
    this.treeView?.reveal(id);
    queueTask(() => this.treeView?.scrollToRow(id));
    this.treeView?.focusLater(id);
  }

  selectInComponents(): void {
    const id = this.selected?.componentId;
    if (id && this.canSelectInComponents) this.shell?.selectComponent(id);
  }

  searchTextChanged(): void {
    this.typing.run(this.searchText);
  }

  private applyFilter(filter: string): void {
    this.filter = filter;
    this.matchId = null;
    if (this.noMatches) this.announcer.announce(this.noMatchText);
  }

  clearSearch(): void {
    this.searchText = '';
    this.applyFilter('');
  }

  clearFilter(): void {
    this.clearSearch();
    this.searchInput?.focus();
  }

  step(direction: 1 | -1): void {
    const ids = this.searchMatches;
    const id = nextMatch(ids, this.matchId, direction);
    if (!id) return;
    this.matchId = id;
    this.select(id);
    if (!this.treeView?.isShown(id)) this.treeView?.reveal(id);
    this.announcer.announce(`Match ${formatNumber(ids.indexOf(id) + 1)} of ${formatNumber(ids.length)}: ${this.labelOf(id)}`);
    queueTask(() => this.treeView?.scrollToRow(id));
  }

  private labelOf(id: string): string {
    return this.treeView?.rows.find((row) => row.id === id)?.label ?? id;
  }

  focusTree(): void {
    this.treeView?.focusRow(this.matchId ?? this.searchMatches[0] ?? this.treeView.tabbableId);
  }

  showRoutes(): void {
    this.subTab = 'routes';
  }

  async openSource(target?: RouteSourceTarget): Promise<void> {
    const node = this.selected;
    if (!node || this.openSourceDisabled) return;
    const name = target === undefined ? this.sourceName : target === 'fallback' ? 'fallback' : (this.hookRows[target]?.name ?? 'hook');
    this.openPending = true;
    this.openError = null;
    const result = await (target === undefined ? this.debugHost.openRouteSource(node.id) : this.debugHost.openRouteSource(node.id, target));
    this.openPending = false;
    if (result === true) return;
    this.openError = couldNotOpen(name, result);
  }

  toggleSection(name: string): void {
    this.expanded[name] = !this.expanded[name];
  }

  // History

  subTabChanged(tab: string): void {
    if (tab === 'history') this.openHistory();
    else this.leaveHistory();
  }

  private openHistory(): void {
    const last = this.lastNavigation;
    if (!last || this.selectedNavigation) return;
    const { selectedId, lastSelected, manualSelection } = this;
    this.beforeHistory = { selectedId, lastSelected, manualSelection };
    void this.explain(last);
  }

  /** A row the user did not choose leaves no trace in Routes */
  private leaveHistory(): void {
    if (!this.beforeHistory) return;
    this.historyKey = null;
    Object.assign(this, this.beforeHistory);
    this.beforeHistory = null;
    this.reconcile();
  }

  private onNavigation(events: HookEvent<RouterNavigationEvent>[]): void {
    let refresh = false;
    for (const event of events) {
      const item = this.addHistory(event);
      if (item) {
        this.correlate(item, event.payload);
        this.noteRedirect(item, event.payload);
      }
      refresh ||= !item || REFRESH_KINDS.includes(item.kind) || !!event.payload.redirectedFrom;
    }
    this.evict();
    if (refresh) this.scheduleRefresh();
  }

  private noteRedirect(item: HistoryItem, { redirectedFrom, reason, guard }: RouterNavigationEvent): void {
    if (redirectedFrom) this.redirects.push({ item, path: routeOf(redirectedFrom), guard });
    else if (item.isCancel && item.extra.startsWith('redirected')) this.redirects.push({ item, path: item.instructions, reason });
  }

  /** The route tree knows the guards on the way and which redirects the app's routes ask for themselves */
  private async explainRedirects(): Promise<void> {
    for (const { item, path, reason, guard } of this.redirects.splice(0)) {
      if (item.page !== this.page) continue;
      if (item.isCancel) await this.nameGuard(item, path, reason);
      else await this.explainArrival(item, path, guard);
    }
  }

  private async nameGuard(item: HistoryItem, path: string, reason?: string): Promise<void> {
    const guard = await this.guardOf(path);
    if (!guard) return;
    item.extra = cancelText(reason, false, guard);
    item.sentence = `${item.path} ${item.extra}`;
    if (this.cancelled?.item === item && this.cancelled.result === this.result) this.result = { kind: 'cancel', text: `Navigation to ${this.cancelled.path} was ${item.extra}` };
  }

  /** The only canLoad that can have run on the way to a path. Null on Aurelia 1, where the hook names the guard */
  private async guardOf(path: string): Promise<string | null> {
    if (this.isV1Router) return null;
    const result = await this.debugHost.testRoute(path);
    const tree = this.snapshot?.tree;
    if (isHookCallError(result) || !tree) return null;
    const levels = levelsOf(result);
    const nodes = this.nodesOf(result);
    if (nodes.length < levels.length || levels[levels.length - 1].rest != null) return null;
    // a second viewport may have run a guard of its own
    if ([tree, ...nodes].some(({ children }) => children.filter(({ active }) => active).length > 1)) return null;
    if (nodes.some(({ hooks, hooksError }) => !hooks || hooksError)) return null;
    const owners = new Set(nodes.flatMap(({ hooks }) => hooks!.filter(({ name }) => name === 'canLoad').map(({ owner }) => owner)));
    if (owners.size !== 1 || !(await this.debugHost.listsEveryGuard(nodes.map(({ id }) => id)))) return null;
    return `canLoad of ${[...owners][0]}`;
  }

  /** On Aurelia 1 a guard's redirect arrives like that of a redirect route, unless the hook is sure of the guard. After a page load nothing tells who redirected */
  private async explainArrival(item: HistoryItem, path: string, guard?: string): Promise<void> {
    const target = routeOf(item.instructions);
    const pageLoad = item.kind === 'page load';
    if (path === target || (!pageLoad && !this.isV1Router)) return;
    if (!guard) {
      const result = await this.debugHost.testRoute(path);
      if (isHookCallError(result) || levelsOf(result).some(({ route, redirectTo }) => route === null || redirectTo != null)) return;
    }
    item.sentence = `${path} ${redirectText(target, pageLoad ? '' : (guard ?? 'a guard'))}`;
  }

  /** One row per navigation, newest first: its end, cancel or error updates the start's row. Null for the cancel that follows an error, with which the router restores the old route */
  private addHistory(event: HookEvent<RouterNavigationEvent>): HistoryItem | null {
    const { channel, id, instructions, trigger, error, redirectedFrom, reason } = event.payload;
    const target = { id, channel, instructions, path: rootedPath(instructions) };
    const redirect = redirectedFrom ? `redirected from ${redirectedFrom}` : '';
    if (channel === 'page-load') return this.pushHistory(event, { ...target, kind: 'page load', extra: ['Page loaded', redirect].filter(Boolean).join(' · ') });
    const kind = channel.startsWith(CHANNEL_PREFIX) ? channel.slice(CHANNEL_PREFIX.length) : channel;
    const wayBack = this.goesBack;
    if (kind === 'end') this.arrived = true;
    else if (id === 1) this.arrived = false;
    this.goesBack = kind === 'cancel' && reason === NO_ROUTE_OR_ERROR && this.arrived;
    if (kind === 'start') {
      if (id != null) {
        this.starts.set(id, { t: event.t, trigger: trigger ?? null });
        this.failed.delete(id);
      }
      return this.pushHistory(event, { ...target, kind, extra: 'Navigating…', wayBack });
    }
    if (kind === 'cancel' && id != null && this.failed.has(id)) return null;
    const started = id != null ? this.starts.get(id) : undefined;
    if (id != null) {
      this.starts.delete(id);
      if (kind === 'error') this.failed.add(id);
    }
    const by = trigger ?? started?.trigger;
    const extra =
      kind === 'error' ? `failed: ${error ?? ''}`
      : kind === 'cancel' ? cancelledText(event.payload)
      : [started ? formatWholeMs(event.t - started.t) : '', redirect, by == null ? '' : `by ${triggerWords(by)}`].filter(Boolean).join(' · ');
    const start = started && this.history.find((item) => item.id === id && item.page === this.page && item.kind === 'start');
    const isError = kind === 'error';
    const isCancel = kind === 'cancel';
    const fields = { ...target, kind, extra, sentence: isError || isCancel ? `${target.path} ${extra}` : null, isError, isCancel };
    // the row stays the same object, so it keeps the focus
    return start ? Object.assign(start, fields) : this.pushHistory(event, fields);
  }

  private pushHistory(event: HookEvent<RouterNavigationEvent>, fields: Pick<HistoryItem, 'id' | 'kind' | 'channel' | 'instructions' | 'path' | 'extra'> & Partial<HistoryItem>): HistoryItem {
    const time = formatTimestamp(event.t);
    const item: HistoryItem = { sentence: null, isError: false, isCancel: false, ...fields, page: this.page, key: `nav-${++this.historyRows}`, time, shortTime: time.slice(0, 8) };
    this.history.unshift(item);
    return item;
  }

  private evict(): void {
    const overflow = this.history.length - (this.shell?.timelineBufferSize ?? 500);
    if (overflow <= 0) return;
    const gone = new Set(this.history.splice(-overflow));
    this.redirects = this.redirects.filter(({ item }) => !gone.has(item));
    this.dropped += overflow;
  }

  private async readPageOrigin(): Promise<string | null> {
    try {
      return new URL(await this.debugHost.getPageUrl()).origin;
    } catch {
      return null;
    }
  }

  private turnPage(): void {
    this.page++;
    this.arrived = true;
    this.goesBack = false;
    this.starts.clear();
    this.failed.clear();
    void this.onPageNavigated();
  }

  // Another app's routes, Navigate text and history would read as this app's
  private async onPageNavigated(retries = ORIGIN_RETRIES): Promise<void> {
    if (this.originTimer) clearTimeout(this.originTimer);
    this.originTimer = null;
    const origin = await this.readPageOrigin();
    // The new document may not answer an eval yet right after the navigation
    if (!origin) {
      if (retries > 0) this.originTimer = setTimeout(() => void this.onPageNavigated(retries - 1), ORIGIN_RETRY_MS);
      return;
    }
    const moved = !!this.pageOrigin && origin !== this.pageOrigin;
    this.pageOrigin = origin;
    if (!moved) return;
    this.clearHistory();
    this.selectedId = this.lastSelected = this.result = this.load = this.beforeHistory = null;
    this.manualSelection = false;
    this.navigateValue = '';
    this.dropCheck();
    void this.refresh();
  }

  clearHistory(): void {
    this.history = [];
    this.redirects = [];
    this.dropped = 0;
    this.historyKey = this.historyFocusKey = null;
    this.starts.clear();
  }

  selectHistory(item: HistoryItem, held = false): Promise<void> | undefined {
    this.beforeHistory = null;
    this.historyKey = this.historyFocusKey = item.key;
    return this.loads.run(() => (this.historyKey === item.key ? this.explain(item) : undefined), held);
  }

  /** Shows the route a navigation went to and, when it did not arrive, why */
  private async explain(item: HistoryItem): Promise<void> {
    this.historyKey = this.historyFocusKey = item.key;
    this.dropCheck();
    this.result = null;
    const match = (node: RouteNodeInfo | null | undefined): RouteNodeInfo | null =>
      !node ? null : node.active && node.finalPath === item.instructions ? node : node.children.map(match).find(Boolean) ?? null;
    const found = match(this.snapshot?.tree) ?? (await this.routeForPath(item.instructions));
    if (this.historyKey !== item.key) return;
    if (found) this.pick(found.id);
    else this.announcer.announce('No route matches this navigation now.');
  }

  onHistoryKeydown(event: KeyboardEvent): boolean {
    const { history } = this;
    return listKeydown(event, {
      count: history.length,
      at: history.length ? this.historyFocus : -1,
      select: (index, held) => {
        void this.selectHistory(history[index], held);
        focusRow(this.historyList, index);
      },
      detail: () => this.detail,
    });
  }

  onTreeKeydown(event: KeyboardEvent): boolean {
    return treeKeydown(event, this.selectedId, this.detail);
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => (this.historyShown ? focusRow(this.historyList) : this.treeView?.focusSelected()));
  }

  // Navigate input

  /** The selected route from the top of the tree down, without the root; empty for the root and for a route no longer in the tree */
  private get selectedChain(): RouteNodeInfo[] {
    return chainTo(this.snapshot?.tree, this.selected?.id ?? '').slice(1);
  }

  get navigatesAtOnce(): boolean {
    const chain = this.selectedChain;
    return chain.length > 0 && !chain.some(({ path }) => path === UNKNOWN_PATH || NEEDS_INPUT.test(path));
  }

  get useRouteLabel(): string {
    return this.navigatesAtOnce ? 'Navigate' : 'Use in Navigate';
  }

  get useRouteTitle(): string {
    return this.navigatesAtOnce ? `Go to ${routePath(this.selectedChain)} in the page` : 'Put this route in Navigate, then press Enter';
  }

  useRoute(): void {
    if (!this.navigatesAtOnce) return this.prefill();
    this.navigateValue = routePath(this.selectedChain);
    void this.go();
  }

  async go(): Promise<void> {
    const path = this.navigateValue.trim();
    if (!path) return;
    this.dropCheck();
    this.result = null;
    this.clearLoad();
    this.load = { path, id: null };
    this.loadPending = true;
    this.loadTimer = setTimeout(() => {
      this.loadTimer = null;
      if (this.load?.path === path && this.load.id === null) this.finishLoad({ kind: 'error', text: `Navigation to ${path} did not start` });
    }, LOAD_START_TIMEOUT_MS);
    const started = await this.debugHost.routerLoad(path);
    if (this.load?.path !== path) return;
    if (isHookCallError(started) && started.error === 'no-router') this.finishLoad({ kind: 'error', text: 'This page has no router.' });
    else if (isHookCallError(started)) this.finishLoad({ kind: 'error', text: `Navigation to ${path} failed: ${started.error}` });
    else if (started === false) this.finishLoad({ kind: 'cancel', text: `Navigation to ${path} was cancelled` });
    else if (this.isV1Router) void this.refresh();
  }

  /** Aurelia 1 starts no navigation, so sends no event, for the path that is already open */
  private endLoadOfOpenPath(): void {
    const load = this.load;
    if (!load || load.id !== null || !this.isV1Router || !this.current || this.isNavigating) return;
    if (rootedPath(load.path.replace(/^#/, '')) !== this.currentPath) return;
    this.finishLoad(null);
    this.announcer.announce(`Navigated to ${load.path}`);
  }

  private async check(path: string): Promise<void> {
    if (!path) {
      this.result = null;
      return;
    }
    const check = ++this.checks;
    const result = await this.debugHost.testRoute(path);
    if (check !== this.checks) return;
    if (isHookCallError(result)) {
      this.result = { kind: 'error', text: couldNot(`check ${path}`, result.error), check: true };
      return;
    }
    this.result = { kind: 'test', text: describeTest(result, path, !!this.nodesOf(result).at(-1)?.active), check: true };
    this.announcer.announce(this.result.text);
  }

  private dropCheck(): void {
    this.checking.cancel();
    this.checks++;
  }

  /** The rows of the levels a path matches, from the outermost down to the first that is not in the tree */
  private nodesOf(result: RouteTestResult): RouteNodeInfo[] {
    const nodes: RouteNodeInfo[] = [];
    let rows = this.snapshot?.tree?.children;
    for (const { route } of levelsOf(result)) {
      const found = route === null ? undefined : rows?.find((child) => child.path.replace(/^\/+/, '') === route);
      if (!found) break;
      nodes.push(found);
      rows = found.children;
    }
    return nodes;
  }

  private correlate(item: HistoryItem, payload: RouterNavigationEvent): void {
    const load = this.load;
    if (!load) return;
    if (item.kind === 'start' && load.id === null) {
      load.id = item.id;
      if (this.loadTimer) clearTimeout(this.loadTimer);
      this.loadTimer = null;
      return;
    }
    if (load.id === null || item.id !== load.id) return;
    if (item.kind === 'end') {
      this.finishLoad(null);
      this.announcer.announce(`Navigated to ${load.path}`);
    } else if (item.kind === 'cancel') {
      const result: NavigateResult = { kind: 'cancel', text: `Navigation to ${load.path} was ${item.extra}` };
      this.cancelled = { item, path: load.path, result };
      this.finishLoad(result);
      this.announcer.announce(`Navigation ${item.extra}`);
    } else if (item.kind === 'error') {
      this.finishLoad({ kind: 'error', text: `Navigation to ${load.path} failed: ${payload.error ?? ''}` });
    }
  }

  private finishLoad(result: NavigateResult | null): void {
    if (!this.result?.check) this.result = result;
    this.clearLoad();
  }

  private clearLoad(): void {
    this.load = null;
    this.loadPending = false;
    if (this.loadTimer) clearTimeout(this.loadTimer);
    this.loadTimer = null;
  }

  onNavigateInput(): void {
    this.dropCheck();
    if (!this.result?.check) this.result = null;
    this.checking.run(this.navigateValue);
  }

  onNavigateKeydown(event: KeyboardEvent): boolean {
    // The field loses the focus before the event reaches the document, where DevTools takes Escape to open the drawer
    if (event.key === 'Escape') event.stopPropagation();
    if (event.key === 'Enter') void this.go();
    else if (event.key === 'Escape' && this.navigateValue) {
      this.navigateValue = '';
      this.onNavigateInput();
    } else if (event.key === 'Escape') {
      this.input?.blur();
      this.root?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')?.focus();
    } else return true;
    event.preventDefault();
    return false;
  }

  prefill(): void {
    const node = this.selected;
    if (!node) return;
    const chain = this.selectedChain;
    const path = (this.navigateValue = routePath(chain.length ? chain : [node]));
    this.dropCheck();
    this.result = null;
    // only an inactive route gives its pattern; a value such as 12:30 is no parameter
    const param = node.finalPath ? null : PARAM.exec(path);
    queueTask(() => {
      this.input?.focus();
      if (param) this.input?.setSelectionRange(param.index, param.index + param[0].length);
    });
  }
}
