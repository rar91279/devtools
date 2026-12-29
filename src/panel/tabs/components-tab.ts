import { computed, observable, queueTask, resolve } from 'aurelia';
import { ProxyObservable } from '@aurelia/runtime';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import type { ProblemLog } from '../problem-log';
import type { DevtoolsShell } from '../../sidebar/devtools-shell';
import { searchable, type TreeBadge, type TreeItem, type TreeSearch, type TreeView } from '../../sidebar/components/tree-view';
import { nameMatcher } from '../../sidebar/text-match';
import { updateCount, updateText } from '../../sidebar/format';
import { SHOW_ALL_ROWS, nameRulePattern, starKeyOf, type TreeHide } from '../../sidebar/preferences';
import { nextMatch } from '../../sidebar/components/tree-search';
import { ComponentNode, ComponentTreeSnapshot, ErrorEntry, type SavedProfile, type ActivationSettledPayload, type ActivationsPendingPayload, type InspectedFrame, isHookCallError, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail, type TimelineRow, type UpdateCountsPayload } from '../../shared/types';
import { frameKey, splitFrameKey } from '../../shared/frame-key';
import { FRAMEWORK_ELEMENTS } from '../../shared/framework-elements';
import { TypingPause } from '../../sidebar/typing-pause';
import { detailKeydown, treeKeydown } from '../../sidebar/list-keys';
import type { Expandable } from '../../sidebar/components/search-row';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from './navigation-retry';
import { PROPERTY_WRITTEN_EVENT } from '../../sidebar/components/property-list';
import { matchPath, RESTORE_MS, selectionPath, type PathStep } from '../../shared/selection-path';
import { tasksSettled } from '@aurelia/runtime';
import { formatNumber, plural } from '../../shared/notation';
import { matchesText } from '../status';
import { startupOf, type Startup } from '../../shared/startup';
import { StartupMeasure } from '../startup-measure';
import type { GraphSource, OpenPlace } from '../reactivity-graph/reactivity-graph';
import { COMPONENT_GONE, NO_ANSWER, couldNot, noMatch } from '../../shared/sentences';

export const TREE_CHANGED_DEBOUNCE_MS = 100;
export const LOOKING_DELAY_MS = 300;
const OWN_WRITE_QUIET_MS = 1000;
export const COUNTS_FLUSH_MS = 250;
export const RECENT_MS = 600;
export const PENDING_TICK_MS = 1000;
export const MAX_FRAME_ROWS = 8;
const FRAME_ROW = 'frame@';
const FRAME_ROW_NOTE = 'This row is an iframe. Expand it to see its app.';
const FRAMES_MORE = 'frames-more';
const FRAMES_MORE_NOTE = `The tree lists the first ${MAX_FRAME_ROWS} frames only.`;
const isFrameRow = (id: string | null) => !!id?.startsWith(FRAME_ROW);

/** A frame's tree with every id keyed by its frame */
function inFrame(nodes: ComponentNode[], frame: string): ComponentNode[] {
  return nodes.map((node) => ({ ...node, componentId: frameKey(node.componentId, frame), children: inFrame(node.children, frame) }));
}

function keyedBy<T>(record: Record<string, T>, frame: string | null): Record<string, T> {
  return frame ? Object.fromEntries(Object.entries(record).map(([id, value]) => [frameKey(id, frame), value])) : record;
}

/** Top-frame rows name the top frame for hover while an iframe is selected, since a plain id means the selected frame */
function highlightInTop(items: TreeItem[]): void {
  for (const item of items) {
    if (item.highlightId === undefined) item.highlightId = `${item.id}@`;
    highlightInTop(item.children);
  }
}

export interface UpdateCounts {
  counts: Record<string, number>;
  recent: Record<string, true>;
  last?: LastUpdates;
}

/** The path of a component within the app roots of its own frame */
interface OwnPath {
  steps: PathStep[];
  frame: string | null;
}

type LastUpdates = NonNullable<UpdateCountsPayload['last']>;

/** Start of each pending activation by component id; null when it began before tracking */
export interface PendingStarts {
  starts: Record<string, number | null>;
  now: number;
}

export type ComponentsShell = DevtoolsShell & {
  problems?: Pick<ProblemLog, 'removeComponent'>;
  componentsTab?: ComponentsTab | null;
  pendingComponentId?: string | null;
  /** Takes the key of a tree row */
  selectComponent?(rowKey: string): void;
  pendingSearch?: string | null;
  activeTab?: string;
  /** Every frame the panel found; iframes with an app (or that cannot be inspected) become frame rows */
  frames?: InspectedFrame[];
  /** The frame of the selected component, null for the top frame */
  selectedFrame?: string | null;
  followFrame?(frame: string | null): Promise<void>;
  refreshFrames?(): Promise<void>;
  /** The root row of the app the toolbar switcher picked; null shows every app */
  scopeRootId?: string | null;
  profilerTab?: { recording: boolean; pageProfile: SavedProfile | null } | null;
  showStartup?(name: string, componentId: string, saved: SavedProfile): void;
};

const BADGE_WORDS: Record<string, TreeBadge> = {
  dialog: { text: 'dialog', word: 'dialog' },
  containerless: { text: 'no host element', word: 'no host element', alias: 'containerless', title: 'Renders without a host element' },
  shadow: { text: 'shadow DOM', word: 'shadow DOM', title: 'Rendered inside a shadow root' },
  attr: { text: 'attribute', word: 'attribute', title: 'Custom attribute' },
};

function countBadge(count: number, recent: boolean, last?: LastUpdates[string]): TreeBadge {
  const times = plural(count, 'time');
  return {
    text: `${updateCount(count)} ${count === 1 ? 'update' : 'updates'}`,
    word: `updated ${times}`,
    count: true,
    className: recent ? 'count recent' : 'count',
    title: last ? `Updated ${times}. Last: ${updateText(last)}${last.cause ? ` after ${last.cause.label}` : ''}` : `Updated ${times}.`,
  };
}

function pendingBadge(since: number | null, now: number): TreeBadge {
  if (since === null) return { text: 'activating', word: 'activating', alias: 'pending', className: 'pending', title: 'Still activating.' };
  const s = (Math.max(0, now - since) / 1000).toFixed(1);
  return {
    text: `activating ${s} s`,
    word: `activating ${s} seconds`,
    alias: 'pending',
    className: 'pending',
    title: `Still activating after ${s} s. A lifecycle hook (binding, attaching, loading …) is waiting.`,
  };
}

function errorBadge(count: number): TreeBadge {
  const word = plural(count, 'error');
  return { text: word, word, count: true, className: 'count errors', title: `${word}. Select to see ${count === 1 ? 'it' : 'them'}` };
}

function warningBadge(count: number): TreeBadge {
  const word = plural(count, 'warning');
  return { text: word, word, count: true, className: 'count warnings', title: `${plural(count, 'Aurelia warning')} recorded by the Timeline` };
}

const STAR_BADGE: TreeBadge = { text: '★', word: 'starred', className: 'starred', title: 'Starred' };
const CACHED_BADGE: TreeBadge = { text: 'cached', word: 'cached', title: 'Kept by its template controller while hidden' };
const FORCED_BADGE: TreeBadge = { text: 'forced', word: 'forced', title: 'Branch forced by Aurelia DevTools; Restore in the inspector' };

/** When the template controller that keeps a cached component shows it again */
const SHOWN_AGAIN_WHEN: Record<string, string> = {
  if: 'its condition is true',
  else: 'the if condition is false',
  case: 'its case matches',
  'default-case': 'no case matches',
  pending: 'the promise is pending again',
  then: 'the promise settles that way',
  catch: 'the promise settles that way',
};

export function badgesOf(node: ComponentNode, updates: UpdateCounts | null = null, errors: Record<string, number> = {}, pending: PendingStarts | null = null, starred?: Set<string>, warnings: Record<string, number> = {}): TreeBadge[] {
  const badges: TreeBadge[] = [];
  if (node.tag) badges.push({ text: `as ${node.name}`, word: `registered as ${node.name}`, className: 'registered-name', title: `Registered as ${node.name}, written as ${node.tag}` });
  if (starred?.has(starKeyOf(node))) badges.push(STAR_BADGE);
  if (node.kind === 'custom-attribute') badges.push(node.hostTag ? { ...BADGE_WORDS.attr, className: 'attribute-word' } : BADGE_WORDS.attr);
  if (node.dialog) badges.push(BADGE_WORDS.dialog);
  if (node.containerless) badges.push(BADGE_WORDS.containerless);
  if (node.inShadowRoot) badges.push(BADGE_WORDS.shadow);
  if (node.name === 'repeat') badges.push({ text: plural(node.children.length, 'item'), word: plural(node.children.length, 'item') });
  const since = pending?.starts[node.componentId];
  if (since !== undefined) badges.push(pendingBadge(since, pending!.now));
  if (node.forced) badges.push(FORCED_BADGE);
  if (node.branch) badges.push({ text: node.branch, word: `promise ${node.branch}`, title: 'Promise state as shown by promise.bind' });
  const count = updates?.counts[node.componentId];
  if (count) badges.push(countBadge(count, !!updates!.recent[node.componentId], updates!.last?.[node.componentId]));
  if (errors[node.componentId]) badges.push(errorBadge(errors[node.componentId]));
  if (warnings[node.componentId]) badges.push(warningBadge(warnings[node.componentId]));
  if (node.inactive) badges.push(CACHED_BADGE);
  return badges;
}

