import { bindable, resolve } from 'aurelia';
import { FRAMEWORK_URL, parseStack, siteText, type StackFrame } from '../../shared/stack';
import type { SourceSite } from '../../shared/types';
import { IDebugHost } from '../di';

const MAX_FRAMES = 50;
const isExtensionFrame = (url: string) => url.startsWith('chrome-extension://') || url.split(/[?#]/)[0].endsWith('/build/hook.js');

interface FrameRow { fn: string; site: SourceSite | null; label: string; ariaLabel: string; subject: string }
/** A frame, or the button of a folded run of framework frames starting at `at` */
interface StackRow { key: string; frame: FrameRow | null; at: number; foldText: string; open: boolean; folded: boolean }

export class StackTrace {
  @bindable stack = '';
  @bindable open: ((site: SourceSite) => void) | null = null;
  @bindable openInEditor: ((site: SourceSite) => void) | null = null;
  /** Stands for the whole stack while it has no app frame, which then folds behind this text */
  @bindable noAppText = '';
  /** Starts the Timeline's recording; offered below a stack without an app frame, null where that would tell nothing new */
  @bindable recordTimeline: (() => Promise<void>) | null = null;
  /** Folded runs the user opened, by the index of their first frame */
  expanded: Record<number, boolean> = {};

  private readonly debugHost = resolve(IDebugHost);

  stackChanged(): void {
    this.expanded = {};
  }

  private get allFrames(): StackFrame[] {
    return parseStack(this.stack).filter(({ site }) => !site || !isExtensionFrame(site.url));
  }

  /** By the original file once it is known: a bundle holds Aurelia in the app's own file. A frame that folds by its URL is off the screen and asks for nothing. */
  private isFramework({ site }: StackFrame): boolean {
    if (!site) return false;
    const { sites } = this.debugHost;
    const place = FRAMEWORK_URL.test(site.url) ? sites.known(site) : sites.shown(site);
    return FRAMEWORK_URL.test(place?.url ?? site.url);
  }

  private frameRow({ fn, site }: StackFrame): FrameRow {
    const name = fn ?? '(anonymous)';
    if (!site) return { fn: name, site, label: '', ariaLabel: '', subject: '' };
    const place = this.debugHost.sites.shown(site);
    const subject = place.line === null ? place.file : `${place.file} line ${place.line}`;
    return { fn: name, site, label: siteText(place), ariaLabel: `Open ${subject} in Sources`, subject };
  }

  private get noAppFrame(): boolean {
    return !this.allFrames.some((frame) => frame.site && !this.isFramework(frame));
  }

  get offerRecord(): boolean {
    return !!this.recordTimeline && this.noAppFrame;
  }

  /** Runs of two or more framework frames fold into one button, so the app's own frames stand out */
  get rows(): StackRow[] {
    const frames = this.allFrames.slice(0, MAX_FRAMES);
    const rows: StackRow[] = [];
    const noApp = !!this.noAppText && this.noAppFrame;
    for (let i = 0; i < frames.length; ) {
      let end = noApp ? frames.length : i;
      while (end < frames.length && this.isFramework(frames[end])) end++;
      if (end - i < 2 && !noApp) {
        rows.push({ key: String(i), frame: this.frameRow(frames[i]), at: i, foldText: '', open: false, folded: false });
        i++;
        continue;
      }
      const open = !!this.expanded[i];
      rows.push({ key: `fold-${i}`, frame: null, at: i, foldText: noApp ? this.noAppText : `${end - i} framework frames`, open, folded: false });
      if (open) for (let j = i; j < end; j++) rows.push({ key: String(j), frame: this.frameRow(frames[j]), at: j, foldText: '', open: false, folded: true });
      i = end;
    }
    return rows;
  }

  get moreText(): string {
    const more = this.allFrames.length - MAX_FRAMES;
    return more > 0 ? `… ${more} more frames` : '';
  }

  toggle(at: number): void {
    this.expanded = { ...this.expanded, [at]: !this.expanded[at] };
  }

  /** The link goes away once the Timeline records, so the section's header takes the focus */
  async startRecording(event: Event): Promise<void> {
    const header = (event.target as Element).closest('section')?.querySelector<HTMLElement>('.section-header');
    await this.recordTimeline?.();
    header?.focus();
  }

  activate(site: SourceSite, event: MouseEvent): void {
    if (event.shiftKey) this.openInEditor?.(site);
    else this.open?.(site);
  }

  onKeydown(site: SourceSite, event: KeyboardEvent): void {
    if (event.key !== 'Enter' || !event.shiftKey) return;
    event.preventDefault();
    this.openInEditor?.(site);
  }
}
