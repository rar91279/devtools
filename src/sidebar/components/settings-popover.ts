import { bindable, INode, resolve } from 'aurelia';
import type { ThemeSetting } from '../../shared/types';

export type SettingKey = 'follow' | 'highlight' | 'theme';
export type SettingChange = (key: SettingKey, value: boolean | ThemeSetting) => void;

export const THEME_OPTIONS: { value: ThemeSetting; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export class SettingsPopover {
  @bindable follow = true;
  @bindable highlight = true;
  @bindable theme: ThemeSetting = 'auto';
  @bindable onChange: SettingChange | null = null;

  readonly themes = THEME_OPTIONS;
  isOpen = false;
  gear: HTMLButtonElement | null = null;
  dialog: HTMLElement | null = null;

  private readonly host = resolve(INode) as HTMLElement;
  private readonly onOutsidePointer = (event: Event) => {
    if (!this.host.contains(event.target as Node)) this.close(false);
  };

  detaching(): void {
    document.removeEventListener('pointerdown', this.onOutsidePointer, true);
  }

  toggle(): void {
    if (this.isOpen) this.close(true);
    else this.open();
  }

  open(): void {
    this.isOpen = true;
    document.addEventListener('pointerdown', this.onOutsidePointer, true);
    queueMicrotask(() => this.dialog?.querySelector('input')?.focus());
  }

  close(returnFocus: boolean): void {
    this.isOpen = false;
    document.removeEventListener('pointerdown', this.onOutsidePointer, true);
    if (returnFocus) this.gear?.focus();
  }

  onKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    this.close(true);
  }

  emit(key: SettingKey, value: boolean | ThemeSetting): void {
    this.onChange?.(key, value);
  }
}
