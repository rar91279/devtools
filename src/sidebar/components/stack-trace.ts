import { bindable } from 'aurelia';
import { parseStack } from '../../shared/stack';
import type { SourceSite } from '../../shared/types';

const MAX_FRAMES = 50;
const isExtensionFrame = (url: string) => url.startsWith('chrome-extension://') || url.split(/[?#]/)[0].endsWith('/build/hook.js');
const fileOf = (url: string) => url.split(/[?#]/)[0].split('/').pop() ?? url;

interface FrameRow { fn: string; site: SourceSite | null; label: string; ariaLabel: string; editorLabel: string }

export class StackTrace {
  @bindable stack = '';
  @bindable open: ((site: SourceSite) => void) | null = null;
  @bindable openInEditor: ((site: SourceSite) => void) | null = null;

  private get allFrames(): FrameRow[] {
    return parseStack(this.stack)
      .filter(({ site }) => !site || !isExtensionFrame(site.url))
      .map(({ fn, site }) => ({
        fn: fn ?? '(anonymous)',
        site,
        label: site ? `${fileOf(site.url)}:${site.line}` : '',
        ariaLabel: site ? `Open ${fileOf(site.url)} line ${site.line} in Sources` : '',
        editorLabel: site ? `Open ${fileOf(site.url)} line ${site.line} in editor` : '',
      }));
  }

  get frames(): FrameRow[] {
    return this.allFrames.slice(0, MAX_FRAMES);
  }

  get moreText(): string {
    const more = this.allFrames.length - MAX_FRAMES;
    return more > 0 ? `… ${more} more frames` : '';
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
