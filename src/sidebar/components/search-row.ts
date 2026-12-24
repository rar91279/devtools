import { BindingMode, bindable, resolve } from 'aurelia';
import { IAnnouncer } from '../announcer';
import type { TreeView } from './tree-view';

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
  /** The tree below, for one button that expands or collapses all its rows */
  @bindable tree: TreeView | null = null;

  private readonly announcer = resolve(IAnnouncer);

  readonly countId = `search-count-${++rows}`;

  get hasText(): boolean {
    return !!this.value;
  }

  /** A filter opens the rows itself, so there is nothing to toggle while there is text */
  get canExpand(): boolean {
    return !this.hasText && !!this.tree?.anyExpandable;
  }

  get expandLabel(): string {
    return this.tree?.anyCollapsed ? 'Expand all' : 'Collapse all';
  }

  get expandIcon(): string {
    return this.tree?.anyCollapsed ? 'expand' : 'collapse';
  }

  toggleExpand(): void {
    const expand = !!this.tree?.anyCollapsed;
    if (expand) this.tree?.expandAll();
    else this.tree?.collapseAll();
    this.announcer.announce(expand ? 'All rows expanded' : 'All rows collapsed');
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
