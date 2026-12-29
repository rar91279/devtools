import { afterEach, describe, it, expect, jest, mock } from 'bun:test';
import { readFileSync } from 'node:fs';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { createPlugins } from '@/hook/plugins';
import { createStream } from '@/hook/stream';
import { PluginsTab } from '@/panel/tabs/plugins-tab';
import { PluginContent } from '@/sidebar/components/plugin-content';
import { PropertyList } from '@/sidebar/components/property-list';
import { SplitPane } from '@/sidebar/components/split-pane';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { PluginResult } from '@/shared/types';
import { defineElement, enterAndLeave } from './helpers';

const TabElement = await defineElement('plugins-tab', PluginsTab, 'src/panel/tabs/plugins-tab.html');
const deps = [
  await defineElement('plugin-content', PluginContent, 'src/sidebar/components/plugin-content.html'),
  await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  await defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
];

const panel = (id: string, label: string, order = 0): PluginResult => ({
  id, label, order, builtIn: id.startsWith('au:'),
  content: { sections: [{ title: label, rows: [{ label: 'Id', value: id }] }], actions: [{ id: 'go', label: `Go ${label}` }] },
});

function makeHost(panels: PluginResult[] = [panel('au:dialog', 'Dialogs', 100), panel('cart', 'Cart')], versions: Record<string, { version: string; url: string }> = {}) {
  return {
    getPluginPanels: mock(async (id?: string) => panels.filter((p) => !id || p.id === id)),
    getComponentTreeV2: mock(async () => ({ version: 2, generatedAt: 0, apps: [] as any[] })),
    frameURL: null as string | null,
    getPackageVersions: mock(async () => versions),
    runPluginAction: mock(async () => ({ ok: true })),
    editPluginValue: mock(async () => ({ ok: true })),
  };
}

async function render(host = makeHost(), active = true) {
  let pluginsListener: () => void = () => {};
  let treeListener: () => void = () => {};
  const shell = {
    activeTab: active ? 'plugins' : 'components', pluginsTab: null as PluginsTab | null, status: { version: 2 },
    onPluginsChanged: (fn: () => void) => ((pluginsListener = fn), () => {}),
    onTreeChanged: (fn: () => void) => ((treeListener = fn), () => {}),
    selectComponent: mock((_id: string) => {}),
  };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class { tab = TabElement; shell = shell; },
    [TabElement, ...deps, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
  );
  await fixture.startPromise;
  await settle();
  return Object.assign(fixture, { host, shell, fire: () => pluginsListener(), treeChanged: () => treeListener() });
}

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

const options = (root: Element) => [...root.querySelectorAll('[role="listbox"][aria-label="Plugin panels"] [role="option"]')] as HTMLElement[];
const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();

