import { bindable, resolve, ICustomElementViewModel, INode, queueTask } from 'aurelia';
import { nowrap } from '@aurelia/runtime';
import { SidebarDebugHost, withinTimeout } from '../sidebar-debug-host';
import { IAnnouncer } from '../announcer';
import { ConsoleLogTarget, ConsolePathSegment, ExpandedValue, IControllerInfo, Property, PropertyWatchState, SetPropertyResult, isHookCallError } from '../../shared/types';
import { IHighlightService } from '../highlight-service';
import { copyText, flattenProperties, type PropertyRow, formatPath, modeTitle, pushedType, shownValue, typeClass } from '../format';
import { readHidePattern } from '../preferences';
import { statePath } from '../../shared/state-diff';

const EDITABLE_TYPES = new Set(['string', 'number', 'boolean', 'bigint', 'null', 'undefined']);
const isEditableType = (property: Property): boolean =>
  property.canEdit !== false && (property.canEdit === true || EDITABLE_TYPES.has(property.type));
const COPIED_FEEDBACK_MS = 1500;
export const CHANGED_MARK_MS = 600;
const changedTimers = new WeakMap<Property, ReturnType<typeof setTimeout>>();
const WATCH_OFF: PropertyWatchState = { log: false, break: false };
let listSeq = 0;

export type WatchKind = keyof PropertyWatchState;

/** What a confirmed Log changes or Pause when it changes toggle says */
export function watchAnnouncement(label: string, previous: PropertyWatchState, result: PropertyWatchState): string | null {
  if (result.log !== previous.log) return result.log ? `Watching ${label}. Changes are logged in the page console.` : `Stopped watching ${label}.`;
  if (result.break !== previous.break) return result.break ? `Break on change set for ${label}.` : `Break on change removed from ${label}.`;
  return null;
}

const watchKeyKind = (event: KeyboardEvent): WatchKind | null => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return null;
  const key = event.key.toLowerCase();
  return key === 'w' ? 'log' : key === 'b' ? 'break' : null;
};

export type AddKind = 'item' | 'property' | 'entry';

export interface PropertyListRow {
  property: Property;
  depth: number;
  path: ConsolePathSegment[];
  parent?: Property;
  editable: boolean;
  addKind: AddKind | null;
  canDelete: boolean;
  hasMenu: boolean;
  placeholder: string | null;
  showWatch: boolean;
  canWatch: boolean;
  canReveal: boolean;
  pinLabel: string;
  title: string;
  isGroup: boolean;
  nameTitle: string;
  markedName: MarkedText;
  markedValue: MarkedText;
}

export interface MarkedText {
  before: string;
  match: string;
  after: string;
}

export const CONSOLE_DETACHED_EVENT = 'console-detached';
/** A Map, a Set or one of their groups was expanded; the shell starts comparing it with the page */
export const COLLECTION_EXPANDED_EVENT = 'au-devtools:collection-expanded';

export const isCollectionRow = (property: Property): boolean =>
  property.type === 'map' || property.type === 'set' || property.groupOf === 'map' || property.groupOf === 'set';

export const isLogShortcut = (event: KeyboardEvent): boolean =>
  event.code === 'KeyL' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;

export interface AddDraft {
  parent: Property;
  path: ConsolePathSegment[];
  anchor: Property;
  kind: AddKind;
  keyLabel: string | null;
  keyHint: string;
  valueLabel: string;
  indent: number;
  name: string;
  value: string;
}

export interface CommitResult {
  applied: boolean;
  value?: unknown;
  error?: string;
}

const NEW_VALUE_HINT = 'Number, true, false, null, text or JSON';
const COMPARED_BY_VALUE = new Set<string>(['path', 'markedName', 'markedValue']);
const sameRow = (a: PropertyListRow, b: PropertyListRow): boolean =>
  (Object.keys(b) as Array<keyof PropertyListRow>).every((key) => a[key] === b[key] || (COMPARED_BY_VALUE.has(key) && JSON.stringify(a[key]) === JSON.stringify(b[key])));
