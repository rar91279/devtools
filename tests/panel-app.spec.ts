import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { PanelApp, PANEL_TABS } from '@/panel/panel-app';
import { ComponentsTab } from '@/panel/tabs/components-tab';
import { PlaceholderTab } from '@/panel/tabs/placeholder-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { StateNotice } from '@/sidebar/components/state-notice';
import { PropertyList } from '@/sidebar/components/property-list';
import { InspectorView } from '@/sidebar/components/inspector-view';
import { TreeView } from '@/sidebar/components/tree-view';
import { TabBar } from '@/sidebar/components/tab-bar';
import { SplitPane } from '@/sidebar/components/split-pane';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import { defineElement } from './helpers';

function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    attach: mock(),
    detach: mock(),
    setActive: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    getThemeName: mock().mockReturnValue('default'),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } }),
    getInspectedTabId: mock().mockReturnValue(7),
    selectComponentByKey: mock(),
    stopPicker: mock(),
    startPicker: mock().mockResolvedValue(true),
    revealInElements: mock().mockResolvedValue(true),
    highlight: mock().mockResolvedValue(true),
    startPropertyWatching: mock(),
    watchComponent: mock().mockResolvedValue(true),
    unwatchComponent: mock().mockResolvedValue(true),
    stopPropertyWatching: mock(),
    getComponentTree: mock().mockResolvedValue([]),
    getComponentTreeV2: mock().mockResolvedValue({ version: 2, apps: [], generatedAt: 0 }),
    searchComponents: mock().mockResolvedValue([]),
    getLifecycleHooks: mock().mockResolvedValue(null),
    getComputedProperties: mock().mockResolvedValue([]),
    getEnhancedDISnapshot: mock().mockResolvedValue(null),
    getRouteInfo: mock().mockResolvedValue(null),
    getSlotInfo: mock().mockResolvedValue(null),
    getTemplateSnapshot: mock().mockResolvedValue(null),
    ...overrides,
  };
}

const visibility = (visible: boolean) => window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible } }));

