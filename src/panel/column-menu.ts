import { bindable, queueTask } from 'aurelia';
import { menuButtonKeydown } from '../sidebar/components/property-list';
import type { ColumnSpec, TableColumns } from './table-columns';

const MENU_WIDTH_PX = 180;
const ITEMS = '[role^="menuitem"]';

/** The Columns button of a panel table header and its menu; `openAt` opens the same menu at the pointer from a header right-click */
export class ColumnMenu {
  @bindable columns!: TableColumns;

  isOpen = false;
  items: ColumnSpec[] = [];
  x = 0;
  y = 0;
  button: HTMLButtonElement | null = null;
  menu: HTMLElement | null = null;

  get position(): string {
    return `left: ${this.x}px; top: ${this.y}px`;
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.openAtButton();
  }

  onButtonKeydown(event: KeyboardEvent): boolean {
    return menuButtonKeydown(event, () => this.openAtButton());
  }

  private openAtButton(): void {
    const rect = this.button?.getBoundingClientRect();
    this.open((rect?.right ?? 0) - MENU_WIDTH_PX, rect?.bottom ?? 0);
  }

  openAt(event: MouseEvent): void {
    event.preventDefault();
    this.open(event.clientX, event.clientY);
  }

  toggleColumn(id: string): void {
    if (id === this.columns.main) return;
    this.columns.toggle(id);
    this.close();
  }

  reset(): void {
    this.columns.reset();
    this.close();
  }

  onMenuKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' || event.key === 'Tab') {
      event.stopPropagation();
      if (event.key === 'Escape') event.preventDefault();
      this.close();
      return;
    }
    const items = [...(this.menu?.querySelectorAll<HTMLElement>(ITEMS) ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[(next + items.length) % items.length]?.focus();
  }

  onMenuFocusout(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && (this.menu?.contains(next) || next === this.button)) return;
    this.isOpen = false;
  }

  private open(x: number, y: number): void {
    const width = typeof window === 'undefined' ? Infinity : window.innerWidth;
    this.x = Math.max(0, Math.min(x, width - MENU_WIDTH_PX));
    this.y = y;
    this.items = this.columns.columns.filter((column) => column.canShow?.() ?? true);
    this.isOpen = true;
    queueTask(() => {
      this.menu?.showPopover?.();
      this.menu?.querySelector<HTMLElement>(ITEMS)?.focus();
    });
  }

  private close(): void {
    this.isOpen = false;
    this.button?.focus();
  }
}