// Map and Set entry segments carry the debug id a refresh replaces; their entry index stays
const samePath = (a: ConsolePathSegment[], b: ConsolePathSegment[]): boolean =>
  a.length === b.length && a.every((segment, i) => (typeof segment === 'object' ? segment.entry === (b[i] as { entry?: number }).entry : segment === b[i]));
const TYPE_CHANGING = new Set(['null', 'undefined']);
const ADD_KINDS: Record<string, AddKind> = { array: 'item', set: 'item', object: 'property', map: 'entry' };
const VALUE_HINT = 'Number, true, false, null, text or JSON';
const ADD_LABELS: Record<AddKind, [string | null, string, string]> = {
  item: [null, '', 'New item value'],
  property: ['New property name', '', 'New property value'],
  entry: ['New entry key', VALUE_HINT, 'New entry value'],
};

export class PropertyList implements ICustomElementViewModel {
  readonly modeTitle = modeTitle;
  @bindable properties: Property[] = [];
  @bindable owner: IControllerInfo | null = null;
  @bindable editable = false;
  @bindable copyable = true;
  @bindable setValue: ((name: string, value: unknown) => Promise<SetPropertyResult>) | null = null;
  @bindable setPath: ((path: ConsolePathSegment[], value: unknown) => Promise<SetPropertyResult>) | null = null;
  @bindable readOnlyTitle = '';
  @bindable loggable = false;
  @bindable logTarget: ConsoleLogTarget | null = null;
  @bindable logLabel = '';
  /** When set, each row whose path is plain keys offers Pin in log */
  @bindable pin: ((path: Array<string | number>) => void) | null = null;
  @bindable watchable = false;
  @bindable detached = false;
  @bindable mark = '';
  /** Lower-cased filter text: hides loaded children that do not match and marks matches */
  @bindable filter = '';

  readonly descriptionPrefix = `watch-desc-${++listSeq}`;
  private readonly retryPairs = new WeakMap<Property, PropertyWatchState>();