describe('PanelApp', () => {
  let app: any;
  let debugHost: ReturnType<typeof stubDebugHost>;
  let handlers: Record<string, (message: any) => void>;

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    handlers = {};
    debugHost = stubDebugHost({
      onRuntimeMessage: mock().mockImplementation((type: string, handler: any) => {
        handlers[type] = handler;
        return mock();
      }),
    });
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp);
  });

  afterEach(() => {
    app.detaching();
    jest.useRealTimers();
  });

  it('declares the five tabs in order', () => {
    expect(PANEL_TABS.map((tab) => tab.label)).toEqual(['Components', 'Timeline', 'Router', 'Services', 'Store']);
  });

  it('falls back to Components for an invalid stored tab', () => {
    localStorage.setItem('au-devtools.panel.tab', 'bogus');
    const fresh = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp) as any;
    expect(fresh.activeTab).toBe('components');
    localStorage.setItem('au-devtools.panel.tab', 'router');
    const restored = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp) as any;
    expect(restored.activeTab).toBe('router');
  });

  it('persists the active tab', () => {
    app.activeTab = 'store';
    app.activeTabChanged('store');
    expect(localStorage.getItem('au-devtools.panel.tab')).toBe('store');
  });

  it('clears the highlight and stops the picker when hidden', () => {
    app.attaching();
    visibility(false);
    expect(debugHost.highlight).toHaveBeenCalledWith(null);
    expect(debugHost.stopPicker).toHaveBeenCalled();
  });

  it('pauses every timer while hidden and resumes when shown', async () => {
    debugHost.getDetectionState.mockResolvedValue({ state: null, version: null, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } });
    app.attaching();
    await Promise.resolve();
    jest.advanceTimersByTime(100);

    visibility(false);
    expect(debugHost.setActive).toHaveBeenLastCalledWith(false);
    const polls = debugHost.getDetectionState.mock.calls.length;
    jest.advanceTimersByTime(10000);
    expect(debugHost.getDetectionState.mock.calls.length).toBe(polls);
    expect(app.status.notice).toBeNull();

    visibility(true);
    expect(debugHost.setActive).toHaveBeenLastCalledWith(true);
    jest.advanceTimersByTime(300);
    expect(app.status.notice).toBe('detecting');
    jest.advanceTimersByTime(2000);
    expect(debugHost.getDetectionState.mock.calls.length).toBeGreaterThan(polls);
  });

  it('routes open-panel requests for the inspected tab through selectComponent', () => {
    app.attaching();
    app.activeTab = 'router';
    const tab = { selectComponent: mock() };
    app.componentsTab = tab;
    handlers['au-devtools:open-panel']({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'c7' });
    expect(app.activeTab).toBe('components');
    expect(tab.selectComponent.mock.calls).toEqual([['c7']]);
  });

  it('keeps a selectComponent request until the Components tab exists', () => {
    app.activeTab = 'router';
    app.selectComponent('aui-2');
    expect(app.activeTab).toBe('components');
    expect(app.pendingComponentId).toBe('aui-2');
  });

  it('ignores open-panel messages for another tab or without a component', () => {
    app.attaching();
    app.activeTab = 'router';
    handlers['au-devtools:open-panel']({ type: 'au-devtools:open-panel', tabId: 8, componentId: 'c7' });
    handlers['au-devtools:open-panel']({ type: 'au-devtools:open-panel', tabId: 7 });
    expect(app.activeTab).toBe('router');
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
  });

  it('does not reveal a selection that came from Elements', () => {
    app.attaching();
    app.onElementPicked({ customElementInfo: { name: 'counter', key: 'aui-2', instanceId: 'aui-2', bindables: [], properties: [] }, customAttributesInfo: [] });
    expect(debugHost.revealInElements).not.toHaveBeenCalled();
  });

  it('cycles tabs with Ctrl+[ and Ctrl+]', () => {
    app.attaching();
    const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true }));
    press(']');
    expect(app.activeTab).toBe('timeline');
    press('[');
    press('[');
    expect(app.activeTab).toBe('store');
  });

  describe('picker, hover setting and shortcuts', () => {
    const key = (code: string, init: KeyboardEventInit = {}) =>
      window.dispatchEvent(new KeyboardEvent('keydown', { code, key: code.replace('Key', '').toLowerCase(), bubbles: true, cancelable: true, ...init }));
    const flushAsync = async () => {
      for (let i = 0; i < 4; i++) await Promise.resolve();
    };
    let announce: ReturnType<typeof mock>;

    beforeEach(() => {
      app.attaching();
      announce = mock();
      app.announcer.announce = announce;
    });

    it('[pick] toggles the picker and announces it', async () => {
      await app.togglePicker();
      expect(debugHost.startPicker).toHaveBeenCalledTimes(1);
      expect(app.isElementPickerActive).toBe(true);
      expect(announce).toHaveBeenCalledWith('Picker on. Click a component, Escape to cancel');
      app.togglePicker();
      expect(debugHost.stopPicker).toHaveBeenCalledTimes(1);
      expect(app.isElementPickerActive).toBe(false);
      expect(announce).toHaveBeenLastCalledWith('Picker cancelled');
    });

    it('Alt+P toggles the picker by event.code', async () => {
      key('KeyP', { altKey: true });
      await flushAsync();
      key('KeyP', { altKey: true });
      expect(debugHost.startPicker).toHaveBeenCalledTimes(1);
      expect(debugHost.stopPicker).toHaveBeenCalledTimes(1);
    });

    it('binds no Ctrl/Cmd+Shift+C or P', () => {
      key('KeyC', { ctrlKey: true, shiftKey: true });
      key('KeyP', { ctrlKey: true, shiftKey: true });
      key('KeyP', { metaKey: true, shiftKey: true });
      expect(debugHost.startPicker).not.toHaveBeenCalled();
    });

    it('Escape cancels the picker before anything else and keeps the selection', async () => {
      await app.togglePicker();
      app.selectedElement = { name: 'counter', key: 'aui-2', instanceId: 'aui-2', bindables: [], properties: [] };
      const input = document.createElement('input');
      input.value = 'count';
      const inputKeydown = mock();
      input.addEventListener('keydown', inputKeydown);
      document.body.appendChild(input);
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
      expect(debugHost.stopPicker).toHaveBeenCalledTimes(1);
      expect(app.isElementPickerActive).toBe(false);
      expect(inputKeydown).not.toHaveBeenCalled();
      expect(input.value).toBe('count');
      expect(app.selectedElement.name).toBe('counter');
      expect(announce).toHaveBeenLastCalledWith('Picker cancelled');
      input.remove();
    });

    it('surface hide cancels an active picker', async () => {
      await app.togglePicker();
      visibility(false);
      expect(app.isElementPickerActive).toBe(false);
      expect(announce).toHaveBeenLastCalledWith('Picker cancelled');
    });

    it('a picked component stops the picker, selects it and announces it', async () => {
      await app.togglePicker();
      app.componentsTab = { selectComponent: mock() };
      app.onComponentPicked('aui-2');
      expect(app.isElementPickerActive).toBe(false);
      expect(app.componentsTab.selectComponent).toHaveBeenCalledWith('aui-2');
      app.onElementPicked({ customElementInfo: { name: 'counter', key: 'aui-2', instanceId: 'aui-2', bindables: [], properties: [] }, customAttributesInfo: [] });
      expect(announce).toHaveBeenLastCalledWith('Selected counter');
    });

    it('a reload while picking leaves an error and an unpressed [pick]', async () => {
      await app.togglePicker();
      app.onPickerInterrupted();
      expect(app.isElementPickerActive).toBe(false);
      expect(app.pickerError).toBe('Picker stopped: page reloaded');
      await app.togglePicker();
      expect(app.pickerError).toBeNull();
    });

    it('[hl] and Alt+H write the hover key and a storage event syncs it', async () => {
      const preferences = await import('@/sidebar/preferences');
      const { spyOn } = await import('bun:test');
      const write = spyOn(preferences, 'writePref');
      app.toggleHoverHighlight();
      expect(write).toHaveBeenLastCalledWith('au-devtools.hoverHighlight', 'false');
      key('KeyH', { altKey: true });
      expect(write).toHaveBeenLastCalledWith('au-devtools.hoverHighlight', 'true');
      expect(app.hoverHighlight).toBe(true);
      write.mockRestore();

      localStorage.setItem('au-devtools.hoverHighlight', 'false');
      window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.hoverHighlight' }));
      expect(app.hoverHighlight).toBe(false);
    });
  });
});

