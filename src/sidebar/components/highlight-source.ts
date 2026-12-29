import { bindable, customAttribute, INode, resolve } from 'aurelia';
import { IHighlightService } from '../highlight-service';

/** `highlight-source.bind="componentId"`: hover and focus on this row outline the component on the page. */
@customAttribute('highlight-source')
export class HighlightSource {
  @bindable value: string | null = null;

  private readonly host = resolve(INode) as HTMLElement;
  private readonly service = resolve(IHighlightService);

  private readonly onEnter = () => this.value && this.service.enter(this.value);
  private readonly onLeave = () => this.value && this.service.leave(this.value);
  private readonly onFocus = () => this.value && this.service.focus(this.value);
  private readonly onBlur = (event: FocusEvent) => this.value && this.service.blur(this.value, event.relatedTarget);

  attached(): void {
    this.service.register(this.host);
    this.host.addEventListener('mouseenter', this.onEnter);
    this.host.addEventListener('mouseleave', this.onLeave);
    this.host.addEventListener('focus', this.onFocus);
    this.host.addEventListener('blur', this.onBlur);
  }

  valueChanged(_value: string | null, before: string | null): void {
    if (before) this.service.release(before);
  }

  detaching(): void {
    this.service.unregister(this.host);
    this.host.removeEventListener('mouseenter', this.onEnter);
    this.host.removeEventListener('mouseleave', this.onLeave);
    this.host.removeEventListener('focus', this.onFocus);
    this.host.removeEventListener('blur', this.onBlur);
    if (this.value) this.service.release(this.value);
  }
}
