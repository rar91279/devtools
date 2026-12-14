import { ICustomElementViewModel, queueTask } from 'aurelia';
import { DevtoolsShell } from './devtools-shell';

export type { DetectionState } from './detection-status';
export type { SelectedNodeType } from './components/inspector-view';
export type { PickedElementInfo } from './devtools-shell';

export class SidebarApp extends DevtoolsShell implements ICustomElementViewModel {
  panelFallback = false;
  panelNote = '';
  pageHasIframes = false;
  readonly followSelectionFrame = true;

  protected override onNotFound(): void {
    void this.debugHost.listFrames().then((frames) => (this.pageHasIframes = frames.length > 1));
  }

  protected override focusPicked(): void {
    queueTask(() => document.querySelector<HTMLElement>('.component-header')?.focus());
  }

  get showNotFollowing(): boolean {
    return this.status.isDetected && !this.followChromeSelection && !this.settingsOpen;
  }

  followAgain(): void {
    this.applySetting('follow', true);
    this.announcer.announce('Following the Elements selection');
  }

  get openPanelLabel(): string {
    return this.panelFallback ? 'Switch to the Aurelia tab' : 'Open in Aurelia panel';
  }

  async openPanel(event?: Event): Promise<void> {
    event?.preventDefault();
    const selected = this.selectedElement;
    const shown = await this.debugHost.openPanel(selected?.instanceId);
    this.panelFallback = !shown;
    this.panelNote = shown
      ? ''
      : selected
        ? `Selected ${selected.name} in the Aurelia panel. Click the Aurelia tab at the top of DevTools to see it.`
        : 'Click the Aurelia tab at the top of DevTools to open the Aurelia panel.';
    if (!shown) this.announcer.announce('Click the Aurelia tab at the top of DevTools to see the component');
  }

  readonly openFrames = async (): Promise<void> => {
    const shown = await this.debugHost.openPanel(undefined, undefined, 'frame');
    this.panelFallback = !shown;
    this.panelNote = shown ? '' : 'Click the Aurelia tab at the top of DevTools to see the frames.';
    this.announcer.announce(shown ? 'Showing the frames in the Aurelia panel' : 'Click the Aurelia tab at the top of DevTools to see the frames');
  };

  readonly selectParent = (componentId: string): Promise<boolean> =>
    this.debugHost.revealConnectedAncestor(componentId).then((result) => result === true);
}
