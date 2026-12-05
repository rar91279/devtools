import { bindable } from 'aurelia';

export class RefreshButton {
  @bindable things = '';
  @bindable refresh: (() => unknown) | null = null;
  @bindable disabled = false;

  onClick(): void {
    this.refresh?.();
  }
}