export function toTreeItems(nodes: ComponentNode[], updates: UpdateCounts | null = null, errors: Record<string, number> = {}, pending: PendingStarts | null = null, starred?: Set<string>, warnings: Record<string, number> = {}, itemTexts: Record<string, string> = {}): TreeItem[] {
  return nodes.map((node) => {
    const item: TreeItem = { id: node.componentId, label: node.hostTag ? `${node.hostTag}[${node.name}]` : node.tag ?? node.name, badges: badgesOf(node, updates, errors, pending, starred, warnings), children: toTreeItems(node.children, updates, errors, pending, starred, warnings, itemTexts) };
    if (node.hostTag) item.name = node.name;
    if (node.condition) item.condition = node.condition;
    if (itemTexts[node.componentId]) item.itemText = itemTexts[node.componentId];
    if (node.kind === 'template-controller' || node.name === 'au-slot') item.className = 'quiet';
    if (node.inactive) Object.assign(item, { className: 'inactive', highlightId: null });
    else item.opens = 'Reveal in Elements';
    return item;
  });
}

type RowTest = (item: TreeItem, dirtyIds?: Set<string> | null) => boolean;
const withBadge = (test: (badge: TreeBadge) => boolean): RowTest => (item) => !!item.badges?.some(test);

const QUALIFIERS = {
  'is:starred': withBadge((b) => b === STAR_BADGE),
  'is:activating': withBadge((b) => b.className === 'pending'),
  'is:cached': withBadge((b) => b === CACHED_BADGE),
  'has:errors': withBadge((b) => b.className === 'count errors'),
  'has:warnings': withBadge((b) => b.className === 'count warnings'),
  'has:dirty': (item, dirtyIds) => !!dirtyIds?.has(item.id),
  'is:updated': withBadge((b) => !!b.count && b.word.startsWith('updated')),
} satisfies Record<string, RowTest>;

const SEARCH_WORDS = [...Object.keys(QUALIFIERS), 'sort:updates', 'file:<path>'].join(', ') + ' or -word';

export type TreeQualifier = keyof typeof QUALIFIERS;

export interface TreeQuery {
  text: string;
  include: TreeQualifier[];
  exclude: string[];
  unknown: string[];
  sort?: 'updates';
  files?: string[];
}

const isQualifier = (word: string): word is TreeQualifier => Object.hasOwn(QUALIFIERS, word);

/** Splits the Components search into qualifiers, exclusions (plain mode only) and the remaining text */
export function parseTreeQuery(search: string, regex = false): TreeQuery {
  const query: TreeQuery = { text: '', include: [], exclude: [], unknown: [] };
  const text: string[] = [];
  for (const word of search.split(/\s+/)) {
    const lower = word.toLowerCase();
    if (isQualifier(lower)) query.include.push(lower);
    else if (lower === 'sort:updates') query.sort = 'updates';
    else if (lower.startsWith('file:')) {
      if (word.length > 5) (query.files ??= []).push(word.slice(5));
    }
    else if (/^(is|has|sort):/.test(lower)) query.unknown.push(word);
    else if (!regex && word.length > 1 && word.startsWith('-')) query.exclude.push(word.slice(1));
    else if (word) text.push(word);
  }
  query.text = text.join(' ');
  return query;
}

const REGISTERED = 'registered as ';
const foldedNames = (item: TreeItem) => [item.name ?? item.label, ...(item.badges ?? []).filter((b) => b.word.startsWith(REGISTERED)).map((b) => b.word.slice(REGISTERED.length))]
  .map((name) => name.toLowerCase().replace(/-/g, ''));

/** One test per row for the qualifiers, exclusions, file names (undefined while they load, null without source maps) and dirty-checked rows (undefined while they load, null when unreadable); null when there are none */
export function rowFilterOf(query: TreeQuery, files?: Set<string> | null, dirtyIds?: Set<string> | null): ((item: TreeItem) => boolean) | null {
  const byFile = query.files && files !== undefined;
  const include = dirtyIds === undefined ? query.include.filter((q) => q !== 'has:dirty') : query.include;
  if (!include.length && !query.exclude.length && !query.sort && !byFile) return null;
  const tests: RowTest[] = include.map((q) => QUALIFIERS[q]);
  const excluded = query.exclude.map((word) => nameMatcher(word));
  return (item) => {
    const badges = item.badges ?? [];
    return tests.every((test) => test(item, dirtyIds)) && !excluded.some((m) => m.test(item.label) || (!!item.itemText && m.test(item.itemText)) || searchable(badges, m))
      && (!byFile || (!!files && foldedNames(item).some((name) => files.has(name))));
  };
}

/** Rows with an update count, flat and most updated first; sort is stable, so ties keep tree order */
function mostUpdated(items: TreeItem[], counts: Record<string, number>): TreeItem[] {
  const flat: [number, TreeItem][] = [];
  const walk = (list: TreeItem[]) => list.forEach((item) => {
    const n = counts[item.id];
    if (n) flat.push([n, { ...item, children: [] }]);
    walk(item.children);
  });
  walk(items);
  return flat.sort((a, b) => b[0] - a[0]).map(([, item]) => item);
}

/** Pending rows and their ancestors */
function onlyPending(items: TreeItem[], starts: Record<string, number | null>): TreeItem[] {
  return items.flatMap((item) => {
    const children = onlyPending(item.children, starts);
    return item.id in starts || children.length ? [{ ...item, children }] : [];
  });
}

function pendingStartsOf(nodes: ComponentNode[], out: Record<string, number | null> = {}): Record<string, number | null> {
  for (const node of nodes) {
    if (node.pendingSince !== undefined) out[node.componentId] = node.pendingSince;
    else if (node.pending) out[node.componentId] = null;
    pendingStartsOf(node.children, out);
  }
  return out;
}

type HideFlag = 'templateControllers' | 'attributes' | 'framework' | 'namesOn';

/** The Hide setting that hides this row, or null when none does */
function hideFlagOf(node: ComponentNode, hide: TreeHide): HideFlag | null {
  const kindFlag: HideFlag | null =
    node.kind === 'template-controller' ? 'templateControllers'
    : node.kind === 'custom-attribute' ? 'attributes'
    : node.kind === 'custom-element' && FRAMEWORK_ELEMENTS.has(node.name) ? 'framework'
    : null;
  if (kindFlag && hide[kindFlag]) return kindFlag;
  const rule = hide.namesOn ? nameRulePattern(hide.names) : null;
  return rule && (rule.test(node.name) || (!!node.tag && rule.test(node.tag))) ? 'namesOn' : null;
}

export function hiddenRowIds(nodes: ComponentNode[], hide: TreeHide, out = new Set<string>()): Set<string> {
  for (const node of nodes) {
    if (hideFlagOf(node, hide)) out.add(node.componentId);
    hiddenRowIds(node.children, hide, out);
  }
  return out;
}

/** The router's own link attributes; an app's attribute of the same name cannot be told apart */
const ROUTER_ATTRIBUTES = { 1: ['route-href'], 2: ['href', 'load'] };

export const isRouterAttribute = (node: ComponentNode, version: 1 | 2): boolean => node.kind === 'custom-attribute' && ROUTER_ATTRIBUTES[version].includes(node.name);

function addRouterRows(nodes: ComponentNode[], version: 1 | 2, out: Set<string>): void {
  for (const node of nodes) {
    if (isRouterAttribute(node, version)) out.add(node.componentId);
    addRouterRows(node.children, version, out);
  }
}

function findNode(nodes: ComponentNode[], id: string): ComponentNode | null {
  for (const node of nodes) {
    const found = node.componentId === id ? node : findNode(node.children, id);
    if (found) return found;
  }
  return null;
}

const hasRepeatedElement = (nodes: ComponentNode[]): boolean =>
  nodes.some((node) => (node.name === 'repeat' && node.children.some((child) => child.kind === 'custom-element')) || hasRepeatedElement(node.children));

/** Children of a hidden row move up to its nearest shown ancestor */
export function withoutRows(items: TreeItem[], hidden: Set<string>): TreeItem[] {
  if (!hidden.size) return items;
  return items.flatMap((item) => (hidden.has(item.id) ? withoutRows(item.children, hidden) : [{ ...item, children: withoutRows(item.children, hidden) }]));
}

/** The template controller keeping a cached component, null for a shown one, undefined when the id is not in the tree */
function keeperOf(nodes: ComponentNode[], id: string, keeper: ComponentNode | null = null): ComponentNode | null | undefined {
  for (const node of nodes) {
    if (node.componentId === id) return node.inactive ? keeper : null;
    const found = keeperOf(node.children, id, node.inactive ? keeper : node);
    if (found !== undefined) return found;
  }
  return undefined;
}

interface KindCounts {
  elements: number;
  attributes: number;
}