  copiedProperty: Property | null = null;
  copiedTitle = 'Copied';
  menuProperty: Property | null = null;
  adding: AddDraft | null = null;
  focusIndex = 0;

  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private hoveredValue: number | null = null;
  // The repeat keeps the view of an item it has seen, so an unchanged row is handed back as the same object; nowrap keeps the getter from watching this cache
  @nowrap private readonly lastRows = new Map<Property, PropertyListRow>();
  @nowrap private readonly mapEntries = new WeakSet<Property>();
  @nowrap private readonly watchPaths = new WeakMap<Property, string[]>();
  private readonly debugHost: SidebarDebugHost = resolve(SidebarDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  private readonly highlighter = resolve(IHighlightService);
  private readonly host = resolve(INode) as HTMLElement;
  private readonly onWindowKeydown = (event: KeyboardEvent) => {
    if (!this.loggable || !isLogShortcut(event)) return;
    const index = [...this.host.querySelectorAll('.property-row')].indexOf(document.activeElement as Element);
    const row = this.rows[index];
    if (!row) return;
    event.preventDefault();
    void this.logRow(row);
  };

  attaching(): void {
    window.addEventListener('keydown', this.onWindowKeydown);
  }

  get rows(): PropertyListRow[] {
    const rows = flattenProperties(this.properties, 0, undefined, [], this.filter).map((row) => this.buildRow(row));
    const last = this.lastRows;
    const kept = rows.map((row) => {
      const previous = last.get(row.property);
      return previous && sameRow(previous, row) ? previous : row;
    });
    last.clear();
    kept.forEach((row) => last.set(row.property, row));
    return kept;
  }

  private buildRow(row: PropertyRow): PropertyListRow {
    const byPath = this.pathEditable;
    if (row.property.type === 'group') return this.groupRow(row);
    const watchPath = row.path.every((segment) => typeof segment === 'string') ? (row.path as string[]) : null;
    const showWatch = this.watchable && !!watchPath && row.property.watchable !== undefined;
    if (showWatch) this.watchPaths.set(row.property, watchPath!);
    const parentKind = row.parent?.groupOf ?? row.parent?.type;
    const isEntry = typeof row.path.at(-1) === 'object';
    if (isEntry && parentKind === 'map') this.mapEntries.add(row.property);
    const addKind = !byPath || row.property.fixedSize || this.mapEntries.has(row.property) ? null : ADD_KINDS[row.property.type] ?? null;
    const editable = this.canEdit(row.property) && (byPath || !!this.setPath || (!!this.setValue && row.depth === 0));
    const inCollection = parentKind === 'map' || parentKind === 'set';
    const canDelete = byPath && row.depth > 0 && !row.parent?.fixedSize && (inCollection ? isEntry : !(row.parent && this.mapEntries.has(row.parent)));
    const canWatch = showWatch && row.property.watchable === true && !this.detached;
    const canReveal = row.property.type === 'node' && row.property.debugId !== undefined;
    const title = editable ? 'Click to edit' : this.readOnlyRowTitle(row.property);
    const value = row.property.value;
    const markedValue = this.marked(this.displayValue(value, row.property.type), value === null || typeof value !== 'object');
    const placeholder = TYPE_CHANGING.has(row.property.type) ? NEW_VALUE_HINT : null;
    const pinLabel = this.pin && row.path.every((key) => typeof key !== 'object') ? `Pin ${statePath(row.path as Array<string | number>)} in the log` : '';
    return { ...row, editable, addKind, canDelete, showWatch, canWatch, canReveal, title, placeholder, pinLabel, isGroup: false, nameTitle: row.property.name, markedName: this.marked(row.property.name), markedValue, hasMenu: editable || this.loggable || canWatch || canReveal || !!addKind || canDelete || !!pinLabel };
  }

  private groupRow(row: PropertyRow): PropertyListRow {
    const [first, last] = row.property.name.slice(1, -1).split(' … ');
    const title = `Items ${first} to ${last}`;
    return { ...row, editable: false, addKind: null, canDelete: false, placeholder: null, showWatch: false, canWatch: false, canReveal: false, pinLabel: '', hasMenu: false, isGroup: true, title, nameTitle: title, markedName: this.marked(row.property.name, false), markedValue: this.marked('', false) };
  }

  private marked(text: string, markable = true): MarkedText {
    const mark = this.mark || this.filter;
    const at = markable && mark ? text.toLowerCase().indexOf(mark.toLowerCase()) : -1;
    if (at < 0) return { before: text, match: '', after: '' };
    return { before: text.slice(0, at), match: text.slice(at, at + mark.length), after: text.slice(at + mark.length) };
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onWindowKeydown);
    if (this.hoveredValue !== null) this.highlighter.release(this.hoveredValue);
    this.hoveredValue = null;
    if (this.copiedTimer) {
      clearTimeout(this.copiedTimer);
      this.copiedTimer = null;
    }
  }

  displayValue(value: unknown, type: string): string {
    return shownValue(value, type);
  }

  typeClass(type: string | undefined): string {
    return typeClass(type);
  }

  get pathEditable(): boolean {
    return this.editable && !this.detached && !this.setValue && !!this.owner?.instanceId;
  }

  canEdit(property: Property): boolean {
    return this.editable && isEditableType(property);
  }

  private readOnlyRowTitle(property: Property): string {
    const value = this.displayValue(property.value, property.type);
    if (property.title) return `${value}
${property.title}`;
    return this.readOnlyTitle && isEditableType(property) ? `${value}
${this.readOnlyTitle}` : value;
  }

  isCopied(property: Property): boolean {
    return this.copiedProperty === property;
  }

  editorText(property: Property): string {
    return TYPE_CHANGING.has(property.type) ? '' : String(property.value);
  }

  beginEdit(property: Property): void {
    if (!this.canEdit(property)) return;
    property.isEditing = true;
  }

  editRow(row: PropertyListRow): void {
    if (row.editable) this.beginEdit(row.property);
  }

  onValueClick(row: PropertyListRow): void {
    if (row.editable) this.beginEdit(row.property);
    else this.toggleExpand(row.property);
  }

  cancelEdit(property: Property, event?: Event): void {
    property.isEditing = false;
    property.editError = null;
    applyHeldValue(property);
    if (event) this.focusRowOf(property);
  }

  private focusRowOf(property: Property): void {
    const index = this.rows.findIndex((row) => row.property === property);
    queueTask(() => this.host?.querySelectorAll<HTMLElement>('.property-row')[index]?.focus());
  }

