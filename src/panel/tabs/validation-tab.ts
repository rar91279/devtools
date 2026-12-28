import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { formatNumber, plural } from '../../shared/notation';
import { HIDDEN, namesSecret, previewHolds } from '../../shared/hide-secrets';
import { noErrorsText } from '../../shared/validation-text';
import type { StatusSource } from '../status';
import { readHidePattern } from '../../sidebar/preferences';
import { detailKeydown, focusRow, listKeydown } from '../../sidebar/list-keys';
import { isHookCallError, type HookCallError, type ValidationControllerRow, type ValidationErrorRow, type ValidationFieldRow, type ValidationSnapshot } from '../../shared/types';

export interface ValidationShell {
  activeTab: string;
  settingsOpen?: boolean;
  validationTab: ValidationTab | null;
  onPageNavigated(listener: () => void): () => void;
  onTreeChanged(listener: () => void): () => void;
  selectComponent(componentId: string): void;
}

type Section = 'errors' | 'fields' | 'objects' | 'rules';

const POLL_MS = 1000;
const TREE_COALESCE_MS = 300;
const V2_WAY = 'newInstanceForScope(IValidationController)';
const V1_WAY = 'NewInstance.of(ValidationController)';

// a quoted text is a string, which holds no keys
const shownValue = ({ property, value = '' }: ValidationErrorRow, hide: RegExp | null): string =>
  value && hide && (namesSecret(property, hide) || (!value.startsWith('"') && previewHolds(value, hide))) ? HIDDEN : value;

/** The Validation tab: the page's validation controllers; its page code is the on-demand build/hook-plugins.js */
export class ValidationTab implements StatusSource {
  snapshot: ValidationSnapshot | null = null;
  error: string | null = null;
  selectedId: string | null = null;
  revealNote = '';
  list: HTMLElement | null = null;
  detail: HTMLElement | null = null;
  readonly open: Record<Section, boolean> = { errors: true, fields: true, objects: true, rules: false };

  private shell: ValidationShell | null = null;
  private active = false;
  private reads = 0;
  private hide = readHidePattern();
  // From the inspector: the component whose first controller the next read selects
  private wanted: string | null = null;
  private stops: Array<() => void> = [];
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private treeTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();
  readonly v2Way = V2_WAY;

  activate(shell: ValidationShell): void {
    this.shell = shell;
    shell.validationTab = this;
  }

  attaching(): void {
    if (!this.shell) return;
    this.stops = [
      this.shell.onPageNavigated(() => {
        if (this.active) void this.load();
      }),
      this.shell.onTreeChanged(() => this.onTreeChanged()),
    ];
    if (this.shell.activeTab === 'validation' && !this.shell.settingsOpen) this.onTabActive(true);
  }

  detaching(): void {
    this.stops.forEach((stop) => stop());
    this.onTabActive(false);
    if (this.shell?.validationTab === this) this.shell.validationTab = null;
  }

  onTabActive(active: boolean): void {
    if (active === this.active) return;
    this.active = active;
    if (this.pollTimer) clearInterval(this.pollTimer);
    if (this.treeTimer) clearTimeout(this.treeTimer);
    this.treeTimer = null;
    this.pollTimer = active ? setInterval(() => void this.poll(), POLL_MS) : null;
    if (!active) return;
    this.hide = readHidePattern();
    void this.load();
  }

  /** A validated field changes no component, so the page is asked whether its errors differ from the shown ones */
  private async poll(): Promise<void> {
    if ((await this.debugHost.validationChanged()) && this.active) await this.load();
  }

  /** A form that opens or closes brings or takes its controllers */
  private onTreeChanged(): void {
    if (!this.active) return;
    this.treeTimer ??= setTimeout(() => {
      this.treeTimer = null;
      void this.load();
    }, TREE_COALESCE_MS);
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

  get noErrors(): string {
    return this.selected ? noErrorsText(this.selected) : '';
  }

  /** The selected controller's errors, each with the Fields row that has its element, if any */
  get errorRows(): Array<ValidationErrorRow & { field: ValidationFieldRow | undefined }> {
    const row = this.selected;
    return row?.errors.map((error) => ({ ...error, value: shownValue(error, this.hide), field: row.fields.find((field) => field.property === error.property && field.n >= 0) })) ?? [];
  }

  get orphanTitle(): string {
    const n = this.snapshot?.orphans.length ?? 0;
    return `${plural(n, 'field')} ${n === 1 ? 'has' : 'have'} & validate but no controller`;
  }

  readonly statusRefresh = { things: 'validation data', run: this.refresh };

  get statusItems(): string[] {
    return this.snapshot?.more ? [`and ${formatNumber(this.snapshot.more)} more`] : [];
  }

  async load(): Promise<void> {
    const read = ++this.reads;
    const snapshot = await this.debugHost.validationSnapshot();
    if (read !== this.reads || this.failed(snapshot)) return;
    // equal data keeps its rows, and with them the focus and a text selection
    if (JSON.stringify(snapshot) !== JSON.stringify(this.snapshot)) this.snapshot = snapshot;
    this.revealNote = '';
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
    const { controllers } = this;
    return listKeydown(event, {
      count: controllers.length,
      at: controllers.findIndex((row) => row.id === this.selectedId),
      select: (index) => {
        this.select(controllers[index]);
        focusRow(this.list, index);
      },
      detail: () => this.detail,
    });
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => focusRow(this.list));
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
