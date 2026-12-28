import { tasksSettled } from '@aurelia/runtime';
import { BindingMode, bindable, INode, queueTask, resolve } from 'aurelia';
import { isFindShortcut } from '../../shared/shortcuts';
import { IAnnouncer } from '../announcer';

/** What one button expands or collapses: a tree, or an owner that does more than its tree */
export interface Expandable {
  readonly anyCollapsed: boolean;
  readonly anyExpandable: boolean;
  expandAll(): void;
  collapseAll(): void;
}

/** Moves the focus into the list below: to its first row, or to its first match or tab stop */
export type FocusList = (first: boolean) => void;

/** The owner's typing pause: applies the waiting text now, and answers false when the list already shows it */
export interface PendingText {
  flush(): boolean | Promise<unknown>;
}

let ids = 0;
const rows = new Set<SearchRow>();

/**
 * Ctrl+F and / go to the row whose `data-find` area holds the focus, else to the visible tab's (`data-find="tab"`).
 * A details pane around a shared view is its area too (`data-find="pane"`). A modal dialog keeps the key from the tab behind it.
 * One window capture listener for all rows, so a handled key never reaches the DevTools keyboard forwarder on document.
 */
function onFind(event: KeyboardEvent): void {
  if (event.defaultPrevented || !isFindShortcut(event)) return;
  const usable = [...rows].filter((row) => row.canFind);
  const target = event.target instanceof Node ? event.target : null;
  const around = usable.filter((row) => row.area!.contains(target));
  const row = around.find((r) => !around.some((other) => other !== r && r.area!.contains(other.area))) ?? usable.find((r) => r.area!.matches('dialog')) ?? usable.find((r) => r.area!.getAttribute('data-find') === 'tab');
  if (!row) return;
  event.preventDefault();
  event.stopPropagation();
  row.find();
}

/** The one search row above every tree and list, with its keyboard; while it has text it shows the count, the steps and Clear */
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
  @bindable focusList: FocusList | null = null;
  @bindable typing: PendingText | null = null;
  /** Brings a hidden row into view before the Find shortcut focuses it; without it a hidden row is skipped */
  @bindable beforeFind: (() => void) | null = null;
  /** The owner's own keys, asked first; a key it prevents is not handled here */
  @bindable onKey: ((event: KeyboardEvent) => unknown) | null = null;
  /** Set when the results open as a list under the field: whether it is open and which option is active */
  @bindable combobox: { expanded: boolean; active: string | null } | null = null;
  @bindable step: ((direction: 1 | -1) => void) | null = null;
  @bindable stepDisabled = false;
  @bindable regex = false;
  @bindable toggleRegex: (() => void) | null = null;
  /** The tree below, for one button that expands or collapses all its rows */
  @bindable tree: Expandable | null = null;

  area: Element | null = null;

  private readonly announcer = resolve(IAnnouncer);
  private readonly host = resolve(INode) as HTMLElement;

  readonly countId = `search-count-${++ids}`;

  attached(): void {
    this.area = this.host.closest('[data-find="pane"]') ?? this.host.closest('[data-find]');
    if (!this.area) return;
    if (!rows.size) window.addEventListener('keydown', onFind, true);
    rows.add(this);
  }

  detaching(): void {
    if (rows.delete(this) && !rows.size) window.removeEventListener('keydown', onFind, true);
  }

  get canFind(): boolean {
    return !(this.beforeFind ? this.area! : this.host).closest('[hidden]');
  }

  find(): void {
    const focus = () => {
      this.field?.focus();
      this.field?.select();
    };
    if (!this.beforeFind) return focus();
    this.beforeFind();
    // Not in a task of its own: that one can run before the row is shown, and a hidden field takes no focus
    void tasksSettled().then(focus, focus);
  }

  get hasText(): boolean {
    return !!this.value;
  }

  /** The count as a number, for a row too narrow for its words */
  get shortCount(): string {
    return this.count.replace('No', '0').replace(/ match(es)?$/, '');
  }

  get canExpand(): boolean {
    return !!this.tree?.anyExpandable;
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

  // Always handled: a key that got through would end up in DevTools, where Escape opens the drawer
  onKeydown(event: KeyboardEvent): void {
    this.onKey?.(event);
    if (event.defaultPrevented || event.isComposing) return;
    if (event.key === 'Escape') this.onEscape();
    else if (event.key === 'ArrowDown') this.whenApplied(() => this.focusList?.(false));
    else if (event.key === 'Enter' && !event.altKey) {
      if (this.step) this.stepTo(event.shiftKey ? -1 : 1);
      else this.whenApplied(() => this.focusList?.(true));
    } else return;
    event.preventDefault();
    event.stopPropagation();
  }

  onEscape(): void {
    if (this.hasText) this.clear();
    else this.whenApplied(() => this.focusList?.(false));
  }

  stepTo(direction: 1 | -1): void {
    this.whenApplied(() => this.step?.(direction));
  }

  /** Acts on the list of the typed text, once its rows are rendered; not when the user has typed on or gone elsewhere meanwhile */
  private whenApplied(act: () => void): void {
    const applied = this.typing?.flush();
    if (!applied) return act();
    const { value } = this;
    const { activeElement } = document;
    void Promise.resolve(applied).then(() => queueTask(() => {
      if (this.value === value && document.activeElement === activeElement) act();
    }));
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
