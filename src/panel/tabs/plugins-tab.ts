import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { focusSelected, listboxMove } from '../listbox';
import { count } from '../status';
import { isHookCallError, type PluginActionResult, type PluginResult } from '../../shared/types';

export interface PluginsShell {
  activeTab: string;
  settingsOpen?: boolean;
  pluginsTab: PluginsTab | null;
  hasI18n: boolean | null;
  hasValidation: boolean | null;
  showTab(id: string): void;
  onPluginsChanged(listener: () => void): () => void;
}

/** A plugin with its own panel tab: listed here as a link, never as a hook panel */
export type PluginRow = PluginResult & { tab?: string };

const OWN_TABS: Array<{ id: string; tab: string; label: string; flag: 'hasI18n' | 'hasValidation' }> = [
  { id: 'au:i18n', tab: 'i18n', label: 'i18n', flag: 'hasI18n' },
  { id: 'au:validation', tab: 'validation', label: 'Validation', flag: 'hasValidation' },
];

/** Panels added by plugins and apps; pulled only while the tab is shown */
export class PluginsTab {
  panels: PluginResult[] = [];
  selectedId: string | null = null;
  error: string | null = null;
  list: HTMLElement | null = null;

  private shell: PluginsShell | null = null;
  private stop: (() => void) | null = null;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();
  readonly runAction = (actionId: string, value?: string): Promise<PluginActionResult> =>
    this.debugHost.runPluginAction(this.selectedId ?? '', actionId, value);
  readonly editValue = (editId: string, value: unknown): Promise<PluginActionResult> =>
    this.debugHost.editPluginValue(this.selectedId ?? '', editId, value);

  activate(shell: PluginsShell): void {
    this.shell = shell;
    shell.pluginsTab = this;
  }

  attaching(): void {
    this.stop = this.shell?.onPluginsChanged(() => {
      if (this.isActive) void this.load();
    }) ?? null;
    if (this.isActive) void this.load();
  }

  detaching(): void {
    this.stop?.();
    if (this.shell?.pluginsTab === this) this.shell.pluginsTab = null;
  }

  onTabActive(): void {
    if (this.isActive) void this.load();
  }

  readonly statusRefresh = { things: 'plugin data', run: this.refresh };

  get statusItems(): string[] {
    return this.panels.length ? [count(this.panels.length, 'panel')] : [];
  }

  private get isActive(): boolean {
    return this.shell?.activeTab === 'plugins' && !this.shell.settingsOpen;
  }

  get rows(): PluginRow[] {
    const shell = this.shell;
    const links = OWN_TABS.filter((own) => shell?.[own.flag]);
    return [...this.panels, ...links.map(({ id, tab, label }): PluginRow => ({ id, tab, label, order: 0, builtIn: false }))];
  }

  get selected(): PluginRow | null {
    return this.rows.find((row) => row.id === this.selectedId) ?? null;
  }

  get selectedPanel(): PluginRow | null {
    return this.selected?.tab ? null : this.selected;
  }

  openTab(id: string): void {
    this.shell?.showTab(id);
  }

  async load(): Promise<void> {
    const result = await this.debugHost.getPluginPanels();
    if (isHookCallError(result)) {
      this.error = result.error;
      return;
    }
    this.error = null;
    this.panels = result;
    const rows = this.rows;
    if (!rows.some((row) => row.id === this.selectedId)) this.selectedId = rows[0]?.id ?? null;
  }

  select(id: string): void {
    this.selectedId = id;
  }

  onListKeydown(event: KeyboardEvent): boolean {
    const id = listboxMove(event.key, this.rows.map((row) => row.id), this.selectedId);
    if (id === null) return true;
    this.selectedId = id;
    focusSelected(this.list);
    return false;
  }
}
