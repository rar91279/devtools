import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentsTab, PENDING_TICK_MS, TREE_CHANGED_DEBOUNCE_MS, toTreeItems } from '@/panel/tabs/components-tab';
import type { TreeItem } from '@/sidebar/components/tree-view';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { ComponentNode, ComponentTreeSnapshot } from '@/shared/types';

const node = (componentId: string, name: string, children: ComponentNode[] = [], extra: Partial<ComponentNode> = {}): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children, ...extra });
const tree = (version: 1 | 2 = 2): ComponentTreeSnapshot => ({
  version,
  apps: [node('a1', 'app', [
    node('a2', 'nav-bar'),
    node('a3', 'if', [node('a4', 'slow-panel')], { kind: 'template-controller' }),
    node('a5', 'promise', [], { kind: 'template-controller', branch: 'pending' }),
  ])],
  generatedAt: 0,
});
const flush = async () => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};
const find = (items: TreeItem[], id: string): TreeItem | undefined => {
  for (const item of items) {
    if (item.id === id) return item;
    const hit = find(item.children, id);
    if (hit) return hit;
  }
  return undefined;
};
const ids = (items: TreeItem[]): string[] => items.flatMap((item) => [item.id, ...ids(item.children)]);

describe('toTreeItems with pending activations', () => {
  it('shows the wait in seconds with word and title, before counts', () => {
    const items = toTreeItems([node('a4', 'slow-panel')], { counts: { a4: 2 }, recent: {} }, {}, { starts: { a4: 1000 }, now: 3300 });
    const badges = find(items, 'a4')!.badges!;
    expect(badges.map((b) => b.text)).toEqual(['activating 2.3 s', '2 updates']);
    expect(badges[0]).toMatchObject({
      word: 'activating 2.3 seconds',
      className: 'pending',
      title: 'Still activating after 2.3 s. A lifecycle hook (binding, attaching, loading …) is waiting.',
    });
  });

  it('shows plain pending when the start is unknown', () => {
    const badge = find(toTreeItems([node('a4', 'slow-panel')], null, {}, { starts: { a4: null }, now: 0 }), 'a4')!.badges![0];
    expect(badge).toMatchObject({ text: 'activating', word: 'activating', className: 'pending', title: 'Still activating.' });
  });

  it('shows the promise branch', () => {
    const badges = find(toTreeItems(tree().apps), 'a5')!.badges!;
    expect(badges.map((b) => b.text)).toEqual(['pending']);
    expect(badges[0]).toMatchObject({ word: 'promise pending', title: 'Promise state as shown by promise.bind' });
  });
});

describe('ComponentsTab pending activations', () => {
  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;
  let shell: any;
  let errors: (entries: Array<{ id: number; componentId?: string }>) => void;
  let activations: (pending: Array<{ componentId: string; since: number }>, settled: Array<{ componentId: string; after: number }>) => void;

  const badgeTexts = (id: string) => find(tab.items, id)!.badges!.map((b) => b.text);

  const mount = async (snapshot: ComponentTreeSnapshot = tree()) => {
    debugHost = {
      getComponentTreeV2: mock().mockResolvedValue(snapshot),
      getItemTexts: mock().mockResolvedValue({}),
      selectComponentByKey: mock(),
      unwatchComponent: mock().mockResolvedValue(true),
      getUpdateCounts: mock().mockResolvedValue({}),
      getErrorCounts: mock().mockResolvedValue({}),
      getWarningCounts: mock().mockResolvedValue({}),
    };
    announcer = new Announcer();
    announcer.announce = mock();
    shell = {
      selectedComponentKey: null,
      updateHighlight: false,
      refreshConsoleSlots: mock(),
      onTreeChanged: mock(() => mock()),
      onUpdateCounts: mock(() => mock()),
      onPageNavigated: mock(() => mock()),
      onErrors: mock((fn: any) => ((errors = fn), mock())),
      onTimelineRows: mock(() => mock()),
      onActivations: mock((fn: any) => ((activations = fn), mock())),
    };
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
    tab.activate(shell);
    tab.attaching();
    await flush();
  };

  beforeEach(() => {
    jest.useFakeTimers();
    jest.setSystemTime(10_000);
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  it('adds and removes the badge on events without a tree reload, ticking every second only while pending', async () => {
    await mount();
    const calls = debugHost.getComponentTreeV2.mock.calls.length;
    activations([{ componentId: 'a4', since: 8_000 }], []);
    expect(badgeTexts('a4')).toEqual(['activating 2.0 s']);
    jest.advanceTimersByTime(PENDING_TICK_MS);
    expect(badgeTexts('a4')).toEqual(['activating 3.0 s']);
    activations([], [{ componentId: 'a4', after: 3000 }]);
    expect(badgeTexts('a4')).toEqual([]);
    const items = tab.items;
    jest.advanceTimersByTime(PENDING_TICK_MS * 3);
    expect(tab.items).toBe(items);
    expect(debugHost.getComponentTreeV2.mock.calls.length).toBe(calls);
  });

  it('reloads the tree when a pending component has no row yet', async () => {
    await mount();
    const calls = debugHost.getComponentTreeV2.mock.calls.length;
    activations([{ componentId: 'a9', since: 9_000 }], []);
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS);
    expect(debugHost.getComponentTreeV2.mock.calls.length).toBe(calls + 1);
  });

  it('reloads the tree once when an error names a component without a row, as a failed activation can leave the DOM alone', async () => {
    await mount();
    const calls = debugHost.getComponentTreeV2.mock.calls.length;
    errors([{ id: 1, componentId: 'a4' }, { id: 2 }]);
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS);
    expect(debugHost.getComponentTreeV2.mock.calls.length).toBe(calls);
    errors([{ id: 3, componentId: 'a9' }, { id: 4, componentId: 'a9' }]);
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS);
    expect(debugHost.getComponentTreeV2.mock.calls.length).toBe(calls + 1);
  });

  it('takes pending state from the snapshot', async () => {
    const snapshot = tree();
    snapshot.apps[0].children[1].children[0].pendingSince = 9_000;
    snapshot.apps[0].children[0].pending = true;
    await mount(snapshot);
    expect(badgeTexts('a4')).toEqual(['activating 1.0 s']);
    expect(badgeTexts('a2')).toEqual(['activating']);
  });

  it('shows Still activating (n) only while something is activating', async () => {
    await mount();
    expect(tab.activatingToggleShown).toBe(false);
    activations([{ componentId: 'a4', since: 9_000 }, { componentId: 'a2', since: 9_500 }], []);
    expect(tab.activatingToggleShown).toBe(true);
    expect(tab.activatingCount).toBe(2);
  });

  it('Still activating keeps activating rows and their ancestors, and turns off when the last settles', async () => {
    await mount();
    activations([{ componentId: 'a4', since: 9_000 }], []);
    tab.togglePendingOnly();
    expect(tab.pendingOnly).toBe(true);
    expect(ids(tab.shownItems)).toEqual(['a1', 'a3', 'a4']);
    activations([], [{ componentId: 'a4', after: 1000 }]);
    expect(tab.pendingOnly).toBe(false);
    expect(tab.activatingToggleShown).toBe(false);
    expect(ids(tab.shownItems)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5']);
  });

  it('never shows Still activating on Aurelia 1', async () => {
    const snapshot = tree(1);
    snapshot.apps[0].children[0].pending = true;
    await mount(snapshot);
    expect(tab.activatingToggleShown).toBe(false);
    tab.togglePendingOnly();
    expect(tab.pendingOnly).toBe(false);
  });
});
