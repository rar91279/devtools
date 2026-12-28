import { observable, resolve, watch } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { INVALID_REGEX, matchesText, regexPrefKey, textMatcher, type TextMatcher } from '../../sidebar/text-match';
import { TypingPause } from '../../sidebar/typing-pause';
import { formatNumber, plural } from '../../shared/notation';
import { frameKey } from '../../shared/frame-key';
import type { SourceSite } from '../../shared/types';
import { componentGone } from '../component-gone';
import { selectTitle } from '../select-title';
import { facts, type Fact } from '../facts';
import { detailKeydown, focusRow, listKeydown } from '../../sidebar/list-keys';
import type { ProblemLog } from '../problem-log';
import { placed, type Problem, type Severity } from '../../shared/problems';
import { COMPONENT_GONE, clearTitle, couldNot, noMatch, opensWith } from '../../shared/sentences';

export interface ProblemsShell {
  problems: ProblemLog;
  tabs?: { id: string; recording?: boolean }[];
  timelineTab?: { errorRowId(t: number, message: string): string | null } | null;
  readProblems(): Promise<void>;
  onProblemsCleared(): void;
  selectComponent(componentId: string): void;
  showTab(id: string): void;
  showTimelineRow(rowId: string, t: number): void;
}

export type ProblemView = 'all' | Severity;

const VIEWS: Array<{ view: ProblemView; label: string; title: string }> = [
  { view: 'all', label: 'All', title: 'Show errors and warnings' },
  { view: 'error', label: 'Errors', title: 'Show only errors' },
  { view: 'warning', label: 'Warnings', title: 'Show only warnings, unregistered elements and mixed versions' },
];

const inView = (problem: Problem, view: ProblemView): boolean => view === 'all' || problem.severity === view;

