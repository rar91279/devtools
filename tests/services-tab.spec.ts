import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { ServicesTab, LOADING_DELAY_MS, POLL_MS, TREE_COALESCE_MS, PREF_SERVICES_FILTERS, parseFilters, lifetimeLabel } from '@/panel/tabs/services-tab';
import { TYPING_PAUSE_MS } from '@/sidebar/typing-pause';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { IEditorOpener } from '@/sidebar/editor-opener';
import { HighlightSource } from '@/sidebar/components/highlight-source';
import { IHighlightService } from '@/sidebar/highlight-service';
import { PropertyList } from '@/sidebar/components/property-list';
import { SplitPane } from '@/sidebar/components/split-pane';
import { TreeView } from '@/sidebar/components/tree-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { ServiceContainerInfo, ServiceRegistration } from '@/shared/types';
import { controlNames, defineElement, typeAndPress } from './helpers';

const CONTAINERS: ServiceContainerInfo[] = [
  { containerId: 'root:0', label: 'Root container', componentId: null, parentId: null, ownNames: { app: ['ApiClient', 'AuthService', 'IAppConfig'], framework: ['IEventAggregator', 'IContainer'] } },
  { containerId: 'aui-3', label: 'service-scope', componentId: 'aui-3', parentId: 'root:0', ownNames: { app: ['ScopedCounter'], framework: ['INode', 'IRenderer', 'IPlatform', 'IHistory'] } },
];
const reg = (name: string, extra: Partial<ServiceRegistration> = {}): ServiceRegistration => ({
  name,
  keyKind: 'class',
  lifetime: 'singleton',
  origin: 'app',
  instantiated: false,
  ...extra,
});
const ROOT_ROWS = (instantiated = false): ServiceRegistration[] => [
  reg('IEventAggregator', { keyKind: 'interface', origin: 'framework', instantiated: true }),
  reg('ApiClient', { lifetime: 'transient', instantiated: null }),
  reg('AuthService', { instantiated }),
  reg('IAppConfig', { keyKind: 'interface', lifetime: 'instance', instantiated: true, noClass: true }),
  reg('IContainer', { keyKind: 'interface', origin: 'framework', lifetime: 'unknown', instantiated: null }),
  reg('au:resource:custom-element:counter', { keyKind: 'string', origin: 'resource', lifetime: 'alias', instantiated: null, aliasOf: 'Counter' }),
];
const SCOPE_ROWS: ServiceRegistration[] = [reg('ScopedCounter'), reg('INode', { origin: 'framework', lifetime: 'unknown', instantiated: null })];

function makeHost() {
  return {
    listContainers: mock(async (): Promise<unknown> => CONTAINERS),
    listRegistrations: mock(async (id: string): Promise<unknown> => (id === 'root:0' ? ROOT_ROWS() : SCOPE_ROWS)),
    getServiceState: mock(async (_id: string, _name: string): Promise<unknown> => [{ name: 'loggedIn', type: 'boolean', value: true }]),
    setServiceProperty: mock(async (_id: string, _name: string, _prop: string, _value: unknown): Promise<unknown> => ({ ok: true })),
    findContainerId: mock(async (): Promise<unknown> => ({ containerId: 'aui-3', own: true })),
    getRegistrationConsumers: mock(async (_id: string, _name: string): Promise<unknown> => []),
    highlight: mock(async () => true),
  };
}

function makeShell(extra: Record<string, unknown> = {}) {
  let listener: (() => void) | null = null;
  return {
    status: { version: 2 as number | null },
    activeTab: 'services',
    settingsOpen: false,
    servicesTab: null as ServicesTab | null,
    pendingContainer: null as any,
    onTreeChanged: mock((fn: () => void) => {
      listener = fn;
      return mock();
    }),
    treeChanged: () => listener?.(),
    ...extra,
  };
}

async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

const setVisible = (visible: boolean) => window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible } }));

