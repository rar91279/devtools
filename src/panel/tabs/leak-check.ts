import { bindable, INode, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { LeakReason, LeakReport, LeakedComponent, MemoryCounts, isHookCallError } from '../../shared/types';
import { COUNT_ROWS } from './memory-tab';

export const STEP_TEXT: Record<1 | 2 | 3, string> = {
  1: 'Go to the page you want to start from, for example Home. Then press Start.',
  2: "Now open the view you want to check and come back to where you started. This first round trip fills Aurelia's caches, so it does not count. Press Next when you are back.",
  3: 'Do the same round trip once more, then press Check.',
};
export const NO_GC_TEXT = "The extension cannot run garbage collection here. Press Collect garbage (trash can icon) in Chrome's Memory panel, then press Check.";
export const CHECKING_TEXT = 'Collecting garbage and counting…';
export const NO_LEAKS = 'No leaks found. Everything the second round trip removed was freed.';
export const KEPT_TEXT = 'These are expected: cached if views and reused route components.';
export const FOOTER = 'Objects you logged to the Console or selected in Elements stay in memory until you clear the Console or select another element.';
export const LOG_TITLE = 'Logs a weak reference, so the component can still be freed.';
export const noReasonText = (className: string): string =>
  `No reason the extension can see. In Chrome's Memory panel, take a heap snapshot, type ${className} into the Class filter, select a row and read Retainers: the first entry that is not Aurelia's keeps it.`;

type Step = 1 | 2 | 3 | 'checking' | 'done';

const instances = (row: { name: string; count: number }): string => (row.count === 1 ? row.name : `${row.name} (${row.count} instances)`);
const added = (hook: string | undefined, verb = 'added'): string => (hook ? ` (${verb} in ${hook}())` : '');

export function reasonText(reason: LeakReason): string {
  switch (reason.kind) {
    case 'listener':
      return `Still listening on ${reason.target} for "${reason.type}"${added(reason.hook)}`;
    case 'message':
      return `Message subscription to "${reason.channel}" was not disposed${added(reason.hook)}`;
    case 'interval':
      return `Interval still running${added(reason.hook, 'started')}`;
    case 'signal':
      return `Still listening to signal "${reason.name}"${added(reason.hook)}`;
    case 'selected':
      return 'Selected in the Elements panel ($0). Select another element to free it.';
    case 'bindings':
      return `${reason.count} bindings are still bound`;
    case 'path':
      return `Still referenced from ${reason.path}`;
  }
}

const EXPLAINED_BY: Partial<Record<LeakReason['kind'], string>> = { listener: 'listeners', message: 'messageSubscribers', signal: 'signalSubscribers', bindings: 'bindings' };

/** Each grown count, except one a shown leak reason already explains */
export function growthLines(before: MemoryCounts | null, after: MemoryCounts | null, leaked: LeakedComponent[] = []): string[] {
  if (!before || !after) return [];
  const explained = new Set(leaked.flatMap((row) => row.reasons.map((reason) => EXPLAINED_BY[reason.kind])));
  if (leaked.length) explained.add('components');
  return COUNT_ROWS.filter(({ key }) => !explained.has(key) && before[key] != null && after[key] != null && after[key]! > before[key]!).map(
    ({ key, label }) => `${label}: ${before[key]!.toLocaleString('en-US')} → ${after[key]!.toLocaleString('en-US')} on the second round trip.`,
  );
}

export class LeakCheck {
  @bindable canCollectGarbage = false;

  step: Step = 1;
  report: LeakReport | null = null;
  error: string | null = null;
  keptOpen = false;
  busy = false;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  readonly editor = resolve(IEditorOpener);
  private readonly host = resolve(INode) as HTMLElement;

  readonly noGcText = NO_GC_TEXT;
  readonly checkingText = CHECKING_TEXT;
  readonly keptText = KEPT_TEXT;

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
    if (!n) return NO_LEAKS;
    return n === 1 ? '1 removed component is still in memory' : `${n} removed components are still in memory`;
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
    return `Kept for reuse by Aurelia (${this.keptCount})`;
  }

  async start(): Promise<void> {
    await this.advance(() => this.debugHost.startLeakCheck(), 2);
  }

  async next(): Promise<void> {
    await this.advance(() => this.debugHost.nextLeakCheck(), 3);
  }

  async check(): Promise<void> {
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
    if (result !== true) this.announcer.announce(`Could not open ${name} in Sources${isHookCallError(result) ? `: ${result.error}` : ''}`);
  }

  async openInEditor(name: string): Promise<void> {
    await this.editor.open({ kind: 'leak', name });
  }

  async log(name: string): Promise<void> {
    const result = await this.debugHost.logLeak(name);
    this.announcer.announce(isHookCallError(result) ? `Could not log ${name}: ${result.error}` : `Logged ${name} to the Console`);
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
    this.error = `Could not check: ${message}`;
    this.step = 'done';
    this.announcer.announce(this.error);
  }

  private showStep(step: 1 | 2 | 3): void {
    this.step = step;
    this.announcer.announce(this.stepLabel);
    this.focus('.leak-step-heading');
  }

  private focus(selector: string): void {
    queueTask(() => this.host.querySelector<HTMLElement>(selector)?.focus());
  }
}
