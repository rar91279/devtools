import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentsTab, PENDING_TICK_MS, TREE_CHANGED_DEBOUNCE_MS } from '@/panel/tabs/components-tab';
import { NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { ComponentNode, ComponentTreeSnapshot } from '@/shared/types';

const node = (componentId: string, name: string, children: ComponentNode[] = []): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
const tree = (): ComponentTreeSnapshot => ({ version: 2, apps: [node('a1', 'app', [node('a2', 'nav-bar')])], generatedAt: 0 });
const flush = async () => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};

describe('ComponentsTab while another tab is shown', () => {
  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;
  let treeChanged: () => void;
  let navigated: () => void;
  let activations: (pending: Array<{ componentId: string; since: number }>, settled: unknown[]) => void;
  const reads = () => debugHost.getComponentTreeV2.mock.calls.length;

  beforeEach(async () => {
    jest.useFakeTimers();
    jest.setSystemTime(10_000);
    debugHost = {
      getComponentTreeV2: mock().mockResolvedValue(tree()),
      getItemTexts: mock().mockResolvedValue({}),
      selectComponentByKey: mock(),
      unwatchComponent: mock().mockResolvedValue(true),
      getUpdateCounts: mock().mockResolvedValue({}),
      getErrorCounts: mock().mockResolvedValue({}),
      getWarningCounts: mock().mockResolvedValue({}),
    };
    announcer = new Announcer();
    announcer.announce = mock();
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
    tab.activate({
      selectedComponentKey: null,
      refreshConsoleSlots: mock(),
      onTreeChanged: mock((fn: any) => ((treeChanged = fn), mock())),
      onUpdateCounts: mock(() => mock()),
      onPageNavigated: mock((fn: any) => ((navigated = fn), mock())),
      onErrors: mock(() => mock()),
      onTimelineRows: mock(() => mock()),
      onActivations: mock((fn: any) => ((activations = fn), mock())),
    } as any);
    tab.attaching();
    await flush();
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  it('reads the tree once when shown again, not on every tree change', async () => {
    const before = reads();
    tab.onTabActive(false);
    for (let i = 0; i < 3; i++) {
      treeChanged();
      jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS);
      await flush();
    }
    expect(reads()).toBe(before);
    tab.onTabActive(true);
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS);
    await flush();
    expect(reads()).toBe(before + 1);
  });

  it('drops a scheduled read when hidden before it fires and reads once when shown again', async () => {
    const before = reads();
    treeChanged();
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS / 2);
    tab.onTabActive(false);
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS * 3);
    await flush();
    expect(reads()).toBe(before);
    tab.onTabActive(true);
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS);
    await flush();
    expect(reads()).toBe(before + 1);
  });

  it('keeps reading the tree while tree changes never pause', async () => {
    const before = reads();
    for (let i = 0; i < 20; i++) {
      treeChanged();
      jest.advanceTimersByTime(50);
      await flush();
    }
    expect(reads() - before).toBeGreaterThanOrEqual(9);
    expect(reads() - before).toBeLessThanOrEqual(10);
  });

  it('reads nothing on activation when no tree change came', async () => {
    const before = reads();
    tab.onTabActive(false);
    tab.onTabActive(true);
    jest.advanceTimersByTime(TREE_CHANGED_DEBOUNCE_MS);
    await flush();
    expect(reads()).toBe(before);
  });

  it('stops the pending ticker while hidden and starts it again when shown', async () => {
    activations([{ componentId: 'a2', since: 8_000 }], []);
    const items = tab.items;
    tab.onTabActive(false);
    jest.advanceTimersByTime(PENDING_TICK_MS * 3);
    expect(tab.items).toBe(items);
    tab.onTabActive(true);
    const shown = tab.items;
    jest.advanceTimersByTime(PENDING_TICK_MS);
    expect(tab.items).not.toBe(shown);
  });

  it('keeps the navigation retries running while hidden', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(null);
    tab.onTabActive(false);
    const before = reads();
    navigated();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
    expect(reads()).toBe(before + 2);
  });

  it('keeps a navigation retry scheduled before the tab is hidden', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(null);
    const before = reads();
    navigated();
    tab.onTabActive(false);
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
    expect(reads()).toBe(before + 1);
  });
});