describe('ServicesTab view model', () => {
  let tab: ServicesTab;
  let host: ReturnType<typeof makeHost>;
  let shell: ReturnType<typeof makeShell>;
  let announcer: Announcer;

  function create(shellExtra: Record<string, unknown> = {}) {
    tab?.detaching();
    shell = makeShell(shellExtra);
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer))
      .get(ServicesTab);
    tab.activate(shell);
  }

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    host = makeHost();
    announcer = new Announcer();
    create();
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

  it('registers itself on the shell and selects the root container by default', async () => {
    await start();
    expect(shell.servicesTab).toBe(tab);
    expect(tab.selectedContainerId).toBe('root:0');
    expect(host.listRegistrations.mock.calls).toEqual([['root:0']]);
    expect(tab.listLabel).toBe('Registrations in Root container');
  });

  it('nests containers by parentId with filtered counts in the accessible words', async () => {
    await start();
    const [root] = tab.treeItems;
    expect(root.label).toBe('Root container');
    expect(root.highlightId).toBeNull();
    expect(root.badges).toEqual([{ text: '3 services', word: '3 services' }]);
    expect(root.children[0]).toMatchObject({ id: 'aui-3', label: 'service-scope', highlightId: 'aui-3', badges: [{ text: '1 service', word: '1 service' }] });
    tab.toggleFilter('framework');
    expect(tab.treeItems[0].badges[0].text).toBe('5 services');
  });

  it('keeps the selected container across refreshes and falls back to the parent when it disappears', async () => {
    await start();
    tab.selectContainer('aui-3');
    await flush();
    await tab.refresh();
    expect(tab.selectedContainerId).toBe('aui-3');
    host.listContainers.mockResolvedValue([CONTAINERS[0]]);
    await tab.refresh();
    expect(tab.selectedContainerId).toBe('root:0');
    expect(announcer.message).toBe('Container removed, showing Root container');
  });

  it('orders rows app, framework and by name, lists no resource rows, with state words for singletons only', async () => {
    await start();
    tab.toggleFilter('framework');
    expect(tab.visibleRegistrations.map((r) => r.name)).toEqual(['ApiClient', 'AuthService', 'IAppConfig', 'IContainer', 'IEventAggregator']);
    const label = (name: string) => tab.visibleRegistrations.find((r) => r.name === name)!;
    expect(label('AuthService')).toMatchObject({ ariaLabel: 'AuthService, singleton, app, not created yet', marker: 'no', markerTitle: 'Not created yet' });
    expect(label('ApiClient')).toMatchObject({ ariaLabel: 'ApiClient, transient, app', marker: '' });
    expect(label('IEventAggregator')).toMatchObject({ ariaLabel: 'IEventAggregator, singleton, framework, created', marker: 'yes', markerTitle: 'Created', originBadge: 'Aurelia' });
    expect(label('AuthService')).toMatchObject({ originBadge: '' });
    expect(label('ApiClient').markerTitle).toBe('');
  });

  it('shows the Origin column only while two or more categories are on, and no hidden count without hidden rows', async () => {
    await start();
    expect(tab.showOrigin).toBe(false);
    tab.toggleFilter('framework');
    expect(tab.showOrigin).toBe(true);
    expect([tab.statusItems, tab.matchText]).toEqual([['5 services'], '']);
  });

  it('always lists app services, adds framework ones with the Framework chip and persists it', async () => {
    await start();
    expect(tab.filters.framework).toBe(false);
    expect(tab.visibleRegistrations.map((r) => r.name)).toEqual(['ApiClient', 'AuthService', 'IAppConfig']);
    tab.toggleFilter('framework');
    expect(tab.visibleRegistrations).toHaveLength(5);
    expect(JSON.parse(localStorage.getItem(PREF_SERVICES_FILTERS)!)).toEqual({ app: true, framework: true });
    tab.toggleFilter('framework');
    expect(tab.visibleRegistrations.map((r) => r.name)).toEqual(['ApiClient', 'AuthService', 'IAppConfig']);
    expect(tab.emptyMessage).toBeNull();
  });

  it('ignores a saved filter that hid app services', async () => {
    localStorage.setItem(PREF_SERVICES_FILTERS, JSON.stringify({ app: false, framework: false }));
    create();
    await start();
    expect(tab.visibleRegistrations.map((r) => r.name)).toContain('AuthService');
  });

  it('loads a filter saved with the old Resources chip and lists no resource rows', async () => {
    localStorage.setItem(PREF_SERVICES_FILTERS, JSON.stringify({ app: true, framework: true, resource: true }));
    create();
    await start();
    expect(tab.filters).toEqual({ app: true, framework: true });
    expect(tab.visibleRegistrations.some((r) => r.registration.origin === 'resource')).toBe(false);
  });

  it('falls back to default chips for an invalid stored value', () => {
    expect(parseFilters('{"app":1}')).toBeUndefined();
    expect(parseFilters('nope')).toBeUndefined();
    localStorage.setItem(PREF_SERVICES_FILTERS, '{broken');
    create();
    expect(tab.filters).toEqual({ app: true, framework: false });
  });

  it('filters by text after a debounce, ANDed with the chips, and clears on Escape', async () => {
    await start();
    tab.filterText = 'AUTH';
    expect(tab.visibleRegistrations).toHaveLength(3);
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.visibleRegistrations.map((r) => [r.matchBefore, r.match, r.matchAfter])).toEqual([['', 'Auth', 'Service']]);
    expect([tab.statusItems, tab.matchText]).toEqual([['3 services'], '1 match']);
    expect(tab.treeItems[0].badges[0].text).toBe('1 service');
    tab.filterText = 'zzz';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.emptyMessage).toBe('No services match "zzz".');
    tab.filterText = 'event';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.showFrameworkButton).toBe(true);
    tab.showFramework();
    expect(tab.visibleRegistrations.map((r) => r.name)).toEqual(['IEventAggregator']);
    tab.filterText = '';
    expect(tab.query).toBe('');
  });

  it('While filtering, the tree keeps the containers with matches, their parents and the selected one', async () => {
    host.listContainers.mockResolvedValue([...CONTAINERS, { ...CONTAINERS[1], containerId: 'scope:9' }]);
    await start();
    const listed = (items = tab.treeItems): string[] => items.flatMap((item) => [item.id, ...listed(item.children)]);
    const all = listed();
    const withMatch = all.at(-1)!;
    tab.containers = tab.containers.map((c) => ({ ...c, ownNames: { app: [c.containerId === withMatch ? 'OnlyHere' : 'Other'], framework: [] } }));
    tab.filterText = 'onlyhere';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    const kept = listed();
    const parents = new Set([withMatch, tab.selectedContainerId!]);
    for (const id of parents) {
      const parent = tab.containers.find((c) => c.containerId === id)?.parentId;
      if (parent) parents.add(parent);
    }
    expect(all.length).toBeGreaterThan(kept.length);
    expect(kept).toEqual(all.filter((id) => parents.has(id)));
    tab.filterText = '';
    expect(listed()).toEqual(all);
  });

  it('filters by a regular expression with the toggle, keeps all rows for an invalid one and remembers the toggle', async () => {
    await start();
    tab.toggleRegex();
    expect(localStorage.getItem('au-devtools.filter-regex.services')).toBe('true');
    tab.filterText = '^api|^AUTH';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.visibleRegistrations.map((r) => [r.matchBefore, r.match, r.matchAfter])).toEqual([['', 'Api', 'Client'], ['', 'Auth', 'Service']]);
    tab.filterText = 'Api(';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.filterTitle).toBe('Invalid regular expression');
    expect(tab.visibleRegistrations).toHaveLength(3);
    create();
    expect(tab.regex).toBe(true);
  });

  it('shows the Registration properties and the state note per lifetime', async () => {
    await start();
    tab.selectService('AuthService');
    expect(tab.showStateSection).toBe(false);
    expect(tab.stateNote).toBe('Not created yet. It is created the first time something resolves it.');
    expect(host.getServiceState).not.toHaveBeenCalled();
    tab.selectService('ApiClient');
    expect(tab.stateNote).toBe('A new instance is created on every resolve.');
    tab.toggleFilter('framework');
    tab.selectService('IContainer');
    expect(tab.registrationFacts).toEqual([
      { term: 'Origin', value: 'Aurelia' },
      { term: 'Key kind', value: 'interface' },
    ]);
    tab.selectService('AuthService');
    expect(tab.registrationFacts.map((f) => f.term)).toEqual(['Key kind']);
  });

  it('loads state for an instantiated service and edits it through setServiceProperty', async () => {
    await start();
    tab.selectService('IAppConfig');
    await flush();
    expect(host.getServiceState.mock.calls).toEqual([['root:0', 'IAppConfig']]);
    expect(tab.stateProperties).toEqual([{ name: 'loggedIn', type: 'boolean', value: true }] as any);
    expect(await tab.setStateValue('apiUrl', '/v2')).toEqual({ ok: true });
    expect(host.setServiceProperty.mock.calls).toEqual([['root:0', 'IAppConfig', 'apiUrl', '/v2']]);
    await flush();
    expect(host.listRegistrations).toHaveBeenCalledTimes(2);
    expect(host.getServiceState).toHaveBeenCalledTimes(2);
  });

  it('keeps the State row objects across a poll when the names stay, updating values in place', async () => {
    await start();
    host.getServiceState.mockImplementation(async () => [{ name: 'count', type: 'number', value: 1 }, { name: 'label', type: 'string', value: 'a' }]);
    tab.selectService('IAppConfig');
    await flush();
    const before = tab.stateProperties!;
    host.getServiceState.mockImplementation(async () => [{ name: 'count', type: 'number', value: 2 }, { name: 'label', type: 'string', value: 'a' }]);
    jest.advanceTimersByTime(POLL_MS);
    await flush();
    expect(tab.stateProperties === before).toBe(true);
    expect(before.map((p) => [p.name, p.value, !!p.isChanged])).toEqual([['count', 2, true], ['label', 'a', false]]);
  });

  it('holds a pushed value while its State field is open, also when the names change', async () => {
    await start();
    host.getServiceState.mockImplementation(async () => [{ name: 'count', type: 'number', value: 1 }]);
    tab.selectService('IAppConfig');
    await flush();
    const [count] = tab.stateProperties!;
    count.isEditing = true;
    host.getServiceState.mockImplementation(async () => [{ name: 'count', type: 'number', value: 5 }]);
    await tab.setStateValue('count', 3);
    await flush();
    expect([tab.stateProperties![0] === count, count.value, count.heldValue?.value]).toEqual([true, 1, 5]);
    host.getServiceState.mockImplementation(async () => [{ name: 'count', type: 'number', value: 5 }, { name: 'total', type: 'number', value: 9 }]);
    shell.treeChanged();
    jest.advanceTimersByTime(TREE_COALESCE_MS);
    await flush();
    expect(tab.stateProperties!.map((p) => p.name)).toEqual(['count', 'total']);
    expect([tab.stateProperties![0] === count, count.isEditing, count.value]).toEqual([true, true, 1]);
  });

  it('reads an open State object again with the new debug id and keeps its child rows', async () => {
    await start();
    host.getServiceState.mockImplementation(async () => [{ name: 'user', type: 'object', value: 'Object', debugId: 1, canExpand: true }]);
    tab.selectService('IAppConfig');
    await flush();
    const [user] = tab.stateProperties!;
    const child = { name: 'id', type: 'number', value: 1, debugId: 2 };
    Object.assign(user, { isExpanded: true, expandedValue: { properties: [child] } });
    const getExpandedValue = mock(async (_id: number): Promise<unknown> => ({ properties: [{ name: 'id', type: 'number', value: 7, debugId: 4 }] }));
    Object.assign(host, { getExpandedValue });
    host.getServiceState.mockImplementation(async () => [{ name: 'user', type: 'object', value: 'Object', debugId: 3, canExpand: true }]);
    await tab.loadState();
    expect(getExpandedValue.mock.calls).toEqual([[3]]);
    expect([user.expandedValue!.properties[0] === child, child.value, child.debugId, user.isExpanded]).toEqual([true, 7, 4, true]);
  });

  it('re-pulls the selected container every 2 s while visible and announces instantiation', async () => {
    await start();
    tab.selectService('AuthService');
    host.listRegistrations.mockResolvedValue(ROOT_ROWS(true));
    jest.advanceTimersByTime(POLL_MS);
    await flush();
    expect(tab.selected?.instantiated).toBe(true);
    expect(announcer.message).toBe('AuthService created');
    expect(tab.showStateSection).toBe(true);
    expect(host.getServiceState).toHaveBeenCalled();
  });

  it('Poll reads containers only while empty', async () => {
    host.listContainers.mockResolvedValueOnce([]);
    await start();
    expect([tab.containers.length, tab.selectedContainerId]).toEqual([0, null]);
    jest.advanceTimersByTime(POLL_MS);
    await flush();
    expect(host.listContainers).toHaveBeenCalledTimes(2);
    expect([tab.containers.length, tab.selectedContainerId, tab.registrations.length]).toEqual([2, 'root:0', 5]);
    host.listContainers.mockClear();
    host.listRegistrations.mockClear();
    jest.advanceTimersByTime(POLL_MS * 2);
    await flush();
    expect([host.listContainers.mock.calls.length, host.listRegistrations.mock.calls.length]).toEqual([0, 2]);
  });

  it('skips a poll tick while the previous pull is still pending', async () => {
    await start();
    host.listRegistrations.mockClear();
    host.listRegistrations.mockImplementation(() => new Promise(() => {}));
    jest.advanceTimersByTime(POLL_MS * 2);
    await flush();
    expect(host.listRegistrations).toHaveBeenCalledTimes(1);
  });

  it('ends a poll whose read never answers, so the next poll reads again', async () => {
    host.listContainers.mockImplementationOnce(async () => []).mockImplementationOnce(() => new Promise(() => {}));
    await start();
    expect(tab.containers).toEqual([]);
    for (let t = 0; t < POLL_MS * 5; t += POLL_MS / 2) {
      jest.advanceTimersByTime(POLL_MS / 2);
      await flush();
    }
    expect(host.listContainers.mock.calls.length).toBeGreaterThan(1);
    expect(tab.containers.map((c) => c.containerId)).toEqual(['root:0', 'aui-3']);
  });

  const pollFor = async (ms: number) => {
    for (let t = 0; t < ms; t += POLL_MS / 2) {
      jest.advanceTimersByTime(POLL_MS / 2);
      await flush();
    }
  };

  it('Timed-out read answers late: an older container list does not replace the newer list or selection', async () => {
    let answerLate: (value: unknown) => void = () => {};
    host.listContainers.mockImplementationOnce(async () => []).mockImplementationOnce(() => new Promise((resolve) => (answerLate = resolve)));
    await start();
    await pollFor(POLL_MS * 5);
    tab.selectContainer('aui-3');
    await flush();
    answerLate([CONTAINERS[0]]);
    await flush();
    expect(tab.containers.map((c) => c.containerId)).toEqual(['root:0', 'aui-3']);
    expect(tab.selectedContainerId).toBe('aui-3');
  });

  it('A container read overtaken by a newer one waits for the newer list, so Show in Services never acts on an old list', async () => {
    await start();
    let answerFirst: (value: unknown) => void = () => {};
    let answerSecond: (value: unknown) => void = () => {};
    host.listContainers.mockImplementationOnce(() => new Promise((resolve) => (answerFirst = resolve))).mockImplementationOnce(() => new Promise((resolve) => (answerSecond = resolve)));
    let done = false;
    const first = tab.loadContainers().then(() => (done = true));
    void tab.loadContainers();
    answerFirst([]);
    await flush();
    expect(done).toBe(false);
    answerSecond(CONTAINERS);
    await first;
    expect(tab.containers.map((c) => c.containerId)).toEqual(['root:0', 'aui-3']);
  });

  it('Timed-out read answers late: an older registration list does not replace the newer one', async () => {
    await start();
    let answerLate: (value: unknown) => void = () => {};
    host.listRegistrations.mockImplementationOnce(() => new Promise((resolve) => (answerLate = resolve)));
    host.listRegistrations.mockImplementation(async () => ROOT_ROWS(true));
    await pollFor(POLL_MS * 5);
    expect(tab.registrations.find((r) => r.name === 'AuthService')?.instantiated).toBe(true);
    answerLate(ROOT_ROWS(false));
    await flush();
    expect(tab.registrations.find((r) => r.name === 'AuthService')?.instantiated).toBe(true);
  });

  it('coalesces tree-changed events into one refresh per 250 ms', async () => {
    await start();
    host.listContainers.mockClear();
    shell.treeChanged();
    shell.treeChanged();
    jest.advanceTimersByTime(TREE_COALESCE_MS);
    await flush();
    expect(host.listContainers).toHaveBeenCalledTimes(1);
  });

  it('calls no services method while the panel is hidden', async () => {
    await start();
    setVisible(false);
    const calls = () => host.listContainers.mock.calls.length + host.listRegistrations.mock.calls.length + host.getServiceState.mock.calls.length;
    const before = calls();
    shell.treeChanged();
    jest.advanceTimersByTime(10_000);
    await flush();
    expect(calls()).toBe(before);
    setVisible(true);
    await flush();
    expect(calls()).toBeGreaterThan(before);
  });

  it('stays idle while another panel tab is active', async () => {
    create({ activeTab: 'components' });
    await start();
    jest.advanceTimersByTime(10_000);
    await flush();
    expect(host.listContainers).not.toHaveBeenCalled();
    shell.activeTab = 'services';
    tab.onTabActive();
    await flush();
    expect(host.listContainers).toHaveBeenCalled();
  });

  it('stops polling while Settings is open and reads again when it closes', async () => {
    create({ activeTab: 'services' });
    await start();
    shell.settingsOpen = true;
    tab.onTabActive();
    const before = host.listContainers.mock.calls.length;
    jest.advanceTimersByTime(10_000);
    await flush();
    expect(host.listContainers.mock.calls.length).toBe(before);
    shell.settingsOpen = false;
    tab.onTabActive();
    await flush();
    expect(host.listContainers.mock.calls.length).toBeGreaterThan(before);
  });

  it('shows "Loading services…" only after 300 ms of a pending first load', () => {
    host.listContainers.mockReturnValue(new Promise(() => {}));
    tab.attaching();
    jest.advanceTimersByTime(LOADING_DELAY_MS - 1);
    expect(tab.loadingShown).toBe(false);
    jest.advanceTimersByTime(1);
    expect(tab.loadingShown).toBe(true);
  });

  it('keeps per-zone errors and retries only that zone', async () => {
    host.listContainers.mockResolvedValue({ error: 'boom' });
    await start();
    expect(tab.errors.containers).toBe('boom');
    host.listContainers.mockResolvedValue(CONTAINERS);
    host.listRegistrations.mockClear();
    await tab.loadContainers();
    expect(tab.errors.containers).toBeNull();
    expect(host.listRegistrations).not.toHaveBeenCalled();
  });

  it('lists containers on Aurelia 1 too', async () => {
    create({ status: { version: 1 } });
    await start();
    expect(host.listContainers).toHaveBeenCalled();
  });

  it('shows a container from a component lookup and announces the fallback', async () => {
    await start();
    await tab.showContainer({ containerId: 'aui-3', own: false }, 'leaf-card');
    await flush();
    expect(tab.selectedContainerId).toBe('aui-3');
    expect(announcer.message).toBe('leaf-card has no own registrations, showing service-scope');
  });

  it('applies a pending Show container once it becomes visible', async () => {
    create({ activeTab: 'components' });
    await start();
    shell.pendingContainer = { lookup: { containerId: 'aui-3', own: true } };
    shell.activeTab = 'services';
    tab.onTabActive();
    await flush();
    await flush();
    expect(tab.selectedContainerId).toBe('aui-3');
    expect(shell.pendingContainer).toBeNull();
  });

  it('shows a registration in the component container', async () => {
    await start();
    await tab.showRegistration({ containerId: 'aui-3', own: true }, 'ScopedCounter');
    await flush();
    expect(tab.selectedContainerId).toBe('aui-3');
    expect(tab.selectedName).toBe('ScopedCounter');
  });

  it('starts at the app root for a dependency answered by a Root with no owner id', async () => {
    await start();
    host.listRegistrations.mockClear();
    await tab.showRegistration({ containerId: 'aui-3', own: true, fromRoot: true }, 'IEventAggregator');
    await flush();
    expect(host.listRegistrations.mock.calls[0]).toEqual(['root:0']);
    expect(tab.selectedContainerId).toBe('root:0');
  });

  it('shows a registration made in a parent container and turns its category on', async () => {
    await start();
    await tab.showRegistration({ containerId: 'aui-3', own: true }, 'IEventAggregator');
    await flush();
    expect(tab.selectedContainerId).toBe('root:0');
    expect(tab.selectedName).toBe('IEventAggregator');
    expect(tab.filters.framework).toBe(true);
    expect(tab.visibleRegistrations.some((r) => r.name === 'IEventAggregator')).toBe(true);
  });

  it('stays on the container and explains when no container has the key', async () => {
    await start();
    await tab.showRegistration({ containerId: 'aui-3', own: true }, 'IMissing');
    await flush();
    expect(tab.selectedContainerId).toBe('aui-3');
    expect(tab.selectedName).toBeNull();
    expect(announcer.message).toBe('IMissing is not registered in this container or its parents.');
  });

  it('Pinned resource: lists and selects a resource target with a note until another container is selected', async () => {
    await start();
    const key = 'au:resource:custom-element:counter';
    await tab.showRegistration({ containerId: 'aui-3', own: true }, key);
    await flush();
    expect(tab.selectedContainerId).toBe('root:0');
    expect(tab.selectedName).toBe(key);
    expect(tab.filters).toEqual({ app: true, framework: false });
    expect(tab.visibleRegistrations.map((r) => r.name)).toContain(key);
    expect(tab.pinNote).toBe('counter is a resource; shown because you came from Resources.');
    expect(tab.visibleRegistrations.find((r) => r.name === key)!.originBadge).toBe('Resource');
    expect(tab.registrationFacts).toContainEqual({ term: 'Origin', value: 'Resource' });
    await tab.loadRegistrations();
    expect(tab.visibleRegistrations.map((r) => r.name)).toContain(key);
    tab.selectContainer('aui-3');
    await flush();
    tab.selectContainer('root:0');
    await flush();
    expect(tab.visibleRegistrations.map((r) => r.name)).not.toContain(key);
    expect(tab.pinNote).toBeNull();
  });

  it('a resource of a component without listed services shows the nearest container and says why', async () => {
    await start();
    await tab.showRegistration({ containerId: 'root:0', own: false }, 'au:resource:custom-element:local-badge', 'user-detail');
    await flush();
    expect(tab.selectedContainerId).toBe('root:0');
    expect(tab.selectedName).toBeNull();
    expect(announcer.message).toBe('user-detail has no own registrations, showing Root container');
  });

  it('Pinned resource: leaving the tab ends the pin', async () => {
    await start();
    await tab.showRegistration({ containerId: 'root:0', own: true }, 'au:resource:custom-element:counter');
    await flush();
    shell.activeTab = 'components';
    tab.onTabActive();
    expect(tab.pinNote).toBeNull();
  });

  it('Resource rows not hidden: the hidden count leaves resource rows out', async () => {
    host.listRegistrations.mockResolvedValue([
      reg('A1'), reg('A2'),
      ...['F1', 'F2', 'F3'].map((n) => reg(n, { origin: 'framework' })),
      ...['R1', 'R2', 'R3', 'R4'].map((n) => reg(n, { origin: 'resource' })),
    ]);
    await start();
    expect(tab.statusItems).toEqual(['2 services']);
    expect(tab.frameworkTitle).toBe('Show registrations made by Aurelia (3 hidden)');
    tab.toggleFilter('framework');
    expect([tab.statusItems, tab.frameworkTitle]).toEqual([['5 services'], 'Show registrations made by Aurelia']);
  });

  it('Counts follow the text filter in every container row', async () => {
    await start();
    tab.filterText = 'e';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    const [root] = tab.treeItems;
    expect([root.badges[0].text, root.children[0].badges[0].text]).toEqual(['2 services', '1 service']);
    tab.filterText = 'zzz';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.treeItems.map((item) => [item.badges[0].text, item.children.length])).toEqual([['0 services', 0]]);
  });

  it('Framework only: a container with only framework registrations says so while Framework is off and the filter is empty', async () => {
    host.listContainers.mockResolvedValue([CONTAINERS[0], { ...CONTAINERS[1], ownNames: { app: [], framework: ['IEventAggregator'] } }]);
    await start();
    const badge = () => tab.treeItems[0].children[0].badges[0];
    expect(badge()).toEqual({ text: 'framework only', word: 'framework only' });
    tab.selectedContainerId = CONTAINERS[1].containerId;
    tab.filterText = 'zzz';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(badge().text).toBe('0 services');
    tab.filterText = '';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    tab.toggleFilter('framework');
    expect(badge().text).toBe('1 service');
  });

  it('applies a pending Show in Services once it becomes visible', async () => {
    create({ activeTab: 'components' });
    await start();
    shell.pendingContainer = { lookup: { containerId: 'aui-3', own: true }, key: 'AuthService' };
    shell.activeTab = 'services';
    tab.onTabActive();
    await flush();
    await flush();
    expect(tab.selectedContainerId).toBe('root:0');
    expect(tab.selectedName).toBe('AuthService');
  });
});