  toggleMenu(property: Property, event: Event): void {
    event.stopPropagation();
    if (this.menuProperty === property) {
      this.menuProperty = null;
      return;
    }
    this.openMenu(property);
  }

  private openMenu(property: Property): void {
    this.menuProperty = property;
    queueTask(() => this.host?.querySelector<HTMLElement>('.row-menu [role^="menuitem"]')?.focus());
  }

  onMoreKeydown(event: KeyboardEvent, property: Property): boolean {
    if (event.key !== 'ArrowDown') return true;
    event.preventDefault();
    this.openMenu(property);
    return false;
  }

  private closeMenu(): Property | null {
    const property = this.menuProperty;
    this.menuProperty = null;
    return property;
  }

  onMenuKeydown(event: KeyboardEvent): boolean {
    const menu = event.currentTarget as HTMLElement;
    const items = [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')];
    if (event.key === 'Escape' || event.key === 'Tab') {
      (menu.previousElementSibling as HTMLElement | null)?.focus();
      this.closeMenu();
      if (event.key === 'Tab') return true;
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const step = event.key === 'ArrowDown' ? 1 : -1;
      items[(items.indexOf(document.activeElement as HTMLElement) + step + items.length) % items.length]?.focus();
    } else if (event.key === 'Home' || event.key === 'End') {
      (event.key === 'Home' ? items[0] : items.at(-1))?.focus();
    } else {
      return true;
    }
    event.preventDefault();
    return false;
  }

  onMenuFocusout(event: FocusEvent): void {
    const next = event.relatedTarget as Node | null;
    const menu = event.currentTarget as HTMLElement;
    if (next && (menu.contains(next) || menu.previousElementSibling === next)) return;
    this.menuProperty = null;
  }

  editFromMenu(property: Property): void {
    this.closeMenu();
    this.beginEdit(property);
  }

  async addFromMenu(row: PropertyListRow): Promise<void> {
    this.closeMenu();
    const parent = row.property;
    if (!parent.isExpanded) await this.refresh(parent);
    const children = this.rows.filter((r) => r.path.length > row.path.length && samePath(r.path.slice(0, row.path.length), row.path));
    const kind = row.addKind!;
    const [keyLabel, keyHint, valueLabel] = ADD_LABELS[kind];
    this.adding = { parent, path: row.path, anchor: children.at(-1)?.property ?? parent, kind, keyLabel, keyHint, valueLabel, indent: (row.depth + 1) * 12 + 16, name: '', value: '' };
  }

  onAddKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Enter') void this.submitAdd();
    else if (event.key === 'Escape') this.cancelAdd();
    else return true;
    event.preventDefault();
    return false;
  }

  cancelAdd(): void {
    if (this.adding) this.focusRowOf(this.adding.parent);
    this.adding = null;
  }

  submitAdd(): Promise<void> {
    const draft = this.adding;
    if (!draft) return Promise.resolve();
    this.cancelAdd();
    const name = draft.name.trim();
    if (draft.kind === 'entry' && !name) {
      draft.parent.editError = "Couldn't set value: Enter an entry key";
      return Promise.resolve();
    }
    const key = draft.kind === 'property' ? name : draft.kind === 'entry' ? parseNewValue(name) : null;
    return this.change(draft.parent, this.debugHost.addPropertyEntry(this.owner!.instanceId!, draft.path, key, parseNewValue(draft.value)));
  }

  deleteFromMenu(row: PropertyListRow): Promise<void> {
    this.closeMenu();
    this.focusRowOf(row.parent!);
    return this.change(row.parent!, this.debugHost.deletePropertyEntry(this.owner!.instanceId!, row.path));
  }

  private async change(parent: Property, request: Promise<SetPropertyResult>): Promise<void> {
    parent.editError = null;
    const result = await request;
    if (isHookCallError(result)) parent.editError = `Couldn't set value: ${result.error}`;
    else await this.refresh(parent);
  }

