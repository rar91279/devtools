import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { PLUGIN_DOCS_URL, PluginsTab } from '@/panel/tabs/plugins-tab';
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

function makeHost(panels: PluginResult[] = [panel('au:i18n', 'i18n', 100), panel('cart', 'Cart')]) {
  return {
    getPluginPanels: mock(async () => panels),
    runPluginAction: mock(async () => ({ ok: true })),
  };
}

async function render(host = makeHost(), active = true) {
  let pluginsListener: () => void = () => {};
  const shell = { activeTab: active ? 'plugins' : 'components', pluginsTab: null as PluginsTab | null, onPluginsChanged: (fn: () => void) => ((pluginsListener = fn), () => {}) };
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
    const { appHost, tearDown } = await render();
    expect(options(appHost).map(text)).toEqual(['i18n built-in', 'Cart']);
    expect(options(appHost)[0].getAttribute('aria-selected')).toBe('true');
    expect(text(appHost.querySelector('.plugins-detail')!)).toContain('Go i18n');
    await tearDown();
  });

  it('does not pull while the tab is hidden, and pulls when it becomes active', async () => {
    const host = makeHost();
    const { shell, fire, tearDown } = await render(host, false);
    fire();
    await settle();
    expect(host.getPluginPanels).not.toHaveBeenCalled();
    shell.activeTab = 'plugins';
    shell.pluginsTab!.onTabActive();
    await settle();
    expect(host.getPluginPanels).toHaveBeenCalledTimes(1);
    await tearDown();
  });

  it('selects with the arrow keys', async () => {
    const { appHost, tearDown } = await render();
    options(appHost)[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    expect(options(appHost)[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(options(appHost)[1]);
    await tearDown();
  });

  it('ends the toolbar with the shared Refresh button and pulls again on click', async () => {
    const { appHost, host, tearDown } = await render();
    const buttons = [...appHost.querySelectorAll<HTMLButtonElement>('.plugins-detail > .pane-toolbar button')];
    const refresh = buttons.at(-1)!;
    expect(refresh.getAttribute('aria-label')).toBe('Refresh plugin data');
    expect(refresh.getAttribute('title')).toBe('Reload plugin data from the page');
    refresh.click();
    await settle();
    expect(host.getPluginPanels).toHaveBeenCalledTimes(2);
    await tearDown();
  });

  it('runs a panel action for the selected plugin and pulls again', async () => {
    const { appHost, host, tearDown } = await render();
    appHost.querySelector<HTMLButtonElement>('.plugin-actions button')!.click();
    await settle();
    expect(host.runPluginAction).toHaveBeenCalledWith('au:i18n', 'go', undefined);
    expect(host.getPluginPanels).toHaveBeenCalledTimes(2);
    await tearDown();
  });

  it('shows a pull error with Retry', async () => {
    const host = makeHost();
    host.getPluginPanels.mockImplementation(async () => ({ error: 'DevTools hook not available' }) as never);
    const { appHost, tearDown } = await render(host);
    expect(text(appHost)).toContain('DevTools hook not available');
    await tearDown();
  });
});

describe('PluginsTab with no plugin panels', () => {
  it('explains plugin panels and how to register one', async () => {
    const { appHost, tearDown } = await render(makeHost([]));
    const empty = appHost.querySelector('.plugins-empty')!;
    expect(empty.querySelector('.notice-title')!.textContent).toBe('No plugin panels on this page');
    expect(text(empty)).toContain('Plugin panels show state from Aurelia plugins and from the app itself');
    expect(empty.querySelector('pre')!.textContent).toContain("window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register'");
    const link = empty.querySelector('a')!;
    expect(link.textContent).toBe('Plugin API documentation');
    expect(link.getAttribute('href')).toBe(PLUGIN_DOCS_URL);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(appHost.querySelector('[role="listbox"]')).toBeNull();
    await tearDown();
  });

  it('shows nothing before the first answer', async () => {
    let answer!: (panels: PluginResult[]) => void;
    const host = makeHost([]);
    host.getPluginPanels.mockImplementation(() => new Promise((res) => (answer = res)));
    const { appHost, tearDown } = await render(host);
    expect(appHost.querySelector('.plugins-empty')).toBeNull();
    answer([panel('cart', 'Cart')]);
    await settle();
    expect(options(appHost).map(text)).toEqual(['Cart']);
    await tearDown();
  });
});
