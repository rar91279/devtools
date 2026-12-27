import { bindable } from 'aurelia';
import type { PluginAction, PluginActionResult, PluginResult, PluginSection, Property, SetPropertyResult } from '../../shared/types';
import { formatValue } from '../format';
import { couldNot } from '../../shared/sentences';

interface SectionView {
  title: string;
  properties: Property[];
  editable: boolean;
  setValue: (label: string, value: unknown) => Promise<SetPropertyResult>;
  columns: string[];
  rows: Array<Array<{ text: string; componentId: string | null }>>;
}

const typeOf = (value: unknown): string => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

/** One plugin result: rows (editable when the plugin marks them), tables, actions and its error, slow and cut notes */
export class PluginContent {
  @bindable result: PluginResult | null = null;
  @bindable runAction: ((actionId: string, value?: string) => Promise<PluginActionResult>) | null = null;
  @bindable refresh: (() => void) | null = null;
  @bindable editValue: ((editId: string, value: unknown) => Promise<PluginActionResult>) | null = null;
  @bindable editable = true;
  /** Component id per table row; its first cell is then a link that selects it */
  @bindable rowComponents: Array<string | null> = [];
  @bindable selectComponent: ((componentId: string) => void) | null = null;

  choices: Record<string, string> = {};
  actionError: string | null = null;
  editError: string | null = null;
  busy = false;

  resultChanged(result?: PluginResult | null, previous?: PluginResult | null): void {
    if (result?.id !== previous?.id) this.actionError = this.editError = null;
    const choices: Record<string, string> = {};
    for (const action of this.actions) {
      if (action.choices) choices[action.id] = this.choices[action.id] && action.choices.includes(this.choices[action.id]) ? this.choices[action.id] : (action.value ?? action.choices[0] ?? '');
    }
    this.choices = choices;
  }

  binding(): void {
    this.resultChanged();
  }

  get errorText(): string | null {
    return this.result?.error ? `${this.result.label} failed: ${this.result.error}` : null;
  }

  get isEmpty(): boolean {
    return !!this.result && !this.result.error && !this.result.content;
  }

  get sections(): SectionView[] {
    const canEdit = this.editable && !!this.editValue;
    return (this.result?.content?.sections ?? []).map((section) => ({
      title: section.title === this.result?.label ? '' : section.title,
      properties: (section.rows ?? []).map((row) => ({ name: row.label, value: row.value, type: typeOf(row.value), title: row.hint, ...(row.edit ? {} : { canEdit: false }) })),
      editable: canEdit && !!section.rows?.some((row) => row.edit),
      setValue: (label: string, value: unknown) => this.setValue(section, label, value),
      columns: section.table?.columns ?? [],
      rows: (section.table?.rows ?? []).map((row, index) => row.map((cell, column) => ({ text: typeof cell === 'string' ? cell : formatValue(cell), componentId: column ? null : (this.rowComponents[index] ?? null) }))),
    }));
  }

  get actions(): PluginAction[] {
    return this.result?.content?.actions ?? [];
  }

  // Rows are matched by label: two editable rows with the same label in one section edit the first
  private async setValue(section: PluginSection, label: string, value: unknown): Promise<SetPropertyResult> {
    const editId = section.rows?.find((row) => row.label === label)?.edit;
    if (!editId || !this.editValue) return { ok: true };
    this.editError = null;
    try {
      const outcome = await this.editValue(editId, value);
      if ('error' in outcome) this.editError = couldNot(`set ${label}`, outcome.error);
    } finally {
      this.refresh?.();
    }
    return { ok: true };
  }

  async run(action: PluginAction): Promise<void> {
    if (!this.runAction || this.busy) return;
    this.busy = true;
    this.actionError = null;
    try {
      const outcome = await this.runAction(action.id, action.choices ? this.choices[action.id] : action.value);
      if ('error' in outcome) this.actionError = couldNot('run the action', outcome.error);
    } finally {
      this.busy = false;
      this.refresh?.();
    }
  }
}
