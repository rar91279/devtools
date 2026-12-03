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
import { ComponentSearch } from '@/sidebar/components/component-search';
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
    stopElementPicker: mock(),
    startPropertyWatching: mock(),
    watchComponent: mock().mockResolvedValue(true),
    unwatchComponent: mock().mockResolvedValue(true),
    stopPropertyWatching: mock(),
    getComponentTree: mock().mockResolvedValue([]),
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

  it('preselects the requested component for the inspected tab', () => {
    app.attaching();
    app.activeTab = 'router';
    handlers['au-devtools:open-panel']({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'c7' });
    expect(app.activeTab).toBe('components');
    expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
    expect(debugHost.selectComponentByKey).toHaveBeenCalledWith('c7');
  });

  it('ignores open-panel messages for another tab or without a component', () => {
    app.attaching();
    app.activeTab = 'router';
    handlers['au-devtools:open-panel']({ type: 'au-devtools:open-panel', tabId: 8, componentId: 'c7' });
    handlers['au-devtools:open-panel']({ type: 'au-devtools:open-panel', tabId: 7 });
    expect(app.activeTab).toBe('router');
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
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
      defineElement('component-search', ComponentSearch, 'src/sidebar/components/component-search.html'),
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

    await tearDown();
  });
});
