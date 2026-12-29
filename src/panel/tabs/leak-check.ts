import { bindable, INode, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { formatNumber } from '../../shared/notation';
import { KEPT_TEXT, LEAK_PROFILING_TITLE, STEP_TEXT, growthLines, noLeaksText, noReasonText, reasonText } from '../../shared/leak-text';
import { LeakReport, isHookCallError } from '../../shared/types';
import { couldNot, couldNotOpen } from '../../shared/sentences';

export const NO_GC_TEXT = "The extension cannot run garbage collection here. Press Collect garbage (trash can icon) in Chrome's Memory panel, then press Check.";
export const CHECKING_TEXT = 'Collecting garbage and counting…';
export const FOOTER = 'Objects you logged to the Console or selected in Elements stay in memory until you clear the Console or select another element.';
export const LOG_TITLE = 'Logs a weak reference, so the component can still be freed.';

type Step = 1 | 2 | 3 | 'checking' | 'done';

const instances = (row: { name: string; count: number }): string => (row.count === 1 ? row.name : `${row.name} (${formatNumber(row.count)} instances)`);

export class LeakCheck {
  @bindable canCollectGarbage = false;

  step: Step = 1;
  report: LeakReport | null = null;
  error: string | null = null;
  keptOpen = false;
  busy = false;
  profiling = false;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  readonly editor = resolve(IEditorOpener);
  private readonly host = resolve(INode) as HTMLElement;

  readonly noGcText = NO_GC_TEXT;
  readonly checkingText = CHECKING_TEXT;
  readonly keptText = KEPT_TEXT;
  readonly profilingText = LEAK_PROFILING_TITLE;

  get keptLines(): string[] {
    return this.report?.kept.map(instances) ?? [];
  }
  readonly footer = FOOTER;
  readonly logTitle = LOG_TITLE;

  attached(): void {
    this.showStep(1);
  }

  get isStep(): boolean {
    return typeof this.step === 'number' && !this.error;
  }

  get stepLabel(): string {
    return `Step ${this.step} of 3`;
  }

  get stepText(): string {
    return typeof this.step === 'number' ? STEP_TEXT[this.step] : '';
  }

  get showNoGc(): boolean {
    return this.step === 3 && !this.canCollectGarbage;
  }

  get checking(): boolean {
    return this.step === 'checking';
  }

  get leakedCount(): number {
    return this.report?.leaked.reduce((sum, row) => sum + row.count, 0) ?? 0;
  }

  get resultHeading(): string {
    const n = this.leakedCount;
    if (!n) return noLeaksText(this.growth);
    return n === 1 ? '1 removed component is still in memory' : `${formatNumber(n)} removed components are still in memory`;
  }

  get rows(): Array<{ name: string; line: string; reasons: string[] }> {
    const report = this.report;
    if (!report) return [];
    return report.leaked.map((row) => ({
      name: row.name,
      line:
        report.gc === 'full'
          ? instances(row)
          : `${instances(row)} · still in memory ${row.removedSecondsAgo} s after removal`,
      reasons: row.reasons.length ? row.reasons.map(reasonText) : [noReasonText(row.className ?? row.name)],
    }));
  }

  get growth(): string[] {
    return this.report ? growthLines(this.report.before, this.report.after, this.report.leaked) : [];
  }

  get keptCount(): number {
    return this.report?.kept.reduce((sum, row) => sum + row.count, 0) ?? 0;
  }

  get keptLabel(): string {
    return `Kept for reuse by Aurelia (${formatNumber(this.keptCount)})`;
  }

  async start(): Promise<void> {
    await this.advance(() => this.debugHost.startLeakCheck(), 2);
  }

  async next(): Promise<void> {
    await this.advance(() => this.debugHost.nextLeakCheck(), 3);
  }

  async check(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const status = await this.debugHost.getProfilingStatus();
    this.busy = false;
    this.profiling = !isHookCallError(status) && status.recording;
    if (this.profiling) return;
    this.step = 'checking';
    this.announcer.announce(CHECKING_TEXT);
    const result = await this.debugHost.finishLeakCheck();
    if (isHookCallError(result)) return this.fail(result.error);
    this.report = result;
    this.keptOpen = false;
    this.step = 'done';
    this.announcer.announce(this.resultHeading);
    this.focus('.leak-result-heading');
  }

  async cancel(): Promise<void> {
    if (this.step !== 1) await this.debugHost.cancelLeakCheck();
    this.close();
  }

  startAgain(): void {
    this.report = null;
    this.error = null;
    this.showStep(1);
  }

  close(): void {
    this.host.dispatchEvent(new CustomEvent('close', { bubbles: true }));
  }

  toggleKept(): void {
    this.keptOpen = !this.keptOpen;
  }

  async openInSources(name: string): Promise<void> {
    const result = await this.debugHost.openLeakSource(name);
    if (result !== true) this.announcer.announce(couldNotOpen(name, result));
  }

  async openInEditor(name: string): Promise<void> {
    await this.editor.open({ kind: 'leak', name });
  }

  async log(name: string): Promise<void> {
    const result = await this.debugHost.logLeak(name);
    this.announcer.announce(isHookCallError(result) ? couldNot(`log ${name}`, result.error) : `Logged ${name} to console`);
  }

  private async advance(call: () => Promise<unknown>, step: 2 | 3): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    const result = await call();
    this.busy = false;
    if (isHookCallError(result)) return this.fail(result.error);
    this.showStep(step);
  }

  private fail(message: string): void {
    this.error = couldNot('check', message);
    this.step = 'done';
    this.announcer.announce(this.error);
  }

  private showStep(step: 1 | 2 | 3): void {
    this.profiling = false;
    this.step = step;
    this.announcer.announce(this.stepLabel);
    this.focus('.leak-step-heading');
  }

  private focus(selector: string): void {
    queueTask(() => this.host.querySelector<HTMLElement>(selector)?.focus());
  }
}
