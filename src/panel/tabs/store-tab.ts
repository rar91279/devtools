import { computed, observable, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { causeElement, causeParent, causePrefix, originBodyShown, originView, type OriginView } from './origin-note';
import { formatTimestamp, formatValue } from '../../sidebar/format';
import { formatNumber, formatSize, plural } from '../../shared/notation';
import { HIDDEN, stringifyHidden } from '../../shared/hide-secrets';
import { diffStates, statePath, type StateChange } from '../../shared/state-diff';
import { FIND_LIMIT, actionLabel, actionPayload, expandedPaths, findInState, stateSize, storeActionTest, toProperties, type StateSize } from '../../sidebar/store-format';
import { matchesText, type StatusItem } from '../status';
import { downloadJson } from '../download';
import { MAX_PROFILE_BYTES, TOO_LARGE as FILE_TOO_LARGE } from '../profile-file';
import { storeRowId } from '../store-rows';
import { TableColumns } from '../table-columns';
import { VIRTUAL_MIN_ROWS, scrollRowIntoView, sliceWindow, type RowWindow } from '../../sidebar/virtual-window';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from './navigation-retry';
import { PREF_STORE_KEEP_ON_RELOAD, parseBoolean, parseStorePins, readHidePattern, readPref, storePinKey, writePref, type StorePins } from '../../sidebar/preferences';
import { INVALID_REGEX, regexPrefKey, textMatcher, type TextMatcher } from '../../sidebar/text-match';
import { detailKeydown, listKeydown } from '../../sidebar/list-keys';
import type { SearchRow } from '../../sidebar/components/search-row';
import { TypingPause } from '../../sidebar/typing-pause';
import {
  ConsoleLogTarget,
  ConsolePathSegment,
  HookEvent,
  PANEL_VISIBILITY_EVENT,
  PanelVisibilityDetail,
  Property,
  StoreActionRecord,
  StoreCommandResult,
  StoreSnapshot,
  SourceSite,
  isHookCallError,
} from '../../shared/types';
import { clearTitle, couldNot, noMatch } from '../../shared/sentences';
import { frameKey } from '../../shared/frame-key';
import { writeClipboard } from '../../sidebar/clipboard';

export const LOADING_DELAY_MS = 300;
// Same as the hook's SNAPSHOT_TAIL: older rows read their state from the page when selected
const STATE_TAIL = 50;
const TIME_TRAVEL_OFF = 'Time travel is off: this store does not keep past states.';
const ROW_HEIGHT = 20;
const BRANCH_TEXT = 'Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path.';
const CHANGES_UNAVAILABLE = 'Changes unavailable: the previous state was not kept.';
const TOO_LARGE = 'Too large to compare (over 1 MB).';
const STATE_DROPPED = 'State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first.';
const EARLIER = 'From before the reload';
export const DISPATCHED_BY_FRAMEWORK = 'a template binding or other framework code';
const HIDDEN_VALUES = `Some values were hidden when this was saved. Replace ${HIDDEN} first.`;
const ACTION_GONE = 'The Store log no longer has this action.';
const BOTH_STATES_NOT_KEPT = 'The state before or after this action was not kept';
const SIGNS: Record<StateChange['kind'], string> = { added: '+', removed: '−', changed: '~' };

export interface StoreShell {
  status: { version: number | null; hasPreHook: boolean };
  activeTab?: string;
  settingsOpen?: boolean;
  timelineBufferSize: number;
  reloadPage(): void;
  onStoreActions(listener: (events: HookEvent<StoreActionRecord>[], dropped: number) => void): () => void;
  onPageNavigated(listener: () => void): () => void;
  timelineTab?: { hasRowNear(t: number): boolean } | null;
  selectComponent?(componentId: string): void;
  showTimelineRow?(rowId: string, t: number, pagesAgo?: number): void;
  recordOrigins?: boolean;
  openSettings?(fieldId: string): void;
  applySetting?(key: 'recordOrigins', value: boolean): void;
  storeTab?: StoreTab | null;
}

export interface LogRow {
  key: string;
  isOption: boolean;
  /** A "Page reloaded at" row between two pages' actions */
  divider: boolean;
  /** The page the row's action ran on: earlier pages are read only */
  page: number;
  index: number;
  /** 1-based place among the option rows, 0 for a note */
  position: number;
  label: string;
  time: string;
  /** The bare count; the row's name says "N changes" */
  changes: string;
  changesWord: string;
  changesTitle: string;
  /** The pinned path's value after this action */
  pinned: string;
  /** The first record of its page, kept through every filter as the base of each diff */
}

export interface ChangeRow {
  key: string;
  sign: string;
  kind: string;
  path: string;
  text: string;
}

/** Below this a state saves, exports and travels at once, so its size says nothing */
const LARGE_STATE = 100_000;

function changeRow(change: StateChange, i: number): ChangeRow {
  const text =
    change.kind === 'changed' ? `${formatValue(change.before)} → ${formatValue(change.after)}` : formatValue(change.kind === 'added' ? change.after : change.before);
  return { key: `${i}-${change.path}`, sign: SIGNS[change.kind], kind: change.kind, path: change.path || '(state)', text };
}

export interface RowMark {
  name: string;
  className: string;
  current: boolean;
  /** The visible "current" label: only after a jump, when the current row is not the newest */
  marker: boolean;
  selected: boolean;
  title: string;
}

interface Note {
  before: number;
  text: string;
}

/** A page's log kept by Preserve log, shown above a divider with the time it was left */
interface EarlierPage {
  page: number;
  at: number;
  records: StoreActionRecord[];
  notes: Note[];
}

/** Notes arrive in index order, so the ones before the first kept record lead the list */
function dropNotesBefore(notes: Note[], index = Infinity): void {
  const kept = notes.findIndex((note) => note.before >= index);
  notes.splice(0, kept < 0 ? notes.length : kept);
}

const noteRow = (key: string, label: string, page: number, divider = false): LogRow =>
  ({ key, isOption: false, divider, page, index: -1, position: 0, label, time: '', changes: '', changesWord: '', changesTitle: '', pinned: '' });

function editorKey(event: KeyboardEvent, submit: () => Promise<void>, close: () => void): boolean {
  if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void submit();
  else if (event.key === 'Escape') close();
  else return true;
  event.preventDefault();
  event.stopPropagation();
  return false;
}

function holdsHidden(json: string): boolean {
  if (!json.includes(`"${HIDDEN}"`)) return false;
  let found = false;
  try {
    JSON.parse(json, (_key, value: unknown) => {
      found ||= value === HIDDEN;
      return value;
    });
  } catch {
    return false;
  }
  return found;
}

const hasState = (record: StoreActionRecord | undefined): boolean => !!record && 'state' in record;
const kept = (record: StoreActionRecord | undefined): boolean => hasState(record) || !!record?.stateOmitted;

export class StoreTab {
  shell: StoreShell | null = null;
  snapshot: StoreSnapshot | null = null;
  storeName: string | null = null;
  /** The store watched before a reload, asked for until the new page answers with a store */
  private wantedStore: string | null = null;
  records: StoreActionRecord[] = [];
  notes: Note[] = [];
  earlier: EarlierPage[] = [];
  /** Counts page loads; rows and selection carry it, so index 3 before and after a reload stay apart */
  page = 0;
  keepOnReload = readPref(PREF_STORE_KEEP_ON_RELOAD, parseBoolean, false);
  currentIndex = 0;
  selectedIndex = 0;
  selectedPage = 0;
  stateProperties: Property[] = [];
  stateNotKept = false;
  copyAsTestDisabled = true;
  paused = false;
  payloadOpen = true;
  originOpen = true;
  originsTurnedOn = false;
  changesOpen = true;
  changeRows: ChangeRow[] = [];
  changesNote = '';
  error: string | null = null;
  commandError: string | null = null;
  commandDetail = '';
  loadingShown = false;
  pending = false;
  busy = false;
  dispatchOpen = false;
  dispatchText = '';
  dispatchActionName = '';
  dispatchError: string | null = null;
  importOpen = false;
  importText = '';
  importError: string | null = null;
  filterText = '';
  @observable findText = '';
  findNote = '';
  findRow: SearchRow | null = null;
  findCount = '';
  findMisses = false;
  findQuery = '';
  /** The selected state's size; a field, set on select like showFind */
  stateSize: StateSize | null = null;
  regex = readPref(regexPrefKey('store'), parseBoolean, false);
  /** The pane's scroll position above the log, its height and the row height: the inputs of the rendered window */
  viewTop = 0;
  viewHeight = 0;
  rowHeight = ROW_HEIGHT;
  readonly columns = new TableColumns('store', 'action', [
    { id: 'index', label: '#' },
    { id: 'action', label: 'Action' },
    { id: 'changes', label: 'Changes' },
    { id: 'time', label: 'Time' },
  ]);

  log: HTMLElement | null = null;
  @observable pane: HTMLElement | null = null;
  dispatchInput: HTMLTextAreaElement | null = null;
  filterInput: HTMLInputElement | null = null;
  importInput: HTMLTextAreaElement | null = null;
  fileInput: HTMLInputElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private readonly expanded = new Set<string>();
  private readonly sizes = new WeakMap<StoreActionRecord, StateSize>();
  // toLocaleTimeString is the costliest part of a row; a 5000-row log rebuilds its rows on every filter keystroke
  private readonly timeTexts = new WeakMap<StoreActionRecord, string>();
  showFind = false;
  private readonly fetched = new Map<string, Promise<void>>();
  private visible = true;
  /** The shell says when another tab or Settings is shown */
  private active = true;
  private retry: (() => Promise<void>) | null = null;
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  private stopEvents: (() => void) | null = null;
  private stopNavigation: (() => void) | null = null;
  private retriesLeft = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  statePane: HTMLElement | null = null;
  readonly finding = new TypingPause((text) => this.applyFind(text));
  /** The inspected page's origin, for the kept pins; undefined until read, null when the address cannot be read */
  private pinOrigin: string | null | undefined = undefined;
  private pinSynced = false;
  private resizeObserver: ResizeObserver | null = null;
  private readonly onVisibility = (event: Event) =>
    this.setVisible((event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false);

  activate(shell: StoreShell): void {
    this.shell = shell;
    shell.storeTab = this;
    this.active = (shell.activeTab ?? 'store') === 'store' && !shell.settingsOpen;
  }

  onTabActive(active: boolean): void {
    this.active = active;
  }

  attaching(): void {
    this.stopEvents = this.shell?.onStoreActions((events) => this.onActions(events)) ?? null;
    this.stopNavigation = this.shell?.onPageNavigated(() => this.onPageNavigated()) ?? null;
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    void this.refresh();
  }

  detaching(): void {
    if (this.shell?.storeTab === this) this.shell.storeTab = null;
    this.stopEvents?.();
    this.stopEvents = null;
    this.stopNavigation?.();
    this.stopNavigation = null;
    this.clearRetry();
    this.finding.cancel();
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    this.clearLoadingTimer();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  // The scrolling pane exists only while a store is shown
  paneChanged(pane: HTMLElement | null): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = pane && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => this.updateView()) : null;
    if (pane) this.resizeObserver?.observe(pane);
    this.updateView();
  }

  updateView(): void {
    const { pane, log } = this;
    if (!pane || !log) return;
    const measured = log.querySelector<HTMLElement>('.store-row')?.offsetHeight;
    if (measured) this.rowHeight = measured;
    this.viewTop = pane.scrollTop - log.offsetTop;
    this.viewHeight = pane.clientHeight;
  }

  // Derived view state

  get noStore(): boolean {
    return this.snapshot?.status === 'none';
  }

  get noStoreHint(): string {
    return this.shell?.status.version === 1
      ? 'This page does not use aurelia-store. Register the aurelia-store plugin to see its state and actions here.'
      : 'This page does not use @aurelia/state. Register StateDefaultConfiguration to see its state and actions here.';
  }

  get isReady(): boolean {
    return this.snapshot?.status === 'ok';
  }

  get showFirstError(): boolean {
    return !this.snapshot && !!this.error;
  }

  get storeNames(): string[] {
    return this.snapshot?.stores.map((store) => store.name) ?? [];
  }

  get multipleStores(): boolean {
    return this.storeNames.length > 1;
  }

  get logLabel(): string {
    return `Actions for store ${this.storeName ?? ''}`;
  }

  get timeTravel(): boolean {
    return !!this.snapshot?.timeTravel;
  }

  // Without the document_start scripts the page posts actions to no content script and has no Redux DevTools shim
  get needsReload(): boolean {
    return this.isReady && this.shell?.status.hasPreHook === false;
  }

  get showTimeTravelNote(): boolean {
    return this.isReady && !this.timeTravel && !this.needsReload;
  }

  reloadPage(): void {
    this.shell?.reloadPage();
  }

  get clearTitle(): string {
    return clearTitle(!this.noActions, 'Clear action log');
  }

  get noActions(): boolean {
    return this.records.length === 1 && !this.earlier.length;
  }

  setKeepOnReload(on: boolean): void {
    this.keepOnReload = on;
    writePref(PREF_STORE_KEEP_ON_RELOAD, String(on));
  }

  get selectedIsEarlier(): boolean {
    return this.selectedPage !== this.page;
  }

  get matcher(): TextMatcher {
    return textMatcher(this.filterText, this.regex);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : '';
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('store'), String(this.regex));
  }

  // Explicit deps: records and notes are read raw (.length sees the in-place push and trim), so no record gets an observer
  @computed({ deps: ['records', 'records.length', 'notes', 'notes.length', 'earlier', 'earlier.length', 'page', 'storeName', 'filterText', 'regex'] })
  get rows(): LogRow[] {
    const rows: LogRow[] = [];
    for (const earlier of this.earlier) {
      this.pageRows(rows, earlier.page, earlier.records, earlier.notes);
      rows.push(noteRow(`divider-${earlier.page}`, `Page reloaded at ${formatTimestamp(earlier.at).slice(0, 8)}`, earlier.page, true));
    }
    this.pageRows(rows, this.page, this.records, this.notes);
    rows.reverse();
    let position = 0;
    for (const row of rows) if (row.isOption) row.position = ++position;
    return rows;
  }

  private pageRows(rows: LogRow[], page: number, records: StoreActionRecord[], notes: Note[]): void {
    const matcher = this.matcher;
    const filtering = !!this.filterText.trim() && !matcher.invalid;
    for (const record of records) {
      // the store picker shows one store; a kept page may hold rows of another
      if (record.store !== this.storeName && page !== this.page) continue;
      if (filtering && !matcher.test(actionLabel(record.action))) continue;
      for (const note of filtering ? [] : notes) {
        if (note.before === record.index) rows.push(noteRow(`note-${page}-${note.before}-${note.text}`, note.text, page));
      }
      rows.push({
        key: `row-${page}-${record.store}-${record.index}-${record.t}`,
        isOption: true,
        divider: false,
        page,
        index: record.index,
        position: 0,
        label: actionLabel(record.action),
        time: this.timeOf(record),
        changes: record.changes ? formatNumber(record.changes) : '',
        changesWord: record.changes ? plural(record.changes, 'change') : '',
        changesTitle: record.changes ? `${plural(record.changes, 'state path')} changed` : '',
        pinned: record.pinned === null ? 'not kept' : record.pinned ?? '',
      });
    }
  }

  @computed({ deps: ['rows'] })
  get optionCount(): number {
    let count = 0;
    for (const row of this.rows) if (row.isOption) count++;
    return count;
  }

  readonly statusRefresh = { things: 'store state', run: () => this.refresh() };

  get matchText(): string {
    if (!this.filterText.trim() || this.matcher.invalid) return '';
    return matchesText(this.optionCount);
  }

  /** This page's action count, the actions kept from before a reload, and the selected state's size once it is large enough to slow things down */
  get statusItems(): StatusItem[] {
    const items: StatusItem[] = [plural(Math.max(0, this.records.length - 1), 'action')];
    const before = this.earlier.reduce((n, page) => n + Math.max(0, page.records.length - 1), 0);
    if (before) items.push(`${plural(before, 'action')} before reload`);
    const size = this.stateSize;
    if (size && size.bytes >= LARGE_STATE) items.push({ text: `State ${formatSize(size.bytes)}`, title: size.largest && `Largest: ${size.largest}` });
    return items;
  }

  get noActionMatches(): boolean {
    return !!this.filterText.trim() && !this.matcher.invalid && !this.noActions && !this.optionCount;
  }

  get noActionMatchText(): string {
    return noMatch('actions', this.filterText.trim());
  }

  clearFilter(): void {
    this.filterText = '';
    this.filterInput?.focus();
  }

  get virtual(): boolean {
    return this.rows.length > VIRTUAL_MIN_ROWS;
  }

  /** Above VIRTUAL_MIN_ROWS only the rows in view plus an overscan are rendered */
  @computed({ deps: ['rows', 'viewTop', 'viewHeight', 'rowHeight'] })
  get rendered(): RowWindow<LogRow> {
    return sliceWindow(this.rows, this.viewTop, this.viewHeight, this.rowHeight);
  }

  get windowTop(): number {
    return this.rendered.start * this.rowHeight;
  }

  get totalHeight(): number {
    return this.rows.length * this.rowHeight;
  }

  /** The list holds the tab stop while the selected row is scrolled out of the window */
  get listTabIndex(): number | null {
    const { selectedIndex, selectedPage } = this;
    return this.virtual && !this.rendered.items.some((row) => row.isOption && row.index === selectedIndex && row.page === selectedPage) ? 0 : null;
  }

  // A keyed repeat keeps a row's first item, so everything that follows selection or the current index lives here
  // Keyed by row key: the same index can stand on two pages
  @computed({ deps: ['rendered', 'currentIndex', 'selectedIndex', 'selectedPage', 'page', 'pinText', 'records.length'] })
  get marks(): Record<string, RowMark> {
    const marks: Record<string, RowMark> = {};
    const pin = this.pinText;
    const newest = this.records.at(-1)?.index;
    for (const row of this.rendered.items) {
      if (!row.isOption) continue;
      const earlier = row.page !== this.page;
      const current = !earlier && row.index === this.currentIndex;
      const after = !earlier && row.index > this.currentIndex;
      const selected = row.page === this.selectedPage && row.index === this.selectedIndex;
      const suffix = earlier ? ', from before the reload' : current ? ', current state' : after ? ', after current state' : '';
      marks[row.key] = {
        name: `#${row.index} ${row.label}${row.changesWord ? `, ${row.changesWord}` : ''}${row.pinned ? `, ${pin} ${row.pinned}` : ''}, ${row.time.slice(0, 8)}${suffix}`,
        className: `${selected ? 'selected' : ''} ${after ? 'after' : ''} ${current ? 'current' : ''} ${earlier ? 'earlier' : ''}`,
        current,
        marker: current && row.index !== newest,
        selected,
        title: earlier ? EARLIER : '',
      };
    }
    return marks;
  }

  @computed({ deps: ['records', 'records.length', 'earlier', 'earlier.length', 'page', 'selectedIndex', 'selectedPage'], flush: 'sync' })
  get selected(): StoreActionRecord | undefined {
    return this.recordsOf(this.selectedPage).find((record) => record.index === this.selectedIndex);
  }

  private recordsOf(page: number): StoreActionRecord[] {
    return page === this.page ? this.records : this.earlier.find((earlier) => earlier.page === page)?.records ?? [];
  }

  get selectedLabel(): string {
    return this.selected ? actionLabel(this.selected.action) : '';
  }

  get paneTitle(): string {
    if (this.selected && this.selectedIsEarlier) return `State after #${this.selectedIndex} ${this.selectedLabel}, before the reload`;
    return !this.selected || this.selectedIndex === this.currentIndex ? 'Current state' : `State after #${this.selectedIndex} ${this.selectedLabel}`;
  }

  get stateLogTarget(): ConsoleLogTarget | null {
    if (!this.storeName || this.selectedIsEarlier) return null;
    const past = !!this.selected && this.selectedIndex !== this.currentIndex;
    return past ? { kind: 'store', name: this.storeName, index: this.selectedIndex } : { kind: 'store', name: this.storeName };
  }

  get stateLogLabel(): string {
    return `Store ${this.storeName ?? ''} › `;
  }

  get showPayload(): boolean {
    return (this.showOrigin || this.selectedLabel.startsWith('@edit ')) && this.payloadProperties.length > 0;
  }

  get showOrigin(): boolean {
    return !!this.selected && !this.selectedLabel.startsWith('@');
  }

  get stateEditable(): boolean {
    return this.timeTravel && !this.selectedIsEarlier && this.selectedIndex === this.currentIndex && !!this.selected && !this.selected.tooLarge;
  }

  get stateReadOnlyTitle(): string {
    if (this.selectedIsEarlier) return EARLIER;
    return this.timeTravel && this.selectedIndex !== this.currentIndex ? 'Jump to this row to edit its state.' : '';
  }

  readonly frameworkText = DISPATCHED_BY_FRAMEWORK;

  readonly editState = async (segments: ConsolePathSegment[], value: unknown): Promise<StoreCommandResult> => {
    const path = segments.filter((key): key is string | number => typeof key !== 'object');
    if (path.length !== segments.length) return { error: 'This value cannot be changed here' };
    const result = await this.debugHost.storeEditState(this.storeName!, path, value);
    if (isHookCallError(result)) return result;
    this.announcer.announce(`Page state changed: ${statePath(path)}`);
    await this.refresh(false);
    this.select(this.currentIndex);
    return result;
  };

  get showChanges(): boolean {
    return this.selected?.prev !== undefined;
  }

  get payloadProperties(): Property[] {
    return toProperties(actionPayload(this.selected?.action));
  }

  get payloadLogLabel(): string {
    return `${this.selectedLabel} payload`;
  }

  get origin(): OriginView {
    return originView(this.selected ?? {}, this.debugHost.sites, !!this.shell?.recordOrigins, 'store', this.originsTurnedOn);
  }

  get originExpanded(): boolean {
    return originBodyShown(this.origin, this.originOpen);
  }

  toggleOrigin(): void {
    this.originOpen = !this.originOpen;
  }

  /** Turns the recording of origins on from the section that lacked a stack */
  recordOrigins(): void {
    this.originsTurnedOn = true;
    this.shell?.applySetting?.('recordOrigins', true);
  }

  async openSite(site: SourceSite): Promise<void> {
    this.announcer.announce((await this.debugHost.openSourceSite(site)).message);
  }

  async openSiteInEditor(site: SourceSite): Promise<void> {
    await this.editor.open({ kind: 'site', site });
  }

  get isInitial(): boolean {
    return this.selectedLabel === '@init';
  }

  get showTimelineLabel(): string {
    return `Show in Timeline: ${this.selectedLabel}`;
  }

  get showTimelineButton(): boolean {
    const record = this.selected;
    return !!record && !this.isInitial && !this.selectedIsEarlier && !!this.shell?.timelineTab?.hasRowNear(record.t);
  }

  showInTimeline(): void {
    const record = this.selected;
    if (record && !this.isInitial) this.shell?.showTimelineRow?.(storeRowId(record), record.t);
  }

  get causePrefix(): string {
    return causePrefix(this.selected?.cause);
  }

  get causeElement(): string {
    return causeElement(this.selected?.cause);
  }

  get causeParentText(): string {
    return causeParent(this.selected?.cause);
  }

  readonly selectComponent = (componentId: string): void => this.shell?.selectComponent?.(frameKey(componentId, this.debugHost.frameURL));

  showCause(): void {
    const record = this.selected;
    if (record?.cause?.rowId) this.shell?.showTimelineRow?.(record.cause.rowId, record.t, this.page - this.selectedPage);
  }

  get showJump(): boolean {
    return !!this.selected && (this.selectedIsEarlier || this.selectedIndex !== this.currentIndex);
  }

  get stateNotKeptText(): string {
    if (this.selectedIsEarlier) return 'State not kept (page reloaded)';
    return this.selected?.stateDropped ? STATE_DROPPED : 'This store does not keep the state of past actions.';
  }

  get jumpDisabled(): boolean {
    return this.busy || !this.timeTravel || this.stateNotKept || this.selectedIsEarlier;
  }

  get jumpTitle(): string {
    if (this.selectedIsEarlier) return EARLIER;
    if (!this.timeTravel) return TIME_TRAVEL_OFF;
    return this.stateNotKept ? 'The state after this action was not kept' : 'Jump to state (Alt+Enter in the list)';
  }

  get dimClass(): string {
    return this.pending || this.busy ? 'store-dim' : '';
  }

  // Snapshot

  async refresh(announce = true): Promise<void> {
    if (!this.visible) return;
    this.clearRetry();
    this.pending = true;
    if (!this.snapshot && !this.loadingTimer) this.loadingTimer = setTimeout(() => (this.loadingShown = true), LOADING_DELAY_MS);
    let result = await this.debugHost.getStoreSnapshot(this.wantedStore ?? this.storeName ?? undefined);
    let stillWanted = false;
    if (this.wantedStore && isHookCallError(result)) {
      // the page may register the watched store after its default one; it is gone only once the retries run out
      const wanted = this.wantedStore;
      const fallback = await this.debugHost.getStoreSnapshot();
      // the first read can fail on the old page's context while the new page already lists the store
      if (!isHookCallError(fallback) && fallback.stores.some((store) => store.name === wanted)) result = await this.debugHost.getStoreSnapshot(wanted);
      else if (!isHookCallError(fallback) && fallback.status === 'ok') {
        stillWanted = this.retriesLeft > 0;
        if (!stillWanted) this.wantedStore = null;
        result = fallback;
      }
    }
    if (this.retriesLeft > 0 && (stillWanted || isHookCallError(result) || result.status !== 'ok')) {
      this.retriesLeft--;
      this.retryTimer = setTimeout(() => void this.refresh(announce), NAVIGATION_RETRY_MS);
      if (isHookCallError(result)) return;
    } else {
      this.retriesLeft = 0;
    }
    this.pending = false;
    this.clearLoadingTimer();
    this.loadingShown = false;
    if (isHookCallError(result)) {
      this.error = result.error;
      return;
    }
    this.error = null;
    this.apply(result);
    if (result.status === 'ok' && !this.pinSynced && (await this.syncPin(result))) {
      // one re-read: a page that does not take the pin must not start a loop
      this.pinSynced = true;
      try {
        return await this.refresh(announce);
      } finally {
        this.pinSynced = false;
      }
    }
    // Closing DevTools turns the page's log off; reopening resumes it unless the user paused
    if (result.status === 'ok') void this.debugHost.configureStoreLog({ recording: !this.paused });
    if (announce && this.active && result.status === 'ok') this.announcer.announce(plural(this.records.length - 1, 'action'));
  }

  async selectStore(name: string): Promise<void> {
    if (name === this.storeName) return;
    this.storeName = name;
    this.wantedStore = null;
    this.records = [];
    this.fetched.clear();
    await this.refresh();
  }

  private apply(snapshot: StoreSnapshot): void {
    const keep = !this.selectedIsEarlier && this.records.some((record) => record.index === this.selectedIndex) && snapshot.actions.some((record) => record.index === this.selectedIndex);
    this.snapshot = snapshot;
    this.storeName = snapshot.store ?? null;
    if (this.storeName === this.wantedStore) this.wantedStore = null;
    this.records = snapshot.actions.slice();
    this.notes = [];
    this.fetched.clear();
    this.currentIndex = snapshot.currentIndex;
    this.trim();
    if (this.selectedIsEarlier && this.selected) this.select(this.selectedIndex, this.selectedPage);
    else this.select(keep ? this.selectedIndex : snapshot.currentIndex);
  }

  // The new page has neither the store middleware (attached by the first snapshot) nor, at first, the hook or the app
  private onPageNavigated(): void {
    if (this.keepOnReload && this.records.length) this.earlier.push({ page: this.page, at: Date.now(), records: this.records, notes: this.notes });
    else if (this.earlier.length) this.earlier = [];
    this.selectedPage = ++this.page;
    this.pinOrigin = undefined;
    this.snapshot = null;
    this.wantedStore = this.storeName ?? this.wantedStore;
    this.storeName = null;
    this.records = [];
    this.notes = [];
    this.fetched.clear();
    this.error = null;
    this.commandError = null;
    this.paused = false;
    this.retriesLeft = NAVIGATION_RETRIES;
    this.dropOldStates();
    void this.refresh(false);
  }

  private clearRetry(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  private setVisible(visible: boolean): void {
    this.visible = visible;
    if (visible) void this.refresh();
  }

  private clearLoadingTimer(): void {
    if (this.loadingTimer) clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
  }

  // Live rows

  private onActions(events: HookEvent<StoreActionRecord>[]): void {
    const firstKey = this.virtual ? this.rows[0]?.key : undefined;
    for (const { payload } of events) {
      if (payload.store !== this.storeName || !this.records.length) continue;
      const last = this.records[this.records.length - 1];
      const missing = payload.index - last.index - 1;
      if (missing > 0) this.notes.push({ before: payload.index, text: `${missing} actions not recorded` });
      if (this.currentIndex !== last.index) this.notes.push({ before: payload.index, text: BRANCH_TEXT });
      const followHead = !this.selectedIsEarlier && this.selectedIndex === this.currentIndex;
      this.records.push(payload);
      this.currentIndex = payload.index;
      this.trim();
      if (followHead || this.selectionTrimmed) this.select(payload.index);
    }
    this.dropOldStates();
    this.keepPlace(firstKey);
  }

  // A long log has no rows for the browser's scroll anchoring to hold on to, so the pane moves down by the rows added above
  private keepPlace(firstKey: string | undefined): void {
    const pane = this.pane;
    if (!firstKey || !pane || pane.scrollTop <= 0) return;
    // in a task: the rows are rebuilt and the spacer has grown, or the browser would clamp the new position
    queueTask(() => {
      const added = this.rows.findIndex((row) => row.key === firstKey);
      if (added <= 0) return;
      pane.scrollTop += added * this.rowHeight;
      this.updateView();
    });
  }


  private get selectionTrimmed(): boolean {
    return this.selectedIsEarlier && !this.recordsOf(this.selectedPage).some((record) => record.index === this.selectedIndex);
  }

  /** The last STATE_TAIL rows across the kept pages and the current one keep their states, plus the selected, its previous, the current and @init */
  private dropOldStates(): void {
    let tail = STATE_TAIL;
    const pages = [...this.earlier, { page: this.page, records: this.records }];
    for (let p = pages.length - 1; p >= 0; p--) {
      const { page, records } = pages[p];
      const current = page === this.page;
      const keep = page === this.selectedPage ? [this.selectedIndex, this.selected?.prev] : [];
      if (current) keep.push(this.currentIndex);
      for (let i = records.length - 1; i >= (current ? 1 : 0); i--) {
        if (tail > 0) {
          tail--;
          continue;
        }
        const record = records[i];
        if (!hasState(record) || keep.includes(record.index)) continue;
        delete record.state;
        record.stateOmitted = true;
        this.fetched.delete(`${page}:${record.index}`);
      }
    }
  }

  /** Kept pages and their dividers count toward the buffer and go first, oldest rows first */
  private trim(): void {
    let overflow = this.earlier.reduce((total, earlier) => total + earlier.records.length + 1, this.records.length) - (this.shell?.timelineBufferSize ?? 500);
    while (overflow > 0 && this.earlier.length) {
      const oldest = this.earlier[0];
      const drop = Math.min(overflow, oldest.records.length);
      oldest.records.splice(0, drop);
      dropNotesBefore(oldest.notes, oldest.records[0]?.index);
      overflow -= drop;
      if (!oldest.records.length) {
        this.earlier.shift();
        overflow--;
      }
    }
    if (overflow <= 0) return;
    this.records.splice(1, overflow);
    dropNotesBefore(this.notes, this.records[1]?.index);
  }

  // Pinned path

  get pinText(): string {
    const pin = this.snapshot?.pin;
    return pin ? statePath(pin) : '';
  }

  readonly pinRow = (path: Array<string | number>): void => void this.setPin(path);

  unpin(): void {
    void this.setPin(null);
  }

  private storedPins(): StorePins {
    return this.pinOrigin ? readPref(storePinKey(this.pinOrigin), parseStorePins, {}) : {};
  }

  private async setPin(path: Array<string | number> | null): Promise<void> {
    const name = this.storeName;
    if (!name) return;
    if (this.pinOrigin) {
      const pins = this.storedPins();
      if (path) pins[name] = path;
      else delete pins[name];
      writePref(storePinKey(this.pinOrigin), JSON.stringify(pins));
    }
    const result = await this.debugHost.storePin(name, path);
    if (isHookCallError(result)) {
      this.announcer.announce(couldNot(path ? 'pin' : 'unpin', result.error));
      return;
    }
    this.announcer.announce(path ? `Pinned ${statePath(path)} in the log` : 'Unpinned');
    await this.refresh(false);
  }

  /** Sets the page's pin to the one kept for this site and store; true when the snapshot must be read again */
  private async syncPin(snapshot: StoreSnapshot): Promise<boolean> {
    if (this.pinOrigin === undefined) {
      try {
        this.pinOrigin = new URL(await this.debugHost.getPageUrl()).origin;
      } catch {
        this.pinOrigin = null;
      }
    }
    const name = snapshot.store;
    if (!this.pinOrigin || !name) return false;
    const stored = this.storedPins()[name] ?? null;
    if (JSON.stringify(stored) === JSON.stringify(snapshot.pin ?? null)) return false;
    return !isHookCallError(await this.debugHost.storePin(name, stored));
  }

  // Selection and state

  /** Cross-tab entry point: selects an action of the page shown now */
  async showAction(store: string, index: number, t: number): Promise<void> {
    if (store !== this.storeName) await this.selectStore(store);
    const record = this.storeName === store && this.records.find((candidate) => candidate.index === index && candidate.t === t);
    if (!record) return this.announcer.announce(ACTION_GONE);
    if (!this.matcher.test(actionLabel(record.action))) this.filterText = '';
    this.select(index);
    // A task later than the panel's own, which unhides this tab first
    setTimeout(() => this.focusSelected());
  }

  select(index: number, page = this.page): void {
    if (!this.findQuery) expandedPaths(this.stateProperties, this.expanded);
    this.selectedIndex = index;
    this.selectedPage = page;
    this.commandError = null;
    const record = this.selected;
    // the page that held an earlier row's state is gone
    const earlier = this.selectedIsEarlier;
    this.stateNotKept = !!record && !hasState(record) && (earlier || !record.stateOmitted);
    if (record && !hasState(record) && record.stateOmitted && !earlier) void this.fetchState(record);
    // A field, not a getter: `'state' in record` is not observed, so a fetched state would leave the field hidden
    this.showFind = hasState(record);
    this.copyAsTestDisabled = earlier || !kept(record) || !kept(this.previousOf(record));
    this.stateSize = this.showFind ? this.sizeOf(record!) : null;
    this.showState();
    this.loadChanges(record);
  }

  private timeOf(record: StoreActionRecord): string {
    let text = this.timeTexts.get(record);
    if (text === undefined) this.timeTexts.set(record, (text = formatTimestamp(record.t)));
    return text;
  }

  private sizeOf(record: StoreActionRecord): StateSize {
    let size = this.sizes.get(record);
    if (size === undefined) this.sizes.set(record, (size = stateSize(record.state)));
    return size;
  }

  findTextChanged(): void {
    this.finding.run(this.findText);
  }

  focusState(first: boolean): void {
    this.statePane?.querySelector<HTMLElement>(`.store-state .property-row${first ? '' : '[tabindex="0"]'}`)?.focus();
  }

  // The expansion from before the first character is kept in `expanded` and comes back when the field is emptied
  private applyFind(query: string): void {
    if (!this.findQuery && query) expandedPaths(this.stateProperties, this.expanded);
    this.findQuery = query;
    this.showState();
  }

  private showState(): void {
    this.findNote = this.findCount = '';
    this.findMisses = false;
    if (!this.findQuery) {
      this.stateProperties = toProperties(this.selected?.state, this.expanded);
      return;
    }
    const found = findInState(this.selected?.state, this.findQuery, this.expanded);
    this.stateProperties = found.rows;
    this.findCount = found.capped ? `${FIND_LIMIT}+ matches` : matchesText(found.count);
    this.findMisses = !found.count;
    if (found.capped) this.findNote = `Showing the first ${FIND_LIMIT} matches.`;
    else if (this.findMisses) this.findNote = noMatch('keys or values', this.findQuery);
  }

  private loadChanges(record: StoreActionRecord | undefined): void {
    this.changeRows = [];
    this.changesNote = '';
    if (record?.prev === undefined) return;
    if (record.tooLarge) {
      this.changesNote = TOO_LARGE;
      return;
    }
    const from = this.previousOf(record);
    if (from && !hasState(from) && from.stateOmitted && !this.selectedIsEarlier) {
      void this.fetchState(from);
      return;
    }
    if (!from || !hasState(from)) {
      this.changesNote = CHANGES_UNAVAILABLE;
      return;
    }
    if (!hasState(record)) return;
    const { changes, total } = diffStates(from.state, record.state);
    this.changeRows = changes.map(changeRow);
    this.changesNote = total === 0 ? 'No state change' : total > changes.length ? `and ${formatNumber(total - changes.length)} more` : '';
  }

  private fetchState(record: StoreActionRecord): Promise<void> {
    const page = this.page;
    const key = `${page}:${record.index}`;
    let pending = this.fetched.get(key);
    if (!pending) {
      pending = this.debugHost.getStoreState(record.store, record.index).then((state: unknown) => {
        if (!isHookCallError(state)) record.state = state;
        else if (state.error === 'not-kept') record.stateDropped = true;
        delete record.stateOmitted;
        if (this.selectedPage === page && (this.selectedIndex === record.index || this.selected?.prev === record.index)) this.select(this.selectedIndex, page);
      });
      this.fetched.set(key, pending);
    }
    return pending;
  }

  toggleChanges(): void {
    this.changesOpen = !this.changesOpen;
  }

  togglePayload(): void {
    this.payloadOpen = !this.payloadOpen;
  }

  // Commands

  async jump(index = this.selectedIndex): Promise<void> {
    if (this.jumpDisabled || !this.storeName) return;
    const label = actionLabel(this.records.find((record) => record.index === index)?.action);
    await this.run(
      () => this.debugHost.storeJumpTo(this.storeName!, index),
      couldNot(`jump to #${index}`),
      `Page state set to #${index} ${label}`,
      () => this.jump(index)
    );
  }

  get isV1Store(): boolean {
    return this.snapshot?.stores.find((store) => store.name === this.storeName)?.source === 'store-v1';
  }

  get actionNames(): string[] {
    return this.snapshot?.actionNames ?? [];
  }

  get dispatchLabel(): string {
    return this.isV1Store ? 'Arguments (JSON array)' : 'Action (JSON)';
  }

  togglePause(): void {
    this.paused = !this.paused;
    void this.debugHost.configureStoreLog({ recording: !this.paused });
    this.announcer.announce(this.paused ? 'Action recording paused' : 'Action recording resumed');
  }

  get pauseText(): string {
    return this.paused ? 'Resume' : 'Pause';
  }

  get pauseTitle(): string {
    return this.paused ? 'Resume recording actions (Ctrl+E)' : 'Pause recording actions (Ctrl+E)';
  }

  openDispatch(): void {
    this.dispatchOpen = true;
    this.dispatchText = this.isV1Store ? '[]' : '{ "type": "" }';
    this.dispatchActionName = this.actionNames[0] ?? '';
    this.dispatchError = null;
    queueTask(() => this.dispatchInput?.focus());
  }

  closeDispatch(): void {
    this.dispatchOpen = false;
    this.dispatchError = null;
  }

  async dispatch(): Promise<void> {
    if (!this.storeName) return;
    let parsed: unknown;
    try {
      parsed = JSON.parse(this.dispatchText);
    } catch (error) {
      this.dispatchError = `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`;
      return;
    }
    const name = this.isV1Store ? this.dispatchActionName : undefined;
    const result = await this.debugHost.storeDispatch(this.storeName, this.dispatchText, name);
    if (isHookCallError(result)) {
      this.dispatchError = couldNot('dispatch the action', result.error);
      return;
    }
    this.closeDispatch();
    this.announcer.announce(`Dispatched ${name ?? actionLabel(parsed)}`);
  }

  onDispatchKeydown(event: KeyboardEvent): boolean {
    return editorKey(event, () => this.dispatch(), () => this.closeDispatch());
  }

  // Export and import

  get showCopyAsTest(): boolean {
    return !!this.selected && !this.isInitial;
  }

  get copyAsTestTitle(): string {
    return this.copyAsTestDisabled ? BOTH_STATES_NOT_KEPT : 'Copy the state before, the action and the state after as a test';
  }

  async copyAsTest(): Promise<void> {
    const record = this.selected;
    const before = this.previousOf(record);
    if (this.copyAsTestDisabled || !record || !before) return;
    await Promise.all([before, record].filter((r) => !hasState(r)).map((r) => this.fetchState(r)));
    if (!hasState(before) || !hasState(record)) return this.announcer.announce(BOTH_STATES_NOT_KEPT);
    const text = storeActionTest(record, before.state, record.state, this.isV1Store, readHidePattern());
    this.announcer.announce((await writeClipboard(text, 'the test')) ?? 'Copied as test');
  }

  private previousOf(record: StoreActionRecord | undefined): StoreActionRecord | undefined {
    return record?.prev === undefined ? undefined : this.recordsOf(this.selectedPage).find((r) => r.index === record.prev);
  }

  get exportDisabled(): boolean {
    return this.stateNotKept || (!!this.selected && !hasState(this.selected));
  }

  get importDisabled(): boolean {
    return this.busy || !this.timeTravel;
  }

  get importTitle(): string {
    return this.timeTravel ? 'Replace the store state with JSON' : TIME_TRAVEL_OFF;
  }

  private get shownState(): unknown {
    return hasState(this.selected) ? this.selected!.state : this.snapshot?.state;
  }

  exportState(): void {
    if (this.exportDisabled || !this.storeName) return;
    downloadJson(`${this.storeName}-state.json`, stringifyHidden(this.shownState, readHidePattern()));
  }

  openImport(): void {
    if (this.importDisabled) return;
    this.importOpen = true;
    this.importText = JSON.stringify(this.shownState ?? {}, null, 2);
    this.importError = null;
    queueTask(() => this.importInput?.focus());
  }

  closeImport(): void {
    this.importOpen = false;
    this.importError = null;
  }

  /** Why the text cannot be applied yet: Export writes "[hidden]" for the values of secret keys */
  get importHidden(): string {
    return holdsHidden(this.importText) ? HIDDEN_VALUES : '';
  }

  async onFileChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_PROFILE_BYTES) {
      this.importError = FILE_TOO_LARGE;
      return;
    }
    this.importText = await file.text();
    this.importError = null;
    queueTask(() => this.importInput?.focus());
  }

  async applyImport(): Promise<void> {
    if (this.importDisabled || this.importHidden || !this.storeName) return;
    try {
      JSON.parse(this.importText);
    } catch (error) {
      this.importError = `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`;
      return;
    }
    const result = await this.debugHost.storeImport(this.storeName, this.importText);
    if (isHookCallError(result)) {
      this.importError = couldNot('import the state', result.error);
      return;
    }
    this.closeImport();
    this.announcer.announce('Store state replaced');
    await this.refresh(false);
  }

  onImportKeydown(event: KeyboardEvent): boolean {
    return editorKey(event, () => this.applyImport(), () => this.closeImport());
  }

  async retryCommand(): Promise<void> {
    await this.retry?.();
  }

  private async run(call: () => Promise<StoreCommandResult>, failure: string, success: string, retry: () => Promise<void>): Promise<void> {
    this.busy = true;
    this.commandError = null;
    const result = await call();
    this.busy = false;
    if (isHookCallError(result)) {
      this.commandError = failure;
      this.commandDetail = result.error;
      this.retry = retry;
      return;
    }
    this.retry = null;
    this.announcer.announce(success);
    await this.refresh(false);
  }

  clear(): void {
    const current = this.records.find((record) => record.index === this.currentIndex);
    const state = hasState(current) ? current!.state : this.snapshot?.state;
    this.records = [{ store: this.storeName ?? '', index: this.currentIndex, t: Date.now(), action: { type: '@cleared' }, state }];
    this.notes = [];
    this.earlier = [];
    this.select(this.currentIndex);
    queueMicrotask(() => this.log?.querySelector<HTMLElement>('[role="option"]')?.focus());
  }

  // Keyboard

  onLogKeydown(event: KeyboardEvent): boolean {
    const options = this.rows.filter((row) => row.isOption);
    return listKeydown(event, {
      count: options.length,
      at: options.findIndex((row) => row.index === this.selectedIndex && row.page === this.selectedPage),
      select: (index) => {
        this.select(options[index].index, options[index].page);
        this.focusSelected();
      },
      detail: () => this.statePane,
      open: () => {
        if (this.showJump) void this.jump();
      },
    });
  }

  onStateKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => this.focusSelected());
  }

  onLogFocus(event: FocusEvent): void {
    if (event.target === event.currentTarget) this.focusSelected();
  }

  /** The selection follows the focus here, as with the arrow keys */
  focusLog(first: boolean): void {
    const options = this.rows.filter((row) => row.isOption);
    const row = (first ? null : options.find((r) => r.index === this.selectedIndex && r.page === this.selectedPage)) ?? options[0];
    if (!row) return;
    this.select(row.index, row.page);
    this.focusSelected();
  }

  /** Scrolls the selected row of a long log into the rendered window, then focuses it */
  private focusSelected(): void {
    const { pane, log } = this;
    const at = this.rows.findIndex((row) => row.isOption && row.index === this.selectedIndex && row.page === this.selectedPage);
    if (this.virtual && pane && log && at >= 0) {
      scrollRowIntoView(pane, at, this.rowHeight, log.offsetTop, 'nearest');
      this.updateView();
    }
    if (at < 0) return;
    const options = { preventScroll: this.virtual };
    // by position, not by tabindex: the marks that move the tab stop are rebuilt after the rows render
    const option = `[role="option"][aria-posinset="${this.rows[at].position}"]`;
    queueTask(() => this.log?.querySelector<HTMLElement>(option)?.focus(options));
  }
}
