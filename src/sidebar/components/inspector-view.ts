import { bindable, INode, resolve } from 'aurelia';
import { IDebugHost } from '../di';
import { IHighlightService } from '../highlight-service';
import { IAnnouncer } from '../announcer';
import { isLogShortcut } from './property-list';
import type { SidebarDebugHost } from '../sidebar-debug-host';
import { formatExpandedValue, formatPath, serializeProperties } from '../format';
import { PREF_SECTIONS, readPref, writePref } from '../preferences';
import {
  AvailableService,
  ComputedPropertyInfo,
  ConsoleLogTarget,
  ConsolePathSegment,
  ContainerInfo,
  DISnapshot,
  DIUnavailableReason,
  EnhancedDISnapshot,
  IControllerInfo,
  LifecycleHooksSnapshot,
  RouteSnapshot,
  SlotSnapshot,
  TemplateBinding,
  TemplateControllerInfo,
  TemplateSnapshot,
  Property,
  isHookCallError,
} from '../../shared/types';

const countWatched = (rows: Property[] | undefined): number => rows?.filter((row) => row.watch?.log || row.watch?.break).length ?? 0;

export type SelectedNodeType = 'custom-element' | 'custom-attribute';
export type SectionId =
  | 'bindables'
  | 'properties'
  | 'context'
  | 'controller'
  | 'attributes'
  | 'lifecycle'
  | 'computed'
  | 'dependencies'
  | 'route'
  | 'slots'
  | 'template'
  | 'expression';
export type LoadedSection = 'lifecycle' | 'computed' | 'dependencies' | 'route' | 'slots' | 'template';

export interface SnapshotRow {
  key: string;
  value: string;
}

type NavAction = 'reveal' | 'open';
const NAV_ERRORS: Record<NavAction, string> = { reveal: 'Could not reveal in Elements', open: 'Could not open in Sources' };

const COPIED_FEEDBACK_MS = 1500;
export const DETACHED_NOTICE = 'Component is no longer attached. Select it again.';

const isEditable = (element: Element | null): boolean =>
  !!element && (element.matches('input, textarea, select') || (element as HTMLElement).isContentEditable || element.closest('[contenteditable="true"], [contenteditable=""]') !== null);
const EXPRESSION_HISTORY_LIMIT = 10;

const DEFAULT_SECTIONS: Record<SectionId, boolean> = {
  bindables: true,
  properties: true,
  context: true,
  controller: false,
  attributes: true,
  lifecycle: false,
  computed: false,
  dependencies: false,
  route: false,
  slots: false,
  template: false,
  expression: false,
};

const LOADED_SECTIONS: LoadedSection[] = ['lifecycle', 'computed', 'dependencies', 'route', 'slots', 'template'];

const LOADERS: Record<LoadedSection, (host: SidebarDebugHost, key: string) => Promise<unknown>> = {
  lifecycle: (host, key) => host.getLifecycleHooks(key),
  computed: (host, key) => host.getComputedProperties(key),
  dependencies: (host, key) => host.getEnhancedDISnapshot(key),
  route: (host, key) => host.getRouteInfo(key),
  slots: (host, key) => host.getSlotInfo(key),
  template: (host, key) => host.getTemplateSnapshot(key),
};

const DI_UNAVAILABLE_MESSAGES: Record<'none' | DIUnavailableReason, string> = {
  none: 'No dependencies.',
  build: 'Not available for this build.',
  v1: 'Not available for Aurelia 1.',
};

const BINDING_TYPE_LABELS: Record<string, string> = {
  property: 'prop',
  attribute: 'attr',
  interpolation: '${}',
  listener: 'event',
  ref: 'ref',
  let: 'let',
};

const BINDING_MODE_LABELS: Record<string, string> = {
  oneTime: 'one-time',
  toView: '→',
  fromView: '←',
  twoWay: '↔',
  default: '→',
};

const BINDING_MODE_CLASSES: Record<string, string> = {
  oneTime: 'mode-one-time',
  toView: 'mode-to-view',
  fromView: 'mode-from-view',
  twoWay: 'mode-two-way',
  default: 'mode-default',
};


export function componentKeyOf(info: IControllerInfo | null): string | null {
  if (!info) return null;
  return info.instanceId || info.key || info.name || null;
}