describe('PluginsTab', () => {
  it('lists the panels in the order given and shows the first', async () => {
    const { appHost, stop } = await render();
    expect(options(appHost).map(text)).toEqual(['Dialogs built-in', 'Cart']);
    expect(options(appHost)[0].getAttribute('aria-selected')).toBe('true');
    expect(text(appHost.querySelector('.plugins-detail')!)).toContain('Go Dialogs');
    await stop(true);
  });

  it('does not pull while the tab is hidden, and pulls when it becomes active', async () => {
    const host = makeHost();
    const { shell, fire, stop } = await render(host, false);
    fire();
    await settle();
    expect(host.getPluginPanels).not.toHaveBeenCalled();
    shell.activeTab = 'plugins';
    shell.pluginsTab!.onTabActive();
    await settle();
    expect(host.getPluginPanels).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('shows the new data within a second when a plugin registers again, as the guide says', async () => {
    const guide = readFileSync('docs/antora/modules/ROOT/pages/plugins.adoc', 'utf8').replace(/\s+/g, ' ');
    expect(guide).toContain('Your data changed? Dispatch `aurelia-devtools-plugin-register` again with the same id. An open panel is read again within a second.');
    const target = new EventTarget();
    let fire = () => {};
    const stream = createStream({ post: () => fire(), now: () => 1, setTimeout, clearTimeout });
    stream.setStreaming(true);
    const plugins = createPlugins({ target, emit: (ids) => stream.emit('plugins-changed', { ids }), now: () => 0, sanitize: (value) => value, context: () => null, builtIns: () => [], recordTimeline: () => {} });
    let items = 1;
    const register = () => target.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', {
      detail: { id: 'cart', label: 'Cart', api: 2, panel: () => ({ sections: [{ title: 'Cart', rows: [{ label: 'Items', value: items }] }] }) },
    }));
    register();
    const host = makeHost();
    host.getPluginPanels.mockImplementation(async (id?: string) => plugins.panels(id));
    const tab = await render(host);
    fire = tab.fire;
    const shown = () => text(tab.appHost.querySelector('.plugins-detail property-list')!);
    expect(shown()).toContain('1');
    items = 27;
    const start = performance.now();
    register();
    while (!shown().includes('27') && performance.now() - start < 1000) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      await settle();
    }
    expect(shown()).toContain('27');
    stream.setStreaming(false);
    await tab.stop(true);
  });

  it('selects with the arrow keys', async () => {
    const { appHost, stop } = await render();
    options(appHost)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    expect(options(appHost)[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(options(appHost)[1]);
    await stop(true);
  });

  it('goes into the detail with Enter and back with Esc', async () => {
    const { appHost, stop } = await render();
    expect(await enterAndLeave(options(appHost)[0], appHost.querySelector('.plugins-detail')!)).toEqual([true, true]);
    await stop(true);
  });

  it('gives the status bar no count and a Refresh that pulls again, and keeps none in the toolbar', async () => {
    const { appHost, host, shell, stop } = await render();
    expect(appHost.querySelectorAll('.plugins-detail .detail-bar button')).toHaveLength(0);
    expect(shell.pluginsTab!.statusItems).toEqual([]);
    expect(shell.pluginsTab!.statusRefresh.things).toBe('plugin data');
    void shell.pluginsTab!.statusRefresh.run();
    await settle();
    expect(host.getPluginPanels).toHaveBeenCalledTimes(2);
    await stop(true);
  });

  it('runs a panel action for the selected plugin and pulls again', async () => {
    const { appHost, host, stop } = await render();
    appHost.querySelector<HTMLButtonElement>('.plugin-actions button')!.click();
    await settle();
    expect(host.runPluginAction).toHaveBeenCalledWith('au:dialog', 'go', undefined);
    expect(host.getPluginPanels).toHaveBeenCalledTimes(2);
    await stop(true);
  });

  describe('names of open dialogs', () => {
    const dialogs = (...names: string[]): PluginResult => ({ id: 'au:dialog', label: 'Dialogs', order: 100, builtIn: true, content: { sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'State'], rows: names.map((name) => [name, 'modal']) } }] } });
    const node = (componentId: string, name: string, dialog?: true, children: any[] = []) => ({ componentId, name, dialog, children });
    const links = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('.plugin-table td button')];

    it('are links that select the tree rows, the n-th name the n-th dialog row', async () => {
      const host = makeHost([dialogs('edit-user', 'edit-user')]);
      host.getComponentTreeV2.mockResolvedValue({ version: 2, generatedAt: 0, apps: [node('aui-1', 'app', undefined, [node('aui-2', 'edit-user'), node('aui-3', 'edit-user', true), node('aui-4', 'edit-user', true)])] });
      const { appHost, shell, stop } = await render(host);
      expect(links(appHost).map((el) => [text(el), el.title])).toEqual([['edit-user', 'Select edit-user in Components'], ['edit-user', 'Select edit-user in Components']]);
      links(appHost)[1].click();
      expect(shell.selectComponent.mock.calls).toEqual([['aui-4']]);
      await stop(true);
    });

    it('name the frame the panel inspects', async () => {
      const host = makeHost([dialogs('edit-user')]);
      host.frameURL = 'http://localhost/frame.html';
      host.getComponentTreeV2.mockResolvedValue({ version: 2, generatedAt: 0, apps: [node('aui-3', 'edit-user', true)] });
      const { appHost, shell, stop } = await render(host);
      links(appHost)[0].click();
      expect(shell.selectComponent.mock.calls).toEqual([['aui-3@http://localhost/frame.html']]);
      await stop(true);
    });

    it('are text while the tree does not hold the dialog, and links after a tree change', async () => {
      const host = makeHost([dialogs('views/only.html', 'edit-user')]);
      const { appHost, treeChanged, stop } = await render(host);
      expect(links(appHost)).toHaveLength(0);
      expect([...appHost.querySelectorAll('.plugin-table td')].map(text)).toEqual(['views/only.html', 'modal', 'edit-user', 'modal']);
      host.getComponentTreeV2.mockResolvedValue({ version: 1, generatedAt: 0, apps: [node('aui-3', 'edit-user', true)] });
      treeChanged();
      await settle();
      expect(links(appHost).map(text)).toEqual(['edit-user']);
      await stop(true);
    });

    it('read no tree while no dialog is open or another panel is shown', async () => {
      const host = makeHost();
      const { appHost, treeChanged, stop } = await render(host);
      options(appHost)[1].click();
      treeChanged();
      await settle();
      expect(host.getComponentTreeV2).not.toHaveBeenCalled();
      await stop(true);
    });
  });

  it('edits a value of the selected plugin', async () => {
    const { shell, host, stop } = await render();
    await shell.pluginsTab!.editValue('items', 7);
    expect(host.editPluginValue).toHaveBeenCalledWith('au:dialog', 'items', 7);
    await stop(true);
  });

  it('shows a pull error with Retry', async () => {
    const host = makeHost();
    host.getPluginPanels.mockImplementation(async () => ({ error: 'The page did not answer. Reload the page.' }) as never);
    const { appHost, stop } = await render(host);
    expect(text(appHost)).toContain('The page did not answer. Reload the page.');
    await stop(true);
  });
});

