import { resolve } from 'aurelia';
import { DebugHostConsumer } from './sidebar-debug-host';
import { IDebugHost } from './di';
import { applyTheme, resolveTheme } from './theme';
import { PREF_FOLLOW_SELECTION, parseBoolean, readPref, writePref } from './preferences';
import { DetectionState, DetectionStatus } from './detection-status';
import { IAnnouncer } from './announcer';
import { noticeHeading } from './components/state-notice';
import { SelectedNodeType, componentKeyOf } from './components/inspector-view';
import { AureliaInfo, IControllerInfo, PropertyChangeRecord, PropertySnapshot } from '../shared/types';

export interface PickedElementInfo extends AureliaInfo {
  __selectedElement?: string | null;
  __isBindingContext?: boolean;
}

const DETECTION_POLL_MS = 2000;
const PROPERTY_POLL_MS = 500;

/** State and wiring shared by the Elements sidebar and the Aurelia panel: detection, selection, theme and the live region. */
export abstract class DevtoolsShell implements DebugHostConsumer {
  readonly status = new DetectionStatus();
  readonly announcer = resolve(IAnnouncer);

  selectedElement: IControllerInfo | null = null;
  selectedElementAttributes: IControllerInfo[] = [];
  selectedNodeType: SelectedNodeType = 'custom-element';
  selectedElementTagName: string | null = null;
  isShowingBindingContext = false;

  isElementPickerActive = false;
  followChromeSelection = true;

  protected readonly debugHost = resolve(IDebugHost);
  protected unsubscribers: Array<() => void> = [];
  private detectionTimer: ReturnType<typeof setInterval> | null = null;
  private darkQuery: MediaQueryList | null = null;
  private readonly onColorSchemeChange = () => this.applyTheme();

  attaching(): void {
    this.darkQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;
    this.darkQuery?.addEventListener('change', this.onColorSchemeChange);
    this.applyTheme();
    this.followChromeSelection = readPref(PREF_FOLLOW_SELECTION, parseBoolean, this.followChromeSelection);

    this.unsubscribers.push(
      this.debugHost.onRuntimeMessage('au-devtools:property-change', (message) =>
        this.onPropertyChanges(message.changes, message.snapshot)
      )
    );

    this.debugHost.attach(this);
    this.status.start();
    this.refreshDetectionState();
    this.startDetectionPolling();
  }

  detaching(): void {
    this.stopDetectionPolling();
    this.status.stop();
    this.announcer.dispose();
    for (const unsubscribe of this.unsubscribers) unsubscribe();
    this.unsubscribers = [];
    this.darkQuery?.removeEventListener('change', this.onColorSchemeChange);
    this.debugHost.detach();
  }

  protected applyTheme(): void {
    applyTheme(document.documentElement, resolveTheme('auto', this.debugHost.getThemeName(), this.darkQuery?.matches === true));
  }

  // Detection

  get detectionState(): DetectionState {
    return this.status.state;
  }

  set detectionState(state: DetectionState) {
    this.status.state = state;
  }

  get extensionInvalidated(): boolean {
    return this.status.invalidated;
  }

  set extensionInvalidated(invalidated: boolean) {
    this.status.invalidated = invalidated;
  }

  get hasPreHook(): boolean {
    return this.status.hasPreHook;
  }

  set hasPreHook(hasPreHook: boolean) {
    this.status.hasPreHook = hasPreHook;
  }

  get aureliaVersion(): number | null {
    return this.status.version;
  }

  get isDetected(): boolean {
    return this.status.isDetected;
  }

  get versionLabel(): string {
    return this.aureliaVersion ? `Aurelia ${this.aureliaVersion}` : 'Aurelia';
  }

  reloadPage(): void {
    this.debugHost.reloadInspectedPage();
  }

  async refreshDetectionState(): Promise<void> {
    const snapshot = await this.debugHost.getDetectionState();
    if (!snapshot) return;

    const previous = this.detectionState;
    const previousNotice = this.status.notice;
    this.status.update(snapshot);
    this.announceDetection(previous, previousNotice);

    if (previous !== 'detected' && this.detectionState === 'detected' && this.followChromeSelection) {
      this.debugHost.refreshSelection();
    }
  }

