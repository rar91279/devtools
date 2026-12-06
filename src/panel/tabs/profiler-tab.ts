import { isClearShortcut } from '../../shared/shortcuts';
import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { ComponentNode, ProfileFrame, ProfileSnapshot, ProfileSpan, isHookCallError } from '../../shared/types';
import { FlameBar, FlameSpan, RankedComponent, formatMs, frameSummary, layoutFlame, longestFrame, rankFrame, selfTime, toFrameProfile } from '../../shared/profile';

export const STATUS_POLL_MS = 1000;
const ROW_PX = 18;
const FALLBACK_WIDTH = 1000;
const MIN_FRAME_PCT = 4;

export const EMPTY_TEXT = 'Press Record, use the app, then press Stop to see which components take time.';
export const NOTHING_RECORDED = 'No component activity was recorded.';
export const GONE_TITLE = 'This component is no longer on the page.';

export interface ProfilerShell {
  aureliaVersion: number | null;
  profilerTab?: unknown;
  selectComponent(componentId: string): void;
  showTab?(id: string): void;
}

export interface FrameItem {
  frame: ProfileFrame;
  domId: string;
  label: string;
  height: string;
}

export interface BarItem extends FlameBar {
  xPct: string;
  widthPct: string;
  y: number;
  textY: number;
  title: string;
  awaitedX: string;
  awaitedWidth: string;
}

export interface RankedItem extends RankedComponent {
  domId: string;
  width: string;
  text: string;
  awaitedWidth: string;
  awaitedText: string;
  ariaLabel: string;
}

type View = 'flame' | 'ranked';

