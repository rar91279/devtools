import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentsTab, MAX_FRAME_ROWS } from '@/panel/tabs/components-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { ComponentNode, InspectedFrame } from '@/shared/types';
import type { TreeItem } from '@/sidebar/components/tree-view';

const node = (componentId: string, name: string, children: ComponentNode[] = []): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
const snapshot = (...apps: ComponentNode[]) => ({ version: 2 as const, apps, generatedAt: 0 });

const SAME = 'http://localhost:4173/';
const CROSS = 'http://localhost:4174/';
const TOP: InspectedFrame = { url: null, label: 'Top frame', title: 'http://localhost:4173/frames.html', apps: 1, version: 2, inspectable: true };
const frame = (url: string, extra: Partial<InspectedFrame> = {}): InspectedFrame => ({ url, label: url.slice(7), title: url, apps: 1, version: 2, inspectable: true, ...extra });

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

function find(items: TreeItem[], id: string): TreeItem | null {
  for (const item of items) {
    const found = item.id === id ? item : find(item.children, id);
    if (found) return found;
  }
  return null;
}

describe('ComponentsTab frame rows', () => {

  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;
  let shell: any;
  let trees: Record<string, ReturnType<typeof snapshot>>;

  beforeEach(() => {
    jest.useFakeTimers();
    trees = {
      top: snapshot(node('aui-1', 'app', [node('aui-2', 'frame-host'), node('aui-3', 'counter')])),
      [SAME]: snapshot(node('aui-1', 'app', [node('aui-3', 'counter')])),
      [CROSS]: snapshot(node('aui-1', 'app')),
    };
    debugHost = {
      getComponentTreeV2: mock(async (_options: unknown, frameURL?: string | null) => trees[frameURL ?? 'top']),

      getItemTexts: mock().mockResolvedValue({}),
      getFrameHosts: mock().mockResolvedValue([{ src: SAME, ownerId: 'aui-2' }, { src: CROSS, ownerId: null }]),
      readFrames: mock().mockResolvedValue(true),
      selectComponentByKey: mock(),
      revealInElements: mock().mockResolvedValue(true),
      getErrorCounts: mock().mockResolvedValue({}),
      getWarningCounts: mock().mockResolvedValue({}),
      getUpdateCounts: mock().mockResolvedValue({}),
      unwatchComponent: mock().mockResolvedValue(true),
    };
    announcer = new Announcer();
    shell = {
      selectedComponentKey: null,
      selectedFrame: null,
      frames: [TOP, frame(SAME), frame(CROSS)],
      followFrame: mock(async (url: string | null) => {
        shell.selectedFrame = url;
      }),
      refreshFrames: mock(),
      refreshConsoleSlots: mock(),
      onUpdateCounts: mock(() => mock()),
      onErrors: mock(() => mock()),
      onTimelineRows: mock(() => mock()),
      onActivations: mock(() => mock()),
      onPageNavigated: mock(() => mock()),
      onTreeChanged: mock(() => mock()),
    };
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
    tab.activate(shell);
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  it('leaves the router attributes of each frame out by the Aurelia version of that frame', async () => {
    const attr = (id: string, name: string): ComponentNode => ({ ...node(id, name), kind: 'custom-attribute' });
    trees.top = snapshot(node('aui-1', 'app', [attr('aui-4', 'load'), attr('aui-5', 'route-href')]));
    trees[SAME] = snapshot(node('aui-1', 'app', [attr('aui-4', 'load'), attr('aui-5', 'route-href')]));
    shell.frames = [TOP, frame(SAME, { version: 1 })];
    tab.attaching();
    await flush();
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    const names = (id: string) => find(tab.shownItems, id)!.children.map((item) => item.label).filter((label) => !label.startsWith('iframe'));
    expect([names('aui-1'), names(`aui-1@${SAME}`)]).toEqual([['route-href'], ['load']]);
  });

  it('Owner placement: a frame row is the last child of the component that renders its iframe, else at the end of the top level', async () => {
    await tab.loadComponentTree();
    const host = find(tab.items, 'aui-2')!;
    expect(host.children.map((item) => item.id)).toEqual([`frame@${SAME}`]);
    expect(tab.items.map((item) => item.id)).toEqual(['aui-1', `frame@${CROSS}`]);
    const row = host.children[0];
    expect([row.label, row.title, row.badges!.map((b) => b.text), row.lazy, row.collapsed, row.highlightId]).toEqual(['iframe localhost:4173/', SAME, ['Aurelia 2'], true, true, null]);
  });

  it('a link of the inspector selects the row of the selected frame, not the row of the top page with the same id', async () => {
    shell.selectedFrame = SAME;
    shell.selectComponent = mock();
    tab.selectOfFrame('aui-3');
    shell.selectedFrame = null;
    tab.selectOfFrame('aui-3');
    expect(shell.selectComponent.mock.calls).toEqual([[`aui-3@${SAME}`], ['aui-3']]);
  });

  it('No iframes: no owner read, no frame row and the top tree read alone', async () => {
    shell.frames = [TOP];
    await tab.loadComponentTree();
    expect(debugHost.getFrameHosts).not.toHaveBeenCalled();
    expect(debugHost.getComponentTreeV2.mock.calls).toEqual([[{ cached: false }, null]]);
    expect(tab.items.map((item) => item.id)).toEqual(['aui-1']);
  });

  it('Lazy read: a collapsed frame is not read; expanding reads it once with keys id@<frame URL>', async () => {
    await tab.loadComponentTree();
    expect(debugHost.getComponentTreeV2.mock.calls.map((call: unknown[]) => call[1])).toEqual([null]);
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    expect(debugHost.readFrames).toHaveBeenLastCalledWith([SAME]);
    expect(debugHost.getComponentTreeV2.mock.calls.map((call: unknown[]) => call[1])).toEqual([null, null, SAME]);
    const row = find(tab.items, `frame@${SAME}`)!;
    expect(row.lazy).toBe(false);
    expect(row.children.map((item) => item.id)).toEqual([`aui-1@${SAME}`]);
    expect(row.children[0].children.map((item) => item.id)).toEqual([`aui-3@${SAME}`]);

    tab.onToggle(`frame@${SAME}`, false);
    await flush();
    expect(debugHost.readFrames).toHaveBeenLastCalledWith([]);
    expect(find(tab.items, `frame@${SAME}`)!.children).toEqual([]);
  });

  it('has:dirty asks the top frame and each expanded frame, and keys the answers by frame', async () => {
    debugHost.getDirtyChecked = mock(async (frameURL: string | null) => (frameURL ? ['aui-3'] : { error: 'unavailable' }));
    await tab.loadComponentTree();
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    tab.setSearch('has:dirty');
    await flush();
    expect(debugHost.getDirtyChecked.mock.calls).toEqual([[null], [SAME]]);
    const matches = (id: string) => tab.search.test!(find(tab.items, id)!);
    expect([matches('aui-3'), matches(`aui-3@${SAME}`), matches(`aui-1@${SAME}`)]).toEqual([false, true, false]);
  });

  it('paletteRows lists the shown component rows in tree order, frame rows named as detail', async () => {
    await tab.loadComponentTree();
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    expect(tab.paletteRows()).toEqual([
      { id: 'aui-1', name: 'app' },
      { id: 'aui-2', name: 'frame-host' },
      { id: `aui-1@${SAME}`, name: 'app', detail: 'iframe localhost:4173/' },
      { id: `aui-3@${SAME}`, name: 'counter', detail: 'iframe localhost:4173/ · in app · 1 of 2' },
      { id: 'aui-3', name: 'counter', detail: 'in app · 2 of 2' },
    ]);
  });

  it('reads the item texts of each frame that repeats a component', async () => {
    const user = (componentId: string): ComponentNode => ({ componentId, name: 'user-card', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] });
    trees[SAME].apps[0].children = [{ ...user('aui-8'), name: 'repeat', kind: 'template-controller', children: [user('aui-9')] }];
    debugHost.getItemTexts.mockImplementation(async (frame: string | null) => (frame === SAME ? { 'aui-9': 'John Doe' } : { error: 'gone' }));
    await tab.loadComponentTree();
    expect(debugHost.getItemTexts.mock.calls).toEqual([]);
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    await flush();
    expect(debugHost.getItemTexts.mock.calls).toEqual([[SAME]]);
    expect(find(tab.items, `aui-9@${SAME}`)!.itemText).toBe('John Doe');
  });

  it('A frame DevTools cannot evaluate is listed but does not expand', async () => {
    shell.frames = [TOP, frame(CROSS, { label: 'localhost:4174/ (cannot inspect)', inspectable: false, apps: 0, version: null })];
    await tab.loadComponentTree();
    const row = find(tab.items, `frame@${CROSS}`)!;
    expect([row.label, row.lazy, row.badges]).toEqual(['iframe localhost:4174/ (cannot inspect)', undefined, []]);
  });

  it('lists at most 8 frame rows, then a muted row with the rest', async () => {
    shell.frames = [TOP, ...Array.from({ length: 10 }, (_, i) => frame(`http://localhost:${5000 + i}/`))];
    debugHost.getFrameHosts.mockResolvedValue([]);
    await tab.loadComponentTree();
    expect(tab.items.filter((item) => item.id.startsWith('frame@')).length).toBe(8);
    expect(tab.items.at(-1)).toMatchObject({ label: '2 more frames not listed', className: 'frames-more', highlightId: null });
  });

  it('a selected "more frames" row hides the inspector and says why the frames are missing', async () => {
    await tab.loadComponentTree();
    tab.selectTreeNode('frames-more');
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    expect(tab.frameRowSelected).toBe(true);
    expect(tab.inspectorNote).toBe(`The tree lists the first ${MAX_FRAME_ROWS} frames only.`);
  });

  it('Top frame without an app: the frame rows start expanded and are read', async () => {
    trees.top = snapshot();
    shell.frames = [{ ...TOP, apps: 0, version: null }, frame(SAME)];
    debugHost.getFrameHosts.mockResolvedValue([{ src: SAME, ownerId: null }]);
    await tab.loadComponentTree();
    await flush();
    expect(tab.error).toBeNull();
    const row = find(tab.items, `frame@${SAME}`)!;
    expect(row.collapsed).toBe(false);
    expect(row.children.map((item) => item.id)).toEqual([`aui-1@${SAME}`]);
  });

  it('Same ids in two frames: selecting a row in a frame follows its frame and selects the raw id there', async () => {
    await tab.loadComponentTree();
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    tab.selectTreeNode(`aui-3@${SAME}`);
    await flush();
    expect(shell.followFrame).toHaveBeenCalledWith(SAME);
    expect(debugHost.selectComponentByKey).toHaveBeenLastCalledWith('aui-3');
    shell.selectedComponentKey = 'aui-3';
    expect(tab.selectedKey).toBe(`aui-3@${SAME}`);

    tab.selectTreeNode('aui-3');
    await flush();
    expect(shell.followFrame).toHaveBeenLastCalledWith(null);
    expect(debugHost.selectComponentByKey).toHaveBeenLastCalledWith('aui-3');
    expect(tab.selectedKey).toBe('aui-3');
  });

  it('top rows highlight and reveal in the top frame while an iframe is selected', async () => {
    await tab.loadComponentTree();
    shell.selectedFrame = SAME;
    tab.onStarsChanged();
    expect(find(tab.items, 'aui-3')!.highlightId).toBe('aui-3@');
    tab.openTreeNode('aui-3');
    expect(debugHost.revealInElements).toHaveBeenCalledWith('aui-3@');
  });

  it('a selected frame row says how to see its app and selects no component', async () => {
    await tab.loadComponentTree();
    tab.selectTreeNode(`frame@${SAME}`);
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    expect(tab.frameRowSelected).toBe(true);
    expect(tab.inspectorNote).toBe('This row is an iframe. Expand it to see its app.');
  });

  it('selecting a component of a collapsed frame expands the frame and selects it once read', async () => {
    await tab.loadComponentTree();
    tab.selectComponent(`aui-3@${SAME}`);
    await flush();
    expect(debugHost.readFrames).toHaveBeenLastCalledWith([SAME]);
    expect(debugHost.selectComponentByKey).toHaveBeenLastCalledWith('aui-3');
  });

  it('keeps a frame whose hook is not there yet, and stops reading a frame that fails', async () => {
    await tab.loadComponentTree();
    trees[SAME] = null as any;
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    expect(debugHost.readFrames).toHaveBeenLastCalledWith([SAME]);
    debugHost.getComponentTreeV2.mockImplementation(async (_o: unknown, frameURL?: string | null) => (frameURL === SAME ? { error: 'gone' } : trees.top));
    await tab.loadComponentTree();
    await flush();
    expect(debugHost.readFrames).toHaveBeenLastCalledWith([]);
    expect(shell.refreshFrames).toHaveBeenCalled();
  });

  it('keeps reading the frame of the selection after its row is collapsed, so the selection is not detached', async () => {
    await tab.loadComponentTree();
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    tab.selectTreeNode(`aui-3@${SAME}`);
    await flush();
    tab.onToggle(`frame@${SAME}`, false);
    await tab.loadComponentTree();
    expect(find(tab.items, `aui-3@${SAME}`)).not.toBeNull();
    expect(tab.isStale).toBe(false);
    expect(debugHost.unwatchComponent).not.toHaveBeenCalled();
  });

  it('a tree change in another frame reads the tree again', async () => {
    await tab.loadComponentTree();
    const reads = debugHost.getComponentTreeV2.mock.calls.length;
    tab.onFrameTreeChanged();
    jest.advanceTimersByTime(200);
    await flush();
    expect(debugHost.getComponentTreeV2.mock.calls.length).toBe(reads + 1);
  });

  it('update counts from an iframe land on its rows', async () => {
    let push: (counts: Record<string, number>, replace: boolean) => void = () => {};
    shell.onUpdateCounts = mock((fn: typeof push) => ((push = fn), mock()));
    shell.updateHighlight = true;
    tab.attaching();
    await tab.loadComponentTree();
    tab.onToggle(`frame@${SAME}`, true);
    await flush();
    shell.selectedFrame = SAME;
    push({ 'aui-3': 2 }, false);
    jest.advanceTimersByTime(300);
    expect(find(tab.items, `aui-3@${SAME}`)!.badges!.some((b) => b.text === '2 updates')).toBe(true);
    expect(find(tab.items, 'aui-3')!.badges!.some((b) => b.count)).toBe(false);
  });
});
