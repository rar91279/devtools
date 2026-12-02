import { describe, it, expect, beforeEach, afterEach, mock, spyOn, jest } from 'bun:test';
import './setup';
import { DI } from 'aurelia';
import type { AureliaInfo, IControllerInfo } from '@/shared/types';
import { SidebarApp } from '@/sidebar/sidebar-app';

function stubSidebarDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    attach: mock(),
    detach: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    getThemeName: mock().mockReturnValue('default'),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue({ state: 'detected', version: 2 }),
    startElementPicker: mock(),
    stopElementPicker: mock(),
    startPropertyWatching: mock(),
    stopPropertyWatching: mock(),
    updateValues: mock(),
    revealInElements: mock(),
    searchComponents: mock().mockResolvedValue([]),
    selectComponentByKey: mock(),
    getLifecycleHooks: mock().mockResolvedValue(null),
    getComputedProperties: mock().mockResolvedValue([]),
    getEnhancedDISnapshot: mock().mockResolvedValue(null),
    getRouteInfo: mock().mockResolvedValue(null),
    getSlotInfo: mock().mockResolvedValue(null),
    getTemplateSnapshot: mock().mockResolvedValue(null),
    getComponentTree: mock().mockResolvedValue([]),
    startInteractionRecording: mock().mockResolvedValue(true),
    stopInteractionRecording: mock().mockResolvedValue(true),
    clearInteractionLog: mock(),
    evaluateExpression: mock().mockResolvedValue({ success: true, value: 1, type: 'number' }),
    getExpandedValue: mock().mockResolvedValue(null),
    ...overrides,
  };
}

function ci(name: string, key?: string): IControllerInfo {
  return { name, key: key ?? name, aliases: [], bindables: [], properties: [] };
}

