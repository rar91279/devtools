import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentsTab } from '@/panel/tabs/components-tab';
import { MEASURE_POLL_MS } from '@/panel/startup-measure';
import { RESTORE_MS } from '@/shared/selection-path';
import { NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { ComponentNode } from '@/shared/types';

const node = (componentId: string, name: string, children: ComponentNode[] = []): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
const snapshot = (apps: ComponentNode[]) => ({ version: 2 as const, apps, generatedAt: 0 });
const cards = (p: string) => snapshot([node(`${p}1`, 'app', [node(`${p}2`, 'repeat', [node(`${p}3`, 'user-card'), node(`${p}4`, 'user-card')])])]);
const flush = async () => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};

describe('ComponentsTab keeps the selection on reload', () => {
  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;
  let navigated: (frameOnly?: boolean) => void;
  const announced = (text: string) => (announcer.announce as any).mock.calls.filter(([said]: [string]) => said === text).length;

  const start = async (first: ReturnType<typeof snapshot>) => {
    debugHost.getComponentTreeV2.mockResolvedValue(first);
    tab.activate({
      selectedComponentKey: null,
      refreshConsoleSlots: mock(),
      onTreeChanged: mock(() => mock()),
      onUpdateCounts: mock(() => mock()),
      onPageNavigated: mock((fn: any) => ((navigated = fn), mock())),
      onErrors: mock(() => mock()),
      onTimelineRows: mock(() => mock()),
      onActivations: mock(() => mock()),
    } as any);
    tab.attaching();
    await flush();
  };
  const reload = async (next: ReturnType<typeof snapshot>) => {
    debugHost.getComponentTreeV2.mockResolvedValue(next);
    navigated();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
  };

  beforeEach(() => {
    jest.useFakeTimers();
    debugHost = {
      getComponentTreeV2: mock(),
      getItemTexts: mock().mockResolvedValue({}),
      selectComponentByKey: mock(),
      unwatchComponent: mock().mockResolvedValue(true),
      getUpdateCounts: mock().mockResolvedValue({}),
      getErrorCounts: mock().mockResolvedValue({}),
      getWarningCounts: mock().mockResolvedValue({}),
      getFrameHosts: mock().mockResolvedValue([]),
      readFrames: mock().mockResolvedValue(undefined),
    };
    announcer = new Announcer();
    announcer.announce = mock();
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  it('selects the second user-card again in a tree with new ids', async () => {
    await start(cards('a'));
    tab.selectTreeNode('a4');
    await reload(cards('b'));
    expect(tab.selectedKey).toBe('b4');
    expect(debugHost.selectComponentByKey).toHaveBeenLastCalledWith('b4');
    expect(announcer.announce).toHaveBeenCalledWith('Selected user-card again after the page reloaded.');
    expect(tab.restoreNote).toBeNull();
  });

  it('Reload with nothing restored: the tree choice is dropped and the shell selection shows', async () => {
    await start(cards('a'));
    tab.selectTreeNode('a4');
    await reload(snapshot([node('b1', 'shell-root')]));
    jest.advanceTimersByTime(5000);
    expect(tab.selectedId).toBeNull();
    expect(tab.selectedKey).toBeNull();
  });

  it('waits for a later tree that has the path', async () => {
    await start(cards('a'));
    tab.selectTreeNode('a4');
    await reload(snapshot([node('b1', 'app')]));
    expect(tab.selectedKey).toBe('a4');
    debugHost.getComponentTreeV2.mockResolvedValue(cards('c'));
    await tab.loadComponentTree();
    expect(tab.selectedKey).toBe('c4');
  });

  it('keeps a selection the user made first', async () => {
    await start(cards('a'));
    tab.selectTreeNode('a4');
    await reload(snapshot([node('b1', 'app')]));
    tab.selectTreeNode('b1');
    debugHost.getComponentTreeV2.mockResolvedValue(cards('c'));
    await tab.loadComponentTree();
    jest.advanceTimersByTime(5000);
    expect(tab.selectedKey).toBe('b1');
    expect(tab.restoreNote).toBeNull();
  });

  it('selects the closest ancestor after 5 s and says which component is gone', async () => {
    await start(snapshot([node('a1', 'app', [node('a2', 'viewport', [node('a3', 'user-detail')])])]));
    tab.selectTreeNode('a3');
    await reload(snapshot([node('b1', 'app', [node('b5', 'nav-bar')])]));
    expect(tab.selectedKey).toBe('a3');
    jest.advanceTimersByTime(5000);
    expect(tab.selectedKey).toBe('b1');
    expect(tab.restoreNote).toBe('user-detail is not on the reloaded page. Selected its closest ancestor app.');
    expect(announced(tab.restoreNote!)).toBe(1);
    tab.selectTreeNode('b5');
    expect(tab.restoreNote).toBeNull();
  });

  it('names the parent when the ancestor is the direct parent', async () => {
    await start(snapshot([node('a1', 'app', [node('a2', 'counter')])]));
    tab.selectTreeNode('a2');
    await reload(snapshot([node('b1', 'app')]));
    jest.advanceTimersByTime(5000);
    expect(tab.selectedKey).toBe('b1');
    expect(tab.restoreNote).toBe('counter is not on the reloaded page. Selected its parent app.');
    expect(announced('counter is not on the reloaded page. Selected its parent app.')).toBe(1);
  });

  it('leaves the announcing to the shared live region, so the note is no live region itself', async () => {
    const template = await Bun.file('src/panel/tabs/components-tab.html').text();
    const note = template.split('\n').find((line) => line.includes('if.bind="inspectorNote"'));
    expect(note).toContain('class="inspector-note"');
    expect(note).not.toContain('role=');
  });

  describe('while the restore looks for the component', () => {
    const finding = 'Finding user-card on the reloaded page…';

    it('shows the finding note and no detached notice', async () => {
      await start(cards('a'));
      tab.selectTreeNode('a4');
      await reload(snapshot([node('b1', 'app')]));
      expect([tab.isStale, tab.inspectorReadonly, tab.inspectorNote]).toEqual([false, true, finding]);
      expect(announced(finding)).toBe(1);
      expect(announced('This component is no longer on the page.')).toBe(0);
    });

    it('drops the note when a later tree has the component', async () => {
      await start(cards('a'));
      tab.selectTreeNode('a4');
      await reload(snapshot([node('b1', 'app')]));
      debugHost.getComponentTreeV2.mockResolvedValue(cards('c'));
      await tab.loadComponentTree();
      expect([tab.selectedKey, tab.isStale, tab.inspectorReadonly, tab.inspectorNote]).toEqual(['c4', false, false, null]);
    });

    describe('while it measures the startup of the selected component', () => {
      const measure = async (next: ReturnType<typeof snapshot>) => {
        debugHost.reloadAndRecord = mock().mockResolvedValue(true);
        debugHost.getProfilingStatus = mock().mockResolvedValue({ recording: true, activities: 1, spans: 1, truncated: false });
        debugHost.stopProfiling = mock().mockResolvedValue({ version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 9, truncated: false, otherRequests: [], activities: [{ index: 0, start: 0, end: 9, trigger: { kind: 'updates', text: '' }, spans: [{ id: 1, parent: null, kind: 'activate', label: 'activate', componentId: 'c4', name: 'user-card', start: 0, end: 9 }] }] });
        debugHost.getPageUrl = mock().mockResolvedValue('');
        await start(cards('a'));
        tab.selectTreeNode('a4');
        tab.measureStartup();
        await flush();
        await reload(next);
      };
      const poll = async (times: number) => {
        for (let i = 0; i < times; i++) {
          jest.advanceTimersByTime(MEASURE_POLL_MS);
          for (let n = 0; n < 6; n++) await flush();
        }
      };

      it('looks for it without a limit, then selects it and shows its startup', async () => {
        await measure(snapshot([node('b1', 'app')]));
        await poll(20);
        expect([tab.startup.waiting, tab.inspectorNote, tab.restoreNote]).toEqual([true, null, null]);
        debugHost.getComponentTreeV2.mockResolvedValue(cards('c'));
        tab.startup.onTreeChanged();
        await poll(3);
        expect([tab.selectedKey, tab.startup.running]).toEqual(['c4', null]);
        expect(tab.shownStartup).toMatchObject({ id: 'c4', startup: { start: 0, end: 9 }, notes: [] });
        expect(debugHost.reloadAndRecord).toHaveBeenCalledTimes(1);
      });

      it('Stop selects the closest ancestor, as a reload does', async () => {
        await measure(snapshot([node('b1', 'app')]));
        await poll(5);
        await tab.startup.stop();
        expect(tab.selectedKey).toBe('b1');
        expect(tab.startup.error).toBe('user-card did not start while recording.');
        expect(tab.restoreNote).toContain('user-card is not on the reloaded page.');
      });

      it('ends when the user picks another row', async () => {
        await measure(snapshot([node('b1', 'app')]));
        await poll(5);
        tab.onSelect('b1');
        expect([tab.startup.running, tab.selectedKey]).toEqual([null, 'b1']);
        expect(debugHost.stopProfiling).toHaveBeenCalledTimes(1);
      });

      const stopWithOpenRead = async () => {
        await measure(cards('c'));
        await poll(1);
        let answer!: (tree: unknown) => void;
        debugHost.getComponentTreeV2.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
        const stopped = tab.startup.stop();
        await flush();
        return async (tree: unknown) => {
          answer(tree);
          await stopped;
        };
      };

      it('keeps the row picked while the tree is read for the result', async () => {
        const answer = await stopWithOpenRead();
        tab.onSelect('c3');
        await answer(cards('c'));
        expect([tab.selectedKey, tab.startup.running, tab.startup.measured]).toEqual(['c3', null, null]);
      });

      it('does not select the first component when another one is measured before the first tree read answers', async () => {
        const answer = await stopWithOpenRead();
        tab.onSelect('c3');
        tab.measureStartup();
        await answer(cards('c'));
        expect([tab.selectedKey, tab.startup.running, tab.startup.measured]).toEqual(['c3', 'user-card', null]);
        expect(debugHost.reloadAndRecord).toHaveBeenCalledTimes(2);
      });

      it('keeps finding the component when the page was left while the tree is read for the result', async () => {
        const answer = await stopWithOpenRead();
        navigated();
        await answer(snapshot([node('d1', 'app')]));
        expect(tab.findingNote).toBe(finding);
        expect([tab.startup.running, tab.startup.measured]).toEqual([null, null]);
      });
    });

    it('takes a startup from the Profiler recording of this page without a reload, and is blocked while that one runs', async () => {
      debugHost.reloadAndRecord = mock();
      await start(cards('a'));
      const spans = [{ id: 1, parent: null, kind: 'activate', label: 'activate', componentId: 'a4', name: 'user-card', start: 0, end: 9 }];
      const profilerTab = { recording: false, pageProfile: { page: { aureliaVersion: 2 }, profile: { activities: [{ spans }] } } };
      Object.assign(tab.shell!, { profilerTab });
      tab.selectTreeNode('a4');
      expect(tab.shownStartup).toMatchObject({ id: 'a4', startup: { end: 9 } });
      expect(tab.startupBlocked).toBeNull();
      profilerTab.recording = true;
      expect(tab.startupBlocked).toBe('Stop the running recording first.');
      tab.selectTreeNode('a3');
      expect(tab.shownStartup).toBeNull();
      expect(debugHost.reloadAndRecord).not.toHaveBeenCalled();
    });

    it('drops the note and the old tree choice when the time runs out', async () => {
      await start(cards('a'));
      tab.selectTreeNode('a4');
      await reload(snapshot([node('b1', 'other-app')]));
      jest.advanceTimersByTime(RESTORE_MS);
      expect([tab.selectedKey, tab.isStale, tab.inspectorNote]).toEqual([null, false, null]);
      expect(announced('This component is no longer on the page.')).toBe(0);
    });
  });

  it('Latest tree read wins: an earlier read answering last leaves the restored row selected', async () => {
    await start(cards('a'));
    tab.selectTreeNode('a4');
    const answers: Array<(value: unknown) => void> = [];
    debugHost.getComponentTreeV2.mockImplementation(() => new Promise((resolve) => answers.push(resolve)));
    navigated();
    const earlier = tab.loadComponentTree();
    const later = tab.loadComponentTree();
    answers[1](cards('b'));
    await later;
    expect(tab.selectedKey).toBe('b4');
    answers[0](snapshot([node('b1', 'app', [node('b2', 'repeat', [node('b3', 'user-card')])])]));
    await earlier;
    expect(tab.selectedKey).toBe('b4');
    expect(tab.items.flatMap(function ids(item): string[] { return [item.id, ...item.children.flatMap(ids)]; })).toContain('b4');
    expect(tab.busy).toBe(false);
  });

  describe('a new frame list', () => {
    const top = { url: null, label: 'Top frame', title: '', apps: 1, version: 2 as const, inspectable: true };
    const frame = { url: 'http://localhost/frame.html', label: 'localhost/frame.html', title: 'Frame', apps: 1, version: 2 as const, inspectable: true };
    const reads = () => debugHost.getComponentTreeV2.mock.calls.length;

    it('reads no tree when only the top frame title or apps changed, and keeps the navigation retry timer', async () => {
      await start(cards('a'));
      tab.shell!.frames = [top];
      tab.onFramesChanged();
      jest.advanceTimersByTime(0);
      await flush();
      const before = reads();
      navigated();
      tab.shell!.frames = [{ ...top, title: 'Reloaded', apps: 0 }];
      tab.onFramesChanged();
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS - 1);
      await flush();
      expect(reads()).toBe(before);
      jest.advanceTimersByTime(1);
      await flush();
      expect(reads()).toBe(before + 1);
    });

    it('reads the tree when a frame row comes or goes', async () => {
      await start(cards('a'));
      const before = reads();
      tab.shell!.frames = [top, frame];
      tab.onFramesChanged();
      jest.advanceTimersByTime(0);
      await flush();
      expect(reads()).toBeGreaterThan(before);
      const added = reads();
      tab.shell!.frames = [top];
      tab.onFramesChanged();
      jest.advanceTimersByTime(0);
      await flush();
      expect(reads()).toBeGreaterThan(added);
    });
  });

  describe('a click on the previous page tree', () => {
    it('selects the clicked path in the first new tree with new ids, without a reload note', async () => {
      await start(cards('a'));
      debugHost.getComponentTreeV2.mockResolvedValue(cards('b'));
      navigated();
      tab.onSelect('a4');
      expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
      tab.followShell();
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
      expect(tab.selectedKey).toBe('b4');
      expect(debugHost.selectComponentByKey).toHaveBeenLastCalledWith('b4');
      expect(tab.restoreNote).toBeNull();
    });

    it('replaces the path of a running reload restore', async () => {
      await start(cards('a'));
      tab.selectTreeNode('a4');
      debugHost.getComponentTreeV2.mockResolvedValue(cards('b'));
      navigated();
      tab.onSelect('a3');
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
      expect(tab.selectedKey).toBe('b3');
    });

    it('opening a row of the previous page tree also finds its path in the new tree', async () => {
      await start(cards('a'));
      debugHost.revealInElements = mock().mockResolvedValue(true);
      debugHost.getComponentTreeV2.mockResolvedValue(cards('b'));
      navigated();
      tab.onOpen('a4');
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
      expect(tab.selectedKey).toBe('b4');
    });

    it('a cross-tab selection is no click on the old tree and keeps its id', async () => {
      await start(cards('a'));
      debugHost.getComponentTreeV2.mockResolvedValue(snapshot([node('a1', 'app', [node('a2', 'repeat', [node('a5', 'user-card'), node('a3', 'user-card')])])]));
      navigated();
      tab.selectComponent('a3');
      expect(debugHost.selectComponentByKey).toHaveBeenLastCalledWith('a3');
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
      expect(tab.selectedKey).toBe('a3');
    });

    it('a click on the new tree ends the restore', async () => {
      await start(cards('a'));
      tab.selectTreeNode('a4');
      await reload(snapshot([node('b1', 'app')]));
      tab.selectTreeNode('b1');
      debugHost.getComponentTreeV2.mockResolvedValue(cards('c'));
      await tab.loadComponentTree();
      expect(tab.selectedKey).toBe('b1');
    });
  });

  it('keeps the tree and the selection when only the selected frame reloads', async () => {
    await start(cards('a'));
    tab.selectTreeNode('a4');
    const reads = debugHost.getComponentTreeV2.mock.calls.length;
    navigated(true);
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
    expect([tab.selectedKey, tab.restoreNote, debugHost.getComponentTreeV2.mock.calls.length]).toEqual(['a4', null, reads]);
  });

  it('selects nothing and says nothing when no tree arrives', async () => {
    await start(cards('a'));
    tab.selectTreeNode('a4');
    debugHost.getComponentTreeV2.mockResolvedValue({ error: 'hook not ready' });
    navigated();
    jest.advanceTimersByTime(5000);
    await flush();
    expect(tab.selectedKey).toBeNull();
    expect(tab.restoreNote).toBeNull();
  });
});
