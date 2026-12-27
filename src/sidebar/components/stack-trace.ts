import { bindable } from 'aurelia';
import { FRAMEWORK_URL, parseStack } from '../../shared/stack';
import type { SourceSite } from '../../shared/types';

const MAX_FRAMES = 50;
const isExtensionFrame = (url: string) => url.startsWith('chrome-extension://') || url.split(/[?#]/)[0].endsWith('/build/hook.js');
const fileOf = (url: string) => url.split(/[?#]/)[0].split('/').pop() ?? url;
const isFramework = (frame: FrameRow) => !!frame.site && FRAMEWORK_URL.test(frame.site.url);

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

  stackChanged(): void {
    this.expanded = {};
  }

  private get allFrames(): FrameRow[] {
    return parseStack(this.stack)
      .filter(({ site }) => !site || !isExtensionFrame(site.url))
      .map(({ fn, site }) => ({
        fn: fn ?? '(anonymous)',
        site,
        label: site ? `${fileOf(site.url)}:${site.line}` : '',
        ariaLabel: site ? `Open ${fileOf(site.url)} line ${site.line} in Sources` : '',
        subject: site ? `${fileOf(site.url)} line ${site.line}` : '',
      }));
  }

  private get noAppFrame(): boolean {
    return !this.allFrames.some((frame) => frame.site && !isFramework(frame));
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
      while (end < frames.length && isFramework(frames[end])) end++;
      if (end - i < 2 && !noApp) {
        rows.push({ key: String(i), frame: frames[i], at: i, foldText: '', open: false, folded: false });
        i++;
        continue;
      }
      const open = !!this.expanded[i];
      rows.push({ key: `fold-${i}`, frame: null, at: i, foldText: noApp ? this.noAppText : `${end - i} framework frames`, open, folded: false });
      if (open) for (let j = i; j < end; j++) rows.push({ key: String(j), frame: frames[j], at: j, foldText: '', open: false, folded: true });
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
