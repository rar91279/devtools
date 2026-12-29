import { detailKeydown, listKeydown, LoadAtRest } from '../../sidebar/list-keys';
import { TypingPause } from '../../sidebar/typing-pause';
import { computed, observable, queueTask, resolve } from 'aurelia';
import { ProxyObservable } from '@aurelia/runtime';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { formatTimestamp, toProperties } from '../../sidebar/format';
import { PREF_TIMELINE_LAYERS, PREF_TIMELINE_LAYERS_OFF, parseBoolean, readHidePattern, readPref, writePref } from '../../sidebar/preferences';
import { INVALID_REGEX, parseDurationFilter, regexPrefKey, textMatcher, TextMatcher } from '../../sidebar/text-match';
import { BUFFER_FIELD_ID } from '../../sidebar/components/settings-page';
import { type ExcludeRule, HookCallError, HookEvent, type PanelTimelineLayer, type PanelTimelineRow, ProfileSnapshotV3, Property, SavedTimeline, SourceSite, StoreActionRecord, TIMELINE_LAYERS, TimelineConfig, TimelineRow, UpdateCause, isHookCallError } from '../../shared/types';
import { CalledMethod, activityAt, calledMethodOf } from '../../shared/profile';
import { causeText, rowCause, shortHandler } from '../../shared/cause-text';
import { isAureliaDocsUrl } from '../../shared/docs-url';
import { VIRTUAL_MIN_ROWS, scrollRowIntoView, sliceWindow, type RowWindow } from '../../sidebar/virtual-window';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from './navigation-retry';
import type { NavigationTarget } from './router-tab';
import { rootedPath } from '../../shared/route-path';
import { TableColumns } from '../table-columns';
import { downloadJson } from '../download';
import { causeElement, causeParent } from './origin-note';
import { savedAtText } from '../profile-file';
import { isOwnEntry, storeOfRow, storeRow } from '../store-rows';
import { readTimelineFile, saveTimelineFile, timelineFileName } from '../timeline-file';
import { matchesText } from '../status';
import { formatMs, formatNumber, joined, plural, times, withoutWarningPrefix } from '../../shared/notation';
import { triggerWords } from '../../shared/trigger-words';
import { FRAMEWORK_URL, fileOf, siteText } from '../../shared/stack';
import { Fact, facts } from '../facts';
import { componentGone } from '../component-gone';
import { selectTitle } from '../select-title';
import { previewValue } from '../../shared/value-preview';
import { COMPONENT_GONE, clearTitle, couldNot, couldNotOpen, noMatch, opensWith } from '../../shared/sentences';
import { writeClipboard } from '../../sidebar/clipboard';

export const QUIET_MS = 2000;
const ROW_PX = 20;
const MOMENT_MS = 1000;
const FILTER_HINT = 'Filter by text; >20 keeps events that took 20 ms or more';
const NO_MOMENT = 'The Timeline has no events from this moment. Record in the Timeline, then dispatch again.';

const LAYERS: Array<{ layer: PanelTimelineLayer; label: string; tag: string; hint: string }> = [
  { layer: 'events', label: 'DOM events', tag: 'DOM event', hint: 'DOM events handled by event bindings, and watched property changes' },
  { layer: 'event-bus', label: 'Messages', tag: 'Message', hint: 'event aggregator messages' },
  { layer: 'navigation', label: 'Navigation', tag: 'Navigation', hint: 'router navigations' },
  { layer: 'errors', label: 'Errors', tag: 'Error', hint: 'uncaught errors, failed lifecycle hooks and navigations' },
  { layer: 'warnings', label: 'Warnings', tag: 'Warning', hint: 'Aurelia warnings printed by development builds' },
  { layer: 'plugins', label: 'Plugins', tag: 'Plugin', hint: 'rows added by Aurelia plugins' },
  { layer: 'store', label: 'Store', tag: 'Store', hint: 'store actions' },
];
const LAYER_INFO = Object.fromEntries(LAYERS.map((info) => [info.layer, info])) as Record<PanelTimelineLayer, (typeof LAYERS)[number]>;
const ALL_LAYERS = LAYERS.map((info) => info.layer);
// items.length sees the in-place push and evict; items sees a new list
const LIST_DEPS = ['items', 'items.length', 'loaded', ...ALL_LAYERS.map((layer) => `layerOn['${layer}']`), 'shell.hasTimelinePlugins'];
const LEGACY_LAYERS: PanelTimelineLayer[] = ['events', 'event-bus', 'navigation', 'errors'];

const parseLayers = (raw: string): PanelTimelineLayer[] | undefined => {
  try {
    const value = JSON.parse(raw);
    return Array.isArray(value) ? ALL_LAYERS.filter((layer) => value.includes(layer)) : undefined;
  } catch {
    return undefined;
  }
};

function readOffLayers(): PanelTimelineLayer[] {
  const off = readPref(PREF_TIMELINE_LAYERS_OFF, parseLayers, undefined);
  if (off) return off;
  const legacyOn = readPref(PREF_TIMELINE_LAYERS, parseLayers, undefined);
  if (!legacyOn) return [];
  const migrated = LEGACY_LAYERS.filter((layer) => !legacyOn.includes(layer));
  writePref(PREF_TIMELINE_LAYERS_OFF, JSON.stringify(migrated));
  try {
    localStorage.removeItem(PREF_TIMELINE_LAYERS);
  } catch {
    /* preferences are optional */
  }
  return migrated;
}