const TabElement = await defineElement('services-tab', ServicesTab, 'src/panel/tabs/services-tab.html');
const elements = await Promise.all([
  defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
]);

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost(), shell = makeShell()) {
  const highlight = { enter: mock(), leave: mock(), focus: mock(), blur: mock(), register: mock(), unregister: mock(), release: mock() };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class {
      tab = TabElement;
      shell = shell;
    },
    [TabElement, ...elements, HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, new Announcer()), Registration.instance(IHighlightService, highlight)]
  );
  await fixture.startPromise;
  await settle();
  await settle();
  document.body.appendChild(fixture.appHost);
  return Object.assign(fixture, { host, shell, root: fixture.appHost as HTMLElement });
}

const key = async (target: Element, k: string, init: KeyboardEventInit = {}) => {
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
  await settle();
};

describe('ServicesTab rendering', () => {
  beforeEach(() => localStorage.clear());

  it('renders the container tree, the listbox and the chips toolbar', async () => {
    const { root, stop } = await render();
    expect(root.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe('Containers');
    const selected = root.querySelector('[role="treeitem"][aria-selected="true"]')!;
    expect(selected.getAttribute('aria-label')).toBe('Root container, 3 services');
    expect(root.querySelector('[role="treeitem"][aria-label="service-scope, 1 service"]')).not.toBeNull();
    expect(root.querySelector('[role="listbox"]')!.getAttribute('aria-label')).toBe('Registrations in Root container');
    const options = [...root.querySelectorAll('[role="option"]')].map((o) => o.getAttribute('aria-label'));
    expect(options).toEqual(['ApiClient, transient, app', 'AuthService, singleton, app, not created yet', 'IAppConfig, instance, app']);
    expect([...root.querySelectorAll('.services-columns > span')].map((s) => s.textContent!.trim())).toEqual(['Service', 'Registration', 'Created']);
    expect(root.querySelector('.services-row .services-origin')).toBeNull();
    expect(root.querySelector('[role="toolbar"]')).toBeNull();
    const chips = [...root.querySelectorAll('.layer-chip')];
    expect(chips.map((b) => [b.textContent!.trim(), b.getAttribute('aria-pressed'), b.getAttribute('title')])).toEqual([['Framework', 'false', 'Show registrations made by Aurelia (2 hidden)']]);
    expect(root.querySelector('.chip-check')).toBeNull();
    expect(root.querySelector('input[aria-label="Filter services"]')).not.toBeNull();
    await stop(true);
  });

  it('has one search row with the regex switch and the Framework chip, no toolbar, and gives the bar Refresh services', async () => {
    const { root, shell, stop } = await render();
    expect(root.querySelector('.services-start > .pane-toolbar')).toBeNull();
    expect(controlNames(root, '.services-start > search-row')).toEqual([
      'Filter services', 'Use regular expression', 'Collapse all', 'Framework',
    ]);
    expect((shell as any).servicesTab.statusRefresh.things).toBe('services');
    expect(root.querySelector('.services-start .layer-chip')!.getAttribute('title')).toMatch(/^Show registrations made by Aurelia \(\d+ hidden\)$/);
    expect([...root.querySelectorAll('.filter-regex')].map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['.*']);
    await stop(true);
  });

  it('collapses detail sections from their headers and keeps them collapsed across selections', async () => {
    const host = makeHost();
    host.listRegistrations = mock(async (): Promise<unknown> => ROOT_ROWS().map((r) => ({ ...r, count: 2 })));
    const { root, stop } = await render(host);
    const option = (name: string) => root.querySelector<HTMLElement>(`[role="option"][aria-label^="${name}"]`)!;
    const header = (section: string) => root.querySelector<HTMLButtonElement>(`button.section-header[data-section="${section}"]`)!;
    option('IAppConfig').click();
    await settle();
    expect(header('registration').getAttribute('aria-expanded')).toBe('true');
    expect(header('state').getAttribute('aria-expanded')).toBe('true');
    expect(header('registration').querySelector('.disclosure')).not.toBeNull();
    header('registration').click();
    await settle();
    expect(header('registration').getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('section[aria-label="Registration"] property-list')).toBeNull();
    option('ApiClient').click();
    await settle();
    expect(header('registration').getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('section[aria-label="Registration"] property-list')).toBeNull();
    await stop(true);
  });

  it('collapses the State section with Enter on its header', async () => {
    const { root, stop } = await render();
    root.querySelector<HTMLElement>('[role="option"][aria-label^="IAppConfig"]')!.click();
    await settle();
    const state = root.querySelector<HTMLButtonElement>('button.section-header[data-section="state"]')!;
    state.focus();
    await key(state, 'Enter');
    state.click();
    await settle();
    expect(state.getAttribute('aria-expanded')).toBe('false');
    expect(root.querySelector('section[aria-label="State"] property-list')).toBeNull();
    await stop(true);
  });

  it('marks minified names and keeps a long lifetime on one line with the full text in its title', async () => {
    const host = makeHost();
    host.listRegistrations.mockImplementation(async () => [
      reg('aa', { minified: true }),
      reg('ISettings', { keyKind: 'interface', lifetime: 'alias', instantiated: null, aliasOf: 'IAppConfig' }),
    ]);
    const { root, stop } = await render(host);
    const option = (name: string) => root.querySelector<HTMLElement>(`[role="option"][aria-label^="${name}"]`)!;
    expect(option('aa').querySelector('.services-name')!.textContent).toBe('aa (minified)');
    expect(option('aa').getAttribute('aria-label')).toBe('aa, minified, singleton, app, not created yet');
    expect(option('aa').title).toBe('aa (minified: the bundler shortened this class name)');
    const lifetime = option('ISettings').querySelector<HTMLElement>('.services-lifetime')!;
    expect([lifetime.textContent, lifetime.title]).toEqual(['alias → IAppConfig', 'alias → IAppConfig']);
    option('aa').click();
    await settle();
    expect(root.querySelector('.detail-name')!.textContent).toBe('aa (minified)');
    await stop(true);
  });

  it('toggles the Framework chip with a click', async () => {
    const { root, stop } = await render();
    const chip = root.querySelector<HTMLButtonElement>('.layer-chip')!;
    chip.click();
    await settle();
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(root.querySelector('[role="option"][aria-label^="IEventAggregator"]')).not.toBeNull();
    await stop(true);
  });

  it('keeps one tab stop in the list, moves with arrows and Enter focuses the detail', async () => {
    const { root, stop } = await render();
    const options = () => [...root.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options().map((o) => o.tabIndex)).toEqual([0, -1, -1]);
    options()[0].focus();
    await key(options()[0], 'ArrowDown');
    expect(options()[1].getAttribute('aria-selected')).toBe('true');
    expect(options().map((o) => o.tabIndex)).toEqual([-1, 0, -1]);
    await key(options()[1], 'End');
    expect(options()[2].getAttribute('aria-selected')).toBe('true');
    await key(options()[2], 'a');
    expect(options()[0].getAttribute('aria-selected')).toBe('true');
    await key(options()[0], 'Enter');
    const open = () => [...root.querySelectorAll('.section-header')].map((header) => header.getAttribute('aria-expanded'));
    const before = open();
    expect(document.activeElement!.className).toBe('services-detail');
    await key(document.activeElement!, 'Enter');
    expect([document.activeElement!.className, open()]).toEqual(['services-detail', before]);
    await key(document.activeElement!, 'Escape');
    expect(document.activeElement).toBe(options()[0]);
    await stop(true);
  });

  it('shows the State region with an editable property-list for an instantiated service', async () => {
    const { root, host, stop } = await render();
    (root.querySelector('[role="option"][aria-label^="IAppConfig"]') as HTMLElement).click();
    await settle();
    await settle();
    const state = root.querySelector('[role="region"][aria-label="State"]')!;
    expect(state.querySelector('property-list')).not.toBeNull();
    expect(host.getServiceState).toHaveBeenCalled();
    await stop(true);
  });

  it('watches a value of State with W, counts it in the header and keeps the badge of the page at every read', async () => {
    const setPropertyWatch = mock(async (_id: string, _path: unknown, state: unknown) => state);
    const host = Object.assign(makeHost(), { setPropertyWatch });
    const rows = (watch: unknown) => async () => [{ name: 'user', type: 'string', value: 'Ada', watchable: true, watch }, { name: 'note', type: 'string', value: '', watchable: false, watch: null }];
    host.getServiceState.mockImplementation(rows(null));
    const { root, shell, stop } = await render(host);
    (root.querySelector('[role="option"][aria-label^="IAppConfig"]') as HTMLElement).click();
    await settle();
    await settle();
    const state = root.querySelector('[role="region"][aria-label="State"]')!;
    const count = () => state.querySelector('.watched-count')?.textContent ?? null;
    const badge = () => state.querySelector('.watch-badge')?.textContent ?? null;
    expect([count(), badge()]).toEqual([null, null]);
    await key(state.querySelector('.property-row')!, 'w');
    expect(setPropertyWatch.mock.calls).toEqual([['service#root:0#IAppConfig', 'user', { log: true, break: false }]]);
    expect([count(), badge()]).toEqual(['1 watched', 'logs changes']);
    host.getServiceState.mockImplementation(rows({ log: true, break: false }));
    await shell.servicesTab!.loadRegistrations();
    await settle();
    expect([count(), badge()]).toEqual(['1 watched', 'logs changes']);
    // ended by another row of the same value
    host.getServiceState.mockImplementation(rows(null));
    await shell.servicesTab!.loadRegistrations();
    await settle();
    expect([count(), badge()]).toEqual([null, null]);
    await stop(true);
  });

  it('keeps an open State field and an open More actions menu across a re-read', async () => {
    const host = makeHost();
    host.getServiceState.mockImplementation(async () => [{ name: 'count', type: 'number', value: 1 }, { name: 'label', type: 'string', value: 'a' }]);
    const { root, shell, stop } = await render(host);
    (root.querySelector('[role="option"][aria-label^="IAppConfig"]') as HTMLElement).click();
    await settle();
    await settle();
    const state = root.querySelector('[role="region"][aria-label="State"]')!;
    state.querySelectorAll<HTMLElement>('.property-value')[1].click();
    await settle();
    const field = state.querySelector<HTMLInputElement>('.property-editor')!;
    field.value = 'typed';
    host.getServiceState.mockImplementation(async () => [{ name: 'count', type: 'number', value: 2 }, { name: 'label', type: 'string', value: 'b' }]);
    await shell.servicesTab!.loadRegistrations();
    await settle();
    expect(state.querySelector('.property-editor') === field).toBe(true);
    expect(field.value).toBe('typed');
    expect(state.querySelector('.property-value')!.textContent!.trim()).toBe('2');
    await key(field, 'Escape');
    state.querySelector<HTMLButtonElement>('button[aria-label="More actions for count"]')!.click();
    await settle();
    await shell.servicesTab!.loadRegistrations();
    await settle();
    expect(state.querySelectorAll('[role="menu"]').length).toBe(1);
    await stop(true);
  });

  it('logs State rows of the live service and nothing from the registration rows', async () => {
    const host = Object.assign(makeHost(), { logToConsole: mock(async (..._args: unknown[]): Promise<unknown> => ({ ok: true, found: true })) });
    const { root, stop } = await render(host);
    (root.querySelector('[role="option"][aria-label^="IAppConfig"]') as HTMLElement).click();
    await settle();
    await settle();
    const state = root.querySelector('[role="region"][aria-label="State"]')!;
    state.querySelector<HTMLButtonElement>('button[aria-label="More actions for loggedIn"]')!.click();
    await settle();
    [...state.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent!.trim() === 'Log to console')!.click();
    await settle();
    expect(host.logToConsole.mock.calls).toEqual([[{ kind: 'service', containerId: 'root:0', name: 'IAppConfig' }, ['loggedIn'], 'Services › IAppConfig.loggedIn']]);
    expect(root.querySelectorAll('button[aria-label^="More actions for "]').length).toBe(state.querySelectorAll('button[aria-label^="More actions for "]').length);
    await stop(true);
  });

  it('logs a created service from the menu and with Alt+L, and offers it for no other', async () => {
    const host = Object.assign(makeHost(), { logToConsole: mock(async (..._args: unknown[]): Promise<unknown> => ({ ok: true, found: true })) });
    host.listRegistrations = mock(async (id: string): Promise<unknown> => (id === 'root:0' ? ROOT_ROWS(true) : SCOPE_ROWS));
    const { root, stop } = await render(host);
    const menuButton = () => root.querySelector<HTMLButtonElement>('.services-detail .detail-head button[aria-label="More actions"], .services-detail detail-head button[aria-label="More actions"]');
    const altL = async (target: Element = document.body) => key(target, 'l', { code: 'KeyL', altKey: true });
    const select = async (name: string) => {
      root.querySelector<HTMLElement>(`[role="option"][aria-label^="${name},"]`)!.click();
      await settle();
    };
    await altL();
    await select('ApiClient');
    expect(menuButton() === null).toBe(true);
    await altL();
    expect(host.logToConsole).not.toHaveBeenCalled();
    await select('AuthService');
    const logged = [{ kind: 'service', containerId: 'root:0', name: 'AuthService' }, [], 'Services › AuthService'];
    menuButton()!.click();
    await settle();
    const item = root.querySelector<HTMLButtonElement>('.services-detail .more-menu [role="menuitem"]')!;
    expect([item.textContent!.trim(), item.getAttribute('aria-keyshortcuts')]).toEqual(['Log to console', 'Alt+L']);
    item.click();
    await settle();
    expect(host.logToConsole.mock.calls).toEqual([logged]);
    await altL();
    expect(host.logToConsole.mock.calls).toEqual([logged, logged]);
    await altL(root.querySelector('input')!);
    expect(host.logToConsole).toHaveBeenCalledTimes(2);
    await stop(true);
    await altL();
    expect(host.logToConsole).toHaveBeenCalledTimes(2);
  });

  it('makes the container tree as high as its open rows until the divider was moved', async () => {
    const { root, stop } = await render();
    const pane = CustomElement.for(root.querySelector('.services-start > split-pane')!).viewModel as any;
    pane.resize(400, 600);
    expect(pane.startSize).toBe(40);
    root.querySelector<HTMLButtonElement>('[role="treeitem"] .disclosure')!.click();
    await settle();
    expect(pane.startSize).toBe(20);
    expect(pane.splitStyle).toBe('--split-start: 20px');
    await stop(true);
  });

  it('leaves room for the service list below the container tree in a low, narrow panel', async () => {
    const { root, stop } = await render();
    const outer = CustomElement.for(root.querySelector('.services-tab > split-pane')!).viewModel as any;
    const inner = CustomElement.for(root.querySelector('.services-start > split-pane')!).viewModel as any;
    const searchRow = 26;
    const listFor = (height: number) => {
      outer.resize(299, height);
      inner.resize(299, outer.startSize - searchRow);
      return inner.height - inner.startSize;
    };
    expect(listFor(246)).toBeGreaterThanOrEqual(60);
    expect(listFor(346)).toBeGreaterThanOrEqual(130);
    await stop(true);
  });

  it('shows "Not created yet" without any instantiate or resolve button', async () => {
    const { root, stop } = await render();
    (root.querySelector('[role="option"][aria-label^="AuthService"]') as HTMLElement).click();
    await settle();
    expect(root.textContent).toContain('Not created yet');
    expect(root.querySelector('[role="region"][aria-label="State"]')).toBeNull();
    expect([...root.querySelectorAll('button')].some((b) => /instantiate|resolve/i.test(b.textContent ?? '') || /instantiate|resolve/i.test(b.getAttribute('aria-label') ?? ''))).toBe(false);
    await stop(true);
  });

  it('shows a per-zone alert with a scoped Retry when containers fail', async () => {
    const host = makeHost();
    host.listContainers.mockResolvedValue({ error: 'boom' });
    const { root, stop } = await render(host);
    const alert = root.querySelector('.services-tree [role="alert"]')!;
    expect(alert.textContent).toContain('Could not read containers');
    expect(alert.querySelector('button[aria-label="Retry containers"]')).not.toBeNull();
    await stop(true);
  });

  it('renders the container tree on Aurelia 1', async () => {
    const shell = makeShell({ status: { version: 1 } });
    const { root, host, stop } = await render(makeHost(), shell);
    expect(root.textContent).not.toContain('Not supported in this version');
    expect(root.querySelector('[role="tree"]')).not.toBeNull();
    expect(host.listContainers).toHaveBeenCalled();
    await stop(true);
  });

  it('Enter before the typing pause ends goes to the first matching service', async () => {
    const { root, stop } = await render();
    expect(await typeAndPress(root, 'Filter services', 'auth', 'Enter')).toContain('AuthService');
    await stop(true);
    root.remove();
  });

  it('clears a query that matches nothing from the no-match line and focuses the filter', async () => {
    const { root, shell, stop } = await render();
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter services"]')!;
    const tab = shell.servicesTab!;
    tab.filterText = 'zzz';
    await new Promise((r) => setTimeout(r, TYPING_PAUSE_MS + 20));
    await settle();
    const line = () => [...root.querySelectorAll('.empty')].find((e) => e.textContent!.includes('No services match'));
    expect(line()!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No services match "zzz". Clear filter');
    [...line()!.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.trim() === 'Clear filter')!.click();
    await settle();
    expect([input.value, tab.query, tab.visibleRegistrations.length, document.activeElement === input]).toEqual(['', '', 3, true]);
    await stop(true);
  });

  it('Message position: the no-match message sits right under the list header', async () => {
    const { root, shell, stop } = await render();
    shell.servicesTab!.filterText = 'zzz';
    await new Promise((r) => setTimeout(r, TYPING_PAUSE_MS + 20));
    await settle();
    const next = root.querySelector('.services-list-pane')!.firstElementChild!;
    expect(next.className).toBe('empty');
    expect(next.textContent!.replace(/\s+/g, ' ').trim()).toBe('No services match "zzz". Clear filter');
    await stop(true);
  });

  it('shows the pinned resource note under the list header', async () => {
    const { root, shell, stop } = await render();
    await shell.servicesTab!.showRegistration({ containerId: 'root:0', own: true }, 'au:resource:custom-element:counter');
    await settle();
    const next = root.querySelector('.services-list-pane')!.firstElementChild!;
    expect(next.textContent!.trim()).toBe('counter is a resource; shown because you came from Resources.');
    expect(root.querySelector('[role="option"][aria-selected="true"]')!.id).toBe('service-au_resource_custom-element_counter');
    await stop(true);
  });

  it('focuses the text filter on Ctrl+F', async () => {
    const { root, stop } = await render();
    await key(root.querySelector('[role="tree"]')!, 'f', { ctrlKey: true });
    expect(document.activeElement).toBe(root.querySelector('input[aria-label="Filter services"]'));
    await stop(true);
  });

  it('Find stays in the tab: Ctrl+F never reaches the DevTools forwarder on document, Ctrl+G does', async () => {
    const { root, stop } = await render();
    const forwarded: string[] = [];
    const forwarder = (e: KeyboardEvent) => forwarded.push(e.key);
    document.addEventListener('keydown', forwarder);
    try {
      const tree = root.querySelector('[role="tree"]')!;
      await key(tree, 'f', { code: 'KeyF', ctrlKey: true });
      expect(document.activeElement!.getAttribute('aria-label')).toBe('Filter services');
      await key(tree, 'g', { code: 'KeyG', ctrlKey: true });
      expect(forwarded).toEqual(['g']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await stop(true);
    }
  });
});

describe('ServicesTab class source', () => {
  beforeEach(() => localStorage.clear());

  const sourceHost = () =>
    Object.assign(makeHost(), {
      openServiceSource: mock(async (_id: string, name: string): Promise<unknown> => (name === 'IAppConfig' ? { error: 'no-class' } : true)),
      openInEditor: mock(async (_target: unknown, _prefs: unknown): Promise<unknown> => ({ ok: true, message: 'Opened src/services.ts:3 in VS Code' })),
    });

  async function select(root: HTMLElement, name: string) {
    root.querySelector<HTMLElement>(`[role="option"][aria-label^="${name},"]`)!.click();
    await settle();
  }

  it('opens the selected registration class in Sources and in the editor', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'vscode', template: '' }));
    const host = sourceHost();
    const { root, container, stop } = await render(host);
    container.get(IEditorOpener).setOrigin('http://localhost:4173');
    container.get(IEditorOpener).claimOldRoot();
    await select(root, 'AuthService');
    const sources = root.querySelector<HTMLButtonElement>('button[aria-label="Open AuthService in Sources"]')!;
    const editor = root.querySelector<HTMLButtonElement>('button[aria-label="Open AuthService in editor"]')!;
    expect([sources.title, editor.title]).toEqual(['Open the AuthService class in Sources (Alt+O)', 'Open the AuthService class in VS Code (Alt+Shift+O)']);
    expect([sources, editor].map((b) => [b.className, b.textContent!.trim()])).toEqual([['icon-btn nav-action nav-sources', 'Sources'], ['icon-btn nav-action nav-editor', 'Editor']]);
    sources.click();
    await settle();
    expect(host.openServiceSource.mock.calls).toEqual([['root:0', 'AuthService']]);
    editor.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toEqual({ kind: 'service', containerId: 'root:0', name: 'AuthService' });
    await stop(true);
  });

  it('disables Sources and Editor for a registration without a class and says why', async () => {
    const host = sourceHost();
    const { root, container, stop } = await render(host);
    container.get(IEditorOpener).setOrigin('http://localhost:4173');
    container.get(IEditorOpener).claimOldRoot();
    await select(root, 'IAppConfig');
    const buttons = ['Sources', 'editor'].map((where) => root.querySelector<HTMLButtonElement>(`button[aria-label="Open IAppConfig in ${where}"]`)!);
    expect(buttons.map((b) => [b.getAttribute('aria-disabled'), b.title])).toEqual([
      ['true', 'IAppConfig is registered as a value, so there is no class to open.'],
      ['true', 'IAppConfig is registered as a value, so there is no class to open.'],
    ]);
    buttons.forEach((b) => b.click());
    await settle();
    expect(host.openServiceSource).not.toHaveBeenCalled();
    expect(host.openInEditor).not.toHaveBeenCalled();
    await stop(true);
  });
});

