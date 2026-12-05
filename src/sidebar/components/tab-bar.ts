import { bindable, BindingMode, INode, resolve } from 'aurelia';

export interface TabDefinition {
  id: string;
  label: string;
  title?: string;
  note?: string;
  recording?: boolean;
}

const KEY_OFFSETS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

export class TabBar {
  @bindable tabs: TabDefinition[] = [];
  @bindable({ mode: BindingMode.twoWay }) active = '';
  @bindable label = 'Aurelia panel';
  @bindable keyshortcuts: string | null = null;
  @bindable hint: string | null = null;

  isMenuOpen = false;

  private readonly host = resolve(INode) as HTMLElement;

  get activeLabel(): string {
    return this.tabs.find((tab) => tab.id === this.active)?.label ?? '';
  }

  get menuTitle(): string {
    return `${this.activeLabel} tab is open: choose another tab`;
  }

  select(id: string): void {
    this.active = id;
  }

  onKeydown(event: KeyboardEvent): void {
    const count = this.tabs.length;
    const index = this.tabs.findIndex((tab) => tab.id === this.active);
    let next: number;
    if (event.key in KEY_OFFSETS) next = (index + KEY_OFFSETS[event.key] + count) % count;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = count - 1;
    else return;

    event.preventDefault();
    const id = this.tabs[next].id;
    this.select(id);
    this.host.querySelector<HTMLElement>(`#tab-${id}`)?.focus();
  }

  toggleMenu(): void {
    this.isMenuOpen = !this.isMenuOpen;
  }

  chooseFromMenu(id: string): void {
    this.select(id);
    this.isMenuOpen = false;
  }
}