// An Aurelia 1 history row carries the full URL; with hash routing the route follows '#/'
export function routePath(raw: string): string {
  let path = raw;
  try {
    const url = new URL(raw);
    path = /^#!?\//.test(url.hash) ? url.hash.replace(/^#!?/, '') : url.pathname;
  } catch {}
  return path.split(/[?#]/)[0].replace(/^\/+/, '');
}

export interface TimelineShell {
  timelineBufferSize: number;
  status: { version: number | null };
  timelineTab?: unknown;
  activeTab?: string;
  onTimelineRows(listener: (rows: TimelineRow[], dropped?: number) => void): () => void;
  /** The hook's recording flag, pushed whenever it turns, an agent's start or stop included */
  onTimelineRecording?(listener: (recording: boolean, agent?: boolean, at?: number) => void): () => void;
  onStoreActions?(listener: (events: HookEvent<StoreActionRecord>[]) => void): () => void;
  onPageNavigated(listener: () => void): () => void;
  selectComponent(componentId: string): void;
  openSettings(fieldId: string): void;
  setRecording(tabId: string, recording: boolean): void;
  /** The recorded warnings are gone, so the Components warning badges go too */
  onTimelineCleared?(): void;
  /** The warnings of this page that the Timeline holds, whenever they change */
  onTimelineWarnings?(rows: TimelineRow[]): void;
  showMessagingChannel?(name: string): void;
  showNavigation?(target: NavigationTarget): void;
  profilerTab?: { profile: ProfileSnapshotV3 | null } | null;
  showProfilerAt?(t: number, navigation: boolean): void;
  /** A registered plugin adds Timeline rows: the Plugins chip is shown */
  hasTimelinePlugins?: boolean;
  /** An app of the page has a store: the Store chip is shown */
  hasStore?: boolean | null;
  storeTab?: { paused: boolean } | null;
  showStoreAction?(store: string, index: number, t: number): void;
  /** The built-in plugins whose Timeline rows the page script adds while recording */
  hasI18n?: boolean | null;
  hasValidation?: boolean | null;
  excludeRules?: ExcludeRule[];
  addExcludeRule?(rule: ExcludeRule): void;
  removeExcludeRule?(rule: ExcludeRule): void;
}

export interface TimelineItem {
  row: PanelTimelineRow;
  /** Which page of the list the row belongs to: a reload starts the next one */
  page: number;
  /** The hook numbers the rows of every page from 1, so row.id alone can name two rows */
  key: string;
  domId: string;
  time: string;
  shortTime: string;
  layerLabel: string;
  tag: string;
  component: string;
  componentText: string;
  title: string;
  /** The whole name where the title is a shorter one, else '' */
  fullTitle: string;
  /** The tooltip of the name */
  tip: string;
  durationText: string;
  isError: boolean;
  label: string;
  search: string;
}

interface Chip {
  layer: PanelTimelineLayer;
  label: string;
  count: number;
  pressed: boolean;
  title: string;
}

function navigationFields(detail: NonNullable<PanelTimelineRow['detail']>, from: string | null): Record<string, unknown> {
  const { path, trigger, components, redirectedFrom, error } = detail;
  return {
    ...(from === null ? {} : { From: from }),
    Path: path,
    ...(trigger == null ? {} : { Trigger: triggerWords(trigger) }),
    ...(components == null ? {} : { Components: components }),
    ...(redirectedFrom == null ? {} : { 'Redirected from': redirectedFrom }),
    ...(error == null ? {} : { Error: error }),
  };
}

const RAISED_IN: Record<string, string> = { lifecycle: 'lifecycle hook', navigation: 'navigation', promise: 'unhandled promise rejection', error: 'uncaught error' };

/** A warning's message without the first line when that line is the title, or '' when nothing else is left */
function warningRest(row: PanelTimelineRow, message: string): string {
  const [first, ...rest] = withoutWarningPrefix(message).split('\n');
  return first === row.title ? rest.join('\n') : message;
}

/** The hook's own keys in sentence case, without what the title already says; a plugin's keys stay as it wrote them */
function ownFields(row: PanelTimelineRow, detail: Record<string, unknown>): Record<string, unknown> {
  if (row.layer === 'plugins') return detail;
  const fields: Record<string, unknown> = {};
  for (const [key, raw] of Object.entries(detail)) {
    const value = row.layer === 'warnings' && key === 'message' && typeof raw === 'string' ? warningRest(row, raw) : raw;
    if (value === row.title || value === '' || (key === 'code' && typeof value === 'string' && row.title.includes(value))) continue;
    if (row.layer === 'events' && key === 'handler') continue;
    if (row.layer === 'errors' && key === 'route') continue;
    if (row.layer === 'errors' && key === 'source') fields['Raised in'] = `${RAISED_IN[String(value)] ?? value}${detail.route ? ` to ${detail.route}` : ''}`;
    else fields[key[0].toUpperCase() + key.slice(1)] = value;
  }
  return fields;
}

function hasTypedValues(payload: unknown): boolean {
  return !!payload && typeof payload === 'object' && 'oldValue' in payload && 'newValue' in payload;
}

/** A batch can carry the same repeated row twice; the last one counts */
function latestOf(fresh: TimelineRow[]): TimelineRow[] {
  if (!fresh.some((row) => (row.count ?? 0) > 1)) return fresh;
  const latest = new Map(fresh.map((row, index) => [row.id, index]));
  return fresh.filter((row, index) => latest.get(row.id) === index);
}

const isWarning = (row: PanelTimelineRow): row is TimelineRow => row.layer === 'warnings';

const isNavigationStart = (row: PanelTimelineRow): boolean => row.layer === 'navigation' && row.detail?.id != null && row.title.startsWith('Navigating to ');

const isNavigationEnd = (row: PanelTimelineRow): boolean => /^(Navigated to|Page loaded at) /.test(row.title);

/** The path the page was on before items[at], or null when a navigation between the two is not in the list. The router counts its navigations, so a missing number is one that nobody recorded */
function pageBefore(items: TimelineItem[], at: number): string | null {
  const { row, page } = items[at];
  let id = row.detail?.id;
  if (typeof id !== 'number') return null;
  for (let i = at - 1; i >= 0 && items[i].page === page; i--) {
    const { layer, detail, title } = items[i].row;
    if (layer !== 'navigation' || detail?.id === id) continue;
    if (detail?.id == null) {
      // A page load read after the fact has no number: it is the first of Aurelia 2's router, while the Aurelia 1 count starts with our script
      const counted = !(row.payload && typeof row.payload === 'object' && 'channel' in row.payload);
      if (title.startsWith('Page loaded at ')) return counted && id === 2 ? rootedPath(String(detail?.instructions)) : null;
      continue;
    }
    if (detail.id !== id - 1) return null;
    id = detail.id as number;
    if (isNavigationEnd(items[i].row)) return String(detail.path);
  }
  return null;
}

const rowKey = (id: string, page: number): string => `${page}-${id}`;

/** Folds a navigation's end row into its start row in the list, which keeps its id, time and place */
function foldNavigation(list: TimelineItem[], end: PanelTimelineRow, folded: Map<string, string>, page: number): TimelineItem | null {
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].page !== page) break;
    const start = list[i].row;
    if (!isNavigationStart(start) || start.detail!.id !== end.detail!.id) continue;
    folded.set(rowKey(end.id, page), rowKey(start.id, page));
    return (list[i] = toItem({ ...end, id: start.id, t: start.t, cause: start.cause ?? end.cause }, page));
  }
  return null;
}

/** Rows to items, one row per navigation; kept items a fold replaced are returned in replaced */
function toItems(rows: PanelTimelineRow[], kept: TimelineItem[], folded: Map<string, string>, page: number): { added: TimelineItem[]; replaced: TimelineItem[] } {
  const added: TimelineItem[] = [];
  const replaced: TimelineItem[] = [];
  for (const row of rows) {
    if (row.layer === 'navigation' && row.detail?.id != null && !isNavigationStart(row)) {
      if (foldNavigation(added, row, folded, page)) continue;
      const item = foldNavigation(kept, row, folded, page);
      if (item) {
        replaced.push(item);
        continue;
      }
    }
    added.push(toItem(row, page));
  }
  return { added, replaced };
}

/** Of two rows of a page, whether the first one belongs before the second, which came earlier. Rows of a store and rows of the hook come in two streams, so their times decide; rows of the hook keep their order */
const goesBefore = ({ row, page }: TimelineItem, other: TimelineItem): boolean =>
  other.page === page && other.row.t > row.t && (row.layer === 'store' || other.row.layer === 'store');

/** The rows of a saved file by page. A joined or repeated row keeps its id but has a later seq, so its place says nothing, and neither does the number of a store row */
function splitPages(rows: PanelTimelineRow[]): PanelTimelineRow[][] {
  const pages: PanelTimelineRow[][] = [[]];
  let ids = new Set<string>();
  let last = 0;
  for (const row of rows) {
    const inOrder = row.id === `tl-${row.seq}`;
    if (ids.has(row.id) || (inOrder && row.seq < last)) {
      pages.push([]);
      ids = new Set();
      last = 0;
    }
    ids.add(row.id);
    if (inOrder) last = row.seq;
    pages.at(-1)!.push(row);
  }
  return pages;
}

/** The name shown for a DOM event row; row.title stays the event type, which exclude rules, saved files and copies use */
function eventName({ title, detail }: PanelTimelineRow): string {
  const name = detail?.handler ? `${title} → ${shortHandler(String(detail.handler))}` : detail?.target ? `${title} ${detail.target}` : title;
  return detail?.error == null ? name : `${name}: handler threw`;
}

function toItem(row: PanelTimelineRow, page: number): TimelineItem {
  const key = rowKey(row.id, page);
  const time = formatTimestamp(row.t);
  const info = LAYER_INFO[row.layer] ?? LAYER_INFO.events;
  const component = row.componentName ?? '';
  const isError = row.detail?.error != null;
  const isChange = row.detail?.change === 'watched';
  const durationText = row.duration === undefined ? '' : formatMs(row.duration);
  const title = isChange ? `${row.title}: ${row.detail!.from} → ${row.detail!.to}` : row.layer === 'events' ? eventName(row) : (row.count ?? 0) > 1 ? `${row.title} (${times(row.count!)})` : isNavigationStart(row) ? `${row.title}…` : row.title;
  const handler = row.layer === 'events' && !isChange ? String(row.detail?.handler ?? '') : '';
  const fullTitle = shortHandler(handler) === handler ? '' : `${row.title} → ${handler}`;
  return {
    row,
    page,
    key,
    domId: `timeline-row-${key}`,
    time,
    shortTime: time.slice(6),
    layerLabel: info.label,
    tag: isChange ? 'Change' : row.layer === 'plugins' && row.detail?.Plugin != null ? String(row.detail.Plugin) : info.tag,
    component,
    componentText: component,
    title,
    fullTitle,
    tip: row.componentId ? (fullTitle || title) + opensWith('Select in Components') : fullTitle,
    durationText,
    isError,
    label: `${time}, ${info.label}, ${title}, ${component || '-'}${durationText ? `, ${durationText}` : ''}`,
    search: [title, fullTitle, row.title, component, row.detail?.target, row.detail?.channel, (row.count ?? 0) > 1 && `${row.count} times`].filter(Boolean).join('\n').toLowerCase(),
  };
}

