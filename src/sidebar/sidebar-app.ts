import { ICustomElementViewModel, queueTask } from 'aurelia';
import { DevtoolsShell, type PickedElementInfo } from './devtools-shell';

export type { DetectionState } from './detection-status';
export type { SelectedNodeType } from './components/inspector-view';
export type { PickedElementInfo } from './devtools-shell';

export class SidebarApp extends DevtoolsShell implements ICustomElementViewModel {
  panelFallback = false;
  panelNote = '';
  private panelNoteKey: string | null = null;
  pageHasIframes = false;
  readonly followSelectionFrame = true;

  override onElementPicked(info: PickedElementInfo | null): void {
    super.onElementPicked(info);
    if (this.selectedComponentKey !== this.panelNoteKey) this.showPanelNote('');
  }

  private showPanelNote(note: string): void {
    this.panelFallback = note !== '';
    this.panelNote = note;
    this.panelNoteKey = this.selectedComponentKey;
  }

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
    this.showPanelNote(shown
      ? ''
      : selected
        ? `Selected ${selected.name} in the Aurelia panel. Click the Aurelia tab at the top of DevTools to see it.`
        : 'Click the Aurelia tab at the top of DevTools to open the Aurelia panel.');
    if (!shown) this.announcer.announce('Click the Aurelia tab at the top of DevTools to see the component');
  }

  readonly openFrames = async (): Promise<void> => {
    const shown = await this.debugHost.openPanel(undefined, undefined, 'frame');
    this.showPanelNote(shown ? '' : 'Click the Aurelia tab at the top of DevTools to see the frames.');
    this.announcer.announce(shown ? 'Showing the frames in the Aurelia panel' : 'Click the Aurelia tab at the top of DevTools to see the frames');
  };

  readonly selectParent = (componentId: string): Promise<boolean> =>
    this.debugHost.revealConnectedAncestor(componentId).then((result) => result === true);
}
