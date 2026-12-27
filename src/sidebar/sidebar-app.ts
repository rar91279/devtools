import { ICustomElementViewModel, queueTask } from 'aurelia';
import { DevtoolsShell } from './devtools-shell';
import { COMPONENT_GONE } from '../shared/sentences';

export type { DetectionState } from './detection-status';
export type { SelectedNodeType } from './components/inspector-view';
export type { PickedElementInfo } from './devtools-shell';

export class SidebarApp extends DevtoolsShell implements ICustomElementViewModel {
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

  // While following, the host goes through $0 so the pane and Elements agree; the selection listener then reads it
  readonly selectInPane = async (componentId: string): Promise<void> => {
    if (this.followChromeSelection && (await this.debugHost.revealHostElement(componentId)) === true) return;
    if (!(await this.debugHost.selectComponentByKey(componentId))) this.announcer.announce(COMPONENT_GONE);
  };

  readonly selectParent = (componentId: string): Promise<boolean> =>
    this.debugHost.revealConnectedAncestor(componentId).then((result) => result === true);
}