describe('PluginsTab with no plugin panels', () => {
  it('shows no register example: the panel leaves the tab out instead', async () => {
    const { appHost, stop } = await render(makeHost([]));
    expect(appHost.querySelector('pre')).toBeNull();
    expect(text(appHost)).not.toContain('aurelia-devtools-plugin-register');
    await stop(true);
  });

  it('shows nothing before the first answer', async () => {
    let answer!: (panels: PluginResult[]) => void;
    const host = makeHost([]);
    host.getPluginPanels.mockImplementation(() => new Promise((res) => (answer = res)));
    const { appHost, stop } = await render(host);
    expect(appHost.querySelector('.plugins-empty')).toBeNull();
    answer([panel('cart', 'Cart')]);
    await settle();
    expect(options(appHost).map(text)).toEqual(['Cart']);
    await stop(true);
  });
});

describe('PluginsTab versions', () => {
  it('shows the proven package version of Dialogs after its title, with the URL in the title', async () => {
    const url = 'https://unpkg.com/@aurelia/dialog@2.0.0-rc.2/dist/esm/index.mjs';
    const { appHost, stop } = await render(makeHost(undefined, { '@aurelia/dialog': { version: '2.0.0-rc.2', url } }));
    const header = appHost.querySelector('.plugins-detail .detail-bar')!;
    expect(text(header)).toBe('Dialogs @aurelia/dialog 2.0.0-rc.2');
    expect(header.querySelector('.detail-state')!.getAttribute('title')).toBe(`From ${url}`);
    options(appHost)[1].click();
    await settle();
    expect(text(header)).toBe('Cart');
    expect(header.querySelector('.detail-state')).toBeNull();
    await stop(true);
  });

  it('shows the version a plugin reports after its title', async () => {
    const { appHost, stop } = await render(makeHost([{ ...panel('cart', 'Cart'), version: '1.2.0' }]));
    const header = appHost.querySelector('.plugins-detail .detail-bar')!;
    expect(text(header)).toBe('Cart 1.2.0, reported by the plugin');
    expect(header.querySelector('.detail-state')!.getAttribute('title')).toBe('1.2.0, reported by the plugin');
    expect(options(appHost).map(text)).toEqual(['Cart']);
    await stop(true);
  });
});

