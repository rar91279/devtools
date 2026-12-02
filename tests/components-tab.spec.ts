import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, Registration } from 'aurelia';
import { ComponentsTab } from '@/panel/tabs/components-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';

describe('ComponentsTab', () => {
  let app: any;
  let debugHost: any;
  let announcer: Announcer;

  beforeEach(() => {
    jest.useFakeTimers();
    debugHost = {
      getComponentTree: mock().mockResolvedValue([]),
      selectComponentByKey: mock(),
      onRuntimeMessage: mock().mockReturnValue(mock()),
    };
    announcer = new Announcer();
    app = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
  });

  afterEach(() => {
    announcer.dispose();
    jest.useRealTimers();
  });

  it('loads the tree on attach, reloads on tree changes and stops listening on detach', async () => {
    const unsubscribe = mock();
    let onTreeChange: () => void = () => {};
    debugHost.onRuntimeMessage.mockImplementation((type: string, handler: () => void) => {
      if (type === 'au-devtools:tree-change') onTreeChange = handler;
      return unsubscribe;
    });
    app.attaching();
    expect(debugHost.getComponentTree).toHaveBeenCalledTimes(1);
    onTreeChange();
    expect(debugHost.getComponentTree).toHaveBeenCalledTimes(2);
    app.detaching();
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('announces tree refreshes through the throttled announcer', async () => {
    debugHost.getComponentTree.mockResolvedValue([{ key: 'a', name: 'a', hasChildren: false, childCount: 0 }]);
    await app.loadComponentTree();
    expect(announcer.message).toBe('Component tree updated, 1 components');
  });

  it('builds the breadcrumb to the selected component', () => {
    app.componentTree = [
      { key: 'app', name: 'my-app', hasChildren: true, childCount: 1, children: [{ key: 'card', name: 'user-card', hasChildren: false, childCount: 0 }] },
    ];
    app.activate({ selectedComponentKey: 'card' });
    expect(app.breadcrumb.map((node: any) => node.name)).toEqual(['my-app', 'user-card']);
    app.activate({ selectedComponentKey: 'missing' });
    expect(app.breadcrumb).toEqual([]);
  });

describe('component tree', () => {
  const tree = () => [
    { key: 'app', name: 'app', tagName: 'app', type: 'custom-element', hasChildren: true, childCount: 1, children: [
      { key: 'child', name: 'child', tagName: 'child', type: 'custom-element', hasChildren: false, childCount: 0 },
    ] },
    { key: 'footer', name: 'footer', tagName: 'footer', type: 'custom-attribute', hasChildren: false, childCount: 0 },
  ];

  it('loadComponentTree stores the tree and tolerates failures', async () => {
    debugHost.getComponentTree.mockResolvedValue(tree());
    await app.loadComponentTree();
    expect(app.componentTree).toHaveLength(2);
    expect(app.hasComponentTree).toBe(true);
    expect(app.componentTreeCount).toBe(3);

    debugHost.getComponentTree.mockRejectedValue(new Error('boom'));
    await app.loadComponentTree();
    expect(app.componentTree).toEqual([]);
    expect(app.hasComponentTree).toBe(false);
  });

  it('treeRows follows expansion state', () => {
    app.componentTree = tree();
    expect(app.treeRows.map((r: any) => r.node.key)).toEqual(['app', 'footer']);

    app.toggleTreeNode(app.componentTree[0]);
    expect(app.treeRows.map((r: any) => `${r.node.key}@${r.depth}`)).toEqual(['app@0', 'child@1', 'footer@0']);
    expect(app.isTreeNodeExpanded(app.componentTree[0])).toBe(true);

    app.toggleTreeNode(app.componentTree[0]);
    expect(app.treeRows).toHaveLength(2);
  });

  it('toggleTreeNode ignores leaves and stops propagation', () => {
    const event = { stopPropagation: mock() } as any;
    app.toggleTreeNode({ key: 'leaf', hasChildren: false }, event);
    expect(event.stopPropagation).toHaveBeenCalled();
    expect(app.isTreeNodeExpanded({ key: 'leaf' })).toBe(false);
  });

  it('selectTreeNode selects through the host', () => {
    app.selectTreeNode({ key: 'my-component', name: 'MyComponent' });
    expect(app.selectedTreeNodeKey).toBe('my-component');
    expect(app.isTreeNodeSelected({ key: 'my-component' })).toBe(true);
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('my-component');
  });

  it('supports keyboard interaction on tree rows', () => {
    const node = { key: 'app', name: 'app', hasChildren: true };
    const key = (k: string) => ({ key: k, preventDefault: mock() }) as any;

    app.onTreeKeydown(key('ArrowRight'), node);
    expect(app.expandedTreeKeys.app).toBe(true);
    app.onTreeKeydown(key('ArrowLeft'), node);
    expect(app.expandedTreeKeys.app).toBe(false);
    app.onTreeKeydown(key('Enter'), node);
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('app');
    app.onTreeKeydown(key(' '), node);
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(2);
  });

});

});

describe('ComponentsTab selection highlight', () => {
  it('keeps a clicked row highlighted until the inspected selection changes', () => {
    const shell = { selectedComponentKey: 'a' as string | null };
    const tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, { selectComponentByKey: mock() }))
      .get(ComponentsTab) as any;
    tab.activate(shell);
    expect(tab.selectedKey).toBe('a');
    tab.selectTreeNode({ key: 'b' });
    expect(tab.selectedKey).toBe('b');
    shell.selectedComponentKey = 'c';
    expect(tab.selectedKey).toBe('c');
  });
});
