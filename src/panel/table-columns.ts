import { columnsPrefKey, parseColumnPrefs, readPref, writePref } from '../sidebar/preferences';

export interface ColumnSpec {
  id: string;
  label: string;
}

/** Widths and hidden columns of one panel table; the table container binds `style` and `hiddenClass`, so rows never re-render */
export class TableColumns {
  widths: Record<string, number>;
  hidden: Record<string, boolean>;

  constructor(readonly table: string, readonly main: string, readonly columns: ColumnSpec[]) {
    const saved = readPref(columnsPrefKey(table), parseColumnPrefs(columns.map((column) => column.id), main), { w: {}, h: [] });
    this.widths = saved.w;
    this.hidden = Object.fromEntries(saved.h.map((id) => [id, true]));
  }

  get style(): string {
    return Object.entries(this.savedWidths).map(([id, px]) => `--col-${id}: ${px}px`).join('; ');
  }

  get hiddenClass(): string {
    return this.hiddenIds.map((id) => `col-hidden-${id}`).join(' ');
  }

  labelOf(id: string): string {
    return this.columns.find((column) => column.id === id)?.label ?? id;
  }

  resize(id: string, px: number | null, done: boolean): void {
    const { [id]: _, ...rest } = this.widths;
    this.widths = px === null ? rest : { ...rest, [id]: Math.round(px) };
    if (done) this.save();
  }

  toggle(id: string): void {
    if (id === this.main) return;
    const { [id]: wasHidden, ...rest } = this.hidden;
    this.hidden = wasHidden ? rest : { ...rest, [id]: true };
    this.save();
  }

  reset(): void {
    this.widths = {};
    this.hidden = {};
    this.save();
  }

  private save(): void {
    writePref(columnsPrefKey(this.table), JSON.stringify({ w: this.savedWidths, h: this.hiddenIds }));
  }

  // template bindings on a missing key add it to the object with an undefined value
  private get savedWidths(): Record<string, number> {
    return Object.fromEntries(Object.entries(this.widths).filter(([, px]) => px !== undefined));
  }

  private get hiddenIds(): string[] {
    return Object.keys(this.hidden).filter((id) => this.hidden[id]);
  }
}
