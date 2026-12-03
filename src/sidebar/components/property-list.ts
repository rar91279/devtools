import { bindable, resolve, ICustomElementViewModel, INode, queueTask } from 'aurelia';
import { SidebarDebugHost } from '../sidebar-debug-host';
import { IAnnouncer } from '../announcer';
import { ConsoleLogTarget, ConsolePathSegment, IControllerInfo, Property, SetPropertyResult, isHookCallError } from '../../shared/types';
import { flattenProperties, formatForClipboard, formatPath, formatValue, typeClass } from '../format';

const EDITABLE_TYPES = new Set(['string', 'number', 'boolean', 'bigint', 'null', 'undefined']);
const COPIED_FEEDBACK_MS = 1500;
export const CHANGED_MARK_MS = 600;
const changedTimers = new WeakMap<Property, ReturnType<typeof setTimeout>>();

export interface PropertyListRow {
  property: Property;
  depth: number;
  path: ConsolePathSegment[];
  editable: boolean;
}

export const CONSOLE_DETACHED_EVENT = 'console-detached';

export const isLogShortcut = (event: KeyboardEvent): boolean =>
  event.code === 'KeyL' && event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;

export interface CommitResult {
  applied: boolean;
  value?: unknown;
}

export class PropertyList implements ICustomElementViewModel {
  @bindable properties: Property[] = [];
  @bindable owner: IControllerInfo | null = null;
  @bindable editable = false;
  @bindable copyable = true;
  @bindable setValue: ((name: string, value: unknown) => Promise<SetPropertyResult>) | null = null;
  @bindable loggable = false;
  @bindable logTarget: ConsoleLogTarget | null = null;
  @bindable logLabel = '';

  copiedProperty: Property | null = null;
  loggedProperty: Property | null = null;
  focusIndex = 0;

  private copiedTimer: ReturnType<typeof setTimeout> | null = null;
  private loggedTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly debugHost: SidebarDebugHost = resolve(SidebarDebugHost);
  private readonly announcer = resolve(IAnnouncer);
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
    return flattenProperties(this.properties).map((row) => ({ ...row, editable: this.canEdit(row.property) }));
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onWindowKeydown);
    if (this.loggedTimer) clearTimeout(this.loggedTimer);
    this.loggedTimer = null;
    if (this.copiedTimer) {
      clearTimeout(this.copiedTimer);
      this.copiedTimer = null;
    }
  }

  displayValue(value: unknown, type: string): string {
    if (type === 'function' && typeof value === 'string') {
      return value;
    }
    return formatValue(value);
  }

  typeClass(type: string | undefined): string {
    return typeClass(type);
  }

  canEdit(property: Property): boolean {
    return this.editable && (property.canEdit === true || EDITABLE_TYPES.has(property.type));
  }

  isCopied(property: Property): boolean {
    return this.copiedProperty === property;
  }

  editorText(property: Property): string {
    const value = property.value;
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    return String(value);
  }

  beginEdit(property: Property): void {
    if (!this.canEdit(property)) return;
    property.isEditing = true;
  }

  cancelEdit(property: Property, event?: Event): void {
    property.isEditing = false;
    applyHeldValue(property);
    if (!event) return;
    const index = this.rows.findIndex((row) => row.property === property);
    queueTask(() => this.host?.querySelectorAll<HTMLElement>('.property-row')[index]?.focus());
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
      this.beginEdit(row.property);
    } else {
      return;
    }
    event.preventDefault();
  }

  onEditorFocus(event: FocusEvent): void {
    (event.target as HTMLInputElement).select();
  }

  onEditorKeydown(event: KeyboardEvent, property: Property): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      this.commitEdit(property, (event.target as HTMLInputElement).value);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.cancelEdit(property, event);
    }
  }

  commitEdit(property: Property, rawValue: string, depth = 0): CommitResult {
    if (!property.isEditing) return { applied: false };
    property.isEditing = false;

    const converted = convertEditedValue(property.type, rawValue);
    if (!converted.applied) {
      applyHeldValue(property);
      return converted;
    }

    const previous = { value: property.value, type: property.type };
    property.heldValue = null;
    property.value = converted.value;
    property.type = converted.type;
    property.editError = null;

    const instanceId = this.owner?.instanceId;
    const setValue =
      this.setValue ??
      (instanceId && typeof this.debugHost.setPropertyById === 'function' ? (name: string, value: unknown) => this.debugHost.setPropertyById(instanceId, name, value) : null);
    if (setValue && depth === 0) {
      property.isPending = true;
      setValue(property.name, converted.value).then((result) => {
        property.isPending = false;
        if (isHookCallError(result)) {
          property.value = previous.value;
          property.type = previous.type;
          property.editError = `Couldn't set value: ${result.error}`;
        }
      });
    } else if (this.owner) {
      this.debugHost.updateValues(this.owner, property);
    }
    return { applied: true, value: converted.value };
  }

  toggleExpand(property: Property): void {
    if (!property.canExpand) return;

    if (property.isExpanded) {
      property.isExpanded = false;
      return;
    }
    if (property.expandedValue) {
      property.isExpanded = true;
      return;
    }
    if (property.debugId === undefined) return;

    this.debugHost.getExpandedValue(property.debugId).then((expanded) => {
      if (!expanded) return;
      property.expandedValue = expanded;
      property.isExpanded = true;
    });
  }

  async logRow(row: PropertyListRow, event?: Event): Promise<void> {
    event?.stopPropagation();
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
    this.loggedProperty = row.property;
    if (this.loggedTimer) clearTimeout(this.loggedTimer);
    this.loggedTimer = setTimeout(() => {
      this.loggedProperty = null;
      this.loggedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }

  async copyValue(property: Property, event?: Event): Promise<void> {
    event?.stopPropagation();
    try {
      await navigator.clipboard.writeText(formatForClipboard(property.value));
    } catch {
      return;
    }
    this.copiedProperty = property;
    if (this.copiedTimer) clearTimeout(this.copiedTimer);
    this.copiedTimer = setTimeout(() => {
      this.copiedProperty = null;
      this.copiedTimer = null;
    }, COPIED_FEEDBACK_MS);
  }
}

export function convertEditedValue(type: string, rawValue: string): CommitResult & { type: string } {
  switch (type) {
    case 'number': {
      const numeric = rawValue.trim() === '' ? NaN : Number(rawValue);
      return Number.isNaN(numeric) ? { applied: false, type } : { applied: true, value: numeric, type };
    }
    case 'bigint': {
      try {
        return { applied: true, value: BigInt(rawValue.trim()), type };
      } catch {
        return { applied: false, type };
      }
    }
    case 'boolean': {
      const lower = rawValue.trim().toLowerCase();
      if (lower !== 'true' && lower !== 'false') return { applied: false, type };
      return { applied: true, value: lower === 'true', type };
    }
    case 'null':
      return rawValue === '' || rawValue === 'null'
        ? { applied: true, value: null, type }
        : { applied: true, value: rawValue, type: 'string' };
    case 'undefined':
      return rawValue === '' || rawValue === 'undefined'
        ? { applied: true, value: undefined, type }
        : { applied: true, value: rawValue, type: 'string' };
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
  property.isPending = false;
  property.isChanged = true;
  const previous = changedTimers.get(property);
  if (previous) clearTimeout(previous);
  changedTimers.set(property, setTimeout(() => {
    property.isChanged = false;
    changedTimers.delete(property);
  }, CHANGED_MARK_MS));
}

function applyHeldValue(property: Property): void {
  if (!property.heldValue) return;
  const { value } = property.heldValue;
  property.heldValue = null;
  applyPushedValue(property, value);
}