function ai(element: IControllerInfo | null, attrs: IControllerInfo[] = []): AureliaInfo {
  return { customElementInfo: element, customAttributesInfo: attrs };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe('SidebarApp', () => {
  let app: any;
  let debugHost: ReturnType<typeof stubSidebarDebugHost>;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    debugHost = stubSidebarDebugHost();
    app = DI.createContainer().get(SidebarApp);
    app.debugHost = debugHost;
  });

  describe('lifecycle', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('attaching wires the host, restores preferences and starts polling', async () => {
      localStorage.setItem('au-devtools.followChromeSelection', 'false');
      app.attaching();

      expect(debugHost.attach).toHaveBeenCalledWith(app);
      expect(app.followChromeSelection).toBe(false);
      expect(debugHost.onRuntimeMessage).toHaveBeenCalledTimes(2);
      expect(debugHost.getComponentTree).toHaveBeenCalled();

      jest.advanceTimersByTime(2000);
      expect(debugHost.getDetectionState).toHaveBeenCalledTimes(2);
    });

    it('applies the DevTools theme to the document root', () => {
      debugHost.getThemeName.mockReturnValue('dark');
      app.attaching();
      expect(document.documentElement.classList.contains('dark')).toBe(true);

      debugHost.getThemeName.mockReturnValue('default');
      app.attaching();
      expect(document.documentElement.classList.contains('dark')).toBe(false);
      expect(document.documentElement.classList.contains('light')).toBe(true);
    });

    it('follows the OS preference outside DevTools and updates on change', () => {
      const listeners: Array<() => void> = [];
      const query = { matches: true, addEventListener: (_: string, fn: () => void) => listeners.push(fn), removeEventListener: mock() };
      const matchMedia = spyOn(window, 'matchMedia').mockReturnValue(query as any);
      debugHost.getThemeName.mockReturnValue(null);
      app.attaching();
      expect(document.documentElement.className).toBe('dark');

      query.matches = false;
      listeners.forEach((fn) => fn());
      expect(document.documentElement.className).toBe('light');

      app.detaching();
      expect(query.removeEventListener).toHaveBeenCalled();
      matchMedia.mockRestore();
    });

    it('detaching removes subscriptions, timers and the host binding', () => {
      const unsubscribe = mock();
      debugHost.onRuntimeMessage.mockReturnValue(unsubscribe);
      app.attaching();

      app.detaching();
      jest.advanceTimersByTime(5000);

      expect(unsubscribe).toHaveBeenCalledTimes(2);
      expect(debugHost.detach).toHaveBeenCalled();
      expect(debugHost.getDetectionState).toHaveBeenCalledTimes(1);
    });

    it('routes runtime messages to the matching handlers', () => {
      const handlers: Record<string, (message: any) => void> = {};
      debugHost.onRuntimeMessage.mockImplementation((type: string, handler: any) => {
        handlers[type] = handler;
        return mock();
      });
      app.attaching();
      handlers['au-devtools:tree-change']({});
      expect(debugHost.getComponentTree).toHaveBeenCalledTimes(2);

      const bindable = { name: 'count', value: 0, type: 'number' };
      app.selectedElement = { ...ci('c', 'k'), bindables: [bindable] };
      handlers['au-devtools:property-change']({
        changes: [{ componentKey: 'k', propertyName: 'count', newValue: 3 }],
        snapshot: { componentKey: 'k' },
      });
      expect(bindable.value).toBe(3);
    });

    it('stops polling once the extension runtime is gone', () => {
      app.attaching();
      debugHost.isRuntimeAvailable.mockReturnValue(false);

      jest.advanceTimersByTime(2000);
      jest.advanceTimersByTime(2000);

      expect(app.extensionInvalidated).toBe(true);
      expect(debugHost.getDetectionState).toHaveBeenCalledTimes(1);
    });
  });

  describe('detection', () => {
    it('maps the page state into the view', async () => {
      debugHost.getDetectionState.mockResolvedValue({ state: 'detected', version: 1 });
      await app.refreshDetectionState();
      expect(app.detectionState).toBe('detected');
      expect(app.aureliaVersion).toBe(1);
      expect(app.versionLabel).toBe('Aurelia 1');

      debugHost.getDetectionState.mockResolvedValue({ state: 'disabled', version: null });
      await app.refreshDetectionState();
      expect(app.detectionState).toBe('disabled');
      expect(app.aureliaVersion).toBeNull();

      debugHost.getDetectionState.mockResolvedValue({ state: 'not-found', version: null });
      await app.refreshDetectionState();
      expect(app.detectionState).toBe('not-found');

      debugHost.getDetectionState.mockResolvedValue({ state: null, version: null });
      await app.refreshDetectionState();
      expect(app.detectionState).toBe('checking');
    });

    it('ignores a missing snapshot', async () => {
      app.detectionState = 'detected';
      debugHost.getDetectionState.mockResolvedValue(null);
      await app.refreshDetectionState();
      expect(app.detectionState).toBe('detected');
    });

    it('loads the tree and syncs selection when Aurelia appears', async () => {
      app.detectionState = 'checking';
      await app.refreshDetectionState();
      expect(debugHost.getComponentTree).toHaveBeenCalledTimes(1);
      expect(debugHost.refreshSelection).toHaveBeenCalledTimes(1);

      await app.refreshDetectionState();
      expect(debugHost.getComponentTree).toHaveBeenCalledTimes(1);
    });

    it('exposes the detection status through view-model accessors', () => {
      app.detectionState = 'not-found';
      app.hasPreHook = true;
      expect(app.status.notice).toBe('not-found');
      app.detectionState = 'detected';
      expect(app.isDetected).toBe(true);
      app.extensionInvalidated = true;
      expect(app.isDetected).toBe(false);
      expect(app.status.notice).toBe('invalidated');
    });

    it('checkExtensionInvalidated reflects the runtime', () => {
      expect(app.checkExtensionInvalidated()).toBe(false);
      debugHost.isRuntimeAvailable.mockReturnValue(false);
      expect(app.checkExtensionInvalidated()).toBe(true);
      expect(app.extensionInvalidated).toBe(true);
    });
  });

  describe('onElementPicked', () => {
    it('selects a custom element and its attributes', () => {
      const element = ci('my-component', 'my-key');
      const attr = ci('tooltip', 'tooltip-key');

      app.onElementPicked(ai(element, [attr]));

      expect(app.selectedElement).toBe(element);
      expect(app.selectedNodeType).toBe('custom-element');
      expect(app.selectedKindLabel).toBe('custom element');
      expect(app.selectedElementAttributes).toEqual([attr]);
      expect(app.selectedTreeNodeKey).toBe('my-key');
    });

    it('falls back to the first custom attribute', () => {
      const attr = ci('my-attr', 'attr-key');
      app.onElementPicked(ai(null, [attr]));
      expect(app.selectedElement).toBe(attr);
      expect(app.selectedNodeType).toBe('custom-attribute');
      expect(app.selectedKindLabel).toBe('custom attribute');
    });

    it('fills in missing collections so the template can bind to them', () => {
      const element = { name: 'x', key: 'x', aliases: [] } as unknown as IControllerInfo;
      app.onElementPicked(ai(element));
      expect(app.selectedElement.bindables).toEqual([]);
      expect(app.selectedElement.properties).toEqual([]);
      expect(app.selectedElement.overrideContext).toEqual([]);
    });

    it('clears selection when nothing was picked', () => {
      app.selectedElement = ci('existing');
      app.onElementPicked(null);
      expect(app.selectedElement).toBeNull();
      expect(debugHost.stopPropertyWatching).toHaveBeenCalled();
    });

    it('clears selection when the payload is empty', () => {
      app.selectedElement = ci('existing');
      app.onElementPicked(ai(null, []));
      expect(app.selectedElement).toBeNull();
    });

    it('records the binding context origin', () => {
      app.onElementPicked({ ...ai(ci('parent')), __selectedElement: 'div', __isBindingContext: true });
      expect(app.selectedElementTagName).toBe('div');
      expect(app.isShowingBindingContext).toBe(true);
    });

    it('stops the picker and watches the selected component', () => {
      app.isElementPickerActive = true;
      app.onElementPicked(ai(ci('my-component', 'component-key')));
      expect(app.isElementPickerActive).toBe(false);
      expect(debugHost.stopElementPicker).toHaveBeenCalled();
      expect(debugHost.startPropertyWatching).toHaveBeenCalledWith({ componentKey: 'component-key', pollInterval: 500 });
    });

    it('prefers the instance id as the component key', () => {
      app.onElementPicked(ai({ ...ci('c', 'def-key'), instanceId: 'aui-3' }));
      expect(app.selectedComponentKey).toBe('aui-3');
    });

    it('loads the tree when it is still empty', () => {
      app.onElementPicked(ai(ci('c')));
      expect(debugHost.getComponentTree).toHaveBeenCalled();
    });
  });

  describe('clearSelection', () => {
    it('resets everything derived from the selection', () => {
      app.selectedElement = ci('test');
      app.selectedElementAttributes = [ci('attr')];
      app.selectedElementTagName = 'div';
      app.isShowingBindingContext = true;

      app.clearSelection();

      expect(debugHost.stopPropertyWatching).toHaveBeenCalled();
      expect(app.selectedElement).toBeNull();
      expect(app.selectedElementAttributes).toEqual([]);
      expect(app.selectedElementTagName).toBeNull();
      expect(app.isShowingBindingContext).toBe(false);
    });
  });

  describe('onPropertyChanges', () => {
    it('updates bindables and properties of the selected component', () => {
      const bindable = { name: 'count', value: 0, type: 'number' };
      const property = { name: 'message', value: 'old', type: 'string' };
      app.selectedElement = { ...ci('test', 'test-key'), bindables: [bindable], properties: [property] };

      app.onPropertyChanges(
        [
          { componentKey: 'test-key', propertyName: 'count', propertyType: 'bindable', oldValue: 0, newValue: 5, timestamp: 1 },
          { componentKey: 'test-key', propertyName: 'message', propertyType: 'property', oldValue: 'old', newValue: 'new', timestamp: 1 },
        ],
        { componentKey: 'test-key', bindables: [], properties: [], timestamp: 1 }
      );

      expect(bindable.value).toBe(5);
      expect(property.value).toBe('new');
    });

    it('ignores changes for another component or without selection', () => {
      const property = { name: 'message', value: 'original', type: 'string' };
      app.selectedElement = { ...ci('selected', 'selected-key'), properties: [property] };

      app.onPropertyChanges(
        [{ componentKey: 'other', propertyName: 'message', propertyType: 'property', oldValue: 'a', newValue: 'b', timestamp: 1 }],
        { componentKey: 'other', bindables: [], properties: [], timestamp: 1 }
      );
      expect(property.value).toBe('original');

      app.selectedElement = null;
      expect(() => app.onPropertyChanges([{ propertyName: 'x' }] as any, {} as any)).not.toThrow();
    });
  });

  describe('toolbar', () => {

    it('toggleElementPicker starts and stops the page picker', () => {
      app.toggleElementPicker();
      expect(app.isElementPickerActive).toBe(true);
      expect(debugHost.startElementPicker).toHaveBeenCalled();
      app.toggleElementPicker();
      expect(app.isElementPickerActive).toBe(false);
      expect(debugHost.stopElementPicker).toHaveBeenCalled();
    });

    it('toggleFollowChromeSelection persists and resyncs when enabled', () => {
      app.toggleFollowChromeSelection();
      expect(app.followChromeSelection).toBe(false);
      expect(localStorage.getItem('au-devtools.followChromeSelection')).toBe('false');
      expect(debugHost.refreshSelection).not.toHaveBeenCalled();

      app.toggleFollowChromeSelection();
      expect(app.followChromeSelection).toBe(true);
      expect(debugHost.refreshSelection).toHaveBeenCalled();
    });
  });

  describe('search', () => {
    it('runs a search from input and opens the dropdown', async () => {
      debugHost.searchComponents.mockResolvedValue([{ key: 'comp-1', name: 'my-component', type: 'custom-element' }]);

      app.onSearchInput({ target: { value: 'My' } } as any);
      await flush();

      expect(debugHost.searchComponents).toHaveBeenCalledWith('my');
      expect(app.isSearchOpen).toBe(true);
      expect(app.activeSearchIndex).toBe(0);
      expect(app.isActiveSearchResult(0)).toBe(true);
    });

    it('drops stale results from an earlier query', async () => {
      let resolveFirst: (v: any) => void = () => {};
      debugHost.searchComponents
        .mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
        .mockResolvedValueOnce([{ key: 'b', name: 'b', type: 'custom-element' }]);

      app.onSearchInput({ target: { value: 'a' } } as any);
      app.onSearchInput({ target: { value: 'b' } } as any);
      await flush();
      resolveFirst([{ key: 'a', name: 'a', type: 'custom-element' }]);
      await flush();

      expect(app.searchResults.map((r: any) => r.key)).toEqual(['b']);
    });

    it('clears results when the query is emptied', () => {
      app.searchResults = [{ key: '1', name: 'test', type: 'custom-element' }];
      app.isSearchOpen = true;
      app.onSearchInput({ target: { value: '' } } as any);
      expect(app.searchResults).toEqual([]);
      expect(app.isSearchOpen).toBe(false);
      expect(app.activeSearchIndex).toBe(-1);
    });

    it('supports keyboard navigation and selection', () => {
      app.searchQuery = 'x';
      app.searchResults = [
        { key: 'a', name: 'a', type: 'custom-element' },
        { key: 'b', name: 'b', type: 'custom-element' },
      ];
      app.activeSearchIndex = 0;
      const key = (k: string) => ({ key: k, preventDefault: mock() }) as any;

      app.onSearchKeydown(key('ArrowDown'));
      expect(app.activeSearchIndex).toBe(1);
      expect(app.isSearchOpen).toBe(true);
      app.onSearchKeydown(key('ArrowDown'));
      expect(app.activeSearchIndex).toBe(0);
      app.onSearchKeydown(key('ArrowUp'));
      expect(app.activeSearchIndex).toBe(1);

      app.onSearchKeydown(key('Enter'));
      expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('b');
      expect(app.searchQuery).toBe('');
      expect(app.isSearchOpen).toBe(false);
    });

    it('Escape clears the search', () => {
      app.searchQuery = 'x';
      app.searchResults = [{ key: 'a', name: 'a', type: 'custom-element' }];
      app.isSearchOpen = true;
      app.onSearchKeydown({ key: 'Escape', preventDefault: mock() } as any);
      expect(app.searchQuery).toBe('');
      expect(app.searchResults).toEqual([]);
    });

    it('selectSearchResult prevents the input from losing focus first', () => {
      const event = { preventDefault: mock() } as any;
      app.selectSearchResult({ key: 'comp-key', name: 'my-comp', type: 'custom-element' }, event);
      expect(event.preventDefault).toHaveBeenCalled();
      expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('comp-key');
    });

    it('openSearch only reopens when there is something to show', () => {
      app.openSearch();
      expect(app.isSearchOpen).toBe(false);
      app.searchQuery = 'a';
      app.searchResults = [{ key: 'a', name: 'a', type: 'custom-element' }];
      app.openSearch();
      expect(app.isSearchOpen).toBe(true);
      app.closeSearch();
      expect(app.isSearchOpen).toBe(false);
    });

    it('setActiveSearchIndex updates the highlighted row', () => {
      app.setActiveSearchIndex(2);
      expect(app.activeSearchIndex).toBe(2);
    });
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

    it('toggleTreePanel flips the panel', () => {
      app.toggleTreePanel();
      expect(app.isTreePanelExpanded).toBe(false);
    });
  });

  describe('detection notices', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    async function applySnapshot(snapshot: Record<string, unknown>) {
      debugHost.getDetectionState.mockResolvedValue({ version: null, hasPreHook: false, earlyEvents: { count: 0, dropped: 0 }, ...snapshot });
      await app.refreshDetectionState();
    }

    it('delegates the notice to the shared detection status and arms its delay', async () => {
      debugHost.getDetectionState.mockResolvedValue({ state: null, version: null, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } });
      app.attaching();
      await Promise.resolve();
      jest.advanceTimersByTime(300);
      expect(app.status.notice).toBe('detecting');
      app.detaching();
    });

    it('announces detection once per change', async () => {
      const announce = spyOn(app.announcer, 'announce');
      await applySnapshot({ state: 'not-found', hasPreHook: false });
      await applySnapshot({ state: 'not-found', hasPreHook: false });
      await applySnapshot({ state: 'not-found', hasPreHook: false });
      expect(announce).toHaveBeenCalledTimes(1);
      expect(announce).toHaveBeenLastCalledWith('No Aurelia application detected');

      await applySnapshot({ state: 'detected', version: 2 });
      expect(announce).toHaveBeenCalledTimes(2);
      expect(announce).toHaveBeenLastCalledWith('Aurelia 2 app detected');
    });

    it('reloads only from the button, never by itself', async () => {
      debugHost.reloadInspectedPage = mock();
      debugHost.getDetectionState.mockResolvedValue({ state: 'not-found', version: null, hasPreHook: false, earlyEvents: { count: 0, dropped: 0 } });
      app.attaching();
      await Promise.resolve();
      jest.advanceTimersByTime(5000);
      expect(debugHost.reloadInspectedPage).not.toHaveBeenCalled();
      app.reloadPage();
      expect(debugHost.reloadInspectedPage).toHaveBeenCalledTimes(1);
      app.detaching();
    });

    it('describes early events without error styling', async () => {
      await applySnapshot({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } });
      expect(app.earlyEventsNote).toBeNull();
      await applySnapshot({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 12, dropped: 0 } });
      expect(app.earlyEventsNote).toBe('12 early events');
      await applySnapshot({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 200, dropped: 37 } });
      expect(app.earlyEventsNote).toBe('200 early events, 37 dropped (buffer limit)');
    });
  });

});

