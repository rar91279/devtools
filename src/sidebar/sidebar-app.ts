import { ICustomElementViewModel } from 'aurelia';
import { DevtoolsShell } from './devtools-shell';

export type { DetectionState } from './detection-status';
export type { SelectedNodeType } from './components/inspector-view';
export type { PickedElementInfo } from './devtools-shell';

export class SidebarApp extends DevtoolsShell implements ICustomElementViewModel {
  panelFallback = false;

  get earlyEventsNote(): string | null {
    const { count, dropped } = this.status.earlyEvents;
    if (!count) return null;
    const events = `${count} early ${count === 1 ? 'event' : 'events'}`;
    return dropped > 0 ? `${events}, ${dropped} dropped (buffer limit)` : events;
  }

  toggleElementPicker(): void {
    this.isElementPickerActive = !this.isElementPickerActive;
    if (this.isElementPickerActive) {
      this.debugHost.startElementPicker();
    } else {
      this.debugHost.stopElementPicker();
    }
  }

  get openPanelLabel(): string {
    return this.panelFallback ? 'Switch to the Aurelia tab' : 'Open in Aurelia panel';
  }

  async openPanel(event?: Event): Promise<void> {
    event?.preventDefault();
    const shown = await this.debugHost.openPanel(this.selectedElement?.instanceId);
    this.panelFallback = !shown;
    if (!shown) this.announcer.announce('Switch to the Aurelia tab to see the component');
  }
}
