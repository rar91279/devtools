import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { count, type StatusItem, type StatusSource } from '../status';
import { focusSelected, listboxMove } from '../listbox';
import { isHookCallError, type HookCallError, type ValidationControllerRow, type ValidationErrorRow, type ValidationFieldRow, type ValidationSnapshot } from '../../shared/types';

export interface ValidationShell {
  activeTab: string;
  settingsOpen?: boolean;
  validationTab: ValidationTab | null;
  onPageNavigated(listener: () => void): () => void;
  selectComponent(componentId: string): void;
}

type Section = 'errors' | 'fields' | 'objects' | 'rules';

const V2_WAY = 'newInstanceForScope(IValidationController)';
const V1_WAY = 'NewInstance.of(ValidationController)';

/** The Validation tab: the page's validation controllers; its page code is the on-demand build/hook-plugins.js */
export class ValidationTab implements StatusSource {
  snapshot: ValidationSnapshot | null = null;
  error: string | null = null;
  selectedId: string | null = null;
  revealNote = '';
  list: HTMLElement | null = null;
  readonly open: Record<Section, boolean> = { errors: true, fields: true, objects: true, rules: false };

  private shell: ValidationShell | null = null;
  private active = false;
  private reads = 0;
  // From the inspector: the component whose first controller the next read selects
  private wanted: string | null = null;
  private stopNavigation: (() => void) | null = null;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();
  readonly v2Way = V2_WAY;

  activate(shell: ValidationShell): void {
    this.shell = shell;
    shell.validationTab = this;
  }

  attaching(): void {
    this.stopNavigation = this.shell?.onPageNavigated(() => {
      if (this.active) void this.load();
    }) ?? null;
    if (this.shell?.activeTab === 'validation' && !this.shell.settingsOpen) this.onTabActive(true);
  }

  detaching(): void {
    this.stopNavigation?.();
    this.active = false;
    if (this.shell?.validationTab === this) this.shell.validationTab = null;
  }

  onTabActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    if (active) void this.load();
  }

  get controllers(): ValidationControllerRow[] {
    return this.snapshot?.controllers ?? [];
  }

  get loading(): boolean {
    return !this.error && !this.snapshot;
  }

  get showEmpty(): boolean {
    return !this.error && !!this.snapshot && !this.controllers.length;
  }

  get showList(): boolean {
    return !this.error && !!this.controllers.length;
  }

  get showOrphans(): boolean {
    return !this.error && !!this.snapshot?.orphans.length;
  }

  get emptyWay(): string {
    return this.snapshot?.version === 1 ? V1_WAY : V2_WAY;
  }

  get selected(): ValidationControllerRow | null {
    return this.controllers.find((row) => row.id === this.selectedId) ?? null;
  }

  /** Aurelia 1 shows no error on the page without a renderer; Aurelia 2 bindings still get their errors */
  get renderersWarning(): boolean {
    return this.snapshot?.version === 1 && this.selected?.renderers.length === 0;
  }

  get renderers(): string {
    return this.selected?.renderers.join(', ') || (this.renderersWarning ? 'none: errors are not shown on the page' : 'none');
  }

  /** The selected controller's errors, each with the Fields row that has its element, if any */
  get errorRows(): Array<ValidationErrorRow & { field: ValidationFieldRow | undefined }> {
    const row = this.selected;
    return row?.errors.map((error) => ({ ...error, field: row.fields.find((field) => field.property === error.property && field.n >= 0) })) ?? [];
  }

  get orphanTitle(): string {
    const n = this.snapshot?.orphans.length ?? 0;
    return `${count(n, 'field')} ${n === 1 ? 'has' : 'have'} & validate but no controller`;
  }

  readonly statusRefresh = { things: 'validation data', run: this.refresh };

  get statusItems(): StatusItem[] {
    const snapshot = this.snapshot;
    if (!snapshot) return [];
    const rows = snapshot.controllers;
    const items: StatusItem[] = [count(rows.length, 'controller')];
    if (rows.length) {
      items.push(count(rows.reduce((sum, row) => sum + row.fieldCount, 0), 'field'), count(rows.reduce((sum, row) => sum + row.errors.length, 0), 'error'));
    }
    if (snapshot.more) items.push(`and ${snapshot.more} more`);
    return items;
  }

  async load(): Promise<void> {
    const read = ++this.reads;
    const snapshot = await this.debugHost.validationSnapshot();
    if (read !== this.reads || this.failed(snapshot)) return;
    this.snapshot = snapshot;
    const wanted = this.wanted && snapshot.controllers.find((row) => row.componentId === this.wanted);
    this.wanted = null;
    if (wanted) this.selectedId = wanted.id;
    else if (!this.selected) this.selectedId = snapshot.controllers[0]?.id ?? null;
  }

  /** Cross-tab entry point from the inspector: selects the component's first controller */
  async showController(componentId: string): Promise<void> {
    this.wanted = componentId;
    await this.load();
  }

  onListKeydown(event: KeyboardEvent): boolean {
    const id = listboxMove(event.key, this.controllers.map((row) => row.id), this.selectedId);
    if (id === null) return true;
    this.select(this.controllers.find((row) => row.id === id)!);
    focusSelected(this.list);
    return false;
  }

  toggle(section: Section): void {
    this.open[section] = !this.open[section];
  }

  selectComponent(): void {
    if (this.selected) this.shell?.selectComponent(this.selected.componentId);
  }

  select(row: ValidationControllerRow): void {
    this.selectedId = row.id;
    this.revealNote = '';
  }

  async run(action: 'validate' | 'reset'): Promise<void> {
    const row = this.selected;
    if (!row || this.failed(await this.debugHost.validationRun(row.id, action))) return;
    await this.load();
  }

  async reveal(n: number): Promise<void> {
    const result = await this.debugHost.revealValidationElement(n);
    this.revealNote = result === true ? '' : 'This element is no longer on the page. Refresh to read the controllers again.';
  }

  revealField(field: ValidationFieldRow): Promise<void> {
    return this.reveal(field.n);
  }

  showOrphan(): Promise<void> {
    return this.reveal(this.snapshot?.orphans[0]?.n ?? -1);
  }

  private failed<T>(result: T | HookCallError): result is HookCallError {
    this.error = isHookCallError(result) ? result.error : null;
    return this.error !== null;
  }
}
