import { bindable, containerless, resolve } from 'aurelia';
import { type CauseParts, causeText } from '../../shared/cause-text';
import { couldNotOpen } from '../../shared/sentences';
import type { UpdateCause } from '../../shared/types';
import { IAnnouncer } from '../announcer';
import { IDebugHost } from '../di';
import { IEditorOpener } from '../editor-opener';

/** What caused an update, a store action or a message, in the same words and with the same links wherever it stands */
@containerless
export class CauseText {
  @bindable cause: UpdateCause | null = null;
  /** The selected component is not named */
  @bindable selectedId: string | null = null;
  /** Made before a reload, so its component is gone */
  @bindable earlier = false;
  /** What it ran inside, behind the words */
  @bindable parent = '';
  /** Shows the Timeline row, when a recording kept it */
  @bindable showRow: (() => void) | null = null;
  @bindable selectComponent: ((componentId: string) => void) | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);

  get parts(): CauseParts | null {
    return this.cause && causeText(this.cause, this.selectedId);
  }

  get linked(): boolean {
    return !!(this.showRow && this.cause?.rowId);
  }

  get linkTitle(): string {
    return `${this.cause?.event ? `${this.cause.label}\n` : ''}Show this event in the Timeline`;
  }

  get selects(): boolean {
    return !!this.selectComponent && !this.earlier;
  }

  get opens(): boolean {
    return !!this.parts?.method && !this.earlier;
  }

  select(): void {
    if (this.cause?.componentId) this.selectComponent?.(this.cause.componentId);
  }

  async openInSources(): Promise<void> {
    const method = this.parts?.method;
    if (!method) return;
    const result = await this.debugHost.openMemberSource(method.componentId, method.member);
    if (result !== true) this.announcer.announce(couldNotOpen(method.text, result));
  }

  async openInEditor(): Promise<void> {
    const method = this.parts?.method;
    if (method) await this.editor.open({ kind: 'member', id: method.componentId, member: method.member, componentName: method.componentName });
  }
}
