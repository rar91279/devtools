import { computed, resolve, watch } from 'aurelia';
import { tasksSettled } from '@aurelia/runtime';
import { detailKeydown, focusLater, focusRow, listKeydown } from '../../sidebar/list-keys';
import { IDebugHost } from '../../sidebar/di';
import { downloadJson } from '../download';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { formatMs, formatNumber, formatWholeMs, percent, plural } from '../../shared/notation';
import { Activity, BindingStat, ComponentNode, InteractionScript, ProfileSnapshotV3, SavedProfile, SlowInteraction, WaterfallSpan, isHookCallError } from '../../shared/types';
import { profileFileName, readProfileFile, saveProfileFile, savedAtText, savedProfile } from '../profile-file';
import { shortEvent } from '../../shared/cause-text';
import { ProfileComparisonRow, compareActivities, matchActivity } from '../../shared/profile-compare';
import { PREF_PROFILER_GROUP, parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { TableColumns } from '../table-columns';
import { selectTitle } from '../select-title';
import { FrameSpan, MostTime, RowTest, STILL_WAITING, RankedColumn, RankedComponent, activityAt, activityOf, aureliaTime, activityText, CalledMethod, calledMethodOf, childrenOf, kindWord, spanAt, duration, frameScriptText, frameSpans, interactionScriptText, isActivation, isHookRow, limitText, longestActivity, longestFrame, longestUnranked, mostTimeIn, onlyInteractionOf, ownTime, rankComponents, rowName, sortRanked, spansMatching, stillWaiting, updatedIn, waitedFor, waterfallRows, workingTime } from '../../shared/profile';
import { INVALID_REGEX, parseDurationFilter, regexPrefKey, textMatcher, TextMatcher } from '../../sidebar/text-match';
import { matchesText } from '../status';
import { causeParent } from './origin-note';
import { COMPONENT_GONE, clearTitle, couldNot, couldNotOpen, noMatch } from '../../shared/sentences';
import { writeClipboard } from '../../sidebar/clipboard';

export const STATUS_POLL_MS = 1000;
export const RELOAD_WAIT_MS = 5000;
export const RANKED_CAP = 500;

export const EMPTY_TEXT = 'Press Record, use the app, then press Stop to see where the time went.';
export const JOINED_UPDATES = 'Approximate: several updates were joined.';
export const NOTHING_RECORDED = 'Nothing was recorded. Use the app while recording.';
export const HIDDEN_TIMING = 'The server hides timing details (no Timing-Allow-Origin header).';
export const LOADED_TITLE = 'Not available for a loaded profile';
export const MEASURING = 'Components is measuring a startup. Wait for it or stop it there first.';
const FILTER_HINT = 'Name, or >1 for rows longer than 1 ms';
export const NO_WATERFALL_TITLE = 'Select one activity to see its Waterfall';

export interface OpenedProfile {
  name: string;
  saved: SavedProfile;
}

export interface ProfilerShell {
  status: { version: number | null };
  profilerTab?: unknown;
  /** A profile opened from the no-app notice: only Load, Compare… and Close profile can work */
  fileOnly?: boolean;
  openedProfile?: OpenedProfile | null;
  closeFileOnly?(): void;
  onPageNavigated?(listener: () => void): () => void;
  /** The Components tab uses the page's one recorder */
  measuringStartup?: boolean;
  selectComponent(componentId: string): void;
  showTab?(id: string): void;
  timelineTab?: { hasRowNear(t: number): boolean } | null;
  showTimelineAt?(t: number): void;
  showTimelineRow?(rowId: string, t: number, pagesAgo?: number): void;
  setRecording?(tabId: string, recording: boolean): void;
}

export interface ActivityItem {
  index: number;
  domId: string;
  text: string;
  ms: string;
  /** What the time covers, and the longest frame */
  msTitle: string;
  /** Its longest frame outlasts the activity */
  slow: boolean;
  label: string;
}

export interface RankedItem extends RankedComponent {
  domId: string;
  startText: string;
  updatesText: string;
  averageText: string;
  totalText: string;
  totalTitle: string;
  /** The time as a part of the largest row's, for the bar */
  bar: string;
  ownText: string;
  waitingText: string;
  requestsText: string;
  ariaLabel: string;
}

export interface RankedHeadCell {
  id: RankedColumn;
  label: string;
  title: string;
  /** The label with the sort order, so assistive technology hears it */
  name: string;
  sorted: '' | 'sorted-down' | 'sorted-up';
}

/** What the detail line can act on: a component, one of its hooks, or a request URL. */
export interface Detail {
  lines: string[];
  componentId?: string;
  name?: string;
  hook?: string;
  code?: boolean;
  url?: string;
  /** A grouped Ranked row: the component name whose instances Show instances lists. */
  instancesOf?: string;
  /** A grouped Ranked row whose one instance is gone */
  noSelect?: true;
  /** A long frame: the component that took most of it, a link to Ranked, and the words after its name */
  mostTime?: MostTime & { text: string };
  /** A Ranked row: its key numbers and its part of the component time. */
  numbers?: { label: string; value: string }[];
  share?: string;
  /** A slow interaction: the activity it overlaps. */
  activity?: number;
  /** The longest script of a slow interaction or a long frame. */
  script?: InteractionScript;
  /** The method that script calls, when its component is known. */
  method?: CalledMethod | null;
  /** A long frame: how long it blocked and the script's file, on hover. */
  scriptFacts?: string;
}

export interface InteractionItem {
  index: number;
  domId: string;
  name: string;
  msText: string;
  label: string;
  delay: string;
  processing: string;
  presentation: string;
}

export interface ComparisonItem {
  key: string;
  component: string;
  step: string;
  before: string;
  after: string;
  change: string;
  changeClass: string;
}

interface Comparison {
  line: string;
  profile: ProfileSnapshotV3;
}

interface Covered {
  profile: ProfileSnapshotV3 | null;
  page: SavedProfile['page'];
  loaded: ProfilerTab['loaded'];
  recorded: Covered | null;
}

type View = 'waterfall' | 'ranked';

/** The place of "All activities", before the first of two or more activities */
const ALL_ACTIVITIES = -1;
const TOTAL_FIRST: { column: RankedColumn; descending: boolean } = { column: 'total', descending: true };

const bindingLine = (b: BindingStat): string => `${b.target ? `${b.expression} in ${b.target}` : b.expression} · ${plural(b.count, 'time')} · ${formatMs(b.time)}`;
const orDash = (n: number, text: (n: number) => string): string => (n ? text(n) : '–');
const share = (n: number, of: number): string => `${(n / of) * 100}%`;
const fileOf = (url: string): string => url.replace(/[?#].*$/, '').split('/').pop() || url;
const changeText = (n: number): string => (n === 0 ? '0 ms' : `${n > 0 ? '+' : '−'}${formatMs(Math.abs(n))}`);
const side = (n: number | null): string => (n === null ? '–' : formatMs(n));
const isRealChange = (change: number, before: number | null): boolean => Math.abs(change) >= 1 && (before === null || Math.abs(change) >= 0.1 * before);
/** A constructor is no method the page can look up: the class is where it stands */
const hookSource = (method: string | undefined): Pick<Detail, 'hook'> => (method && method !== 'constructor' ? { hook: method } : {});
const part = (n: number | undefined, text: (n: number) => string): string[] => (n ? [text(n)] : []);

function collectNames(nodes: ComponentNode[], into: Record<string, string>): void {
  for (const node of nodes) {
    into[node.componentId] = node.name;
    collectNames(node.children, into);
  }
}

export class ProfilerTab {
  readonly formatNumber = formatNumber;
  shell: ProfilerShell | null = null;

  recording = false;
  profile: ProfileSnapshotV3 | null = null;
  error: string | null = null;
  liveText = '';
  view: View = 'waterfall';
  readonly rankedColumns = new TableColumns('profiler-ranked', 'name', [
    { id: 'name', label: 'Component' },
    { id: 'count', label: 'Instances' },
    { id: 'start', label: 'Start', off: true },
    { id: 'updates', label: 'Updates' },
    { id: 'average', label: 'Average', off: true },
    { id: 'total', label: 'Time' },
    { id: 'own', label: 'Own time' },
    { id: 'waiting', label: 'Waiting' },
    { id: 'requests', label: 'Requests' },
  ]);
  readonly compareColumns = new TableColumns('profiler-compare', 'component', [
    { id: 'component', label: 'Component' },
    { id: 'step', label: 'Step' },
    { id: 'before', label: 'Before' },
    { id: 'after', label: 'After' },
    { id: 'change', label: 'Change' },
  ]);
  selectedActivity = 0;
  selectedSpanId: number | null = null;
  selectedRankedKey: string | null = null;
  grouped = readPref(PREF_PROFILER_GROUP, parseBoolean, true);
  sort = TOTAL_FIRST;
  filterText = '';
  regex = readPref(regexPrefKey('profiler'), parseBoolean, false);
  instancesOf: string | null = null;
  selectedInteraction = 0;
  presentNames: Record<string, string> = {};
  page: SavedProfile['page'] = { url: '', aureliaVersion: null };
  loaded: { name: string; line: string; startup?: true } | null = null;
  fileError: string | null = null;
  fileInput: HTMLInputElement | null = null;
  comparison: Comparison | null = null;
  comparedIndex = -1;

  root: HTMLElement | null = null;
  viewPane: HTMLElement | null = null;
  detailPane: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private retryAction: (() => Promise<void>) | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private fileChosenFor: 'load' | 'compare' = 'load';
  /** What a loaded profile covers, itself perhaps a loaded one */
  private recorded: Covered | null = null;
  /** The recording of the page that is open now, null once that page is gone */
  pageProfile: SavedProfile | null = null;
  /** Page loads since the profile was recorded */
  private pagesAgo = 0;
  private stopNavigated: (() => void) | null = null;
  private recordingPage: Promise<SavedProfile['page']> | null = null;
  private detached = false;
  // After Reload and record the old page answers until it unloads; its "not recording" must not stop the new recording
  private awaitingReload = false;
  private reloadWaitTimer: ReturnType<typeof setTimeout> | null = null;

  activate(shell: ProfilerShell): void {
    this.shell = shell;
    shell.profilerTab = this;
    const opened = shell.openedProfile;
    if (!opened) return;
    shell.openedProfile = null;
    this.showSaved(opened.name, opened.saved);
  }

  get fileOnly(): boolean {
    return !!this.shell?.fileOnly;
  }

  attaching(): void {
    this.stopNavigated = this.shell?.onPageNavigated?.(() => {
      this.pageProfile = null;
      // The new page gives the component ids out again
      this.presentNames = {};
      this.pagesAgo++;
    }) ?? null;
    if (!this.fileOnly) void this.readRecordingState();
  }

  detaching(): void {
    this.detached = true;
    this.stopNavigated?.();
    this.stopPolling();
    if (this.recording) this.shell?.setRecording?.('profiler', false);
    if (this.shell?.profilerTab === this) this.shell.profilerTab = null;
  }

  get recordTitle(): string {
    return this.recording ? 'Stop recording (Ctrl+E)' : 'Record component activity (Ctrl+E)';
  }

  get canClear(): boolean {
    return !!this.profile && !this.recording;
  }

  get clearTitle(): string {
    return clearTitle(!!this.profile, 'Clear the profile');
  }

  get hasResults(): boolean {
    return !!this.profile && (this.profile.activities.length > 0 || this.profile.otherRequests.length > 0 || this.interactions.length > 0);
  }

  get emptyText(): string | null {
    if (this.recording || this.error) return null;
    if (!this.profile) return EMPTY_TEXT;
    return this.hasResults ? null : NOTHING_RECORDED;
  }

  get truncatedText(): string | null {
    return limitText(this.profile?.truncated ?? false);
  }

  get activityItems(): ActivityItem[] {
    const profile = this.profile;
    if (!profile) return [];
    const v1 = this.v1;
    const items: ActivityItem[] = profile.activities.length > 1 ? [{ index: ALL_ACTIVITIES, domId: 'profiler-activity-all', text: 'All activities', ms: '', msTitle: '', slow: false, label: 'All activities' }] : [];
    for (const [index, activity] of profile.activities.entries()) {
      const longest = longestFrame(activity);
      const ms = formatMs(duration(activity));
      const slow = longest > duration(activity);
      const text = activityText(activity, v1, this.interactions);
      items.push({
        index,
        domId: `profiler-activity-${index}`,
        text,
        ms,
        msTitle: `${ms} from the first event to the end of the last row. The rows on the right show each part.${longest ? ` ${formatWholeMs(longest)} frame.` : ''}`,
        slow,
        label: `${text}, ${ms}${activity.cut ? ', cut at 30 s' : ''}${slow ? `, longest frame ${formatWholeMs(longest)}` : ''}`,
      });
    }
    if (profile.otherRequests.length) {
      const text = `Other requests (${formatNumber(profile.otherRequests.length)})`;
      items.push({ index: profile.activities.length, domId: 'profiler-activity-other', text, ms: '', msTitle: '', slow: false, label: text });
    }
    if (this.interactions.length) {
      const text = `Slow interactions (${formatNumber(this.interactions.length)})`;
      items.push({ index: profile.activities.length + 1, domId: 'profiler-activity-interactions', text, ms: '', msTitle: '', slow: false, label: text });
    }
    return items;
  }

  get interactions(): SlowInteraction[] {
    return this.profile?.interactions ?? [];
  }

  get showingInteractions(): boolean {
    return !!this.profile && this.interactions.length > 0 && this.selectedActivity === this.profile.activities.length + 1;
  }

  get showComparison(): boolean {
    return !!this.comparison && !!this.currentActivity;
  }

  get showingAll(): boolean {
    return this.selectedActivity === ALL_ACTIVITIES;
  }

  /** All activities have no common time axis, so they only have Ranked; the chosen view comes back with the next activity */
  get shownView(): View {
    return this.showingAll ? 'ranked' : this.view;
  }

  get waterfallTitle(): string {
    return this.showingAll ? NO_WATERFALL_TITLE : '';
  }

  /** Slow interactions has one view of its own */
  get showViews(): boolean {
    return this.hasResults && !this.comparison && !this.showingInteractions;
  }

  get showWaterfall(): boolean {
    return !this.showingInteractions && !this.showComparison && this.shownView === 'waterfall';
  }

  get showRanked(): boolean {
    return !this.showingInteractions && !this.showComparison && this.shownView === 'ranked';
  }

  get comparedOptions(): { index: number; text: string }[] {
    return (this.comparison?.profile.activities ?? []).map((a, index) => ({ index, text: activityText(a, this.v1, this.comparison?.profile.interactions ?? []) }));
  }

  get comparisonResult(): { items: ComparisonItem[]; moreText: string | null; unchangedText: string | null } {
    const after = this.currentActivity;
    const before = this.comparison?.profile;
    if (!after || !before) return { items: [], moreText: null, unchangedText: null };
    const { rows, more, unchanged } = compareActivities(before.activities[this.comparedIndex] ?? null, after);
    return { items: rows.map((row) => this.comparisonItem(row)), moreText: more ? `and ${formatNumber(more)} more` : null, unchangedText: unchanged ? `${formatNumber(unchanged)} unchanged` : null };
  }

  get canShowActivity(): boolean {
    return this.detail?.activity !== undefined;
  }

  get interactionItems(): InteractionItem[] {
    const longest = Math.max(...this.interactions.map((i) => i.duration));
    return this.interactions.map((i, index) => ({
      index,
      domId: `profiler-interaction-${index}`,
      name: `${i.type} on ${i.target}`,
      msText: formatWholeMs(i.duration),
      label: `${i.type} on ${i.target}, ${formatWholeMs(i.duration)}`,
      delay: share(i.inputDelay, longest),
      processing: share(i.processing, longest),
      presentation: share(i.presentation, longest),
    }));
  }

  get currentActivity(): Activity | null {
    return this.profile?.activities[this.selectedActivity] ?? null;
  }

  get activityCause() {
    return this.currentActivity?.cause ?? null;
  }

  get causeParentText(): string {
    return causeParent(this.currentActivity?.cause);
  }

  showCause(): void {
    const activity = this.currentActivity;
    if (activity?.cause && this.profile) this.shell?.showTimelineRow?.(activity.cause.rowId, this.profile.timeOrigin + activity.start, this.pagesAgo);
  }

  get currentSpans(): WaterfallSpan[] {
    return this.currentActivity?.spans ?? (this.profile && this.selectedActivity === this.profile.activities.length ? this.profile.otherRequests : []);
  }

  /** The long frames of the selected activity, longest first */
  get currentFrames(): FrameSpan[] {
    const activity = this.currentActivity;
    return activity ? frameSpans(activity, this.interactions) : [];
  }

  /** A long frame can begin before its activity and outlast it */
  get axisStart(): number {
    return Math.min(this.currentActivity?.start ?? Infinity, ...[...this.currentFrames, ...this.currentSpans].map((s) => s.start));
  }

  get axisEnd(): number {
    return Math.max(this.currentActivity?.end ?? -Infinity, ...[...this.currentFrames, ...this.currentSpans].map((s) => s.end));
  }

  /** The selected navigation row, else the selected activity, as a Timeline moment. */
  get timelineTarget(): { t: number; name: string } | null {
    const activity = this.currentActivity;
    if (!activity || !this.profile) return null;
    const span = this.view === 'waterfall' ? activity.spans.find((s) => s.id === this.selectedSpanId && s.kind === 'navigation') : undefined;
    return span ? { t: this.profile.timeOrigin + span.start, name: rowName(span) } : { t: this.profile.timeOrigin + activity.start, name: activityText(activity, this.v1, this.interactions) };
  }

  /** A loaded profile has another page's times, so its button stays and says why it is off */
  get showTimelineButton(): boolean {
    const target = this.timelineTarget;
    return !!target && (!!this.loaded || !!this.shell?.timelineTab?.hasRowNear(target.t));
  }

  get matcher(): TextMatcher {
    return textMatcher(parseDurationFilter(this.filterText).rest, this.regex);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : FILTER_HINT;
  }

  get filterShown(): boolean {
    return this.hasResults && (this.showWaterfall || this.showRanked);
  }

  /** Null without filter text, so the Waterfall shows every row; computed so the status line and the Waterfall pass the same test to spansMatching's cache */
  @computed({ deps: ['filterText', 'regex'], flush: 'sync' })
  get spanFilter(): RowTest | null {
    const matcher = this.matcher;
    const least = parseDurationFilter(this.filterText).min ?? 0;
    return this.filterText.trim() ? (name, ms) => ms >= least && matcher.test(name) : null;
  }

  get scope(): string {
    return this.showingAll ? 'recording' : 'activity';
  }

  private get rankedActivities(): Activity[] {
    const { currentActivity, showingAll } = this;
    return showingAll ? (this.profile?.activities ?? []) : currentActivity ? [currentActivity] : [];
  }

  @computed({ deps: ['profile', 'selectedActivity', 'grouped'], flush: 'sync' })
  get ranking(): { items: RankedComponent[]; time: number; largest: number } {
    const items = rankComponents(this.rankedActivities, this.grouped);
    return { items, time: items.reduce((sum, item) => sum + item.total, 0), largest: items[0]?.total ?? 0 };
  }

  /** Who took most of the selected long frame: with By instance one instance, when a single one did */
  @computed({ deps: ['profile', 'selectedActivity', 'selectedSpanId', 'grouped'], flush: 'sync' })
  get mostTime(): Detail['mostTime'] {
    const activity = this.currentActivity;
    const frame = this.currentFrames.find((f) => f.id === this.selectedSpanId)?.frame;
    if (!activity || !frame) return undefined;
    const instance = this.grouped ? null : mostTimeIn(frame, activity, false);
    const most = instance ?? mostTimeIn(frame, activity, true);
    return most ? { ...most, text: `, ${formatMs(most.ms)}${instance ? '' : ` in ${plural(most.count, 'instance')}`}${most.step ? `, ${formatMs(most.step.ms)} of it in ${most.step.method}()` : ''}` } : undefined;
  }

  /** A handler or long frame of the ranked activities that took longer than the first component */
  @computed({ deps: ['ranking'], flush: 'sync' })
  get unranked(): { name: string; ms: string; activity: number; frame: number } | null {
    const longest = longestUnranked(this.rankedActivities, this.interactions, this.ranking.largest);
    return longest && { ...longest, ms: formatWholeMs(longest.ms), activity: this.showingAll ? longest.activity : this.selectedActivity };
  }

  /** The chosen order while its column shows, else by Time, so the rows never follow a number that is not there */
  get rankedSort(): { column: RankedColumn; descending: boolean } {
    const { column } = this.sort;
    return this.rankedColumns.hidden[column] || (column === 'count' && !this.grouped) ? TOTAL_FIRST : this.sort;
  }

  get rankedHead(): RankedHeadCell[] {
    const { column, descending } = this.rankedSort;
    const titles: Partial<Record<RankedColumn, string>> = {
      start: `When the component first worked, from the start of the ${this.scope}`,
      average: 'Update time divided by the number of updates',
      total: 'Hooks and updates of this component. Without child components and event handlers.',
      waiting: "Time the component's hooks waited for promises; not part of Own time",
    };
    return this.rankedColumns.columns
      .filter(({ id }) => id !== 'count' || this.grouped)
      .map(({ id, label }) => ({
        id: id as RankedColumn,
        label,
        title: titles[id as RankedColumn] ?? '',
        name: id === column ? `${label}, sorted ${descending ? 'descending' : 'ascending'}` : label,
        sorted: id !== column ? '' : descending ? 'sorted-down' : 'sorted-up',
      }));
  }

  @computed({ deps: ['ranking', 'filterText', 'regex', 'instancesOf', 'rankedSort'], flush: 'sync' })
  get rankedMatches(): RankedComponent[] {
    const query = this.filterText.trim().toLowerCase();
    const matches = this.spanFilter;
    const exact = query === this.instancesOf?.toLowerCase();
    const { column, descending } = this.rankedSort;
    return sortRanked(this.ranking.items.filter((item) => (exact ? item.name.toLowerCase() === query : !matches || matches(item.name, item.total))), column, descending);
  }

  @computed({ deps: ['rankedMatches'], flush: 'sync' })
  get rankedItems(): RankedItem[] {
    const grouped = this.grouped;
    const { largest } = this.ranking;
    const from = this.currentActivity?.start ?? this.profile?.startedAt ?? 0;
    return this.rankedMatches.slice(0, RANKED_CAP).map((item) => ({
      ...item,
      domId: `profiler-ranked-${item.key}`,
      startText: item.start > from ? formatMs(item.start - from) : '0 ms',
      updatesText: orDash(item.updates, formatNumber),
      averageText: orDash(item.average, formatMs),
      totalText: orDash(item.total, formatMs),
      totalTitle: item.approximate ? JOINED_UPDATES : '',
      bar: largest ? share(item.total, largest) : '0%',
      ownText: orDash(item.own, formatMs),
      waitingText: orDash(item.waiting, formatMs),
      requestsText: orDash(item.requests, formatNumber),
      ariaLabel: [item.name, ...(grouped ? [plural(item.count, 'instance')] : []), ...part(item.total, (n) => `time ${formatMs(n)}`), ...part(item.own, (n) => `own ${formatMs(n)}`), ...part(item.updates, (n) => plural(n, 'update')), ...part(item.waiting, (n) => `waiting ${formatMs(n)}`), ...part(item.requests, (n) => plural(n, 'request')), ...part(item.waitsFor, (n) => `waits for ${plural(n, 'request')}`)].join(', '),
    }));
  }

  get rankedMoreText(): string | null {
    const more = this.rankedMatches.length - RANKED_CAP;
    return more > 0 ? `and ${formatNumber(more)} more; filter to see them` : null;
  }

  get matchText(): string {
    const filter = this.spanFilter;
    if (!filter || !this.filterShown) return '';
    return matchesText(this.shownView === 'waterfall' ? spansMatching(this.currentSpans, filter, this.v1).matches + this.currentFrames.filter((f) => filter(f.label, duration(f))).length : this.rankedMatches.length);
  }

  get rankedEmptyText(): string | null {
    const query = this.filterText.trim();
    return query && !this.rankedItems.length ? noMatch('components', query) : null;
  }

  get rankedTabStop(): string | null {
    const items = this.rankedItems;
    return items.some((item) => item.key === this.selectedRankedKey) ? this.selectedRankedKey : (items[0]?.key ?? null);
  }

  get detail(): Detail | null {
    if (this.showingInteractions) return this.interactionDetail(this.interactions[this.selectedInteraction]);
    const spans = this.currentSpans;
    if (this.shownView === 'ranked') {
      const item = this.rankedItems.find((r) => r.key === this.selectedRankedKey);
      if (!item) return null;
      const { step } = item;
      const stepLines = step ? [`Slowest step: ${step.method}(), ${formatMs(step.ms)} in ${plural(step.calls, 'call')}`] : [];
      const key = { ...this.keyNumbers(item), ...hookSource(step?.method), name: item.name, code: true };
      if (this.grouped) return { lines: [`${plural(item.count, 'instance')} of ${item.name} in this ${this.scope}.`, ...stepLines], ...this.instancesTarget(item), componentId: item.ids.find((id) => id in this.presentNames) ?? item.ids[0], ...key };
      const head = [item.name, ...part(item.waitsFor, (n) => `waits for ${plural(n, 'request')}`)].join(' · ');
      const activation = spans.find((s) => isActivation(s) && s.componentId === item.componentId);
      if (!activation) return { lines: [head, ...stepLines], componentId: item.componentId, ...key };
      const spanDetail = this.spanDetail(activation, spans);
      return { ...spanDetail, lines: [head, ...stepLines, ...spanDetail.lines], ...key };
    }
    const frame = this.currentFrames.find((f) => f.id === this.selectedSpanId);
    if (frame) return this.frameDetail(frame);
    const span = spans.find((s) => s.id === this.selectedSpanId);
    return span ? this.spanDetail(span, spans) : null;
  }

  get detailHead(): { title: string; meta: string; lines: string[] } | null {
    const lines = this.detail?.lines;
    if (!lines?.length) return null;
    const [title, ...meta] = lines[0].split(' · ');
    return { title, meta: meta.join(' · '), lines: lines.slice(1) };
  }

  get detailBodyShown(): boolean {
    const detail = this.detail;
    return !!detail && (!!detail.numbers?.length || !!detail.share || detail.lines.length > 1);
  }

  get componentGone(): boolean {
    const id = this.detail?.componentId;
    return !!id && !(id in this.presentNames);
  }

  get liveUnavailable(): string | null {
    return this.loaded ? LOADED_TITLE : this.componentGone ? COMPONENT_GONE : null;
  }

  get liveDisabled(): boolean {
    return this.liveUnavailable !== null;
  }

  /** A grouped row of several instances has Show instances instead */
  get canSelectComponent(): boolean {
    return !!this.detail?.componentId && !this.detail.instancesOf && !this.detail.noSelect;
  }

  get showInTimelineTitle(): string {
    return this.loaded ? LOADED_TITLE : 'Show this moment in the Timeline';
  }

  get canOpenScript(): boolean {
    return !!this.detail?.script?.url;
  }

  /** The method of the detail as long as it needs a check in the page; a loaded profile has no page to ask */
  get methodKey(): string {
    const method = this.loaded ? undefined : this.detail?.method;
    return method ? `${method.componentId} ${method.member}` : '';
  }

  /** The method to open: one the component has, or of a loaded profile, whose buttons say why they are off */
  get method(): CalledMethod | null {
    const method = this.detail?.method;
    return method && (this.loaded || this.methodKey === this.foundMethod) ? method : null;
  }

  get methodTitle(): string {
    return this.loaded ? LOADED_TITLE : '';
  }

  get scriptTitle(): string {
    const script = this.detail?.script;
    if (this.loaded) return LOADED_TITLE;
    return `Open ${script?.name} in Sources${script?.url ? ` (${fileOf(script.url)})` : ''} (Alt+O)`;
  }

  get scriptEditorTitle(): string {
    return this.loaded ? LOADED_TITLE : this.editor.titleOf(`Open ${this.detail?.script?.name}`, 'Alt+Shift+O');
  }

  get codeTarget(): string {
    const detail = this.detail;
    return detail?.hook ? `${detail.name}.${detail.hook}()` : (detail?.name ?? '');
  }

  get showInComponentsTitle(): string {
    return this.liveUnavailable ?? selectTitle(this.detail?.name);
  }

  get openInSourcesTitle(): string {
    return this.liveUnavailable ?? `Open ${this.detail?.hook ? this.codeTarget : `the ${this.codeTarget} class`} in Sources (Alt+O)`;
  }

  get openInEditorTitle(): string {
    return this.liveUnavailable ?? this.editor.titleOf(this.detail?.hook ? `Open ${this.codeTarget}` : `Open the ${this.codeTarget} class`, 'Alt+Shift+O');
  }

  // Actions

  private starting = false;
  /** The last method the page said it has, as methodKey writes it */
  foundMethod = '';

  async toggleRecording(): Promise<void> {
    await (this.recording ? this.stop() : this.start());
  }

  async start(): Promise<void> {
    if (this.starting) return;
    if (this.shell?.measuringStartup) return this.fail(MEASURING, () => this.start());
    this.error = null;
    this.closeAllLoaded();
    this.closeComparison();
    this.starting = true;
    const result = await this.debugHost.startProfiling().finally(() => (this.starting = false));
    if (this.detached) return;
    if (isHookCallError(result)) {
      this.fail(result.error, () => this.start());
      return;
    }
    this.recordingPage = this.readPage();
    this.profile = this.pageProfile = null;
    this.selectedSpanId = this.selectedRankedKey = null;
    this.startRecordingState(0);
    this.announcer.announce('Recording started');
  }

  private startRecordingState(activities: number, awaitingReload = false): void {
    this.stopPolling();
    this.awaitingReload = awaitingReload;
    if (awaitingReload) this.reloadWaitTimer = setTimeout(() => (this.awaitingReload = false), RELOAD_WAIT_MS);
    this.setRecording(true);
    this.startedAt = Date.now();
    this.liveText = this.recordingText(activities);
    this.pollTimer = setInterval(() => void this.poll(), STATUS_POLL_MS);
  }

  // A tab that mounts while the page records (after Reload and record or a remount) shows Stop; the seconds count from mount
  private async readRecordingState(): Promise<void> {
    const status = await this.debugHost.getProfilingStatus();
    if (this.detached || this.recording || this.shell?.measuringStartup || isHookCallError(status) || !status.recording) return;
    this.recordingPage = this.readPage();
    this.startRecordingState(status.activities);
  }

  private setRecording(on: boolean): void {
    this.recording = on;
    this.shell?.setRecording?.('profiler', on);
  }

  async stop(): Promise<void> {
    this.stopPolling();
    this.setRecording(false);
    this.liveText = '';
    const result = await this.debugHost.stopProfiling();
    this.pagesAgo = 0;
    if (isHookCallError(result) && result.error !== 'not recording') return this.fail(result.error, () => this.stop());
    this.page = await (this.recordingPage ?? this.readPage());
    this.recordingPage = null;
    if (isHookCallError(result)) return this.show({ version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 0, truncated: false, activities: [], otherRequests: [] });
    this.show(result);
    this.pageProfile = savedProfile(result, this.page);
    await this.refreshPresent();
  }

  async reloadAndProfile(): Promise<void> {
    if (this.starting) return;
    if (this.shell?.measuringStartup) return this.fail(MEASURING, () => this.reloadAndProfile());
    this.starting = true;
    let page: SavedProfile['page'];
    let reloaded: boolean;
    try {
      if (this.recording) await this.stop();
      page = await this.readPage();
      reloaded = await this.debugHost.reloadAndRecord({ profile: true });
    } finally {
      this.starting = false;
    }
    if (this.detached) return;
    if (!reloaded) return this.fail(couldNot('reload the page'), () => this.reloadAndProfile());
    this.recordingPage = Promise.resolve(page);
    this.error = null;
    this.closeAllLoaded();
    this.closeComparison();
    this.profile = null;
    this.selectedSpanId = this.selectedRankedKey = null;
    this.startRecordingState(0, true);
    this.announcer.announce('Reloading the page and recording');
  }

  showInTimeline(): void {
    const target = this.timelineTarget;
    if (target && !this.loaded) this.shell?.showTimelineAt?.(target.t);
  }

  /** Cross-tab entry point from the Timeline: selects the activity and the deepest row at a Timeline time. */
  showMoment(t: number, navigation: boolean): void {
    const index = this.loaded ? -1 : activityAt(this.profile, t);
    if (index < 0) return;
    this.view = 'waterfall';
    this.selectActivity(index);
    const span = spanAt(this.currentSpans, t - this.profile!.timeOrigin, navigation);
    if (span) this.selectedSpanId = span.id;
  }

  clear(): void {
    if (this.recording) return;
    this.closeAllLoaded();
    this.closeComparison();
    this.profile = this.pageProfile = null;
    this.error = null;
    this.filterText = '';
    this.selectedSpanId = this.selectedRankedKey = null;
  }

  save(): void {
    if (!this.profile) return;
    const at = new Date();
    const name = profileFileName(this.page.url, at);
    downloadJson(name, saveProfileFile(this.profile, this.page, at));
    this.fileError = null;
    this.announcer.announce(`Saved ${name}`);
  }

  openLoad(): void {
    if (this.recording) return;
    this.chooseFile('load');
  }

  openCompare(): void {
    if (this.recording) return;
    this.chooseFile('compare');
  }

  async onFileChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await (this.fileChosenFor === 'compare' ? this.compareFile(file) : this.loadFile(file));
  }

  async compareFile(file: File): Promise<void> {
    if (this.recording || !this.profile) return;
    const parsed = await this.readFile(file);
    if (!parsed) return;
    // a comparison is of one activity
    if (this.showingAll) this.selectActivity(longestActivity(this.profile));
    const after = this.currentActivity;
    this.comparison = { line: `Comparing with ${file.name} (saved ${savedAtText(parsed.savedAt)} from ${parsed.page.url}).`, profile: parsed.profile };
    this.comparedIndex = after ? this.matching(after, parsed.profile) : -1;
    this.announcer.announce(`Comparing with ${file.name}`);
  }

  /** The activity of the same name; a file of an older version names a dispatch by its whole expression */
  private matching(activity: Activity, before: ProfileSnapshotV3): number {
    const named = (a: Activity): Activity => ({ ...a, trigger: { ...a.trigger, text: shortEvent(a.trigger.text) } });
    return matchActivity(named(activity), before.activities.map(named)) ?? -1;
  }

  closeComparison(): void {
    this.comparison = null;
  }

  async loadFile(file: File): Promise<void> {
    if (this.recording) return;
    const parsed = await this.readFile(file);
    if (parsed) this.showSaved(file.name, parsed);
  }

  /** Cross-tab entry point from the inspector: the recording of a startup at the component's activation, beside a profile it does not come from */
  showStartup(name: string, componentId: string, saved: SavedProfile): void {
    if (this.recording) return;
    const shown = this.profile;
    if (shown?.timeOrigin !== saved.profile.timeOrigin || shown.startedAt !== saved.profile.startedAt) {
      const title = `Startup of ${name}`;
      if (!this.loaded?.startup) this.recorded = { profile: this.profile, page: this.page, loaded: this.loaded, recorded: this.recorded };
      this.showSaved(title, saved, { name: title, startup: true, line: `${title}, measured ${savedAtText(saved.savedAt)}.` });
    }
    const isStart = (span: WaterfallSpan) => span.kind === 'activate' && span.componentId === componentId;
    const index = saved.profile.activities.findIndex((activity) => activity.spans.some(isStart));
    this.view = 'waterfall';
    this.filterText = '';
    this.selectActivity(index);
    this.selectedSpanId = this.currentSpans.find(isStart)?.id ?? null;
  }

  private showSaved(name: string, parsed: SavedProfile, loaded: ProfilerTab['loaded'] = { name, line: `Loaded from ${name} (saved ${savedAtText(parsed.savedAt)} from ${parsed.page.url}).` }): void {
    if (!this.loaded) this.recorded ??= { profile: this.profile, page: this.page, loaded: null, recorded: null };
    this.fileError = this.error = null;
    this.loaded = loaded;
    this.page = parsed.page;
    this.show(parsed.profile, `Loaded ${name}`);
  }

  closeProfile(): void {
    this.closeLoaded();
    this.shell?.closeFileOnly?.();
  }

  /** Says what Close brings back: the file or recording it covered */
  get closeTitle(): string {
    const { loaded, profile } = this.recorded ?? {};
    if (loaded) return `Close this profile and show ${loaded.name}`;
    return profile ? 'Close this profile and show the recorded one' : 'Close this profile. Nothing is recorded.';
  }

  closeLoaded(): void {
    const recorded = this.recorded;
    if (!this.loaded || !recorded) return;
    this.fileError = null;
    this.loaded = recorded.loaded;
    this.recorded = recorded.recorded;
    this.page = recorded.page;
    if (recorded.profile) this.show(recorded.profile, 'Closed the loaded profile');
    else this.profile = null;
  }

  private closeAllLoaded(): void {
    while (this.loaded && this.recorded) this.closeLoaded();
  }

  async retry(): Promise<void> {
    const action = this.retryAction;
    this.retryAction = null;
    this.error = null;
    await action?.();
  }

  setView(view: View): void {
    if (this.showingAll && view === 'waterfall') return;
    this.view = view;
  }

  selectActivity(index: number): void {
    if (!this.activityItems.some((item) => item.index === index)) return;
    this.selectedActivity = index;
    this.selectedSpanId = this.longestRow?.id ?? null;
    this.selectedRankedKey = null;
    this.selectedInteraction = 0;
    const activity = this.currentActivity;
    if (this.comparison && activity) this.comparedIndex = this.matching(activity, this.comparison.profile);
  }

  /** The long frame unless a row worked as long; else the row with the longest bar, the outer one of equal ones */
  private get longestRow(): WaterfallSpan | FrameSpan | undefined {
    const frame = this.currentFrames[0];
    const rows = waterfallRows(this.currentSpans, {}).map(({ span }) => span);
    if (frame && rows.every((span) => workingTime(span, this.profile!.stoppedAt) < duration(frame))) return frame;
    return rows.length ? rows.reduce((longest, span) => (duration(span) > duration(longest) ? span : longest)) : undefined;
  }

  selectInteraction(index: number): void {
    this.selectedInteraction = index;
  }

  showActivity(): void {
    const index = this.detail?.activity;
    if (index === undefined) return;
    this.view = 'waterfall';
    this.selectActivity(index);
    this.focusById(`profiler-activity-${index}`);
  }

  async openScript(script: InteractionScript): Promise<void> {
    if (this.loaded) return;
    this.announcer.announce((await this.debugHost.openScriptAt(script.url, script.charPosition)).message);
  }

  async openScriptInEditor(script: InteractionScript): Promise<void> {
    if (this.loaded) return;
    await this.editor.open({ kind: 'site', site: await this.debugHost.scriptSiteAt(script.url, script.charPosition) });
  }

  /** A click bubbles, so the clicked element's component need not have the method that ran */
  @watch((tab: ProfilerTab) => tab.methodKey)
  async methodKeyChanged(): Promise<void> {
    const key = this.methodKey;
    const method = this.detail?.method;
    if (!key || !method) return;
    const exists = await this.debugHost.hasMethod(method.componentId, method.member);
    if (key === this.methodKey) this.foundMethod = exists ? key : '';
  }

  async openMethodInSources(): Promise<void> {
    const method = this.method;
    if (!method || this.loaded) return;
    const result = await this.debugHost.openMemberSource(method.componentId, method.member);
    if (result !== true) this.announcer.announce(couldNotOpen(method.text, result));
  }

  async openMethodInEditor(): Promise<void> {
    const method = this.method;
    if (!method || this.loaded) return;
    await this.editor.open({ kind: 'member', id: method.componentId, member: method.member, componentName: method.componentName });
  }

  showUnranked(): void {
    const target = this.unranked;
    if (!target) return;
    this.view = 'waterfall';
    this.selectActivity(target.activity);
    this.selectedSpanId = target.frame;
    this.focusById(`profiler-activity-${target.activity}`);
  }

  showMostTime(): void {
    const most = this.mostTime;
    if (!most) return;
    this.view = 'ranked';
    if (!this.ranking.items.some((item) => item.key === most.key)) this.setGrouped(true);
    if (!this.rankedItems.some((item) => item.key === most.key)) {
      this.filterText = '';
      this.instancesOf = null;
      this.sort = TOTAL_FIRST;
    }
    this.selectRanked(most.key);
    // Ranked is drawn a task later than the switch to it
    const focus = () => this.root?.querySelector<HTMLElement>(`[id="profiler-ranked-${most.key}"]`)?.focus();
    void tasksSettled().then(focus, focus);
  }

  selectRanked(key: string): void {
    this.selectedRankedKey = key;
  }

  sortBy(column: RankedColumn): void {
    const { column: current, descending } = this.rankedSort;
    this.sort = { column, descending: column === current ? !descending : column !== 'name' && column !== 'start' };
  }

  setGrouped(grouped: boolean): void {
    this.grouped = grouped;
    writePref(PREF_PROFILER_GROUP, String(grouped));
  }

  showInstances(): void {
    const name = this.detail?.instancesOf;
    if (!name) return;
    this.setGrouped(false);
    this.filterText = this.instancesOf = name;
    this.selectedRankedKey = null;
  }

  clearFilter(): void {
    this.filterText = '';
    this.instancesOf = null;
    this.root?.querySelector<HTMLInputElement>('search-row input')?.focus();
  }

  onFilterInput(): void {
    this.instancesOf = null;
  }

  focusList(first: boolean): void {
    const row = first ? '[role]' : '[tabindex="0"]';
    this.root?.querySelector<HTMLElement>(`#profiler-ranked-list ${row}, [aria-label="Waterfall"] ${row}`)?.focus();
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('profiler'), String(this.regex));
  }

  async openInSources(): Promise<void> {
    const detail = this.detail;
    if (!detail?.componentId || this.liveDisabled) return;
    const target = this.codeTarget;
    const result = await (detail.hook ? this.debugHost.openLifecycleHook(detail.componentId, detail.hook) : this.debugHost.openInSources(detail.componentId));
    if (result === true) return;
    this.announcer.announce(couldNotOpen(target, result));
  }

  async openInEditor(): Promise<void> {
    const detail = this.detail;
    if (!detail?.componentId || this.liveDisabled) return;
    await this.editor.open(detail.hook ? { kind: 'lifecycle', id: detail.componentId, hook: detail.hook, componentName: detail.name } : { kind: 'component', id: detail.componentId, componentName: detail.name });
  }

  showInComponents(): void {
    const id = this.detail?.componentId;
    if (!id || this.liveDisabled) return;
    this.shell?.selectComponent(id);
  }

  async copyUrl(): Promise<void> {
    const url = this.detail?.url;
    if (!url) return;
    this.announcer.announce((await writeClipboard(url, 'the URL')) ?? 'Copied the URL');
  }

  // Keyboard

  onActivityKey(event: KeyboardEvent): boolean {
    const list = event.currentTarget as HTMLElement;
    const items = this.activityItems;
    return listKeydown(event, {
      count: items.length,
      at: items.findIndex((item) => item.index === this.selectedActivity),
      select: (index) => {
        this.selectActivity(items[index].index);
        focusRow(list, index);
      },
      detail: () => this.viewRow ?? this.viewPane,
    });
  }

  onViewKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => this.focusById(`profiler-activity-${this.selectedActivity}`));
  }

  readonly enterDetail = (): void => focusLater(() => this.detailPane);

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => focusLater(() => this.viewRow));
  }

  /** The tab stop of the shown rows: Waterfall, Ranked or Slow interactions */
  private get viewRow(): HTMLElement | null {
    return this.viewPane?.querySelector<HTMLElement>(':is([role="treeitem"], [role="option"])[tabindex="0"]') ?? null;
  }

  onInteractionKey(event: KeyboardEvent): boolean {
    const list = event.currentTarget as HTMLElement;
    return listKeydown(event, {
      count: this.interactions.length,
      at: this.selectedInteraction,
      select: (index) => {
        this.selectInteraction(index);
        focusRow(list, index);
      },
      detail: () => this.detailPane,
    });
  }

  onRankedKey(event: KeyboardEvent): boolean {
    const list = event.currentTarget as HTMLElement;
    const items = this.rankedItems;
    return listKeydown(event, {
      count: items.length,
      at: items.findIndex((item) => item.key === this.rankedTabStop),
      select: (index) => {
        this.selectRanked(items[index].key);
        focusRow(list, index);
      },
      detail: () => this.detailPane,
    });
  }

  // Internals

  private chooseFile(purpose: 'load' | 'compare'): void {
    if (this.recording) return;
    this.fileChosenFor = purpose;
    this.fileInput?.click();
  }

  private async readFile(file: File): Promise<SavedProfile | null> {
    const parsed = await readProfileFile(file);
    if ('error' in parsed) {
      this.fileError = parsed.error;
      return null;
    }
    this.fileError = null;
    return parsed;
  }

  private comparisonItem(row: ProfileComparisonRow): ComparisonItem {
    const change = Math.round(row.change * 10) / 10;
    return {
      key: row.key,
      component: row.component,
      step: row.step,
      before: side(row.before),
      after: side(row.after),
      change: changeText(change),
      changeClass: !isRealChange(change, row.before) ? '' : change > 0 ? 'diff-up' : 'diff-down',
    };
  }

  private focusById(id: string): void {
    queueMicrotask(() => this.root?.querySelector<HTMLElement>(`[id="${id}"]`)?.focus());
  }

  private interactionDetail(interaction: SlowInteraction | undefined): Detail | null {
    if (!interaction) return null;
    const { type, target, componentId, componentName, script } = interaction;
    const activities = this.profile!.activities;
    const activity = activityOf(activities, interaction);
    const scriptName = script && interactionScriptText(script, interaction, activities[activity]);
    const updated = updatedIn(activities[activity], interaction);
    const lines = [
      componentName ? `${type} on ${target} in ${componentName}` : `${type} on ${target}`,
      `${formatWholeMs(interaction.duration)}: input delay ${formatWholeMs(interaction.inputDelay)}, processing ${formatWholeMs(interaction.processing)}, presentation ${formatWholeMs(interaction.presentation)}`,
      ...(scriptName ? [`Longest script: ${scriptName} (${formatWholeMs(script.duration)})`] : []),
      ...(updated.length ? [`Updated: ${updated.join(', ')}`] : []),
    ];
    return { lines, componentId, name: componentName, script, method: calledMethodOf(scriptName, interaction), ...(activity >= 0 ? { activity } : {}) };
  }

  private frameDetail({ label, frame, handler }: FrameSpan): Detail {
    const { blocking, script } = frame;
    return {
      lines: [`${label} · ${formatWholeMs(frame.duration)}`, script ? `Longest script: ${frameScriptText(script, frame, this.interactions, this.currentActivity!)} (${formatWholeMs(script.duration)})` : 'no script attribution'],
      script,
      method: calledMethodOf(handler, onlyInteractionOf(frame, this.interactions)),
      mostTime: this.mostTime,
      scriptFacts: [`blocking ${formatWholeMs(blocking)}`, ...(script?.url ? [fileOf(script.url)] : [])].join(' · '),
    };
  }

  /** A row by component leads to its instances; of a single one there is no list, and Select in Components stands there */
  private instancesTarget({ name, count, ids }: RankedComponent): Pick<Detail, 'instancesOf' | 'noSelect'> {
    if (count > 1) return { instancesOf: name };
    return this.loaded || ids.some((id) => id in this.presentNames) ? {} : { noSelect: true };
  }

  private keyNumbers(item: RankedComponent): Pick<Detail, 'numbers' | 'share'> {
    const numbers = [
      ...part(item.own, formatMs).map((value) => ({ label: 'Own time', value })),
      ...part(item.updates, formatNumber).map((value) => ({ label: 'Updates', value })),
      // beside a total from elsewhere it would point away from the cause
      ...part(item.update < item.total / 10 ? 0 : item.average, formatMs).map((value) => ({ label: 'Average update', value })),
      ...part(item.waiting, formatMs).map((value) => ({ label: 'Waiting', value })),
      ...part(item.requests, formatNumber).map((value) => ({ label: 'Requests', value })),
    ];
    const { time } = this.ranking;
    const cut = this.profile?.truncated ? '. The recording was cut at its limit.' : '';
    return { numbers, share: time && item.waiting <= item.total ? `${percent(item.total, time)} of all component time in this ${this.scope}${cut}` : undefined };
  }

  private spanDetail(span: WaterfallSpan, spans: WaterfallSpan[]): Detail {
    const detail = this.rowDetail(span, spans);
    const [first, ...rest] = detail.lines;
    return stillWaiting(span, this.profile!.stoppedAt) ? { ...detail, lines: [`${first} · ${STILL_WAITING}`, ...rest] } : detail;
  }

  private rowDetail(span: WaterfallSpan, spans: WaterfallSpan[]): Detail {
    const time = formatMs(duration(span));
    const byId = new Map(spans.map((s) => [s.id, s]));
    const component = { componentId: span.componentId, name: span.name };
    switch (span.kind) {
      case 'activate':
      case 'deactivate': {
        const children = childrenOf(spans);
        let parent = byId.get(span.parent!);
        while (parent && !isActivation(parent)) parent = byId.get(parent.parent!);
        const line = [span.name, kindWord(span.kind, this.v1), time, ...part(ownTime(span, children), (n) => `own ${formatMs(n)}`), ...part(aureliaTime(span, children), (n) => `Aurelia ${formatMs(n)}`), ...part(span.ownUpdates, (n) => `updates inside ${formatMs(n)}`), ...part(span.waiting, (n) => `waiting ${formatMs(n)}`), ...(parent ? [`parent ${parent.name}`] : [])];
        let longest: { hook: string; request: WaterfallSpan; overlap: number } | undefined;
        // router hooks sit under the navigation, not the activation, so match the component
        for (const hook of spans) {
          const wait = isHookRow(hook) && hook.componentId === span.componentId ? waitedFor(hook, spans)[0] : undefined;
          if (wait && wait.overlap > (longest?.overlap ?? 0)) longest = { hook: hook.label, ...wait };
        }
        return { lines: [line.join(' · '), ...(longest ? [`${longest.hook}() waits for ${longest.request.label}`] : [])], ...component, code: true };
      }
      case 'hook':
      case 'router-hook': {
        const waits = waitedFor(span, spans);
        const waited = new Set(waits.map((w) => w.request));
        const started = spans.filter((s) => s.request?.by?.spanId === span.id && !waited.has(s)).length;
        const line = [span.name, `${span.label}()`, time, ...part(ownTime(span, childrenOf(spans)), (n) => `own ${formatMs(n)}`), ...part(span.ownUpdates, (n) => `updates inside ${formatMs(n)}`), ...part(span.waiting, (n) => `waiting ${formatMs(n)}`), ...part(started, (n) => `started ${plural(n, 'request')}`)];
        const waitLines = waits.slice(0, 3).map((w) => `waits for ${w.request.label} (${formatMs(w.overlap)})`);
        return { lines: [line.join(' · '), ...waitLines, ...(waits.length > 3 ? [`and ${formatNumber(waits.length - 3)} more`] : [])], ...component, ...hookSource(span.label), code: true };
      }
      case 'request':
        return this.requestDetail(span, byId);
      case 'navigation':
        return { lines: [[rowName(span), time, ...(span.error ? [span.error === 'cancelled' ? 'cancelled' : `failed: ${span.error}`] : stillWaiting(span, this.profile!.stoppedAt) ? [] : ['ended'])].join(' · ')] };
      case 'update':
        return { lines: [`${span.name} · ${plural(span.count ?? 0, 'binding update')} · ${time}`, ...(span.bindings ?? []).map(bindingLine), ...(span.moreBindings ? [`and ${formatNumber(span.moreBindings)} more`] : [])], ...component };
      case 'compile':
        return { lines: [`${span.label} · ${time} · first use only`] };
      default:
        return { lines: [`${span.label} · ${time}`] };
    }
  }

  private requestDetail(span: WaterfallSpan, byId: Map<number, WaterfallSpan>): Detail {
    const request = span.request!;
    const owner = request.by ? byId.get(request.by.spanId) : undefined;
    const ownerText = owner && rowName(owner, this.v1);
    const by = !ownerText ? 'not started by a component hook' : request.by!.how === 'in' ? `started in ${ownerText}` : `probably started by ${ownerText} (it was waiting at the time)`;
    const first = [span.label, ...(request.failed ? ['failed'] : request.status ? [String(request.status)] : []), formatMs(duration(span)), by, ...(request.endsAt === 'headers' ? ['time until the response headers arrived'] : []), ...(request.read ? [`read ${formatMs(request.read.end - request.read.start)}`] : [])];
    const lines = [first.join(' · '), request.url];
    const timing = request.timing;
    if (timing === 'hidden') lines.push(HIDDEN_TIMING);
    else if (timing) {
      const line = [...part(timing.connect, (n) => `connect ${formatMs(n)}`), ...part(timing.waitingForServer, (n) => `waiting for server ${formatMs(n)}`), ...part(timing.download, (n) => `download ${formatMs(n)}`)];
      if (line.length) lines.push(line.join(' · '));
    }
    return { lines, url: request.url };
  }

  private show(profile: ProfileSnapshotV3, message?: string): void {
    this.comparison = null;
    this.profile = profile;
    this.selectActivity(Math.max(0, longestActivity(profile)));
    const count = profile.activities.length;
    this.announcer.announce(message ?? (this.hasResults ? `Recording stopped, ${plural(count, 'activity', 'activities')}` : NOTHING_RECORDED));
  }

  /** Aurelia 1 words for activations, from the page the profile was recorded or loaded from */
  get v1(): boolean {
    return this.page.aureliaVersion === 1;
  }

  private get aureliaVersion(): SavedProfile['page']['aureliaVersion'] {
    const version = this.shell?.status.version;
    return version === 1 || version === 2 ? version : null;
  }

  private readPage(): Promise<SavedProfile['page']> {
    return this.debugHost.getPageUrl().then((url) => ({ url, aureliaVersion: this.aureliaVersion }));
  }

  private async refreshPresent(): Promise<void> {
    const tree = await this.debugHost.getComponentTreeV2();
    const names: Record<string, string> = {};
    if (tree && !isHookCallError(tree)) collectNames(tree.apps, names);
    this.presentNames = names;
  }

  private fail(message: string, retry: () => Promise<void>): void {
    this.error = message;
    this.retryAction = retry;
  }

  private recordingText(activities: number): string {
    return `Recording… ${Math.floor((Date.now() - this.startedAt) / 1000)} s, ${plural(activities, 'activity', 'activities')}`;
  }

  private get visible(): boolean {
    return !!this.root?.isConnected && !this.root.closest('[hidden]') && document.visibilityState !== 'hidden';
  }

  private async poll(): Promise<void> {
    if (this.visible) await this.readRecordingEnd();
  }

  /** Reads the status once, also while the tab is hidden, and stops with the page */
  async readRecordingEnd(): Promise<void> {
    if (!this.recording) return;
    const status = await this.debugHost.getProfilingStatus();
    if (!this.recording || isHookCallError(status)) return;
    if (status.recording) {
      this.awaitingReload = false;
      if (this.reloadWaitTimer) clearTimeout(this.reloadWaitTimer);
      this.reloadWaitTimer = null;
      this.liveText = this.recordingText(status.activities);
    } else if (!this.awaitingReload) await this.stop();
  }

  private stopPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.reloadWaitTimer) clearTimeout(this.reloadWaitTimer);
    this.pollTimer = this.reloadWaitTimer = null;
  }
}