describe('lifetimeLabel', () => {
  it('names the alias target and the array size', () => {
    expect(lifetimeLabel(reg('ISettings', { lifetime: 'alias', aliasOf: 'IAppConfig' }))).toBe('alias → IAppConfig');
    expect(lifetimeLabel(reg('IGreeter', { lifetime: 'array', count: 2 }))).toBe('array (2)');
    expect(lifetimeLabel(reg('IClock', { lifetime: 'callback' }))).toBe('callback');
  });
});

describe('ServicesTab columns', () => {
  beforeEach(() => localStorage.clear());

  it('offers handles on Registration and Created, sets widths on the list pane and hides a column from the Columns menu', async () => {
    const { root, stop } = await render();
    const header = root.querySelector('.services-columns')!;
    expect(header.hasAttribute('aria-hidden')).toBe(false);
    expect([...header.querySelectorAll('[role="separator"]')].map((s) => s.getAttribute('aria-label'))).toEqual(['Registration column width', 'Created column width']);
    const pane = root.querySelector<HTMLElement>('.services-list-pane')!;
    const ids = [...root.querySelectorAll('[role="option"]')].map((o) => o.id);
    const handle = header.querySelector('[aria-label="Registration column width"]')!;
    handle.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await key(handle, 'ArrowLeft');
    expect(pane.style.getPropertyValue('--col-lifetime')).toBe('32px');
    expect([...root.querySelectorAll('[role="option"]')].map((o) => o.id)).toEqual(ids);

    header.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    await settle();
    const items = [...header.querySelectorAll<HTMLElement>('[role="menu"] [role^="menuitem"]')];
    expect(items.map((i) => [i.textContent!.trim(), i.getAttribute('aria-disabled')])).toEqual([
      ['Service', 'true'], ['Registration', 'false'], ['Origin', 'false'], ['Created', 'false'], ['Reset columns', null],
    ]);
    items[1].click();
    await settle();
    expect(pane.classList.contains('col-hidden-lifetime')).toBe(true);
    expect(JSON.parse(localStorage.getItem('au-devtools.columns.services')!)).toEqual({ w: { lifetime: 32 }, h: ['lifetime'] });
    await stop(true);
  });

  it('uses the custom properties with today\'s widths as defaults', () => {
    const css = readFileSync(resolvePath('src/panel/tabs/services-tab.css'), 'utf8');
    expect(css).toContain('var(--col-lifetime, 19ch)');
    expect(css).toContain('var(--col-origin, 10ch)');
    expect(css).toContain('var(--col-created, 7ch)');
    expect(css).toMatch(/\.col-hidden-origin \.services-origin/);
  });

  it('keeps the Registration section and leaves the key kind out of the header when there are more facts', async () => {
    const { root, stop } = await render();
    root.querySelector<HTMLElement>('.layer-chip')!.click();
    await settle();
    root.querySelector<HTMLElement>('[role="option"][aria-label^="IEventAggregator"]')!.click();
    await settle();
    expect(root.querySelector('.detail-bar .detail-state')!.textContent!.trim()).toBe('singleton · created · in Root container');
    const facts = [...root.querySelectorAll('section[aria-label="Registration"] dt, section[aria-label="Registration"] dd')].map((e) => e.textContent!.trim());
    expect(facts).toEqual(['Origin', 'Aurelia', 'Key kind', 'interface']);
    await stop(true);
  });

  it('shows the lifetime and state as one muted text without a border at every width', async () => {
    const host = makeHost();
    host.listRegistrations = mock(async (): Promise<unknown> => ROOT_ROWS(true));
    const { root, stop } = await render(host);
    root.querySelector<HTMLElement>('[role="option"][aria-label^="AuthService"]')!.click();
    await settle();
    expect(root.querySelector('.detail-bar .detail-state')!.textContent!.trim()).toBe('singleton · created · class · in Root container');
    expect(root.querySelector('section[aria-label="Registration"]')).toBeNull();
    const css = readFileSync(resolvePath('src/panel/tabs/services-tab.css'), 'utf8');
    const rule = readFileSync(resolvePath('src/panel/detail-head.css'), 'utf8').match(/\.detail-state \{[^}]*\}/)![0];
    expect(rule).toContain('color: var(--text-muted)');
    expect(rule).not.toContain('border');
    expect(css).toMatch(/\.services-spread \{[^}]*color: var\(--text-muted\)/);
    await stop(true);
  });
});