export class TimelineTab {
  shell: TimelineShell | null = null;

  items: TimelineItem[] = [];
  layerOn: Record<PanelTimelineLayer, boolean> = { events: true, 'event-bus': true, navigation: true, errors: true, warnings: true, plugins: true, store: true };
  recording = false;
  bufferSize = 500;
  dropped = 0;
  @observable filterText = '';
  filter = '';
  regex = readPref(regexPrefKey('timeline'), parseBoolean, false);
  selected: TimelineItem | null = null;
  private filterCounts: Partial<Record<PanelTimelineLayer, number>> = {};
  revealNote: { key: string; text: string } | null = null;
  selectedDropped = false;
  focusId: string | null = null;
  loading = false;
  error: string | null = null;
  componentDetached = false;
  /** The method the page last found in its component, as methodKey */
  foundMethod = '';
  newCount = 0;
  /** A saved file shown read-only; live rows keep arriving in items meanwhile */
  loaded: { line: string; items: TimelineItem[]; folded: Map<string, string> } | null = null;
  fileError: string | null = null;
  fileInput: HTMLInputElement | null = null;
  expanded: Record<string, boolean> = { event: true, payload: true, navigationPayload: false };
  /** The list's scroll position below the header, its height and the row height: the inputs of the rendered window */
  viewTop = 0;
  viewHeight = 0;
  rowHeight = ROW_PX;

  root: HTMLElement | null = null;
  list: HTMLElement | null = null;
  filterInput: HTMLInputElement | null = null;
  detail: HTMLElement | null = null;
  private readonly loads = new LoadAtRest();
  header: HTMLElement | null = null;
  readonly columns = new TableColumns('timeline', 'title', [
    { id: 'time', label: 'Time' },
    { id: 'type', label: 'Type' },
    { id: 'title', label: 'Name' },
    { id: 'duration', label: 'Duration' },
    { id: 'component', label: 'Component' },
  ]);
  rowsWindow: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private lastSeq = 0;
  /** Key of an end row to the key of the start row it folded into */
  private folded = new Map<string, string>();
  /** Counts page loads */
  private page = 0;
  /** A read found the new document before its navigation was reported */
  private turnedEarly = false;
  private pulling = false;
  private pullAgain = false;
  private timeOrigin: number | undefined;
  private retryAction: (() => void) | null = null;
  private readonly readAgain = () => void this.catchUp();
  readonly formatNumber = formatNumber;
  readonly typing = new TypingPause((text) => (this.filter = text));
  private stopRows: (() => void) | null = null;
  private stopPage: (() => void) | null = null;
  private stopRecordingEvents: (() => void) | null = null;
  private stopActions: (() => void) | null = null;
  private actionsTimer: ReturnType<typeof setTimeout> | null = null;
  private resumeTimer: ReturnType<typeof setTimeout> | null = null;
  private quietTimer: ReturnType<typeof setTimeout> | null = null;
  /** Shown tab of a shown panel; while false rows are kept but nothing scrolls or counts */
  private active = true;
  private hiddenAtTop = true;
  private hiddenRows = 0;
  private frame = 0;
  private resizeObserver: ResizeObserver | null = null;

  activate(shell: TimelineShell): void {
    this.shell = shell;
    shell.timelineTab = this;
    this.active = (shell.activeTab ?? 'timeline') === 'timeline';
    this.bufferSize = shell.timelineBufferSize;
    const off = readOffLayers();
    for (const layer of ALL_LAYERS) this.layerOn[layer] = !off.includes(layer);
  }

  attaching(): void {
    this.stopRows = this.shell?.onTimelineRows((rows, dropped) => this.onRows(rows, dropped)) ?? null;
    this.stopPage = this.shell?.onPageNavigated(() => this.onPageNavigated()) ?? null;
    this.stopRecordingEvents = this.shell?.onTimelineRecording?.((recording, agent, at) => this.onRecordingEvent(recording, agent, at)) ?? null;
    this.stopActions = this.shell?.onStoreActions?.((events) => this.onActions(events)) ?? null;
    void this.syncAndCatchUp();
  }

