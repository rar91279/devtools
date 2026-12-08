import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ResourcesTab, PREF_RESOURCES_FRAMEWORK, TREE_COALESCE_MS, FILTER_DEBOUNCE_MS } from '@/panel/tabs/resources-tab';
import { PANEL_TABS } from '@/panel/panel-app';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { ResourceRow } from '@/shared/types';

const row = (kind: ResourceRow['kind'], name: string, extra: Partial<ResourceRow> = {}): ResourceRow => ({
  key: `${kind}:${name}@root:0`,
  kind,
  name,
  aliases: [],
  framework: false,
  className: name,
  containerId: 'root:0',
  containerLabel: 'Root container',
  ...extra,
});
// The hook sorts by kind, then name
const ROWS: ResourceRow[] = [
  row('element', 'au-compose', { rendered: 0, framework: true }),
  row('element', 'local-badge', { rendered: 0, containerId: 'aui-4', containerLabel: 'user-detail', localTo: { componentId: 'aui-4', name: 'user-detail' }, key: 'element:local-badge@aui-4' }),
  row('element', 'user-card', { rendered: 2, className: 'UserCard', aliases: ['person-card'] }),
  row('attribute', 'highlight', { rendered: 1 }),
  row('attribute', 'if', { rendered: 3, framework: true, templateController: true }),
  row('attribute', 'repeat', { rendered: 1, framework: true, templateController: true }),
  row('value-converter', 'money'),
  row('binding-behavior', 'debounce', { framework: true }),
];

function makeHost() {
  return {
    listResources: mock(async (): Promise<unknown> => ({ rows: ROWS, version: 2 })),
    openResourceSource: mock(async (_key: string): Promise<unknown> => true),
  };
}

function makeShell() {
  let listener: (() => void) | null = null;
  return {
    activeTab: 'resources',
    settingsOpen: false,
    resourcesTab: null as ResourcesTab | null,
    onTreeChanged: mock((fn: () => void) => {
      listener = fn;
      return mock();
    }),
    treeChanged: () => listener?.(),
    showContainer: mock(async (_componentId: string, _name?: string) => {}),
    showContainerLookup: mock((_lookup: unknown) => {}),
  };
}

async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

const labels = (tab: ResourcesTab) => tab.treeItems.map((group) => [group.label, ...group.children.map((c) => [c.label, ...(c.badges ?? []).map((b) => b.word)].join(', '))]);

describe('ResourcesTab', () => {
  let tab: ResourcesTab;
  let host: ReturnType<typeof makeHost>;
  let shell: ReturnType<typeof makeShell>;
  let announcer: Announcer;

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    host = makeHost();
    announcer = new Announcer();
    shell = makeShell();
    tab = DI.createContainer().register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)).get(ResourcesTab);
    tab.activate(shell);
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  const start = async () => {
    tab.attaching();
    await flush();
  };

  it('is the tab after Services', () => {
    const ids = PANEL_TABS.map((t) => t.id);
    expect(ids.indexOf('resources')).toBe(ids.indexOf('services') + 1);
    expect(PANEL_TABS.find((t) => t.id === 'resources')!.label).toBe('Resources');
  });

  it('groups the app resources with counts, rendered words, tc marks and local owners', async () => {
    await start();
    expect(shell.resourcesTab).toBe(tab);
    expect(labels(tab)).toEqual([
      ['Custom elements (2)', 'local-badge, local to user-detail, not rendered', 'user-card, 2 rendered'],
      ['Custom attributes (1)', 'highlight, 1 rendered'],
      ['Value converters (1)', 'money'],
    ]);
  });

  it('shows the framework resources when Framework is pressed and keeps the choice', async () => {
    await start();
    expect(tab.framework).toBe(false);
    tab.toggleFramework();
    expect(localStorage.getItem(PREF_RESOURCES_FRAMEWORK)).toBe('true');
    const attributes = labels(tab)[1];
    expect(attributes).toEqual(['Custom attributes (3)', 'highlight, 1 rendered', 'if, template controller, 3 rendered', 'repeat, template controller, 1 rendered']);
    tab.detaching();
    const again = DI.createContainer().register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)).get(ResourcesTab);
    expect(again.framework).toBe(true);
  });

  it('filters by name and says when nothing matches', async () => {
    await start();
    tab.filterText = 'card';
    jest.advanceTimersByTime(FILTER_DEBOUNCE_MS);
    expect(labels(tab)).toEqual([['Custom elements (1)', 'user-card, 2 rendered']]);
    expect(tab.emptyMessage).toBeNull();
    tab.filterText = 'zzz';
    jest.advanceTimersByTime(FILTER_DEBOUNCE_MS);
    expect(tab.treeItems).toEqual([]);
    expect(tab.emptyMessage).toBe('No resources match.');
  });

  it('shows Class, Registered in and Aliases and opens the class in Sources', async () => {
    await start();
    tab.select('element:user-card@root:0');
    expect(tab.facts).toEqual([
      { label: 'Class', value: 'UserCard' },
      { label: 'Registered in', value: 'Root container', servicesLink: true },
      { label: 'Aliases', value: 'person-card' },
    ]);
    await tab.openSource();
    expect(host.openResourceSource.mock.calls).toEqual([['element:user-card@root:0']]);
    tab.select('group:element');
    expect(tab.selectedKey).toBe('element:user-card@root:0');
  });

  it('says why Open in Sources failed', async () => {
    host.openResourceSource.mockResolvedValue({ error: 'no-class' });
    await start();
    tab.select('value-converter:money@root:0');
    await tab.openSource();
    expect(announcer.message).toBe('Could not open money in Sources: no-class');
  });

  it('Show in Services goes to the root container or the owning component', async () => {
    await start();
    tab.select('element:user-card@root:0');
    tab.showInServices();
    expect(shell.showContainerLookup.mock.calls).toEqual([[{ containerId: 'root:0', own: true }]]);
    tab.select('element:local-badge@aui-4');
    tab.showInServices();
    expect(shell.showContainer.mock.calls).toEqual([['aui-4', 'user-detail']]);
  });

  it('has no Show in Services link on Aurelia 1', async () => {
    host.listResources.mockResolvedValue({ rows: [row('element', 'counter', { containerId: undefined, containerLabel: 'Global resources', rendered: 1 })], version: 1 });
    await start();
    tab.select('element:counter@root:0');
    expect(tab.facts[1].servicesLink).toBe(false);
  });

  it('reads once when shown after tree changes while hidden, never on a timer', async () => {
    shell.activeTab = 'components';
    await start();
    expect(host.listResources).toHaveBeenCalledTimes(0);
    shell.treeChanged();
    shell.treeChanged();
    shell.treeChanged();
    jest.advanceTimersByTime(10 * TREE_COALESCE_MS);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(0);
    shell.activeTab = 'resources';
    tab.onTabActive();
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(60_000);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
    tab.onTabActive();
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
  });

  it('reads again on a tree change while shown, once per burst', async () => {
    await start();
    shell.treeChanged();
    shell.treeChanged();
    jest.advanceTimersByTime(TREE_COALESCE_MS);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(2);
  });

  it('stops reading while the panel is hidden', async () => {
    await start();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    shell.treeChanged();
    jest.advanceTimersByTime(TREE_COALESCE_MS);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(2);
  });

  it('shows a hook error', async () => {
    host.listResources.mockResolvedValue({ error: 'boom' });
    await start();
    expect(tab.error).toBe('boom');
  });
});