function indexParents(nodes: ComponentNode[], parentId: string | null, out: Map<string, string | null>): Map<string, string | null> {
  for (const node of nodes) {
    out.set(node.componentId, parentId);
    indexParents(node.children, node.componentId, out);
  }
  return out;
}

function countKinds(nodes: ComponentNode[], leftOut?: Set<string>, counts: KindCounts = { elements: 0, attributes: 0 }): KindCounts {
  for (const node of nodes) {
    if (!leftOut?.has(node.componentId)) {
      if (node.kind === 'custom-element') counts.elements++;
      else if (node.kind === 'custom-attribute') counts.attributes++;
    }
    countKinds(node.children, leftOut, counts);
  }
  return counts;
}

/** A startup to show with the recording it comes from */
interface ShownStartup {
  id: string;
  startup: Startup;
  notes: string[];
  saved: SavedProfile;
}

export class ComponentsTab {
  readonly formatNumber = formatNumber;
  shell: ComponentsShell | null = null;

  snapshot: ComponentTreeSnapshot | null = null;
  items: TreeItem[] = [];
  error: string | null = null;
  busy = false;
  looking = false;
  selectedId: string | null = null;
  private choiceShellKey: string | null = null;
  @observable searchText = '';
  query: TreeQuery = parseTreeQuery('');
  search: TreeSearch = { text: '', test: null };
  fileSearching = false;
  private fileNames?: Set<string> | null;
  dirtySearching = false;
  /** Rows has:dirty matches; undefined while they load, null when no frame answered */
  private dirtyIds?: Set<string> | null;
  private dirtyReads = 0;
  @observable filter = '';
  matchId: string | null = null;
  treeView: TreeView | null = null;
  searchInput: HTMLInputElement | null = null;
  pendingOnly = false;
  pendingStarts: Record<string, number | null> = {};
  restoreNote: string | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  readonly startup = new StartupMeasure({
    debugHost: this.debugHost,
    announcer: this.announcer,
    version: () => this.shell?.status?.version ?? null,
    select: (id, isCurrent) => this.selectMeasured(id, isCurrent),
    hidden: () => this.hidden,
  });
  startupStop: HTMLButtonElement | null = null;
  inspectorPane: HTMLElement | null = null;
  private parents = new Map<string, string | null>();
  private topApps: ComponentNode[] = [];
  private readonly frameTrees = new Map<string, ComponentNode[]>();
  private readonly expandedFrames = new Set<string>();
  private frameOwners: Record<string, string | null> = {};
  private knownParents = new Map<string, string | null>();
  private stopTreeListener: (() => void) | null = null;
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private navigationRetries = 0;
  private treeReads = 0;
  private itemTexts: Record<string, string> = {};
  /** From a new document until its first tree: the rows are the previous page's */
  private previousTree = false;
  private frameRows = '[]';
  readonly typing = new TypingPause((text) => {
    this.filter = text;
    this.matchId = null;
  });
  private lookingTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSelection: string | null = null;
  private retryId: string | null = null;
  private selectedPath: OwnPath | null = null;
  private restore: { path: OwnPath; found: { id: string; depth: number } | null; frameOnly: boolean } | null = null;
  /** From a reload of the selected frame alone until its new app is read: its rows are those of the previous document */
  private frameWait: { frame: string; until: number } | null = null;
  private restoreTimer: ReturnType<typeof setTimeout> | null = null;
  private keptUntil = 0;
  private lastCount: number | null = null;
  componentTreeCount = 0;
  private routerRows = new Set<string>();
  // The tree refresh an inspector edit causes is not news: the edited row reports the result
  private lastWriteAt = -Infinity;
  private readonly onPropertyWritten = () => (this.lastWriteAt = Date.now());
  private staleId: string | null = null;
  private updateCounts: Record<string, number> = {};
  /** Its own field so a search that keeps the order does not rebuild the shown rows */
  sortByUpdates = false;
  private errorCounts: Record<string, number> = {};
  /** Counts the page answered on attach, and the latest count of each pushed warning row, which a repeat replaces */
  private warningCounts: Record<string, number> = {};
  private recentIds: Record<string, true> = {};
  private lastUpdates: LastUpdates = {};
  private pendingCounts: Record<string, number> | null = null;
  private countsTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly recentTimers = new Set<ReturnType<typeof setTimeout>>();
  private pendingTicker: ReturnType<typeof setInterval> | null = null;
  private hidden = false;
  /** Shown tab of a shown panel; while false a tree change only marks the tree out of date */
  private active = true;
  private treeStale = false;
  private unsubscribers: Array<() => void> = [];
  private readonly onVisibility = (event: Event) => {
    this.hidden = (event as CustomEvent<PanelVisibilityDetail>).detail?.visible === false;
    if (this.hidden) return this.cancelCountsFlush();
    // the page streams only while a surface is shown, so what happened before the stream turned on is read again
    void this.pullUpdateCounts();
    void this.pullErrorCounts();
    void this.pullWarningCounts();
  };

  get pickerHoverId(): string | null {
    const id = this.shell?.pickerHoverId;
    return id ? frameKey(id, this.shell?.selectedFrame ?? null) : null;
  }

  activate(shell: ComponentsShell): void {
    this.shell = shell;
    shell.componentsTab = this;
    this.active = (shell.activeTab ?? 'components') === 'components';
    this.pendingSelection = shell.pendingComponentId ?? null;
    shell.pendingComponentId = null;
    if (shell.pendingSearch) this.setSearch(shell.pendingSearch);
    shell.pendingSearch = null;
  }

  attaching(): void {
    this.stopTreeListener = this.shell?.onTreeChanged(() => this.onTreeChanged()) ?? null;
    if (this.shell) {
      this.unsubscribers.push(
        this.shell.onUpdateCounts((counts, replace, last) => this.onUpdateCounts(counts, replace, last)),
        this.shell.onPageNavigated((frameOnly) => {
          if (frameOnly) return this.onFrameReloaded();
          this.frameWait = null;
          this.startup.onPageNavigated();
          this.knownParents = new Map();
          this.frameTrees.clear();
          this.itemTexts = {};
          this.expandedFrames.clear();
          this.frameOwners = {};
          this.onUpdateCounts({}, true);
          this.errorCounts = {};
          this.onTimelineCleared();
          this.setPendingStarts({});
          this.previousTree = true;
          this.startRestore(false);
          // The new page's hook may install after its app composed, so no tree-changed would replace the old page's tree
          this.navigationRetries = NAVIGATION_RETRIES;
          this.scheduleReload(NAVIGATION_RETRY_MS);
        }),
        this.shell.onErrors((entries) => this.onErrors(entries)),
        this.shell.onTimelineRows((rows) => this.onWarningRows(rows)),
        this.shell.onActivations((pending, settled) => this.onActivations(pending, settled)),
      );
    }
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.addEventListener(PROPERTY_WRITTEN_EVENT, this.onPropertyWritten);
    void this.pullUpdateCounts();
    void this.pullErrorCounts();
    void this.pullWarningCounts();
    this.lookingTimer = setTimeout(() => (this.looking = !this.snapshot && !this.error), LOOKING_DELAY_MS);
    // The hook's first collect emits no tree-changed, so a first read that came too early is never followed up otherwise
    this.navigationRetries = NAVIGATION_RETRIES;
    void this.loadComponentTree();
  }

  detaching(): void {
    this.startup.cancel();
    this.stopTreeListener?.();
    this.stopTreeListener = null;
    this.unsubscribers.forEach((unsubscribe) => unsubscribe());
    this.unsubscribers = [];
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.removeEventListener(PROPERTY_WRITTEN_EVENT, this.onPropertyWritten);
    this.cancelCountsFlush();
    this.recentTimers.forEach((timer) => clearTimeout(timer));
    this.recentTimers.clear();
    this.stopPendingTicker();
    this.endRestore();
    for (const timer of [this.treeTimer, this.lookingTimer]) if (timer) clearTimeout(timer);
    this.treeTimer = this.lookingTimer = null;
    this.typing.cancel();
    if (this.shell?.componentsTab === this) this.shell.componentsTab = null;
  }

  onTabActive(active: boolean): void {
    this.active = active;
    if (!active && this.treeTimer && !this.navigationRetries && !this.frameWait) {
      clearTimeout(this.treeTimer);
      this.treeTimer = null;
      this.treeStale = true;
    }
    if (!active) return this.stopPendingTicker();
    if (Object.keys(this.pendingStarts).length) this.setPendingStarts(this.pendingStarts);
    if (!this.treeStale) return;
    this.treeStale = false;
    this.scheduleReload();
  }

  /** The rest of the tree is still there; the frame is read until its new document has an app */
  private onFrameReloaded(): void {
    const frame = this.shell?.selectedFrame;
    if (!frame) return;
    // The shell drops the component of the old document, but a frame row is one of the page
    if (this.frameRowSelected) this.choiceShellKey = null;
    this.frameWait = { frame, until: Date.now() + NAVIGATION_RETRIES * NAVIGATION_RETRY_MS };
    // A read that is still running holds the tree of the old document
    this.treeReads++;
    if (this.selectedPath?.frame === frame) this.startRestore(true);
    this.scheduleReload(NAVIGATION_RETRY_MS);
  }