describe('SidebarApp live region (rendered)', () => {
  it('keeps exactly one polite status region from checking to detected', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { CustomElement, IPlatform, PLATFORM, Registration } = await import('aurelia');
    const { SidebarDebugHost } = await import('@/sidebar/sidebar-debug-host');
    const { StateNotice } = await import('@/sidebar/components/state-notice');
    const { PropertyList } = await import('@/sidebar/components/property-list');
    const { InspectorView } = await import('@/sidebar/components/inspector-view');
    const { defineElement } = await import('./helpers');
    const elements = [
      await defineElement('sidebar-app', SidebarApp, 'src/sidebar/sidebar-app.html'),
      await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      await defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
    ];
    const host = stubSidebarDebugHost({ getDetectionState: mock().mockResolvedValue(null) });
    const { appHost, startPromise, tearDown } = createFixture('<sidebar-app></sidebar-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('sidebar-app')!).viewModel as any;

    const regions = () => appHost.querySelectorAll('[aria-live]');
    expect(regions()).toHaveLength(1);
    const region = regions()[0];
    expect(region.getAttribute('role')).toBe('status');
    expect(region.getAttribute('aria-live')).toBe('polite');

    vm.hasPreHook = false;
    vm.detectionState = 'not-found';
    await tasksSettled();
    expect(appHost.querySelector('.notice-title')!.textContent).toBe('No Aurelia application detected');
    expect(regions()).toHaveLength(1);
    expect(region.contains(appHost.querySelector('.notice'))).toBe(false);

    vm.detectionState = 'detected';
    await tasksSettled();
    expect(regions()).toHaveLength(1);
    expect(regions()[0]).toBe(region);
    expect(region.isConnected).toBe(true);

    await tearDown();
  });
});
