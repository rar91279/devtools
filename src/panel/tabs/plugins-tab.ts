import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { focusSelected, listboxMove } from '../listbox';
import { isHookCallError, type PluginActionResult, type PluginResult } from '../../shared/types';
import { pluginPackageVersion, versionTitle, type PackageVersions } from '../../shared/package-versions';

export interface PluginsShell {
  activeTab: string;
  settingsOpen?: boolean;
  pluginsTab: PluginsTab | null;
  hasI18n: boolean | null;
  hasValidation: boolean | null;
  status?: { version: number | null };
  showTab(id: string): void;
  onPluginsChanged(listener: () => void): () => void;
}

/** A plugin with its own panel tab: listed here as a link, never as a hook panel */
export type PluginRow = PluginResult & { tab?: string };

export interface PluginVersion { text: string; title: string | null }

const POLL_MS = 1000;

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
  packageVersions: PackageVersions = {};

  private shell: PluginsShell | null = null;
  private stop: (() => void) | null = null;
  private reads = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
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
    this.onTabShown(this.isActive);
  }

  detaching(): void {
    this.stop?.();
    this.onTabShown(false);
    if (this.shell?.pluginsTab === this) this.shell.pluginsTab = null;
  }

  onTabActive(): void {
    if (this.isActive) void this.load();
  }

  /** shown: the tab is active and DevTools shows the panel */
  onTabShown(shown: boolean): void {
    if (shown === !!this.pollTimer) return;
    if (this.pollTimer) clearInterval(this.pollTimer);
    this.pollTimer = shown ? setInterval(() => void this.readBuiltIn(), POLL_MS) : null;
    if (shown) void this.readBuiltIn();
  }

  /** A dialog opens outside the app's component tree and tells nobody, so a selected built-in panel is read again; an app's own plugin runs no code for it */
  private async readBuiltIn(): Promise<void> {
    const id = this.selectedPanel?.builtIn && this.selectedId;
    if (!id) return;
    const read = this.reads;
    const result = await this.debugHost.getPluginPanels(id);
    const row = !isHookCallError(result) && result.find((panel) => panel.id === id);
    if (!row || read !== this.reads) return;
    // an unchanged panel keeps its rows, and with them the focus
    if (JSON.stringify(row) !== JSON.stringify(this.panels.find((panel) => panel.id === id))) this.panels = this.panels.map((panel) => (panel.id === id ? row : panel));
  }

  readonly statusRefresh = { things: 'plugin data', run: this.refresh };

  readonly statusItems: string[] = [];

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

  /** The version the plugin reports, else its proven package version */
  get selectedVersion(): PluginVersion | null {
    const selected = this.selected;
    if (!selected) return null;
    if (selected.version) return { text: `${selected.version}, reported by the plugin`, title: null };
    const proven = pluginPackageVersion(this.packageVersions, selected.id, this.shell?.status?.version ?? null);
    return proven ? { text: `${proven.name} ${proven.version}`, title: proven.installed ? versionTitle(proven) : `From ${proven.url}` } : null;
  }

  get selectedPanel(): PluginRow | null {
    return this.selected?.tab ? null : this.selected;
  }

  openTab(id: string): void {
    this.shell?.showTab(id);
  }

  async load(): Promise<void> {
    const read = ++this.reads;
    const [result, versions] = await Promise.all([this.debugHost.getPluginPanels(), this.debugHost.getPackageVersions()]);
    if (read !== this.reads) return;
    this.packageVersions = versions;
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
    void this.readBuiltIn();
  }

  onListKeydown(event: KeyboardEvent): boolean {
    const id = listboxMove(event.key, this.rows.map((row) => row.id), this.selectedId);
    if (id === null) return true;
    this.select(id);
    focusSelected(this.list);
    return false;
  }
}