  onFrameTreeChanged(): void {
    this.onTreeChanged();
  }

  // Throttled, not debounced: a busy app sends tree changes in every stream batch, so a debounce would never read
  private onTreeChanged(): void {
    this.startup.onTreeChanged();
    if (!this.active) this.treeStale = true;
    else if (!this.treeTimer) this.scheduleReload();
  }

  private scheduleReload(delay = TREE_CHANGED_DEBOUNCE_MS): void {
    if (this.treeTimer) clearTimeout(this.treeTimer);
    this.treeTimer = setTimeout(() => {
      this.treeTimer = null;
      void this.loadComponentTree();
    }, delay);
  }

  async loadComponentTree(): Promise<void> {
    const retried = this.retryId;
    const started = ++this.treeReads;
    this.busy = true;
    const options = { cached: !!this.shell?.treeCached };
    const listed = this.listedFrames;
    // The selection's frame stays read while its row is collapsed, or the selected component would look detached
    const selected = this.shell?.selectedFrame ?? null;
    const expanded = listed.filter(({ url }) => this.expandedFrames.has(url!) || url === selected).map(({ url }) => url!);
    const [read, hosts, ...trees] = await Promise.all([
      this.debugHost.getComponentTreeV2(options, null),
      listed.length ? this.debugHost.getFrameHosts() : null,
      ...expanded.map((url) => this.debugHost.getComponentTreeV2(options, url)),
    ]);
    const unanswered = expanded.filter((_url, i) => isHookCallError(trees[i]));
    // A frame that has no document for the moment keeps its rows; the debug host tells when that is over
    const awaited = new Set(unanswered.length ? await this.awaitedFrames(unanswered) : []);
    // Reads overlap; an older answer arriving last would replace the newer tree the restore selected in
    if (started !== this.treeReads) return;
    this.busy = false;
    if (hosts) this.frameOwners = Object.fromEntries(hosts.map(({ src, ownerId }) => [src, ownerId]));
    const previous = new Map(this.frameTrees);
    this.frameTrees.clear();
    // null: the hook is not installed there yet, so the row stays to be read on its next tree change
    expanded.forEach((url, i) => {
      const tree = trees[i];
      if (tree && !isHookCallError(tree)) this.frameTrees.set(url, inFrame(tree.apps, url));
    });
    const waiting = this.waitingFrame(expanded);
    if (waiting && !this.treeTimer) this.scheduleReload(NAVIGATION_RETRY_MS);
    for (const url of waiting ? [...awaited, waiting] : awaited) {
      const rows = previous.get(url);
      if (rows) this.frameTrees.set(url, rows);
    }
    const failed = unanswered.filter((url) => url !== waiting && !awaited.has(url));
    // A frame that no longer answers is gone or moved: stop reading it and list the frames again
    if (failed.length) {
      failed.forEach((url) => this.expandedFrames.delete(url));
      void this.debugHost.readFrames([...this.expandedFrames]).then(() => this.shell?.refreshFrames?.());
    }
    // The top frame of an iframe page may have no app, or no hook at all
    const result = listed.length && (!read || isHookCallError(read)) ? { version: listed[0].version ?? 2, apps: [], generatedAt: 0 } : read;
    const answered = !!result && !isHookCallError(result) && (result.apps.length > 0 || listed.length > 0);
    if (!answered && this.navigationRetries > 0) {
      this.navigationRetries--;
      this.scheduleReload(NAVIGATION_RETRY_MS);
      return;
    }
    this.navigationRetries = 0;
    this.looking = false;
    if (isHookCallError(result)) {
      this.error = result.error.split('\n')[0];
      return;
    }
    if (!result) {
      this.error = NO_ANSWER;
      return;
    }
    this.error = null;
    this.previousTree = false;
    this.topApps = result.apps;
    this.applySnapshot({ ...result, apps: [...result.apps, ...[...this.frameTrees.values()].flat()] }, retried);
    if (this.query.include.includes('has:dirty')) void this.readDirty();
    void this.readItemTexts(started);
    void this.shell?.refreshConsoleSlots();
    if (!result.apps.length) this.expandFrames(listed.filter((frame) => frame.inspectable).map(({ url }) => url!));
  }

  private async awaitedFrames(urls: string[]): Promise<string[]> {
    const held = await Promise.all(urls.map((url) => this.debugHost.awaitsFrame(url)));
    return urls.filter((_url, i) => held[i]);
  }

  /** The reloaded frame while its new document has no app yet; once it has one, or after the wait, the 5 seconds of the restore start */
  private waitingFrame(read: string[]): string | null {
    const wait = this.frameWait;
    if (!wait) return null;
    // The new document can have another address
    const frame = read.includes(wait.frame) ? wait.frame : this.shell?.selectedFrame ?? null;
    if (frame && !this.frameTrees.get(frame)?.length && Date.now() < wait.until) return frame;
    this.frameWait = null;
    if (this.restore?.frameOnly) {
      if (frame) this.restore.path.frame = frame;
      this.startRestoreTimer();
    }
    return null;
  }

  /** Frames listed as rows, in document order, at most MAX_FRAME_ROWS */
  private get listedFrames(): InspectedFrame[] {
    return (this.shell?.frames ?? []).filter((frame) => frame.url !== null && (frame.apps > 0 || !frame.inspectable)).slice(0, MAX_FRAME_ROWS);
  }

  /** The panel listed the frames again: rows of frames that are gone go, and the tree is read again */
  onFramesChanged(): void {
    const listed = new Set(this.listedFrames.map(({ url }) => url!));
    const gone = [...this.expandedFrames].filter((url) => !listed.has(url));
    gone.forEach((url) => this.expandedFrames.delete(url));
    if (gone.length) void this.debugHost.readFrames([...this.expandedFrames]);
    // A top frame's title or app count changes while a page loads; reading then would race the navigation retry
    const rows = JSON.stringify(this.listedFrames.map(({ url, label, version, inspectable }) => [url, label, version, inspectable]));
    if (rows === this.frameRows) return;
    this.frameRows = rows;
    if (!this.treeTimer) this.scheduleReload(0);
  }

  readonly onToggle = (id: string, expanded: boolean): void => {
    if (!isFrameRow(id)) return;
    const url = id.slice(FRAME_ROW.length);
    if (expanded) this.expandFrames([url]);
    else if (this.expandedFrames.delete(url)) {
      void this.debugHost.readFrames([...this.expandedFrames]);
      if (url === this.shell?.selectedFrame || !this.frameTrees.delete(url)) return;
      if (this.snapshot) this.applySnapshot({ ...this.snapshot, apps: [...this.topApps, ...[...this.frameTrees.values()].flat()] }, null);
    }
  };

  /** Reads the frames' trees from now on; the DevTools page installs the hook there first */
  private expandFrames(urls: string[]): void {
    const added = urls.filter((url) => !this.expandedFrames.has(url));
    if (!added.length) return;
    added.forEach((url) => {
      this.expandedFrames.add(url);
      if (this.treeView) this.treeView.collapsed[FRAME_ROW + url] = false;
    });
    void this.debugHost.readFrames([...this.expandedFrames]).then(() => this.loadComponentTree());
  }

  /** The frame of the selection is gone: the top frame's first component is selected */
  selectFirstTopComponent(): void {
    const first = this.topApps[0]?.componentId;
    this.endRestore();
    this.selectedId = null;
    // The gone frame's rows leave with it; that is announced instead of the new count
    this.lastCount = null;
    if (first) this.selectComponent(first);
  }

  private applySnapshot(snapshot: ComponentTreeSnapshot, retried: string | null): void {
    this.snapshot = snapshot;
    this.setPendingStarts(pendingStartsOf(snapshot.apps));
    this.parents = indexParents(snapshot.apps, null, new Map());
    this.routerRows = this.routerRowsOf(snapshot);
    this.knownParents = this.keptParents();

    const count = (this.componentTreeCount = countKinds(snapshot.apps).elements);
    if (this.lastCount !== null && count !== this.lastCount && Date.now() - this.lastWriteAt >= OWN_WRITE_QUIET_MS) this.announcer.announceThrottled(`Tree updated, ${plural(count, 'component')}.`);
    this.lastCount = count;

    if (this.restore) this.continueRestore();
    else this.rememberPath();
    if (!this.restore) this.trackStale();
    const id = this.pendingSelection;
    if (!id) return;
    if (id !== this.retryId || this.parents.has(id)) {
      this.pendingSelection = null;
      this.selectComponent(id);
    } else if (id === retried) {
      this.pendingSelection = this.retryId = null;
      this.announcer.announce(COMPONENT_GONE);
    }
  }

  private routerRowsOf({ version }: ComponentTreeSnapshot): Set<string> {
    const rows = new Set<string>();
    addRouterRows(this.topApps, version, rows);
    for (const [url, apps] of this.frameTrees) addRouterRows(apps, this.shell?.frames?.find((frame) => frame.url === url)?.version ?? version, rows);
    return rows;
  }

  private pathOf(id: string): OwnPath | null {
    const { frame = null } = splitFrameKey(id);
    const roots = (this.snapshot?.apps ?? []).filter(({ componentId }) => (splitFrameKey(componentId).frame ?? null) === frame);
    const steps = selectionPath(roots, id);
    return steps && { steps, frame };
  }

