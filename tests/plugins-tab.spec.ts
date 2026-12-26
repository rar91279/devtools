import { afterEach, describe, it, expect, jest, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { PluginsTab } from '@/panel/tabs/plugins-tab';
import { PluginContent } from '@/sidebar/components/plugin-content';
import { PropertyList } from '@/sidebar/components/property-list';
import { SplitPane } from '@/sidebar/components/split-pane';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { PluginResult } from '@/shared/types';
import { defineElement } from './helpers';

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
    getPackageVersions: mock(async () => versions),
    runPluginAction: mock(async () => ({ ok: true })),
    editPluginValue: mock(async () => ({ ok: true })),
  };
}

async function render(host = makeHost(), active = true, own: { hasI18n?: boolean; hasValidation?: boolean } = {}) {
  let pluginsListener: () => void = () => {};
  const shell = {
    activeTab: active ? 'plugins' : 'components', pluginsTab: null as PluginsTab | null, hasI18n: false, hasValidation: false, status: { version: 2 }, ...own,
    showTab: mock((id: string) => void id),
    onPluginsChanged: (fn: () => void) => ((pluginsListener = fn), () => {}),
  };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class { tab = TabElement; shell = shell; },
    [TabElement, ...deps, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
  );
  await fixture.startPromise;
  await settle();
  return Object.assign(fixture, { host, shell, fire: () => pluginsListener() });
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

  it('selects with the arrow keys', async () => {
    const { appHost, stop } = await render();
    options(appHost)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    expect(options(appHost)[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(options(appHost)[1]);
    await stop(true);
  });

  it('gives the status bar no count and a Refresh that pulls again, and keeps none in the toolbar', async () => {
    const { appHost, host, shell, stop } = await render();
    expect(appHost.querySelectorAll('.plugins-detail > .pane-toolbar button')).toHaveLength(0);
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

  it('edits a value of the selected plugin', async () => {
    const { shell, host, stop } = await render();
    await shell.pluginsTab!.editValue('items', 7);
    expect(host.editPluginValue).toHaveBeenCalledWith('au:dialog', 'items', 7);
    await stop(true);
  });

  it('shows a pull error with Retry', async () => {
    const host = makeHost();
    host.getPluginPanels.mockImplementation(async () => ({ error: 'DevTools hook not available' }) as never);
    const { appHost, stop } = await render(host);
    expect(text(appHost)).toContain('DevTools hook not available');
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

describe('PluginsTab rows for plugins with their own tab', () => {
  it('lists i18n and Validation after the panels', async () => {
    const host = makeHost([panel('cart', 'Cart'), panel('au:dialog', 'Dialogs', 200)]);
    const { appHost, shell, stop } = await render(host, true, { hasI18n: true, hasValidation: true });
    expect(options(appHost).map(text)).toEqual(['Cart', 'Dialogs built-in', 'i18n own tab', 'Validation own tab']);
    expect(shell.pluginsTab!.statusItems).toEqual([]);
    await stop(true);
  });

  it('Link to the i18n tab: says it has its own tab and opens it', async () => {
    const host = makeHost([panel('cart', 'Cart')]);
    const { appHost, shell, stop } = await render(host, true, { hasI18n: true });
    options(appHost)[1].click();
    await settle();
    const detail = appHost.querySelector('.plugins-detail')!;
    expect(detail.querySelector('plugin-content')).toBeNull();
    expect(text(detail.querySelector('.plugins-own-tab')!)).toBe('i18n has its own tab. Open i18n tab');
    const open = detail.querySelector<HTMLButtonElement>('.plugins-own-tab button')!;
    expect([open.className, open.dataset.icon]).toEqual(['text-btn', 'go-to']);
    open.click();
    expect(shell.showTab).toHaveBeenCalledWith('i18n');
    await stop(true);
  });

  it('shows the proven package version of a built-in row after its title, with the URL in the title', async () => {
    const url = 'https://unpkg.com/@aurelia/i18n@2.0.0-rc.2/dist/esm/index.mjs';
    const { appHost, stop } = await render(makeHost([], { '@aurelia/i18n': { version: '2.0.0-rc.2', url } }), true, { hasI18n: true, hasValidation: true });
    const header = () => appHost.querySelector('.plugins-detail > .pane-toolbar')!;
    expect(text(header())).toBe('i18n @aurelia/i18n 2.0.0-rc.2');
    expect(header().querySelector('.plugins-version')!.getAttribute('title')).toBe(`From ${url}`);
    options(appHost)[1].click();
    await settle();
    expect(text(header())).toBe('Validation');
    expect(header().querySelector('.plugins-version')).toBeNull();
    expect(options(appHost).map(text)).toEqual(['i18n own tab', 'Validation own tab']);
    await stop(true);
  });

  it('shows the version a plugin reports after its title', async () => {
    const { appHost, stop } = await render(makeHost([{ ...panel('cart', 'Cart'), version: '1.2.0' }]));
    const header = appHost.querySelector('.plugins-detail > .pane-toolbar')!;
    expect(text(header)).toBe('Cart 1.2.0, reported by the plugin');
    expect(header.querySelector('.plugins-version')!.hasAttribute('title')).toBe(false);
    expect(options(appHost).map(text)).toEqual(['Cart']);
    await stop(true);
  });

  it('Only i18n: the listbox holds only i18n, selected', async () => {
    const { appHost, shell, stop } = await render(makeHost([]), true, { hasI18n: true });
    expect(options(appHost).map(text)).toEqual(['i18n own tab']);
    expect(shell.pluginsTab!.statusItems).toEqual([]);
    expect(options(appHost)[0].getAttribute('aria-selected')).toBe('true');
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
});