describe('ServicesTab names in more than one container', () => {
  const DUP_CONTAINERS: ServiceContainerInfo[] = [
    { containerId: 'root:0', label: 'Root container', componentId: null, parentId: null, ownNames: { app: ['uo', 'AuthService', 'Api', 'Cfg', 'A', 'B', 'C'], framework: ['IEventAggregator', 'INode', 'IContainer'] } },
    { containerId: 'aui-1', label: 'service-scope', componentId: 'aui-1', parentId: 'root:0', ownNames: { app: ['uo'], framework: ['IEventAggregator', 'INode', 'IController', 'IContainer'] } },
    { containerId: 'aui-2', label: 'di-modes', componentId: 'aui-2', parentId: 'root:0', ownNames: { app: ['Helper', 'Helper#2', 'Api', 'Cfg#2', 'A', 'B', 'C'], framework: ['INode'] } },
    { containerId: 'root:1', label: 'Root container (app 2)', componentId: null, parentId: null, ownNames: { app: ['AuthService'], framework: ['IEventAggregator'] } },
  ];
  const ROWS: Record<string, ServiceRegistration[]> = {
    'root:0': [
      reg('uo', { instantiated: true }), reg('AuthService'), reg('Api', { lifetime: 'transient', instantiated: null }), reg('Cfg', { lifetime: 'instance', instantiated: true }),
      reg('A'), reg('B'), reg('C'),
      reg('IEventAggregator', { origin: 'framework', instantiated: true }), reg('INode', { origin: 'framework', lifetime: 'unknown', instantiated: null }), reg('IContainer', { origin: 'framework', lifetime: 'unknown', instantiated: null }),
    ],
    'aui-1': [reg('uo'), reg('IEventAggregator', { origin: 'framework', instantiated: true }), reg('INode', { origin: 'framework', lifetime: 'unknown', instantiated: null })],
    'aui-2': [reg('Helper'), reg('Helper#2'), reg('Api', { lifetime: 'transient', instantiated: null }), reg('Cfg#2', { lifetime: 'instance', instantiated: true }), reg('A'), reg('B'), reg('C')],
    'root:1': [reg('AuthService')],
  };
  let tab: ServicesTab;
  let host: ReturnType<typeof makeHost>;
  let announcer: Announcer;

  beforeEach(async () => {
    jest.useFakeTimers();
    localStorage.clear();
    host = makeHost();
    host.listContainers = mock(async (): Promise<unknown> => DUP_CONTAINERS);
    host.listRegistrations = mock(async (id: string): Promise<unknown> => ROWS[id]);
    announcer = new Announcer();
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer))
      .get(ServicesTab);
    tab.activate(makeShell());
    tab.attaching();
    await flush();
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  const row = (name: string) => tab.visibleRegistrations.find((r) => r.name === name);

  it('marks an app name another container of the same app registers, not one of another app', () => {
    expect([row('uo')!.spread, row('uo')!.title, row('uo')!.ariaLabel]).toEqual([
      'in 2 containers',
      'uo, also registered in service-scope',
      'uo, singleton, app, created, in 2 containers, also registered in service-scope',
    ]);
    expect(row('AuthService')!.spread).toBe('');
  });

  it('ignores a copy suffix and copies in the same container', async () => {
    tab.selectContainer('aui-2');
    await flush();
    expect([row('Helper')!.spread, row('Helper#2')!.spread, row('Cfg#2')!.spread]).toEqual(['', '', 'in 2 containers']);
  });

  it('marks framework names only while Framework is on, never the per-component providers', () => {
    expect(row('IEventAggregator')).toBeUndefined();
    tab.toggleFilter('framework');
    expect([row('IEventAggregator')!.spread, row('INode')!.spread, row('IContainer')!.spread]).toEqual(['in 2 containers', '', '']);
  });

  it('shows a notice only while one of its names is not a row of the list', async () => {
    expect(tab.duplicateNotices).toEqual([]);
    tab.filterText = tab.query = 'A';
    expect(tab.duplicateNotices.map((n) => n.origin)).toEqual(['app']);
    tab.filterText = tab.query = '';
    tab.selectContainer('aui-2');
    await flush();
    tab.toggleFilter('framework');
    expect(tab.duplicateNotices.map((n) => [n.text, n.names.map((x) => x.name), n.more])).toEqual([
      ['6 services registered in more than one container:', ['A', 'Api', 'B'], 3],
      ['Framework: 1 service registered in more than one container:', ['IEventAggregator'], 0],
    ]);
  });

  it('Services scoped: lists only the picked app containers, moves the selection there and widens for a container of another app', async () => {
    const shell = tab.shell as any;
    shell.showAllApps = mock(() => { shell.appScope = null; });
    shell.appScope = 1;
    expect(tab.treeItems.map((item) => item.label)).toEqual(['Root container (app 2)']);
    expect(tab.selectedContainerId).toBe('root:0');
    tab.onScopeChanged();
    expect(tab.selectedContainerId).toBe('root:1');
    tab.selectContainer('aui-2');
    expect(shell.showAllApps).toHaveBeenCalledTimes(1);
    expect(tab.treeItems.map((item) => item.label)).toEqual(['Root container', 'Root container (app 2)']);
    tab.onScopeChanged();
    expect(tab.selectedContainerId).toBe('aui-2');
  });

  it('Services scoped before its first load: the picked app root container is selected', async () => {
    const scoped = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer))
      .get(ServicesTab);
    scoped.activate(Object.assign(makeShell(), { appScope: 1 }));
    await scoped.loadContainers();
    expect(scoped.selectedContainerId).toBe('root:1');
  });

  it('shows no notice without names in more than one container', async () => {
    tab.selectContainer('root:1');
    await flush();
    tab.toggleFilter('framework');
    expect(tab.duplicateNotices).toEqual([]);
  });

  it('a notice name selects the first container and its row, turning its category on and clearing a hiding filter', async () => {
    tab.selectContainer('aui-2');
    await flush();
    tab.toggleFilter('app');
    tab.filterText = tab.query = 'zzz';
    const [notice] = tab.duplicateNotices;
    const uo = notice.names.find((n) => n.name === 'A')!;
    expect(uo.containerId).toBe('root:0');
    await tab.showIn(uo.containerId, uo.name);
    await flush();
    expect([tab.selectedContainerId, tab.selectedName, tab.filters.app, tab.query]).toEqual(['root:0', 'A', true, '']);
  });

  it('reads Used by once per selected registration, not on refreshes', async () => {
    tab.selectService('uo');
    await flush();
    await tab.loadRegistrations();
    await tab.loadRegistrations();
    expect(host.getRegistrationConsumers.mock.calls).toEqual([['root:0', 'uo']]);
  });

  it('lists Registered in with one created and one waiting singleton', async () => {
    tab.selectService('uo');
    await flush();
    expect(tab.registeredIn!.map((r) => [r.containerId, r.text])).toEqual([
      ['root:0', 'Root container · singleton · created'],
      ['aui-1', 'service-scope · singleton · not created yet'],
    ]);
    expect(tab.registeredInSentence).toBe('One instance, in Root container. service-scope registered it too, but nothing resolved it there yet; the first resolve there creates a second instance.');
    expect(host.listRegistrations.mock.calls.map((c) => c[0])).toEqual(['root:0', 'aui-1']);
  });

  it('Section while loading: keeps the Registration section and no key kind in the header while Registered in loads', async () => {
    host.listRegistrations.mockImplementation((id: string) => (id === 'aui-1' ? new Promise(() => {}) : Promise.resolve(ROWS[id])));
    tab.selectService('uo');
    await flush();
    expect(tab.registeredIn).toBeNull();
    expect(tab.keyKindOnly).toBe(false);
    expect(tab.selectedLifetime).not.toContain('class');
  });

  it('says how many instances exist when each container created one', async () => {
    tab.selectService('Cfg');
    await flush();
    expect(tab.registeredIn!.map((r) => [r.name, r.text])).toEqual([['Cfg', 'Root container · instance'], ['Cfg#2', 'di-modes · instance']]);
    expect(tab.registeredInSentence).toBe('2 instances exist, one per container.');
  });

  it('shows transients without a state and no sentence, and nothing for an unmarked row', async () => {
    tab.selectService('Api');
    await flush();
    expect(tab.registeredIn!.map((r) => r.text)).toEqual(['Root container · transient', 'di-modes · transient']);
    expect(tab.registeredInSentence).toBeNull();
    tab.selectService('AuthService');
    await flush();
    expect(tab.registeredIn).toBeNull();
  });

  it('names other containers with matches when the filter hides every row', async () => {
    tab.filterText = tab.query = 'Helper';
    expect(tab.emptyMessage).toBe('No services match "Helper".');
    expect(tab.foundElsewhere.map((c) => c.label)).toEqual(['di-modes']);
    tab.filterText = tab.query = 'uo';
    expect(tab.foundElsewhere).toEqual([]);
  });
});

