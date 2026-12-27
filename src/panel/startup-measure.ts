import type { SidebarDebugHost } from '../sidebar/sidebar-debug-host';
import type { Announcer } from '../sidebar/announcer';
import { isHookCallError, type ComponentNode, type ComponentTreeSnapshot, type SavedProfile } from '../shared/types';
import { matchPath, type PathStep } from '../shared/selection-path';
import { formatMs } from '../shared/notation';
import { duration } from '../shared/profile';
import { savedProfile } from './profile-file';
import { notStarted, startupOf } from '../shared/startup';
import { couldNot } from '../shared/sentences';

/** Above the 500 ms after which the page reports an activation as pending, so two answers in a row mean it is attached */
export const MEASURE_POLL_MS = 600;
export const MEASURE_LIMIT_MS = 30000;
/** A page with nothing left to activate for this long does not show the component by itself */
export const SETTLED_MS = 1800;
const RECORD_WAIT_MS = 5000;
/** The page pushes an activation as pending up to 1 s after its start; before that push it sends none for its end either */
const REPORTED_MS = 1500;
const LEFT = 'The page was reloaded or left, so the measurement stopped.';

export interface MeasuredStartup {
  id: string;
  name: string;
  saved: SavedProfile;
  notes: string[];
}

export interface StartupMeasureHost {
  debugHost: Pick<SidebarDebugHost, 'reloadAndRecord' | 'reloads' | 'getProfilingStatus' | 'stopProfiling' | 'getComponentTreeV2' | 'getPageUrl'>;
  announcer: Pick<Announcer, 'announce'>;
  version(): number | null;
  /** The measurement ended; null when the component did not start. After a wait, isCurrent tells whether it was dropped or replaced meanwhile */
  select(id: string | null, isCurrent?: () => boolean): Promise<void>;
  /** The page pushes no changes while the panel is hidden */
  hidden(): boolean;
}

interface Run {
  path: PathStep[];
  name: string;
  /** The old page is gone, so answers come from the measured one */
  navigated: boolean;
  recorded: boolean;
  tree: ComponentTreeSnapshot | null;
  /** The tree has to be read again */
  treeChanged: boolean;
  /** Time the page was busy starting, and time it had nothing left to start */
  busy: number;
  settled: number;
  id: string | null;
  guess: boolean;
  pending: boolean;
  /** The component was there and not pending at the last read */
  attached: boolean;
  /** Ending; the page has not answered yet */
  stopping: boolean;
}

const isPending = (node: ComponentNode): boolean => !!node.pending || node.pendingSince !== undefined;

/** The page tells no end of an activation it began before it was watched or has not reported yet */
const endsUnseen = (node: ComponentNode, now: number): boolean => !!node.pending || (node.pendingSince != null && now - node.pendingSince < REPORTED_MS);

function findNode(nodes: ComponentNode[], test: (node: ComponentNode) => boolean): ComponentNode | null {
  for (const node of nodes) {
    const found = test(node) ? node : findNode(node.children, test);
    if (found) return found;
  }
  return null;
}

/** Times one component from the page start with the page's profiler: reloads once, records until the component is attached, and keeps the profile apart from the Profiler's */
export class StartupMeasure {
  /** The name of the component being measured */
  running: string | null = null;
  waiting = false;
  /** After Stop, until the page has answered */
  stopping = false;
  error: string | null = null;
  measured: MeasuredStartup | null = null;

  private run: Run | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  /** Ended before this reload came: the new page starts to record all the same and is stopped then, unless a later request replaced the reload */
  private droppedReload: number | null = null;

  constructor(private readonly host: StartupMeasureHost) {}

  get progressText(): string {
    return this.waiting ? `Waiting for ${this.running} to start. Open the view that shows it.` : `Measuring the startup of ${this.running}…`;
  }

  async start(path: PathStep[]): Promise<void> {
    if (this.run) return;
    const name = path[path.length - 1].name;
    const run: Run = { path, name, navigated: false, recorded: false, tree: null, treeChanged: true, busy: 0, settled: 0, id: null, guess: false, pending: false, attached: false, stopping: false };
    this.run = run;
    this.running = name;
    this.waiting = false;
    this.error = this.measured = null;
    this.host.announcer.announce(`Reloading the page to measure the startup of ${name}`);
    const reloaded = await this.host.debugHost.reloadAndRecord({ profile: true });
    if (run !== this.run) return;
    if (reloaded) this.schedule();
    else this.fail(couldNot('reload the page.'));
  }

  /** The user ends the measurement: what was recorded of the component shows */
  async stop(): Promise<void> {
    if (!this.run?.navigated) return this.cancel();
    await this.finish(this.run?.pending ? [`Stopped before ${this.run.name} had finished starting.`] : []);
  }

  /** The user went on to something else */
  cancel(): void {
    this.error = null;
    const run = this.end();
    if (!run) return;
    if (run.navigated) {
      if (!run.stopping) void this.host.debugHost.stopProfiling();
    } else this.droppedReload = this.host.debugHost.reloads;
    this.host.announcer.announce('Startup measurement stopped');
  }