  private startRestore(frameOnly: boolean): void {
    this.endRestore();
    this.keptUntil = 0;
    if (!this.selectedPath) return;
    this.restore = { path: this.selectedPath, found: null, frameOnly };
    // A component being measured may start much later; its measurement ends the search
    if (this.startup.running) return;
    if (!frameOnly) this.startRestoreTimer();
    this.announcer.announce(this.findingNote!);
  }

  private startRestoreTimer(): void {
    this.restoreTimer = setTimeout(() => this.finishRestore(), RESTORE_MS);
  }

  /** The rows of a reloaded page or frame belong to the previous document until its first tree is read */
  private inPreviousTree(id: string): boolean {
    return !isFrameRow(id) && (this.previousTree || (!!this.frameWait && splitFrameKey(id).frame === this.frameWait.frame));
  }

  /** Such a row was clicked: its id means nothing in the new document, so its path is found in the new tree */
  private restoreClicked(id: string): void {
    this.selectedId = id;
    this.choiceShellKey = this.shell?.selectedComponentKey ?? null;
    this.selectedPath = this.pathOf(id);
    this.startRestore(!this.previousTree);
  }

  private continueRestore(): void {
    const restore = this.restore!;
    if (restore.frameOnly && this.frameWait) return;
    restore.found = matchPath(this.restoreRoots(restore), restore.path.steps);
    if (restore.found?.depth === restore.path.steps.length) this.finishRestore();
  }

  /** Only the components of the frame the path is from; after a reload of the page that frame can have another address */
  private restoreRoots({ path: { frame }, frameOnly }: { path: OwnPath; frameOnly: boolean }): ComponentNode[] {
    if (frame === null) return this.topApps;
    if (frameOnly || this.listedFrames.some(({ url }) => url === frame)) return this.frameTrees.get(frame) ?? [];
    return [...this.frameTrees.values()].flat();
  }

  private finishRestore(): void {
    const { path: { steps: path }, found } = this.restore!;
    this.endRestore();
    if (!found) {
      this.selectedId = null;
      return this.trackStale();
    }
    this.treeView?.reveal(found.id);
    this.selectTreeNode(found.id);
    const name = path[path.length - 1].name;
    if (found.depth === path.length) this.announcer.announce(`Selected ${name} again after the page reloaded.`);
    else {
      this.restoreNote = `${name} is not on the reloaded page. Selected its ${found.depth === path.length - 1 ? 'parent' : 'closest ancestor'} ${path[found.depth - 1].name}.`;
      this.announcer.announce(this.restoreNote);
    }
  }

  private endRestore(): void {
    if (this.restoreTimer) clearTimeout(this.restoreTimer);
    this.restoreTimer = null;
    if (this.restore) this.keptUntil = Date.now() + RESTORE_MS;
    this.restore = null;
  }

  private rebuildItems(): void {
    const updates = this.tracking ? { counts: this.updateCounts, recent: this.recentIds, last: this.lastUpdates } : null;
    const stars = this.shell?.stars;
    const build = (apps: ComponentNode[]) => toTreeItems(apps, updates, this.errorCounts, { starts: this.pendingStarts, now: Date.now() }, stars?.length ? new Set(stars) : undefined, this.warningCounts, this.itemTexts);
    const items = build(this.snapshot ? this.topApps : []);
    if (this.shell?.selectedFrame) highlightInTop(items);
    this.items = this.withFrameRows(items, build);
  }

  private withFrameRows(items: TreeItem[], build: (apps: ComponentNode[]) => TreeItem[]): TreeItem[] {
    const frames = this.listedFrames;
    if (!frames.length) return items;
    const byId = new Map<string, TreeItem>();
    const index = (list: TreeItem[]) => list.forEach((item) => (byId.set(item.id, item), index(item.children)));
    index(items);
    const startOpen = this.topApps.length === 0;
    for (const frame of frames) {
      const url = frame.url!;
      const loaded = this.frameTrees.get(url);
      const row: TreeItem = {
        id: FRAME_ROW + url,
        label: `iframe ${frame.label}`,
        title: frame.title,
        badges: frame.version ? [{ text: `Aurelia ${frame.version}`, word: `Aurelia ${frame.version}`, className: 'frame-version' }] : [],
        children: loaded ? build(loaded) : [],
        highlightId: null,
        className: 'frame-row',
        ...(frame.inspectable ? { lazy: !loaded, collapsed: !startOpen } : {}),
      };
      const owner = byId.get(this.frameOwners[url] ?? '');
      (owner ? owner.children : items).push(row);
    }
    const more = (this.shell?.frames ?? []).filter((frame) => frame.url !== null && (frame.apps > 0 || !frame.inspectable)).length - frames.length;
    if (more > 0) items.push({ id: FRAMES_MORE, label: `${more} more frames not listed`, children: [], className: 'frames-more', highlightId: null });
    return items;
  }

  onStarsChanged(): void {
    this.rebuildItems();
  }

  private onActivations(pending: ActivationsPendingPayload['items'], settled: ActivationSettledPayload[]): void {
    this.startup.onTreeChanged();
    const starts = { ...this.pendingStarts };
    const frame = this.shell?.selectedFrame ?? null;
    for (const { componentId, since } of pending) starts[frameKey(componentId, frame)] = since;
    for (const { componentId } of settled) delete starts[frameKey(componentId, frame)];
    this.setPendingStarts(starts);
    // A component waiting in binding() has not touched the DOM, so no tree-changed brought its row
    if (pending.some(({ componentId }) => !this.parents.has(frameKey(componentId, frame)))) this.onTreeChanged();
  }

  // One ticker while anything is pending, so the seconds in the badges count up
  private setPendingStarts(starts: Record<string, number | null>): void {
    this.pendingStarts = starts;
    this.rebuildItems();
    if (!Object.keys(starts).length) {
      this.stopPendingTicker();
      this.pendingOnly = false;
    } else if (this.active) this.pendingTicker ??= setInterval(() => this.rebuildItems(), PENDING_TICK_MS);
  }

  private stopPendingTicker(): void {
    if (this.pendingTicker) clearInterval(this.pendingTicker);
    this.pendingTicker = null;
  }

  get activatingToggleShown(): boolean {
    return this.snapshot?.version !== 1 && this.activatingCount > 0;
  }

  get activatingCount(): number {
    return Object.keys(this.pendingStarts).length;
  }

  togglePendingOnly(): void {
    if (this.activatingToggleShown) this.pendingOnly = !this.pendingOnly;
  }

  private onErrors(entries: ErrorEntry[]): void {
    const counts = { ...this.errorCounts };
    const frame = this.shell?.selectedFrame ?? null;
    const keys = entries.flatMap(({ componentId }) => (componentId ? [frameKey(componentId, frame)] : []));
    for (const key of keys) counts[key] = (counts[key] ?? 0) + 1;
    this.errorCounts = counts;
    this.rebuildItems();
    // A failed activation can leave the DOM as it was, so no tree-changed brings its row
    if (keys.some((key) => !this.parents.has(key))) this.onTreeChanged();
  }

  onErrorsCleared(componentId: string): void {
    const counts = { ...this.errorCounts };
    delete counts[frameKey(componentId, this.shell?.selectedFrame ?? null)];
    this.errorCounts = counts;
    this.rebuildItems();
    this.shell?.problems?.removeComponent(componentId);
  }

  /** The error log of the inspected frame was emptied */
  onAllErrorsCleared(): void {
    const frame = this.shell?.selectedFrame ?? null;
    this.errorCounts = Object.fromEntries(Object.entries(this.errorCounts).filter(([key]) => (splitFrameKey(key).frame ?? null) !== frame));
    this.rebuildItems();
  }

  private async pullErrorCounts(): Promise<void> {
    const counts = await this.debugHost.getErrorCounts();
    if (isHookCallError(counts) || !counts) return;
    // An error pushed while the pull was in flight may be missing from the page's older answer, or already in it
    const pulled = { ...keyedBy(counts, this.shell?.selectedFrame ?? null) };
    for (const [key, n] of Object.entries(this.errorCounts)) pulled[key] = Math.max(pulled[key] ?? 0, n);
    this.errorCounts = pulled;
    this.rebuildItems();
  }

  // The hook's warnings map already handles repeats, trims and Clear, so a pushed warning re-reads it
  private onWarningRows(rows: TimelineRow[]): void {
    if (rows.some((row) => row.layer === 'warnings')) void this.pullWarningCounts();
  }

  onTimelineCleared(): void {
    this.warningCounts = {};
    this.rebuildItems();
  }

  private async pullWarningCounts(): Promise<void> {
    const counts = await this.debugHost.getWarningCounts();
    if (isHookCallError(counts) || !counts) return;
    this.warningCounts = keyedBy(counts, this.shell?.selectedFrame ?? null);
    this.rebuildItems();
  }

