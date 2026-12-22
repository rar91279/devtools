import { resolve } from 'aurelia';
import { isClearShortcut } from '../../shared/shortcuts';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { creationSites } from './creation-flame';
import { CreationRecording, MemoryCounts, PageMemory, SourceSite, isHookCallError } from '../../shared/types';
import { TableColumns } from '../table-columns';
import { count } from '../status';

export const EMPTY_TEXT = 'Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed.';
export const NOT_ISOLATED = "Page memory is only reported on cross-origin isolated pages. For heap size, use Chrome's Memory panel.";
export const MEASURING = 'Measuring… Chrome measures at its next garbage collection, up to 20 s.';
export const GC_TITLE = 'Runs a full garbage collection. It may print an empty list in the Console.';
export const MAX_SNAPSHOTS = 10;
export const MEASURE_POLL_MS = 1000;
export const CREATIONS_NOTE = "Record creations to see where Aurelia creates components, views, bindings and subscriptions, with their stacks. Recording slows the page until Stop. For the whole JavaScript heap, use Chrome's Memory panel.";
export const CAPPED_NOTE = 'Stacks stopped at the limit; totals are still exact.';
export const RECORDING_RELOADED = 'Recording stopped: page reloaded';
export const CREATIONS_POLL_MS = 1000;

type CountKey = 'components' | 'views' | 'bindings' | 'messageSubscribers' | 'signalSubscribers' | 'domNodes' | 'listeners';

export const COUNT_ROWS: Array<{ key: CountKey; label: string }> = [
  { key: 'components', label: 'Components' },
  { key: 'views', label: 'Views' },
  { key: 'bindings', label: 'Bindings' },
  { key: 'messageSubscribers', label: 'Message subscribers' },
  { key: 'signalSubscribers', label: 'Signal subscribers' },
  { key: 'domNodes', label: 'DOM nodes' },
  { key: 'listeners', label: 'Window and document listeners' },
];

export interface Snapshot {
  n: number;
  /** null while the page is counting */
  counts: MemoryCounts | null;
}

export interface MemoryRow {
  label: string;
  title?: string;
  cells: Array<{ text: string; older: boolean; title?: string }>;
  change: string;
}

const number = (n: number): string => n.toLocaleString('en-US');

const MEASURE_NAMES: Record<CountKey, [string, string]> = {
  components: ['component', 'components'],
  views: ['view', 'views'],
  bindings: ['binding', 'bindings'],
  messageSubscribers: ['message subscriber', 'message subscribers'],
  signalSubscribers: ['signal subscriber', 'signal subscribers'],
  domNodes: ['DOM node', 'DOM nodes'],
  listeners: ['window and document listener', 'window and document listeners'],
};
const MAX_NAMES = 5;

const measure = (key: CountKey, n: number): string => MEASURE_NAMES[key][Math.abs(n) === 1 ? 0 : 1];
const signed = (n: number): string => (n > 0 ? `+${number(n)}` : `−${number(-n)}`);

/** A summary piece; a piece with a name is a component name that searches Components */
export type SummaryPart = { text: string; name?: string };
const link = (name: string): SummaryPart => ({ name, text: name });
const joined = (groups: SummaryPart[][]): SummaryPart[] => groups.flatMap((group, i) => (i ? [{ text: ', ' }, ...group] : group));

function nameChanges(before: Record<string, number> | null | undefined, after: Record<string, number> | null | undefined): SummaryPart[] {
  if (!before || !after) return [];
  const changes = [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .map((name) => [name, (after[name] ?? 0) - (before[name] ?? 0)] as const)
    .filter(([, diff]) => diff !== 0)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))
    .slice(0, MAX_NAMES);
  return changes.length ? [{ text: ' (' }, ...joined(changes.map(([name, diff]) => [link(name), { text: ` ${signed(diff)}` }])), { text: ')' }] : [];
}