  onPageNavigated(): void {
    if (this.droppedReload === this.host.debugHost.reloads) void this.host.debugHost.stopProfiling();
    this.droppedReload = null;
    if (!this.run) this.measured = this.error = null;
    else if (!this.run.navigated) this.run.navigated = true;
    else {
      this.end();
      this.error = LEFT;
      this.host.announcer.announce(LEFT);
    }
  }

  /** Also after an activation ended, which adds no component */
  onTreeChanged(): void {
    if (this.run) this.run.treeChanged = true;
  }

  private end(): Run | null {
    const run = this.run;
    if (this.timer) clearTimeout(this.timer);
    this.timer = this.run = this.running = null;
    this.waiting = this.stopping = false;
    return run;
  }

  private fail(message: string): void {
    this.end();
    this.error = message;
    this.host.announcer.announce(message);
    void this.host.select(null);
  }

  private active(run: Run): boolean {
    return run === this.run && !run.stopping;
  }

  private schedule(): void {
    this.timer = setTimeout(() => void this.poll(), MEASURE_POLL_MS);
  }

  private async poll(): Promise<void> {
    const run = this.run!;
    // Nothing is counted while the page waits for the user
    if (!this.waiting) run.busy += MEASURE_POLL_MS;
    if (run.navigated) {
      const status = await this.host.debugHost.getProfilingStatus();
      if (!this.active(run)) return;
      if (!isHookCallError(status) && status.recording) run.recorded = true;
      else if (run.recorded && !isHookCallError(status)) return this.finish(status.truncated ? ['The recording stopped at its limit.'] : []);
      else if (!run.recorded && run.busy >= RECORD_WAIT_MS) return this.fail(couldNot('record the start of this page.'));
      if (run.recorded) await this.look(run);
      if (!this.active(run)) return;
    }
    if (run.busy < MEASURE_LIMIT_MS) return this.schedule();
    await this.finish([run.pending ? `Stopped after 30 s; ${run.name} had not finished starting.` : 'Stopped after 30 s.']);
  }

  private async look(run: Run): Promise<void> {
    if (run.treeChanged || (!this.waiting && this.host.hidden())) {
      run.treeChanged = false;
      const read = await this.host.debugHost.getComponentTreeV2({ cached: false }, null);
      if (!this.active(run)) return;
      run.tree = read && !isHookCallError(read) && read.apps.length ? read : null;
    }
    const { tree } = run;
    if (!tree || findNode(tree.apps, (node) => endsUnseen(node, tree.generatedAt))) run.treeChanged = true;
    if (!tree) return;
    const match = matchPath(tree.apps, run.path);
    let node = match?.depth === run.path.length ? findNode(tree.apps, ({ componentId }) => componentId === match.id) : null;
    run.settled = node || findNode(tree.apps, isPending) ? 0 : run.settled + MEASURE_POLL_MS;
    const settled = this.waiting || run.settled >= SETTLED_MS;
    run.guess = !node && settled;
    if (run.guess) node = findNode(tree.apps, ({ name }) => name === run.name);
    if (!node) {
      run.id = null;
      run.attached = run.pending = false;
      if (settled && !this.waiting) this.host.announcer.announce(`Waiting for ${run.name} to start. Open the view that shows it.`);
      this.waiting = settled;
      return;
    }
    if (this.waiting) run.busy = 0;
    this.waiting = false;
    run.pending = isPending(node);
    const attached = !run.pending && run.attached && run.id === node.componentId;
    run.id = node.componentId;
    run.attached = !run.pending;
    if (attached) return this.finish([]);
    // A long activation is reported late, so being attached is asked twice
    if (run.attached) run.treeChanged = true;
  }

  private async finish(notes: string[]): Promise<void> {
    const { run } = this;
    if (!run || run.stopping) return;
    run.stopping = this.stopping = true;
    if (this.timer) clearTimeout(this.timer);
    const { debugHost, announcer } = this.host;
    const [profile, url] = await Promise.all([debugHost.stopProfiling(), debugHost.getPageUrl()]);
    if (run !== this.run) return;
    const version = this.host.version();
    const aureliaVersion = version === 1 || version === 2 ? version : null;
    await this.host.select(run.id, () => run === this.run);
    // The page was left or another row picked
    if (run !== this.run) return;
    this.end();
    const startup = run.id && !isHookCallError(profile) ? startupOf(profile, run.id, version === 1) : null;
    if (startup && !isHookCallError(profile)) {
      if (run.guess) notes = [`Measured the first ${run.name} found; it may be another instance.`, ...notes];
      this.measured = { id: run.id!, name: run.name, notes, saved: savedProfile(profile, { url, aureliaVersion }) };
    } else this.error = [notStarted(run.name), ...notes].join(' ');
    announcer.announce(startup ? [`Startup of ${run.name}: ${formatMs(duration(startup))}.`, ...notes].join(' ') : this.error!);
  }
}