function restoreSections(): Record<SectionId, boolean> {
  const sections = { ...DEFAULT_SECTIONS };
  const stored = readPref<Partial<Record<SectionId, unknown>>>(PREF_SECTIONS, (raw) => JSON.parse(raw), {});
  for (const id of Object.keys(DEFAULT_SECTIONS) as SectionId[]) {
    if (typeof stored[id] === 'boolean') sections[id] = stored[id] as boolean;
  }
  return sections;
}

function emptyErrors(): Record<LoadedSection, string | null> {
  return { lifecycle: null, computed: null, dependencies: null, route: null, slots: null, template: null };
}

export interface ServiceRowView {
  service: AvailableService;
  ariaLabel: string;
  marker: string | null;
  markerTitle: string;
}

export class InspectorView {
  @bindable component: IControllerInfo | null = null;
  @bindable attributes: IControllerInfo[] = [];
  @bindable nodeType: SelectedNodeType = 'custom-element';
  @bindable contextTag: string | null = null;
  @bindable compact = false;
  @bindable liveNotice: string | null = null;
  @bindable readonly = false;
  @bindable aureliaVersion: number | null = null;
  @bindable showContainer: ((componentId: string, componentName: string) => void) | null = null;
  @bindable consoleSlot: number | null = null;

  expandedSections: Record<SectionId, boolean> = restoreSections();
  sectionErrors: Record<LoadedSection, string | null> = emptyErrors();
  isLoading = false;
  isMoreOpen = false;
  navBusy: NavAction | null = null;
  navError: string | null = null;
  moreButton: HTMLButtonElement | null = null;

  lifecycleHooks: LifecycleHooksSnapshot | null = null;
  computedProperties: ComputedPropertyInfo[] = [];
  dependencies: DISnapshot | null = null;
  enhancedDI: EnhancedDISnapshot | null = null;
  showAvailableServices = false;
  routeInfo: RouteSnapshot | null = null;
  slotInfo: SlotSnapshot | null = null;
  templateSnapshot: TemplateSnapshot | null = null;
  expandedBindingIds: Record<string, boolean> = {};
  expandedControllerIds: Record<string, boolean> = {};

  expressionInput = '';
  expressionResult = '';
  expressionResultType = '';
  expressionError = '';
  expressionHistory: string[] = [];

  isExportCopied = false;
  isLogConfirmed = false;

  private readonly debugHost = resolve(IDebugHost);
  private readonly highlighter = resolve(IHighlightService);
  private readonly announcer = resolve(IAnnouncer);
  // A window listener: the Components tab stays attached while another tab is shown
  private readonly onShortcut = (event: KeyboardEvent) => {
    if (this.host.closest('[hidden]')) return;
    if (!event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !this.component) return;
    if (isLogShortcut(event)) {
      const active = document.activeElement;
      if (event.defaultPrevented || active?.closest('.property-row') || isEditable(active)) return;
      void this.logComponent();
    } else if (event.code === 'KeyE') void this.revealInElements();
    else if (event.code === 'KeyO') void this.openInSources();
    else if (event.code === 'KeyS' && this.canShowContainer) this.showOwnContainer();
    else return;
    event.preventDefault();
  };
  private readonly host = resolve(INode) as HTMLElement;
  private exportCopiedTimer: ReturnType<typeof setTimeout> | null = null;
  private logConfirmedTimer: ReturnType<typeof setTimeout> | null = null;

  componentChanged(): void {
    this.navError = null;
    this.isMoreOpen = false;
    this.loadEnhancedInfo();
  }

  binding(): void {
    if (this.component) this.loadEnhancedInfo();
  }

