import type { SidebarDebugHost } from '../sidebar/sidebar-debug-host';
import { mixedLibraries, type MixedLibrary } from '../shared/package-versions';
import { isHookCallError, type AppSummary, type ErrorEntry, type HookCallError, type TimelineRow, type UnknownElement } from '../shared/types';
import { problemRows, type Problem } from './problems';

/** As many as the page keeps */
export const MAX_ERRORS = 200;

export type ProblemHost = Pick<SidebarDebugHost, 'getErrors' | 'clearErrors' | 'getUnknownElements' | 'getPackageVersions'>;

/** What is wrong on the page of the inspected frame. It reads the page once and then follows its pushes; nothing polls. */
export class ProblemLog {
  rows: Problem[] = [];
  /** null until the page was read; true from the first problem until the page is left, also after Clear */
  found: boolean | null = null;

  private errors: ErrorEntry[] = [];
  private dropped = false;
  private unknown: UnknownElement[] = [];
  private mixed: MixedLibrary[] = [];
  private warnings: TimelineRow[] = [];
  /** The newest error known, cleared ones included */
  private lastId = 0;
  private clearedWarnings = 0;
  /** Counts the pages, so an answer of an earlier one is dropped */
  page = 0;
  /** An answer the page gave before a Clear is dropped too */
  private clears = 0;
  private unknownReads = 0;

  constructor(private readonly host: ProblemHost) {}

  /** Another page or frame */
  reset(): void {
    this.page++;
    this.errors = [];
    this.dropped = false;
    this.unknown = [];
    this.mixed = [];
    this.warnings = [];
    this.lastId = this.clearedWarnings = 0;
    this.rows = [];
    this.found = null;
  }

  async read(apps?: Promise<AppSummary[] | HookCallError>): Promise<void> {
    const { page } = this;
    // On its own: a dev server that stalls holds it back for seconds
    void this.readVersions(apps);
    const [answered] = await Promise.all([this.readErrors(), this.readUnknown()]);
    if (page === this.page && answered) this.found ??= false;
  }

  private async readErrors(): Promise<boolean> {
    const { page, clears, lastId } = this;
    const entries = await this.host.getErrors();
    if (page !== this.page || clears !== this.clears || !Array.isArray(entries)) return false;
    // What the page no longer lists was cleared there; only a push that overtook this answer is newer than it
    const answered = Math.max(lastId, entries[entries.length - 1]?.id ?? 0);
    this.errors = this.errors.filter(({ id }) => id > answered);
    if (!entries.length) this.dropped = false;
    this.adopt(entries);
    if (entries.length >= MAX_ERRORS && entries[0].id > 1) this.dropped = true;
    this.update();
    return true;
  }

  async readUnknown(): Promise<void> {
    const { page } = this;
    const read = ++this.unknownReads;
    const unknown = await this.host.getUnknownElements();
    if (page !== this.page || read !== this.unknownReads || isHookCallError(unknown)) return;
    this.unknown = unknown;
    this.update();
  }

  private async readVersions(apps?: Promise<AppSummary[] | HookCallError>): Promise<void> {
    const { page } = this;
    const versions = await this.host.getPackageVersions(apps);
    if (page !== this.page) return;
    this.mixed = mixedLibraries(versions);
    this.update();
  }

  /** The page numbers its errors without gaps, so a gap means that some were not pushed */
  add(entries: ErrorEntry[]): void {
    const next = entries.find(({ id }) => id > this.lastId);
    if (!next) return;
    if (next.id > this.lastId + 1) void this.readErrors();
    this.adopt(entries);
    this.update();
  }

  private adopt(entries: ErrorEntry[]): void {
    const byId = new Map([...this.errors, ...entries].map((entry) => [entry.id, entry]));
    const errors = [...byId.values()].sort((a, b) => a.id - b.id);
    if (errors.length > MAX_ERRORS) this.dropped = true;
    this.errors = errors.slice(-MAX_ERRORS);
    this.lastId = Math.max(this.lastId, errors[errors.length - 1]?.id ?? 0);
  }

  /** The Aurelia warnings the Timeline holds; one the user cleared here comes back when it is printed again */
  setWarnings(rows: TimelineRow[]): void {
    this.warnings = rows.filter(({ seq }) => seq > this.clearedWarnings);
    this.update();
  }

  /** The errors of one component were cleared in the inspector */
  removeComponent(componentId: string): void {
    this.errors = this.errors.filter((entry) => entry.componentId !== componentId);
    this.update();
  }

  /** Empties the page's error log and the list; what is still true comes back with the next read. Resolves to the reason when the page refused. */
  async clear(): Promise<string | null> {
    const { page } = this;
    const result = await this.host.clearErrors();
    if (isHookCallError(result)) return result.error;
    if (page !== this.page) return null;
    this.clears++;
    this.errors = [];
    this.dropped = false;
    this.unknown = [];
    this.mixed = [];
    this.clearedWarnings = this.warnings.reduce((last, { seq }) => Math.max(last, seq), this.clearedWarnings);
    this.warnings = [];
    this.update();
    return null;
  }

  private update(): void {
    this.rows = problemRows({ errors: this.errors, dropped: this.dropped, unknown: this.unknown, mixed: this.mixed, warnings: this.warnings });
    if (this.rows.length) this.found = true;
  }
}
