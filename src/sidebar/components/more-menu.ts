import { INode, queueTask, resolve } from 'aurelia';
import { focusLeavesMenu, menuKeydown } from './property-list';

/** The "…" More actions button with a menu of the `role="menuitem"` buttons projected into it */
export class MoreMenu {
  private readonly host = resolve(INode) as HTMLElement;
  open = false;

  toggle(): void {
    this.open = !this.open;
    if (this.open) queueTask(() => [...this.host.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.checkVisibility?.() !== false)?.focus());
  }

  onKeydown(event: KeyboardEvent): boolean {
    return menuKeydown(event, () => { this.open = false; });
  }

  onFocusout(event: FocusEvent): void {
    if (focusLeavesMenu(event)) this.open = false;
  }

  onClick(event: MouseEvent): void {
    const item = (event.target as Element).closest('[role="menuitem"]');
    if (!item || item.getAttribute('aria-disabled') === 'true') return;
    const menu = event.currentTarget as HTMLElement;
    if (menu.contains(document.activeElement)) (menu.previousElementSibling as HTMLElement).focus();
    this.open = false;
  }
}