  // Pushed totals are merged and applied at most every COUNTS_FLUSH_MS, so a 60 Hz component does not re-render the tree per frame
  private onUpdateCounts(counts: Record<string, number>, replace: boolean, last: LastUpdates = {}): void {
    if (replace) {
      this.cancelCountsFlush();
      this.updateCounts = {};
      this.recentIds = {};
      this.lastUpdates = {};
      this.rebuildItems();
      return;
    }
    if (this.hidden) return;
    const frame = this.shell?.selectedFrame ?? null;
    this.lastUpdates = { ...this.lastUpdates, ...keyedBy(last, frame) };
    this.pendingCounts = { ...this.pendingCounts, ...keyedBy(counts, frame) };
    this.countsTimer ??= setTimeout(() => this.flushCounts(), COUNTS_FLUSH_MS);
  }

  private cancelCountsFlush(): void {
    if (this.countsTimer) clearTimeout(this.countsTimer);
    this.countsTimer = null;
    this.pendingCounts = null;
  }

  private flushCounts(): void {
    this.countsTimer = null;
    const changed = this.pendingCounts ?? {};
    this.pendingCounts = null;
    this.applyCounts({ ...this.updateCounts, ...changed }, Object.keys(changed));
  }

  private applyCounts(counts: Record<string, number>, changedIds: string[]): void {
    this.updateCounts = counts;
    const marked = changedIds.filter((id) => counts[id]);
    if (marked.length) {
      this.recentIds = { ...this.recentIds, ...Object.fromEntries(marked.map((id) => [id, true as const])) };
      const timer = setTimeout(() => {
        this.recentTimers.delete(timer);
        const recent = { ...this.recentIds };
        marked.forEach((id) => delete recent[id]);
        this.recentIds = recent;
        this.rebuildItems();
      }, RECENT_MS);
      this.recentTimers.add(timer);
    }
    this.rebuildItems();
  }

  private async pullUpdateCounts(): Promise<void> {
    if (!this.shell?.updateHighlight) return;
    const counts = await this.debugHost.getUpdateCounts();
    if (isHookCallError(counts) || !counts) return;
    this.cancelCountsFlush();
    this.applyCounts(keyedBy(counts, this.shell?.selectedFrame ?? null), []);
  }

  private get tracking(): boolean {
    return !!this.shell?.updateHighlight && !this.shell.updateHighlightError;
  }

  get clearCountsShown(): boolean {
    return this.tracking;
  }

  get clearCountsDisabled(): 'true' | null {
    return this.tracking && Object.values(this.updateCounts).some((n) => n > 0) ? null : 'true';
  }

  get clearCountsTitle(): string {
    return this.clearCountsDisabled ? 'No updates counted yet' : 'Reset the update count badges on every component';
  }

  async clearCounts(): Promise<void> {
    if (this.clearCountsDisabled) return;
    await this.debugHost.clearUpdateCounts();
    this.onUpdateCounts({}, true);
    this.shell?.inspector?.dropUpdates();
    this.announcer.announce('Update counts cleared');
  }

  /** The new tree's parents plus the detached selected component's chain, so stale and Select parent still work */
  private keptParents(): Map<string, string | null> {
    const kept = new Map(this.parents);
    let id = this.selectedKey;
    for (let steps = 0; id && !this.parents.has(id) && this.knownParents.has(id) && steps < 256; steps++) {
      const parent = this.knownParents.get(id) ?? null;
      kept.set(id, parent);
      id = parent;
    }
    return kept;
  }

  private trackStale(): void {
    const id = this.selectedKey;
    if (!id) return;
    if (!this.parents.has(id) && this.knownParents.has(id) && this.staleId !== id) {
      this.staleId = id;
      void this.debugHost.unwatchComponent(splitFrameKey(id).id);
      this.announcer.announce(COMPONENT_GONE);
    } else if (this.parents.has(id) && this.staleId === id) {
      this.staleId = null;
      this.debugHost.selectComponentByKey(splitFrameKey(id).id);
    }
  }

  get selectedKey(): string | null {
    const shellKey = this.shell?.selectedComponentKey ?? null;
    if (this.selectedId !== null && shellKey === this.choiceShellKey) return this.selectedId;
    return shellKey === null ? null : frameKey(shellKey, this.shell?.selectedFrame ?? null);
  }

  /** Just after a reload brought a selection back or the user made one instead */
  get keepsSelection(): boolean {
    return this.selectedKey !== null && Date.now() < this.keptUntil;
  }

  get frameRowSelected(): boolean {
    return isFrameRow(this.selectedKey) || this.selectedKey === FRAMES_MORE;
  }

  get isStale(): boolean {
    const id = this.selectedKey;
    return !this.restore && !!this.snapshot && !!id && this.knownParents.has(id) && !this.parents.has(id);
  }

  /** The template controller keeping the selected component in a hidden view, or null */
  get cachedBy(): ComponentNode | null {
    const id = this.selectedKey;
    return id && this.snapshot ? keeperOf(this.snapshot.apps, id) ?? null : null;
  }

  get inspectorCached(): boolean {
    return this.cachedBy !== null;
  }

  get inspectorReadonly(): boolean {
    return this.isStale || !!this.restore || this.inspectorCached;
  }

  /** The property whose chain the open graph starts with, empty for the whole component; null while closed */
  graph: string | null = null;

  readonly showGraph = (property: string): void => {
    this.graph = property;
  };

  // The dialog returned the focus to its opener; a refresh or another selection may have removed that one
  readonly closeGraph = (): void => {
    this.graph = null;
    queueTask(() => {
      const focus = document.activeElement;
      if (!focus || focus === document.body) document.querySelector<HTMLElement>('#panel-components [data-section="reactivity"]')?.focus();
    });
  };

  readonly showGraphRow = (property: string): void => this.shell?.inspector?.showFlowRow(property);

  readonly openGraphMember = async (member: string, place: OpenPlace): Promise<string | null> => (await this.shell?.inspector?.openMember(member, place)) ?? null;

  get graphSource(): GraphSource | null {
    const inspector = this.shell?.inspector;
    return inspector?.component && inspector.dataFlow ? { component: inspector.component, rows: inspector.flow.rows, computed: inspector.currentComputed } : null;
  }

  get graphNotice(): string | null {
    if (this.isStale) return COMPONENT_GONE;
    return this.inspectorNote ?? this.shell?.inspector?.sectionErrors.reactivity ?? (this.shell?.selectedElement ? null : 'No component is selected any more. This is the last graph.');
  }

  get startupOffered(): boolean {
    return this.shell?.selectedNodeType === 'custom-element' && !this.isStale;
  }

  get startupBlocked(): string | null {
    if (this.shell?.profilerTab?.recording) return 'Stop the running recording first.';
    if (this.startup.running) return 'A measurement is running.';
    return this.shell?.selectedFrame ? 'Only works for components of the page itself, not of an iframe' : null;
  }

  /** From the last measurement or the Profiler's own recording, both of this page; a measured page also holds the startup of its other components */
  @computed({ deps: ['selectedKey', 'startup.measured', 'shell.profilerTab.pageProfile', 'shell.selectedFrame'] })
  get shownStartup(): ShownStartup | null {
    if (!this.selectedKey) return null;
    const { id } = splitFrameKey(this.selectedKey);
    const measured = this.shell?.selectedFrame ? null : this.startup.measured;
    const own = this.shell?.profilerTab?.pageProfile ?? null;
    for (const from of [measured?.saved, own]) {
      const saved = from && ProxyObservable.unwrap(from);
      const startup = saved && startupOf(saved.profile, id, saved.page.aureliaVersion === 1);
      if (startup) return { id, startup, saved, notes: from === measured?.saved && id === measured.id ? measured.notes : [] };
    }
    return null;
  }

  readonly measureStartup = (): void => {
    const path = this.selectedPath ?? (this.selectedKey ? this.pathOf(this.selectedKey) : null);
    if (!path) return;
    this.selectedPath = path;
    void this.startup.start(path.steps);
    // The reload takes the pressed button away
    queueTask(() => this.startupStop?.focus());
  };

  readonly showStartupInProfiler = (): void => {
    const shown = this.shownStartup;
    if (shown) this.shell?.showStartup?.(this.shell.selectedElement?.name ?? '', shown.id, shown.saved);
  };

  /** Ends the search for the measured component, with the component itself when it started */
  private async selectMeasured(id: string | null, isCurrent?: () => boolean): Promise<void> {
    const focused = document.activeElement === this.startupStop;
    if (id) {
      await this.loadComponentTree();
      // Another row was picked or measured, or the page was left meanwhile
      if (isCurrent?.() === false) return;
    }
    if (id && this.selectedKey !== id) {
      this.treeView?.reveal(id);
      this.selectTreeNode(id);
    } else if (this.restore) this.finishRestore();
    if (focused && this.selectedKey) this.treeView?.focusLater(this.selectedKey);
  }

  get findingNote(): string | null {
    const path = this.restore?.path.steps;
    return path ? `Finding ${path[path.length - 1].name} on the reloaded page…` : null;
  }

  get cachedNote(): string | null {
    const keeper = this.cachedBy;
    if (!keeper) return null;
    const inElse = findNode(keeper.children, this.selectedKey!)?.inactive === 'else';
    const when = inElse ? 'its condition is false' : SHOWN_AGAIN_WHEN[keeper.name];
    return when ? `Hidden by ${keeper.name}: shows again when ${when}.` : `Hidden by ${keeper.name}.`;
  }

