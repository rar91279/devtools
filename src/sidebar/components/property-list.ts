import { bindable, resolve, ICustomElementViewModel, INode, queueTask } from 'aurelia';
import { nowrap, ProxyObservable } from '@aurelia/runtime';
import { SidebarDebugHost, withinTimeout } from '../sidebar-debug-host';
import { IAnnouncer } from '../announcer';
import { ConsoleLogTarget, ConsolePathSegment, IControllerInfo, LastWrite, Property, PropertyWatchState, SetPropertyResult, SourceSite, isHookCallError } from '../../shared/types';
import { IHighlightService } from '../highlight-service';
import { copyText, flattenProperties, type PropertyRow, formatPath, pushedType, pushedValue, shownValue, typeClass } from '../format';
import { readHidePattern } from '../preferences';
import { statePath } from '../../shared/state-diff';
import { isCodeField, markClass, modeTitle, observeTitle, watchTitle } from '../../shared/observe-text';
import { HIDDEN, previewHolds } from '../../shared/hide-secrets';
import { NOT_BOUND as NOT_BOUND_TITLE } from '../../shared/flow-chains';
import { couldNot } from '../../shared/sentences';
import { isTyping } from '../../shared/shortcuts';
import { siteText } from '../../shared/stack';
import { writeClipboard } from '../clipboard';

const EDITABLE_TYPES = new Set(['string', 'number', 'boolean', 'bigint', 'null', 'undefined']);
const isEditableType = (property: Property): boolean =>
  property.canEdit !== false && property.watchReason !== 'frozen' && (property.canEdit === true || EDITABLE_TYPES.has(property.type));
const COPIED_FEEDBACK_MS = 1500;
export const CHANGED_MARK_MS = 600;
const changedTimers = new WeakMap<Property, ReturnType<typeof setTimeout>>();
const WATCH_OFF: PropertyWatchState = { log: false, break: false };
let listSeq = 0;

export type WatchKind = keyof PropertyWatchState;
/** id: what setPropertyWatch takes; name: what the Console line begins with */
export interface WatchTarget { id: string; name: string }

export const countWatched = (rows: Array<Pick<Property, 'watch' | 'expandedValue'>> | null | undefined): number =>
  rows?.reduce((total, row) => total + (row.watch?.log || row.watch?.break ? 1 : 0) + countWatched(row.expandedValue?.properties), 0) ?? 0;

/** What a confirmed Log changes or Pause when it changes toggle says */
export function watchAnnouncement(label: string, previous: PropertyWatchState, result: PropertyWatchState): string | null {
  if (result.log !== previous.log) return result.log ? `Watching ${label}. Changes are logged in the page console.` : `Stopped watching ${label}.`;
  if (result.break !== previous.break) return result.break ? `Pause when it changes set for ${label}.` : `Pause when it changes removed from ${label}.`;
  return null;
}

const watchKeyKind = (event: KeyboardEvent): WatchKind | null => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return null;
  const key = event.key.toLowerCase();
  return key === 'w' ? 'log' : key === 'b' ? 'break' : null;
};

/** The words of a row that is watched; link names the last writer and opens its line */
export interface WatchBadge { before: string; link: string; after: string; site: SourceSite | null; title: string }

const writeTitle = ({ from, to, fn, bound }: LastWrite, path: ConsolePathSegment[], hide: RegExp | null): string => {
  const named = !!hide && path.some((key) => hide.test(String(key)));
  // a quoted text is a string, which holds no keys
  const shown = (text: string) => (named || (hide && !text.startsWith('"') && previewHolds(text, hide)) ? HIDDEN : text);
  return `${[`${shown(from)} → ${shown(to)}`, fn?.includes('<anonymous>') ? null : fn, bound && 'through a binding'].filter(Boolean).join(', ')}. Also in the Console.`;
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
  watchBadge: WatchBadge | null;
  canReveal: boolean;
  pinLabel: string;
  title: string;
  isGroup: boolean;
  nameTitle: string;
  /** Set when Aurelia does not observe the property or polls it: the name's title and the row's description */
  observeTitle: string | null;
  nameClass: string;
  /** The binding mode, or "not bound" in a list of bindables */
  modeLabel: string;
  markedName: MarkedText;
  markedValue: MarkedText;
}

export interface MarkedText {
  before: string;
  match: string;
  after: string;
}

export const CONSOLE_DETACHED_EVENT = 'console-detached';
const HELD_ROWS_EVENT = 'au-devtools:held-rows';
export const PROPERTY_WRITTEN_EVENT = 'au-devtools:property-written';

export const isLogShortcut = (event: KeyboardEvent): boolean =>
  event.code === 'KeyL' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;

