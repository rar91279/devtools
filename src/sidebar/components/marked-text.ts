import { bindable, customAttribute, INode, resolve } from 'aurelia';
import type { TextMatcher } from '../text-match';

/** The element's text with the part a filter matches in a mark: `marked-text="text.bind: row.label; by.bind: matcher"` */
@customAttribute('marked-text')
export class MarkedText {
  @bindable text = '';
  @bindable by: TextMatcher | null = null;

  private readonly host = resolve(INode) as HTMLElement;

  bound(): void {
    this.show();
  }

  textChanged(): void {
    this.show();
  }

  byChanged(): void {
    this.show();
  }

  private show(): void {
    const text = this.text ?? '';
    const hit = this.by?.find(text);
    if (!hit?.length) {
      this.host.textContent = text;
      return;
    }
    const mark = document.createElement('mark');
    mark.textContent = text.slice(hit.at, hit.at + hit.length);
    this.host.replaceChildren(text.slice(0, hit.at), mark, text.slice(hit.at + hit.length));
  }
}