  private announceDetection(previous: DetectionState, previousNotice: string | null): void {
    if (this.status.isDetected) {
      if (previous !== 'detected') this.announcer.announce(`${this.versionLabel} app detected`);
      return;
    }
    const notice = this.status.notice;
    if (notice && notice !== previousNotice) this.announcer.announce(noticeHeading(notice)!);
  }

  protected startDetectionPolling(): void {
    this.detectionTimer ??= setInterval(() => this.pollDetection(), DETECTION_POLL_MS);
  }

  protected stopDetectionPolling(): void {
    if (this.detectionTimer) clearInterval(this.detectionTimer);
    this.detectionTimer = null;
  }

  private pollDetection(): void {
    if (this.checkExtensionInvalidated()) {
      this.stopDetectionPolling();
      return;
    }
    this.refreshDetectionState();
  }

  checkExtensionInvalidated(): boolean {
    if (this.debugHost.isRuntimeAvailable()) return false;
    this.extensionInvalidated = true;
    return true;
  }

  // Selection

  onElementPicked(info: PickedElementInfo | null): void {
    this.isElementPickerActive = false;
    this.debugHost.stopElementPicker();

    if (!info) {
      this.clearSelection();
      return;
    }

    const element = info.customElementInfo;
    const attributes = info.customAttributesInfo ?? [];

    this.selectedElementTagName = info.__selectedElement ?? null;
    this.isShowingBindingContext = info.__isBindingContext === true;

    if (element) {
      this.selectedElement = normalizeControllerInfo(element);
      this.selectedElementAttributes = attributes;
      this.selectedNodeType = 'custom-element';
    } else if (attributes.length > 0) {
      this.selectedElement = normalizeControllerInfo(attributes[0]);
      this.selectedElementAttributes = [];
      this.selectedNodeType = 'custom-attribute';
    } else {
      this.clearSelection();
      return;
    }

    const componentKey = this.selectedComponentKey;
    if (componentKey) {
      this.debugHost.startPropertyWatching({ componentKey, pollInterval: PROPERTY_POLL_MS });
    }
  }

  get selectedComponentKey(): string | null {
    return componentKeyOf(this.selectedElement);
  }

  get selectedKindLabel(): string {
    return this.selectedNodeType === 'custom-attribute' ? 'custom attribute' : 'custom element';
  }

  get bindingContextTag(): string | null {
    return this.isShowingBindingContext ? this.selectedElementTagName : null;
  }

  clearSelection(): void {
    this.debugHost.stopPropertyWatching();
    this.selectedElement = null;
    this.selectedElementAttributes = [];
    this.selectedElementTagName = null;
    this.isShowingBindingContext = false;
  }

  onPropertyChanges(changes: PropertyChangeRecord[] | undefined, snapshot: PropertySnapshot | undefined): void {
    if (!changes?.length || !this.selectedElement) return;

    const selectedKey = this.selectedComponentKey;
    if (!selectedKey || snapshot?.componentKey !== selectedKey) return;

    for (const change of changes) {
      const bindable = this.selectedElement.bindables?.find((b) => b.name === change.propertyName);
      if (bindable) {
        bindable.value = change.newValue;
        continue;
      }
      const property = this.selectedElement.properties?.find((p) => p.name === change.propertyName);
      if (property) {
        property.value = change.newValue;
      }
    }
  }

  toggleFollowChromeSelection(): void {
    this.followChromeSelection = !this.followChromeSelection;
    writePref(PREF_FOLLOW_SELECTION, String(this.followChromeSelection));
    if (this.followChromeSelection) {
      this.debugHost.refreshSelection();
    }
  }
}

function normalizeControllerInfo(info: IControllerInfo): IControllerInfo {
  info.bindables = info.bindables ?? [];
  info.properties = info.properties ?? [];
  info.overrideContext = info.overrideContext ?? [];
  return info;
}
