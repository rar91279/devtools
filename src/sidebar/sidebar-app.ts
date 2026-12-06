import { ICustomElementViewModel, queueTask } from 'aurelia';
import { DevtoolsShell } from './devtools-shell';
import { PREF_PANEL_TAB, writePref } from './preferences';

export type { DetectionState } from './detection-status';
export type { SelectedNodeType } from './components/inspector-view';
export type { PickedElementInfo } from './devtools-shell';

export class SidebarApp extends DevtoolsShell implements ICustomElementViewModel {
  panelFallback = false;
  pageHasIframes = false;
  readonly followSelectionFrame = true;

  protected override onNotFound(): void {
    void this.debugHost.listFrames().then((frames) => (this.pageHasIframes = frames.length > 1));
  }

  protected override focusPicked(): void {
    queueTask(() => document.querySelector<HTMLElement>('.component-header')?.focus());
  }

  get showNotFollowing(): boolean {
    return this.isDetected && !this.followChromeSelection && !this.settingsOpen;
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
    const shown = await this.debugHost.openPanel(this.selectedElement?.instanceId);
    this.panelFallback = !shown;
    if (!shown) this.announcer.announce('Switch to the Aurelia tab to see the component');
  }

  readonly openFrames = async (): Promise<void> => {
    const shown = await this.debugHost.openPanel(undefined, undefined, 'frame');
    this.panelFallback = !shown;
    this.announcer.announce(shown ? 'Choose a frame' : 'Switch to the Aurelia tab to choose a frame');
  };

  readonly selectParent = (componentId: string): Promise<boolean> =>
    this.debugHost.revealConnectedAncestor(componentId).then((result) => result === true);

  readonly showTimeline = async (event?: Event): Promise<void> => {
    event?.preventDefault();
    // A panel that has not loaded yet misses the message and starts on its saved tab
    writePref(PREF_PANEL_TAB, 'timeline');
    const shown = await this.debugHost.openPanel(undefined, 'timeline');
    this.panelFallback = !shown;
    if (!shown) this.announcer.announce('Switch to the Aurelia tab to see the Timeline');
  };
}
