import { ICustomElementViewModel } from 'aurelia';
import { DevtoolsShell } from '../sidebar/devtools-shell';
import { LAST_SELECTION_EVENT, LAST_SELECTION_KEY, type SelectionReport } from '../shared/types';

/** The Aurelia pane in Sources: the component last selected in the panel or the Elements pane, read at each pause */
export class SourcesApp extends DevtoolsShell implements ICustomElementViewModel {
  protected override readonly followsElements = false;
  readonly emptyText = 'Shows the component last selected in the Aurelia panel or the Elements pane.';
  private componentId: string | null = null;
  private readonly onLastSelection = () => void this.showLastSelection();

  override attaching(): void {
    super.attaching();
    window.addEventListener(LAST_SELECTION_EVENT, this.onLastSelection);
    this.unsubscribers.push(this.debugHost.onSourcesSelectionChanged(() => this.refresh()));
    void this.showLastSelection();
  }

  override detaching(): void {
    window.removeEventListener(LAST_SELECTION_EVENT, this.onLastSelection);
    super.detaching();
  }

  get showEmpty(): boolean {
    return this.status.isDetected && !this.selectedElement;
  }

  refresh(): void {
    if (this.componentId) this.debugHost.selectComponentByKey(this.componentId);
  }

  private async showLastSelection(): Promise<void> {
    const report = (window as unknown as Record<string, SelectionReport | undefined>)[LAST_SELECTION_KEY];
    if (!report) return;
    this.componentId = report.componentId;
    if (report.frameUrl !== this.debugHost.frameURL) await this.debugHost.selectFrame(report.frameUrl, 'sources');
    this.refresh();
  }
}
