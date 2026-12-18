import { bindable, BindingMode, INode, queueTask, resolve } from 'aurelia';

export interface TabDefinition {
  id: string;
  label: string;
  title?: string;
  recording?: boolean;
  recordingTitle?: string;
  group?: string;
  /** Shown instead of the label, which stays for screen readers */
  icon?: string;
}

const MORE_WIDTH = 28;

const groupStarts = (tabs: TabDefinition[]): Record<string, true> =>
  Object.fromEntries(tabs.flatMap((tab, index) => (index > 0 && tab.group !== tabs[index - 1].group ? [[tab.id, true]] : [])));

/** Indexes of the tabs that go into the More tabs menu, from the end; the active tab always stays in the bar */
export function overflowingTabs(widths: number[], available: number, moreWidth: number, active: number): number[] {
  if (widths.reduce((sum, width) => sum + width, 0) <= available) return [];
  const budget = available - moreWidth;
  let used = widths[active] ?? 0;
  let full = false;
  const hidden: number[] = [];
  widths.forEach((width, index) => {
    if (index === active) return;
    if (!full && used + width <= budget) used += width;
    else {
      full = true;
      hidden.push(index);
    }
  });
  return hidden;
}

export class TabBar {
  @bindable tabs: TabDefinition[] = [];
  @bindable({ mode: BindingMode.twoWay }) active = '';
  @bindable label = 'Aurelia panel';
  @bindable keyshortcuts: string | null = null;
  @bindable hint: string | null = null;

  isMenuOpen = false;
  overflow: Record<string, true> = {};
  moreButton: HTMLButtonElement | null = null;
  menu: HTMLElement | null = null;

  private readonly host = resolve(INode) as HTMLElement;
  private readonly widths = new Map<string, number>();
  private observer: ResizeObserver | null = null;
  private frame = 0;
  private focusAfterLayout: string | null = null;

  get overflowTabs(): TabDefinition[] {
    return this.tabs.filter((tab) => this.overflow[tab.id]);
  }

  get groupStarts(): Record<string, true> {
    return groupStarts(this.shownTabs);
  }

  get menuGroupStarts(): Record<string, true> {
    return groupStarts(this.overflowTabs);
  }

  get hasOverflow(): boolean {
    return this.overflowTabs.length > 0;
  }

  attached(): void {
    if (typeof ResizeObserver === 'undefined') return;
    this.observer = new ResizeObserver(() => this.scheduleLayout());
    this.observer.observe(this.host);
  }

  detaching(): void {
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
  }

  tabsChanged(): void {
    this.scheduleLayout();
  }

  activeChanged(): void {
    this.scheduleLayout();
  }

  // Measure in the next frame, never inside the ResizeObserver callback, so the change cannot loop
  private scheduleLayout(): void {
    if (typeof requestAnimationFrame !== 'function') return;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.layout());
  }

  layout(): void {
    for (const tab of this.tabs) {
      const element = this.tabElement(tab.id);
      if (element && !element.hidden) this.widths.set(tab.id, element.offsetWidth);
    }
    const widths = this.tabs.map((tab) => this.widths.get(tab.id) ?? 0);
    const active = this.tabs.findIndex((tab) => tab.id === this.active);
    const hidden = overflowingTabs(widths, this.host.clientWidth, MORE_WIDTH, active);
    this.overflow = Object.fromEntries(hidden.map((index) => [this.tabs[index].id, true]));
    if (!this.hasOverflow) this.isMenuOpen = false;
    const focus = this.focusAfterLayout;
    this.focusAfterLayout = null;
    if (focus) queueTask(() => this.tabElement(focus)?.focus());
  }

  select(id: string): void {
    this.active = id;
  }

  private tabElement(id: string): HTMLElement | null {
    return this.host.querySelector<HTMLElement>(`#tab-${id}`);
  }

  private get shownTabs(): TabDefinition[] {
    return this.tabs.filter((tab) => !this.overflow[tab.id]);
  }

  onKeydown(event: KeyboardEvent): void {
    const shown = this.shownTabs;
    const last = shown.length - 1;
    const index = shown.findIndex((tab) => tab.id === this.active);
    let next: number;
    if (event.key === 'ArrowRight' && index === last && this.hasOverflow) {
      event.preventDefault();
      this.moreButton?.focus();
      return;
    }
    if (event.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    else if (event.key === 'ArrowLeft') next = index <= 0 ? last : index - 1;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = last;
    else return;

    event.preventDefault();
    const id = shown[next].id;
    this.select(id);
    this.tabElement(id)?.focus();
  }

  onMoreKeydown(event: KeyboardEvent): boolean {
    const shown = this.shownTabs;
    if (event.key === 'ArrowDown') {
      this.openMenu();
      return false;
    }
    const target = event.key === 'ArrowLeft' ? shown[shown.length - 1] : event.key === 'ArrowRight' ? shown[0] : null;
    if (!target) return true;
    this.select(target.id);
    this.tabElement(target.id)?.focus();
    return false;
  }

  toggleMenu(): void {
    if (this.isMenuOpen) this.isMenuOpen = false;
    else this.openMenu();
  }

  private openMenu(): void {
    this.isMenuOpen = true;
    queueTask(() => this.menu?.querySelector<HTMLElement>('[role="menuitemradio"]')?.focus());
  }

  onMenuKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Escape') {
      event.stopPropagation();
      this.isMenuOpen = false;
      this.moreButton?.focus();
      return false;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return true;
    const items = [...(this.menu?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(at + step + items.length) % items.length]?.focus();
    return false;
  }

  onMenuFocusout(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    if (next && (this.menu?.contains(next) || next === this.moreButton)) return;
    this.isMenuOpen = false;
  }

  chooseFromMenu(id: string): void {
    this.isMenuOpen = false;
    this.focusAfterLayout = id;
    this.select(id);
  }
}