  private async refresh(parent: Property): Promise<void> {
    if (parent.debugId === undefined) return;
    const expanded = await this.debugHost.getExpandedValue(parent.debugId);
    if (!expanded) return;
    if (expanded.preview !== undefined) parent.value = expanded.preview;
    parent.expandedValue = expanded;
    parent.isExpanded = true;
    this.announceCollection(parent);
  }

  private announceCollection(property: Property): void {
    if (isCollectionRow(property)) this.host.dispatchEvent(new CustomEvent(COLLECTION_EXPANDED_EVENT, { bubbles: true }));
  }

  pinFromMenu(row: PropertyListRow): void {
    this.closeMenu();
    this.focusRowOf(row.property);
    this.pin?.(row.path as Array<string | number>);
  }

  logFromMenu(row: PropertyListRow): Promise<void> {
    this.closeMenu();
    this.focusRowOf(row.property);
    return this.logRow(row);
  }

  onRowEnter(row: PropertyListRow): void {
    if (!row.canReveal) return;
    this.hoveredValue = row.property.debugId!;
    this.highlighter.enter(this.hoveredValue);
  }

  onRowLeave(row: PropertyListRow): void {
    if (!row.canReveal) return;
    this.hoveredValue = null;
    this.highlighter.leave(row.property.debugId!);
  }

  async revealFromMenu(row: PropertyListRow): Promise<void> {
    this.highlighter.clear();
    this.hoveredValue = null;
    this.closeMenu();
    this.focusRowOf(row.property);
    const name = row.property.name;
    const result = await this.debugHost.revealValue(row.property.debugId!);
    if (result === true) this.announcer.announce(`Revealed ${name} in Elements`);
    else if (isHookCallError(result)) this.announcer.announce(`Couldn't reveal ${name}: ${result.error}`);
    else this.announcer.announce(`${name} is no longer on the page`);
  }

  watchFromMenu(property: Property, kind: WatchKind): Promise<void> {
    this.closeMenu();
    this.focusRowOf(property);
    return this.toggleWatch(property, kind);
  }

  onRowFocus(index: number): void {
    this.focusIndex = index;
  }

