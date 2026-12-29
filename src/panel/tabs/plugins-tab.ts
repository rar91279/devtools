import { resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { detailKeydown, focusRow, listKeydown } from '../../sidebar/list-keys';
import { isHookCallError, type ComponentNode, type PluginActionResult, type PluginResult } from '../../shared/types';
import { frameKey } from '../../shared/frame-key';
import { pluginPackageVersion, versionTitle, type PackageVersions } from '../../shared/package-versions';

export interface PluginsShell {
  activeTab: string;
  settingsOpen?: boolean;
  pluginsTab: PluginsTab | null;
  status?: { version: number | null };
  onPluginsChanged(listener: () => void): () => void;
  onTreeChanged(listener: () => void): () => void;
  selectComponent(componentId: string): void;
}

export interface PluginVersion { text: string; title: string | null }

const POLL_MS = 1000;
const DIALOGS = 'au:dialog';

const dialogsIn = (nodes: ComponentNode[]): ComponentNode[] => nodes.flatMap((node) => [...(node.dialog ? [node] : []), ...dialogsIn(node.children)]);

/** Panels added by plugins and apps; pulled only while the tab is shown */
export class PluginsTab {
  panels: PluginResult[] = [];
  selectedId: string | null = null;
  error: string | null = null;
  list: HTMLElement | null = null;
  detail: HTMLElement | null = null;
  packageVersions: PackageVersions = {};
  /** The tree's component of each row of Dialogs; both follow the order of the dialog service */
  dialogIds: Array<string | null> = [];

  private shell: PluginsShell | null = null;
  private stops: Array<() => void> = [];
  private reads = 0;
  private treeReads = 0;
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();
  readonly runAction = (actionId: string, value?: string): Promise<PluginActionResult> =>
    this.debugHost.runPluginAction(this.selectedId ?? '', actionId, value);
  readonly editValue = (editId: string, value: unknown): Promise<PluginActionResult> =>
    this.debugHost.editPluginValue(this.selectedId ?? '', editId, value);

  readonly selectComponent = (componentId: string): void => this.shell?.selectComponent(componentId);

  activate(shell: PluginsShell): void {
    this.shell = shell;
    shell.pluginsTab = this;
  }

  attaching(): void {
    if (this.shell) {
      this.stops = [
        this.shell.onPluginsChanged(() => {
          if (this.isActive) void this.load();
        }),
        this.shell.onTreeChanged(() => {
          if (this.isActive) void this.readDialogs();
        }),
      ];
    }
    if (this.isActive) void this.load();
    this.onTabShown(this.isActive);
  }

  detaching(): void {
    this.stops.splice(0).forEach((stop) => stop());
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
    this.error = null;
    // an unchanged panel keeps its rows, and with them the focus
    if (JSON.stringify(row) === JSON.stringify(this.panels.find((panel) => panel.id === id))) return;
    this.panels = this.panels.map((panel) => (panel.id === id ? row : panel));
    await this.readDialogs();
  }

  private async readDialogs(): Promise<void> {
    const names = this.selectedId === DIALOGS ? (this.selectedPanel?.content?.sections[0]?.table?.rows ?? []).map(([name]) => name) : [];
    if (names.length !== this.dialogIds.length) this.dialogIds = [];
    const read = ++this.treeReads;
    const tree = names.length ? await this.debugHost.getComponentTreeV2() : null;
    if (read !== this.treeReads) return;
    const open = tree && !isHookCallError(tree) ? dialogsIn(tree.apps) : [];
    // an Aurelia 1 dialog that has only a view is no component, so its row has none in the tree
    const next = names.map((name) => (open[0]?.name === name ? frameKey(open.shift()!.componentId, this.debugHost.frameURL) : null));
    if (JSON.stringify(next) !== JSON.stringify(this.dialogIds)) this.dialogIds = next;
  }

  readonly statusRefresh = { things: 'plugin data', run: this.refresh };

  readonly statusItems: string[] = [];

  private get isActive(): boolean {
    return this.shell?.activeTab === 'plugins' && !this.shell.settingsOpen;
  }

  get selectedPanel(): PluginResult | null {
    return this.panels.find((panel) => panel.id === this.selectedId) ?? null;
  }

  /** The version the plugin reports, else its proven package version */
  get selectedVersion(): PluginVersion | null {
    const selected = this.selectedPanel;
    if (!selected) return null;
    if (selected.version) return { text: `${selected.version}, reported by the plugin`, title: null };
    const proven = pluginPackageVersion(this.packageVersions, selected.id, this.shell?.status?.version ?? null);
    return proven ? { text: `${proven.name} ${proven.version}`, title: proven.installed ? versionTitle(proven) : `From ${proven.url}` } : null;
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
    if (!this.selectedPanel) this.selectedId = result[0]?.id ?? null;
    await this.readDialogs();
  }

  select(id: string): void {
    this.selectedId = id;
    void this.readDialogs();
    void this.readBuiltIn();
  }

  onListKeydown(event: KeyboardEvent): boolean {
    const { panels } = this;
    return listKeydown(event, {
      count: panels.length,
      at: panels.findIndex((panel) => panel.id === this.selectedId),
      select: (index) => {
        this.select(panels[index].id);
        focusRow(this.list, index);
      },
      detail: () => this.detail,
    });
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => focusRow(this.list));
  }
}
