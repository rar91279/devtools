import { queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { isHookCallError, type PluginActionResult, type PluginResult } from '../../shared/types';

export interface PluginsShell {
  activeTab: string;
  settingsOpen?: boolean;
  pluginsTab: PluginsTab | null;
  onPluginsChanged(listener: () => void): () => void;
}

export const PLUGIN_DOCS_URL = 'https://github.com/aurelia/devtools/blob/main/docs/user-guide.md#plugin-api-experimental';
export const REGISTER_SNIPPET = `window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', {
  detail: {
    api: 2,
    id: 'cart',
    label: 'Cart',
    panel: () => ({ sections: [{ title: 'Cart', rows: [{ label: 'Items', value: cart.items.length }] }] }),
  },
}));`;

const MOVES: Record<string, (at: number, last: number) => number> = {
  ArrowDown: (at, last) => Math.min(last, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_at, last) => last,
};

/** Panels added by plugins and apps; pulled only while the tab is shown */
export class PluginsTab {
  panels: PluginResult[] = [];
  selectedId: string | null = null;
  error: string | null = null;
  loaded = false;
  readonly docsUrl = PLUGIN_DOCS_URL;
  readonly snippet = REGISTER_SNIPPET;
  list: HTMLElement | null = null;

  private shell: PluginsShell | null = null;
  private stop: (() => void) | null = null;
  private readonly debugHost = resolve(IDebugHost);

  readonly refresh = (): Promise<void> => this.load();
  readonly runAction = (actionId: string, value?: string): Promise<PluginActionResult> =>
    this.debugHost.runPluginAction(this.selectedId ?? '', actionId, value);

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

  private get isActive(): boolean {
    return this.shell?.activeTab === 'plugins' && !this.shell.settingsOpen;
  }

  get isEmpty(): boolean {
    return this.loaded && !this.error && !this.panels.length;
  }

  get selected(): PluginResult | null {
    return this.panels.find((panel) => panel.id === this.selectedId) ?? null;
  }

  async load(): Promise<void> {
    const result = await this.debugHost.getPluginPanels();
    if (isHookCallError(result)) {
      this.error = result.error;
      return;
    }
    this.error = null;
    this.loaded = true;
    this.panels = result;
    if (!result.some((panel) => panel.id === this.selectedId)) this.selectedId = result[0]?.id ?? null;
  }

  select(id: string): void {
    this.selectedId = id;
  }

  onListKeydown(event: KeyboardEvent): boolean {
    const move = MOVES[event.key];
    if (!move || !this.panels.length) return true;
    const at = this.panels.findIndex((panel) => panel.id === this.selectedId);
    this.selectedId = this.panels[move(at, this.panels.length - 1)].id;
    queueTask(() => this.list?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus());
    return false;
  }
}
