import { ICustomElementViewModel } from 'aurelia';
import { DevtoolsShell, type PickedElementInfo } from '../sidebar/devtools-shell';
import { LAST_SELECTION_EVENT, LAST_SELECTION_KEY, PANEL_VISIBILITY_EVENT, type PanelVisibilityDetail, type PausedConverter, type SelectionReport } from '../shared/types';
import { COMPONENT_GONE } from '../shared/sentences';

/** The Aurelia pane in Sources: the component the paused frame's this belongs to, else the one last selected in the panel or the Elements pane */
export class SourcesApp extends DevtoolsShell implements ICustomElementViewModel {
  protected override readonly followsElements = false;
  protected override readonly hasSettingsAndPicker = false;
  readonly emptyText = 'Shows the component last selected in the Aurelia panel or the Elements pane.';
  private componentId: string | null = null;
  noteText = '';
  private pausedIn: string | null = null;
  private converter: PausedConverter | null = null;
  private readonly onLastSelection = () => void this.showLastSelection();
  private hidden = false;
  // True at first: a pause may have come before the pane existed, so the first show reads once
  private pausedWhileHidden = true;
  // Stepping stays quiet while the pane is hidden; one read on show catches up
  private readonly onVisibility = (event: Event) => {
    this.hidden = (event as CustomEvent<PanelVisibilityDetail>).detail?.visible === false;
    if (this.hidden || !this.pausedWhileHidden) return;
    this.pausedWhileHidden = false;
    this.refresh();
  };
  private readonly onPause = () => {
    if (this.hidden) this.pausedWhileHidden = true;
    else this.refresh();
  };

  override attaching(): void {
    super.attaching();
    window.addEventListener(LAST_SELECTION_EVENT, this.onLastSelection);
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    this.unsubscribers.push(this.debugHost.onSourcesSelectionChanged(this.onPause));
    void this.showLastSelection();
  }

  override detaching(): void {
    window.removeEventListener(LAST_SELECTION_EVENT, this.onLastSelection);
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    super.detaching();
  }

  override onInspectedPageNavigated(): void {
    super.onInspectedPageNavigated();
    this.componentId = null;
    this.clearSelection();
  }

  get noteTitle(): string {
    const c = this.converter;
    if (c) return `The page is paused in the value converter ${c.name}, called by ${c.expression}${c.target ? ` on ${c.target}` : ''} of ${this.pausedIn}. Read only: edit values in the Aurelia panel or the Elements pane.`;
    return this.pausedIn ? `The page is paused in a method of ${this.pausedIn}. Read only: edit values in the Aurelia panel or the Elements pane.` : 'The component last selected in the Aurelia panel or the Elements pane. Read only: edit values there.';
  }

  override onElementPicked(info: PickedElementInfo | null): void {
    this.pausedIn = info?.paused ? info.customElementInfo?.name ?? null : null;
    this.converter = this.pausedIn ? info?.converter ?? null : null;
    const note = this.converter ? `Called by ${this.pausedIn}` : this.pausedIn ? `Paused in ${this.pausedIn}` : 'Last selected';
    if (info && note !== this.noteText) this.announcer.announce(note);
    if (info) this.noteText = note;
    super.onElementPicked(info);
  }

  get showEmpty(): boolean {
    return this.status.isDetected && !this.selectedElement;
  }

  readonly selectInPane = async (componentId: string): Promise<void> => {
    this.componentId = componentId;
    if (!(await this.debugHost.selectComponentByKey(componentId))) this.announcer.announce(COMPONENT_GONE);
  };

  refresh(): void {
    if (this.componentId) void this.debugHost.selectComponentByKey(this.componentId, { paused: true });
  }

  private async showLastSelection(): Promise<void> {
    const report = (window as unknown as Record<string, SelectionReport | undefined>)[LAST_SELECTION_KEY];
    if (!report) return;
    this.componentId = report.componentId;
    if (report.frameUrl !== this.debugHost.frameURL) await this.debugHost.selectFrame(report.frameUrl, 'sources');
    this.refresh();
  }
}
