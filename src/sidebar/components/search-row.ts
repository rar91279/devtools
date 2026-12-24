import { BindingMode, bindable } from 'aurelia';

let rows = 0;

/** The one search row above every tree and list; while it has text it shows the count, the steps and Clear */
export class SearchRow {
  @bindable({ mode: BindingMode.twoWay }) value = '';
  /** The field element, handed to the owner for its shortcuts and focus */
  @bindable({ mode: BindingMode.fromView }) field: HTMLInputElement | null = null;
  @bindable placeholder = '';
  @bindable label = '';
  @bindable hint = '';
  @bindable controls: string | null = null;
  @bindable shortcuts: string | null = null;
  @bindable count = '';
  @bindable invalid = false;
  @bindable onKey: ((event: KeyboardEvent) => unknown) | null = null;
  @bindable step: ((direction: 1 | -1) => void) | null = null;
  @bindable stepDisabled = false;
  @bindable regex = false;
  @bindable toggleRegex: (() => void) | null = null;

  readonly countId = `search-count-${++rows}`;

  get hasText(): boolean {
    return !!this.value;
  }

  /** As if the user had deleted the text, so whoever listens to the field hears of it */
  clear(): void {
    const field = this.field;
    if (!field) return;
    field.value = '';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.focus();
  }
}
