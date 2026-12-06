import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { MemoryCounts, PageMemory, isHookCallError } from '../../shared/types';

export const EMPTY_TEXT = 'Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed.';
export const NOT_ISOLATED = "Page memory is only reported on cross-origin isolated pages. For heap size, use Chrome's Memory panel.";
export const V1_LINE = 'Component counts and the leak check need Aurelia 2.';
export const MEASURING = 'Measuring… Chrome measures at its next garbage collection, up to 20 s.';
export const GC_TITLE = 'Runs a full garbage collection. It may print an empty list in the Console.';
export const MAX_SNAPSHOTS = 10;
export const MEASURE_POLL_MS = 1000;

type CountKey = 'components' | 'views' | 'bindings' | 'messageSubscribers' | 'signalSubscribers' | 'domNodes' | 'listeners';

export const COUNT_ROWS: Array<{ key: CountKey; label: string }> = [
  { key: 'components', label: 'Components on the page' },
  { key: 'views', label: 'Views' },
  { key: 'bindings', label: 'Bindings' },
  { key: 'messageSubscribers', label: 'Message subscribers' },
  { key: 'signalSubscribers', label: 'Signal subscribers' },
  { key: 'domNodes', label: 'DOM nodes in the app' },
  { key: 'listeners', label: 'Window and document listeners' },
];

export interface Snapshot {
  n: number;
  /** null while the page is counting */
  counts: MemoryCounts | null;
}

export interface MemoryRow {
  label: string;
  cells: Array<{ text: string; older: boolean }>;
  change: string;
}

const number = (n: number): string => n.toLocaleString('en-US');

export function changeText(before: number | null | undefined, after: number | null | undefined, format = number): string {
  if (before == null || after == null) return '–';
  const diff = after - before;
  if (diff === 0) return 'same';
  return diff > 0 ? `+${format(diff)}` : `−${format(-diff)}`;
}

const mb = (bytes: number): string => (bytes / 1_000_000).toFixed(1);
const measuredBytes = (memory: PageMemory | undefined): number | null => (memory?.state === 'measured' ? memory.bytes : null);

function pageMemoryText(memory: PageMemory): string {
  switch (memory.state) {
    case 'measured':
      return `${mb(memory.bytes)} MB (measured by Chrome)`;
    case 'measuring':
      return MEASURING;
    case 'failed':
      return `Not measured: ${memory.error}`;
    default:
      return '–';
  }
}

export class MemoryTab {
  snapshots: Snapshot[] = [];
  shell: { aureliaVersion: number | null } | null = null;
  leakOpen = false;
  error: string | null = null;
  /** Collect garbage needs the DevTools Command Line API, which a bridged panel does not have */
  canCollectGarbage = false;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private nextN = 1;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private collectedForMeasure = false;

  readonly gcTitle = GC_TITLE;
  readonly notIsolatedText = NOT_ISOLATED;
  readonly v1Text = V1_LINE;
  readonly emptyText = EMPTY_TEXT;

  activate(shell: { aureliaVersion: number | null }): void {
    this.shell = shell;
  }

  attaching(): void {
    void this.debugHost.hasCommandLineApi().then((available) => (this.canCollectGarbage = available));
  }

  detaching(): void {
    this.stopPolling();
  }

  get canCheckLeaks(): boolean {
    return this.shell?.aureliaVersion !== 1;
  }

  openLeakCheck(): void {
    this.leakOpen = true;
  }

  closeLeakCheck(): void {
    this.leakOpen = false;
  }

  get taking(): boolean {
    return this.snapshots.some((snapshot) => !snapshot.counts);
  }

  get latest(): MemoryCounts | null {
    return this.snapshots.at(-1)?.counts ?? null;
  }

  get showEmpty(): boolean {
    return !this.snapshots.length && !this.error;
  }

  get showNotIsolated(): boolean {
    return this.latest?.pageMemory.state === 'not-isolated';
  }

  get showV1Line(): boolean {
    return !!this.latest && this.latest.components === null;
  }

  get columns(): Array<{ n: number; older: boolean }> {
    const count = this.snapshots.length;
    return this.snapshots.map((snapshot, i) => ({ n: snapshot.n, older: i < count - 2 }));
  }

  get rows(): MemoryRow[] {
    const count = this.snapshots.length;
    const [before, after] = count > 1 ? [this.snapshots[count - 2].counts, this.snapshots[count - 1].counts] : [null, null];
    const rows = COUNT_ROWS.map(({ key, label }) => ({
      label,
      cells: this.snapshots.map((snapshot, i) => {
        const value = snapshot.counts?.[key];
        return { text: !snapshot.counts ? 'Counting…' : value == null ? '–' : number(value), older: i < count - 2 };
      }),
      change: changeText(before?.[key], after?.[key]),
    }));
    if (this.snapshots.some((snapshot) => snapshot.counts && snapshot.counts.pageMemory.state !== 'not-isolated')) {
      rows.push({
        label: 'Page memory',
        cells: this.snapshots.map((snapshot, i) => ({ text: snapshot.counts ? pageMemoryText(snapshot.counts.pageMemory) : 'Counting…', older: i < count - 2 })),
        change: changeText(measuredBytes(before?.pageMemory), measuredBytes(after?.pageMemory), (bytes) => `${mb(bytes)} MB`),
      });
    }
    return rows;
  }

  async takeSnapshot(): Promise<void> {
    if (this.taking) return;
    this.error = null;
    const n = this.nextN++;
    this.snapshots = [...this.snapshots, { n, counts: null }].slice(-MAX_SNAPSHOTS);
    const result = await this.debugHost.getMemoryCounts(true);
    if (isHookCallError(result)) {
      this.snapshots = this.snapshots.filter((snapshot) => snapshot.n !== n);
      this.nextN = n;
      this.error = `Could not count: ${result.error}`;
      return;
    }
    this.replace(n, result);
    this.announcer.announce(`Snapshot ${n} taken`);
    if (result.pageMemory.state === 'measuring') this.startPolling(n);
  }

  async collectGarbage(): Promise<void> {
    if (await this.debugHost.collectGarbage()) this.announcer.announce('Garbage collected');
    else this.announcer.announce('Could not collect garbage');
  }

  clear(): void {
    this.stopPolling();
    this.snapshots = [];
    this.nextN = 1;
    this.error = null;
    this.announcer.announce('Snapshots cleared');
  }

  private replace(n: number, counts: MemoryCounts): void {
    this.snapshots = this.snapshots.map((snapshot) => (snapshot.n === n ? { n, counts } : snapshot));
  }

  // Chrome measures at its next garbage collection; one forced collection saves waiting for its 20 s timeout
  private startPolling(n: number): void {
    this.stopPolling();
    this.collectedForMeasure = false;
    this.pollTimer = setInterval(() => void this.pollPageMemory(n), MEASURE_POLL_MS);
  }

  private async pollPageMemory(n: number): Promise<void> {
    if (!this.collectedForMeasure && this.canCollectGarbage) {
      this.collectedForMeasure = true;
      await this.debugHost.collectGarbage();
    }
    const snapshot = this.snapshots.find((s) => s.n === n);
    const result = await this.debugHost.getMemoryCounts(false);
    if (!snapshot?.counts || isHookCallError(result)) return this.stopPolling();
    this.replace(n, { ...snapshot.counts, pageMemory: result.pageMemory });
    if (result.pageMemory.state !== 'measuring') this.stopPolling();
  }

  private stopPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }
}