  get inspectorNote(): string | null {
    if (this.startup.running) return null;
    if (this.selectedKey === FRAMES_MORE) return FRAMES_MORE_NOTE;
    return this.frameRowSelected ? FRAME_ROW_NOTE : this.restoreNote ?? this.findingNote ?? this.cachedNote;
  }

  get consoleHints(): Record<string, string> {
    return this.mapConsoleSlots((n) => `$au${n}`);
  }

  get consoleHintDescriptions(): Record<string, string> {
    return this.mapConsoleSlots((n) => `Console: $au${n}`);
  }

  private mapConsoleSlots(text: (n: number) => string): Record<string, string> {
    const slots = this.shell?.consoleSlots ?? {};
    const frame = this.shell?.selectedFrame ?? null;
    return Object.fromEntries(Object.entries(slots).map(([id, n]) => [frameKey(id, frame), text(n)]));
  }

  private get scopedCounts(): KindCounts {
    const apps = ProxyObservable.unwrap(this.snapshot?.apps ?? []);
    const root = this.shell?.scopeRootId;
    const node = root ? findNode(apps, root) : null;
    return countKinds(node ? [node] : apps, ProxyObservable.unwrap(this.leftOutIds));
  }

  /** The top-level row of a tree row, or null when the tree does not list it */
  rootOf(id: string): string | null {
    let root: string | null = null;
    for (let at: string | null = id; at !== null && this.parents.has(at); at = this.parents.get(at) ?? null) root = at;
    return root;
  }

  /** The rows of the app the toolbar switcher picked (inside its frame row for an iframe app), or every row */
  private get scopedItems(): TreeItem[] {
    const items = ProxyObservable.unwrap(this.items);
    const root = this.shell?.scopeRootId;
    if (!root) return items;
    return items.flatMap((item) => {
      if (item.id === root) return [item];
      return isFrameRow(item.id) && item.children.some((child) => child.id === root) ? [{ ...item, children: item.children.filter((child) => child.id === root) }] : [];
    });
  }

  private get hiddenIds(): Set<string> {
    return hiddenRowIds(ProxyObservable.unwrap(this.snapshot?.apps ?? []), this.shell?.treeHide ?? SHOW_ALL_ROWS);
  }

  /** Its own getter, so that selecting any other row does not rebuild the tree */
  private get selectedRouterRow(): string | null {
    const id = this.selectedKey;
    return id && this.routerRows.has(id) ? id : null;
  }

  /** Rows the tree leaves out without a search: those a Hide setting hides, and the router's link attributes except the selected one */
  private get leftOutIds(): Set<string> {
    const hidden = ProxyObservable.unwrap(this.hiddenIds);
    const routerRows = new Set(ProxyObservable.unwrap(this.routerRows));
    if (this.selectedRouterRow) routerRows.delete(this.selectedRouterRow);
    return routerRows.size ? new Set([...hidden, ...routerRows]) : hidden;
  }

  private get searching(): boolean {
    return !!this.search.text || !!this.search.test;
  }

  /** The component rows the tree can show, in tree order, for the command palette; rows inside an iframe name it, a repeated name says its item text, its shown parent and which one it is. The router's link attributes need a typed word, as they need a search in the tree */
  paletteRows(): { id: string; name: string; detail?: string; whenTyped?: true }[] {
    const hidden = this.hiddenIds;
    const routerRows = ProxyObservable.unwrap(this.routerRows);
    const rows: { id: string; name: string; itemText?: string; frame?: string; parent?: string }[] = [];
    const stack: [TreeItem, string | undefined, string | undefined][] = this.scopedItems.map((item): [TreeItem, undefined, undefined] => [item, undefined, undefined]).reverse();
    while (stack.length) {
      const [item, frame, parent] = stack.pop()!;
      const frameRow = item.id.startsWith(FRAME_ROW);
      const shown = !frameRow && item.id !== FRAMES_MORE && !hidden.has(item.id);
      if (shown) rows.push({ id: item.id, name: item.label, itemText: item.itemText, frame, parent });
      const inner = frameRow ? item.label : frame;
      const innerParent = frameRow ? undefined : shown ? item.label : parent;
      for (let i = item.children.length - 1; i >= 0; i--) stack.push([item.children[i], inner, innerParent]);
    }
    const total = new Map<string, number>();
    for (const row of rows) total.set(row.name, (total.get(row.name) ?? 0) + 1);
    const seen = new Map<string, number>();
    return rows.map(({ id, name, itemText, frame, parent }) => {
      const n = total.get(name)!;
      const i = (seen.get(name) ?? 0) + 1;
      seen.set(name, i);
      const place = n > 1 && parent ? `in ${parent} · ${i} of ${n}` : undefined;
      const detail = [itemText, frame, place].filter(Boolean).join(' · ');
      return { id, name, ...(detail && { detail }), ...(routerRows.has(id) && { whenTyped: true as const }) };
    });
  }

  // items and counts are replaced whole, never mutated: walking them raw skips the observation proxy (13 ms on 2,000 rows)
  get shownItems(): TreeItem[] {
    const items = withoutRows(ProxyObservable.unwrap(this.scopedItems), ProxyObservable.unwrap(this.searching || this.pendingOnly ? this.hiddenIds : this.leftOutIds));
    const shown = this.pendingOnly ? onlyPending(items, this.pendingStarts) : items;
    return this.sortByUpdates ? mostUpdated(shown, this.tracking ? ProxyObservable.unwrap(this.updateCounts) : {}) : shown;
  }

  get selectionHidden(): boolean {
    const id = this.selectedKey;
    return !!id && this.hiddenIds.has(id);
  }

  get componentsOnly(): boolean {
    const hide = this.shell?.treeHide ?? SHOW_ALL_ROWS;
    return hide.templateControllers && hide.attributes && hide.framework;
  }

  setComponentsOnly(on: boolean): void {
    this.shell?.applySetting('treeHide', { ...(this.shell.treeHide ?? SHOW_ALL_ROWS), templateControllers: on, attributes: on, framework: on });
  }

  /** What the search row's Expand all acts on: this tab, because Collapse all also moves a selection out of a closed row */
  get expander(): Expandable | null {
    return this.sortByUpdates ? null : this;
  }

  get anyCollapsed(): boolean {
    return !!this.treeView?.anyCollapsed;
  }

  get anyExpandable(): boolean {
    return !!this.treeView?.anyExpandable;
  }

  expandAll(): void {
    this.treeView?.expandAll();
  }

  collapseAll(): void {
    const tree = this.treeView;
    if (!tree) return;
    tree.collapseAll();
    const id = this.selectedKey;
    const root = id && !tree.isShown(id) ? tree.rootOf(id) : null;
    if (root) this.selectTreeNode(root);
  }

  /** Turns off only the Hide settings that hide the selected row, then focuses it */
  showSelection(): void {
    const id = this.selectedKey;
    const node = id ? findNode(this.snapshot?.apps ?? [], id) : null;
    if (!id || !node || !this.shell) return;
    let next = this.shell.treeHide;
    for (let flag = hideFlagOf(node, next); flag; flag = hideFlagOf(node, next)) next = { ...next, [flag]: false };
    if (next === this.shell.treeHide) return;
    this.shell.applySetting('treeHide', next);
    queueTask(() => {
      this.treeView?.reveal(id);
      this.treeView?.focusRow(id);
    });
  }

  get hasComponentTree(): boolean {
    return this.items.length > 0;
  }

  get isEmpty(): boolean {
    return !!this.snapshot && !this.hasComponentTree && !this.error;
  }

  get searchMatches(): string[] {
    return this.filter ? (this.treeView?.matchIds ?? []) : [];
  }

  get matchPosition(): number {
    return this.matchId ? this.searchMatches.indexOf(this.matchId) + 1 : 0;
  }

  readonly statusRefresh = { things: 'components', run: () => Promise.all([this.loadComponentTree(), this.shell?.readValues(true)]) };

  /** "N matches" until the user steps, then "k of N" */
  get matchText(): string {
    if (!this.filter) return '';
    const total = this.searchMatches.length;
    return this.matchPosition ? `${formatNumber(this.matchPosition)} of ${formatNumber(total)}` : matchesText(total);
  }

  get statusItems(): string[] {
    const { elements, attributes } = this.scopedCounts;
    return attributes ? [plural(elements, 'component'), plural(attributes, 'attribute')] : [plural(elements, 'component')];
  }

  get stepDisabled(): boolean {
    return this.searchMatches.length === 0;
  }

  get noMatches(): boolean {
    return !!this.filter && !this.query.unknown.length && (this.treeView?.matchCount ?? 0) === 0;
  }

  get unknownFilterText(): string | null {
    const { unknown } = this.query;
    return unknown.length ? `Unknown filter ${unknown.join(', ')}. Use ${SEARCH_WORDS}.` : null;
  }

  get noMatchText(): string {
    if (this.query.files && this.fileNames === null) return 'file: needs source maps; none were found on this page.';
    if (this.query.include.includes('has:dirty')) {
      if (this.dirtyIds === null) return couldNot('read which components have a dirty-checked property.');
      if (this.dirtyIds?.size === 0) return 'No component has a dirty-checked property.';
    }
    const warnings = this.query.include.includes('has:warnings') ? ' Warnings are counted only while the Timeline records them.' : '';
    return `${noMatch('components', this.filter)} Try ${SEARCH_WORDS}.${warnings}`;
  }