describe('ServicesTab Used by', () => {
  beforeEach(() => localStorage.clear());

  it('reads the consumers once per selected registration and links each to Components', async () => {
    const host = makeHost();
    host.getRegistrationConsumers.mockImplementation(async () => [
      { componentId: 'aui-7', name: 'counter', how: 'field', field: 'ea' },
      { componentId: 'aui-8', name: 'profile-card', how: 'declared' },
    ]);
    const selectComponent = mock();
    const { root, stop } = await render(host, makeShell({ selectComponent }));
    root.querySelector<HTMLElement>('[role="option"][aria-label^="AuthService"]')!.click();
    await settle();
    const section = root.querySelector('section[aria-label="Used by components"]')!;
    expect(section.querySelector('.section-header')!.getAttribute('data-section')).toBe('usedBy');
    const items = [...section.querySelectorAll('li')].map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
    expect(items).toEqual(['counter · field ea', 'profile-card · in inject']);
    expect(section.querySelector('.section-count')!.textContent!.trim()).toBe('2');
    expect([section.querySelector('.section-title')!.textContent, section.querySelector<HTMLElement>('.section-header')!.title]).toEqual(['Used by components', 'Services that inject it are not listed.']);
    const link = section.querySelector<HTMLButtonElement>('button.link-btn')!;
    expect(link.title).toBe('Select counter in Components');
    link.click();
    expect(selectComponent.mock.calls).toEqual([['aui-7']]);
    await stop(true);
    expect(host.getRegistrationConsumers.mock.calls).toEqual([['root:0', 'AuthService']]);
  });

  it('groups the consumers by name and how, counts the instances and links the first one', async () => {
    const host = makeHost();
    host.getRegistrationConsumers.mockImplementation(async () => [
      ...Array.from({ length: 12 }, (_, i) => ({ componentId: `aui-${10 + i}`, name: 'counter', how: 'field', field: 'ea' })),
      { componentId: 'aui-2', name: 'app', how: 'declared' },
    ]);
    const selectComponent = mock();
    const { root, stop } = await render(host, makeShell({ selectComponent }));
    root.querySelector<HTMLElement>('[role="option"][aria-label^="AuthService"]')!.click();
    await settle();
    const section = root.querySelector('section[aria-label="Used by components"]')!;
    const items = [...section.querySelectorAll('li')].map((li) => li.textContent!.replace(/\s+/g, ' ').trim());
    expect(items).toEqual(['counter · field ea · 12 instances', 'app · in inject']);
    expect(section.querySelector('.section-count')!.textContent!.trim()).toBe('13');
    const link = section.querySelector<HTMLButtonElement>('button.link-btn')!;
    expect(link.title).toBe('Select counter in Components (the first of 12)');
    link.click();
    expect(selectComponent.mock.calls).toEqual([['aui-10']]);
    await stop(true);
  });

  it('lists at most 200 groups, then and N more', async () => {
    const host = makeHost();
    host.getRegistrationConsumers.mockImplementation(async () => Array.from({ length: 205 }, (_, i) => ({ componentId: `aui-${i}`, name: `el-${i}`, how: 'declared' })));
    const { root, stop } = await render(host);
    root.querySelector<HTMLElement>('[role="option"][aria-label^="AuthService"]')!.click();
    await settle();
    const items = [...root.querySelectorAll('section[aria-label="Used by components"] li')].map((li) => li.textContent!.trim());
    expect(items.length).toBe(201);
    expect(items[200]).toBe('and 5 more');
    expect(root.querySelector('section[aria-label="Used by components"] .section-count')!.textContent!.trim()).toBe('205');
    await stop(true);
  });

  it('puts one line in place of Used by for an empty answer, and shows the error for a failed read', async () => {
    const host = makeHost();
    const { root, stop } = await render(host);
    root.querySelector<HTMLElement>('[role="option"][aria-label^="AuthService"]')!.click();
    await settle();
    const line = () => [...root.querySelectorAll('p.empty')].map((p) => p.textContent!.trim()).includes('No component injects it. Services are not checked.');
    const section = () => !!root.querySelector('section[aria-label="Used by components"]');
    expect([line(), section()]).toEqual([true, false]);
    let answer = () => {};
    host.getRegistrationConsumers.mockImplementation(() => new Promise((resolve) => (answer = () => resolve({ error: 'service-not-found' }))) as any);
    root.querySelector<HTMLElement>('[role="option"][aria-label^="ApiClient"]')!.click();
    await settle();
    expect([line(), section()]).toEqual([false, false]);
    answer();
    await settle();
    expect(line()).toBe(false);
    const notice = root.querySelector('section[aria-label="Used by components"] state-notice')!;
    expect(notice.textContent!.replace(/\s+/g, ' ').trim()).toBe('Could not read the components that use it. This service is no longer registered. Retry');
    expect(root.querySelector('section[aria-label="Used by components"] .empty')).toBeNull();
    await stop(true);
  });
});

