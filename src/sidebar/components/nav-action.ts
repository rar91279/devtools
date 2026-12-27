import { bindable, containerless, resolve } from 'aurelia';
import { IEditorOpener } from '../editor-opener';

export type NavKind = 'elements' | 'sources' | 'editor';

const KINDS: Record<NavKind, { label: string; d: string; verb: string; target: string; plain: string }> = {
  elements: { label: 'Elements', d: 'M5 3L2.5 8 5 13M11 3l2.5 5L11 13', verb: 'Reveal', target: 'in Elements', plain: 'Reveal in Elements' },
  sources: { label: 'Sources', d: 'M6 2.5c-1.5 0-2 .7-2 2v1.8c0 .9-.5 1.5-1.5 1.7 1 .2 1.5.8 1.5 1.7v1.8c0 1.3.5 2 2 2M10 2.5c1.5 0 2 .7 2 2v1.8c0 .9.5 1.5 1.5 1.7-1 .2-1.5.8-1.5 1.7v1.8c0 1.3-.5 2-2 2', verb: 'Open', target: 'in Sources', plain: 'Open in Sources' },
  editor: { label: 'Editor', d: 'M10.5 2.5l3 3L6 13H3v-3l7.5-7.5zM9 4l3 3', verb: 'Open', target: 'in editor', plain: 'Open in editor' },
};

@containerless
export class NavAction {
  @bindable kind: NavKind = 'sources';
  @bindable subject = '';
  /** The whole title, or empty for one made from the subject and the shortcut */
  @bindable tip: string | null = '';
  /** The button's accessible description, such as a row mark it stands in for */
  @bindable description: string | null = '';
  @bindable disabled = false;
  @bindable compact = false;
  /** The key that presses this button while it is shown, see button-keys.ts */
  @bindable shortcut = '';
  @bindable action: (() => unknown) | null = null;

  private readonly editor = resolve(IEditorOpener);

  get spec() {
    return KINDS[this.kind] ?? KINDS.sources;
  }

  get ariaLabel(): string {
    const { verb, target, plain } = this.spec;
    return this.subject ? `${verb} ${this.subject} ${target}` : plain;
  }

  get title(): string {
    if (this.tip) return this.tip;
    if (this.kind === 'editor') return this.editor.titleOf(this.subject ? `Open ${this.subject}` : 'Open', this.shortcut);
    return this.shortcut ? `${this.ariaLabel} (${this.shortcut})` : this.ariaLabel;
  }

  get buttonClass(): string {
    return `icon-btn nav-action nav-${this.kind}${this.compact ? ' compact' : ''}`;
  }

  run(): void {
    if (!this.disabled) this.action?.();
  }
}