describe('PanelApp (rendered)', () => {
  it('keeps hidden tab panels mounted', async () => {
    const elements = await Promise.all([
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('components-tab', ComponentsTab, 'src/panel/tabs/components-tab.html'),
      defineElement('placeholder-tab', PlaceholderTab, 'src/panel/tabs/placeholder-tab.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
    ]);
    localStorage.clear();
    const host = stubDebugHost();
    const { appHost, startPromise, tearDown } = createFixture('<panel-app></panel-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('panel-app')!).viewModel as any;
    vm.detectionState = 'detected';
    await tasksSettled();

    const panels = () => [...appHost.querySelectorAll('[role="tabpanel"]')] as HTMLElement[];
    expect(panels()).toHaveLength(5);
    expect(panels().filter((panel) => !panel.hidden).map((panel) => panel.id)).toEqual(['panel-components']);
    const tree = appHost.querySelector('components-tab');

    vm.activeTab = 'router';
    await tasksSettled();
    expect(panels()).toHaveLength(5);
    expect(panels().filter((panel) => !panel.hidden).map((panel) => panel.id)).toEqual(['panel-router']);
    expect(appHost.querySelector('components-tab')).toBe(tree);
    expect(appHost.querySelector('#panel-router')!.textContent).toContain('Coming in a later version.');
    expect(appHost.querySelectorAll('[aria-live]')).toHaveLength(1);

    const pick = appHost.querySelectorAll<HTMLButtonElement>('button[aria-keyshortcuts="Alt+P"]');
    const hl = appHost.querySelectorAll<HTMLButtonElement>('button[aria-keyshortcuts="Alt+H"]');
    expect([pick.length, hl.length]).toEqual([1, 1]);
    expect(pick[0].disabled || hl[0].disabled).toBe(false);
    expect(pick[0].title).toBe('Pick a component on the page (Alt+P)');
    expect(hl[0].getAttribute('aria-pressed')).toBe('true');
    hl[0].click();
    await tasksSettled();
    expect(hl[0].getAttribute('aria-pressed')).toBe('false');
    expect(localStorage.getItem('au-devtools.hoverHighlight')).toBe('false');
    pick[0].click();
    await tasksSettled();
    expect(pick[0].getAttribute('aria-pressed')).toBe('true');
    expect(appHost.querySelector('.picker-strip[role="status"] button')!.textContent).toContain('Cancel');

    await tearDown();
  });

  it('selects, reveals and focuses the tree row for an open-panel request', async () => {
    const elements = await Promise.all([
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('components-tab', ComponentsTab, 'src/panel/tabs/components-tab.html'),
      defineElement('placeholder-tab', PlaceholderTab, 'src/panel/tabs/placeholder-tab.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
    ]);
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'router');
    const node = (componentId: string, name: string, children: any[] = []) =>
      ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
    const snapshot = { version: 2, apps: [node('aui-1', 'app', [node('aui-2', 'user-list', [node('aui-3', 'user-card')])])], generatedAt: 0 };
    const handlers: Record<string, (m: any) => void> = {};
    const host = stubDebugHost({
      getComponentTreeV2: mock().mockResolvedValue(snapshot),
      onRuntimeMessage: mock().mockImplementation((type: string, handler: any) => {
        handlers[type] = handler;
        return mock();
      }),
    });
    const { appHost, startPromise, tearDown } = createFixture('<panel-app></panel-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    document.body.appendChild(appHost);
    const vm = CustomElement.for(appHost.querySelector('panel-app')!).viewModel as any;
    vm.detectionState = 'detected';
    await tasksSettled();
    await tasksSettled();
    const tab = vm.componentsTab;
    tab.treeView.collapsed['aui-2'] = true;
    await tasksSettled();
    expect(appHost.querySelector('#tree-aui-3')).toBeNull();

    handlers['au-devtools:open-panel']({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-3' });
    await tasksSettled();
    await tasksSettled();

    expect(vm.activeTab).toBe('components');
    const row = appHost.querySelector('#tree-aui-3')!;
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe('tree-aui-3');
    expect(host.selectComponentByKey.mock.calls).toEqual([['aui-3']]);

    vm.selectComponent('aui-404');
    expect(host.selectComponentByKey).toHaveBeenCalledTimes(1);
    expect(row.getAttribute('aria-selected')).toBe('true');
    await tearDown();
  });
});
