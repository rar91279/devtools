import { bindable, INode, resolve } from 'aurelia';
import type { ThemeSetting } from '../../shared/types';

export type SettingKey = 'follow' | 'highlight' | 'theme' | 'bufferSize';
export type SettingValue = boolean | ThemeSetting | number;
export type SettingChange = (key: SettingKey, value: SettingValue) => void;
export const BUFFER_FIELD_ID = 'timeline-buffer-size';

export const THEME_OPTIONS: { value: ThemeSetting; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export class SettingsPopover {
  @bindable follow = true;
  @bindable highlight = true;
  @bindable theme: ThemeSetting = 'auto';
  @bindable bufferSize: number | null = null;
  @bindable onChange: SettingChange | null = null;

  readonly bufferFieldId = BUFFER_FIELD_ID;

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

  get hasBufferSize(): boolean {
    return this.bufferSize !== null;
  }

  open(fieldId?: string): void {
    this.isOpen = true;
    document.addEventListener('pointerdown', this.onOutsidePointer, true);
    queueMicrotask(() => (this.dialog?.querySelector<HTMLElement>(fieldId ? `#${fieldId}` : 'input'))?.focus());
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

  emitBufferSize(event: Event): void {
    this.emit('bufferSize', Number((event.target as HTMLInputElement).value));
  }

  emit(key: SettingKey, value: SettingValue): void {
    this.onChange?.(key, value);
  }
}