  attached(): void {
    window.addEventListener('keydown', this.onShortcut);
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onShortcut);
    if (this.exportCopiedTimer) clearTimeout(this.exportCopiedTimer);
    this.exportCopiedTimer = null;
    if (this.logConfirmedTimer) clearTimeout(this.logConfirmedTimer);
    this.logConfirmedTimer = null;
  }

  get componentKey(): string | null {
    return componentKeyOf(this.component);
  }

  get kindLabel(): string {
    return this.nodeType === 'custom-attribute' ? 'custom attribute' : 'custom element';
  }

  get busy(): string | null {
    return this.isLoading ? 'true' : null;
  }

  toggleSection(id: SectionId): void {
    this.expandedSections[id] = !this.expandedSections[id];
    writePref(PREF_SECTIONS, JSON.stringify(this.expandedSections));
  }

  toggleMoreActions(): void {
    this.isMoreOpen = !this.isMoreOpen;
  }

  // Loaded sections

  async loadEnhancedInfo(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) {
      this.clearEnhancedInfo();
      return;
    }

    this.isLoading = true;
    try {
      const results = await Promise.all(LOADED_SECTIONS.map((section) => LOADERS[section](this.debugHost, componentKey)));
      if (componentKey !== this.componentKey) return;

      this.expandedBindingIds = {};
      this.expandedControllerIds = {};
      LOADED_SECTIONS.forEach((section, index) => this.apply(section, results[index]));
    } catch {
      this.clearEnhancedInfo();
    } finally {
      if (componentKey === this.componentKey) this.isLoading = false;
    }
  }

  async retry(section: LoadedSection): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) return;
    const result = await LOADERS[section](this.debugHost, componentKey);
    if (componentKey !== this.componentKey) return;
    this.apply(section, result);
    if (!this.sectionErrors[section]) {
      this.host.querySelector<HTMLElement>(`[data-section="${section}"]`)?.focus();
    }
  }

  private apply(section: LoadedSection, result: unknown): void {
    const error = isHookCallError(result) ? result.error : null;
    this.sectionErrors[section] = error;
    const data = error ? null : result;
    switch (section) {
      case 'lifecycle':
        this.lifecycleHooks = data as LifecycleHooksSnapshot | null;
        break;
      case 'computed':
        this.computedProperties = (data as ComputedPropertyInfo[] | null) ?? [];
        break;
      case 'dependencies':
        this.applyDI(data as EnhancedDISnapshot | DISnapshot | null);
        break;
      case 'route':
        this.routeInfo = data as RouteSnapshot | null;
        break;
      case 'slots':
        this.slotInfo = data as SlotSnapshot | null;
        break;
      case 'template':
        this.templateSnapshot = data as TemplateSnapshot | null;
        break;
    }
  }

  private applyDI(di: EnhancedDISnapshot | DISnapshot | null): void {
    if (di && 'version' in di && di.version === 2) {
      this.enhancedDI = di as EnhancedDISnapshot;
      this.dependencies = null;
    } else {
      this.enhancedDI = null;
      this.dependencies = (di as DISnapshot | null) ?? null;
    }
  }

  clearEnhancedInfo(): void {
    this.isLoading = false;
    this.sectionErrors = emptyErrors();
    this.lifecycleHooks = null;
    this.computedProperties = [];
    this.dependencies = null;
    this.enhancedDI = null;
    this.showAvailableServices = false;
    this.routeInfo = null;
    this.slotInfo = null;
    this.templateSnapshot = null;
    this.expandedBindingIds = {};
    this.expandedControllerIds = {};
  }

  // Section visibility

  get hasBindables(): boolean {
    return (this.component?.bindables?.length ?? 0) > 0;
  }

  get hasProperties(): boolean {
    return (this.component?.properties?.length ?? 0) > 0;
  }

  get hasOverrideContext(): boolean {
    return (this.component?.overrideContext?.length ?? 0) > 0;
  }

  get hasController(): boolean {
    return (this.component?.controller?.properties?.length ?? 0) > 0;
  }

  get hasCustomAttributes(): boolean {
    return this.attributes.length > 0;
  }

  // Watch and Break counts

  get bindablesWatched(): number {
    return this.readonly ? 0 : countWatched(this.component?.bindables);
  }

  get propertiesWatched(): number {
    return this.readonly ? 0 : countWatched(this.component?.properties);
  }

  get attributesWatched(): number {
    return this.readonly ? 0 : this.attributes.reduce((total, attr) => total + countWatched(attr.bindables), 0);
  }

  readonlyChanged(readonly: boolean): void {
    if (!readonly) return;
    const count = countWatched(this.component?.bindables) + countWatched(this.component?.properties) + this.attributes.reduce((total, attr) => total + countWatched(attr.bindables), 0);
    if (count > 0) this.announcer.announce(`Stopped ${count} watches on ${this.component?.name ?? 'component'}: component was detached.`);
  }

  get implementedHooksCount(): number {
    return this.lifecycleHooks?.hooks?.filter((h) => h.implemented).length ?? 0;
  }

  get totalHooksCount(): number {
    return this.lifecycleHooks?.hooks?.length ?? 0;
  }

  get hasLifecycleHooks(): boolean {
    return this.totalHooksCount > 0;
  }

  get showLifecycle(): boolean {
    return this.hasLifecycleHooks || !!this.sectionErrors.lifecycle;
  }

  get hasComputedProperties(): boolean {
    return this.computedProperties.length > 0;
  }

  get showComputed(): boolean {
    return this.hasComputedProperties || !!this.sectionErrors.computed;
  }

  get hasDependencies(): boolean {
    return (this.dependencies?.dependencies?.length ?? 0) > 0;
  }

  get isEnhancedDI(): boolean {
    return this.enhancedDI?.version === 2;
  }

  get hasEnhancedDependencies(): boolean {
    return (this.enhancedDI?.dependencies?.length ?? 0) > 0;
  }

  get hasContainerHierarchy(): boolean {
    return !!this.enhancedDI?.containerHierarchy;
  }

  get canShowContainer(): boolean {
    return !!this.showContainer && this.nodeType === 'custom-element' && this.aureliaVersion !== 1 && !this.readonly && !!this.componentKey;
  }

  get serviceRows(): ServiceRowView[] {
    return (this.enhancedDI?.availableServices ?? []).map((service) => {
      const state = service.lifetime === 'singleton' ? (service.instantiated ? 'instantiated' : 'not instantiated') : null;
      return {
        service,
        ariaLabel: [service.name, service.lifetime, service.origin, state].filter(Boolean).join(', '),
        marker: state ? (service.instantiated ? '●' : '○') : null,
        markerTitle: state ?? '',
      };
    });
  }

  showOwnContainer(): void {
    const id = this.componentKey;
    if (id && this.canShowContainer) this.showContainer!(id, this.component?.name ?? id);
  }

  get availableServicesCount(): number {
    return this.enhancedDI?.availableServices?.length ?? 0;
  }

  get hasAnyDIInfo(): boolean {
    return this.hasEnhancedDependencies || this.hasContainerHierarchy || this.availableServicesCount > 0;
  }

  get containerAncestorsReversed(): ContainerInfo[] {
    const ancestors = this.enhancedDI?.containerHierarchy?.ancestors ?? [];
    return [...ancestors].reverse();
  }

  get currentContainerLabel(): string {
    return this.enhancedDI?.containerHierarchy?.current?.ownerName || 'current';
  }

  get diUnavailableReason(): 'none' | DIUnavailableReason | null {
    const di = this.enhancedDI ?? this.dependencies;
    if (!di) return null;
    if (di.unavailableReason === 'build') return 'build';
    if (di.dependencies?.length) return null;
    return di.unavailableReason ?? 'none';
  }

  get diUnavailableMessage(): string | null {
    const reason = this.diUnavailableReason;
    return reason ? DI_UNAVAILABLE_MESSAGES[reason] : null;
  }

  get showDISection(): boolean {
    return this.isEnhancedDI || !!this.sectionErrors.dependencies || !!this.dependencies;
  }

  get diSectionTitle(): string {
    return this.isEnhancedDI || this.sectionErrors.dependencies ? 'Dependency injection' : 'Dependencies';
  }

  toggleAvailableServices(): void {
    this.showAvailableServices = !this.showAvailableServices;
  }

  snapshotRows(snapshot: Record<string, unknown> | null | undefined): SnapshotRow[] {
    if (!snapshot) return [];
    return Object.entries(snapshot).map(([key, value]) => ({ key, value: formatExpandedValue(value) }));
  }

  previewRows(preview: Record<string, unknown> | undefined): SnapshotRow[] {
    return this.snapshotRows(preview);
  }

  get hasRouteInfo(): boolean {
    return !!this.routeInfo?.currentRoute;
  }

  get showRoute(): boolean {
    return this.hasRouteInfo || !!this.sectionErrors.route;
  }

  get hasSlots(): boolean {
    return (this.slotInfo?.slots?.length ?? 0) > 0;
  }

  get showSlots(): boolean {
    return this.hasSlots || !!this.sectionErrors.slots;
  }

  get activeSlotCount(): number {
    return this.slotInfo?.slots?.filter((s) => s.hasContent).length ?? 0;
  }

  // Template debugger

  get hasTemplateInfo(): boolean {
    return this.templateBindingsCount > 0 || this.templateControllersCount > 0;
  }

  get showTemplate(): boolean {
    return this.hasTemplateInfo || !!this.sectionErrors.template;
  }

  get templateBindings(): TemplateBinding[] {
    return this.templateSnapshot?.bindings ?? [];
  }

  get templateControllers(): TemplateControllerInfo[] {
    return this.templateSnapshot?.controllers ?? [];
  }

  get templateBindingsCount(): number {
    return this.templateSnapshot?.bindings?.length ?? 0;
  }

  get templateControllersCount(): number {
    return this.templateSnapshot?.controllers?.length ?? 0;
  }

  get hasTemplateMeta(): boolean {
    const snapshot = this.templateSnapshot;
    return !!snapshot && (snapshot.hasSlots || snapshot.shadowMode !== 'none' || snapshot.isContainerless);
  }

  toggleBindingExpand(binding: TemplateBinding): void {
    this.expandedBindingIds[binding.id] = !this.expandedBindingIds[binding.id];
  }

  isBindingExpanded(binding: TemplateBinding): boolean {
    return this.expandedBindingIds[binding.id] === true;
  }

  toggleControllerExpand(controller: TemplateControllerInfo): void {
    this.expandedControllerIds[controller.id] = !this.expandedControllerIds[controller.id];
  }

  isControllerExpanded(controller: TemplateControllerInfo): boolean {
    return this.expandedControllerIds[controller.id] === true;
  }

  bindingTypeLabel(type: string): string {
    return BINDING_TYPE_LABELS[type] ?? type;
  }

  bindingModeLabel(mode: string | undefined): string {
    return BINDING_MODE_LABELS[mode ?? 'default'] ?? BINDING_MODE_LABELS.default;
  }

  bindingModeClass(mode: string | undefined): string {
    return BINDING_MODE_CLASSES[mode ?? 'default'] ?? BINDING_MODE_CLASSES.default;
  }

  formatBindingValue(value: unknown): string {
    return formatExpandedValue(value);
  }

  isConditionalController(controller: TemplateControllerInfo): boolean {
    return controller.type === 'if' || controller.type === 'else';
  }

  hasRepeatItems(controller: TemplateControllerInfo): boolean {
    return controller.type === 'repeat' && (controller.items?.length ?? 0) > 0;
  }

  // Expression evaluation

  get canEvaluate(): boolean {
    return !!this.componentKey && this.expressionInput.trim().length > 0;
  }

  onExpressionKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.evaluateExpression();
    }
  }

  async evaluateExpression(): Promise<void> {
    const expression = this.expressionInput.trim();
    const componentKey = this.componentKey;
    if (!expression) return;

    this.expressionError = '';
    this.expressionResult = '';
    this.expressionResultType = '';

    if (!componentKey) {
      this.expressionError = 'No component selected';
      return;
    }

    if (!this.expressionHistory.includes(expression)) {
      this.expressionHistory = [expression, ...this.expressionHistory.slice(0, EXPRESSION_HISTORY_LIMIT - 1)];
    }

    const result = await this.debugHost.evaluateExpression(componentKey, expression);
    if (!result.success) {
      this.expressionError = result.error || 'Evaluation failed';
      return;
    }

    this.expressionResultType = result.type || typeof result.value;
    this.expressionResult = formatExpandedValue(result.value);
  }

  selectHistoryExpression(expression: string): void {
    this.expressionInput = expression;
  }

  clearExpressionResult(): void {
    this.expressionResult = '';
    this.expressionResultType = '';
    this.expressionError = '';
  }

  // Console references

  get consoleHint(): string | null {
    return this.consoleSlot === null || this.consoleSlot === undefined ? null : `== $au${this.consoleSlot} in the Console`;
  }

  get canLog(): boolean {
    return !!this.component?.instanceId;
  }

  get componentLogTarget(): ConsoleLogTarget | null {
    const id = this.component?.instanceId;
    return id ? { kind: 'component', componentId: id } : null;
  }

  get contextLogTarget(): ConsoleLogTarget | null {
    const id = this.component?.instanceId;
    return id ? { kind: 'context', componentId: id } : null;
  }

  logComponent(): Promise<void> {
    this.isMoreOpen = false;
    return this.log([], this.component?.name ?? '', () => {
      this.isLogConfirmed = true;
      if (this.logConfirmedTimer) clearTimeout(this.logConfirmedTimer);
      this.logConfirmedTimer = setTimeout(() => {
        this.isLogConfirmed = false;
        this.logConfirmedTimer = null;
      }, COPIED_FEEDBACK_MS);
    });
  }

  logComputed(computed: ComputedPropertyInfo): Promise<void> {
    return this.log([computed.name], computed.name);
  }

  onConsoleDetached(): void {
    this.navError = DETACHED_NOTICE;
  }

  private async log(path: ConsolePathSegment[], name: string, confirm?: () => void): Promise<void> {
    const target = this.componentLogTarget;
    if (!target) return;
    const result = await this.debugHost.logToConsole(target, path, formatPath(`<${this.component?.name ?? ''}>`, path));
    if (isHookCallError(result)) {
      if (result.error === 'detached') this.onConsoleDetached();
      else this.announcer.announce(`Couldn't log ${name}: ${result.error}`);
      return;
    }
    if (!result.found) {
      this.announcer.announce(`${name} no longer exists`);
      return;
    }
    this.announcer.announce(`Logged ${name} to console`);
    confirm?.();
  }

  // Export and reveal

  async exportComponentAsJson(): Promise<void> {
    this.isMoreOpen = false;
    if (!this.component) return;

    const exportData = {
      meta: {
        name: this.component.name,
        type: this.nodeType,
        key: this.component.key,
        exportedAt: new Date().toISOString(),
      },
      bindables: serializeProperties(this.component.bindables),
      properties: serializeProperties(this.component.properties),
      overrideContext: serializeProperties(this.component.overrideContext),
      customAttributes: this.attributes.map((attr) => ({
        name: attr.name,
        bindables: serializeProperties(attr.bindables),
        properties: serializeProperties(attr.properties),
      })),
    };

    try {
      await navigator.clipboard.writeText(JSON.stringify(exportData, null, 2));
    } catch {
      return;
    }

    this.isExportCopied = true;
    if (this.exportCopiedTimer) clearTimeout(this.exportCopiedTimer);
    this.exportCopiedTimer = setTimeout(() => {
      this.isExportCopied = false;
      this.exportCopiedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }

  // Source navigation: Reveal in Elements and Open in Sources, both by component id

  get revealUnavailable(): boolean {
    return this.readonly;
  }

  get openUnavailable(): boolean {
    return this.readonly || this.aureliaVersion === 1;
  }

  get revealDisabled(): 'true' | null {
    return this.revealUnavailable || this.navBusy === 'reveal' ? 'true' : null;
  }

  get openDisabled(): 'true' | null {
    return this.openUnavailable || this.navBusy === 'open' ? 'true' : null;
  }

  get revealTitle(): string {
    return this.readonly ? 'Component was detached' : 'Reveal in Elements (Alt+E)';
  }

  get openTitle(): string {
    if (this.aureliaVersion === 1) return 'Open in Sources is not available for Aurelia 1';
    return this.readonly ? 'Component was detached' : 'Open in Sources (Alt+O)';
  }

  revealInElements(): Promise<void> {
    return this.navigate('reveal');
  }

  openInSources(): Promise<void> {
    return this.navigate('open');
  }

  onMenuKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    this.isMoreOpen = false;
    this.moreButton?.focus();
  }

  private async navigate(action: NavAction): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const unavailable = action === 'reveal' ? this.revealUnavailable : this.openUnavailable;
    if (!id || unavailable || this.navBusy) return;
    this.navBusy = action;
    this.navError = null;
    this.highlighter.clear();
    const result = await (action === 'reveal' ? this.debugHost.revealInElements(id) : this.debugHost.openInSources(id));
    this.navBusy = null;
    if (result === true || id !== this.componentKey) return;
    const label = NAV_ERRORS[action];
    this.navError = isHookCallError(result) ? `${label}: ${result.error}` : label;
  }
}