const pct = (n: number): string => `${n.toFixed(3)}%`;
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? '' : 's'}`;

function collectNames(nodes: ComponentNode[], into: Record<string, string>): void {
  for (const node of nodes) {
    into[node.componentId] = node.name;
    collectNames(node.children, into);
  }
}

export class ProfilerTab {
  shell: ProfilerShell | null = null;

  recording = false;
  profile: ProfileSnapshot | null = null;
  error: string | null = null;
  unsupportedByHook = false;
  liveText = '';
  view: View = 'flame';
  selectedFrame = 0;
  selectedKey: string | null = null;
  focusKey: string | null = null;
  selectedComponentId: string | null = null;
  presentNames: Record<string, string> = {};

  root: HTMLElement | null = null;
  flame: HTMLElement | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  private retryAction: (() => Promise<void>) | null = null;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private startedAt = 0;
  private width = FALLBACK_WIDTH;

  activate(shell: ProfilerShell): void {
    this.shell = shell;
    shell.profilerTab = this;
  }

  attaching(): void {
    window.addEventListener('keydown', this.onWindowKeydown);
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onWindowKeydown);
    this.stopPolling();
    if (this.shell?.profilerTab === this) this.shell.profilerTab = null;
  }

  openTimeline(): void {
    this.shell?.showTab?.('timeline');
  }

  get unsupported(): boolean {
    return this.unsupportedByHook || this.shell?.aureliaVersion === 1;
  }

  get recordTitle(): string {
    return this.recording ? 'Stop recording (Ctrl+E)' : 'Record component activity (Ctrl+E)';
  }

  get canClear(): boolean {
    return !!this.profile && !this.recording;
  }

  get hasFrames(): boolean {
    return !!this.profile?.frames.length;
  }

  get emptyText(): string | null {
    if (this.recording || this.error) return null;
    if (!this.profile) return EMPTY_TEXT;
    return this.profile.frames.length ? null : NOTHING_RECORDED;
  }

  get truncatedText(): string | null {
    if (!this.profile?.truncated) return null;
    return this.profile.frames.length >= 500 ? 'Recording stopped at the limit of 500 frames.' : 'Recording stopped at the limit of 20,000 spans.';
  }

  get frameItems(): FrameItem[] {
    const frames = this.profile?.frames ?? [];
    const longest = Math.max(...frames.map((f) => f.end - f.start), 0) || 1;
    return frames.map((frame) => ({
      frame,
      domId: `profiler-frame-${frame.index}`,
      label: frameSummary(frame),
      height: pct(Math.max(MIN_FRAME_PCT, ((frame.end - frame.start) / longest) * 100)),
    }));
  }

  get currentFrame(): ProfileFrame | null {
    return this.profile?.frames[this.selectedFrame] ?? null;
  }

  get bars(): BarItem[] {
    const frame = this.currentFrame;
    if (!frame) return [];
    return layoutFlame(frame, this.width).map((bar) => ({
      ...bar,
      xPct: pct((bar.x / this.width) * 100),
      widthPct: pct((bar.width / this.width) * 100),
      y: bar.depth * ROW_PX,
      textY: bar.depth * ROW_PX + 12,
      title: [bar.label, bar.span?.awaited ? `, waiting ${formatMs(bar.span.awaited)} ms` : '', bar.span?.async ? ' (ended after its frame)' : ''].join(''),
      awaitedX: pct((1 - bar.awaitedShare) * 100),
      awaitedWidth: pct(bar.awaitedShare * 100),
    }));
  }

  get flameHeight(): number {
    return (Math.max(-1, ...this.bars.map((bar) => bar.depth)) + 1) * ROW_PX;
  }

  get flameTabStop(): string | null {
    const bars = this.bars;
    const preferred = this.focusKey ?? this.selectedKey;
    return bars.some((bar) => bar.key === preferred) ? preferred : (bars[0]?.key ?? null);
  }

  get rankedItems(): RankedItem[] {
    const frame = this.currentFrame;
    if (!frame) return [];
    const ranked = rankFrame(frame);
    const top = Math.max(0, ...ranked.map((item) => item.total + item.awaited)) || 1;
    return ranked.map((item) => ({
      ...item,
      domId: `profiler-ranked-${item.componentId}`,
      width: pct((item.total / top) * 100),
      text: `${formatMs(item.total)} ms (${plural(item.updates, 'update')})`,
      awaitedWidth: pct((item.awaited / top) * 100),
      awaitedText: item.awaited ? `${formatMs(item.awaited)} ms` : '–',
      ariaLabel: `${item.name}, ${formatMs(item.total)} ms (${plural(item.updates, 'update')}), waiting ${formatMs(item.awaited)} ms`,
    }));
  }

  get rankedTabStop(): string | null {
    const items = this.rankedItems;
    return items.some((item) => item.componentId === this.selectedComponentId) ? this.selectedComponentId : (items[0]?.componentId ?? null);
  }

  get selectedBar(): BarItem | null {
    return this.bars.find((bar) => bar.key === this.selectedKey) ?? null;
  }

  get detailText(): string | null {
    const frame = this.currentFrame;
    if (!frame) return null;
    if (this.view === 'ranked') {
      const item = this.rankedItems.find((r) => r.componentId === this.selectedComponentId);
      return item ? `${item.name} · self ${formatMs(item.self)} ms${item.awaited ? ` · waiting ${formatMs(item.awaited)} ms` : ''} · updates ${formatMs(item.update)} ms (${plural(item.updates, 'update')})` : null;
    }
    const bar = this.selectedBar;
    if (!bar) return null;
    if (!bar.span) return bar.label;
    return this.spanDetail(bar.span, frame);
  }

  get detailComponentId(): string | null {
    if (this.view === 'ranked') return this.selectedComponentId;
    return this.selectedBar?.span?.componentId ?? null;
  }

  get componentGone(): boolean {
    const id = this.detailComponentId;
    return !!id && !(id in this.presentNames);
  }

  get showInComponentsTitle(): string {
    return this.componentGone ? GONE_TITLE : 'Select this component in the Components tab';
  }

  get detailComponentName(): string {
    const id = this.detailComponentId;
    if (this.view === 'ranked') return this.rankedItems.find((r) => r.componentId === id)?.name ?? id ?? '';
    return this.selectedBar?.span?.name ?? id ?? '';
  }

  get openInSourcesTitle(): string {
    return this.componentGone ? GONE_TITLE : `Open the ${this.detailComponentName} class in Sources`;
  }

  get openInEditorTitle(): string {
    return this.componentGone ? GONE_TITLE : (this.editor.unavailableReason ?? `Open the ${this.detailComponentName} class in your editor`);
  }

  // Actions

  async toggleRecording(): Promise<void> {
    if (this.unsupported) return;
    await (this.recording ? this.stop() : this.start());
  }

  async start(): Promise<void> {
    this.error = null;
    const result = await this.debugHost.startProfiling();
    if (isHookCallError(result)) {
      if (result.error === 'unsupported') this.unsupportedByHook = true;
      else this.fail(result.error, () => this.start());
      return;
    }
    this.profile = null;
    this.selectedKey = this.focusKey = this.selectedComponentId = null;
    this.recording = true;
    this.startedAt = Date.now();
    this.liveText = this.recordingText(0);
    this.announcer.announce('Recording started');
    this.pollTimer = setInterval(() => void this.poll(), STATUS_POLL_MS);
  }

  async stop(): Promise<void> {
    this.stopPolling();
    this.recording = false;
    this.liveText = '';
    const result = await this.debugHost.stopProfiling();
    if (isHookCallError(result)) {
      if (result.error === 'not recording') this.show({ version: 2, startedAt: 0, stoppedAt: 0, truncated: false, frames: [] });
      else this.fail(result.error, () => this.stop());
      return;
    }
    this.show(toFrameProfile(result));
    await this.refreshPresent();
  }

  clear(): void {
    if (this.recording) return;
    this.profile = null;
    this.error = null;
    this.selectedKey = this.focusKey = this.selectedComponentId = null;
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

  selectFrame(index: number): void {
    if (!this.profile?.frames[index]) return;
    this.selectedFrame = index;
    this.selectedKey = this.focusKey = this.selectedComponentId = null;
  }

  selectBar(key: string): void {
    this.selectedKey = this.focusKey = key;
  }

  selectRanked(componentId: string): void {
    this.selectedComponentId = componentId;
  }

  async openInSources(): Promise<void> {
    const id = this.detailComponentId;
    if (!id || this.componentGone) return;
    const name = this.detailComponentName;
    const result = await this.debugHost.openInSources(id);
    if (result === true) return;
    this.announcer.announce(isHookCallError(result) ? `Could not open ${name} in Sources: ${result.error}` : `Could not open ${name} in Sources. Reload the page with DevTools open and try again.`);
  }

  async openInEditor(): Promise<void> {
    const id = this.detailComponentId;
    if (id && !this.componentGone) await this.editor.open({ kind: 'component', id, componentName: this.detailComponentName });
  }

  showInComponents(): void {
    const id = this.detailComponentId;
    if (!id || this.componentGone) return;
    this.shell?.selectComponent(id);
  }

  // Keyboard

  onFrameKey(event: KeyboardEvent): boolean {
    const count = this.profile?.frames.length ?? 0;
    const next = this.step(event.key, this.selectedFrame, count, ['ArrowLeft', 'ArrowUp'], ['ArrowRight', 'ArrowDown']);
    if (next === null) return true;
    this.selectFrame(next);
    this.focusById(`profiler-frame-${next}`);
    return false;
  }

  onFlameKey(event: KeyboardEvent): boolean {
    const bars = this.bars;
    const current = bars.findIndex((bar) => bar.key === this.flameTabStop);
    if (event.key === 'Enter' || event.key === ' ') {
      if (current >= 0) this.selectBar(bars[current].key);
      return false;
    }
    const next = this.step(event.key, current, bars.length, ['ArrowUp'], ['ArrowDown']);
    if (next === null) return true;
    this.focusKey = bars[next].key;
    this.focusById(`profiler-bar-${next}`);
    return false;
  }

  onRankedKey(event: KeyboardEvent): boolean {
    const items = this.rankedItems;
    const current = items.findIndex((item) => item.componentId === this.rankedTabStop);
    const next = this.step(event.key, current, items.length, ['ArrowUp'], ['ArrowDown']);
    if (next === null) return true;
    this.selectRanked(items[next].componentId);
    this.focusById(items[next].domId);
    return false;
  }

  // Internals

  private step(key: string, current: number, count: number, back: string[], forward: string[]): number | null {
    if (!count) return null;
    if (back.includes(key)) return Math.max(0, current - 1);
    if (forward.includes(key)) return Math.min(count - 1, current + 1);
    if (key === 'Home') return 0;
    if (key === 'End') return count - 1;
    return null;
  }

  private focusById(id: string): void {
    queueMicrotask(() => (this.root?.querySelector(`[id="${id}"]`) as HTMLElement | SVGElement | null)?.focus());
  }

  private spanDetail(span: FlameSpan, frame: ProfileFrame): string {
    if (span.hook === 'update') return `${span.name} · update · ${plural(span.updates ?? 0, 'binding update')} · ${formatMs(span.end - span.start)} ms`;
    const parts = [span.name, span.hook, `wall time ${formatMs(span.end - span.start)} ms`];
    if (span.awaited) parts.push(`waiting ${formatMs(span.awaited)} ms`);
    parts.push(`self ${formatMs(selfTime(span as ProfileSpan, frame.spans))} ms`);
    const parent = span.parentId ? this.nameOf(span.parentId) : null;
    if (parent) parts.push(`parent ${parent}`);
    return parts.join(' · ');
  }

  private nameOf(componentId: string): string | null {
    if (componentId in this.presentNames) return this.presentNames[componentId];
    for (const frame of this.profile?.frames ?? []) {
      const found = frame.spans.find((s) => s.componentId === componentId) ?? frame.updates.find((u) => u.componentId === componentId);
      if (found) return found.name;
    }
    return componentId;
  }

  private show(profile: ProfileSnapshot): void {
    this.width = this.flame?.clientWidth || this.root?.clientWidth || FALLBACK_WIDTH;
    this.profile = profile;
    this.selectedFrame = longestFrame(profile.frames);
    this.announcer.announce(profile.frames.length ? `Recording stopped, ${plural(profile.frames.length, 'frame')}` : NOTHING_RECORDED);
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

  private recordingText(frames: number): string {
    return `Recording… ${Math.floor((Date.now() - this.startedAt) / 1000)} s, ${plural(frames, 'frame')}`;
  }

  private get visible(): boolean {
    return !!this.root?.isConnected && !this.root.closest('[hidden]') && document.visibilityState !== 'hidden';
  }

  private async poll(): Promise<void> {
    if (!this.recording || !this.visible) return;
    const status = await this.debugHost.getProfilingStatus();
    if (!this.recording || isHookCallError(status)) return;
    if (status.recording) this.liveText = this.recordingText(status.activities);
    else await this.stop();
  }

  private stopPolling(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = null;
  }

  private readonly onWindowKeydown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || !this.root?.isConnected || this.root.closest('[hidden]')) return;
    if (isClearShortcut(event) && !this.recording) {
      event.preventDefault();
      this.clear();
      return;
    }
    if (!(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'e') return;
    event.preventDefault();
    void this.toggleRecording();
  };
}