  readonly treeErrorTitle = couldNot('read the component tree.');

  readonly goneText = COMPONENT_GONE;

  readonly searchTitle = `Find by name or badge. Also: ${SEARCH_WORDS}`;

  get treeBusy(): boolean {
    return this.busy || this.fileSearching || this.dirtySearching;
  }

  get breadcrumb(): Array<{ id: string; name: string }> {
    const names = new Map<string, string>();
    const visit = (items: TreeItem[]) => items.forEach((item) => (names.set(item.id, item.label), visit(item.children)));
    visit(this.items);
    const path: Array<{ id: string; name: string }> = [];
    for (let id = this.selectedKey; id && names.has(id); id = this.parents.get(id) ?? null) path.unshift({ id, name: names.get(id)! });
    return path.slice(0, -1);
  }

  /** Every shell pick, from Elements or the shell following a tree row, ends the tree choice */
  followShell(): void {
    this.selectedId = null;
    if (!this.restore) this.rememberPath();
  }

  /** A selection the tree does not hold yet keeps the path before it until a tree read finds it */
  private rememberPath(): void {
    if (this.selectedKey) this.selectedPath = this.pathOf(this.selectedKey) ?? this.selectedPath;
  }

  readonly onSelect = (id: string) => this.pickTreeRow(id);
  readonly onOpen = (id: string) => this.openTreeNode(id);

  /** User input on a row: during a navigation the rows still belong to the previous page */
  private pickTreeRow(id: string): void {
    this.startup.cancel();
    if (this.inPreviousTree(id)) this.restoreClicked(id);
    else this.selectTreeNode(id);
  }

  selectTreeNode(id: string): void {
    this.endRestore();
    this.restoreNote = null;
    this.selectedId = id;
    this.choiceShellKey = this.shell?.selectedComponentKey ?? null;
    this.selectedPath = this.pathOf(id);
    if (this.frameRowSelected) return;
    const { id: raw, frame = null } = splitFrameKey(id);
    const follow = this.shell?.followFrame;
    if (follow && frame !== (this.shell?.selectedFrame ?? null)) void follow.call(this.shell, frame).then(() => this.debugHost.selectComponentByKey(raw));
    else this.debugHost.selectComponentByKey(raw);
  }

  openTreeNode(id: string): void {
    if (isFrameRow(id)) return this.treeView?.toggle(id);
    const key = splitFrameKey(id).frame === undefined && this.shell?.selectedFrame ? `${id}@` : id;
    this.pickTreeRow(id);
    if (this.inspectorCached) return;
    void this.debugHost.revealInElements(key);
  }

  /** Selects, reveals and focuses the row; the shell's one entry point for cross-tab links. An unknown id waits for one more tree read. */
  selectComponent(id: string): void {
    this.startup.cancel();
    if (!this.snapshot) {
      this.pendingSelection = id;
      return;
    }
    if (!this.parents.has(id)) {
      this.pendingSelection = this.retryId = id;
      const { frame } = splitFrameKey(id);
      if (frame && !this.expandedFrames.has(frame)) this.expandFrames([frame]);
      else void this.loadComponentTree();
      return;
    }
    this.retryId = null;
    this.filter = this.searchText = '';
    this.treeView?.reveal(id);
    this.selectTreeNode(id);
    this.treeView?.focusLater(id);
  }

  /** For the inspector and the graph: their ids are plain ones of the selected frame */
  readonly selectOfFrame = (id: string): void => this.shell?.selectComponent?.(frameKey(id, this.shell.selectedFrame ?? null));

  readonly selectParent = (): boolean => {
    let parent = this.knownParents.get(this.selectedKey ?? '') ?? null;
    while (parent && !this.parents.has(parent)) parent = this.knownParents.get(parent) ?? null;
    if (parent) this.selectComponent(parent);
    return !!parent;
  };

  filterChanged(): void {
    this.query = parseTreeQuery(this.filter);
    this.sortByUpdates = this.query.sort === 'updates';
    this.fileNames = undefined;
    this.fileSearching = !!this.query.files;
    const dirty = this.query.include.includes('has:dirty');
    if (!dirty) {
      this.dirtyReads++;
      this.dirtyIds = undefined;
      this.dirtySearching = false;
    }
    this.applySearch();
    if (this.query.files) void this.readFiles(this.query.files, this.filter);
    if (dirty && this.dirtyIds === undefined && !this.dirtySearching) void this.readDirty();
  }

  private applySearch(): void {
    this.search = { text: this.query.text, test: rowFilterOf(this.query, this.fileNames, this.dirtyIds) };
    if (this.filter && !this.selectedKey) void this.selectOnlyMatch(this.filter);
  }

  /** The step Enter would do. A match in another frame waits for Enter: going there builds the other tabs again */
  private async selectOnlyMatch(filter: string): Promise<void> {
    await tasksSettled().catch(() => {});
    if (this.fileSearching || this.dirtySearching) return;
    if (filter !== this.filter || this.selectedKey || this.restore || this.previousTree || this.frameWait || this.startup.running) return;
    const [id, ...more] = this.searchMatches;
    if (!id || more.length || isFrameRow(id) || id === FRAMES_MORE) return;
    if ((splitFrameKey(id).frame ?? null) === (this.shell?.selectedFrame ?? null)) this.step(1);
  }

  /** A read of its own after the tree, so a long list delays no row; the texts of the read before stay until it answers */
  private async readItemTexts(treeRead: number): Promise<void> {
    const frames = [[null, this.topApps] as const, ...this.frameTrees].filter(([, apps]) => hasRepeatedElement(apps)).map(([frame]) => frame);
    const answers = await Promise.all(frames.map((frame) => this.debugHost.getItemTexts(frame)));
    if (treeRead !== this.treeReads) return;
    const next = Object.assign({}, ...answers.map((texts, i) => (isHookCallError(texts) ? {} : keyedBy(texts, frames[i]))));
    if (JSON.stringify(next) === JSON.stringify(this.itemTexts)) return;
    this.itemTexts = next;
    this.rebuildItems();
  }

  /** Asks the top frame and every frame whose rows are loaded; a frame without the hook has no rows to match */
  private async readDirty(): Promise<void> {
    const read = ++this.dirtyReads;
    this.dirtySearching = this.dirtyIds === undefined;
    const answers = await Promise.all([null, ...this.frameTrees.keys()].map(async (frame) => {
      const ids = await this.debugHost.getDirtyChecked(frame);
      return isHookCallError(ids) ? null : ids.map((id) => frameKey(id, frame));
    }));
    if (read !== this.dirtyReads) return;
    this.dirtySearching = false;
    const next = answers.some((ids) => ids) ? new Set(answers.flatMap((ids) => ids ?? [])) : null;
    const now = this.dirtyIds;
    // The same answer keeps the search, so rows the user closed in the filtered tree stay closed
    if (now === next || (now && next && now.size === next.size && [...next].every((id) => now.has(id)))) return;
    this.dirtyIds = next;
    this.applySearch();
  }

  /** The locator reads the page's maps once; each word is then matched over the cached maps */
  private async readFiles(words: string[], filter: string): Promise<void> {
    const sets = await Promise.all(words.map((word) => this.debugHost.sourcesMatching(word))).catch(() => [null]);
    if (filter !== this.filter) return;
    this.fileSearching = false;
    this.fileNames = sets.some((set) => !set) ? null : sets.reduce((all, set) => new Set([...all!].filter((name) => set!.has(name))));
    this.applySearch();
  }

  searchTextChanged(): void {
    this.typing.run(this.searchText);
  }

  /** A search from another tab: shown in the box and applied without the typing debounce */
  setSearch(text: string): void {
    this.clearSearch();
    this.searchText = this.filter = text;
  }

  clearFilter(): void {
    this.clearSearch();
    this.searchInput?.focus();
  }

  clearSearch(): void {
    this.typing.cancel();
    this.searchText = '';
    this.filter = '';
    this.matchId = null;
  }

  step(direction: 1 | -1): void {
    const ids = this.searchMatches;
    const id = nextMatch(ids, this.matchId, direction);
    if (!id) return;
    this.matchId = id;
    this.pickTreeRow(id);
    if (!this.treeView?.isShown(id)) this.treeView?.reveal(id);
    const label = this.treeView?.rows.find((row) => row.id === id)?.label ?? id;
    this.announcer.announce(`Match ${formatNumber(ids.indexOf(id) + 1)} of ${formatNumber(ids.length)}: ${label}`);
    queueTask(() => this.treeView?.scrollToRow(id));
  }

  onTreeKeydown(event: KeyboardEvent): boolean {
    return treeKeydown(event, this.selectedKey, this.inspectorPane);
  }

  onInspectorKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => this.treeView?.focusSelected());
  }

  focusTree(): void {
    this.treeView?.focusRow(this.matchId ?? this.searchMatches[0] ?? this.treeView.tabbableId);
  }
}
