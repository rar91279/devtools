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
    expect(badges.map((b) => b.text)).toEqual(['pending 2.3 s', '×2']);
    expect(badges[0]).toMatchObject({
      word: 'activation pending for 2.3 seconds',
      className: 'pending',
      title: 'Activation has not finished for 2.3 s. A lifecycle hook (binding, attaching, loading …) is still waiting.',
    });
  });

  it('shows plain pending when the start is unknown', () => {
    const badge = find(toTreeItems([node('a4', 'slow-panel')], null, {}, { starts: { a4: null }, now: 0 }), 'a4')!.badges![0];
    expect(badge).toMatchObject({ text: 'pending', word: 'activation pending', className: 'pending', title: 'Activation has not finished.' });
  });

  it('shows the promise branch', () => {
    const badges = find(toTreeItems(tree().apps), 'a5')!.badges!;
    expect(badges.map((b) => b.text)).toEqual(['template', 'pending']);
    expect(badges[1]).toMatchObject({ word: 'promise pending', title: 'Promise state as shown by promise.bind' });
  });
});

describe('ComponentsTab pending activations', () => {
  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;
  let shell: any;
  let activations: (pending: Array<{ componentId: string; since: number }>, settled: Array<{ componentId: string; after: number }>) => void;

  const badgeTexts = (id: string) => find(tab.items, id)!.badges!.map((b) => b.text);

  const mount = async (snapshot: ComponentTreeSnapshot = tree()) => {
    debugHost = {
      getComponentTreeV2: mock().mockResolvedValue(snapshot),
      selectComponentByKey: mock(),
      unwatchComponent: mock().mockResolvedValue(true),
      getUpdateCounts: mock().mockResolvedValue({}),
      getErrorCounts: mock().mockResolvedValue({}),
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
      onErrors: mock(() => mock()),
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
    expect(badgeTexts('a4')).toEqual(['pending 2.0 s']);
    jest.advanceTimersByTime(PENDING_TICK_MS);
    expect(badgeTexts('a4')).toEqual(['pending 3.0 s']);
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

  it('takes pending state from the snapshot', async () => {
    const snapshot = tree();
    snapshot.apps[0].children[1].children[0].pendingSince = 9_000;
    snapshot.apps[0].children[0].pending = true;
    await mount(snapshot);
    expect(badgeTexts('a4')).toEqual(['pending 1.0 s']);
    expect(badgeTexts('a2')).toEqual(['pending']);
  });

  it('Pending only keeps pending rows and their ancestors', async () => {
    await mount();
    activations([{ componentId: 'a4', since: 9_000 }], []);
    tab.togglePendingOnly();
    expect(tab.pendingOnly).toBe(true);
    expect(ids(tab.shownItems)).toEqual(['a1', 'a3', 'a4']);
    expect(tab.noPending).toBe(false);
    tab.togglePendingOnly();
    expect(ids(tab.shownItems)).toEqual(['a1', 'a2', 'a3', 'a4', 'a5']);
  });

  it('Pending only says so when nothing is pending', async () => {
    await mount();
    tab.togglePendingOnly();
    expect(tab.shownItems).toEqual([]);
    expect(tab.noPending).toBe(true);
    expect(tab.pendingOnlyTitle).toBe('Show only components with pending activations');
  });

  it('Pending only is disabled on Aurelia 1', async () => {
    await mount(tree(1));
    expect(tab.pendingOnlyDisabled).toBe('true');
    expect(tab.pendingOnlyTitle).toBe('Pending activations need Aurelia 2.');
    tab.togglePendingOnly();
    expect(tab.pendingOnly).toBe(false);
  });
});
