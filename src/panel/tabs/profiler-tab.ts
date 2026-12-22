import { isClearShortcut, isFindShortcut } from '../../shared/shortcuts';
import { computed, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { downloadJson } from '../download';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { Activity, BindingStat, ComponentNode, InteractionScript, ProfileSnapshotV3, SavedProfile, SlowInteraction, WaterfallSpan, isHookCallError } from '../../shared/types';
import { profileFileName, readProfileFile, saveProfileFile, savedAtText } from '../profile-file';
import { ProfileComparisonRow, compareActivities, matchActivity } from '../profile-compare';
import { PREF_PROFILER_GROUP, parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { TableColumns } from '../table-columns';
import { RankedComponent, activityAt, aureliaTime, activityText, childrenOf, kindWord, spanAt, duration, formatMs, groupRanked, isActivation, isHookRow, longestActivity, ownTime, rankActivity, rowName, scriptText, spansMatching, tinyOr, waitedFor, waterfallRows } from '../../shared/profile';
import { INVALID_REGEX, regexPrefKey, textMatcher, TextMatcher } from '../../sidebar/text-match';
import { matchesText } from '../status';
import { causeParent } from './origin-note';

export const STATUS_POLL_MS = 1000;
export const RELOAD_WAIT_MS = 5000;

export const EMPTY_TEXT = 'Press Record, use the app, then press Stop to see where the time went.';
export const NOTHING_RECORDED = 'Nothing was recorded. Use the app while recording.';
export const GONE_TITLE = 'This component is no longer on the page.';
export const HIDDEN_TIMING = 'The server hides timing details (no Timing-Allow-Origin header).';
export const LOADED_TITLE = 'Not available for a loaded profile';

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
  selectComponent(componentId: string): void;
  showTab?(id: string): void;
  showTimelineAt?(t: number): void;
  showTimelineRow?(rowId: string, t: number): void;
  setRecording?(tabId: string, recording: boolean): void;
}

export interface ActivityItem {
  index: number;
  domId: string;
  text: string;
  ms: string;
  /** The longest frame, only when it outlasts the activity */
  frame?: string;
  label: string;
}

export interface RankedItem extends RankedComponent {
  domId: string;
  countText: string;
  ownText: string;
  waitingText: string;
  requestsText: string;
  ariaLabel: string;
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
  /** A slow interaction: the activity it overlaps and its longest script. */
  activity?: number;
  script?: InteractionScript;
}

export interface LongFrameItem {
  text: string;
  title: string;
  script?: InteractionScript;
  sourcesTitle: string;
  editorTitle: string;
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

type View = 'waterfall' | 'ranked';

const plural = (n: number, word: string, many = `${word}s`): string => `${n} ${n === 1 ? word : many}`;
const ms = (n: number): string => `${formatMs(n)} ms`;
const bindingLine = (b: BindingStat): string => `${b.target ? `${b.expression} → ${b.target}` : b.expression} · ${plural(b.count, 'time')} · ${ms(b.time)}`;
const wholeMs = (n: number): string => `${Math.round(n)} ms`;
const share = (n: number, of: number): string => `${(n / of) * 100}%`;
const fileOf = (url: string): string => url.replace(/[?#].*$/, '').split('/').pop() || url;
const oneDecimal = (n: number): string => `${tinyOr(n, n.toFixed(1))} ms`;
const changeText = (n: number): string => (n === 0 ? '0 ms' : `${n > 0 ? '+' : '−'}${oneDecimal(Math.abs(n))}`);
const side = (n: number | null): string => (n === null ? '–' : oneDecimal(n));
const isRealChange = (change: number, before: number | null): boolean => Math.abs(change) >= 1 && (before === null || Math.abs(change) >= 0.1 * before);
const part = (n: number | undefined, text: (n: number) => string): string[] => (n ? [text(n)] : []);

function collectNames(nodes: ComponentNode[], into: Record<string, string>): void {
  for (const node of nodes) {
    into[node.componentId] = node.name;
    collectNames(node.children, into);
  }
}

export class ProfilerTab {
  shell: ProfilerShell | null = null;

  recording = false;
  profile: ProfileSnapshotV3 | null = null;
  error: string | null = null;
  liveText = '';
  view: View = 'waterfall';
  readonly rankedColumns = new TableColumns('profiler-ranked', 'name', [
    { id: 'name', label: 'Component' },
    { id: 'count', label: 'Count' },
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
  grouped = readPref(PREF_PROFILER_GROUP, parseBoolean, false);
  filterText = '';
  regex = readPref(regexPrefKey('profiler'), parseBoolean, false);
  instancesOf: string | null = null;
  filterInput: HTMLInputElement | null = null;
  selectedInteraction = 0;
  presentNames: Record<string, string> = {};
  page: SavedProfile['page'] = { url: '', aureliaVersion: null };
  loaded: { name: string; line: string } | null = null;
  fileError: string | null = null;
  fileInput: HTMLInputElement | null = null;
  comparison: Comparison | null = null;
  comparedIndex = -1;

  root: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private retryAction: (() => Promise<void>) | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private fileChosenFor: 'load' | 'compare' = 'load';
  private recorded: { profile: ProfileSnapshotV3 | null; page: SavedProfile['page'] } | null = null;
  private recordingPage: Promise<SavedProfile['page']> | null = null;
  private detached = false;
  // After Reload and profile the old page answers until it unloads; its "not recording" must not stop the new recording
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
    window.addEventListener('keydown', this.onWindowKeydown, true);
    if (!this.fileOnly) void this.readRecordingState();
  }

  detaching(): void {
    this.detached = true;
    window.removeEventListener('keydown', this.onWindowKeydown, true);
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

  get hasResults(): boolean {
    return !!this.profile && (this.profile.activities.length > 0 || this.profile.otherRequests.length > 0 || this.interactions.length > 0);
  }

  get emptyText(): string | null {
    if (this.recording || this.error) return null;
    if (!this.profile) return EMPTY_TEXT;
    return this.hasResults ? null : NOTHING_RECORDED;
  }

  get truncatedText(): string | null {
    const truncated = this.profile?.truncated;
    if (!truncated) return null;
    return truncated === 'activities' ? 'Recording stopped at the limit of 500 activities.' : 'Recording stopped at the limit of 20,000 spans.';
  }

  get activityItems(): ActivityItem[] {
    const profile = this.profile;
    if (!profile) return [];
    const v1 = this.v1;
    const items: ActivityItem[] = profile.activities.map((activity, index) => {
      const longest = Math.max(0, ...(activity.frames ?? []).map((f) => f.duration));
      const frame = longest > duration(activity) ? `${wholeMs(longest)} frame` : undefined;
      return {
        index,
        domId: `profiler-activity-${index}`,
        text: activityText(activity, v1),
        ms: ms(duration(activity)),
        frame,
        label: `${activityText(activity, v1)}, ${ms(duration(activity))}${activity.cut ? ', cut at 30 s' : ''}${frame ? `, longest frame ${wholeMs(longest)}` : ''}`,
      };
    });
    if (profile.otherRequests.length) {
      const text = `Other requests (${profile.otherRequests.length})`;
      items.push({ index: profile.activities.length, domId: 'profiler-activity-other', text, ms: '', label: text });
    }
    if (this.interactions.length) {
      const text = `Slow interactions (${this.interactions.length})`;
      items.push({ index: profile.activities.length + 1, domId: 'profiler-activity-interactions', text, ms: '', label: text });
    }
    return items;
  }

  get interactions(): SlowInteraction[] {
    return this.profile?.interactions ?? [];
  }

  get showingInteractions(): boolean {
    return !!this.profile && this.interactions.length > 0 && this.selectedActivity === this.profile.activities.length + 1;
  }

  get longFrameItems(): LongFrameItem[] {
    const loaded = this.loaded;
    const editorUnavailable = this.editor.unavailableReason;
    const activity = this.showingInteractions ? undefined : this.currentActivity;
    return (activity?.frames ?? []).map(({ duration, blocking, script }) => ({
      text: `${wholeMs(duration)} frame · ${script ? `Longest script: ${scriptText(script, activity)} (${wholeMs(script.duration)})` : 'no script attribution'}`,
      title: [`blocking ${wholeMs(blocking)}`, ...(script?.url ? [fileOf(script.url)] : [])].join(' · '),
      script: script?.url ? script : undefined,
      sourcesTitle: loaded ? LOADED_TITLE : `Open ${script?.name} in Sources`,
      editorTitle: loaded ? LOADED_TITLE : (editorUnavailable ?? `Open ${script?.name} in your editor`),
    }));
  }

  get showComparison(): boolean {
    return !!this.comparison && !!this.currentActivity;
  }

  get showWaterfall(): boolean {
    return !this.showingInteractions && !this.showComparison && this.view === 'waterfall';
  }

  get showRanked(): boolean {
    return !this.showingInteractions && !this.showComparison && this.view === 'ranked';
  }

  get comparedOptions(): { index: number; text: string }[] {
    return (this.comparison?.profile.activities ?? []).map((a, index) => ({ index, text: activityText(a, this.v1) }));
  }

  get comparisonResult(): { items: ComparisonItem[]; moreText: string | null; unchangedText: string | null } {
    const after = this.currentActivity;
    const before = this.comparison?.profile;
    if (!after || !before) return { items: [], moreText: null, unchangedText: null };
    const { rows, more, unchanged } = compareActivities(before.activities[this.comparedIndex] ?? null, after);
    return { items: rows.map((row) => this.comparisonItem(row)), moreText: more ? `and ${more} more` : null, unchangedText: unchanged ? `${unchanged} unchanged` : null };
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
      msText: wholeMs(i.duration),
      label: `${i.type} on ${i.target}, ${wholeMs(i.duration)}`,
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
    if (activity?.cause && this.profile) this.shell?.showTimelineRow?.(activity.cause.rowId, this.profile.timeOrigin + activity.start);
  }

  get currentSpans(): WaterfallSpan[] {
    return this.currentActivity?.spans ?? (this.profile && this.selectedActivity === this.profile.activities.length ? this.profile.otherRequests : []);
  }

  get axisStart(): number {
    return this.currentActivity?.start ?? Math.min(...this.currentSpans.map((s) => s.start));
  }

  get axisEnd(): number {
    return Math.max(this.currentActivity?.end ?? -Infinity, ...this.currentSpans.map((s) => s.end));
  }

  /** The selected navigation row, else the selected activity, as a Timeline moment. */
  get timelineTarget(): { t: number; name: string } | null {
    const activity = this.currentActivity;
    if (!activity || !this.profile) return null;
    const span = this.view === 'waterfall' ? activity.spans.find((s) => s.id === this.selectedSpanId && s.kind === 'navigation') : undefined;
    return span ? { t: this.profile.timeOrigin + span.start, name: rowName(span) } : { t: this.profile.timeOrigin + activity.start, name: activityText(activity, this.v1) };
  }

  get matcher(): TextMatcher {
    return textMatcher(this.filterText.trim(), this.regex);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : '';
  }

  get filterShown(): boolean {
    return this.hasResults && (this.showWaterfall || this.showRanked);
  }

  /** Null without filter text, so the Waterfall shows every row; computed so the status line and the Waterfall pass the same test to spansMatching's cache */
  @computed({ deps: ['filterText', 'regex'], flush: 'sync' })
  get spanFilter(): ((text: string) => boolean) | null {
    const matcher = this.matcher;
    return this.filterText.trim() ? (text) => matcher.test(text) : null;
  }

  get rankedItems(): RankedItem[] {
    const query = this.filterText.trim().toLowerCase();
    const matcher = this.matcher;
    const grouped = this.grouped;
    const exact = query === this.instancesOf?.toLowerCase();
    return (grouped ? groupRanked : rankActivity)(this.currentSpans)
      .filter((item) => (exact ? item.name.toLowerCase() === query : matcher.test(item.name)))
      .map((item) => ({
        ...item,
        domId: `profiler-ranked-${item.key}`,
        countText: String(item.count),
        ownText: item.own ? ms(item.own) : '–',
        waitingText: item.waiting ? ms(item.waiting) : '–',
        requestsText: item.requests ? String(item.requests) : '–',
        ariaLabel: [item.name, ...(grouped ? [plural(item.count, 'instance')] : []), ...part(item.own, (n) => `own ${ms(n)}`), ...part(item.waiting, (n) => `waiting ${ms(n)}`), ...part(item.requests, (n) => plural(n, 'request')), ...part(item.waitsFor, (n) => `waits for ${plural(n, 'request')}`)].join(', '),
      }));
  }

  get statusMatch(): string {
    const filter = this.spanFilter;
    if (!filter || !this.filterShown) return '';
    return matchesText(this.view === 'waterfall' ? spansMatching(this.currentSpans, filter, this.v1).matches : this.rankedItems.length);
  }

  get statusItems(): string[] {
    return [plural(this.profile?.activities.length ?? 0, 'activity', 'activities')];
  }

  get rankedEmptyText(): string | null {
    const query = this.filterText.trim();
    return query && !this.rankedItems.length ? `No component matches "${query}".` : null;
  }

  get rankedTabStop(): string | null {
    const items = this.rankedItems;
    return items.some((item) => item.key === this.selectedRankedKey) ? this.selectedRankedKey : (items[0]?.key ?? null);
  }

  get detail(): Detail | null {
    if (this.showingInteractions) return this.interactionDetail(this.interactions[this.selectedInteraction]);
    const spans = this.currentSpans;
    if (this.view === 'ranked') {
      const item = this.rankedItems.find((r) => r.key === this.selectedRankedKey);
      if (!item) return null;
      if (this.grouped) return { lines: [`${plural(item.count, 'instance')} of ${item.name} in this activity.`], instancesOf: item.name };
      // the list's own time sums every row of the component, so it is labelled apart from the activation's own time
      const summary = [item.name, ...part(item.own, (n) => `own ${ms(n)} in this activity`), ...part(item.waiting, (n) => `waiting ${ms(n)}`), ...part(item.requests, (n) => plural(n, 'request')), ...part(item.waitsFor, (n) => `waits for ${plural(n, 'request')}`)].join(' · ');
      const activation = spans.find((s) => isActivation(s) && s.componentId === item.componentId);
      if (!activation) return { lines: [summary], componentId: item.componentId, name: item.name, code: true };
      const spanDetail = this.spanDetail(activation, spans);
      return { ...spanDetail, lines: [summary, ...spanDetail.lines] };
    }
    const span = spans.find((s) => s.id === this.selectedSpanId);
    return span ? this.spanDetail(span, spans) : null;
  }

  get detailHead(): { title: string; meta: string; lines: string[] } | null {
    const lines = this.detail?.lines;
    if (!lines?.length) return null;
    const [title, ...meta] = lines[0].split(' · ');
    return { title, meta: meta.join(' · '), lines: lines.slice(1) };
  }

  get componentGone(): boolean {
    const id = this.detail?.componentId;
    return !!id && !(id in this.presentNames);
  }

  get liveUnavailable(): string | null {
    return this.loaded ? LOADED_TITLE : this.componentGone ? GONE_TITLE : null;
  }

  get liveDisabled(): boolean {
    return this.liveUnavailable !== null;
  }

  get showInTimelineTitle(): string {
    return this.loaded ? LOADED_TITLE : 'Show this moment in the Timeline';
  }

  get canOpenScript(): boolean {
    return !!this.detail?.script?.url;
  }

  get scriptTitle(): string {
    const script = this.detail?.script;
    if (this.loaded) return LOADED_TITLE;
    return `Open ${script?.name} in Sources${script?.url ? ` (${fileOf(script.url)})` : ''}`;
  }

  get codeTarget(): string {
    const detail = this.detail;
    return detail?.hook ? `${detail.name}.${detail.hook}()` : (detail?.name ?? '');
  }

  get showInComponentsTitle(): string {
    return this.liveUnavailable ?? 'Select this component in the Components tab';
  }

  get openInSourcesTitle(): string {
    return this.liveUnavailable ?? (this.detail?.hook ? `Open ${this.codeTarget} in Sources` : `Open the ${this.codeTarget} class in Sources`);
  }

  get openInEditorTitle(): string {
    return this.liveUnavailable ?? this.editor.unavailableReason ?? (this.detail?.hook ? `Open ${this.codeTarget} in your editor` : `Open the ${this.codeTarget} class in your editor`);
  }

  // Actions

  private starting = false;

  async toggleRecording(): Promise<void> {
    await (this.recording ? this.stop() : this.start());
  }

  async start(): Promise<void> {
    if (this.starting) return;
    this.error = null;
    this.closeLoaded();
    this.closeComparison();
    this.starting = true;
    const result = await this.debugHost.startProfiling().finally(() => (this.starting = false));
    if (this.detached) return;
    if (isHookCallError(result)) {
      this.fail(result.error, () => this.start());
      return;
    }
    this.recordingPage = this.readPage();
    this.profile = null;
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

  // A tab that mounts while the page records (after Reload and profile or a remount) shows Stop; the seconds count from mount
  private async readRecordingState(): Promise<void> {
    const status = await this.debugHost.getProfilingStatus();
    if (this.detached || this.recording || isHookCallError(status) || !status.recording) return;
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
    if (isHookCallError(result) && result.error !== 'not recording') return this.fail(result.error, () => this.stop());
    this.page = await (this.recordingPage ?? this.readPage());
    this.recordingPage = null;
    if (isHookCallError(result)) return this.show({ version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 0, truncated: false, activities: [], otherRequests: [] });
    this.show(result);
    await this.refreshPresent();
  }

  async reloadAndProfile(): Promise<void> {
    if (this.starting) return;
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
    if (!reloaded) return this.fail('Could not reload the page', () => this.reloadAndProfile());
    this.recordingPage = Promise.resolve(page);
    this.error = null;
    this.closeLoaded();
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
    this.closeLoaded();
    this.closeComparison();
    this.profile = null;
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
    this.chooseFile('load');
  }

  openCompare(): void {
    this.chooseFile('compare');
  }

  async onFileChosen(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (file) await (this.fileChosenFor === 'compare' ? this.compareFile(file) : this.loadFile(file));
  }

  async compareFile(file: File): Promise<void> {
    const after = this.currentActivity;
    if (this.recording || !this.profile) return;
    const parsed = await this.readFile(file);
    if (!parsed) return;
    this.comparison = { line: `Comparing with ${file.name} (saved ${savedAtText(parsed.savedAt)} from ${parsed.page.url}).`, profile: parsed.profile };
    this.comparedIndex = after ? (matchActivity(after, parsed.profile.activities) ?? -1) : -1;
    this.announcer.announce(`Comparing with ${file.name}`);
  }

  closeComparison(): void {
    this.comparison = null;
  }

  async loadFile(file: File): Promise<void> {
    if (this.recording) return;
    const parsed = await this.readFile(file);
    if (parsed) this.showSaved(file.name, parsed);
  }

  private showSaved(name: string, parsed: SavedProfile): void {
    if (!this.loaded) this.recorded = { profile: this.profile, page: this.page };
    this.fileError = this.error = null;
    this.loaded = { name, line: `Loaded from ${name} (saved ${savedAtText(parsed.savedAt)} from ${parsed.page.url}).` };
    this.page = parsed.page;
    this.show(parsed.profile, `Loaded ${name}`);
  }

  closeProfile(): void {
    this.closeLoaded();
    this.shell?.closeFileOnly?.();
  }

  closeLoaded(): void {
    const recorded = this.recorded;
    if (!this.loaded || !recorded) return;
    this.loaded = this.recorded = this.fileError = null;
    this.page = recorded.page;
    if (recorded.profile) this.show(recorded.profile, 'Closed the loaded profile');
    else this.profile = null;
  }

  async retry(): Promise<void> {
    const action = this.retryAction;
    this.retryAction = null;
    this.error = null;
    await action?.();
  }

  setView(view: View): void {
    this.view = view;
  }

  selectActivity(index: number): void {
    if (!this.activityItems.some((item) => item.index === index)) return;
    this.selectedActivity = index;
    this.selectedSpanId = waterfallRows(this.currentSpans, {})[0]?.span.id ?? null;
    this.selectedRankedKey = null;
    this.selectedInteraction = 0;
    const activity = this.currentActivity;
    if (this.comparison && activity) this.comparedIndex = matchActivity(activity, this.comparison.profile.activities) ?? -1;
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

  async openScript(): Promise<void> {
    const script = this.detail?.script;
    if (!script?.url || this.loaded) return;
    this.announcer.announce((await this.debugHost.openScriptAt(script.url, script.charPosition)).message);
  }

  async openFrameScript(script: InteractionScript): Promise<void> {
    if (this.loaded) return;
    this.announcer.announce((await this.debugHost.openScriptAt(script.url, script.charPosition)).message);
  }

  async openFrameInEditor(script: InteractionScript): Promise<void> {
    if (this.loaded) return;
    await this.editor.open({ kind: 'site', site: await this.debugHost.scriptSiteAt(script.url, script.charPosition) });
  }

  selectRanked(key: string): void {
    this.selectedRankedKey = key;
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

  onFilterInput(): void {
    this.instancesOf = null;
  }

  onFilterKey(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape') return true;
    if (this.filterText) this.filterText = '';
    else this.root?.querySelector<HTMLElement>('#profiler-ranked-list [tabindex="0"], [aria-label="Waterfall"] [tabindex="0"]')?.focus();
    event.preventDefault();
    return false;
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
    this.announcer.announce(isHookCallError(result) ? `Could not open ${target} in Sources: ${result.error}` : `Could not open ${target} in Sources. Reload the page with DevTools open and try again.`);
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
    const copied = await navigator.clipboard?.writeText(url).then(
      () => true,
      () => false
    );
    this.announcer.announce(copied ? 'URL copied' : 'Could not copy the URL');
  }

  // Keyboard

  onActivityKey(event: KeyboardEvent): boolean {
    const items = this.activityItems;
    const current = items.findIndex((item) => item.index === this.selectedActivity);
    const next = this.step(event.key, current, items.length);
    if (next === null) return true;
    this.selectActivity(items[next].index);
    this.focusById(items[next].domId);
    return false;
  }

  onInteractionKey(event: KeyboardEvent): boolean {
    const next = this.step(event.key, this.selectedInteraction, this.interactions.length);
    if (next === null) return true;
    this.selectInteraction(next);
    this.focusById(`profiler-interaction-${next}`);
    return false;
  }

  onRankedKey(event: KeyboardEvent): boolean {
    const items = this.rankedItems;
    const current = items.findIndex((item) => item.key === this.rankedTabStop);
    const next = this.step(event.key, current, items.length);
    if (next === null) return true;
    this.selectRanked(items[next].key);
    this.focusById(items[next].domId);
    return false;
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

  private step(key: string, current: number, count: number): number | null {
    if (!count) return null;
    if (key === 'ArrowUp') return Math.max(0, current - 1);
    if (key === 'ArrowDown') return Math.min(count - 1, current + 1);
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    return null;
  }

  private focusById(id: string): void {
    queueMicrotask(() => this.root?.querySelector<HTMLElement>(`[id="${id}"]`)?.focus());
  }

  private interactionDetail(interaction: SlowInteraction | undefined): Detail | null {
    if (!interaction) return null;
    const { type, target, componentId, componentName, script } = interaction;
    const end = interaction.start + interaction.duration;
    const activities = this.profile!.activities;
    const activity = activities.findIndex((a) => a.start <= end && a.end >= interaction.start);
    const counts = new Map<string, number>();
    for (const span of activities[activity]?.spans ?? []) if ((span.kind === 'update' || span.kind === 'activate') && span.name) counts.set(span.name, (counts.get(span.name) ?? 0) + 1);
    const updated = [...counts].map(([name, n]) => (n > 1 ? `${name} (${n} times)` : name));
    const lines = [
      componentName ? `${type} on ${target} in ${componentName}` : `${type} on ${target}`,
      `${wholeMs(interaction.duration)}: input delay ${wholeMs(interaction.inputDelay)}, processing ${wholeMs(interaction.processing)}, presentation ${wholeMs(interaction.presentation)}`,
      ...(script ? [`Longest script: ${scriptText(script, activities[activity])} (${wholeMs(script.duration)})`] : []),
      ...(updated.length ? [`Updated: ${updated.join(', ')}`] : []),
    ];
    return { lines, componentId, name: componentName, script, ...(activity >= 0 ? { activity } : {}) };
  }

  private spanDetail(span: WaterfallSpan, spans: WaterfallSpan[]): Detail {
    const time = ms(duration(span));
    const byId = new Map(spans.map((s) => [s.id, s]));
    const component = { componentId: span.componentId, name: span.name };
    switch (span.kind) {
      case 'activate':
      case 'deactivate': {
        const children = childrenOf(spans);
        let parent = byId.get(span.parent!);
        while (parent && !isActivation(parent)) parent = byId.get(parent.parent!);
        const line = [span.name, kindWord(span.kind, this.v1), time, ...part(ownTime(span, children), (n) => `own ${ms(n)}`), ...part(aureliaTime(span, children), (n) => `Aurelia ${ms(n)}`), ...part(span.ownUpdates, (n) => `updates inside ${ms(n)}`), ...part(span.waiting, (n) => `waiting ${ms(n)}`), ...(parent ? [`parent ${parent.name}`] : [])];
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
        const line = [span.name, `${span.label}()`, time, ...part(ownTime(span, childrenOf(spans)), (n) => `own ${ms(n)}`), ...part(span.ownUpdates, (n) => `updates inside ${ms(n)}`), ...part(span.waiting, (n) => `waiting ${ms(n)}`), ...part(started, (n) => `started ${plural(n, 'request')}`)];
        const waitLines = waits.slice(0, 3).map((w) => `waits for ${w.request.label} (${ms(w.overlap)})`);
        return { lines: [line.join(' · '), ...waitLines, ...(waits.length > 3 ? [`and ${waits.length - 3} more`] : [])], ...component, hook: span.label, code: true };
      }
      case 'request':
        return this.requestDetail(span, byId);
      case 'navigation':
        return { lines: [`${rowName(span)} · ${time} · ${!span.error ? 'ended' : span.error === 'cancelled' ? 'cancelled' : `failed: ${span.error}`}`] };
      case 'update':
        return { lines: [`${span.name} · ${plural(span.count ?? 0, 'binding update')} · ${time}`, ...(span.bindings ?? []).map(bindingLine), ...(span.moreBindings ? [`and ${span.moreBindings} more`] : [])], ...component };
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
    const first = [span.label, ...(request.failed ? ['failed'] : request.status ? [String(request.status)] : []), ms(duration(span)), by, ...(request.endsAt === 'headers' ? ['time until the response headers arrived'] : []), ...(request.read ? [`read ${ms(request.read.end - request.read.start)}`] : [])];
    const lines = [first.join(' · '), request.url];
    const timing = request.timing;
    if (timing === 'hidden') lines.push(HIDDEN_TIMING);
    else if (timing) {
      const line = [...part(timing.connect, (n) => `connect ${ms(n)}`), ...part(timing.waitingForServer, (n) => `waiting for server ${ms(n)}`), ...part(timing.download, (n) => `download ${ms(n)}`)];
      if (line.length) lines.push(line.join(' · '));
    }
    return { lines, url: request.url };
  }

  private show(profile: ProfileSnapshotV3, message?: string): void {
    this.comparison = null;
    this.profile = profile;
    this.selectActivity(Math.max(0, longestActivity(profile.activities)));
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
    if (!this.recording || !this.visible) return;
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

  // Window capture so a handled key never reaches the DevTools keyboard forwarder on document
  private readonly onWindowKeydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !this.root?.isConnected || this.root.closest('[hidden]')) return;
    if (isClearShortcut(event) && !this.recording && !this.fileOnly) this.clear();
    else if (isFindShortcut(event) && this.filterShown) this.filterInput?.focus();
    else if (!this.fileOnly && (event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'e') void (event.shiftKey ? this.reloadAndProfile() : this.toggleRecording());
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
}