  onRowKeydown(event: KeyboardEvent, row: PropertyListRow): void {
    if (event.target !== event.currentTarget) return;
    const current = event.currentTarget as HTMLElement;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const sibling = event.key === 'ArrowDown' ? current.nextElementSibling : current.previousElementSibling;
      if (sibling instanceof HTMLElement && sibling.classList.contains('property-row')) sibling.focus();
    } else if (event.key === 'Enter' || event.key === 'F2') {
      this.editRow(row);
    } else if (((event.key === 'F10' && event.shiftKey) || event.key === 'ContextMenu') && row.hasMenu) {
      this.openMenu(row.property);
    } else if (row.showWatch && watchKeyKind(event) && this.canWatch(row.property)) {
      void this.toggleWatch(row.property, watchKeyKind(event)!);
    } else {
      return;
    }
    event.preventDefault();
  }

  onEditorFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  onEditorKeydown(event: KeyboardEvent, property: Property, path?: ConsolePathSegment[]): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitEdit(property, (event.target as HTMLInputElement).value, path);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEdit(property, event);
    }
  }

  commitEdit(property: Property, rawValue: string, path: ConsolePathSegment[] = [property.name]): CommitResult {
    if (!property.isEditing) return { applied: false };
    if (rawValue === this.editorText(property)) {
      this.cancelEdit(property);
      return { applied: false };
    }

    const converted = convertEditedValue(property.type, rawValue);
    if (converted.error) {
      property.editError = `Couldn't set value: ${converted.error}`;
      return converted;
    }
    property.isEditing = false;
    if (!converted.applied) {
      applyHeldValue(property);
      return converted;
    }
    if (TYPE_CHANGING.has(property.type) && converted.type === property.type) {
      property.editError = null;
      applyHeldValue(property);
      return { applied: false };
    }

    const previous = { value: property.value, type: property.type };
    property.heldValue = null;
    property.value = converted.value;
    property.type = converted.type;
    property.editError = null;

    const write = this.writer(path);
    if (write) {
      property.isPending = true;
      write(converted.value).then((result) => {
        property.isPending = false;
        if (isHookCallError(result)) {
          property.value = previous.value;
          property.type = previous.type;
          property.editError = `Couldn't set value: ${result.error}`;
        }
      });
    }
    return { applied: true, value: converted.value };
  }

  private writer(path: ConsolePathSegment[]): ((value: unknown) => Promise<SetPropertyResult>) | null {
    const instanceId = this.owner?.instanceId;
    if (this.setPath) return (value) => this.setPath!(path, value);
    if (this.setValue) return path.length === 1 ? (value) => this.setValue!(String(path[0]), value) : null;
    if (!instanceId) return null;
    return path.length === 1 ? (value) => this.debugHost.setPropertyById(instanceId, String(path[0]), value) : (value) => this.debugHost.setPropertyPath(instanceId, path, value);
  }

  watchOn(watch: PropertyWatchState | null | undefined, kind: WatchKind, detached: boolean): boolean {
    return !detached && watch?.[kind] === true;
  }

  watchBadge(watch: PropertyWatchState | null | undefined, detached: boolean): string {
    if (detached) return '';
    return [watch?.log && 'logs changes', watch?.break && 'pauses on change'].filter(Boolean).join(', ');
  }

  canWatch(property: Property): boolean {
    return property.watchable === true && !this.detached && !property.watchPending && !!this.owner?.instanceId;
  }

  toggleWatch(property: Property, kind: WatchKind): Promise<void> {
    if (!this.canWatch(property)) return Promise.resolve();
    const current = property.watch ?? WATCH_OFF;
    return this.requestWatch(property, { ...current, [kind]: !current[kind] });
  }

  retryWatch(property: Property): Promise<void> {
    const pair = this.retryPairs.get(property);
    return pair && this.canWatch(property) ? this.requestWatch(property, pair) : Promise.resolve();
  }

  private async requestWatch(property: Property, pair: PropertyWatchState): Promise<void> {
    const previous = property.watch ?? WATCH_OFF;
    property.watch = pair;
    property.watchPending = true;
    const path = this.watchPaths.get(property) ?? [property.name];
    const result = await withinTimeout(this.debugHost.setPropertyWatch(this.owner!.instanceId!, path.length > 1 ? path : property.name, pair));
    property.watchPending = false;
    if (isHookCallError(result)) {
      property.watch = previous.log || previous.break ? previous : null;
      property.watchError = `Could not watch ${property.name}: ${result.error}`;
      this.retryPairs.set(property, pair);
      return;
    }
    property.watch = result.log || result.break ? result : null;
    property.watchError = null;
    const message = watchAnnouncement(`${this.owner?.name ?? ''}.${path.join('.')}`, previous, result);
    if (message) this.announcer.announce(message);
  }

  toggleExpand(property: Property): void {
    if (!property.canExpand) return;

    if (property.isExpanded) {
      property.isExpanded = false;
      return;
    }
    const build = property.expandedValue?.build;
    if (build) property.expandedValue = { key: property.expandedValue!.key, properties: build() };
    // A page Map or Set may have changed while closed, and the compare only follows open rows
    const reread = isCollectionRow(property) && property.debugId !== undefined;
    if (property.expandedValue && !reread) {
      property.isExpanded = true;
      return;
    }
    if (property.debugId === undefined) return;

    const path = this.rows.find((row) => row.property === property)?.path;
    void this.debugHost.getExpandedValue(property.debugId).then(async (expanded) => {
      // a refresh can replace the row, and the page's debug value behind it, while the value loads
      const target = (path ? this.rows.find((row) => row.property.name === property.name && samePath(row.path, path))?.property : null) ?? property;
      if (target.debugId !== undefined && target.debugId !== property.debugId) expanded = await this.debugHost.getExpandedValue(target.debugId);
      if (!expanded || (target !== property && (!target.canExpand || target.debugId === undefined))) {
        this.announcer.announce(`Couldn't open ${property.name}: it changed while loading. Click again.`);
        return;
      }
      target.expandedValue = expanded;
      target.isExpanded = true;
      this.announceCollection(target);
    });
  }

  async logRow(row: PropertyListRow): Promise<void> {
    const instanceId = this.owner?.instanceId;
    const target: ConsoleLogTarget | null = this.logTarget ?? (instanceId ? { kind: 'component', componentId: instanceId } : null);
    if (!target) return;
    const prefix = this.logLabel || `<${this.owner?.name ?? ''}>`;
    const result = await this.debugHost.logToConsole(target, row.path, formatPath(prefix, row.path));
    const name = row.property.name;
    if (isHookCallError(result)) {
      if (result.error === 'detached') this.host.dispatchEvent(new CustomEvent(CONSOLE_DETACHED_EVENT, { bubbles: true }));
      else this.announcer.announce(`Couldn't log ${name}: ${result.error}`);
      return;
    }
    if (!result.found) {
      this.announcer.announce(`${name} no longer exists`);
      return;
    }
    this.announcer.announce(`Logged ${name} to console`);
  }

  async copyValue(property: Property, event?: Event): Promise<void> {
    event?.stopPropagation();
    const json = property.canExpand && property.debugId !== undefined ? await this.debugHost.copyValue(property.debugId) : undefined;
    try {
      await navigator.clipboard.writeText(copyText(property, json, readHidePattern()));
    } catch {
      return;
    }
    this.copiedTitle = json === null ? 'Copied preview (value cannot be serialised)' : 'Copied';
    this.copiedProperty = property;
    if (this.copiedTimer) clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => {
      this.copiedProperty = null;
      this.copiedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }
}