describe('PluginsTab follows a built-in panel', () => {
  afterEach(() => jest.useRealTimers());

  const dialogs = (summary: string): PluginResult => ({ id: 'au:dialog', label: 'Dialogs', order: 101, builtIn: true, content: { summary, sections: [] } });
  const reads = (host: ReturnType<typeof makeHost>) => host.getPluginPanels.mock.calls.map(([id]) => id);

  it('shows a dialog the page opens without Refresh, and reads only that panel', async () => {
    jest.useFakeTimers();
    const panels = [dialogs('No dialog is open.'), panel('cart', 'Cart')];
    const { host, appHost, shell, stop } = await render(makeHost(panels));
    const same = shell.pluginsTab!.panels;
    jest.advanceTimersByTime(1000);
    await settle();
    expect(shell.pluginsTab!.panels === same).toBe(true);
    panels[0] = dialogs('One dialog');
    jest.advanceTimersByTime(1000);
    await settle();
    expect(text(appHost.querySelector('.plugin-summary')!)).toBe('One dialog');
    expect(reads(host)).toEqual([undefined, 'au:dialog', 'au:dialog']);
    await stop(true);
  });

  it('asks an app plugin nothing by itself, and reads the built-in panel when it is selected', async () => {
    jest.useFakeTimers();
    const { host, appHost, shell, stop } = await render(makeHost([panel('cart', 'Cart'), dialogs('No dialog is open.')]));
    jest.advanceTimersByTime(3000);
    await settle();
    expect(reads(host)).toEqual([undefined]);
    options(appHost)[1].click();
    await settle();
    expect(reads(host)).toEqual([undefined, 'au:dialog']);
    await stop(true);
  });

  it('asks nothing while the panel is hidden, and at once when it is shown again', async () => {
    jest.useFakeTimers();
    const { host, shell, stop } = await render(makeHost([dialogs('No dialog is open.')]));
    shell.pluginsTab!.onTabShown(false);
    jest.advanceTimersByTime(5000);
    await settle();
    expect(reads(host)).toEqual([undefined]);
    shell.pluginsTab!.onTabShown(true);
    await settle();
    expect(reads(host)).toEqual([undefined, 'au:dialog']);
    await stop(true);
    jest.advanceTimersByTime(5000);
    expect(host.getPluginPanels).toHaveBeenCalledTimes(2);
  });

  it('drops a slow answer that a full read has overtaken', async () => {
    const host = makeHost([dialogs('No dialog is open.')]);
    const { shell, stop } = await render(host);
    let answer: (rows: PluginResult[]) => void = () => {};
    host.getPluginPanels.mockImplementationOnce(() => new Promise((done) => (answer = done)));
    shell.pluginsTab!.select('au:dialog');
    await shell.pluginsTab!.refresh();
    answer([dialogs('old')]);
    await settle();
    expect(shell.pluginsTab!.panels[0].content!.summary).toBe('No dialog is open.');
    await stop(true);
  });

  it('a good read of the open panel clears an old error, also with unchanged rows', async () => {
    const { host, shell, stop } = await render();
    host.getPluginPanels.mockResolvedValueOnce({ error: 'has no execution context' } as any);
    await shell.pluginsTab!.refresh();
    expect(shell.pluginsTab!.error).toBe('has no execution context');
    shell.pluginsTab!.select('au:dialog');
    await settle();
    expect(shell.pluginsTab!.error).toBeNull();
    await stop(true);
  });
});