  attached(): void {
    if (this.list) this.rowHeight = parseFloat(getComputedStyle(this.list).getPropertyValue('--row')) || ROW_PX;
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(this.onResize);
      // the list's height sets the window; the rows' size follows font size and zoom
      for (const el of [this.list, this.rowsWindow]) if (el) this.resizeObserver.observe(el);
    }
    this.updateView();
  }

  detaching(): void {
    this.stopRows?.();
    this.stopPage?.();
    this.stopRecordingEvents?.();
    this.stopActions?.();
    this.stopRows = this.stopPage = this.stopRecordingEvents = this.stopActions = null;
    if (this.resumeTimer) clearTimeout(this.resumeTimer);
    if (this.actionsTimer) clearTimeout(this.actionsTimer);
    this.typing.cancel();
    if (this.quietTimer) clearTimeout(this.quietTimer);
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    if (this.shell?.timelineTab === this) this.shell.timelineTab = null;
  }

  // Derived view state

  get shownItems(): TimelineItem[] {
    return this.loaded?.items ?? this.items;
  }

  /** The layers the page records, as the hook knows them */
  get activeLayers(): TimelineConfig['layers'] {
    return TIMELINE_LAYERS.filter((layer) => this.layerOn[layer]);
  }

  @computed({ deps: ['items', 'items.length', 'loaded'] })
  get hasStoreRows(): boolean {
    return this.shownItems.some((item) => item.row.layer === 'store');
  }

  /** The Plugins chip only shows while a plugin adds Timeline rows, the Store chip while the page has a store or the list its rows; a hidden layer still records when on */
  get shownLayers(): PanelTimelineLayer[] {
    const hidden = { plugins: !this.shell?.hasTimelinePlugins, store: !this.shell?.hasStore && !this.hasStoreRows };
    return ALL_LAYERS.filter((layer) => !((layer === 'plugins' || layer === 'store') && hidden[layer]));
  }

  private hintOf(layer: PanelTimelineLayer): string {
    return `Show or hide ${LAYER_INFO[layer].hint}${layer === 'store' && this.shell?.storeTab?.paused ? '. None are recorded while the Store is paused' : ''}`;
  }

  // Explicit deps: the list is read raw, so no row gets an observer
  @computed({ deps: ['visibleItems', 'filter', ...ALL_LAYERS.map((layer) => `layerOn['${layer}']`), 'shell.hasTimelinePlugins', 'shell.hasStore', 'shell.storeTab.paused', 'hasStoreRows'] })
  get chips(): Chip[] {
    const counts = this.filterCounts;
    const filtered = this.filter.trim() !== '';
    const shown = this.shownLayers;
    return LAYERS.filter(({ layer }) => shown.includes(layer)).map(({ layer, label }) => ({
      layer,
      label,
      count: counts[layer] ?? 0,
      pressed: this.layerOn[layer],
      title: filtered ? `${this.hintOf(layer)}. ${formatNumber(counts[layer] ?? 0)} shown with the current filter` : this.hintOf(layer),
    }));
  }

  get matcher(): TextMatcher {
    return textMatcher(parseDurationFilter(this.filter).rest, this.regex);
  }

  /** One predicate per filter or layer read, not per row */
  private get shows(): (item: TimelineItem) => boolean {
    const { min, rest } = parseDurationFilter(this.filter);
    const matcher = textMatcher(rest, this.regex);
    const layerOn = this.layerOn;
    return min === null
      ? (item) => layerOn[item.row.layer] && matcher.test(item.search)
      : (item) => layerOn[item.row.layer] && (item.row.duration ?? -1) >= min && matcher.test(item.search);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : FILTER_HINT;
  }

  /** The same walk counts per layer the rows that pass the text filter, chips off or on, for the chips */
  @computed({ deps: [...LIST_DEPS, 'filter', 'regex'] })
  get visibleItems(): TimelineItem[] {
    const { min, rest } = parseDurationFilter(this.filter);
    const matcher = textMatcher(rest, this.regex);
    const layerOn = this.layerOn;
    const counts: Partial<Record<PanelTimelineLayer, number>> = {};
    const visible: TimelineItem[] = [];
    const items = this.shownItems;
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      if (min !== null && (item.row.duration ?? -1) < min) continue;
      if (!matcher.test(item.search)) continue;
      const layer = item.row.layer;
      counts[layer] = (counts[layer] ?? 0) + 1;
      if (layerOn[layer]) visible.push(item);
    }
    this.filterCounts = counts;
    return visible;
  }

  get visibleCount(): number {
    return this.visibleItems.length;
  }

  @computed({ deps: ['visibleItems', 'filter'] })
  get matchText(): string {
    return this.filter.trim() ? matchesText(this.visibleItems.length) : '';
  }

  /** The events kept, and how many the chips show while they hide some */
  @computed({ deps: ['visibleItems', ...LIST_DEPS] })
  get statusItems(): string[] {
    const kept = this.shownItems.length;
    const shown = this.visibleItems.length;
    return [plural(kept, 'event'), ...(shown !== kept ? [`${formatNumber(shown)} shown`] : [])];
  }

  get virtual(): boolean {
    return this.visibleItems.length > VIRTUAL_MIN_ROWS;
  }

  /** Above VIRTUAL_MIN_ROWS only the rows in view plus an overscan are rendered */
  @computed({ deps: ['visibleItems', 'viewTop', 'viewHeight', 'rowHeight'] })
  get rendered(): RowWindow<TimelineItem> {
    return sliceWindow(this.visibleItems, this.viewTop, this.viewHeight, this.rowHeight);
  }

  get windowTop(): number {
    return this.rendered.start * this.rowHeight;
  }

  get totalHeight(): number {
    return this.visibleItems.length * this.rowHeight;
  }

  /** The list holds the tab stop while the tab stop row is scrolled out of the window */
  get listTabIndex(): number | null {
    const id = this.tabStopId;
    return this.virtual && id && !this.rendered.items.some((item) => item.key === id) ? 0 : null;
  }

  get recordLabel(): string {
    return this.recording ? 'Stop recording' : 'Start recording';
  }

  get canClear(): boolean {
    return this.items.length > 0 || this.dropped > 0;
  }

  get clearTitle(): string {
    return clearTitle(this.canClear, 'Clear timeline');
  }

  get allLayersOff(): boolean {
    return !this.shownLayers.some((layer) => this.layerOn[layer]);
  }

  get noMatches(): boolean {
    return !this.allLayersOff && this.shownItems.length > 0 && this.visibleItems.length === 0;
  }

  get noMatchText(): string {
    return noMatch('events of the selected types', this.filter);
  }

  get emptyText(): string | null {
    if (this.shownItems.length || this.allLayersOff) return null;
    if (this.recording) return 'Recording. Interact with the page.';
    return 'Press Record, use the app, then press Stop. DOM events, messages and navigations show up here.';
  }

  get droppedText(): string {
    return `Showing the last ${formatNumber(this.bufferSize)} events. Older ones were dropped.`;
  }

  get newText(): string {
    return `Show ${formatNumber(this.newCount)} new`;
  }

  get newLabel(): string {
    return `Show ${formatNumber(this.newCount)} new events`;
  }

  get showDetail(): boolean {
    return !!this.selected && !this.selectedDropped;
  }

  get selectedId(): string | null {
    return this.selected?.key ?? null;
  }

  get tabStopId(): string | null {
    const visible = this.visibleItems;
    const preferred = this.focusId ?? this.selectedId;
    return visible.some((item) => item.key === preferred) ? preferred : (visible[0]?.key ?? null);
  }

  /** The row's detail without what the row shows: type, title, time and component */
  get eventFacts(): Fact[] {
    const row = this.selected?.row;
    if (!row) return [];
    const { subscribers, change, ...detail } = row.detail ?? {};
    if (change === 'watched' && hasTypedValues(row.payload)) {
      delete detail.from;
      delete detail.to;
    }
    const own = row.layer === 'navigation' && detail.path != null ? navigationFields(detail, this.pageBefore) : ownFields(row, detail);
    return facts({ ...(subscribers === undefined ? {} : { Subscribers: subscribers }), ...own });
  }

  private get pageBefore(): string | null {
    const { shownItems, selectedId } = this;
    if (!shownItems.length) return null;
    // Read raw: it follows the list, not each of its thousands of rows
    const items = ProxyObservable.unwrap(shownItems);
    const at = items.findIndex((item) => item.key === selectedId);
    return at < 0 ? null : pageBefore(items, at);
  }

  get errorCauses(): string[] {
    return this.selected?.row.causes ?? [];
  }

  get cause(): UpdateCause | null {
    const cause = this.selected?.row.cause;
    return cause ? rowCause(cause, this.causeItem?.row) : null;
  }

  private get causeItem(): TimelineItem | undefined {
    const id = this.selected?.row.cause?.rowId;
    if (!id) return undefined;
    const key = this.keyOf(id, this.selected!.page);
    return this.shownItems.find((item) => item.key === key);
  }

  get causeRowPresent(): boolean {
    return !!this.causeItem;
  }

  get causeWords(): string {
    if (!this.cause) return '';
    const { lead, joint, component, tail } = causeText(this.cause);
    return lead + joint + component + tail;
  }

  get causeTitle(): string {
    return joined([causeElement(this.cause ?? undefined), 'Select the event that caused this one'], '\n');
  }

  private keyOf(rowId: string, page: number): string {
    const key = rowKey(rowId, page);
    return (this.loaded?.folded ?? this.folded).get(key) ?? key;
  }

  get causeParentText(): string {
    return causeParent(this.cause);
  }

  get payloadProperties(): Property[] {
    const payload = this.selected?.row.payload;
    return payload && typeof payload === 'object' ? toProperties(payload) : payload === undefined ? [] : toProperties({ value: payload });
  }

  get payloadLogLabel(): string {
    return `${this.selected?.row.title ?? ''} payload`;
  }

  /** A navigation's payload holds the router's own objects, so it opens and closes apart from the others */
  get payloadSection(): string {
    return this.selected?.row.layer === 'navigation' ? 'navigationPayload' : 'payload';
  }

  get hasPayload(): boolean {
    return this.payloadProperties.length > 0;
  }

  /** A loaded file is not a recording, so it offers no rule */
  get canExclude(): boolean {
    return !this.loaded && !!this.selected && !!this.shell?.addExcludeRule;
  }

  get excludeEventTitle(): string {
    return this.selected ? `Stop recording ${this.selected.row.title} (${this.selected.tag})` : '';
  }

  get excludeComponentName(): string {
    return this.selected?.row.componentName ?? '';
  }

  get excludeChips(): Array<{ rule: ExcludeRule; name: string; kind: string }> {
    return (this.shell?.excludeRules ?? []).flatMap((rule): Array<{ rule: ExcludeRule; name: string; kind: string }> =>
      rule.on === 'event' ? [{ rule, name: rule.title, kind: LAYER_INFO[rule.layer].label }] : rule.on === 'component' ? [{ rule, name: rule.name, kind: 'Component' }] : []
    );
  }

  /** A watched top-level property whose old value came back over transport exactly as the page recorded it */
  get restoreTarget(): { prop: string; value: unknown; from: string } | null {
    const row = this.selected?.row;
    const from = row?.detail?.from;
    if (this.loaded || this.componentGone || !row?.componentId || row.detail?.change !== 'watched' || typeof from !== 'string') return null;
    const prop = row.title.slice(row.title.indexOf('.') + 1);
    const value = (row.payload as { oldValue?: unknown } | undefined)?.oldValue;
    const primitive = value === null || ['number', 'boolean', 'string'].includes(typeof value);
    // the hook cuts from; a Date or marker sent as a string, or NaN sent as null, previews differently
    return primitive && !prop.includes('.') && previewValue(value).slice(0, from.length) === from ? { prop, value, from } : null;
  }

  get hasMoreMenu(): boolean {
    return this.canExclude || !!this.restoreTarget;
  }

  async restoreOldValue(): Promise<void> {
    const { row, key } = this.selected ?? {};
    const target = this.restoreTarget;
    if (!row?.componentId || !key || !target) return;
    const result = await this.debugHost.setPropertyById(row.componentId, target.prop, target.value);
    this.revealNote = null;
    if (!isHookCallError(result)) return this.announcer.announce(`Restored ${target.prop}`);
    this.revealNote = { key, text: couldNot(`restore ${target.prop}`, result.error) };
    this.announcer.announce(this.revealNote.text);
  }

  excludeEvent(): void {
    const row = this.selected?.row;
    if (row) this.shell?.addExcludeRule?.({ on: 'event', layer: row.layer, title: row.title });
  }

  excludeComponent(): void {
    if (this.excludeComponentName) this.shell?.addExcludeRule?.({ on: 'component', name: this.excludeComponentName });
  }

  get isBusRow(): boolean {
    return !this.loaded && this.selected?.row.layer === 'event-bus';
  }

  get busChannel(): string {
    return String(this.selected?.row.detail?.channel ?? this.selected?.row.title ?? '');
  }

  get targetName(): string {
    const row = this.selected?.row;
    return !this.loaded && row?.layer === 'events' && typeof row.detail?.target === 'string' ? row.detail.target : '';
  }

  async revealTarget(): Promise<void> {
    const item = this.selected;
    if (!item || !this.targetName) return;
    // The new page would answer with the element of its own row of this number
    const result = this.isOfOldPage(item) ? { error: 'gone' } : await this.debugHost.revealTimelineTarget(item.row.id);
    this.revealNote = null;
    if (result === true) {
      this.announcer.announce(`Revealed ${this.targetName} in Elements`);
      return;
    }
    const text = isHookCallError(result) && result.error !== 'gone' ? couldNot('reveal the element in Elements', result.error) : 'This element is no longer on the page.';
    this.revealNote = { key: item.key, text };
    this.announcer.announce(text);
  }

  get revealNoteText(): string {
    return this.revealNote && this.revealNote.key === this.selected?.key ? this.revealNote.text : '';
  }

  /** The Store tab keeps no action of a page before, unless it preserves its log */
  get isStoreRow(): boolean {
    return this.selected?.row.layer === 'store' && !this.loaded && !this.isOfOldPage(this.selected);
  }

  showInStore(): void {
    const row = this.selected?.row;
    if (row && this.isStoreRow) this.shell?.showStoreAction?.(storeOfRow(row), row.seq, row.t);
  }

  get navigationTarget(): NavigationTarget | null {
    const { row, page = 0 } = this.selected ?? {};
    if (row?.layer !== 'navigation' || this.loaded) return null;
    const { id, instructions, to } = row.detail ?? {};
    const raw = instructions ?? to;
    return { ...(typeof id === 'number' ? { id } : {}), ...(raw == null ? {} : { path: routePath(String(raw)) }), ...(page < this.page && { pagesAgo: this.page - page }) };
  }

  /** The row's title while its time lies inside an activity the Profiler shows. */
  get profilerTitle(): string | null {
    const row = this.selected?.row;
    return row && !this.loaded && activityAt(this.shell?.profilerTab?.profile ?? null, row.t) >= 0 ? row.title : null;
  }

  /** The new page gives the component ids of the old one out again, so a row from before a reload names no component of it */
  private isOfOldPage(item: TimelineItem): boolean {
    return !this.loaded && item.page < this.page;
  }

  /** page is a parameter so that the template follows it; the rows of a loaded file have no id */
  highlightId(item: TimelineItem, page: number): string | null {
    return item.page < page ? null : item.row.componentId ?? null;
  }

  get componentGone(): boolean {
    return this.componentDetached || (!!this.selected && this.isOfOldPage(this.selected));
  }

  get selectComponentTitle(): string {
    return this.componentGone ? COMPONENT_GONE : selectTitle(this.selected?.row.componentName);
  }

  get hasOpenActions(): boolean {
    return !!this.targetName || !!this.method || (!!this.site && !this.loaded);
  }

  /** The method the handler of an event calls; the row names the component whose template holds the binding */
  private calledBy({ row }: TimelineItem): CalledMethod | null {
    return row.layer === 'events' && row.detail?.handler ? calledMethodOf(`${row.title} → ${row.detail.handler}`, row) : null;
  }

  private methodKey(item: TimelineItem, method: CalledMethod): string {
    return `${item.page} ${method.componentId} ${method.member}`;
  }

  /** The method to open, once the page has said that the component has it */
  get method(): CalledMethod | null {
    const item = this.selected;
    const method = item && !this.loaded && !this.componentGone ? this.calledBy(item) : null;
    return method && this.methodKey(item!, method) === this.foundMethod ? method : null;
  }

  async openMethodInSources(): Promise<void> {
    const { method } = this;
    if (!method) return;
    const result = await this.debugHost.openMemberSource(method.componentId, method.member);
    if (result !== true) this.announcer.announce(couldNotOpen(method.text, result));
  }

  async openMethodInEditor(): Promise<void> {
    const { method } = this;
    if (method) await this.editor.open({ kind: 'member', id: method.componentId, member: method.member, componentName: method.componentName });
  }

  showInProfiler(): void {
    const row = this.selected?.row;
    if (row) this.shell?.showProfilerAt?.(row.t, row.layer === 'navigation');
  }

  showInRouter(): void {
    const target = this.navigationTarget;
    if (target) this.shell?.showNavigation?.(target);
  }

  /** Whether showMoment(t) finds a row */
  hasRowNear(t: number): boolean {
    const { items } = this;
    // A template reads this: it follows the list, not each of its thousands of rows
    return !!items.length && ProxyObservable.unwrap(items).some(({ row }) => Math.abs(row.t - t) <= MOMENT_MS);
  }

  /** Cross-tab entry point: selects the row nearest to t (within a second), showing it first if a filter or layer hides it. */
  showMoment(t: number): void {
    this.closeLoaded();
    let best: TimelineItem | null = null;
    for (const item of this.items) {
      const distance = Math.abs(item.row.t - t);
      if (distance <= MOMENT_MS && (!best || distance < Math.abs(best.row.t - t))) best = item;
    }
    if (!best) {
      this.announcer.announce(NO_MOMENT);
      return;
    }
    this.reveal(best);
  }

  /** Cross-tab entry point: selects the row a page recorded with this id, pagesAgo reloads before the current one; false when the buffer no longer holds it. */
  showRow(id: string, pagesAgo = 0): boolean {
    this.closeLoaded();
    return this.revealRow(id, this.page - pagesAgo);
  }

  private revealRow(id: string, page: number): boolean {
    const key = this.keyOf(id, page);
    const item = this.shownItems.find((candidate) => candidate.key === key);
    if (item) this.reveal(item);
    return !!item;
  }

  private reveal(item: TimelineItem): void {
    if (!this.layerOn[item.row.layer]) {
      this.layerOn[item.row.layer] = true;
      void this.sendLayers();
    }
    if (!this.shows(item)) this.showAll();
    this.select(item);
    const id = item.key;
    this.focusId = id;
    // A task later than the panel's own, which unhides this tab first
    setTimeout(() => this.focusRow(id, 'center'));
  }

  showCause(): void {
    if (this.cause) this.revealRow(this.cause.rowId, this.selected!.page);
  }

  showListeners(): void {
    if (this.isBusRow) this.shell?.showMessagingChannel?.(this.busChannel);
  }

  get stack(): string {
    return this.selected?.row.stack ?? '';
  }

  get docsUrl(): string {
    const docs = this.selected?.row.detail?.docs;
    return isAureliaDocsUrl(docs) ? docs : '';
  }

  get docsLabel(): string {
    const code = this.selected?.row.detail?.code;
    return code ? `${code} docs` : 'Docs';
  }

  /** Where the selected change was written, as the source has it; empty while unknown. A bundle can hold Aurelia itself, so only the original file tells whether app code wrote the value. */
  get setFrom(): string {
    const { site, detail } = this.selected?.row ?? {};
    if (this.loaded || !site || detail?.change !== 'watched') return '';
    this.debugHost.sites.ask(site);
    const place = this.debugHost.sites.known(site);
    return place && !FRAMEWORK_URL.test(place.url) ? siteText(place) : '';
  }

  get site(): SourceSite | null {
    const row = this.selected?.row;
    if (!row?.site) return null;
    if (this.loaded) return row.site;
    if (row.layer === 'warnings') return this.debugHost.sites.firstAppSite(row.stack) ?? null;
    return row.detail?.change === 'watched' && !this.setFrom ? null : row.site;
  }

  get siteName(): string {
    const { site } = this;
    if (!site) return '';
    // The page of a loaded file is not the inspected one, so nothing can look its line up
    return this.loaded ? fileOf(site.url) : siteText(this.debugHost.sites.shown(site));
  }

  async openSite(site = this.site): Promise<void> {
    if (!site) return;
    this.announcer.announce((await this.debugHost.openSourceSite(site)).message);
  }

  async openSiteInEditor(site = this.site): Promise<void> {
    if (site) await this.editor.open({ kind: 'site', site });
  }

  get hasComponent(): boolean {
    return !!this.selected?.row.componentId;
  }

  // Hook calls

  private async syncAndCatchUp(): Promise<void> {
    const synced = await this.debugHost.configureTimeline({ layers: this.activeLayers, bufferSize: this.bufferSize });
    if (isHookCallError(synced)) this.fail(couldNot('read the timeline', synced.error), () => void this.syncAndCatchUp());
    await this.catchUp();
    this.syncPluginRows();
  }

  // A reload brings a new hook that numbers rows from 1 and does not record until told to
  private onPageNavigated(): void {
    // The rows of the new page are read again from the first
    if (this.turnedEarly) this.items = this.items.filter((item) => item.page < this.page || item.row.layer === 'store');
    else this.page++;
    this.turnedEarly = false;
    this.lastSeq = 0;
    this.warningsHeld = 0;
    this.shell?.onTimelineWarnings?.([]);
    this.timeOrigin = undefined;
    this.pluginRows = false;
    if (this.resumeTimer) clearTimeout(this.resumeTimer);
    this.stopReadingActions();
    if (!this.recording) return;
    // Every action of the new page belongs to the recording, which goes on
    this.turnedAt = 0;
    void this.resumeRecording(NAVIGATION_RETRIES);
    void this.readFirstActions(NAVIGATION_RETRIES);
  }

  private async resumeRecording(retries: number): Promise<void> {
    this.resumeTimer = null;
    const result = await this.debugHost.configureTimeline({ recording: true, layers: this.activeLayers, bufferSize: this.bufferSize, ...(this.agentRecording && { agent: true }) });
    if (isHookCallError(result)) {
      if (retries > 0) this.resumeTimer = setTimeout(() => void this.resumeRecording(retries - 1), NAVIGATION_RETRY_MS);
      return;
    }
    this.syncPluginRows();
    await this.readAfterReload(retries);
  }

  // The reloaded page can record its first rows after this read and before its row stream reaches the panel
  private async readAfterReload(retries: number): Promise<void> {
    this.resumeTimer = null;
    await this.catchUp();
    if (!this.lastSeq && this.recording && retries > 0) this.resumeTimer = setTimeout(() => void this.readAfterReload(retries - 1), NAVIGATION_RETRY_MS);
  }

  /** One read in flight; a request during it reads once more when it ends */
  async catchUp(): Promise<void> {
    if (this.pulling) {
      this.pullAgain = true;
      return;
    }
    this.pulling = true;
    try {
      do {
        this.pullAgain = false;
        await this.pull();
      } while (this.pullAgain);
    } finally {
      this.pulling = false;
    }
  }

  private async pull(): Promise<void> {
    this.loading = true;
    const since = this.lastSeq;
    const snapshot = await this.debugHost.getTimeline(since);
    this.loading = false;
    if (isHookCallError(snapshot)) {
      this.fail(couldNot('read the timeline', snapshot.error), this.readAgain);
      return;
    }
    if (this.retryAction === this.readAgain) this.error = this.retryAction = null;
    const otherDocument = this.timeOrigin !== undefined && snapshot.timeOrigin !== this.timeOrigin;
    this.timeOrigin = snapshot.timeOrigin;
    if (otherDocument) {
      const { page } = this;
      // Chrome reports no reload of a frame, so the host looks for one and tells every tab
      if (this.debugHost.frameURL) await this.debugHost.documentsChecked();
      const told = this.page !== page;
      if (!told) {
        this.page++;
        this.turnedEarly = !this.debugHost.frameURL;
      }
      if (told || since > 0) {
        this.lastSeq = 0;
        return this.pull();
      }
    }
    this.adopt(snapshot.config);
    this.dropped += snapshot.dropped;
    this.append(snapshot.rows);
  }

  /** An agent began the recording, so it stays the agent's when it goes on after a reload */
  private agentRecording = false;

  private adopt(config: TimelineConfig): void {
    this.turnRecording(config.recording);
    this.agentRecording = !!config.agent;
    this.shell?.setRecording('timeline', config.recording);
    this.followWhenQuiet();
    for (const layer of TIMELINE_LAYERS) this.layerOn[layer] = config.layers.includes(layer);
  }

  /** When the recording last turned, on the clock of the hook's events: an action can arrive after the recording it belongs to has ended, or one from before after it began */
  private turnedAt = 0;

  private turnRecording(on: boolean, at = Date.now()): void {
    if (on === this.recording) return;
    this.recording = on;
    this.turnedAt = at;
    if (!on) this.stopReadingActions();
  }

  private wasRecorded(at: number): boolean {
    return this.recording ? at >= this.turnedAt : at < this.turnedAt;
  }

  /** Whether the page script adds the built-in i18n and Validation rows; a reloaded page starts without it */
  private pluginRows = false;

  syncPluginRows(): void {
    const on = this.recording && this.layerOn.plugins && !!(this.shell?.hasI18n || this.shell?.hasValidation);
    if (on === this.pluginRows) return;
    this.pluginRows = on;
    void this.debugHost.pluginTimeline(on).then((hooked) => {
      if (!on) return;
      if (hooked !== true && this.pluginRows) this.pluginRows = false;
      // the off call may have reached the page before hook-plugins.js loaded and done nothing
      else if (hooked === true && !this.pluginRows) void this.debugHost.pluginTimeline(false);
    });
  }

  private fail(message: string, retry: () => void): void {
    this.error = message;
    this.retryAction = retry;
  }

  private ok<T>(result: T | HookCallError, message: string, retry: () => void): result is T {
    if (isHookCallError(result)) {
      this.fail(`${message}: ${result.error}`, retry);
      return false;
    }
    this.error = null;
    this.retryAction = null;
    return true;
  }

  retry(): void {
    this.retryAction?.();
  }

  /** Counts the tab's own record and stop calls, so a read sent before one does not undo it */
  private recordCalls = 0;
  private following = false;

  // an agent can start or stop a recording from the page: rows while idle and showing the tab read whether it records
  private async followRecording(): Promise<void> {
    if (this.following) return;
    this.following = true;
    const calls = this.recordCalls;
    const snapshot = await this.debugHost.getTimeline(Number.MAX_SAFE_INTEGER);
    this.following = false;
    if (!isHookCallError(snapshot) && calls === this.recordCalls && snapshot.config.recording !== this.recording) {
      this.turnRecording(snapshot.config.recording);
      this.agentRecording = !!snapshot.config.agent;
      this.shell?.setRecording('timeline', this.recording);
      this.syncPluginRows();
    }
    this.followWhenQuiet();
  }

  // The hook pushes every recording change; counting it as a call drops a follow read sent before it
  private onRecordingEvent(recording: boolean, agent = false, at?: number): void {
    this.recordCalls++;
    this.agentRecording = agent;
    if (recording === this.recording) {
      // The clock of the page can lag behind the one of the panel, which a click on Record took the time from
      if (at !== undefined && this.turnedAt) this.turnedAt = at;
      return;
    }
    this.turnRecording(recording, at);
    this.shell?.setRecording('timeline', recording);
    this.syncPluginRows();
    this.followWhenQuiet();
  }

  // an agent's stop sends no rows: while shown and recording, read the state again once the rows go quiet
  private followWhenQuiet(): void {
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = this.active && this.recording ? setTimeout(() => void this.followRecording(), QUIET_MS) : null;
  }

  async setRecording(on: boolean): Promise<void> {
    this.recordCalls++;
    const at = Date.now();
    const result = await this.debugHost.configureTimeline({ recording: on, layers: this.activeLayers, bufferSize: this.bufferSize });
    if (!this.ok(result, couldNot(`${on ? 'start' : 'stop'} recording`), () => void this.setRecording(on))) return;
    this.turnRecording(result.recording, on ? at : undefined);
    this.agentRecording = false;
    this.shell?.setRecording('timeline', result.recording);
    this.syncPluginRows();
    this.followWhenQuiet();
    this.announcer.announce(result.recording ? 'Recording started' : 'Recording stopped');
  }

  toggleRecording(): Promise<void> {
    return this.loaded ? Promise.resolve() : this.setRecording(!this.recording);
  }

  async reloadAndRecord(): Promise<void> {
    if (this.loaded) return;
    this.recordCalls++;
    const reloaded = await this.debugHost.reloadAndRecord({ layers: this.activeLayers, bufferSize: this.bufferSize });
    if (!reloaded) return this.fail(couldNot('reload the page'), () => void this.reloadAndRecord());
    this.error = null;
    this.retryAction = null;
    this.resetList();
    this.turnRecording(true);
    this.agentRecording = false;
    this.shell?.setRecording('timeline', true);
    this.announcer.announce('Reloading the page and recording');
  }

  async clear(): Promise<void> {
    if (this.loaded) return;
    const result = await this.debugHost.clearTimeline();
    if (!this.ok(result, couldNot('clear the timeline'), () => void this.clear())) return;
    this.resetList();
    this.shell?.onTimelineCleared?.();
    this.announcer.announce('Timeline cleared');
  }

  private resetList(): void {
    this.stopReadingActions();
    this.items = [];
    this.reportWarnings();
    this.folded.clear();
    this.resetSelection();
    this.dropped = 0;
  }

  private resetSelection(): void {
    this.selected = null;
    this.selectedDropped = false;
    this.focusId = null;
    this.newCount = 0;
  }

  // Save and load

  get saveTitle(): string {
    return "Save the Timeline as a JSON file. It contains this page's component names, event targets and values, with hidden keys masked.";
  }

  async save(): Promise<void> {
    if (!this.items.length) return;
    const at = new Date();
    const url = await this.debugHost.getPageUrl();
    const version = this.shell?.status.version;
    const name = timelineFileName(url, at);
    const page: SavedTimeline['page'] = { url, aureliaVersion: version === 1 || version === 2 ? version : null };
    downloadJson(name, saveTimelineFile(this.items.map((item) => item.row), page, this.dropped, at));
    this.fileError = null;
    this.announcer.announce(`Saved ${name}`);
  }

  openLoad(): void {
    this.fileInput?.click();
  }

  async onFileChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await this.loadFile(file);
  }

  async loadFile(file: File): Promise<void> {
    const parsed = await readTimelineFile(file);
    if ('error' in parsed) {
      this.fileError = parsed.error;
      return;
    }
    this.fileError = null;
    // Saved component ids name instances of another page load: no live links
    const folded = new Map<string, string>();
    const items = splitPages(parsed.rows.map((row) => ({ ...row, componentId: undefined }))).flatMap((rows, page) => toItems(rows, [], folded, page).added);
    this.loaded = { folded, line: `Loaded from ${file.name}, saved ${savedAtText(parsed.savedAt)} from ${parsed.page.url}.${parsed.dropped ? ` ${plural(parsed.dropped, 'older event')} ${parsed.dropped === 1 ? 'was' : 'were'} dropped before saving.` : ""}`, items };
    this.resetSelection();
    queueMicrotask(() => this.scrollToTop());
    this.announcer.announce(`Loaded ${file.name}`);
  }

  closeLoaded(): void {
    if (!this.loaded) return;
    this.loaded = this.fileError = null;
    this.resetSelection();
    queueMicrotask(() => this.scrollToTop());
  }

  private async sendLayers(): Promise<void> {
    writePref(PREF_TIMELINE_LAYERS_OFF, JSON.stringify(ALL_LAYERS.filter((layer) => !this.layerOn[layer])));
    const result = await this.debugHost.configureTimeline({ layers: this.activeLayers });
    if (this.ok(result, couldNot('change the types'), () => void this.sendLayers())) this.syncPluginRows();
  }

  toggleLayer(layer: PanelTimelineLayer): void {
    this.layerOn[layer] = !this.layerOn[layer];
    void this.sendLayers();
  }

  showAllLayers(): void {
    for (const layer of ALL_LAYERS) this.layerOn[layer] = true;
    void this.sendLayers();
  }

  onBufferSizeChanged(size: number): void {
    this.bufferSize = size;
    this.evict();
    this.reportWarnings();
    void this.debugHost.configureTimeline({ bufferSize: size }).then((result) => this.ok(result, couldNot('change the limit'), () => this.onBufferSizeChanged(size)));
  }

  openBufferSettings(): void {
    this.shell?.openSettings(BUFFER_FIELD_ID);
  }

  // Rows

  // The hook numbers recorded rows without gaps, so a gap means the stream dropped rows: read them from the hook's buffer
  private onRows(rows: TimelineRow[], dropped = 0): void {
    const next = rows.find((row) => row.seq > this.lastSeq);
    if (dropped > 0 || (next && next.seq > this.lastSeq + 1)) return void this.catchUp();
    this.append(rows);
    if (!this.recording) void this.followRecording();
    else this.followWhenQuiet();
  }

  private append(rows: TimelineRow[]): void {
    const fresh = rows.filter((row) => row.seq > this.lastSeq);
    if (!fresh.length) return;
    this.lastSeq = fresh[fresh.length - 1].seq;
    const first = this.firstInView;
    const movedFromAbove = this.removeRepeats(fresh);
    const { added, replaced } = toItems(latestOf(fresh), this.items, this.folded, this.page);
    // a fold replaced a kept item in place, which the list's observers do not see
    if (replaced.length) this.items = this.items.slice();
    this.insert(added);
    if (this.selected && !this.loaded) this.selected = [...added, ...replaced].find((item) => item.key === this.selected!.key) ?? this.selected;
    this.evict();
    this.reportWarnings(fresh.some(isWarning));
    this.followAdded(added, first, movedFromAbove);
  }

  private insert(added: TimelineItem[]): void {
    const { items } = this;
    for (const item of added) {
      let at = items.length;
      while (at > 0 && goesBefore(item, items[at - 1])) at--;
      if (at === items.length) items.push(item);
      else items.splice(at, 0, item);
    }
  }

  private followAdded(added: TimelineItem[], first: TimelineItem | undefined, movedFromAbove = 0): void {
    if (this.loaded || !added.length) return;
    if (!this.active) this.hiddenRows += added.length;
    else if (this.atTop) queueMicrotask(() => this.scrollToTop());
    else {
      this.newCount += added.length;
      this.keepPlace(added, first, movedFromAbove);
    }
  }

  // Rows of the store, which the panel makes itself

  private onActions(events: HookEvent<StoreActionRecord>[]): void {
    this.addActions(events.filter((event) => this.wasRecorded(event.t)).map((event) => event.payload));
  }

  private addActions(records: StoreActionRecord[]): void {
    if (!this.layerOn.store || !records.length) return;
    const excluded = new Set((this.shell?.excludeRules ?? []).flatMap((rule) => (rule.on === 'event' && rule.layer === 'store' ? [rule.title] : [])));
    const hide = readHidePattern();
    const held = new Set(this.items.filter((item) => item.page === this.page && item.row.layer === 'store').map((item) => item.key));
    const added = records
      .map((record) => toItem(storeRow(record, hide), this.page))
      .filter((item) => !excluded.has(item.row.title) && !held.has(item.key));
    if (!added.length) return;
    const first = this.firstInView;
    this.insert(added);
    this.evict();
    this.reportWarnings();
    this.followAdded(added, first);
  }

  private stopReadingActions(): void {
    if (this.actionsTimer) clearTimeout(this.actionsTimer);
    this.actionsTimer = null;
    this.actionReads++;
  }

  private actionReads = 0;

  /** The first actions of a reloaded page can run before its events reach the panel, but its store log has them */
  private async readFirstActions(retries: number): Promise<void> {
    this.actionsTimer = null;
    if (!this.recording) return;
    const read = this.actionReads;
    const stale = () => read !== this.actionReads || !this.recording;
    if (this.shell?.hasStore) {
      const snapshot = await this.debugHost.getStoreSnapshot();
      if (stale()) return;
      if (!isHookCallError(snapshot) && snapshot.status === 'ok') {
        this.addActions(snapshot.actions.filter((record) => !isOwnEntry(record)));
        for (const { name } of snapshot.stores) {
          if (name === snapshot.store) continue;
          const other = await this.debugHost.getStoreSnapshot(name);
          if (stale()) return;
          if (!isHookCallError(other)) this.addActions(other.actions.filter((record) => !isOwnEntry(record)));
        }
        return;
      }
    }
    if (retries > 0) this.actionsTimer = setTimeout(() => void this.readFirstActions(retries - 1), NAVIGATION_RETRY_MS);
  }

  /** The row at the top of the view while rows can arrive above it */
  private get firstInView(): TimelineItem | undefined {
    return this.atTop || !this.active || this.loaded ? undefined : this.visibleItems[Math.max(0, Math.floor(this.viewTop / this.rowHeight))];
  }

  // A long list has no rows for the browser's scroll anchoring to hold on to, so it moves down by the rows added above.
  // A repeat moved up from above the view was already above it, and a late row can belong below the first one in view.
  private keepPlace(added: TimelineItem[], first: TimelineItem | undefined, movedFromAbove: number): void {
    const above = first ? new Set(this.items.slice(this.items.lastIndexOf(first) + 1)) : null;
    const shown = added.filter((item) => this.shows(item) && (!above || above.has(item))).length - movedFromAbove;
    if (shown <= 0) return;
    const shift = shown * this.rowHeight;
    // after the spacer has grown, or the browser would clamp the new position; a list still plain is anchored by the browser
    queueTask(() => {
      if (!this.list || !this.virtual) return;
      this.list.scrollTop += shift;
      this.updateView();
    });
  }

  onTabActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    if (active) void this.followRecording();
    if (!active) {
      this.followWhenQuiet();
      this.hiddenAtTop = this.atTop;
      this.hiddenRows = 0;
      return;
    }
    if (!this.hiddenRows) return;
    if (this.hiddenAtTop) queueMicrotask(() => this.scrollToTop());
    else this.newCount += this.hiddenRows;
  }

  // A repeated warning comes again with its id and a new seq: its old row goes and the new one is added on top.
  // Returns how many removed rows were shown above the first row in view.
  private removeRepeats(fresh: TimelineRow[]): number {
    if (!fresh.some((row) => (row.count ?? 0) > 1)) return 0;
    const keys = new Set(fresh.map((row) => rowKey(row.id, this.page)));
    const firstInView = Math.floor(this.viewTop / this.rowHeight);
    const shows = this.shows;
    let above = 0;
    for (let i = this.items.length - 1, shown = 0; i >= 0 && shown < firstInView; i--) {
      const item = this.items[i];
      if (!shows(item)) continue;
      if (keys.has(item.key)) above++;
      shown++;
    }
    this.items = this.items.filter((item) => !keys.has(item.key));
    return above;
  }

  private warningsHeld = 0;

  private reportWarnings(changed = false): void {
    if (!changed && !this.warningsHeld) return;
    const warnings = this.items.filter((item) => item.page === this.page).map((item) => item.row).filter(isWarning);
    if (!changed && warnings.length === this.warningsHeld) return;
    this.warningsHeld = warnings.length;
    this.shell?.onTimelineWarnings?.(warnings);
  }

  /** The row of the current page an error was recorded as, or null */
  errorRowId(t: number, message: string): string | null {
    const { items } = this;
    // A template reads this: it follows the list, not each of its thousands of rows
    if (!items.length) return null;
    return ProxyObservable.unwrap(items).find(({ row, page }) => page === this.page && row.layer === 'errors' && row.t === t && row.title === message)?.row.id ?? null;
  }

  private evict(): void {
    const overflow = this.items.length - this.bufferSize;
    if (overflow <= 0) return;
    const removed = this.items.splice(0, overflow);
    this.dropped += overflow;
    if (this.selected && removed.includes(this.selected)) this.selectedDropped = true;
    this.announcer.announceThrottled(`${plural(overflow, 'event')} dropped`);
  }

  private scrollToTop(): void {
    if (this.list) this.list.scrollTop = 0;
    this.updateView();
  }

  private readonly onResize = (): void => {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.updateView();
    });
  };

  // the sticky header sits above the rows inside the scrolling list; the new-rows bar has no height
  private rowsOffset(): number {
    return this.header?.offsetHeight ?? 0;
  }

  private updateView(): void {
    const list = this.list;
    if (!list) return;
    const measured = this.rowsWindow?.querySelector<HTMLElement>('.timeline-row')?.offsetHeight;
    if (measured) this.rowHeight = measured;
    this.viewTop = list.scrollTop - this.rowsOffset();
    this.viewHeight = list.clientHeight;
  }

  /** Scrolls a row of a long list into the rendered window; a short list leaves that to focus() */
  private scrollToItem(id: string, block: 'nearest' | 'center'): void {
    const list = this.list;
    const at = this.visibleItems.findIndex((item) => item.key === id);
    if (!list || !this.virtual || at < 0) return;
    scrollRowIntoView(list, at, this.rowHeight, this.rowsOffset(), block);
    this.updateView();
  }

  private get atTop(): boolean {
    return !this.list || this.list.scrollTop <= ROW_PX;
  }

  onListScroll(): void {
    if (this.list && this.atTop) this.newCount = 0;
    this.onResize();
  }

  onListFocus(event: FocusEvent): void {
    const id = this.tabStopId;
    if (event.target === event.currentTarget && id) this.focusRow(id);
  }

  jumpToNewest(): void {
    this.newCount = 0;
    this.scrollToTop();
  }

  select(item: TimelineItem, held = false): void {
    if (this.selected !== item) this.componentDetached = false;
    this.selected = item;
    this.selectedDropped = false;
    this.revealNote = null;
    this.focusId = item.key;
    this.loads.run(() => {
      void this.checkComponent(item);
      void this.checkMethod(item);
    }, held);
  }

  private async checkComponent(item: TimelineItem): Promise<void> {
    const id = item.row.componentId;
    if (!id || this.isOfOldPage(item)) return;
    const gone = await componentGone(this.debugHost, id);
    if (this.selected === item) this.componentDetached = gone;
  }

  private async checkMethod(item: TimelineItem): Promise<void> {
    const method = this.loaded || this.isOfOldPage(item) ? null : this.calledBy(item);
    if (!method) return;
    const found = await this.debugHost.hasMethod(method.componentId, method.member);
    if (this.selected === item) this.foundMethod = found ? this.methodKey(item, method) : '';
  }

  toggleSection(name: string): void {
    this.expanded[name] = !this.expanded[name];
  }

  goToComponent(item: TimelineItem | null = this.selected): void {
    const id = item?.row.componentId;
    if (id && !this.isOfOldPage(item!) && !(item === this.selected && this.componentDetached)) this.shell?.selectComponent(id);
  }

  // Filter

  filterTextChanged(): void {
    this.typing.run(this.filterText);
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('timeline'), String(this.regex));
  }

  clearFilter(): void {
    this.showAll();
    this.filterInput?.focus();
  }

  private showAll(): void {
    this.filterText = '';
    this.filter = '';
  }

  onKeydown(event: KeyboardEvent): boolean {
    if (this.detail?.contains(event.target as Node)) return detailKeydown(event, () => this.selected && this.focusRow(this.selected.key));
    if (this.list?.contains(event.target as Node) && !this.header?.contains(event.target as Node)) return this.onListKey(event, event.ctrlKey || event.metaKey);
    return true;
  }

  focusList(first: boolean): void {
    const id = first ? this.visibleItems[0]?.key : this.tabStopId;
    if (id) this.focusRow(id);
  }

  /** The Store chip has no key, so 6 stays with Plugins */
  private get numberedLayers(): PanelTimelineLayer[] {
    return this.shownLayers.filter((layer) => layer !== 'store');
  }

  private onListKey(event: KeyboardEvent, mod: boolean): boolean {
    const visible = this.visibleItems;
    const index = visible.findIndex((item) => item.key === this.tabStopId);
    const current = visible[index];
    const used = !listKeydown(event, {
      list: this.list,
      count: visible.length,
      at: index,
      select: (at, held) => {
        this.select(visible[at], held);
        this.focusRow(visible[at].key);
      },
      detail: () => this.detail,
      open: () => this.goToComponent(current),
    });
    if (used) return false;
    if (mod && event.key.toLowerCase() === 'c' && current) {
      void writeClipboard([current.time, current.layerLabel, current.row.title, current.component].join('\t'), 'the row').then((failure) => this.announcer.announce(failure ?? 'Copied the row'));
    } else if (!mod && !event.altKey && /^[1-6]$/.test(event.key) && Number(event.key) <= this.numberedLayers.length) this.toggleLayer(this.numberedLayers[Number(event.key) - 1]);
    else return true;
    event.preventDefault();
    return false;
  }

  private focusRow(id: string, block: 'nearest' | 'center' = 'nearest'): void {
    this.focusId = id;
    this.scrollToItem(id, block);
    // scrollToItem placed a far row already; its window renders on the next task
    const options = { preventScroll: this.virtual };
    queueTask(() => document.getElementById(`timeline-row-${id}`)?.focus(options));
  }
}