/** A new item or property value: JSON (numbers, true, false, null, objects, arrays, quoted strings), else the text itself. */
export function parseNewValue(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export function convertEditedValue(type: string, rawValue: string): CommitResult & { type: string } {
  switch (type) {
    case 'number': {
      const text = rawValue.trim();
      const numeric = text === '' ? NaN : Number(text);
      return Number.isNaN(numeric) && text !== 'NaN' ? { applied: false, type, error: 'Enter a number' } : { applied: true, value: numeric, type };
    }
    case 'bigint': {
      const text = rawValue.trim();
      return /^-?\d+$/.test(text) ? { applied: true, value: BigInt(text), type } : { applied: false, type, error: 'Enter a whole number' };
    }
    case 'boolean': {
      const lower = rawValue.trim().toLowerCase();
      if (lower !== 'true' && lower !== 'false') return { applied: false, type, error: 'Enter true or false' };
      return { applied: true, value: lower === 'true', type };
    }
    case 'null':
    case 'undefined': {
      if (rawValue === '') return { applied: true, value: type === 'null' ? null : undefined, type };
      const word = rawValue.trim();
      if (word === 'undefined') return { applied: true, value: undefined, type: 'undefined' };
      if (word === 'null') return { applied: true, value: null, type: 'null' };
      const value = parseNewValue(rawValue);
      return { applied: true, value, type: value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value };
    }
    default:
      return { applied: true, value: rawValue, type: 'string' };
  }
}

/** Applies a pushed value in place: held while the row is being edited, otherwise shown with a 600 ms change mark. */
export function applyPushedValue(property: Property, value: unknown): void {
  if (property.isEditing) {
    property.heldValue = { value };
    return;
  }
  property.value = value;
  property.type = pushedType(value, property.type);
  property.isPending = false;
  property.isChanged = true;
  const previous = changedTimers.get(property);
  if (previous) clearTimeout(previous);
  changedTimers.set(property, setTimeout(() => {
    property.isChanged = false;
    changedTimers.delete(property);
  }, CHANGED_MARK_MS));
}

/** Applies a compared Map or Set: rows whose value is the same stay as they are (open or not), the rest show the change mark */
export function applyExpandedValue(property: Property, expanded: ExpandedValue): void {
  const before = new Map(property.expandedValue?.properties.map((row) => [row.debugId, row]));
  const properties = expanded.properties.map((row) => {
    const old = before.get(row.debugId);
    if (old && old.value === row.value && old.type === row.type) return old;
    applyPushedValue(row, row.value);
    return row;
  });
  property.expandedValue = { properties };
  applyPushedValue(property, expanded.preview ?? property.value);
}

function applyHeldValue(property: Property): void {
  if (!property.heldValue) return;
  const { value } = property.heldValue;
  property.heldValue = null;
  applyPushedValue(property, value);
}