/** The Alt+L of a tab, whose "Log to console" stands in a closed menu that button-keys.ts cannot press; a focused value logs itself. For a capture listener on window, so the key never reaches the DevTools keyboard forwarder on document */
export const logShortcut = (canLog: () => boolean, log: () => Promise<void>) => (event: KeyboardEvent): void => {
  if (event.defaultPrevented || !isLogShortcut(event) || isTyping(event.target) || document.activeElement?.closest('.property-row') || !canLog()) return;
  event.preventDefault();
  event.stopPropagation();
  void log();
};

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

interface DateDraft {
  opened: string;
  time: number;
  ms: number;
  label: string;
  title: string;
  pasted: { text: string; time: number } | null;
}

export interface CommitResult {
  applied: boolean;
  value?: unknown;
  error?: string;
}

const REFOCUS_MS = 2000;
const NOT_BOUND = 'not bound';
const NEW_VALUE_HINT = 'Number, true, false, null, text or JSON';
const COMPARED_BY_VALUE = new Set<string>(['path', 'markedName', 'markedValue', 'watchBadge']);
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
  readonly modeTitle = (label: string): string => (label === NOT_BOUND ? 'Default value or a plain attribute' : modeTitle(label));
  @bindable properties: Property[] = [];
  @bindable owner: IControllerInfo | null = null;
  @bindable editable = false;
  @bindable copyable = true;
  @bindable setValue: ((name: string, value: unknown) => Promise<SetPropertyResult>) | null = null;
  @bindable setPath: ((path: ConsolePathSegment[], value: unknown) => Promise<SetPropertyResult>) | null = null;
  @bindable readOnlyTitle = '';
  /** Runs the getter of an unread row */
  @bindable read: ((name: string) => void) | null = null;
  @bindable loggable = false;
  /** What the page still holds; rows without a target and an owner log the page's value behind them, else the copy they show */
  @bindable logTarget: ConsoleLogTarget | null = null;
  @bindable logLabel = '';
  /** When set, each row whose path is plain keys offers Pin in log */
  @bindable pin: ((path: Array<string | number>) => void) | null = null;
  @bindable watchable = false;
  /** Whose values the rows are when no component owns them */
  @bindable watchTarget: WatchTarget | null = null;
  @bindable detached = false;
  /** Picks the dirty-check fix to name: @computedFrom on Aurelia 1 */
  @bindable aureliaVersion: number | null = null;
  /** The rows are the bindables of the component: one without a binding says so */
  @bindable showUnbound = false;
  @bindable mark = '';
  /** Fields the DI section lists as injected: never marked as not observed */
  @bindable injectedFields: readonly string[] = [];
  /** Fields whose only bindings are fromView: titled as written by the view instead of not observed, and not underlined */
  @bindable fromViewFields: readonly string[] = [];
  /** Shows why the view does not follow a property; its marked name is then a button */
  @bindable explain: ((property: Property) => void) | null = null;
  /** Lower-cased filter text: hides loaded children that do not match and marks matches */
  @bindable filter = '';

  readonly descriptionPrefix = `watch-desc-${++listSeq}`;
  private readonly retryPairs = new WeakMap<Property, PropertyWatchState>();

  copiedProperty: Property | null = null;
  dateDraft: DateDraft | null = null;
  copiedTitle = 'Copied';
  menuProperty: Property | null = null;
  adding: AddDraft | null = null;
  focusIndex = 0;

  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private hoveredValue: number | null = null;
  private pressedSelection: boolean | null = null;
  // The repeat keeps the view of an item it has seen, so a row keeps its object and takes the new texts: its element stays, and with it the focus; nowrap keeps the getter from watching this cache
  @nowrap private readonly lastRows = new Map<Property, PropertyListRow>();
  @nowrap private readonly mapEntries = new WeakSet<Property>();
  @nowrap private readonly watchPaths = new WeakMap<Property, string[]>();
  // A keyboard commit re-renders the row, and a tree refresh or push can replace the list after it
  @nowrap private refocus: { path: ConsolePathSegment[]; until: number } | null = null;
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
    event.stopPropagation();
    void this.logRow(row);
  };

  private readonly onHeldRows = (event: Event) => {
    const held = (event as CustomEvent<Set<Property>>).detail;
    const hold = (property: Property) => held.add(ProxyObservable.unwrap(property));
    if (this.menuProperty) hold(this.menuProperty);
    if (this.adding) [this.adding.parent, this.adding.anchor].forEach(hold);
    const selection = window.getSelection();
    const range = selection?.rangeCount && !selection.isCollapsed ? selection.getRangeAt(0) : null;
    if (!range?.intersectsNode(this.host)) return;
    const { rows } = this;
    this.host.querySelectorAll('.property-row').forEach((element, i) => rows[i] && range.intersectsNode(element) && hold(rows[i].property));
  };

  attaching(): void {
    window.addEventListener('keydown', this.onWindowKeydown, true);
    window.addEventListener(HELD_ROWS_EVENT, this.onHeldRows);
  }

  get rows(): PropertyListRow[] {
    const rows = flattenProperties(this.properties, 0, undefined, [], this.filter).map((row) => this.buildRow(row));
    const last = this.lastRows;
    const kept = rows.map((row) => {
      const previous = last.get(row.property);
      if (!previous) return row;
      return sameRow(previous, row) ? previous : Object.assign(previous, row);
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
    const editable = this.canEdit(row.property) && row.parent?.fixedSize !== 'frozen' && (byPath || !!this.setPath || (!!this.setValue && row.depth === 0));
    const inCollection = parentKind === 'map' || parentKind === 'set';
    const canDelete = byPath && row.depth > 0 && row.property.watchReason !== 'frozen' && !row.parent?.fixedSize && (inCollection ? isEntry : !(row.parent && this.mapEntries.has(row.parent)));
    const canWatch = showWatch && row.property.watchable === true && !this.detached;
    const canReveal = row.property.type === 'node' && row.property.debugId !== undefined;
    const title = editable ? 'Click to edit' : this.readOnlyRowTitle(row.property);
    const value = row.property.value;
    const markedValue = this.marked(this.rowText(row.property), value === null || typeof value !== 'object');
    const placeholder = TYPE_CHANGING.has(row.property.type) ? NEW_VALUE_HINT : null;
    const pinLabel = this.pin && row.path.every((key) => typeof key !== 'object') ? `Pin in log: ${statePath(row.path as Array<string | number>)}` : '';
    const modeLabel = row.property.bindingMode ?? (this.showUnbound && row.depth === 0 ? NOT_BOUND : '');
    const observed = row.depth === 0 && !isCodeField(row.property, this.injectedFields) ? observeTitle(row.property.name, row.property.observe, this.aureliaVersion, row.property.observe === 'none' && this.fromViewFields.includes(row.property.name)) : null;
    const about = observed ?? ((showWatch && !this.detached && watchTitle(row.property)) || row.property.name);
    const modeText = observed?.includes(modeLabel) ? '' : modeLabel === NOT_BOUND ? NOT_BOUND_TITLE : modeTitle(modeLabel) || modeLabel;
    // a narrow Sources pane hides the mode and the kind, so the title holds them
    const nameTitle = [about, modeText, row.property.tag?.title].filter(Boolean).join('\n');
    return { ...row, editable, addKind, canDelete, showWatch, canWatch, watchBadge: this.watchBadge(row), canReveal, title, placeholder, pinLabel, isGroup: false, modeLabel, nameTitle, observeTitle: observed, nameClass: markClass(observed), markedName: this.marked(row.property.name), markedValue, hasMenu: editable || this.loggable || canWatch || canReveal || !!addKind || canDelete || !!pinLabel };
  }

  private groupRow(row: PropertyRow): PropertyListRow {
    const [first, last] = row.property.name.slice(1, -1).split(' … ');
    const title = `Items ${first} to ${last}`;
    return { ...row, editable: false, addKind: null, canDelete: false, placeholder: null, showWatch: false, canWatch: false, watchBadge: null, canReveal: false, pinLabel: '', hasMenu: false, isGroup: true, title, nameTitle: title, observeTitle: null, nameClass: '', modeLabel: '', markedName: this.marked(row.property.name, false), markedValue: this.marked('', false) };
  }

  private marked(text: string, markable = true): MarkedText {
    const mark = this.mark || this.filter;
    const at = markable && mark ? text.toLowerCase().indexOf(mark.toLowerCase()) : -1;
    if (at < 0) return { before: text, match: '', after: '' };
    return { before: text.slice(0, at), match: text.slice(at, at + mark.length), after: text.slice(at + mark.length) };
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onWindowKeydown, true);
    window.removeEventListener(HELD_ROWS_EVENT, this.onHeldRows);
    if (this.hoveredValue !== null) this.highlighter.release(this.hoveredValue);
    this.hoveredValue = null;
    if (this.copiedTimer) {
      clearTimeout(this.copiedTimer);
      this.copiedTimer = null;
    }
  }

  private rowText(property: Property): string {
    return property.preview ? String(property.value) : this.displayValue(property.value, property.type);
  }

  displayValue(value: unknown, type: string): string {
    return shownValue(value, type);
  }

  typeClass(type: string | undefined): string {
    return typeClass(type);
  }

  get dateEditable(): boolean {
    return this.pathEditable && !this.setPath;
  }

  get pathEditable(): boolean {
    return this.editable && !this.detached && !this.setValue && !!this.owner?.instanceId;
  }

  canEdit(property: Property): boolean {
    return this.editable && isEditableType(property) && (property.type !== 'date' || this.dateEditable);
  }

  private readOnlyRowTitle(property: Property): string {
    const value = this.rowText(property);
    if (property.title) return `${value}
${property.title}`;
    return this.readOnlyTitle && isEditableType(property) ? `${value}
${this.readOnlyTitle}` : value;
  }

  editorText(property: Property): string {
    return TYPE_CHANGING.has(property.type) ? '' : String(property.value);
  }

  beginEdit(property: Property): void {
    if (!this.canEdit(property)) return;
    if (property.type === 'date') this.dateDraft = openDateDraft(property.value);
    property.isEditing = true;
  }

  editRow(row: PropertyListRow): void {
    if (row.editable) this.beginEdit(row.property);
  }

  onValueClick(row: PropertyListRow): void {
    if (row.editable) this.beginEdit(row.property);
    else this.toggleExpand(row.property);
  }

  onNameClick(row: PropertyListRow): void {
    if (window.getSelection()?.isCollapsed === false) return;
    if (this.explain && row.observeTitle) this.explain(row.property);
    else this.toggleExpand(row.property);
  }

  cancelEdit(property: Property, event?: Event): void {
    property.isEditing = false;
    property.editError = null;
    applyHeldValue(property);
    if (event) this.focusRowOf(property);
  }

  propertiesChanged(): void {
    if (this.refocus) this.focusRowAt(this.refocus.path);
  }

  private focusRowAt(path: ConsolePathSegment[]): void {
    queueTask(() => {
      if (!this.refocus || Date.now() > this.refocus.until) {
        this.refocus = null;
        return;
      }
      const active = document.activeElement;
      if (!this.host || (active && active !== document.body) || this.host.querySelector('.property-editor')) return;
      const index = this.rows.findIndex((row) => samePath(row.path, path));
      this.host.querySelectorAll<HTMLElement>('.property-row')[index]?.focus();
    });
  }

  private focusRowOf(property: Property): void {
    queueTask(() => {
      if (!this.host || this.host.querySelector('.property-editor')) return;
      const index = this.rows.findIndex((row) => row.property === property);
      this.host.querySelectorAll<HTMLElement>('.property-row')[index]?.focus();
    });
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
    return menuButtonKeydown(event, () => this.openMenu(property));
  }

  /** macOS selects the word under a right-click before it asks for the menu, so only a selection from before the press counts */
  onRowPress(event: MouseEvent): void {
    this.pressedSelection = event.button === 2 || event.ctrlKey ? inSelection(event) : null;
  }

  onRowContextMenu(event: MouseEvent, row: PropertyListRow): void {
    const selected = this.pressedSelection ?? inSelection(event);
    this.pressedSelection = null;
    const target = event.target as Element;
    // Windows sends this event when the context-menu key goes up; the menu its keydown opened then has the focus
    const inMenu = !!target.closest('.row-menu');
    if (!inMenu && (!row.hasMenu || selected || target.closest('input, a'))) return;
    event.preventDefault();
    if (!inMenu) this.openMenu(row.property);
  }

  private closeMenu(): Property | null {
    const property = this.menuProperty;
    this.menuProperty = null;
    return property;
  }

  onMenuKeydown(event: KeyboardEvent): boolean {
    return menuKeydown(event, () => this.closeMenu());
  }

  onMenuFocusout(event: FocusEvent): void {
    if (focusLeavesMenu(event)) this.menuProperty = null;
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
    else if (event.key === 'Escape') {
      event.stopPropagation();
      this.cancelAdd();
    } else return true;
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
      draft.parent.editError = couldNot('set value', 'Enter an entry key');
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
    this.noteWrite();
    const result = await request;
    if (isHookCallError(result)) parent.editError = couldNot('set value', result.error);
    else await this.refresh(parent);
  }

  private async refresh(parent: Property): Promise<void> {
    if (parent.debugId === undefined) return;
    const expanded = await this.debugHost.getExpandedValue(parent.debugId);
    if (!expanded) return;
    if (expanded.preview !== undefined) parent.value = expanded.preview;
    parent.expandedValue = expanded;
    parent.isExpanded = true;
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
    else if (isHookCallError(result)) this.announcer.announce(couldNot(`reveal ${name}`, result.error));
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
    const { rows } = this;
    const at = rows.indexOf(row);
    const { isExpanded } = row.property;
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      this.focusNextRow(event.currentTarget as HTMLElement, event.key === 'ArrowDown' ? 1 : -1);
    } else if (event.key === 'ArrowRight' && plain) {
      if (!isExpanded) this.toggleExpand(row.property);
      else if (rows[at + 1]?.depth > row.depth) this.focusRowNumber(at + 1);
    } else if (event.key === 'ArrowLeft' && plain) {
      if (isExpanded) this.toggleExpand(row.property);
      else {
        let parent = at;
        while (rows[parent]?.depth >= row.depth) parent--;
        this.focusRowNumber(parent);
      }
    } else if (event.key === 'Enter' && plain && !row.editable) {
      this.toggleExpand(row.property);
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

  /** Goes on to the next list of the same section: Computed has one list per getter */
  private focusNextRow(row: HTMLElement, step: 1 | -1): void {
    const rows = [...(this.host.closest('.section-body') ?? this.host).querySelectorAll<HTMLElement>('.property-row')];
    rows[rows.indexOf(row) + step]?.focus();
  }

  private focusRowNumber(index: number): void {
    this.host.querySelectorAll<HTMLElement>('.property-row')[index]?.focus();
  }

  onEditorFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  onDateInput(event: Event): void {
    const draft = this.dateDraft;
    if (!draft) return;
    const { value } = event.target as HTMLInputElement;
    if (draft.pasted && value !== draft.pasted.text) draft.pasted = null;
    Object.assign(draft, dateView(draft.pasted?.time ?? parseDateInput(value, draft.ms).time ?? NaN));
  }

  onDatePaste(event: ClipboardEvent, property: Property): void {
    const draft = this.dateDraft;
    if (!draft) return;
    event.preventDefault();
    const parsed = parseDateInput(event.clipboardData?.getData('text') ?? '', draft.ms, true);
    if (parsed.time === undefined) {
      property.editError = couldNot('set value', parsed.error);
      return;
    }
    const input = event.target as HTMLInputElement;
    input.value = localDateText(parsed.time);
    draft.pasted = { text: input.value, time: parsed.time };
    property.editError = null;
    Object.assign(draft, dateView(parsed.time));
  }

  onEditorKeydown(event: KeyboardEvent, property: Property, path?: ConsolePathSegment[]): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitAndFocusRow(property, editorField(event.target).value, path);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      // the field is gone before the event reaches the document, where DevTools takes Escape to open the drawer
      event.stopPropagation();
      this.cancelEdit(property, event);
    }
  }

  onEditorBlur(event: FocusEvent, property: Property, path?: ConsolePathSegment[]): void {
    const field = editorField(event.target);
    // the field and the checkbox of a boolean are one editor
    if (event.relatedTarget && editorField(event.relatedTarget) === field) return;
    this.commitEdit(property, field.value, path);
  }

  commitAndFocusRow(property: Property, rawValue: string, path?: ConsolePathSegment[]): void {
    this.commitEdit(property, rawValue, path);
    if (property.isEditing) return;
    this.refocus = { path: path ?? [property.name], until: Date.now() + REFOCUS_MS };
    this.focusRowAt(this.refocus.path);
  }

  commitEdit(property: Property, rawValue: string, path: ConsolePathSegment[] = [property.name]): CommitResult {
    if (!property.isEditing) return { applied: false };
    if (property.type === 'date') return this.commitDate(property, rawValue, path);
    if (rawValue === this.editorText(property)) {
      this.cancelEdit(property);
      return { applied: false };
    }

    const converted = convertEditedValue(property.type, rawValue);
    if (converted.error) {
      property.editError = couldNot('set value', converted.error);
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

    const write = this.writer(path);
    this.applyEdit(property, converted.value, converted.type, write && (() => write(converted.value)));
    return { applied: true, value: converted.value };
  }

  private commitDate(property: Property, rawValue: string, path: ConsolePathSegment[]): CommitResult {
    const draft = this.dateDraft;
    const pasted = draft?.pasted && rawValue === draft.pasted.text;
    const { time, error } = pasted ? { time: draft!.pasted!.time, error: undefined } : parseDateInput(rawValue, draft?.ms ?? 0);
    // the field text, not the instant: in the repeated hour the text parses to the first of the two instants
    const unchanged = time !== undefined && (pasted ? time === draft!.time : localDateText(time) === draft?.opened);
    if (!draft || unchanged || (!rawValue && !draft.opened)) {
      this.cancelEdit(property);
      return { applied: false };
    }
    if (time === undefined) {
      property.editError = couldNot('set value', error);
      return { applied: false, error };
    }
    property.isEditing = false;
    this.dateDraft = null;
    const value = `Date ${new Date(time).toISOString()}`;
    this.applyEdit(property, value, 'date', () => this.debugHost.setDatePath(this.owner!.instanceId!, path, time));
    return { applied: true, value };
  }

  private applyEdit(property: Property, value: unknown, type: string, write: (() => Promise<SetPropertyResult>) | null): void {
    const previous = { value: property.value, type: property.type };
    property.heldValue = null;
    property.value = value;
    property.type = type;
    property.editError = null;
    if (write) {
      this.noteWrite();
      property.isPending = true;
      write().then((result) => {
        property.isPending = false;
        if (isHookCallError(result)) {
          property.value = previous.value;
          property.type = previous.type;
          property.editError = couldNot('set value', result.error);
        }
      });
    }
  }

  private noteWrite(): void {
    this.host?.dispatchEvent(new CustomEvent(PROPERTY_WRITTEN_EVENT, { bubbles: true }));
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

  private watchBadge({ property: { watch }, path }: PropertyRow): WatchBadge | null {
    if (this.detached || !(watch?.log || watch?.break)) return null;
    const { last } = watch;
    if (!last) return { before: [watch.log && 'logs changes', watch.break && 'pauses on change'].filter(Boolean).join(', '), link: '', after: '', site: null, title: '' };
    return {
      before: watch.log ? '' : 'pauses on change, ',
      link: `set from ${siteText(this.debugHost.sites.shown(last.site))}`,
      after: watch.log && watch.break ? ', pauses on change' : '',
      site: last.site,
      title: writeTitle(last, path, readHidePattern()),
    };
  }

  async openWriter(site: SourceSite): Promise<void> {
    this.announcer.announce((await this.debugHost.openSourceSite(site)).message);
  }

  canWatch(property: Property): boolean {
    return property.watchable === true && !this.detached && !property.watchPending && !!this.watched;
  }

  private get watched(): WatchTarget | null {
    const { owner } = this;
    return this.watchTarget ?? (owner?.instanceId ? { id: owner.instanceId, name: owner.name ?? '' } : null);
  }

  toggleWatch(property: Property, kind: WatchKind): Promise<void> {
    if (!this.canWatch(property)) return Promise.resolve();
    const current = property.watch ?? WATCH_OFF;
    return this.requestWatch(property, { log: current.log, break: current.break, [kind]: !current[kind] });
  }

  retryWatch(property: Property): Promise<void> {
    const pair = this.retryPairs.get(property);
    return pair && this.canWatch(property) ? this.requestWatch(property, pair) : Promise.resolve();
  }

  private async requestWatch(property: Property, pair: PropertyWatchState): Promise<void> {
    const { id, name } = this.watched!;
    const previous = property.watch ?? WATCH_OFF;
    const { last } = property.watch ?? {};
    property.watch = { ...pair, last };
    property.watchPending = true;
    const path = this.watchPaths.get(property) ?? [property.name];
    const result = await withinTimeout(this.debugHost.setPropertyWatch(id, path.length > 1 ? path : property.name, pair));
    property.watchPending = false;
    if (isHookCallError(result)) {
      property.watch = previous.log || previous.break ? previous : null;
      property.watchError = couldNot(`watch ${property.name}`, result.error);
      this.retryPairs.set(property, pair);
      return;
    }
    property.watch = result.log || result.break ? { ...result, last } : null;
    property.watchError = null;
    const message = watchAnnouncement(`${name}.${path.join('.')}`, previous, result);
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
    // The value may have changed while its row was closed: the inspector only follows open rows
    if (property.debugId === undefined) {
      if (property.expandedValue) property.isExpanded = true;
      return;
    }

    const path = this.rows.find((row) => row.property === property)?.path;
    void this.debugHost.getExpandedValue(property.debugId).then(async (expanded) => {
      // a refresh can replace the row, and the page's debug value behind it, while the value loads
      const target = (path ? this.rows.find((row) => row.property.name === property.name && samePath(row.path, path))?.property : null) ?? property;
      if (target.debugId !== undefined && target.debugId !== property.debugId) expanded = await this.debugHost.getExpandedValue(target.debugId);
      // the page no longer holds the value, such as after the component is gone; what was read before still opens
      if (!expanded && target === property && property.expandedValue) {
        property.isExpanded = true;
        return;
      }
      if (!expanded || (target !== property && (!target.canExpand || target.debugId === undefined))) {
        this.announcer.announce(couldNot(`open ${property.name}`, 'it changed while loading. Click again.'));
        return;
      }
      expanded.properties = keepProperties(target.expandedValue?.properties, expanded.properties);
      target.expandedValue = expanded;
      target.isExpanded = true;
    });
  }

  /** A range of items stands for the whole list, as its path does */
  private valueRow(row: PropertyListRow): PropertyListRow {
    return row.isGroup ? this.rows.find((other) => !other.isGroup && samePath(other.path, row.path)) ?? row : row;
  }

  async logRow(row: PropertyListRow): Promise<void> {
    const instanceId = this.owner?.instanceId;
    const target: ConsoleLogTarget | null = this.logTarget ?? (instanceId ? { kind: 'component', componentId: instanceId } : null);
    if (!target && this.owner) return;
    const label = formatPath(this.logLabel || (this.owner?.name ?? ''), row.path);
    const { name, value } = row.property;
    const debugId = target ? undefined : this.valueRow(row).property.debugId;
    let result = target
      ? await this.debugHost.logToConsole(target, row.path, label)
      : debugId === undefined
        ? await this.debugHost.logCopy(value, label)
        : await this.debugHost.logValue(debugId, label);
    // another surface that shows the same scope reads it anew, and the page then drops the values behind these rows
    if (debugId !== undefined && !isHookCallError(result) && !result.found && !row.property.canExpand) result = await this.debugHost.logCopy(value, label);
    // the page holds a payload weakly and can free it while its message is still listed
    if (target?.kind === 'message' && isHookCallError(result) && result.error === 'not-found') result = await this.debugHost.logCopy(value, label);
    if (isHookCallError(result)) {
      if (result.error === 'detached') this.host.dispatchEvent(new CustomEvent(CONSOLE_DETACHED_EVENT, { bubbles: true }));
      else this.announcer.announce(couldNot(`log ${name}`, result.error));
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
    property.editError = await writeClipboard(copyText(property, json, readHidePattern()), property.name);
    if (property.editError) return;
    this.announcer.announce(`Copied ${property.name}`);
    this.copiedTitle = json === null ? 'Copied preview (value cannot be serialised)' : 'Copied';
    this.copiedProperty = property;
    if (this.copiedTimer) clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => {
      this.copiedProperty = null;
      this.copiedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }
}

const inSelection = (event: MouseEvent): boolean => {
  const selection = window.getSelection();
  return !!selection?.rangeCount && !selection.isCollapsed && selection.getRangeAt(0).intersectsNode(event.target as Node);
};

const editorField = (target: EventTarget | null): HTMLInputElement => {
  const input = target as HTMLInputElement;
  return input.type === 'checkbox' ? (input.previousElementSibling as HTMLInputElement) : input;
};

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

/** ArrowDown on the button of a menu opens it */
export function menuButtonKeydown(event: KeyboardEvent, open: () => unknown): boolean {
  if (event.key !== 'ArrowDown') return true;
  event.preventDefault();
  open();
  return false;
}

/** Keys of a menu that follows its opening button: arrows, Home and End move, Escape and Tab close and return to the button, Escape goes no further */
export function menuKeydown(event: KeyboardEvent, close: () => void): boolean {
  const menu = event.currentTarget as HTMLElement;
  const items = [...menu.querySelectorAll<HTMLElement>('[role^="menuitem"]')].filter((item) => item.checkVisibility?.() !== false);
  if (event.key === 'Escape' || event.key === 'Tab') {
    (menu.previousElementSibling as HTMLElement | null)?.focus();
    close();
    if (event.key === 'Escape') event.stopPropagation();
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

/** True when focus moved out of the menu to something other than its opening button */
export function focusLeavesMenu(event: FocusEvent): boolean {
  const next = event.relatedTarget as Node | null;
  const menu = event.currentTarget as HTMLElement;
  return !next || !(menu.contains(next) || menu.previousElementSibling === next);
}

const EXPANDABLE_TYPES = new Set(['object', 'array', 'map', 'set']);
const SCALAR_TYPES = new Set(['null', 'undefined', 'string', 'number', 'boolean', 'bigint', 'symbol', 'date']);

/** Applies a pushed value in place: held while the row is being edited, otherwise shown with a 600 ms change mark. True when the row turned into an object or collection and needs a fresh read to expand. */
export function applyPushedValue(property: Property, value: unknown, newType?: string): boolean {
  if (property.isEditing) {
    property.heldValue = { value, type: newType };
    return false;
  }
  property.type = pushedType(value, property.type, newType);
  property.value = pushedValue(value, property.type);
  property.isPending = false;
  property.isChanged = true;
  const previous = changedTimers.get(property);
  if (previous) clearTimeout(previous);
  changedTimers.set(property, setTimeout(() => {
    property.isChanged = false;
    changedTimers.delete(property);
  }, CHANGED_MARK_MS));
  return turnedExpandable(property);
}

/** Marks a row that a push turned into an object or collection as expandable; true when it was not, so the caller reads the component again for a fresh debug id. A row that turned into a scalar loses its stale debug id. */
export function turnedExpandable(property: Property): boolean {
  if (SCALAR_TYPES.has(property.type)) {
    if (property.canExpand) Object.assign(property, { canExpand: false, debugId: undefined, isExpanded: false, expandedValue: undefined });
    return false;
  }
  if (property.canExpand || !EXPANDABLE_TYPES.has(property.type)) return false;
  property.canExpand = true;
  property.canEdit = false;
  return true;
}

/** The fields of a row that say what it is, not what the user did with it */
const READ_FIELDS = ['debugId', 'canExpand', 'canEdit', 'watchable', 'watchReason', 'observe', 'bindingMode', 'expression', 'title', 'groupOf', 'fixedSize'] as const;

const anyEditing = (rows: Property[] | undefined): boolean => !!rows?.some((row) => row.isEditing || anyEditing(row.expandedValue?.properties));

/** Rows the user is busy with (an open menu or add form, a text selection); a later read leaves them as they are */
export function heldRows(): Set<Property> {
  const held = new Set<Property>();
  window.dispatchEvent(new CustomEvent(HELD_ROWS_EVENT, { detail: held }));
  return held;
}

/** Lays a later read over the shown rows: a row is found by its name and updated in place, open rows stay open and take the children the read brings, and an unchanged list is the same array. `onChange` runs for each row that shows something else */
export function keepProperties(previous: Property[] | null | undefined, next: Property[], held: ReadonlySet<Property> = new Set(), onChange: () => void = () => {}): Property[] {
  if (!previous?.length) return next;
  const byName = new Map(previous.map((row) => [row.name, row]));
  const kept = new Set<Property>();
  const rows = next.map((row, i) => {
    const old = previous[i]?.name === row.name ? previous[i] : byName.get(row.name);
    if (old && !kept.has(old)) {
      kept.add(old);
      keepRow(old, row, held, onChange);
      return old;
    }
    onChange();
    applyPushedValue(row, row.value, row.type);
    return row;
  });
  const gone = previous.filter((row) => !kept.has(row));
  if (!gone.length && rows.every((row, i) => row === previous[i])) return previous;
  if (gone.some((row) => held.has(row)) || anyEditing(gone)) return previous;
  if (gone.length) onChange();
  return rows;
}

function keepRow(old: Property, next: Property, held: ReadonlySet<Property>, onChange: () => void): void {
  if (held.has(old) || old.isPending || (!next.canExpand && anyEditing(old.expandedValue?.properties))) return;
  const type = pushedType(next.value, old.type, next.type);
  const value = pushedValue(next.value, type);
  const same = old.type === type && shownValue(old.value, type) === shownValue(value, type);
  if (old.isEditing) {
    old.debugId = next.debugId;
    old.heldValue = same ? null : { value, type };
    return;
  }
  if (!same) {
    onChange();
    applyPushedValue(old, value, type);
  } else if (old.value !== value) old.value = value;
  const fields = old as unknown as Record<string, unknown>;
  for (const field of READ_FIELDS) if (fields[field] !== next[field]) fields[field] = next[field];
  if (!old.watchPending && JSON.stringify(old.watch ?? null) !== JSON.stringify(next.watch ?? null)) old.watch = next.watch;
  if (!next.canExpand) {
    if (old.isExpanded || old.expandedValue) Object.assign(old, { isExpanded: false, expandedValue: undefined });
  } else if (next.expandedValue && old.expandedValue) {
    const properties = keepProperties(old.expandedValue.properties, next.expandedValue.properties, held, onChange);
    if (properties !== old.expandedValue.properties) old.expandedValue = { ...next.expandedValue, properties };
  }
}

function applyHeldValue(property: Property): void {
  if (!property.heldValue) return;
  const { value, type } = property.heldValue;
  property.heldValue = null;
  applyPushedValue(property, value, type);
}

const DATE_ZONE_ERROR = 'Enter a date with a time zone, for example 2026-12-07T10:00:00Z';
const DATE_EMPTY_ERROR = 'Enter a date and time';
const LOCAL_FIELD = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;
const ZONED_ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
const pad = (n: number, size = 2): string => String(n).padStart(size, '0');

/** A datetime-local field value (local time, keeping ms) or, also when pasted, an ISO time with a zone; pasted text needs the zone */
export function parseDateInput(text: string, keepMs: number, pasted = false): { time?: number; error?: string } {
  const value = text.trim();
  if (!value) return { error: DATE_EMPTY_ERROR };
  if (ZONED_ISO.test(value)) {
    const time = Date.parse(value);
    return Number.isNaN(time) ? { error: DATE_ZONE_ERROR } : { time };
  }
  const local = pasted ? null : LOCAL_FIELD.exec(value);
  if (!local) return { error: DATE_ZONE_ERROR };
  const [year, month, day, hours, minutes, seconds] = local.slice(1).map((part) => Number(part ?? 0));
  const date = new Date(year, month - 1, day, hours, minutes, seconds, keepMs);
  if (year < 100) date.setFullYear(year);
  return Number.isNaN(date.getTime()) ? { error: DATE_EMPTY_ERROR } : { time: date.getTime() };
}

/** The datetime-local value for an instant in local time; empty outside the field's years 1 to 9999 */
export function localDateText(time: number): string {
  const date = new Date(time);
  const year = date.getFullYear();
  if (!(year >= 1 && year <= 9999)) return '';
  return `${pad(year, 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** The local offset at an instant: (UTC+1), (UTC+5:30), (UTC-3) or (UTC) */
export function zoneLabel(time: number): string {
  const offset = -new Date(time).getTimezoneOffset();
  if (!offset) return '(UTC)';
  const abs = Math.abs(offset);
  return `(UTC${offset < 0 ? '-' : '+'}${Math.floor(abs / 60)}${abs % 60 ? `:${pad(abs % 60)}` : ''})`;
}

const dateView = (time: number): Pick<DateDraft, 'label' | 'title'> => ({
  label: zoneLabel(Number.isNaN(time) ? Date.now() : time),
  title: Number.isNaN(time) ? '' : `${new Date(time).toISOString()} (UTC)`,
});

function openDateDraft(value: unknown): DateDraft {
  const time = typeof value === 'string' && value.startsWith('Date ') ? Date.parse(value.slice(5)) : NaN;
  const opened = localDateText(time);
  const shown = opened ? time : NaN;
  return { opened, time: shown, ms: opened ? ((time % 1000) + 1000) % 1000 : 0, pasted: null, ...dateView(shown) };
}
