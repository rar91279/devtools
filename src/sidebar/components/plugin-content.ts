import { bindable } from 'aurelia';
import type { PluginAction, PluginActionResult, PluginResult, Property } from '../../shared/types';
import { formatValue } from '../format';

interface SectionView {
  title: string;
  properties: Property[];
  columns: string[];
  cells: string[][];
}

const typeOf = (value: unknown): string => (value === null ? 'null' : Array.isArray(value) ? 'array' : typeof value);

/** Read-only rendering of one plugin result: rows, tables, actions and its error, slow and cut notes */
export class PluginContent {
  @bindable result: PluginResult | null = null;
  @bindable runAction: ((actionId: string, value?: string) => Promise<PluginActionResult>) | null = null;
  @bindable refresh: (() => void) | null = null;

  choices: Record<string, string> = {};
  actionError: string | null = null;
  busy = false;

  resultChanged(result?: PluginResult | null, previous?: PluginResult | null): void {
    if (result?.id !== previous?.id) this.actionError = null;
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
    return (this.result?.content?.sections ?? []).map((section) => ({
      title: section.title,
      properties: (section.rows ?? []).map((row) => ({ name: row.label, value: row.value, type: typeOf(row.value), title: row.hint })),
      columns: section.table?.columns ?? [],
      cells: (section.table?.rows ?? []).map((row) => row.map((cell) => formatValue(cell))),
    }));
  }

  get actions(): PluginAction[] {
    return this.result?.content?.actions ?? [];
  }

  async run(action: PluginAction): Promise<void> {
    if (!this.runAction || this.busy) return;
    this.busy = true;
    this.actionError = null;
    try {
      const outcome = await this.runAction(action.id, action.choices ? this.choices[action.id] : action.value);
      if ('error' in outcome) this.actionError = `Action failed: ${outcome.error}`;
    } finally {
      this.busy = false;
      this.refresh?.();
    }
  }
}