describe('ServicesTab rendering of names in more than one container', () => {
  beforeEach(() => localStorage.clear());

  it('renders the marker and Registered in, without a notice for a name already in view', async () => {
    const host = makeHost();
    host.listContainers = mock(async (): Promise<unknown> => [
      CONTAINERS[0],
      { ...CONTAINERS[1], ownNames: { app: ['ScopedCounter'], framework: [] } },
      { ...CONTAINERS[0], containerId: 'root:0x', label: 'x', parentId: 'root:0', ownNames: { app: ['ScopedCounter'], framework: [] } },
    ]);
    const { root, stop } = await render(host);
    root.querySelector<HTMLElement>('[role="treeitem"][aria-label^="service-scope"]')!.click();
    await settle();
    expect(root.querySelector('.services-notice')).toBeNull();
    expect(root.querySelector('.services-row .services-spread')!.textContent!.trim()).toBe('in 2 containers');
    expect(root.querySelector('[role="option"] .services-marker')!.textContent!.trim()).toBe('no');
    root.querySelector<HTMLElement>('[role="option"][aria-label^="ScopedCounter"]')!.click();
    await settle();
    await settle();
    const group = root.querySelector('[role="group"][aria-label="Registered in"]')!;
    expect([...group.querySelectorAll('button')].map((b) => b.textContent!.trim())).toEqual(['service-scope · singleton · not created yet', 'x · singleton · not created yet']);
    await stop(true);
  });

  it('renders Found in links in the empty message', async () => {
    const { root, stop } = await render();
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter services"]')!;
    input.value = 'Scoped';
    input.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, TYPING_PAUSE_MS + 20));
    await settle();
    expect(root.querySelector('.empty')!.textContent!.replace(/\s+/g, ' ').trim()).toContain('No services match "Scoped". Found in service-scope.');
    const found = root.querySelector<HTMLElement>('.services-found-in button')!;
    expect(found.title).toBe('Select service-scope');
    found.click();
    await settle();
    expect(root.querySelector('[role="treeitem"][aria-selected="true"]')!.getAttribute('aria-label')).toBe('service-scope, 1 service');
    await stop(true);
  });
});
