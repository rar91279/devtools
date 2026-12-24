import { observable, resolve, watch } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { parseBoolean, readPref, writePref } from '../../sidebar/preferences';
import { INVALID_REGEX, matchesText, regexPrefKey, textMatcher, type TextMatcher } from '../../sidebar/text-match';
import { TypingPause } from '../../sidebar/typing-pause';
import { frameKey } from '../../shared/frame-key';
import type { SourceSite } from '../../shared/types';
import { componentGone } from '../component-gone';
import { facts, type Fact } from '../facts';
import { focusSelected, listboxMove } from '../listbox';
import type { ProblemLog } from '../problem-log';
import type { Problem, Severity } from '../problems';
import { count } from '../status';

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
  error: string | null = null;
  list: HTMLElement | null = null;
  detail: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);

  readonly typing = new TypingPause((text) => (this.filter = text));
  readonly statusRefresh = { things: 'problems', run: () => this.shell?.readProblems() };

  activate(shell: ProblemsShell): void {
    this.shell = shell;
  }

  detaching(): void {
    this.typing.cancel();
  }

  get problems(): Problem[] {
    return this.shell?.problems.rows ?? [];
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
    return this.matches.filter((problem) => inView(problem, view));
  }

  get chips(): Array<{ view: ProblemView; text: string; title: string }> {
    return VIEWS.map(({ view, label, title }) => {
      const n = this.matches.filter((problem) => inView(problem, view)).length;
      return { view, text: n ? `${label} ${n}` : label, title };
    });
  }

  get matchText(): string {
    return this.filter ? matchesText(this.visible.length) : '';
  }

  get statusItems(): string[] {
    const all = this.problems.length;
    const shown = this.visible.length;
    return [count(all, 'problem'), ...(shown === all ? [] : [`${shown} shown`])];
  }

  /** Aurelia warnings are caught only by the Timeline, so without it their absence says nothing */
  get showWarningsNote(): boolean {
    return this.view === 'warning' && !this.shell?.tabs?.some(({ id, recording }) => id === 'timeline' && recording);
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
    return problem ? [problem.time, problem.kind, problem.countText && `${problem.countText} times`].filter(Boolean).join(' · ') : '';
  }

  get detailFacts(): Fact[] {
    const problem = this.selected;
    return problem ? facts({ Component: problem.componentName || undefined, Route: problem.route || undefined }) : [];
  }

  get docsLabel(): string {
    return this.selected?.code ? `${this.selected.code} docs` : 'Docs';
  }

  get hasActions(): boolean {
    const problem = this.selected;
    return !!problem && !!(problem.docsUrl || this.timelineRow || problem.componentId || problem.site);
  }

  get selectTitle(): string {
    return this.gone ? `<${this.selected?.componentName}> is detached` : 'Select in Components (Alt+Enter)';
  }

  get editorTitle(): string {
    return this.editor.unavailableReason ?? `Open ${this.selected?.siteName} in your editor`;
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
  async checkComponent(): Promise<void> {
    this.gone = false;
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
    this.error = failed ? `Could not clear the problems: ${failed}` : null;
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
  }

  focusList(first: boolean): void {
    const key = first ? this.visible[0]?.key : this.tabStopKey;
    this.moveTo(key ?? null);
  }

  private moveTo(key: string | null): void {
    this.selectKey(key);
    focusSelected(this.list);
  }

  private selectKey(key: string | null): void {
    const problem = this.visible.find((candidate) => candidate.key === key);
    if (problem && key !== this.selectedKey) this.select(problem);
  }

  onListKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Enter' && event.altKey) this.showComponent();
    else if (event.key === 'Enter') {
      this.selectKey(this.tabStopKey);
      this.detail?.focus();
    } else {
      const key = listboxMove(event.key, this.visible.map((problem) => problem.key), this.tabStopKey);
      if (key === null) return true;
      this.moveTo(key);
    }
    event.preventDefault();
    return false;
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    if (event.key !== 'Escape' || !this.selected) return true;
    focusSelected(this.list);
    event.preventDefault();
    return false;
  }
}