/** One line that answers the first question: what is on the page, or what changed since the previous snapshot */
export function summaryParts(snapshots: Snapshot[]): SummaryPart[] {
  const [previous, last] = snapshots.length > 1 ? snapshots.slice(-2) : [null, snapshots[0]];
  const after = last?.counts;
  if (!after) return [];
  if (!previous) {
    if (after.components == null) return [];
    const most = Object.entries(after.componentNames ?? {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, MAX_NAMES)
      .map(([name, n]) => (n === 1 ? [link(name)] : [link(name), { text: ` (${number(n)} instances)` }]));
    const onPage = `On the page: ${number(after.components)} ${measure('components', after.components)}, ${number(after.bindings ?? 0)} ${measure('bindings', after.bindings ?? 0)}.`;
    return [{ text: onPage }, ...(most.length ? [{ text: ' Most used: ' }, ...joined(most), { text: '.' }] : [])];
  }
  const before = previous.counts;
  if (!before) return [];
  const groups = COUNT_ROWS.flatMap(({ key }) => {
    const [a, b] = [before[key], after[key]];
    if (a == null || b == null || a === b) return [];
    return [[{ text: `${signed(b - a)} ${measure(key, b - a)}` }, ...(key === 'components' ? nameChanges(before.componentNames, after.componentNames) : [])]];
  });
  return groups.length ? [{ text: `Since snapshot ${previous.n}: ` }, ...joined(groups), { text: '.' }] : [{ text: `Nothing changed since snapshot ${previous.n}.` }];
}

export const summaryText = (snapshots: Snapshot[]): string => summaryParts(snapshots).map((part) => part.text).join('');

export const LEAK_DISABLED_TITLE = 'Stop recording creations first';

export function changeText(before: number | null | undefined, after: number | null | undefined, format = number): string {
  if (before == null || after == null) return '–';
  const diff = after - before;
  if (diff === 0) return '–';
  return diff > 0 ? `+${format(diff)}` : `−${format(-diff)}`;
}

const mb = (bytes: number): string => (bytes / 1_000_000).toFixed(1);
const measuredBytes = (memory: PageMemory | undefined): number | null => (memory?.state === 'measured' ? memory.bytes : null);

const counted = (n: number, one: string, many: string): string => `${number(n)} ${n === 1 ? one : many}`;

export function creationTotalsText({ totals, sampled }: CreationRecording): string {
  const total = totals.component + totals.view + totals.binding + totals.subscription;
  const parts = [
    counted(totals.component, 'component', 'components'),
    counted(totals.view, 'view', 'views'),
    counted(totals.binding, 'binding', 'bindings'),
    counted(totals.subscription, 'subscription', 'subscriptions'),
  ];
  return `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)} created${sampled < total ? `, ${number(sampled)} with stacks` : ''}.`;
}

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
  readonly tableColumns = new TableColumns('memory', 'measure', [
    { id: 'measure', label: 'Measure' },
    { id: 'change', label: 'Change' },
  ]);
  snapshots: Snapshot[] = [];
  leakOpen = false;
  error: string | null = null;
  /** Collect garbage needs the DevTools Command Line API, which a bridged panel does not have */
  canCollectGarbage = false;
  creations: CreationRecording | null = null;
  creationOrigins: Map<string, string> | null = null;
  finishingCreations = false;
  recordingCreations = false;
  creationsMessage = '';
  creationsOpen = true;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private creationsTimer: ReturnType<typeof setInterval> | null = null;
  private nextN = 1;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private collectedForMeasure = false;

  readonly gcTitle = GC_TITLE;
  readonly emptyText = EMPTY_TEXT;
  readonly creationsNote = CREATIONS_NOTE;
  readonly cappedNote = CAPPED_NOTE;
  readonly openSite = async (site: SourceSite): Promise<void> => this.announcer.announce((await this.debugHost.openSourceSite(site)).message);
  readonly openSiteInEditor = async (site: SourceSite): Promise<void> => void (await this.editor.open({ kind: 'site', site }));

  root: HTMLElement | null = null;
  private shell: { searchComponents(text: string): void } | null = null;

  activate(shell: { searchComponents(text: string): void }): void {
    this.shell = shell;
  }

  searchComponents(name: string): void {
    this.shell?.searchComponents(name);
  }

  get leakTitle(): string | null {
    return this.recordingCreations ? LEAK_DISABLED_TITLE : null;
  }

  attaching(): void {
    void this.debugHost.hasCommandLineApi().then((available) => (this.canCollectGarbage = available));
    void this.resumeCreations();
    window.addEventListener('keydown', this.onWindowKeydown, true);
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onWindowKeydown, true);
    this.stopPolling();
    this.stopCreationsPolling();
  }

  // Window capture so a handled key never reaches the DevTools keyboard forwarder on document
  private readonly onWindowKeydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !this.root?.isConnected || this.root.closest('[hidden]')) return;
    if (isClearShortcut(event)) {
      if (this.canClear) this.clear();
    } else if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'e') {
      if (!this.leakOpen) void this.toggleCreations();
    } else return;
    event.preventDefault();
    event.stopPropagation();
  };

  get canClear(): boolean {
    return (!!this.snapshots.length || this.creationsShown) && !this.taking && !this.leakOpen;
  }

  private get creationsShown(): boolean {
    return !!this.creations && !this.recordingCreations;
  }

  get creationsTotals(): string {
    if (!this.creations) return '';
    return `${this.recordingCreations ? 'Recording… ' : ''}${creationTotalsText(this.creations)}`;
  }

  get statusItems(): string[] {
    const totals = this.creationsTotals;
    return [count(this.snapshots.length, 'snapshot'), ...(totals ? [totals] : [])];
  }

  get showFlame(): boolean {
    return !this.recordingCreations && !this.finishingCreations && !!this.creations;
  }

  get showCapped(): boolean {
    return !!this.creations?.capped;
  }

  async toggleCreations(): Promise<void> {
    await (this.recordingCreations ? this.stopCreations() : this.startCreations());
  }

  private async startCreations(): Promise<void> {
    this.creationsOpen = true;
    this.creationsMessage = '';
    const result = await this.debugHost.startCreations();
    if (isHookCallError(result)) {
      this.creationsMessage = `Could not record: ${result.error}`;
      return;
    }
    this.startCreationsState(result);
    this.announcer.announce('Recording creations');
  }

  private startCreationsState(result: CreationRecording): void {
    this.creations = result;
    this.recordingCreations = true;
    this.stopCreationsPolling();
    this.creationsTimer = setInterval(() => void this.pollCreations(), CREATIONS_POLL_MS);
  }

  // A tab that mounts while the page records shows Stop
  private async resumeCreations(): Promise<void> {
    const result = await this.debugHost.getCreations(false);
    if (!isHookCallError(result) && result.on && !this.recordingCreations) this.startCreationsState(result);
  }

  private async stopCreations(): Promise<void> {
    this.stopCreationsPolling();
    this.recordingCreations = false;
    this.finishingCreations = true;
    const result = await this.debugHost.stopCreations();
    if (isHookCallError(result)) {
      this.finishingCreations = false;
      this.creations = null;
      this.creationsMessage = `Could not read the recording: ${result.error}`;
      return;
    }
    this.creations = result;
    this.announcer.announce('Recording stopped');
    // Bundles and Vite deps chunks need their source maps to tell Aurelia's frames apart and name its area
    this.creationOrigins = await this.debugHost.originsOf(creationSites(result.stacks)).catch(() => null);
    this.finishingCreations = false;
  }

  // A reload installs a new hook that is not recording
  private async pollCreations(): Promise<void> {
    if (!this.recordingCreations) return;
    const result = await this.debugHost.getCreations(false);
    if (!this.recordingCreations || isHookCallError(result)) return;
    if (result.on) {
      this.creations = result;
      return;
    }
    this.stopCreationsPolling();
    this.recordingCreations = false;
    this.creations = null;
    this.creationsMessage = RECORDING_RELOADED;
    this.announcer.announce(RECORDING_RELOADED);
  }

  private stopCreationsPolling(): void {
    if (this.creationsTimer) clearInterval(this.creationsTimer);
    this.creationsTimer = null;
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

  get showCreationsNote(): boolean {
    return !this.creations && !this.recordingCreations;
  }

  get summary(): SummaryPart[] {
    return summaryParts(this.snapshots);
  }

  get columns(): Array<{ n: number; older: boolean }> {
    const count = this.snapshots.length;
    return this.snapshots.map((snapshot, i) => ({ n: snapshot.n, older: i < count - 2 }));
  }

  get pageMemoryShown(): boolean {
    return this.snapshots.some((snapshot) => snapshot.counts && snapshot.counts.pageMemory.state !== 'not-isolated');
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
    if (!this.pageMemoryShown) return rows;
    const isolated = (memory: PageMemory | undefined) => memory?.state !== 'not-isolated';
    rows.push({
      label: 'Page memory',
      cells: this.snapshots.map((snapshot, i) => ({ text: snapshot.counts ? pageMemoryText(snapshot.counts.pageMemory) : 'Counting…', older: i < count - 2, ...(isolated(snapshot.counts?.pageMemory) ? {} : { title: NOT_ISOLATED }) })),
      change: changeText(measuredBytes(before?.pageMemory), measuredBytes(after?.pageMemory), (bytes) => `${mb(bytes)} MB`),
    });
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
    if (result.pageMemory.state === 'measuring') this.startPolling();
  }

  async collectGarbage(): Promise<void> {
    if (await this.debugHost.collectGarbage()) this.announcer.announce('Garbage collected');
    else this.announcer.announce('Could not collect garbage');
  }

  clear(): void {
    const cleared = [this.snapshots.length ? 'Snapshots' : '', this.creationsShown ? 'creations' : ''].filter(Boolean);
    this.stopPolling();
    this.snapshots = [];
    this.nextN = 1;
    this.error = null;
    if (this.creationsShown) this.creations = null;
    this.announcer.announce(`${cleared.join(' and ').replace(/^c/, 'C')} cleared`);
  }

  private replace(n: number, counts: MemoryCounts): void {
    this.snapshots = this.snapshots.map((snapshot) => (snapshot.n === n ? { n, counts } : snapshot));
  }

  // Chrome measures at its next garbage collection; one forced collection saves waiting for its 20 s timeout
  private startPolling(): void {
    if (this.pollTimer) return;
    this.collectedForMeasure = false;
    this.pollTimer = setInterval(() => void this.pollPageMemory(), MEASURE_POLL_MS);
  }

  // Chrome measures the whole page, so one answer fits every snapshot still measuring
  private async pollPageMemory(): Promise<void> {
    if (!this.collectedForMeasure && this.canCollectGarbage) {
      this.collectedForMeasure = true;
      await this.debugHost.collectGarbage();
    }
    const result = await this.debugHost.getMemoryCounts(false);
    if (isHookCallError(result)) return this.stopPolling();
    if (result.pageMemory.state === 'measuring') return;
    this.snapshots = this.snapshots.map((s) => (s.counts?.pageMemory.state === 'measuring' ? { n: s.n, counts: { ...s.counts, pageMemory: result.pageMemory } } : s));
    this.stopPolling();
  }

  private stopPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }
}
