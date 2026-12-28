import { bindable, observable, queueTask } from 'aurelia';
import { formatNumber } from '../shared/notation';
import { noMatch } from '../shared/sentences';

export interface PaletteEntry {
  group: string;
  label: string;
  detail?: string;
  /** Keys from SHORTCUTS, shown as a key in the detail slot */
  shortcut?: string;
  /** Listed only once something is typed */
  whenTyped?: true;
  run: () => void;
}

const MAX_ROWS = 50;

/** Ctrl+K "Run a command": filters the entries the panel built when it opened; more may join at the end while it is open */
export class CommandPalette {
  @bindable entries: PaletteEntry[] = [];
  @bindable close: () => void = () => {};
  @observable query = '';

  dialog: HTMLElement | null = null;
  field: HTMLInputElement | null = null;
  matches: PaletteEntry[] = [];
  activeIndex = 0;
  private haystacks: string[] = [];
  private returnTo: HTMLElement | null = null;
  private closed = false;

  // if.bind keeps the view model between openings
  binding(): void {
    this.closed = false;
    this.query = '';
    this.returnTo = document.activeElement as HTMLElement | null;
    this.entriesChanged();
    this.activeIndex = 0;
  }

  entriesChanged(): void {
    this.haystacks = this.entries.map((entry) => `${entry.group} ${entry.label} ${entry.detail ?? ''}`.toLowerCase());
    this.filter();
  }

  attached(): void {
    this.field?.focus();
    document.addEventListener('mousedown', this.onOutsidePress, true);
  }

  detaching(): void {
    document.removeEventListener('mousedown', this.onOutsidePress, true);
    const focus = document.activeElement;
    if (!focus || focus === document.body || this.dialog?.contains(focus)) this.returnTo?.focus();
  }

  queryChanged(): void {
    this.filter();
    this.activeIndex = 0;
  }

  private filter(): void {
    const words = this.query.toLowerCase().split(' ').filter(Boolean);
    this.matches = this.entries.filter((entry, i) => (words.length || !entry.whenTyped) && words.every((word) => this.haystacks[i].includes(word)));
  }

  get rows(): PaletteEntry[] {
    return this.matches.slice(0, MAX_ROWS);
  }

  get moreText(): string | null {
    const more = this.matches.length - MAX_ROWS;
    return more > 0 ? `${formatNumber(more)} more, type to narrow` : null;
  }

  get noMatchText(): string {
    return noMatch('commands', this.query);
  }

  clear(): void {
    this.query = '';
    this.field?.focus();
  }

  get activeId(): string | null {
    return this.activeIndex < this.rows.length ? `palette-option-${this.activeIndex}` : null;
  }

  onKeydown(event: KeyboardEvent): boolean {
    const count = this.rows.length;
    if (event.key !== 'Escape' && event.target !== this.field) return true;
    if (event.key === 'Escape') this.finish();
    else if (event.key === 'Enter') {
      if (count) this.run(this.rows[this.activeIndex]);
    } else if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && count) {
      this.activeIndex = (this.activeIndex + (event.key === 'ArrowDown' ? 1 : -1) + count) % count;
      const id = this.activeId!;
      queueTask(() => document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' }));
    } else return true;
    event.preventDefault();
    event.stopPropagation();
    return false;
  }

  onFocusout(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && !this.dialog?.contains(next)) this.finish();
  }

  // A press on a blank area moves the focus to body with no relatedTarget, which focusout cannot tell from the window losing focus
  private readonly onOutsidePress = (event: MouseEvent): void => {
    if (!this.dialog?.contains(event.target as Node)) this.finish();
  };

  run(entry: PaletteEntry): void {
    this.finish();
    entry.run();
  }

  // Restoring the focus on detach fires focusout, which must not close twice
  private finish(): void {
    if (this.closed) return;
    this.closed = true;
    this.close();
  }
}