/** Errors, warnings and unregistered elements of the page in one list; known without a recording */
export class ProblemsTab {
  shell: ProblemsShell | null = null;
  pickedView: ProblemView = 'all';
  @observable filterText = '';
  filter = '';
  regex = readPref(regexPrefKey('problems'), parseBoolean, false);
  selectedKey: string | null = null;
  gone = false;
  readonly opens = opensWith('Select in Components');
  error: string | null = null;
  list: HTMLElement | null = null;
  filterInput: HTMLInputElement | null = null;
  detail: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);

  readonly formatNumber = formatNumber;
  readonly typing = new TypingPause((text) => (this.filter = text));
  readonly statusRefresh = { things: 'problems', run: () => this.shell?.readProblems() };

  activate(shell: ProblemsShell): void {
    this.shell = shell;
  }

  detaching(): void {
    this.typing.cancel();
  }

  get clearTitle(): string {
    return clearTitle(!!this.problems.length, 'Clear problems');
  }

  get problems(): Problem[] {
    const { sites } = this.debugHost;
    return (this.shell?.problems.rows ?? []).map((problem) => {
      // A warning is printed by Aurelia itself, so in a bundle its first frame is not yours
      const isWarning = problem.rowId !== null;
      const site = isWarning ? (sites.firstAppSite(problem.stack) ?? null) : problem.site;
      const place = site && sites.known(site);
      if (place) return placed({ ...problem, site }, place);
      return isWarning ? placed({ ...problem, site: null }, { file: '', line: null }) : problem;
    });
  }

  /** One kind alone needs no choice */
  get showViews(): boolean {
    return this.problems.some(({ severity }) => severity === 'error') && this.problems.some(({ severity }) => severity === 'warning');
  }

  get view(): ProblemView {
    return this.showViews ? this.pickedView : 'all';
  }

  get matcher(): TextMatcher {
    return textMatcher(this.filter, this.regex);
  }

  get filterTitle(): string {
    return this.matcher.invalid ? INVALID_REGEX : '';
  }

  private get matches(): Problem[] {
    const matcher = this.matcher;
    return this.problems.filter(({ search }) => matcher.test(search));
  }

  get visible(): Problem[] {
    const { view } = this;
    const visible = this.matches.filter((problem) => inView(problem, view));
    for (const { site } of visible) if (site) this.debugHost.sites.ask(site);
    return visible;
  }

  get chips(): Array<{ view: ProblemView; label: string; count: number; title: string }> {
    return VIEWS.map((entry) => ({ ...entry, count: this.matches.filter((problem) => inView(problem, entry.view)).length }));
  }

  get matchText(): string {
    return this.filter ? matchesText(this.visible.length) : '';
  }

  get statusItems(): string[] {
    const all = this.problems.length;
    const shown = this.visible.length;
    return [plural(all, 'problem'), ...(shown === all ? [] : [`${formatNumber(shown)} shown`])];
  }

  /** Aurelia warnings are caught only by the Timeline, so without it their absence says nothing */
  get showWarningsNote(): boolean {
    if (this.shell?.tabs?.some(({ id, recording }) => id === 'timeline' && recording)) return false;
    return this.view === 'warning' || (!this.filter && !this.problems.some(({ severity }) => severity === 'warning'));
  }

  get noMatchText(): string {
    return noMatch('problems', this.filter);
  }

  get noMatches(): boolean {
    return this.problems.length > 0 && !this.visible.length;
  }

  get selected(): Problem | null {
    return this.problems.find(({ key }) => key === this.selectedKey) ?? null;
  }

  get tabStopKey(): string | null {
    const { visible, selectedKey } = this;
    return visible.some(({ key }) => key === selectedKey) ? selectedKey : (visible[0]?.key ?? null);
  }

  get meta(): string {
    const problem = this.selected;
    return problem ? [problem.time, problem.kind, problem.countText].filter(Boolean).join(' · ') : '';
  }

  get detailFacts(): Fact[] {
    const problem = this.selected;
    return problem ? facts({ Component: problem.componentName || undefined, Route: problem.route || undefined }) : [];
  }

  get docsLabel(): string {
    return this.selected?.code ? `${this.selected.code} docs` : 'Docs';
  }

  get selectTitle(): string {
    return this.gone ? COMPONENT_GONE : selectTitle(this.selected?.componentName);
  }

  /** The Timeline row the newest of the selected problem was recorded as */
  get timelineRow(): string | null {
    const problem = this.selected;
    if (!problem || problem.t === null) return null;
    return problem.rowId ?? this.shell?.timelineTab?.errorRowId(problem.t, problem.message) ?? null;
  }

  select(problem: Problem): void {
    // Selecting another row checks its component through the watch
    if (problem.key === this.selectedKey) void this.checkComponent();
    this.selectedKey = problem.key;
  }

  /** Another page or frame */
  @watch((tab: ProblemsTab) => tab.shell?.problems.page)
  clearSelection(): void {
    this.selectedKey = null;
  }

  /** A repeat of the selected problem can come from another instance */
  @watch((tab: ProblemsTab) => JSON.stringify([tab.selected?.key, tab.selected?.componentId]))
  componentChanged(): void {
    this.gone = false;
    void this.checkComponent();
  }

  private async checkComponent(): Promise<void> {
    const { key, componentId } = this.selected ?? {};
    const gone = !!componentId && (await componentGone(this.debugHost, componentId));
    if (this.selected?.key === key && this.selected?.componentId === componentId) this.gone = gone;
  }

  showComponent(): void {
    const id = this.selected?.componentId;
    if (id && !this.gone) this.shell?.selectComponent(frameKey(id, this.debugHost.frameURL));
  }

  showInTimeline(): void {
    const { selected, timelineRow } = this;
    if (selected && timelineRow) this.shell?.showTimelineRow(timelineRow, selected.t ?? 0);
  }

  async openSite(site: SourceSite | null = this.selected?.site ?? null): Promise<void> {
    if (site) this.announcer.announce((await this.debugHost.openSourceSite(site)).message);
  }

  async openSiteInEditor(site: SourceSite | null = this.selected?.site ?? null): Promise<void> {
    if (site) await this.editor.open({ kind: 'site', site });
  }

  async clear(): Promise<void> {
    const failed = await this.shell?.problems.clear();
    this.error = failed ? couldNot('clear the problems', failed) : null;
    if (failed) return;
    this.shell?.onProblemsCleared();
    this.announcer.announce('Problems cleared');
  }

  filterTextChanged(): void {
    this.typing.run(this.filterText);
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('problems'), String(this.regex));
  }

  showAll(): void {
    this.filterText = this.filter = '';
    this.pickedView = 'all';
    this.filterInput?.focus();
  }

  focusList(first: boolean): void {
    const key = first ? this.visible[0]?.key : this.tabStopKey;
    this.moveTo(key ?? null);
  }

  private moveTo(key: string | null): void {
    const index = this.visible.findIndex((problem) => problem.key === key);
    if (index < 0) return;
    if (key !== this.selectedKey) this.select(this.visible[index]);
    focusRow(this.list, index);
  }

  onListKeydown(event: KeyboardEvent): boolean {
    const { visible } = this;
    return listKeydown(event, {
      count: visible.length,
      at: visible.findIndex((problem) => problem.key === this.tabStopKey),
      select: (index) => this.moveTo(visible[index].key),
      detail: () => this.detail,
      open: () => this.showComponent(),
    });
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => focusRow(this.list));
  }
}
