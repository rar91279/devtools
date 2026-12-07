import { bindable, customAttribute, resolve, INode } from 'aurelia';

@customAttribute('highlight')
export class Highlight {
  @bindable({ primary: true }) color = 'gold';
  private readonly host = resolve(INode) as HTMLElement;

  colorChanged(): void {
    this.host.style.outline = `2px solid ${this.color}`;
  }
}
