import { describe, it, expect, beforeEach, afterEach, mock, jest, spyOn } from 'bun:test';
import { readFileSync } from 'node:fs';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { PanelApp, PANEL_TABS, MATCH_ANNOUNCE_MS } from '@/panel/panel-app';
import { ComponentsTab } from '@/panel/tabs/components-tab';
import { OverviewTab } from '@/panel/tabs/overview-tab';
import { StoreTab } from '@/panel/tabs/store-tab';
import { PluginsTab } from '@/panel/tabs/plugins-tab';
import { PluginContent } from '@/sidebar/components/plugin-content';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { PropertyList } from '@/sidebar/components/property-list';
import { InspectorView } from '@/sidebar/components/inspector-view';
import { TreeView } from '@/sidebar/components/tree-view';
import { FlowSteps } from '@/sidebar/components/flow-steps';
import { ReactivityGraph } from '@/panel/reactivity-graph/reactivity-graph';
import snapshots from './fixtures/data-flow.json';
import { TabBar } from '@/sidebar/components/tab-bar';
import { SplitPane } from '@/sidebar/components/split-pane';
import { SettingsPage } from '@/sidebar/components/settings-page';
import { ProblemsTab } from '@/panel/tabs/problems-tab';
import { TimelineTab } from '@/panel/tabs/timeline-tab';
import { ProfilerTab } from '@/panel/tabs/profiler-tab';
import { ProfilerWaterfall } from '@/panel/tabs/profiler-waterfall';
import { OPEN_REQUEST_EVENT, OPEN_REQUEST_KEY, PANEL_VISIBILITY_EVENT } from '@/shared/types';

const requestOpen = (message: object) => {
  (window as any)[OPEN_REQUEST_KEY] = message;
  window.dispatchEvent(new Event(OPEN_REQUEST_EVENT));
};
import { controlNames, defineElement, typeAndPress } from './helpers';

function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    attach: mock(),
    getStoreSnapshot: mock().mockResolvedValue({ status: 'none', stores: [], state: null, actions: [], currentIndex: 0, timeTravel: false }),
    detach: mock(),
    setActive: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    hasCommandLineApi: mock().mockResolvedValue(false),
    getCreations: mock().mockResolvedValue({ error: 'not recording' }),
    getExtensionVersion: mock().mockReturnValue('2.0.0'),
    detectWorkspaceRoot: mock().mockResolvedValue(null),
    viteBase: mock().mockResolvedValue(null),
    getThemeName: mock().mockReturnValue('default'),
    onThemeChange: mock().mockReturnValue(mock()),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } }),
    getInspectedTabId: mock().mockReturnValue(7),
    selectComponentByKey: mock(),
    listContainers: mock().mockResolvedValue([]),
    getRouterSnapshot: mock().mockResolvedValue({ status: 'no-router', current: null, tree: null, isNavigating: false }),
    listResources: mock().mockResolvedValue({ rows: [], version: 2 }),
    findContainerId: mock(),
    listRegistrations: mock().mockResolvedValue([]),
    stopPicker: mock(),
    startPicker: mock().mockResolvedValue(true),
    revealInElements: mock().mockResolvedValue(true),
    highlight: mock().mockResolvedValue(true),
    watchComponent: mock().mockResolvedValue(true),
    unwatchComponent: mock().mockResolvedValue(true),
    selectConsoleReference: mock().mockResolvedValue([null, null, null, null, null]),
    getConsoleReferences: mock().mockResolvedValue([null, null, null, null, null]),
    readShownValues: mock().mockResolvedValue(null),
    logToConsole: mock().mockResolvedValue({ ok: true, found: true }),
    getComponentTreeV2: mock().mockResolvedValue({ version: 2, apps: [], generatedAt: 0 }),
    searchComponents: mock().mockResolvedValue([]),
    getLifecycleHooks: mock().mockResolvedValue(null),
    getComputedProperties: mock().mockResolvedValue([]),
    getEnhancedDISnapshot: mock().mockResolvedValue(null),
    getDataFlow: mock((_id: string): Promise<unknown> => Promise.resolve(null)),
    getRouteInfo: mock().mockResolvedValue(null),
    getSlotInfo: mock().mockResolvedValue(null),
    getScopeChain: mock().mockResolvedValue(null),
    getDefinition: mock().mockResolvedValue(null),
    getTemplateSnapshot: mock().mockResolvedValue(null),
    getErrors: mock().mockResolvedValue([]),
    getPendingActivation: mock().mockResolvedValue(false),
    getPlugins: mock().mockResolvedValue([]),
    getApps: mock().mockResolvedValue([{ version: 2, host: 'my-app', startedAt: 0, router: true, stores: ['default'] }]),
    getProfilingStatus: mock().mockResolvedValue({ recording: false, activities: 0, spans: 0, truncated: false }),
    getPluginPanels: mock().mockResolvedValue([]),
    getPluginSections: mock().mockResolvedValue([]),
    runPluginAction: mock().mockResolvedValue({ ok: true }),
    configureTimeline: mock().mockResolvedValue({ recording: false, layers: [], bufferSize: 500 }),
    getTimeline: mock().mockResolvedValue({ rows: [], dropped: 0, config: { recording: false, layers: [], bufferSize: 500 } }),
    clearTimeline: mock().mockResolvedValue(true),
    configurePerformanceTrack: mock().mockResolvedValue({ enabled: false, version: 2 }),
    getPackageVersions: mock().mockResolvedValue({}),
    getPageUrl: mock().mockResolvedValue(''),
    getUnknownElements: mock().mockResolvedValue([]),
    enableUpdateHighlight: mock().mockResolvedValue({ enabled: true, status: 'ok' }),
    getUpdateCounts: mock().mockResolvedValue({}),
    getErrorCounts: mock().mockResolvedValue({}),
    getWarningCounts: mock().mockResolvedValue({}),
    clearUpdateCounts: mock().mockResolvedValue(true),
    configureMessageLog: mock().mockResolvedValue({ recording: true }),
    getMessageLog: mock().mockResolvedValue({ entries: [], recording: true, dropped: 0 }),
    listFrames: mock().mockResolvedValue([]),
    selectFrame: mock().mockResolvedValue(true),
    onFrameDocumentAdded: mock().mockReturnValue(mock()),
    documentsChecked: mock().mockResolvedValue(true),
    awaitsFrame: mock().mockResolvedValue(false),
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
    localStorage.setItem('au-devtools.panel.tab', 'components');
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

  it('declares the tabs in order', () => {
    expect(PANEL_TABS.map((tab) => tab.label)).toEqual(['Overview', 'Components', 'Services', 'Resources', 'Timeline', 'Messaging', 'Profiler', 'Memory', 'Router', 'Store', 'i18n', 'Validation', 'Plugins', 'Problems']);
  });

  it('groups the tabs: Messaging in Performance, i18n and Validation in App state', () => {
    const groups = PANEL_TABS.map((tab) => `${tab.id}:${tab.group}`);
    expect(groups).toEqual([
      'overview:overview', 'components:inspect', 'services:inspect', 'resources:inspect',
      'timeline:performance', 'messaging:performance', 'profiler:performance', 'memory:performance',
      'router:app', 'store:app', 'i18n:app', 'validation:app', 'plugins:plugins', 'problems:problems',
    ]);
  });

  it('gives every tab a tooltip that says what it shows', () => {
    expect(PANEL_TABS.every((tab) => tab.title?.startsWith(`${tab.label}: `))).toBe(true);
    expect(PANEL_TABS.find((tab) => tab.id === 'timeline')!.title).toBe('Timeline: DOM events, messages, navigations, errors and warnings over time');
  });

  it('ends every tab tooltip after its description; the tab list hint names the shortcuts', () => {
    expect(PANEL_TABS.some((tab) => tab.title.includes('Alt+'))).toBe(false);
    expect(readFileSync('src/panel/panel-app.html', 'utf8')).toContain('hint="Previous / next tab: Alt+[ / Alt+]. Commands: Ctrl+K"');
  });

  it('opens on Overview with no stored tab', () => {
    localStorage.removeItem('au-devtools.panel.tab');
    const fresh = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp) as any;
    expect(fresh.activeTab).toBe('overview');
  });

  it('falls back to Overview for an invalid stored tab', () => {
    localStorage.setItem('au-devtools.panel.tab', 'bogus');
    const fresh = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp) as any;
    expect(fresh.activeTab).toBe('overview');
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
    const tab = { selectComponent: mock(), onTabActive: mock() };
    app.componentsTab = tab;
    requestOpen({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'c7' });
    expect(app.activeTab).toBe('components');
    expect(tab.selectComponent.mock.calls).toEqual([['c7']]);
  });

  it('shows a component container in the Services tab', async () => {
    debugHost.findContainerId = mock().mockResolvedValue({ containerId: 'aui-3', own: false });
    const tab = { showContainer: mock(), onTabActive: mock() };
    app.servicesTab = tab;
    await app.showContainer('aui-9', 'leaf-card');
    expect(debugHost.findContainerId.mock.calls).toEqual([['aui-9']]);
    expect(app.activeTab).toBe('services');
    expect(tab.showContainer.mock.calls).toEqual([[{ containerId: 'aui-3', own: false }, 'leaf-card']]);
  });

  it('keeps a Show container request until the Services tab picks it up, and announces a lookup error', async () => {
    debugHost.findContainerId = mock().mockResolvedValue({ containerId: 'root:0', own: false });
    await app.showContainer('aui-9', 'leaf-card');
    expect(app.pendingContainer).toEqual({ lookup: { containerId: 'root:0', own: false }, componentName: 'leaf-card' });
    debugHost.findContainerId = mock().mockResolvedValue({ error: 'component-not-found' });
    app.activeTab = 'components';
    await app.showContainer('aui-9', 'leaf-card');
    expect(app.activeTab).toBe('components');
    expect(app.announcer.message).toBe('Could not find the container of leaf-card');
  });

  it('shows an injected registration in the Services tab or keeps it pending', async () => {
    debugHost.findContainerId = mock().mockResolvedValue({ containerId: 'aui-3', own: true });
    await app.showRegistration('aui-9', 'leaf-card', 'AuthService');
    expect(app.activeTab).toBe('services');
    expect(app.pendingContainer).toEqual({ lookup: { containerId: 'aui-3', own: true }, componentName: 'leaf-card', key: 'AuthService' });
    const tab = { showRegistration: mock(), onTabActive: mock() };
    app.servicesTab = tab;
    await app.showRegistration('aui-9', 'leaf-card', 'AuthService');
    expect(tab.showRegistration.mock.calls).toEqual([[{ containerId: 'aui-3', own: true }, 'AuthService', 'leaf-card']]);
  });

  it('shows a registration from a known container lookup', () => {
    app.showRegistrationLookup({ containerId: 'root:0', own: true }, 'au:resource:custom-element:user-card');
    expect(app.activeTab).toBe('services');
    expect(app.pendingContainer).toEqual({ lookup: { containerId: 'root:0', own: true }, key: 'au:resource:custom-element:user-card' });
  });

  it('tells the Components, Timeline and Store tabs whether they are shown', () => {
    const components = { onTabActive: mock() };
    const timeline = { onTabActive: mock(), onBufferSizeChanged: mock(), showMoment: mock(), showRow: mock() };
    const store = { onTabActive: mock() };
    app.componentsTab = components as any;
    app.timelineTab = timeline;
    app.storeTab = store as any;
    const last = () => [components, timeline, store].map((tab) => tab.onTabActive.mock.calls.at(-1)?.[0]);
    app.activeTab = 'timeline';
    expect(last()).toEqual([false, true, false]);
    app.activeTab = 'store';
    expect(last()).toEqual([false, false, true]);
    app.activeTab = 'components';
    expect(last()).toEqual([true, false, false]);
    app.openSettings(null);
    expect(last()).toEqual([false, false, false]);
    app.closeSettings();
    expect(last()).toEqual([true, false, false]);
    app.setVisible(false);
    expect(last()).toEqual([false, false, false]);
    app.setVisible(true);
    expect(last()).toEqual([true, false, false]);
  });

  it('tells the Services tab when the active tab changes', () => {
    const tab = { showContainer: mock(), onTabActive: mock() };
    app.servicesTab = tab;
    app.activeTabChanged('services');
    expect(tab.onTabActive).toHaveBeenCalled();
  });

  it('shows a Timeline channel in the Messaging tab and tells it when tabs change', () => {
    const tab = { showChannel: mock(async (_name: string) => undefined), onTabActive: mock() };
    app.messagingTab = tab as any;
    app.showMessagingChannel('counter:changed');
    expect(app.activeTab).toBe('messaging');
    expect(tab.showChannel.mock.calls).toEqual([['counter:changed']]);
    app.activeTabChanged('messaging');
    expect(tab.onTabActive).toHaveBeenCalled();
  });

  it('keeps a selectComponent request until the Components tab exists', () => {
    app.activeTab = 'router';
    app.selectComponent('aui-2');
    expect(app.activeTab).toBe('components');
    expect(app.pendingComponentId).toBe('aui-2');
  });

  it('opens Components with a search, kept until the tab exists', () => {
    app.activeTab = 'overview';
    app.searchComponents('has:errors');
    expect([app.activeTab, app.pendingSearch]).toEqual(['components', 'has:errors']);
    const tab = { setSearch: mock(), onTabActive: mock() };
    app.componentsTab = tab as any;
    app.pendingSearch = null;
    app.searchComponents('has:errors');
    expect(tab.setSearch).toHaveBeenCalledWith('has:errors');
    expect(app.pendingSearch).toBeNull();
  });

  it('shows a component route in the Router tab', () => {
    const tab = { showComponentRoute: mock() };
    app.routerTab = tab;
    app.showRoute('aui-7');
    expect(app.activeTab).toBe('router');
    expect(tab.showComponentRoute.mock.calls).toEqual([['aui-7']]);
  });

  it('shows a component in the Validation tab', () => {
    const tab = { showController: mock(), onTabActive: mock() };
    app.validationTab = tab as any;
    app.showValidation('aui-7');
    expect(app.activeTab).toBe('validation');
    expect(tab.showController.mock.calls).toEqual([['aui-7']]);
  });

  it('shows a Timeline navigation in the Router tab', () => {
    const tab = { showNavigation: mock() };
    app.routerTab = tab as any;
    app.showNavigation({ id: 4, path: 'users' });
    expect(app.activeTab).toBe('router');
    expect(tab.showNavigation.mock.calls).toEqual([[{ id: 4, path: 'users' }]]);
  });

  it('shows a store action of the Timeline in the Store tab', () => {
    const tab = { showAction: mock(), onTabActive: mock() };
    app.storeTab = tab as any;
    app.showStoreAction('cart', 3, 7);
    expect(app.activeTab).toBe('store');
    expect(tab.showAction.mock.calls).toEqual([['cart', 3, 7]]);
  });

  it('shows a moment in the Timeline tab', () => {
    const tab = { showMoment: mock(), showRow: mock(), onBufferSizeChanged: mock(), onTabActive: mock() };
    app.timelineTab = tab;
    app.showTimelineAt(1234.5);
    expect(app.activeTab).toBe('timeline');
    expect(tab.showMoment.mock.calls).toEqual([[1234.5]]);
  });

  it('shows the Timeline row that caused an update, or its moment when the row is gone', () => {
    const tab = { showMoment: mock(), showRow: mock((id: string) => id === 'tl-4'), onBufferSizeChanged: mock(), onTabActive: mock() };
    app.timelineTab = tab;
    app.showTimelineRow('tl-4', 10);
    app.showTimelineRow('tl-1', 20, 2);
    expect(app.activeTab).toBe('timeline');
    expect(tab.showRow.mock.calls as unknown[][]).toEqual([['tl-4', 0], ['tl-1', 2]]);
    expect(tab.showMoment.mock.calls).toEqual([[20]]);
  });


  it('shows a Timeline moment in the Profiler tab', () => {
    const tab = { profile: null, showMoment: mock(), readRecordingEnd: mock() };
    app.profilerTab = tab;
    app.showProfilerAt(1234.5, true);
    expect(app.activeTab).toBe('profiler');
    expect(tab.showMoment.mock.calls).toEqual([[1234.5, true]]);
  });

  it('ignores open-panel messages for another tab or without a component', () => {
    app.attaching();
    app.activeTab = 'router';
    requestOpen({ type: 'au-devtools:open-panel', tabId: 8, componentId: 'c7' });
    requestOpen({ type: 'au-devtools:open-panel', tabId: 7 });
    expect(app.activeTab).toBe('router');
    expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
  });

  it('does not reveal a selection that came from Elements', () => {
    app.attaching();
    app.onElementPicked({ customElementInfo: { name: 'counter', key: 'aui-2', instanceId: 'aui-2', bindables: [], properties: [] }, customAttributesInfo: [] });
    expect(debugHost.revealInElements).not.toHaveBeenCalled();
  });

  it('an Elements pick hands the shell selection back to the Components tree', () => {
    app.attaching();
    const followShell = mock();
    app.componentsTab = { followShell, onTabActive: mock(), onStarsChanged: mock() };
    app.onElementPicked(null);
    expect(followShell).toHaveBeenCalledTimes(1);
  });

  it('forgets the selected component when the page navigates, so its old id is not read on the new page', () => {
    app.attaching();
    app.onElementPicked({ customElementInfo: { name: 'counter', key: 'aui-2', instanceId: 'aui-2', bindables: [], properties: [] }, customAttributesInfo: [] });
    app.onInspectedPageNavigated();
    expect(app.selectedComponentKey).toBeNull();
  });

  const pressOn = (target: EventTarget, init: KeyboardEventInit) => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
  };

  it('cycles tabs with Alt+[ and Alt+] matched by the physical key', () => {
    app.attaching();
    pressOn(document.body, { key: ']', code: 'BracketRight', altKey: true });
    expect(app.activeTab).toBe('services');
    pressOn(document.body, { key: '[', code: 'BracketLeft', altKey: true });
    pressOn(document.body, { key: '[', code: 'BracketLeft', altKey: true });
    expect(app.activeTab).toBe('overview');
    pressOn(document.body, { key: '[', code: 'BracketLeft', altKey: true });
    expect(app.activeTab).toBe('store');
  });

  it('cycles on a de-DE layout, where the bracket keys type Ü and +', () => {
    app.attaching();
    const event = pressOn(document.body, { key: '+', code: 'BracketRight', altKey: true });
    expect(app.activeTab).toBe('services');
    expect(event.defaultPrevented).toBe(true);
    pressOn(document.body, { key: 'ü', code: 'BracketLeft', altKey: true });
    expect(app.activeTab).toBe('components');
  });

  it.each([
    ['Ctrl+]', { key: ']', code: 'BracketRight', keyCode: 221, ctrlKey: true }],
    ['Ctrl+´ (de-DE key code 221)', { key: '´', code: 'Equal', keyCode: 221, ctrlKey: true }],
    ['AltGr (Ctrl+Alt)', { key: ']', code: 'BracketRight', ctrlKey: true, altKey: true }],
    ['Alt+Shift', { key: '}', code: 'BracketRight', altKey: true, shiftKey: true }],
    ['Alt+Meta', { key: ']', code: 'BracketRight', altKey: true, metaKey: true }],
  ])('leaves %s to DevTools', (_label, init) => {
    app.attaching();
    const forwarded = mock();
    document.addEventListener('keydown', forwarded);
    const event = pressOn(document.body, init);
    document.removeEventListener('keydown', forwarded);
    expect(app.activeTab).toBe('components');
    expect(event.defaultPrevented).toBe(false);
    expect(forwarded).toHaveBeenCalledTimes(1);
  });

  it('ignores Alt+] while typing in an input or textarea', () => {
    app.attaching();
    for (const tag of ['input', 'textarea']) {
      const field = document.body.appendChild(document.createElement(tag));
      const event = pressOn(field, { key: ']', code: 'BracketRight', altKey: true });
      field.remove();
      expect(event.defaultPrevented).toBe(false);
    }
    expect(app.activeTab).toBe('components');
  });

  describe('first-run hint', () => {
    const fresh = () => DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp) as any;

    beforeEach(() => {
      app.attaching();
      app.status.state = 'detected';
    });

    it('First open: shows it with no preference stored', () => {
      expect(app.firstRunHint).toBe(true);
    });

    it('Picker used: starting the picker hides it for good', async () => {
      await app.togglePicker();
      expect(app.firstRunHint).toBe(false);
      expect(localStorage.getItem('au-devtools.panel.first-run-hint')).toBe('false');
      expect(fresh().firstRunHint).toBe(false);
    });

    it('Palette used: Ctrl+K hides it for good', () => {
      pressOn(document.body, { key: 'k', code: 'KeyK', ctrlKey: true });
      expect(app.paletteEntries).not.toBeNull();
      expect(app.firstRunHint).toBe(false);
      expect(fresh().firstRunHint).toBe(false);
    });

    it('Dismiss hides it for good', () => {
      app.hideFirstRunHint();
      expect(app.firstRunHint).toBe(false);
      expect(fresh().firstRunHint).toBe(false);
    });
  });

  describe('command palette', () => {
    const ctrlK = (target: EventTarget = document.body, init: KeyboardEventInit = {}) => pressOn(target, { key: 'k', code: 'KeyK', ctrlKey: true, ...init });
    const labels = () => (app.paletteEntries as { group: string; label: string }[]).map((entry) => `${entry.group}: ${entry.label}`);
    const run = (label: string) => {
      const found = (app.paletteEntries as { label: string; run: () => void }[]).find((e) => e.label === label)!;
      app.closePalette();
      found.run();
    };

    beforeEach(() => {
      app.attaching();
      app.status.state = 'detected';
      app.componentsTab = { paletteRows: () => [{ id: 'aui-3', name: 'counter' }, { id: 'aui-1@http://f/', name: 'app', detail: 'iframe f/' }], selectComponent: mock(), onTabActive: mock() };
    });

    it('Ctrl+K opens the entries: bar tabs, the actions named by their state, then the component rows', () => {
      const event = ctrlK();
      expect(event.defaultPrevented).toBe(true);
      expect(labels()).toEqual([
        'Tabs: Go to Overview', 'Tabs: Go to Components', 'Tabs: Go to Services', 'Tabs: Go to Resources', 'Tabs: Go to Timeline', 'Tabs: Go to Messaging',
        'Tabs: Go to Profiler', 'Tabs: Go to Memory', 'Tabs: Go to Router', 'Tabs: Go to Store',
        'Actions: Start the picker', 'Actions: Turn off Highlight on hover', 'Actions: Turn on Track updates', 'Actions: Open Settings', 'Actions: Show keyboard shortcuts',
        'Components: counter', 'Components: app',
      ]);
      const shortcuts = (app.paletteEntries as { label: string; shortcut?: string }[]).filter((entry) => entry.shortcut).map((entry) => [entry.label, entry.shortcut]);
      expect(shortcuts).toEqual([['Start the picker', 'Alt+P'], ['Turn off Highlight on hover', 'Alt+H'], ['Turn on Track updates', 'Alt+U'], ['Show keyboard shortcuts', '? (de-DE: Shift+ß)']]);
      expect((app.paletteEntries as { detail?: string }[]).at(-1)!.detail).toBe('iframe f/');
    });

    it('Cmd+K opens it too, also from a text field, and pressing it again closes it', () => {
      const field = document.body.appendChild(document.createElement('input'));
      ctrlK(field, { ctrlKey: false, metaKey: true });
      field.remove();
      expect(app.paletteEntries).not.toBeNull();
      ctrlK();
      expect(app.paletteEntries).toBeNull();
    });

    it('leaves Ctrl+K alone while Settings is open, with Shift or with Alt', () => {
      for (const init of [{ shiftKey: true }, { altKey: true }]) expect(ctrlK(document.body, init).defaultPrevented).toBe(false);
      app.settingsOpen = true;
      expect(ctrlK().defaultPrevented).toBe(false);
      expect(app.paletteEntries).toBeNull();
    });

    it('labels the actions by their current state and leaves the picker out without an app', () => {
      app.isElementPickerActive = true;
      app.hoverHighlight = false;
      app.updateHighlight = true;
      ctrlK();
      expect(labels()).toEqual(expect.arrayContaining(['Actions: Stop the picker', 'Actions: Turn on Highlight on hover', 'Actions: Turn off Track updates']));
      app.closePalette();
      app.status.state = 'not-found';
      app.fileOnly = true;
      ctrlK();
      expect(labels().some((label) => label.includes('picker'))).toBe(false);
    });

    it('lists "Show reactivity graph" only while a live component is selected, and opens it in the Components tab', () => {
      ctrlK();
      expect(labels()).not.toContain('Actions: Show reactivity graph');
      app.closePalette();
      app.selectedElement = { name: 'counter', instanceId: 'aui-3', bindables: [], properties: [] };
      app.componentsTab.inspectorReadonly = true;
      ctrlK();
      expect(labels()).not.toContain('Actions: Show reactivity graph');
      app.closePalette();
      app.componentsTab.inspectorReadonly = false;
      app.componentsTab.showGraph = mock();
      ctrlK();
      run('Show reactivity graph');
      jest.runOnlyPendingTimers();
      expect(app.activeTab).toBe('components');
      return tasksSettled().then(() => expect(app.componentsTab.showGraph).toHaveBeenCalledWith(''));
    });

    it('leaves the panel shortcuts alone while the graph covers the panel', () => {
      app.componentsTab.graph = '';
      app.activeTab = 'components';
      expect(ctrlK().defaultPrevented).toBe(false);
      expect(pressOn(document.body, { key: '[', code: 'BracketLeft', altKey: true }).defaultPrevented).toBe(false);
      expect(pressOn(document.body, { key: 'p', code: 'KeyP', altKey: true }).defaultPrevented).toBe(false);
      expect([app.activeTab, app.paletteEntries]).toEqual(['components', null]);
    });

    it('"Go to Memory" switches the tab; a component entry selects it through the Components tab', () => {
      ctrlK();
      run('Go to Memory');
      expect(app.activeTab).toBe('memory');
      jest.runOnlyPendingTimers();
      ctrlK();
      run('counter');
      expect(app.activeTab).toBe('components');
      expect(app.componentsTab.selectComponent).toHaveBeenCalledWith('aui-3');
    });

    it('a component entry keeps its frame while an iframe is selected', () => {
      app.selectedFrame = 'http://f/';
      for (const name of ['counter', 'app']) {
        ctrlK();
        run(name);
        jest.runOnlyPendingTimers();
      }
      expect(app.componentsTab.selectComponent.mock.calls).toEqual([['aui-3'], ['aui-1@http://f/']]);
    });

    it('Record a profile and Record the Timeline show the tab and press its button, named by what it will do', () => {
      app.timelineTab = { recording: false, loaded: null, toggleRecording: mock(), onTabActive: mock() };
      app.profilerTab = { recording: false, toggleRecording: mock(), readRecordingEnd: mock() };
      ctrlK();
      expect(labels().slice(-4)).toEqual(['Actions: Record a profile', 'Actions: Record the Timeline', 'Components: counter', 'Components: app']);
      run('Record a profile');
      expect([app.activeTab, app.profilerTab.toggleRecording.mock.calls.length]).toEqual(['profiler', 1]);
      ctrlK();
      run('Record the Timeline');
      expect([app.activeTab, app.timelineTab.toggleRecording.mock.calls.length]).toEqual(['timeline', 1]);
      app.timelineTab.recording = app.profilerTab.recording = true;
      ctrlK();
      run('Stop recording the profile');
      expect(app.profilerTab.toggleRecording).toHaveBeenCalledTimes(2);
      ctrlK();
      run('Stop recording the Timeline');
      expect(app.timelineTab.toggleRecording).toHaveBeenCalledTimes(2);
      jest.runOnlyPendingTimers();
    });

    it('offers no recording where the tab has no Record button: a loaded Timeline, and a file without an app', () => {
      app.timelineTab = { recording: true, loaded: { line: 'Loaded' }, toggleRecording: mock(), onTabActive: mock() };
      app.profilerTab = { recording: false, toggleRecording: mock(), readRecordingEnd: mock() };
      ctrlK();
      expect(labels().filter((label) => /record/i.test(label))).toEqual(['Actions: Record a profile']);
      app.closePalette();
      app.status.state = 'not-found';
      app.fileOnly = true;
      ctrlK();
      expect(labels().filter((label) => /record/i.test(label))).toEqual([]);
    });

    describe('services', () => {
      const container = (containerId: string, label: string, parentId: string | null, own: string[], framework: string[] = []) =>
        ({ containerId, label, componentId: parentId && containerId, parentId, ownNames: { app: own, framework } });
      const settle = async () => {
        for (let i = 0; i < 4; i++) await Promise.resolve();
      };
      const services = () => (app.paletteEntries as { group: string; label: string; detail?: string; whenTyped?: true }[]).filter((entry) => entry.group === 'Services').map((entry) => [entry.label, entry.detail, entry.whenTyped]);

      beforeEach(() => {
        debugHost.listContainers = mock(() => Promise.resolve([
          container('root:0', 'Root container', null, ['AuthService'], ['ILogger']),
          container('aui-5', 'cart', 'root:0', ['CartState'], ['IContainer']),
          container('root:1', 'Root container (app 2)', null, ['AuthService']),
        ]));
      });

      it('join after the components once read, those of the app first, and need a typed word', async () => {
        ctrlK();
        expect(services()).toEqual([]);
        await settle();
        expect(services()).toEqual([
          ['AuthService', 'Root container', true], ['CartState', 'cart', true], ['AuthService', 'Root container (app 2)', true],
          ['ILogger', 'Root container', true], ['IContainer', 'cart', true],
        ]);
        expect(labels().indexOf('Services: AuthService')).toBe(labels().indexOf('Components: app') + 1);
      });

      it('follow the app the switcher picked', async () => {
        app.appScope = 0;
        ctrlK();
        await settle();
        expect(services().map(([name, where]) => `${name} in ${where}`)).toEqual(['AuthService in Root container', 'CartState in cart', 'ILogger in Root container', 'IContainer in cart']);
      });

      it('an entry selects the service in its own container', async () => {
        app.showRegistrationLookup = mock();
        ctrlK();
        await settle();
        run('CartState');
        expect(app.showRegistrationLookup.mock.calls).toEqual([[{ containerId: 'aui-5', own: true }, 'CartState']]);
      });

      it('an answer that comes after the palette closed changes nothing, and an error lists none', async () => {
        ctrlK();
        app.closePalette();
        await settle();
        expect(app.paletteEntries).toBeNull();
        debugHost.listContainers.mockResolvedValue({ error: 'no hook' });
        ctrlK();
        await settle();
        expect(services()).toEqual([]);
      });

      it('are not asked for without an app', () => {
        app.status.state = 'not-found';
        app.fileOnly = true;
        ctrlK();
        expect(debugHost.listContainers).not.toHaveBeenCalled();
      });
    });

    it('a row that needs a typed word keeps that in its entry', () => {
      app.componentsTab.paletteRows = () => [{ id: 'aui-1', name: 'app' }, { id: 'aui-2', name: 'a[href]', whenTyped: true }];
      ctrlK();
      expect((app.paletteEntries as { group: string; whenTyped?: true }[]).filter((entry) => entry.group === 'Components').map((entry) => !!entry.whenTyped)).toEqual([false, true]);
    });

    it('the Settings entries open Settings, the second one at the shortcut list', () => {
      const open = spyOn(app, 'openSettings');
      ctrlK();
      run('Open Settings');
      app.settingsOpen = false;
      ctrlK();
      run('Show keyboard shortcuts');
      expect(open.mock.calls).toEqual([[null], ['shortcuts']]);
    });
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
      app.status.state = 'detected';
      announce = mock();
      app.announcer.announce = announce;
    });

    it('Alt+P does nothing and announces nothing while no app is detected', async () => {
      app.status.state = 'not-found';
      key('KeyP', { altKey: true });
      await flushAsync();
      expect(debugHost.startPicker).not.toHaveBeenCalled();
      expect(app.isElementPickerActive).toBe(false);
      expect(announce).not.toHaveBeenCalled();
    });

    it('[pick] toggles the picker and announces it', async () => {
      await app.togglePicker();
      expect(debugHost.startPicker).toHaveBeenCalledTimes(1);
      expect(app.isElementPickerActive).toBe(true);
      expect(announce).toHaveBeenCalledWith('Picker on. Click a component, Esc to cancel');
      app.togglePicker();
      expect(debugHost.stopPicker).toHaveBeenCalledTimes(1);
      expect(app.isElementPickerActive).toBe(false);
      expect(announce).toHaveBeenLastCalledWith('Picker cancelled');
    });

    describe('until the page picks', () => {
      const pressed = () => [app.isElementPickerActive, announce.mock.calls.map((call) => call[0])];
      let answer: (started: boolean) => void;

      beforeEach(() => {
        debugHost.startPicker = mock(() => new Promise<boolean>((resolve) => (answer = resolve)));
      });

      it('[pick] is not pressed and nothing is announced, because a click would go to the app', async () => {
        const toggled = app.togglePicker();
        expect(pressed()).toEqual([false, []]);
        answer(true);
        await toggled;
        expect(pressed()).toEqual([true, ['Picker on. Click a component, Esc to cancel']]);
      });

      it('a start that the page refuses announces nothing', async () => {
        const toggled = app.togglePicker();
        answer(false);
        await toggled;
        expect(pressed()).toEqual([false, []]);
      });

      it.each<[string, () => void]>([
        ['Escape', () => key('Escape', { key: 'Escape' })],
        ['a second press', () => void app.togglePicker()],
        ['a hidden surface', () => visibility(false)],
      ])('%s stops the picker in the page, and the late answer does not press [pick]', async (_name, stop) => {
        const toggled = app.togglePicker();
        stop();
        expect(debugHost.stopPicker).toHaveBeenCalledTimes(1);
        answer(true);
        await toggled;
        expect(pressed()).toEqual([false, ['Picker cancelled']]);
        expect(debugHost.startPicker).toHaveBeenCalledTimes(1);
      });

      it('the answer to a cancelled start does not count for the next one', async () => {
        const first = app.togglePicker();
        const answerFirst = answer;
        app.cancelPicker();
        const second = app.togglePicker();
        answerFirst(true);
        await first;
        expect(app.isElementPickerActive).toBe(false);
        answer(true);
        await second;
        expect(app.isElementPickerActive).toBe(true);
      });

      it.each<[string, () => void]>([
        ['a pick', () => app.onComponentPicked('aui-2')],
        ['Escape in the page', () => app.onPickerCancelled()],
        ['a reload', () => app.onPickerInterrupted()],
      ])('%s before the answer leaves [pick] unpressed', async (_name, end) => {
        app.componentsTab = { selectComponent: mock() };
        const toggled = app.togglePicker();
        end();
        answer(true);
        await toggled;
        expect(app.isElementPickerActive).toBe(false);
      });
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

    it('opening Settings cancels an active picker and Alt+P does not start one there', async () => {
      await app.togglePicker();
      app.openSettings(null);
      expect(app.isElementPickerActive).toBe(false);
      expect(debugHost.stopPicker).toHaveBeenCalledTimes(1);
      key('KeyP', { altKey: true });
      await flushAsync();
      expect(debugHost.startPicker).toHaveBeenCalledTimes(1);
      expect(app.isElementPickerActive).toBe(false);
    });

    it('a picked component stops the picker, selects it and announces it', async () => {
      await app.togglePicker();
      app.componentsTab = { selectComponent: mock(), followShell: mock() };
      app.onComponentPicked('aui-2');
      expect(app.isElementPickerActive).toBe(false);
      expect(app.componentsTab.selectComponent).toHaveBeenCalledWith('aui-2');
      app.onElementPicked({ customElementInfo: { name: 'counter', key: 'aui-2', instanceId: 'aui-2', bindables: [], properties: [] }, customAttributesInfo: [] });
      expect(announce).toHaveBeenLastCalledWith('Selected counter');
    });

    it('Shift opens the picked component in the editor once, when it is selected', async () => {
      const info = { customElementInfo: { name: 'counter', key: 'aui-2', instanceId: 'aui-2', bindables: [], properties: [] }, customAttributesInfo: [] };
      app.componentsTab = { selectComponent: mock(), followShell: mock() };
      app.inspector = { openPickedInEditor: mock() };
      app.onComponentPicked('aui-2', false);
      app.onElementPicked(info);
      await tasksSettled();
      expect(app.inspector.openPickedInEditor).not.toHaveBeenCalled();
      app.onComponentPicked('aui-2', true);
      expect(app.inspector.openPickedInEditor).not.toHaveBeenCalled();
      app.onElementPicked(info);
      app.onElementPicked(info);
      await tasksSettled();
      expect(app.componentsTab.selectComponent).toHaveBeenLastCalledWith('aui-2');
      expect(app.inspector.openPickedInEditor).toHaveBeenCalledTimes(1);
    });

    it('a link of another tab selects the component of the selected iframe, also before the Components tab exists', () => {
      app.selectedFrame = 'https://shop.test/frame';
      app.selectComponent('aui-2');
      expect(app.pendingComponentId).toBe('aui-2@https://shop.test/frame');
      app.componentsTab = { selectComponent: mock() };
      app.selectComponent('aui-2');
      app.selectComponent('aui-2@https://shop.test/frame');
      expect(app.componentsTab.selectComponent.mock.calls).toEqual([['aui-2@https://shop.test/frame'], ['aui-2@https://shop.test/frame']]);
    });

    it('a pick in an iframe selects the component of that frame, not the one of the top page with the same id', () => {
      app.componentsTab = { selectComponent: mock() };
      app.selectedFrame = 'https://shop.test/frame';
      app.onComponentPicked('aui-2');
      expect(app.componentsTab.selectComponent).toHaveBeenCalledWith('aui-2@https://shop.test/frame');
      const tab: any = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(ComponentsTab);
      tab.shell = { pickerHoverId: 'aui-2', selectedFrame: app.selectedFrame };
      expect(tab.pickerHoverId).toBe('aui-2@https://shop.test/frame');
    });

    it('follows the picker hover and clears it on pick, cancel, reload and navigation', async () => {
      const hover = (componentId: string | null) => app.onHookEvents([{ kind: 'picker-hover', seq: 1, t: 0, payload: { componentId } }]);
      hover('aui-2');
      expect(app.pickerHoverId).toBeNull();
      await app.togglePicker();
      hover('aui-2');
      expect(app.pickerHoverId).toBe('aui-2');
      hover(null);
      expect(app.pickerHoverId).toBeNull();
      hover('aui-3');
      app.componentsTab = { selectComponent: mock() };
      app.onComponentPicked('aui-3');
      expect(app.pickerHoverId).toBeNull();
      await app.togglePicker();
      hover('aui-3');
      app.cancelPicker();
      expect(app.pickerHoverId).toBeNull();
      await app.togglePicker();
      hover('aui-3');
      app.onPickerCancelled();
      expect(app.pickerHoverId).toBeNull();
      await app.togglePicker();
      hover('aui-3');
      app.onPickerInterrupted();
      expect(app.pickerHoverId).toBeNull();
      app.pickerHoverId = 'aui-3';
      app.onInspectedPageNavigated();
      expect(app.pickerHoverId).toBeNull();
    });

    it('a reload while picking leaves an error and an unpressed [pick]', async () => {
      await app.togglePicker();
      app.onPickerInterrupted();
      expect(app.isElementPickerActive).toBe(false);
      expect(app.pickerError).toBe('Picker stopped: page reloaded');
      await app.togglePicker();
      expect(app.pickerError).toBeNull();
    });

    it('Alt+H writes the hover key and a storage event syncs it', async () => {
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
      defineElement('profiler-waterfall', ProfilerWaterfall, 'src/panel/tabs/profiler-waterfall.html'),
      defineElement('overview-tab', OverviewTab, 'src/panel/tabs/overview-tab.html'),
      defineElement('store-tab', StoreTab, 'src/panel/tabs/store-tab.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
      defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
      defineElement('timeline-tab', TimelineTab, 'src/panel/tabs/timeline-tab.html'),
    ]);
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'components');
    const host = stubDebugHost();
    const { appHost, startPromise, stop } = createFixture('<panel-app></panel-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('panel-app')!).viewModel as any;
    vm.status.state = 'detected';
    await tasksSettled();

    const panels = () => [...appHost.querySelectorAll('.panel-tabs > [role="tabpanel"]')] as HTMLElement[];
    expect(panels()).toHaveLength(14);
    expect(panels().filter((panel) => !panel.hidden).map((panel) => panel.id)).toEqual(['panel-components']);
    const tree = appHost.querySelector('components-tab');
    expect(controlNames(appHost, 'components-tab .tree-pane > search-row')).toEqual(['Find component', 'Components only']);
    vm.status.version = 1;
    vm.updateHighlight = true;
    await tasksSettled();
    expect(controlNames(appHost, 'components-tab .tree-pane > search-row')).toEqual(['Find component', 'Components only', 'Clear counts']);
    vm.updateHighlight = false;
    vm.status.version = 2;
    await tasksSettled();

    vm.activeTab = 'store';
    await tasksSettled();
    expect(panels()).toHaveLength(14);
    expect(panels().filter((panel) => !panel.hidden).map((panel) => panel.id)).toEqual(['panel-store']);
    expect(appHost.querySelector('components-tab')).toBe(tree);
    expect(appHost.querySelector('#panel-store store-tab')!.textContent).toContain('No store found');
    expect(appHost.querySelectorAll('[aria-live]')).toHaveLength(1);
    expect(appHost.querySelector('.panel-bar .panel-logo')).toBeNull();
    const logo = appHost.querySelector<HTMLImageElement>('#tab-overview img')!;
    expect([logo.getAttribute('src'), logo.getAttribute('alt')]).toEqual(['images/48.png', '']);

    const pick = appHost.querySelectorAll<HTMLButtonElement>('button[aria-keyshortcuts="Alt+P"]');
    expect(pick).toHaveLength(1);
    expect(pick[0].disabled).toBe(false);
    expect(pick[0].title).toBe('Pick a component on the page (Alt+P)');
    expect(controlNames(appHost, '[role="toolbar"][aria-label="Panel actions"]')).toEqual(['Pick a component on the page', 'Settings']);
    expect(appHost.querySelector('button[aria-keyshortcuts="Alt+H"]')).toBeNull();
    pick[0].click();
    await Promise.resolve();
    await tasksSettled();
    expect(pick[0].getAttribute('aria-pressed')).toBe('true');
    expect(appHost.querySelector('.picker-strip[role="status"] button')!.textContent).toContain('Cancel');
    vm.cancelPicker();

    const gear = appHost.querySelector<HTMLButtonElement>('button[aria-label="Settings"]')!;
    gear.click();
    await tasksSettled();
    const region = appHost.querySelector('settings-page [role="region"]')!;
    expect(region.getAttribute('aria-labelledby')).toBe('settings-heading');
    expect([gear.getAttribute('aria-expanded'), gear.getAttribute('aria-controls')]).toEqual(['true', region.id]);
    expect([appHost.querySelector<HTMLElement>('.panel-tabs')!.hidden, appHost.querySelector<HTMLElement>('tab-bar')!.hidden]).toEqual([true, true]);
    expect(controlNames(appHost, '[role="toolbar"][aria-label="Panel actions"]')).toEqual(['Settings']);
    expect(tree!.isConnected).toBe(true);
    expect(region.querySelector('button')!.getAttribute('aria-label')).toBe('Back to Store');
    expect(document.activeElement?.id).toBe('settings-heading');

    region.querySelector('h2')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await tasksSettled();
    expect(appHost.querySelector('settings-page [role="region"]')).toBeNull();
    expect([appHost.querySelector<HTMLElement>('.panel-tabs')!.hidden, gear.getAttribute('aria-expanded')]).toEqual([false, 'false']);
    expect(panels().filter((panel) => !panel.hidden).map((panel) => panel.id)).toEqual(['panel-store']);
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Settings');

    await stop(true);
  });

  it('selects, reveals and focuses the tree row for an open-panel request', async () => {
    const elements = await Promise.all([
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('components-tab', ComponentsTab, 'src/panel/tabs/components-tab.html'),
      defineElement('profiler-waterfall', ProfilerWaterfall, 'src/panel/tabs/profiler-waterfall.html'),
      defineElement('overview-tab', OverviewTab, 'src/panel/tabs/overview-tab.html'),
      defineElement('store-tab', StoreTab, 'src/panel/tabs/store-tab.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
      defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
      defineElement('timeline-tab', TimelineTab, 'src/panel/tabs/timeline-tab.html'),
    ]);
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'router');
    const node = (componentId: string, name: string, children: any[] = []) =>
      ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
    const snapshot = { version: 2, apps: [node('aui-1', 'app', [node('aui-2', 'user-list', [node('aui-3', 'user-card')])])], generatedAt: 0 };
    const host = stubDebugHost({ getComponentTreeV2: mock().mockResolvedValue(snapshot) });
    const { appHost, startPromise, stop } = createFixture('<panel-app></panel-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    document.body.appendChild(appHost);
    const vm = CustomElement.for(appHost.querySelector('panel-app')!).viewModel as any;
    vm.status.state = 'detected';
    await tasksSettled();
    await tasksSettled();
    const tab = vm.componentsTab;
    tab.treeView.setCollapsed('aui-2', true);
    await tasksSettled();
    expect(appHost.querySelector('#tree-aui-3')).toBeNull();

    requestOpen({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-3' });
    await tasksSettled();
    await tasksSettled();

    expect(vm.activeTab).toBe('components');
    const row = appHost.querySelector('#tree-aui-3')!;
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe('tree-aui-3');
    expect(host.selectComponentByKey.mock.calls).toEqual([['aui-3']]);

    const reads = host.getComponentTreeV2.mock.calls.length;
    vm.selectComponent('aui-404');
    await tasksSettled();
    await tasksSettled();
    expect(host.getComponentTreeV2.mock.calls.length).toBe(reads + 1);
    expect(host.selectComponentByKey).toHaveBeenCalledTimes(1);
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(vm.announcer.message).toBe('This component is no longer on the page.');

    snapshot.apps[0].children.push(node('aui-9', 'user-detail'));
    vm.selectComponent('aui-9');
    await tasksSettled();
    await tasksSettled();
    expect(host.getComponentTreeV2.mock.calls.length).toBe(reads + 2);
    expect(appHost.querySelector('#tree-aui-9')!.getAttribute('aria-selected')).toBe('true');
    expect(host.selectComponentByKey.mock.calls.at(-1)).toEqual(['aui-9']);
    await stop(true);
  });
});

describe('PanelApp selection after a reload', () => {
  const node = (componentId: string, name: string, children: any[] = []): any =>
    ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
  const cards = (p: string) => ({ version: 2, apps: [node(`${p}1`, 'app', [node(`${p}2`, 'user-card'), node(`${p}3`, 'user-card')])], generatedAt: 0 });
  const info = (id: string) => ({ customElementInfo: { name: 'user-card', key: 'user-card', instanceId: id, aliases: [], bindables: [], properties: [] }, customAttributesInfo: [] });
  let app: any;
  let tab: any;
  let debugHost: any;

  beforeEach(async () => {
    localStorage.clear();
    jest.useFakeTimers();
    debugHost = stubDebugHost({ getComponentTreeV2: mock().mockResolvedValue(cards('a')) });
    debugHost.selectComponentByKey = mock((id: string) => app.onElementPicked(info(id)));
    const container = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost));
    app = container.get(PanelApp);
    tab = container.get(ComponentsTab);
    app.attaching();
    tab.activate(app);
    tab.attaching();
    await tab.loadComponentTree();
    tab.selectTreeNode('a3');
    debugHost.getComponentTreeV2.mockResolvedValue(cards('b'));
    app.onInspectedPageNavigated();
  });
  afterEach(() => {
    tab.detaching();
    app.detaching();
    jest.useRealTimers();
  });

  // DevTools selects the <body> or the remembered element of the new document itself, on a slow page after the restore
  const reports = { 'the app on <body>': { ...info('b1'), __selectedElement: 'body' }, 'no component': { customElementInfo: null, customAttributesInfo: [], __selectedElement: 'body' } };
  for (const [name, report] of Object.entries(reports)) {
    it(`stays on the restored component when Elements reports ${name} late`, async () => {
      await tab.loadComponentTree();
      expect(tab.selectedKey).toBe('b3');
      app.onElementPicked(report);
      expect([tab.selectedKey, app.selectedComponentKey]).toEqual(['b3', 'b3']);
    });
  }

  it('keeps the row the user picked instead', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue({ version: 2, apps: [node('b1', 'app')], generatedAt: 0 });
    await tab.loadComponentTree();
    tab.selectTreeNode('b1');
    app.onElementPicked(reports['no component']);
    expect(tab.selectedKey).toBe('b1');
  });

  it('follows Elements while the panel is hidden, and later again', async () => {
    await tab.loadComponentTree();
    app.setVisible(false);
    app.onElementPicked({ ...info('b2'), __selectedElement: 'user-card' });
    expect(tab.selectedKey).toBe('b2');
    app.setVisible(true);
    tab.selectTreeNode('b3');
    jest.advanceTimersByTime(5001);
    app.onElementPicked({ ...info('b2'), __selectedElement: 'user-card' });
    expect(tab.selectedKey).toBe('b2');
  });

  describe('an Elements pick is the last choice before the reload', () => {
    const elements = (id: string) => app.onElementPicked({ ...info(id), __selectedElement: 'user-card' });
    const reloadWith = async (p: string) => {
      debugHost.getComponentTreeV2.mockResolvedValue(cards(p));
      app.onInspectedPageNavigated();
      await tab.loadComponentTree();
    };

    beforeEach(async () => {
      await tab.loadComponentTree();
      jest.advanceTimersByTime(5001);
      tab.selectTreeNode('b1');
    });

    it('selects the picked component again, not the tree row clicked earlier', async () => {
      app.announcer.announce = mock();
      elements('b3');
      expect(tab.selectedKey).toBe('b3');
      await reloadWith('c');
      expect(tab.selectedKey).toBe('c3');
      expect(app.announcer.announce).toHaveBeenLastCalledWith('Selected user-card again after the page reloaded.');
    });

    it('measures the startup of the picked component', () => {
      tab.startup.start = mock().mockResolvedValue(undefined);
      elements('b3');
      tab.measureStartup();
      expect(tab.startup.start).toHaveBeenCalledWith([{ name: 'app', nth: 0 }, { name: 'user-card', nth: 1 }]);
    });

    it('still looks for it when Elements reports on the new page before the tree and the page reloads again', async () => {
      elements('b3');
      app.onInspectedPageNavigated();
      elements('b1');
      await reloadWith('c');
      expect(tab.selectedKey).toBe('c3');
    });
  });
});

describe('PanelApp saved profile without an app', () => {
  const PROFILE = { version: 3, timeOrigin: 0, startedAt: 0, stoppedAt: 10, truncated: false, otherRequests: [], activities: [{ index: 0, start: 0, end: 9, trigger: { kind: 'event', text: 'click → increment()' }, spans: [] }] };
  const savedFile = () =>
    new File([JSON.stringify({ format: 'aurelia-devtools-profile', version: 1, savedAt: '2026-12-06T14:12:00.000Z', page: { url: 'http://localhost:4173/', aureliaVersion: 2 }, profile: PROFILE })], 'p.json');

  async function renderPanel() {
    const elements = await Promise.all([
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('components-tab', ComponentsTab, 'src/panel/tabs/components-tab.html'),
      defineElement('overview-tab', OverviewTab, 'src/panel/tabs/overview-tab.html'),
      defineElement('profiler-tab', ProfilerTab, 'src/panel/tabs/profiler-tab.html'),
      defineElement('profiler-waterfall', ProfilerWaterfall, 'src/panel/tabs/profiler-waterfall.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
      defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
      defineElement('timeline-tab', TimelineTab, 'src/panel/tabs/timeline-tab.html'),
    ]);
    localStorage.clear();
    const notFound = { state: 'not-found', version: null, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } };
    const host = stubDebugHost({ getDetectionState: mock().mockResolvedValue(notFound), getPageUrl: mock().mockResolvedValue('http://localhost:4173/') });
    const fixture = createFixture('<panel-app></panel-app>', class {}, [...elements, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]);
    await fixture.startPromise;
    const vm = CustomElement.for(fixture.appHost.querySelector('panel-app')!).viewModel as any;
    await vm.refreshDetectionState();
    await tasksSettled();
    return Object.assign(fixture, { vm, host });
  }

  const settle = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
    await tasksSettled();
  };
  const tabNames = (root: Element) => [...root.querySelectorAll('.panel-bar tab-bar [role="tab"]')].map((tab) => tab.textContent!.trim());
  const buttonNamed = (root: Element, name: string) => [...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === name) as HTMLButtonElement | undefined;

  it('shows only the Profiler with the file, closes back to the notice, and keeps the file when an app is detected', async () => {
    const { appHost, vm, host, stop } = await renderPanel();
    expect(appHost.querySelector('state-notice .notice-title')!.textContent).toBe('No Aurelia app on this page yet');
    expect(buttonNamed(appHost, 'Load…')).toBeDefined();
    expect(appHost.querySelector('.panel-bar tab-bar')).toBeNull();

    expect(await vm.openProfile(new File(['nope'], 'x.json'))).toBe('This file is not an Aurelia DevTools profile.');
    expect(vm.fileOnly).toBe(false);

    expect(await vm.openProfile(savedFile())).toBeNull();
    await settle();
    expect(appHost.querySelector('state-notice')).toBeNull();
    expect(tabNames(appHost)).toEqual(['Profiler']);
    expect([...appHost.querySelectorAll('.panel-tabs > [role="tabpanel"]')].map((panel) => panel.id)).toEqual(['panel-profiler']);
    expect(appHost.querySelector('.profiler-loaded [role="status"]')!.textContent).toStartWith('Loaded from p.json');
    for (const name of ['Record', 'Reload and record', 'Save', 'Clear']) expect([name, buttonNamed(appHost, name)]).toEqual([name, undefined]);
    expect(appHost.querySelector('button[aria-keyshortcuts="Alt+P"]')).toBeNull();

    buttonNamed(appHost, 'Close profile')!.click();
    await settle();
    expect(appHost.querySelector('.panel-bar tab-bar')).toBeNull();
    expect(appHost.querySelector('state-notice .notice-title')!.textContent).toBe('No Aurelia app on this page yet');

    await vm.openProfile(savedFile());
    await settle();
    host.getDetectionState.mockResolvedValue({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } });
    await vm.refreshDetectionState();
    await settle();
    expect(tabNames(appHost)).toEqual(['Overview', 'Components', 'Services', 'Resources', 'Timeline', 'Messaging', 'Profiler', 'Memory', 'Router', 'Store']);
    expect(vm.activeTab).toBe('profiler');
    expect(appHost.querySelector('.profiler-loaded [role="status"]')!.textContent).toStartWith('Loaded from p.json');
    expect(buttonNamed(appHost, 'Record')).toBeDefined();
    await stop(true);
  });

  it('leaves the focus in a palette that opened before a shown tab took it', async () => {
    const { host, vm, stop } = await renderPanel();
    host.getDetectionState.mockResolvedValue({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } });
    await vm.refreshDetectionState();
    await settle();
    await new Promise((done) => setTimeout(done, 0));
    (document.activeElement as HTMLElement | null)?.blur();
    vm.showTab('profiler');
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true }));
    await settle();
    await new Promise((done) => setTimeout(done, 0));
    expect(document.activeElement?.id).not.toBe('tab-profiler');
    expect(vm.paletteEntries).not.toBeNull();
    await stop(true);
  });

  it('moves focus to the Profiler tab on open, and back to Load… with an announcement on close', async () => {
    const { appHost, vm, stop } = await renderPanel();
    const tick = () => new Promise((done) => setTimeout(done, 0));
    await vm.openProfile(savedFile());
    await settle();
    await tick();
    expect(document.activeElement?.id).toBe('tab-profiler');

    buttonNamed(appHost, 'Close profile')!.focus();
    buttonNamed(appHost, 'Close profile')!.click();
    await settle();
    await tick();
    expect(document.activeElement?.textContent?.trim()).toBe('Load…');
    expect(vm.announcer.message).toBe('No Aurelia app on this page yet');
    await stop(true);
  });

  it('keeps each tab mounted once while a reload passes through checking, and unmounts them when no app is found', async () => {
    const { appHost, vm, host, stop } = await renderPanel();
    const detected = { state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } };
    const checking = { state: null, version: null, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } };
    host.getDetectionState.mockResolvedValue(detected);
    await vm.refreshDetectionState();
    vm.activeTab = 'profiler';
    await settle();
    const profiler = vm.profilerTab;
    const panelIds = () => [...appHost.querySelectorAll('.panel-tabs > [role="tabpanel"]')].map((panel) => panel.id);
    expect(panelIds()).toEqual(PANEL_TABS.map((tab) => `panel-${tab.id}`));

    host.getDetectionState.mockResolvedValue(checking);
    void vm.refreshDetectionState();
    await Promise.resolve();
    host.getDetectionState.mockResolvedValue(detected);
    await vm.refreshDetectionState();
    await settle();
    expect(panelIds()).toEqual(PANEL_TABS.map((tab) => `panel-${tab.id}`));
    expect(vm.profilerTab === profiler).toBe(true);

    host.getDetectionState.mockResolvedValue({ ...detected, state: 'not-found', version: null });
    await vm.refreshDetectionState();
    await settle();
    expect(panelIds()).toEqual([]);
    expect(vm.profilerTab === null).toBe(true);
    await stop(true);
  });
});

describe('PanelApp timeline limit', () => {
  let app: any;

  beforeEach(() => {
    localStorage.clear();
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, stubDebugHost())).get(PanelApp);
  });

  it('defaults to 500', () => {
    expect(app.timelineBufferSize).toBe(500);
  });

  it.each([[12, 50], [99999, 5000], [1020, 1000], [Number.NaN, 500]])('clamps %p to %p and persists it', (input, expected) => {
    app.applySetting('bufferSize', input);
    expect(app.timelineBufferSize).toBe(expected);
    const fresh = DI.createContainer().register(Registration.instance(SidebarDebugHost, stubDebugHost())).get(PanelApp);
    expect(fresh.timelineBufferSize).toBe(expected);
  });

  it('survives storage that throws', () => {
    const setItem = localStorage.setItem;
    localStorage.setItem = () => {
      throw new Error('quota');
    };
    try {
      expect(() => app.applySetting('bufferSize', 100)).not.toThrow();
      expect(app.timelineBufferSize).toBe(100);
    } finally {
      localStorage.setItem = setItem;
    }
  });
});

describe('PanelApp timeline hooks', () => {
  let app: any;

  beforeEach(() => {
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, stubDebugHost())).get(PanelApp);
  });

  it('shows Timeline, Profiler and Memory in that order on Aurelia 1 and 2', () => {
    const ids = () => app.barTabs.map((tab: any) => tab.id);
    expect(ids().slice(4, 8)).toEqual(['timeline', 'messaging', 'profiler', 'memory']);
    app.status.version = 1;
    expect(ids().slice(4, 8)).toEqual(['timeline', 'messaging', 'profiler', 'memory']);
    expect(ids()).toContain('messaging');
  });

  it('keeps the remembered Profiler on Aurelia 1', async () => {
    app.activeTab = 'profiler';
    app.debugHost.getDetectionState = mock().mockResolvedValue({ state: 'detected', version: 1, hasPreHook: true });
    await app.refreshDetectionState();
    expect(app.activeTab).toBe('profiler');
  });

  it('shows a tab and focuses its tab button', async () => {
    const button = document.createElement('button');
    button.id = 'tab-timeline';
    document.body.append(button);
    app.showTab('timeline');
    expect(app.activeTab).toBe('timeline');
    await new Promise((done) => setTimeout(done, 0));
    expect(document.activeElement?.id).toBe('tab-timeline');
    button.remove();
  });

  it('marks the Timeline tab while recording without touching the shared tab list', () => {
    app.setRecording('timeline', true);
    expect(app.tabs.find((tab: any) => tab.id === 'timeline').recording).toBe(true);
    expect(PANEL_TABS.find((tab) => tab.id === 'timeline')!.recording).toBeUndefined();
  });

  it('marks every tab that records', () => {
    for (const id of ['timeline', 'profiler', 'memory', 'i18n']) app.setRecording(id, true);
    expect(app.tabs.filter((tab: any) => tab.recording).map((tab: any) => tab.id)).toEqual(['timeline', 'profiler', 'memory', 'i18n']);
    app.setRecording('profiler', false);
    expect(app.tabs.find((tab: any) => tab.id === 'profiler').recording).toBe(false);
  });

  it("asks the Profiler whether it still records when an agent stopped its recording, the page was reloaded or another tab opens", async () => {
    app.debugHost.getDetectionState = mock().mockResolvedValue({ state: 'detected', version: 2, hasPreHook: true });
    await app.refreshDetectionState();
    const readRecordingEnd = mock(async () => {});
    app.profilerTab = { readRecordingEnd };
    app.onHookEvents([{ kind: 'tree-changed', seq: 1, t: 0, payload: { added: [], removed: [] } }]);
    expect(readRecordingEnd).not.toHaveBeenCalled();
    app.onHookEvents([{ kind: 'agents-recorded', seq: 0, t: 0, payload: null }]);
    expect(readRecordingEnd).toHaveBeenCalledTimes(1);
    app.staleTabs = { tries: 0 };
    await app.refreshDetectionState();
    await app.refreshDetectionState();
    expect(readRecordingEnd).toHaveBeenCalledTimes(2);
    // the plugins of a slow page come before its detection
    app.staleTabs = { tries: 0 };
    await app.refreshOptionalTabs();
    await app.refreshDetectionState();
    expect(readRecordingEnd).toHaveBeenCalledTimes(3);
    app.activeTab = 'overview';
    expect(readRecordingEnd).toHaveBeenCalledTimes(4);
  });

  it('opens the settings on a field and forwards limit changes to the timeline tab', () => {
    app.timelineTab = { onBufferSizeChanged: mock(), onTabActive: mock() };
    app.openSettings('timeline-buffer-size');
    app.applySetting('bufferSize', 250);
    expect([app.settingsOpen, app.settingsFocus]).toEqual([true, 'timeline-buffer-size']);
    expect(app.timelineTab.onBufferSizeChanged).toHaveBeenCalledWith(250);
  });
});


describe('PanelApp performance track setting', () => {
  let app: any;
  let debugHost: ReturnType<typeof stubDebugHost>;
  const flushAsync = async () => {
    for (let i = 0; i < 4; i++) await Promise.resolve();
  };

  beforeEach(() => {
    localStorage.clear();
    debugHost = stubDebugHost({ configurePerformanceTrack: mock().mockResolvedValue({ enabled: true, version: 2 }) });
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp);
    app.attaching();
    app.announcer.announce = mock();
  });

  afterEach(() => app.detaching());

  it('is off by default and sends nothing on attach', () => {
    expect(app.performanceTrack).toBe(false);
    expect(app.performanceTrackError).toBeNull();
    expect(debugHost.configurePerformanceTrack).not.toHaveBeenCalled();
  });

  it('sends the flag, stores it and announces it when the page accepts it', async () => {
    app.applySetting('performanceTrack', true);
    expect(app.performanceTrack).toBe(true);
    await flushAsync();
    expect(debugHost.configurePerformanceTrack).toHaveBeenCalledWith({ enabled: true });
    expect(localStorage.getItem('au-devtools.performanceTrack')).toBe('true');
    expect(app.announcer.announce).toHaveBeenCalledWith('Aurelia performance track on');
  });

  it('reverts, shows the error and leaves the pref alone when the hook rejects', async () => {
    debugHost.configurePerformanceTrack.mockResolvedValue({ error: 'The page did not answer. Reload the page.' });
    app.applySetting('performanceTrack', true);
    await flushAsync();
    expect(app.performanceTrack).toBe(false);
    expect(app.performanceTrackError).toBe('The page did not answer. Reload the page.');
    expect(localStorage.getItem('au-devtools.performanceTrack')).toBeNull();
  });

  it('clears the error on the next successful toggle and when Settings closes', async () => {
    debugHost.configurePerformanceTrack.mockResolvedValue({ error: 'boom' });
    app.applySetting('performanceTrack', true);
    await flushAsync();
    app.onSettingsClose();
    expect(app.performanceTrackError).toBeNull();
    app.applySetting('performanceTrack', true);
    await flushAsync();
    debugHost.configurePerformanceTrack.mockResolvedValue({ enabled: false, version: 2 });
    app.applySetting('performanceTrack', false);
    await flushAsync();
    expect(app.performanceTrackError).toBeNull();
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Aurelia performance track off');
  });

  it('restores the stored flag without sending it', () => {
    localStorage.setItem('au-devtools.performanceTrack', 'true');
    const fresh = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp) as any;
    fresh.attaching();
    expect(fresh.performanceTrack).toBe(true);
    expect(debugHost.configurePerformanceTrack).not.toHaveBeenCalled();
    fresh.detaching();
  });

  it('has no keyboard shortcut', async () => {
    for (let c = 65; c <= 90; c++) {
      const code = `Key${String.fromCharCode(c)}`;
      for (const mods of [{ altKey: true }, { ctrlKey: true }, { altKey: true, shiftKey: true }, { ctrlKey: true, shiftKey: true }]) {
        window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true, ...mods }));
      }
    }
    await flushAsync();
    expect(app.performanceTrack).toBe(false);
    expect(debugHost.configurePerformanceTrack).not.toHaveBeenCalled();
  });
});

describe('PanelApp update highlighting setting', () => {
  let app: any;
  let debugHost: ReturnType<typeof stubDebugHost>;
  const flushAsync = async () => {
    for (let i = 0; i < 4; i++) await Promise.resolve();
  };
  // straight to this panel's handler: a shell another spec file left attached would also hear a window keydown
  const press = (init: KeyboardEventInit) => app.onShortcut(new KeyboardEvent('keydown', { code: 'KeyU', cancelable: true, ...init }));

  beforeEach(() => {
    localStorage.clear();
    debugHost = stubDebugHost();
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp);
    app.attaching();
    app.status.version = 2;
    app.announcer.announce = mock();
  });

  afterEach(() => {
    app.detaching();
    localStorage.clear();
  });

  it('is off by default', () => {
    expect(app.updateHighlight).toBe(false);
    expect(app.updateHighlightError).toBeNull();
  });

  it('Alt+U toggles the pref, applies it and announces it; other modifiers do nothing', async () => {
    press({ altKey: true, ctrlKey: true });
    press({ altKey: true, shiftKey: true });
    press({ altKey: true, metaKey: true });
    await flushAsync();
    expect(app.updateHighlight).toBe(false);
    expect(debugHost.enableUpdateHighlight).not.toHaveBeenCalled();

    press({ altKey: true });
    await flushAsync();
    expect(app.updateHighlight).toBe(true);
    expect(localStorage.getItem('au-devtools.updateHighlight')).toBe('true');
    expect(debugHost.enableUpdateHighlight).toHaveBeenCalledWith(true, false);
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Track updates on');

    press({ altKey: true });
    await flushAsync();
    expect(app.updateHighlight).toBe(false);
    expect(debugHost.enableUpdateHighlight).toHaveBeenLastCalledWith(false, false);
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Track updates off');
  });

  it('Alt+P, Alt+H and Alt+U in a text field do nothing and keep the typed character', async () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    const events = ['KeyP', 'KeyH', 'KeyU'].map((code) => new KeyboardEvent('keydown', { code, altKey: true, bubbles: true, cancelable: true }));
    for (const event of events) input.dispatchEvent(event);
    input.remove();
    await flushAsync();
    expect(events.map((e) => e.defaultPrevented)).toEqual([false, false, false]);
    expect(app.updateHighlight).toBe(false);
    expect(debugHost.enableUpdateHighlight).not.toHaveBeenCalled();
  });

  it('the checkbox path announces the same way', async () => {
    app.applySetting('updateHighlight', true);
    await flushAsync();
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Track updates on');
  });

  it('Turn on pressed twice leaves Track updates on', async () => {
    app.turnOnUpdateHighlight();
    app.turnOnUpdateHighlight();
    await flushAsync();
    expect(app.updateHighlight).toBe(true);
    expect(debugHost.enableUpdateHighlight).toHaveBeenLastCalledWith(true, false);
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Track updates on');
  });

  it('Turn off pressed twice leaves Track updates off', async () => {
    app.updateHighlight = true;
    app.turnOffUpdateHighlight();
    app.turnOffUpdateHighlight();
    await flushAsync();
    expect(app.updateHighlight).toBe(false);
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Track updates off');
  });

  it('Turn on keeps Track updates on when another surface already turned it on', async () => {
    app.updateHighlight = true;
    app.turnOnUpdateHighlight();
    await flushAsync();
    expect(app.updateHighlight).toBe(true);
    expect(localStorage.getItem('au-devtools.updateHighlight')).toBe('true');
  });

  it('toggles on Aurelia 1 too', async () => {
    app.status.version = 1;
    press({ altKey: true });
    await flushAsync();
    expect(app.updateHighlight).toBe(true);
    expect(debugHost.enableUpdateHighlight).toHaveBeenCalledWith(true, false);
    expect(app.announcer.announce).toHaveBeenCalledWith('Track updates on');
  });

  it('keeps the pref on and shows an error with Retry when attaching fails', async () => {
    debugHost.enableUpdateHighlight.mockResolvedValue({ error: 'boom' });
    app.applySetting('updateHighlight', true);
    await flushAsync();
    expect(app.updateHighlight).toBe(true);
    expect(app.updateHighlightError).toBe('Could not attach to bindings: boom');
    debugHost.enableUpdateHighlight.mockResolvedValue({ enabled: true, status: 'ok' });
    app.retryUpdateHighlight();
    await flushAsync();
    expect(debugHost.enableUpdateHighlight).toHaveBeenCalledTimes(2);
    expect(debugHost.enableUpdateHighlight).toHaveBeenLastCalledWith(true, false);
    expect(app.updateHighlightError).toBeNull();
  });

  it('shows no error while the hook is pending', async () => {
    debugHost.enableUpdateHighlight.mockResolvedValue({ enabled: true, status: 'pending' });
    app.applySetting('updateHighlight', true);
    await flushAsync();
    expect(app.updateHighlightError).toBeNull();
  });

  it('syncs from a storage event', () => {
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.updateHighlight', newValue: 'true' }));
    expect(app.updateHighlight).toBe(true);
  });

  it('does not outline updates by default; Outline updates stores, announces and applies with tracking', async () => {
    expect(app.updateOutline).toBe(false);
    app.applySetting('updateOutline', true);
    await flushAsync();
    expect(app.updateOutline).toBe(true);
    expect(localStorage.getItem('au-devtools.updateOutline')).toBe('true');
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Outline updates on');
    app.applySetting('updateHighlight', true);
    await flushAsync();
    expect(debugHost.enableUpdateHighlight).toHaveBeenLastCalledWith(true, true);
    expect(app.updateHighlight).toBe(true);
  });

  it('syncs Outline updates from a storage event and applies it while tracking', async () => {
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.updateHighlight', newValue: 'true' }));
    localStorage.setItem('au-devtools.updateOutline', 'true');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.updateOutline', newValue: 'true' }));
    await flushAsync();
    expect(app.updateOutline).toBe(true);
    expect(debugHost.enableUpdateHighlight).toHaveBeenLastCalledWith(true, true);
  });
});

describe('PanelApp plugins tab', () => {
  const create = (plugins: any[] = []) => {
    const debugHost = stubDebugHost({ getPlugins: mock().mockResolvedValue(plugins) });
    const app: any = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp);
    return { app, debugHost };
  };
  const ids = (app: any) => app.barTabs.map((tab: any) => tab.id);
  const panel = { id: 'cart', label: 'Cart', order: 0, builtIn: false, hasPanel: true, hasInspector: false };

  afterEach(() => localStorage.clear());

  it('lists the tabs of an Aurelia 2 page without plugin panels, Components selected', async () => {
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'components');
    const { app } = create();
    await app.refreshDetectionState();
    expect(app.barTabs.map((tab: any) => tab.label)).toEqual(['Overview', 'Components', 'Services', 'Resources', 'Timeline', 'Messaging', 'Profiler', 'Memory', 'Router', 'Store']);
    expect(app.activeTab).toBe('components');
  });

  it('adds Plugins last with the first plugin panel and removes it with the last', async () => {
    const { app, debugHost } = create([panel]);
    await app.refreshDetectionState();
    expect(ids(app).at(-1)).toBe('plugins');
    expect(app.barTabs.at(-1).title).toBe('Plugins: panels added by Aurelia plugins and by this app');
    app.activeTab = 'plugins';
    debugHost.getPlugins.mockResolvedValue([{ ...panel, hasPanel: false }]);
    await app.refreshOptionalTabs();
    expect(ids(app)).not.toContain('plugins');
    expect(app.activeTab).toBe('overview');
    expect(app.announcer.message).toBe('Plugins tab closed: no plugin panels on this page');
  });

  it('showPlugin shows the Plugins tab with that plugin selected', async () => {
    const { app } = create([panel]);
    await app.refreshDetectionState();
    const select = mock((_id: string) => {});
    app.pluginsTab = { select, onTabActive() {}, onTabShown() {} };
    app.showPlugin('cart');
    expect(select.mock.calls).toEqual([['cart']]);
    expect(app.activeTab).toBe('plugins');
  });

  it('keeps a remembered Plugins tab while the plugin list loads, then falls back without plugins', async () => {
    localStorage.setItem('au-devtools.panel.tab', 'plugins');
    const { app } = create();
    expect(app.activeTab).toBe('plugins');
    expect(ids(app)).toContain('plugins');
    await app.refreshDetectionState();
    expect(app.activeTab).toBe('overview');
  });

  it('leaves out Router and Store when no app of the frame has them, and one app with them is enough', async () => {
    const { app, debugHost } = create();
    debugHost.getApps.mockResolvedValue([{ version: 2, host: 'a', startedAt: 0, router: false, stores: [] }]);
    await app.refreshDetectionState();
    expect(ids(app)).not.toContain('router');
    expect(ids(app)).not.toContain('store');
    debugHost.getApps.mockResolvedValue([{ version: 2, host: 'a', startedAt: 0, router: true, stores: ['default'] }, { version: 2, host: 'b', startedAt: 0, router: false, stores: [] }]);
    await app.refreshOptionalTabs();
    expect(ids(app)).toEqual(expect.arrayContaining(['router', 'store']));
  });

  it('falls back from a remembered Store tab on a page without a store and says why', async () => {
    localStorage.setItem('au-devtools.panel.tab', 'store');
    const { app, debugHost } = create();
    debugHost.getApps.mockResolvedValue([{ version: 2, host: 'a', startedAt: 0, router: true, stores: [] }]);
    expect(ids(app)).toContain('store');
    await app.refreshDetectionState();
    expect(app.activeTab).toBe('overview');
    expect(app.announcer.message).toBe('Store tab closed: no store on this page');
  });

  it('has the Router tab read its routes again once the app list has a router', async () => {
    const { app, debugHost } = create();
    const refresh = mock(async () => {});
    app.routerTab = { refresh };
    debugHost.getApps.mockResolvedValue([{ version: 1, host: 'a', startedAt: 0, router: false, stores: [] }]);
    await app.refreshOptionalTabs();
    expect(refresh).not.toHaveBeenCalled();
    debugHost.getApps.mockResolvedValue([{ version: 1, host: 'a', startedAt: 0, router: true, stores: [] }]);
    await app.refreshOptionalTabs();
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  describe('the shown tab after a reload', () => {
    const app2 = { version: 2, host: 'a', startedAt: 0, router: true, stores: ['default'] };
    const setup = async (tab: string) => {
      const plugins = [panel, { ...panel, id: 'au:i18n' }, { ...panel, id: 'au:validation' }];
      const { app, debugHost } = create(plugins);
      app.attaching();
      await app.refreshDetectionState();
      app.visible = true;
      app.activeTab = tab;
      const read = mock(async () => {});
      if (tab === 'plugins') app.pluginsTab = { onTabActive: read, onTabShown: mock() };
      else app[tab === 'i18n' ? 'i18nTab' : 'validationTab'] = { refresh: read, onTabActive: mock() };
      const navigate = () => app.pageListeners.forEach((listener: () => void) => listener());
      return { app, debugHost, plugins, read, navigate };
    };

    it.each(['plugins', 'i18n', 'validation'])('%s is read once, when the page answers and its app runs', async (tab) => {
      const { app, debugHost, plugins, read, navigate } = await setup(tab);
      navigate();
      expect(read).not.toHaveBeenCalled();
      debugHost.getPlugins.mockResolvedValue({ error: 'has no execution context' });
      debugHost.getApps.mockResolvedValue({ error: 'has no execution context' });
      await app.refreshDetectionState();
      debugHost.getPlugins.mockResolvedValue([]);
      debugHost.getApps.mockResolvedValue([]);
      await app.refreshDetectionState();
      expect(read).not.toHaveBeenCalled();
      expect(app.activeTab).toBe(tab);
      debugHost.getPlugins.mockResolvedValue(plugins);
      debugHost.getApps.mockResolvedValue([app2]);
      await app.refreshDetectionState();
      await app.refreshDetectionState();
      expect(read).toHaveBeenCalledTimes(1);
      app.detaching();
    });

    it('shows the error of a page that never answers after five reads, and reads again when it does', async () => {
      const { app, debugHost, plugins, read, navigate } = await setup('i18n');
      navigate();
      debugHost.getPlugins.mockResolvedValue({ error: 'no answer' });
      for (let i = 0; i < 4; i++) await app.refreshDetectionState();
      expect(read).not.toHaveBeenCalled();
      for (let i = 0; i < 3; i++) await app.refreshDetectionState();
      expect(read).toHaveBeenCalledTimes(1);
      debugHost.getPlugins.mockResolvedValue(plugins);
      await app.refreshDetectionState();
      expect(read).toHaveBeenCalledTimes(2);
      app.detaching();
    });

    it('does not take an answer of the page before the reload', async () => {
      const { app, debugHost, plugins, read, navigate } = await setup('i18n');
      let answer = (_plugins: unknown) => {};
      debugHost.getPlugins.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
      navigate();
      const old = app.refreshDetectionState();
      await new Promise((resolve) => setTimeout(resolve, 0));
      navigate();
      answer(plugins);
      await old;
      expect(read).not.toHaveBeenCalled();
      await app.refreshDetectionState();
      expect(read).toHaveBeenCalledTimes(1);
      app.detaching();
    });

    it.each([['settingsOpen', true], ['visible', false]])('is not read with %s %s', async (field, value) => {
      const { app, read, navigate } = await setup('i18n');
      app[field] = value;
      navigate();
      await app.refreshDetectionState();
      expect(app.staleTabs).toBeNull();
      expect(read).not.toHaveBeenCalled();
      app.detaching();
    });
  });

  it('reads the optional tabs again when the inspected frame changes', async () => {
    const { app, debugHost } = create();
    await app.refreshDetectionState();
    expect(ids(app)).toContain('router');
    debugHost.getApps.mockResolvedValue([{ version: 2, host: 'a', startedAt: 0, router: false, stores: ['default'] }]);
    await app.followFrame('http://localhost/frame.html', false);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ids(app)).not.toContain('router');
    app.showTab('router');
    expect(app.activeTab).not.toBe('router');
  });

  it('keeps the tabs when the app list cannot be read', async () => {
    const { app, debugHost } = create();
    debugHost.getApps.mockResolvedValue({ error: 'no hook' });
    await app.refreshDetectionState();
    expect(ids(app)).toEqual(expect.arrayContaining(['router', 'store']));
  });

  it('restores Plugins as the stored tab when the page has plugin panels', async () => {
    localStorage.setItem('au-devtools.panel.tab', 'plugins');
    const { app } = create([panel]);
    await app.refreshDetectionState();
    expect(app.activeTab).toBe('plugins');
  });

  it('shows the Timeline Plugins chip only while a plugin adds Timeline rows', async () => {
    const { app, debugHost } = create([{ ...panel, hasPanel: false, hasTimeline: true }]);
    await app.refreshDetectionState();
    expect(app.hasTimelinePlugins).toBe(true);
    expect(ids(app)).not.toContain('plugins');
    debugHost.getPlugins.mockResolvedValue([panel]);
    await app.refreshOptionalTabs();
    expect(app.hasTimelinePlugins).toBe(false);
  });

  it('Built-in plugins: i18n or Validation alone shows the Plugins chip and syncs the Timeline rows', async () => {
    const { app, debugHost } = create([{ id: 'au:i18n', label: 'i18n', api: 2, order: 100 } as any]);
    const syncPluginRows = mock(() => {});
    app.timelineTab = { syncPluginRows } as any;
    await app.refreshDetectionState();
    expect(app.hasTimelinePlugins).toBe(true);
    expect(syncPluginRows).toHaveBeenCalled();
    debugHost.getPlugins.mockResolvedValue([{ id: 'au:validation', label: 'Validation', api: 2, order: 100 } as any]);
    await app.refreshOptionalTabs();
    expect(app.hasTimelinePlugins).toBe(true);
  });

  it('reads the plugin list again when plugins change', async () => {
    const { app, debugHost } = create();
    app.attaching();
    await app.refreshDetectionState();
    debugHost.getPlugins.mockResolvedValue([panel]);
    app.onHookEvents([{ kind: 'plugins-changed', payload: { ids: ['cart'] } }]);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(ids(app)).toContain('plugins');
    app.detaching();
  });

  const i18n = { id: 'au:i18n', label: 'i18n', order: 100, builtIn: true, hasPanel: false, hasInspector: false, hasTimeline: false };
  const validation = { ...i18n, id: 'au:validation', label: 'Validation' };

  it('Only i18n: lists i18n after Store, no Validation and no Plugins', async () => {
    const { app } = create([i18n]);
    await app.refreshDetectionState();
    expect(ids(app).slice(-3)).toEqual(['router', 'store', 'i18n']);
  });

  it('lists i18n and Validation between Store and Plugins when the page has both', async () => {
    const { app } = create([panel, i18n, validation]);
    await app.refreshDetectionState();
    expect(ids(app).slice(-5)).toEqual(['router', 'store', 'i18n', 'validation', 'plugins']);
  });

  it('i18n and Validation stay unknown until the plugin list answers', () => {
    localStorage.clear();
    const { app } = create([i18n, validation]);
    expect(ids(app)).not.toContain('i18n');
    expect(ids(app)).not.toContain('validation');
  });

  it('i18n goes: a new page without au:i18n selects Overview and says why', async () => {
    const { app, debugHost } = create([i18n]);
    await app.refreshDetectionState();
    app.activeTab = 'i18n';
    debugHost.getPlugins.mockResolvedValue([]);
    await app.refreshOptionalTabs();
    expect(app.activeTab).toBe('overview');
    expect(app.announcer.message).toBe('i18n tab closed: no i18n on this page');
  });

  it('falls back from a remembered Validation tab on a page without validation', async () => {
    localStorage.setItem('au-devtools.panel.tab', 'validation');
    const { app } = create([i18n]);
    expect(ids(app)).toContain('validation');
    await app.refreshDetectionState();
    expect(app.activeTab).toBe('overview');
    expect(app.announcer.message).toBe('Validation tab closed: no validation on this page');
  });

  it('closes Plugins when only i18n and Validation are left', async () => {
    const { app, debugHost } = create([panel, i18n, validation]);
    await app.refreshDetectionState();
    app.activeTab = 'plugins';
    debugHost.getPlugins.mockResolvedValue([i18n, validation]);
    await app.refreshOptionalTabs();
    expect(ids(app).slice(-2)).toEqual(['i18n', 'validation']);
    expect(app.activeTab).toBe('overview');
    expect(app.announcer.message).toBe('Plugins tab closed: no plugin panels on this page');
  });

  it('shows Plugins once an Aurelia 1 app creates its DialogService with a later component, and then reads no more', async () => {
    jest.useFakeTimers();
    try {
      const { app, debugHost } = create([i18n]);
      debugHost.getApps.mockResolvedValue([{ version: 1, host: 'a', startedAt: 0, router: false, stores: [] }]);
      app.attaching();
      await app.refreshDetectionState();
      const reads = debugHost.getPlugins.mock.calls.length;
      const treeChanges = async () => {
        for (let i = 0; i < 3; i++) app.onHookEvents([{ kind: 'tree-changed', payload: {} }]);
        jest.advanceTimersByTime(300);
        for (let i = 0; i < 10; i++) await Promise.resolve();
      };
      await treeChanges();
      expect(debugHost.getPlugins.mock.calls.length).toBe(reads + 1);
      expect(ids(app)).not.toContain('plugins');
      debugHost.getPlugins.mockResolvedValue([i18n, { ...panel, id: 'au:dialog', label: 'Dialogs', builtIn: true }]);
      await treeChanges();
      expect(ids(app)).toContain('plugins');
      await treeChanges();
      expect(debugHost.getPlugins.mock.calls.length).toBe(reads + 2);
      app.detaching();
    } finally {
      jest.useRealTimers();
    }
  });

  it('reads the plugin list again for a new page, so a reload without plugins drops the tab', async () => {
    const { app, debugHost } = create([panel]);
    app.attaching();
    await app.refreshDetectionState();
    expect(ids(app)).toContain('plugins');
    debugHost.getPlugins.mockResolvedValue([]);
    app.onInspectedPageNavigated();
    await app.refreshDetectionState();
    expect(ids(app)).not.toContain('plugins');
    app.detaching();
  });
});

describe('PanelApp problems tab', () => {
  const boom = { id: 1, t: 1, message: 'boom', source: 'lifecycle', componentId: 'aui-3', componentName: 'counter' };
  const crad = { tag: 'user-crad', componentId: 'aui-1', componentName: 'app', count: 1 };
  const ids = (app: any) => app.barTabs.map((tab: any) => tab.id);
  const flush = async () => {
    for (let i = 0; i < 10; i++) await Promise.resolve();
  };
  let app: any;
  let debugHost: ReturnType<typeof stubDebugHost>;

  async function open(overrides: Record<string, any> = {}, tab = 'components') {
    localStorage.setItem('au-devtools.panel.tab', tab);
    debugHost = stubDebugHost(overrides);
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp);
    app.attaching();
    await flush();
  }

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
  });

  afterEach(() => {
    app.detaching();
    jest.useRealTimers();
  });

  it('First error: a push shows the tab last and changes neither the active tab nor the reads', async () => {
    await open();
    expect(ids(app)).not.toContain('problems');
    app.onHookEvents([{ kind: 'error', payload: boom }]);
    expect(ids(app).at(-1)).toBe('problems');
    expect(app.activeTab).toBe('components');
    jest.advanceTimersByTime(10_000);
    await flush();
    expect(debugHost.getErrors).toHaveBeenCalledTimes(1);
  });

  it('shows the tab for an error, or an unregistered element, from before the panel opened', async () => {
    await open({ getErrors: mock().mockResolvedValue([boom]) });
    expect(ids(app).at(-1)).toBe('problems');
    app.detaching();
    await open({ getUnknownElements: mock().mockResolvedValue([crad]) });
    expect(ids(app).at(-1)).toBe('problems');
  });

  it('reads the unregistered elements once more after the first tree change, then only while Overview or Problems is shown', async () => {
    await open();
    const reads = () => debugHost.getUnknownElements.mock.calls.length;
    const first = reads();
    const change = async () => {
      app.onHookEvents([{ kind: 'tree-changed', payload: {} }, { kind: 'tree-changed', payload: {} }]);
      jest.advanceTimersByTime(250);
      await flush();
    };
    await change();
    expect(reads()).toBe(first + 1);
    await change();
    expect(reads()).toBe(first + 1);
    app.activeTab = 'overview';
    expect(reads()).toBe(first + 2);
    await change();
    expect(reads()).toBe(first + 3);
  });

  it('Clear: the tab stays until the page is left, and the inspector and tree lose their errors', async () => {
    await open({ getErrors: mock().mockResolvedValue([boom]), clearErrors: mock().mockResolvedValue(true) });
    app.componentsTab = { onAllErrorsCleared: mock(), onTabActive: mock(), rootOf: mock() };
    app.inspector = { dropErrors: mock() };
    await app.problems.clear();
    app.onProblemsCleared();
    expect(app.componentsTab.onAllErrorsCleared).toHaveBeenCalled();
    expect(app.inspector.dropErrors).toHaveBeenCalled();
    expect(ids(app).at(-1)).toBe('problems');
    app.inspector = null;
    debugHost.getErrors.mockResolvedValue([]);
    app.onInspectedPageNavigated();
    expect(ids(app)).not.toContain('problems');
    await app.refreshDetectionState();
    await flush();
    expect(ids(app)).not.toContain('problems');
  });

  it('keeps a remembered Problems tab while the page is read, then falls back and says why', async () => {
    let answer!: (value: unknown) => void;
    await open({ getErrors: mock().mockReturnValue(new Promise((resolve) => (answer = resolve))) }, 'problems');
    expect(app.activeTab).toBe('problems');
    expect(ids(app)).toContain('problems');
    answer([]);
    await flush();
    expect(app.activeTab).toBe('overview');
    expect(app.announcer.message).toBe('Problems tab closed: no problems on this page');
  });

  it('reads another frame anew', async () => {
    await open({ getErrors: mock().mockResolvedValue([boom]) });
    debugHost.getErrors.mockResolvedValue([]);
    await app.followFrame('http://localhost/child.html');
    await flush();
    expect(app.problems.rows).toEqual([]);
    expect(ids(app)).not.toContain('problems');
  });
});

describe('PanelApp frames', () => {
  const TOP = { url: null, label: 'Top frame (no Aurelia)', title: 'http://localhost:4173/frames.html', apps: 0, version: null, inspectable: true };
  const IFRAME = { url: 'http://localhost:4173/', label: 'localhost:4173/', title: 'http://localhost:4173/', apps: 1, version: 2, inspectable: true };
  const CROSS = { url: 'http://localhost:4174/', label: 'localhost:4174/ (cannot inspect)', title: 'http://localhost:4174/', apps: 0, version: null, inspectable: false };
  let app: any;
  let debugHost: ReturnType<typeof stubDebugHost>;
  let frameURL: string | null;

  beforeEach(async () => {
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'components');
    frameURL = null;
    debugHost = stubDebugHost({
      listFrames: mock().mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME, CROSS]),
      selectFrame: mock(async (url: string | null) => {
        frameURL = url;
        return true;
      }),
      onFrameDocumentAdded: mock().mockReturnValue(mock()),
    });
    Object.defineProperty(debugHost, 'frameURL', { get: () => frameURL });
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp);
    app.attaching();
    app.announcer.announce = mock();
    await new Promise((resolve) => setTimeout(resolve, 0));
    debugHost.selectFrame.mockClear();
  });

  afterEach(() => app.detaching());

  it('keeps a frame that reloads until its app starts again, and says it is gone when none starts', async () => {
    const without = [{ ...TOP, label: 'Top frame', apps: 1 }];
    await app.followFrame(IFRAME.url);
    app.announcer.announce.mockClear();
    jest.useFakeTimers();
    const pass = async (ms: number) => {
      jest.advanceTimersByTime(ms);
      for (let i = 0; i < 20; i++) await Promise.resolve();
    };
    try {
      debugHost.listFrames.mockResolvedValue(without);
      debugHost.documentsChecked.mockImplementationOnce(async () => app.onSelectedFrameReloaded());
      await app.refreshFrames();
      expect([app.selectedFrame, app.frames.length]).toEqual([IFRAME.url, 3]);
      debugHost.listFrames.mockResolvedValue([...without, IFRAME]);
      await pass(NAVIGATION_RETRY_MS);
      expect([app.selectedFrame, app.frames.length]).toEqual([IFRAME.url, 2]);

      debugHost.listFrames.mockResolvedValue(without);
      debugHost.documentsChecked.mockImplementationOnce(async () => app.onSelectedFrameReloaded());
      await app.refreshFrames();
      for (let i = 0; i < NAVIGATION_RETRIES; i++) {
        expect(app.selectedFrame).toBe(IFRAME.url);
        await pass(NAVIGATION_RETRY_MS);
      }
      expect(app.selectedFrame).toBeNull();
      expect(app.announcer.announce).toHaveBeenCalledWith('The frame of the selected component is gone.');
    } finally {
      jest.useRealTimers();
    }
  });

  it('keeps a frame whose app has not started when the check after it meets the next reload', async () => {
    const without = [{ ...TOP, label: 'Top frame', apps: 1 }];
    await app.followFrame(IFRAME.url);
    app.announcer.announce.mockClear();
    jest.useFakeTimers();
    const pass = async () => {
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      for (let i = 0; i < 20; i++) await Promise.resolve();
    };
    try {
      debugHost.listFrames.mockResolvedValue(without);
      debugHost.documentsChecked.mockResolvedValueOnce(false);
      await app.refreshFrames();
      expect(debugHost.awaitsFrame).toHaveBeenCalledWith(IFRAME.url);
      expect(app.selectedFrame).toBe(IFRAME.url);
      debugHost.listFrames.mockResolvedValue([...without, IFRAME]);
      await pass();
      expect([app.selectedFrame, app.announcer.announce.mock.calls.length]).toEqual([IFRAME.url, 0]);

      debugHost.listFrames.mockResolvedValue(without);
      debugHost.documentsChecked.mockResolvedValue(false);
      await app.refreshFrames();
      for (let i = 0; i < NAVIGATION_RETRIES; i++) {
        expect(app.selectedFrame).toBe(IFRAME.url);
        await pass();
      }
      expect(app.selectedFrame).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('counts a frame as gone at once when its app ran at the reported reload and stops later', async () => {
    const without = [{ ...TOP, label: 'Top frame', apps: 1 }];
    await app.followFrame(IFRAME.url);
    app.onSelectedFrameReloaded();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(app.selectedFrame).toBe(IFRAME.url);
    debugHost.listFrames.mockResolvedValue(without);
    await app.refreshFrames();
    expect(app.selectedFrame).toBeNull();
    expect(app.announcer.announce).toHaveBeenCalledWith('The frame of the selected component is gone.');
  });

  it('drops a frame list that was asked for before the reload was reported', async () => {
    await app.followFrame(IFRAME.url);
    let answer!: (frames: unknown[]) => void;
    debugHost.listFrames.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)));
    const outdated = app.refreshFrames();
    app.onSelectedFrameReloaded();
    await new Promise((resolve) => setTimeout(resolve, 0));
    answer([{ ...TOP, label: 'Top frame', apps: 1 }]);
    await outdated;
    expect([app.selectedFrame, app.frames.length]).toEqual([IFRAME.url, 3]);
  });

  it('tells the tabs a reload of the selected frame alone, reads its problems again and drops the component of the old document', async () => {
    await app.followFrame(IFRAME.url);
    const told: boolean[] = [];
    app.onPageNavigated((frameOnly: boolean) => told.push(frameOnly));
    app.problems.reset = mock();
    app.readProblems = mock();
    app.selectedElement = { name: 'counter' };
    app.onSelectedFrameReloaded();
    expect([told, app.selectedFrame, app.selectedElement]).toEqual([[true], IFRAME.url, null]);
    expect([app.problems.reset.mock.calls.length, app.readProblems.mock.calls.length]).toEqual([1, 1]);
    app.onInspectedPageNavigated();
    expect(told).toEqual([true, false]);
  });

  const tabsTab = () => {
    const components = { onFramesChanged: mock(), onFrameTreeChanged: mock(), selectComponent: mock(), selectFirstTopComponent: mock() };
    app.componentsTab = components;
    return components;
  };

  it('follows the first iframe app when the top frame has none, and shows which app the other tabs show', async () => {
    const components = tabsTab();
    debugHost.listFrames.mockResolvedValue([TOP, IFRAME, CROSS]);
    await app.refreshFrames();
    expect(app.frames.map((frame: any) => frame.label)).toEqual(['Top frame (no Aurelia)', 'localhost:4173/', 'localhost:4174/ (cannot inspect)']);
    expect(components.onFramesChanged).toHaveBeenCalledTimes(1);
    expect(debugHost.selectFrame).toHaveBeenCalledWith(IFRAME.url, 'panel');
    expect([app.selectedFrame, app.frameLabel, app.frameTitle]).toEqual([IFRAME.url, 'localhost:4173/', 'http://localhost:4173/']);
    debugHost.selectFrame.mockClear();
    await app.refreshFrames();
    expect(debugHost.selectFrame).not.toHaveBeenCalled();
    expect(components.onFramesChanged).toHaveBeenCalledTimes(1);
  });

  it('stays in the top frame when it has an app', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME]);
    await app.refreshFrames();
    expect(debugHost.selectFrame).not.toHaveBeenCalled();
    expect(app.frameLabel).toBeNull();
  });

  it('Other tabs follow: following a frame mounts every tab but Components again and announces it', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME]);
    await app.refreshFrames();
    const before = [...app.tabs];
    await app.followFrame(IFRAME.url);
    expect(debugHost.selectFrame).toHaveBeenCalledWith(IFRAME.url, 'panel');
    expect(app.tabs.map((tab: any, i: number) => tab === before[i])).toEqual(app.tabs.map((tab: any) => tab.id === 'components'));
    expect(debugHost.getDetectionState).toHaveBeenCalled();
    expect(app.announcer.announce).toHaveBeenCalledWith('Other tabs now show the app in localhost:4173/.');
    await app.followFrame(null);
    expect(app.frameLabel).toBeNull();
    expect(app.announcer.announce).toHaveBeenLastCalledWith('Other tabs now show the app in the top frame.');
  });

  it('Frame removed: selects the top frame\'s first component and announces it', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME]);
    const components = tabsTab();
    await app.followFrame(IFRAME.url);
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }]);
    await app.refreshFrames();
    expect(app.selectedFrame).toBeNull();
    expect(debugHost.selectFrame).toHaveBeenLastCalledWith(null, 'panel');
    expect(components.selectFirstTopComponent).toHaveBeenCalledTimes(1);
    expect(app.announcer.announce).toHaveBeenCalledWith('The frame of the selected component is gone.');
  });

  it('handles a frame the debug host could not find the same way', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME]);
    await app.followFrame(IFRAME.url);
    frameURL = null;
    await app.onFrameGone();
    expect(app.selectedFrame).toBeNull();
    expect(app.announcer.announce).toHaveBeenCalledWith('The frame of the selected component is gone.');
  });

  it('passes tree changes of other frames to the Components tab', () => {
    const components = tabsTab();
    app.onFrameTreeChanged(null);
    expect(components.onFrameTreeChanged).toHaveBeenCalledTimes(1);
  });

  const openRequest = (frameUrl: string | null) => {
    (window as any)[OPEN_REQUEST_KEY] = { type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-3', frameUrl };
    window.dispatchEvent(new Event(OPEN_REQUEST_EVENT));
    return new Promise((resolve) => setTimeout(resolve, 0));
  };

  it('Panel follows the frame: an open request selects the component\'s row in its frame', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME]);
    await openRequest(IFRAME.url);
    expect(debugHost.selectFrame).toHaveBeenCalledWith(IFRAME.url, 'panel');
    expect(app.activeTab).toBe('components');
    expect(app.pendingComponentId).toBe(`aui-3@${IFRAME.url}`);
    expect((window as any)[OPEN_REQUEST_KEY]).toBeUndefined();
  });

  it('selects a top-frame component by its plain id', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME]);
    await openRequest(null);
    expect(debugHost.selectFrame).not.toHaveBeenCalled();
    expect(app.pendingComponentId).toBe('aui-3');
  });

  it('announces a frame the panel cannot inspect and selects nothing', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, CROSS]);
    await openRequest(CROSS.url);
    expect(debugHost.selectFrame).not.toHaveBeenCalled();
    expect(app.pendingComponentId).toBeNull();
    expect(app.announcer.announce).toHaveBeenCalledWith('This component is in a frame the panel cannot inspect.');
  });

  it('reads a request left on the window before it attached', async () => {
    app.detaching();
    (window as any)[OPEN_REQUEST_KEY] = { type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-5', frameUrl: null };
    app.attaching();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(app.pendingComponentId).toBe('aui-5');
    expect((window as any)[OPEN_REQUEST_KEY]).toBeUndefined();
  });

  it('goes back to the top frame and lists the frames again after the page navigates', async () => {
    debugHost.listFrames.mockResolvedValue([{ ...TOP, label: 'Top frame', apps: 1 }, IFRAME]);
    await app.followFrame(IFRAME.url);
    debugHost.listFrames.mockClear();
    frameURL = null;
    app.onInspectedPageNavigated();
    expect(app.selectedFrame).toBeNull();
    expect(debugHost.listFrames).toHaveBeenCalledTimes(1);
  });

  it('lists frames when shown and on new documents, but not while hidden', async () => {
    let added: () => void = () => undefined;
    debugHost.onFrameDocumentAdded.mockImplementation((listener: () => void) => {
      added = listener;
      return mock();
    });
    app.detaching();
    app.attaching();
    debugHost.listFrames.mockClear();
    app.setVisible(false);
    added();
    expect(debugHost.listFrames).not.toHaveBeenCalled();
    app.setVisible(true);
    expect(debugHost.listFrames).toHaveBeenCalledTimes(1);
    added();
    expect(debugHost.listFrames).toHaveBeenCalledTimes(2);
  });
});

describe('PanelApp frame label (rendered)', () => {
  it('shows "App in" with the frame of the selected component and no Frame select', async () => {
    const elements = await Promise.all([
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
    ]);
    localStorage.clear();
    const host = stubDebugHost({
      getDetectionState: mock().mockResolvedValue({ state: 'not-found', version: null, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } }),
      listFrames: mock().mockResolvedValue([
        { url: null, label: 'Top frame (no Aurelia)', title: 'http://localhost:4173/frames.html', apps: 0, version: null, inspectable: true },
        { url: 'http://localhost:4173/', label: 'localhost:4173/', title: 'http://localhost:4173/', apps: 1, version: 2, inspectable: true },
      ]),
      selectFrame: mock().mockResolvedValue(true),
      onFrameDocumentAdded: mock().mockReturnValue(mock()),
    });
    const { appHost, startPromise, stop } = createFixture('<panel-app></panel-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    for (let i = 0; i < 6; i++) await Promise.resolve();
    await tasksSettled();
    expect(appHost.querySelectorAll('select.frame-select')).toHaveLength(0);
    const label = appHost.querySelector<HTMLElement>('.panel-bar .toolbar-frame')!;
    expect([label.textContent!.trim(), label.title]).toEqual(['App in localhost:4173/', 'http://localhost:4173/']);
    await stop(true);
  });
});

describe('PanelApp status bar and logo tab (rendered)', () => {
  const mount = async (detected = true) => {
    const elements = await Promise.all([
      defineElement('problems-tab', ProblemsTab, 'src/panel/tabs/problems-tab.html'),
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('profiler-tab', ProfilerTab, 'src/panel/tabs/profiler-tab.html'),
      defineElement('timeline-tab', TimelineTab, 'src/panel/tabs/timeline-tab.html'),
      defineElement('plugins-tab', PluginsTab, 'src/panel/tabs/plugins-tab.html'),
      defineElement('plugin-content', PluginContent, 'src/sidebar/components/plugin-content.html'),
      defineElement('components-tab', ComponentsTab, 'src/panel/tabs/components-tab.html'),
      defineElement('profiler-waterfall', ProfilerWaterfall, 'src/panel/tabs/profiler-waterfall.html'),
      defineElement('overview-tab', OverviewTab, 'src/panel/tabs/overview-tab.html'),
      defineElement('store-tab', StoreTab, 'src/panel/tabs/store-tab.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
      defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
    ]);
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'components');
    const notFound = { state: 'not-found', version: null, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } };
    const host = stubDebugHost({
      getApps: mock().mockResolvedValue([{ index: 0, version: 2, rootId: null, host: 'my-app', router: false, stores: ['default'] }]),
      ...(!detected && { getDetectionState: mock().mockResolvedValue(notFound) }),
    });
    const fixture = createFixture('<panel-app></panel-app>', class {}, [...elements, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]);
    await fixture.startPromise;
    const vm = CustomElement.for(fixture.appHost.querySelector('panel-app')!).viewModel as any;
    if (detected) vm.status.state = 'detected';
    await tasksSettled();
    await tasksSettled();
    return { ...fixture, vm };
  };
  const bar = (root: Element) => root.querySelector<HTMLElement>('footer[aria-label="Status"]');
  const items = (root: Element) => [...root.querySelectorAll('footer[aria-label="Status"] .status-item')].map((item) => item.textContent!.trim());
  const barRefresh = (root: Element) => bar(root)?.querySelector('refresh-button button')?.getAttribute('aria-label') ?? null;

  it('Enter before the typing pause ends steps to the first match in Components, ArrowDown focuses it', async () => {
    const { appHost, vm, stop } = await mount();
    const node = (componentId: string, name: string, children: unknown[] = []) => ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
    vm.debugHost.getComponentTreeV2.mockResolvedValue({ version: 2, apps: [node('a', 'my-app', [node('b', 'user-card'), node('c', 'wizard-step')])], generatedAt: 0 });
    await vm.componentsTab.loadComponentTree();
    await tasksSettled();
    await typeAndPress(appHost, 'Find component', 'wizard', 'Enter');
    expect(vm.componentsTab.selectedId).toBe('c');
    expect(await typeAndPress(appHost, 'Find component', 'user', 'ArrowDown')).toContain('user-card');
    await stop(true);
    appHost.remove();
  });

  it("ends the bar with the active tab's Refresh, none in its toolbar and none on a recorder", async () => {
    const { appHost, vm, stop } = await mount();
    expect(barRefresh(appHost)).toBe('Refresh components');
    expect(appHost.querySelectorAll('components-tab refresh-button')).toHaveLength(0);
    const loads = vm.debugHost.getComponentTreeV2.mock.calls.length;
    bar(appHost)!.querySelector<HTMLButtonElement>('refresh-button button')!.click();
    await tasksSettled();
    expect(vm.debugHost.getComponentTreeV2.mock.calls.length).toBe(loads + 1);
    expect(vm.debugHost.readShownValues).not.toHaveBeenCalled();
    vm.selectedElement = { name: 'counter', key: 'counter', instanceId: 'aui-4', aliases: [], bindables: [], properties: [] };
    bar(appHost)!.querySelector<HTMLButtonElement>('refresh-button button')!.click();
    await tasksSettled();
    expect(vm.debugHost.getComponentTreeV2.mock.calls.length).toBe(loads + 2);
    expect(vm.debugHost.readShownValues.mock.calls.map(([key, ask]: any) => [key, ask.always])).toEqual([['aui-4', true]]);

    vm.activeTab = 'store';
    await tasksSettled();
    expect(barRefresh(appHost)).toBe('Refresh store state');
    expect(appHost.querySelectorAll('store-tab refresh-button')).toHaveLength(0);

    vm.activeTab = 'timeline';
    await tasksSettled();
    expect(bar(appHost)).not.toBeNull();
    expect(barRefresh(appHost)).toBeNull();
    await stop(true);
  });

  it("shows the active tab's totals, none while Settings is open, and is not live", async () => {
    const { appHost, vm, stop } = await mount();
    expect(bar(appHost)!.className).toContain('status-bar');
    expect(items(appHost)).toEqual(['0 components']);
    expect(bar(appHost)!.closest('[aria-live]')).toBeNull();
    expect(bar(appHost)!.querySelectorAll('[aria-live]')).toHaveLength(0);

    vm.activeTab = 'store';
    await tasksSettled();
    expect(items(appHost)).toEqual(['0 actions']);

    vm.activeTab = 'overview';
    for (let i = 0; i < 4; i++) await tasksSettled();
    expect(items(appHost)).toEqual([]);
    expect(bar(appHost)!.querySelector('refresh-button button')!.getAttribute('aria-label')).toBe('Refresh apps');
    expect(appHost.querySelector('overview-tab .pane-toolbar')).toBeNull();

    vm.activeTab = 'plugins';
    await tasksSettled();
    await tasksSettled();
    expect(items(appHost)).toEqual([]);
    expect(barRefresh(appHost)).toBe('Refresh plugin data');

    vm.activeTab = 'profiler';
    await tasksSettled();
    await tasksSettled();
    expect(appHost.querySelectorAll('profiler-tab')).toHaveLength(1);
    expect(bar(appHost)).toBeNull();

    vm.activeTab = 'components';
    vm.toggleSettings();
    await tasksSettled();
    expect(bar(appHost)).toBeNull();
    await stop(true);
  });

  describe('Open in editor', () => {
    const SITE = { url: 'http://localhost/src/counter.ts', line: 5, column: 3 };
    const FAILED = 'Could not open counter.ts in your editor: Your editor did not answer.';
    const press = (key: string) => window.dispatchEvent(new KeyboardEvent('keydown', { key }));

    async function mountWith(result: { ok: boolean; message: string }) {
      const mounted = await mount();
      const { vm } = mounted;
      vm.debugHost.openInEditor = mock(async () => result);
      vm.editor.save({ root: 'C:/app', preset: 'vscode', template: '' });
      vm.onHookEvents([{ kind: 'error', payload: { id: 1, t: 1, message: 'boom', source: 'lifecycle', componentId: 'aui-3', componentName: 'counter' } }]);
      const openIn = async (tab: string) => {
        vm.activeTab = tab;
        await tasksSettled();
        await tasksSettled();
        await vm.compositions[tab].controller.viewModel.openSiteInEditor(SITE);
        await tasksSettled();
      };
      return { ...mounted, openIn };
    }

    for (const tab of ['timeline', 'problems']) {
      it(`shows a failure in ${tab} before the totals until the next click or key`, async () => {
        const { appHost, vm, openIn, stop } = await mountWith({ ok: false, message: 'Your editor did not answer.' });
        await openIn(tab);
        const totals = items(appHost).slice(1);
        expect(items(appHost)[0]).toBe(FAILED);
        expect(bar(appHost)!.title).toStartWith(FAILED);
        expect(bar(appHost)!.querySelectorAll('[aria-live], [role="status"], [role="alert"]')).toHaveLength(0);
        press('Shift');
        await tasksSettled();
        expect(items(appHost)[0]).toBe(FAILED);
        appHost.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await tasksSettled();
        expect(items(appHost)).toEqual(totals);
        await openIn(tab);
        press('a');
        await tasksSettled();
        expect(items(appHost)).toEqual(totals);
        expect(vm.announcer.message).toBe('Your editor did not answer.');
        await stop(true);
      });
    }

    it('shows a failure in a tab without totals and a Refresh, not in Settings and not in the next tab', async () => {
      const { appHost, vm, stop } = await mountWith({ ok: false, message: 'Your editor did not answer.' });
      vm.activeTab = 'profiler';
      await tasksSettled();
      await vm.editor.open({ kind: 'site', site: SITE });
      await tasksSettled();
      expect(items(appHost)).toEqual([FAILED]);
      vm.toggleSettings();
      await tasksSettled();
      expect(bar(appHost)).toBeNull();
      vm.toggleSettings();
      vm.activeTab = 'plugins';
      await tasksSettled();
      expect(items(appHost)).toEqual([]);
      await stop(true);
    });

    it('shows nothing for an opened file, and a hand-over although the user goes on', async () => {
      const { appHost, openIn, vm, stop } = await mountWith({ ok: true, message: 'Opened src/counter.ts:5 in VS Code' });
      await openIn('timeline');
      expect(appHost.querySelectorAll('.status-note')).toHaveLength(0);
      vm.debugHost.openInEditor.mockResolvedValue({ ok: true, message: 'Sent src/counter.ts:5 to VS Code.' });
      await openIn('timeline');
      press('a');
      await tasksSettled();
      expect(items(appHost)[0]).toBe('Sent src/counter.ts:5 to VS Code.');
      vm.editor.dropNote();
      await stop(true);
    });
  });

  it('announces the match count once a filter the user types in settles', async () => {
    const { appHost, vm, stop } = await mount();
    const said = spyOn(vm.announcer, 'announceThrottled');
    const input = appHost.querySelector<HTMLInputElement>('input[aria-label="Find component"]')!;
    expect(input.getAttribute('aria-describedby')).toStartWith('search-count-');
    input.value = 'zzz';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await new Promise((r) => setTimeout(r, MATCH_ANNOUNCE_MS + 20));
    await tasksSettled();
    expect(said.mock.calls).toEqual([['No matches']]);
    await stop(true);
  });

  it('shows the Components match count before and after a step, described by the search field', async () => {
    const { appHost, vm, stop } = await mount();
    const node = (componentId: string, name: string, children: any[] = []) => ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
    vm.debugHost.getComponentTreeV2.mockResolvedValue({ version: 2, apps: [node('aui-1', 'app', [node('aui-2', 'user-card'), node('aui-3', 'user-list')])], generatedAt: 0 });
    await vm.componentsTab.loadComponentTree();
    await tasksSettled();
    const input = appHost.querySelector<HTMLInputElement>('components-tab .tree-search input')!;
    const count = () => appHost.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent;
    expect(count()).toBeUndefined();
    vm.componentsTab.searchText = 'user';
    await new Promise((resolve) => setTimeout(resolve, 200));
    await tasksSettled();
    expect(count()).toBe('2 matches');
    expect(appHost.querySelector('footer.status-bar')!.textContent).not.toContain('match');
    vm.componentsTab.step(1);
    await tasksSettled();
    expect(count()).toBe('1 of 2');
    expect(vm.announcer.message).toStartWith('Match 1 of 2: ');
    await stop(true);
  });

  it('shows the logo as the Overview tab, and the separate logo only without that tab', async () => {
    const { appHost, vm, stop } = await mount(false);
    expect(appHost.querySelector<HTMLImageElement>('.panel-bar img.panel-logo')!.getAttribute('alt')).toBe('');
    vm.debugHost.getDetectionState.mockResolvedValue({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 0, dropped: 0 } });
    await vm.refreshDetectionState();
    await tasksSettled();
    const tab = appHost.querySelector('#tab-overview')!;
    expect(tab.querySelector('img')!.getAttribute('alt')).toBe('');
    expect(tab.textContent).toContain('Overview');
    expect(tab.querySelector('.sr-only')!.textContent).toBe('Overview');
    expect(tab.getAttribute('title')).toStartWith('Overview: ');
    expect(appHost.querySelector('.panel-bar .panel-logo')).toBeNull();
    vm.toggleSettings();
    await tasksSettled();
    expect(appHost.querySelectorAll('.panel-bar .panel-logo')).toHaveLength(1);
    await stop(true);
  });

  it('hides every status item but the first below 360 px', async () => {
    const css = await Bun.file('src/panel/panel-app.css').text();
    expect(css).toMatch(/@container \(max-width: 359\.98px\) \{\s*\.status-item:not\(:first-child\) \{\s*display: none;/);
  });
});

describe('PanelApp app switcher', () => {
  const TWO_APPS = [
    { version: 2, host: 'app', startedAt: 0, rootId: 'r1', router: true, stores: [] },
    { version: 2, host: 'second-app', startedAt: 0, rootId: 'r2', router: false, stores: ['cart'] },
  ];
  const TREE = { version: 2, generatedAt: 0, apps: [
    { componentId: 'r1', name: 'app', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children: [] },
    { componentId: 'r2', name: 'second-app', kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 1, children: [] },
  ] };

  const mount = async (apps: any[]) => {
    const elements = await Promise.all([
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('components-tab', ComponentsTab, 'src/panel/tabs/components-tab.html'),
      defineElement('profiler-waterfall', ProfilerWaterfall, 'src/panel/tabs/profiler-waterfall.html'),
      defineElement('overview-tab', OverviewTab, 'src/panel/tabs/overview-tab.html'),
      defineElement('store-tab', StoreTab, 'src/panel/tabs/store-tab.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
      defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
    ]);
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'store');
    const host = stubDebugHost({ getApps: mock().mockResolvedValue(apps), getComponentTreeV2: mock().mockResolvedValue(TREE) });
    const fixture = createFixture('<panel-app></panel-app>', class {}, [...elements, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]);
    await fixture.startPromise;
    const vm = CustomElement.for(fixture.appHost.querySelector('panel-app')!).viewModel as any;
    vm.status.state = 'detected';
    vm.status.version = 2;
    await vm.refreshOptionalTabs();
    await tasksSettled();
    const button = () => fixture.appHost.querySelector<HTMLButtonElement>('.panel-bar .app-switcher-btn');
    const text = (el: Element | null) => el?.textContent!.replace(/\s+/g, ' ').trim();
    return { ...fixture, vm, host, button, text };
  };

  it('One app shows no switcher and no version', async () => {
    const { appHost, button, text, stop } = await mount([TWO_APPS[0]]);
    expect(button()).toBeNull();
    expect(text(appHost.querySelector('.panel-bar'))).not.toContain('Aurelia 2');
    await stop(true);
  });

  it('Two apps show the switcher, and its menu lists the apps with a fact line each', async () => {
    const { appHost, button, text, stop } = await mount(TWO_APPS);
    expect(text(button())).toBe('All apps ▾');
    expect([button()!.getAttribute('aria-haspopup'), button()!.getAttribute('aria-expanded')]).toEqual(['menu', 'false']);
    button()!.click();
    for (let i = 0; i < 4; i++) await Promise.resolve();
    await tasksSettled();
    const items = [...appHost.querySelectorAll('.app-menu [role="menuitemradio"]')];
    expect(items.map((item) => [text(item.querySelector('.app-menu-name')), text(item.querySelector('.app-menu-facts')) ?? null, item.getAttribute('aria-checked')])).toEqual([
      ['All apps', null, 'true'],
      ['app', '1 component · router', 'false'],
      ['second-app', '1 component · 1 store · cart', 'false'],
    ]);
    expect(text(appHost.querySelector('.app-menu-note'))).toBe('Scopes Components, Services and Messaging.');
    expect(button()!.getAttribute('aria-expanded')).toBe('true');
    await stop(true);
  });

  it('opens the switcher with ArrowDown', async () => {
    const { appHost, button, stop } = await mount(TWO_APPS);
    button()!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    for (let i = 0; i < 4; i++) await Promise.resolve();
    await tasksSettled();
    expect(appHost.querySelectorAll('.app-menu [role="menuitemradio"]')).toHaveLength(3);
    await stop(true);
  });

  it('Narrow switcher: one icon button with the accessible name; below 900 px only the icon shows', async () => {
    const { button, stop } = await mount(TWO_APPS);
    expect(button()!.getAttribute('aria-label')).toBe('App: All apps');
    expect(button()!.querySelectorAll('svg.app-switcher-icon')).toHaveLength(1);
    const css = await Bun.file('src/panel/panel-app.css').text();
    const narrow = css.split('@container (max-width: 899.98px) {')[1].split(/\r?\n\}/)[0];
    expect(narrow).toContain('.app-switcher-label { display: none; }');
    expect(narrow).toContain('.app-switcher-icon { display: block; }');
    await stop(true);
  });

  it('picking an app scopes the tabs, names it with its place and announces it; All apps widens again', async () => {
    const { button, text, vm, stop } = await mount(TWO_APPS);
    await vm.toggleAppMenu();
    vm.pickApp(vm.appMenu[2]);
    await tasksSettled();
    expect([vm.appScope, vm.scopeRootId, vm.appMenu]).toEqual([1, 'r2', null]);
    expect(vm.appNames).toEqual(['app', 'second-app']);
    expect(text(button())).toBe('second-app ▾ 2 of 2');
    expect(button()!.getAttribute('aria-label')).toBe('App: second-app, 2 of 2');
    expect(vm.announcer.message).toBe('Components, Services and Messaging now show second-app.');
    await vm.toggleAppMenu();
    vm.pickApp(vm.appMenu[0]);
    expect([vm.appScope, vm.scopeRootId]).toEqual([null, null]);
    expect(vm.announcer.message).toBe('Components, Services and Messaging show every app.');
    await stop(true);
  });

  describe('scope state', () => {
    let app: any;
    let debugHost: ReturnType<typeof stubDebugHost>;

    beforeEach(async () => {
      localStorage.clear();
      debugHost = stubDebugHost({ getApps: mock().mockResolvedValue(TWO_APPS), getComponentTreeV2: mock().mockResolvedValue(TREE) });
      app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(PanelApp);
      await app.refreshOptionalTabs();
      await app.toggleAppMenu();
      app.pickApp(app.appMenu[2]);
    });

    it('names the apps for the other tabs before the menu was open, and forgets the names of a page that is gone', async () => {
      app.onInspectedPageNavigated();
      expect(app.appNames).toEqual([]);
      await app.refreshOptionalTabs();
      for (let i = 0; i < 4; i++) await Promise.resolve();
      expect([app.appMenu, app.appNames]).toEqual([null, ['app', 'second-app']]);
    });

    it('reads the names again when Messaging opens, for an app that started late', async () => {
      app.appNames = ['app', '<div>'];
      app.activeTab = 'messaging';
      for (let i = 0; i < 4; i++) await Promise.resolve();
      expect(app.appNames).toEqual(['app', 'second-app']);
    });

    it('Reset on navigation: the switcher reads All apps again', () => {
      app.onInspectedPageNavigated();
      expect([app.appScope, app.appSwitcherText]).toEqual([null, 'All apps']);
    });

    it('resets on a frame change', async () => {
      await app.followFrame('http://localhost/frame.html', false);
      expect(app.appScope).toBeNull();
    });

    it('Reset when the app goes: an app list without the picked root widens and says so', async () => {
      debugHost.getApps.mockResolvedValue([TWO_APPS[0], { ...TWO_APPS[1], rootId: 'r9' }]);
      await app.refreshOptionalTabs();
      expect(app.appScope).toBeNull();
      expect(app.announcer.message).toBe('The picked app is gone. Components, Services and Messaging show every app.');
    });

    it('Selection from elsewhere widens the scope: a component of another app is selected with every app shown', () => {
      app.componentsTab = { rootOf: (id: string) => (id === 'u1' ? 'r1' : id === 's1' ? 'r2' : null), selectComponent: mock(), onTabActive: mock() };
      app.selectComponent('s1');
      expect(app.appScope).toBe(1);
      app.selectComponent('u1');
      expect(app.appScope).toBeNull();
      expect(app.announcer.message).toBe('Components, Services and Messaging show every app.');
      expect(app.componentsTab.selectComponent.mock.calls).toEqual([['s1'], ['u1']]);
    });

    it('an Elements selection widens only while the panel is hidden; DevTools selecting <body> on its own keeps the pick', () => {
      app.componentsTab = { rootOf: (id: string) => (id === 'u1' ? 'r1' : null), followShell: mock(), onTabActive: mock() };
      const pick = () => app.onElementPicked({ customElementInfo: { name: 'user-card', key: 'u1', instanceId: 'u1', bindables: [], properties: [] }, customAttributesInfo: [] });
      pick();
      expect(app.appScope).toBe(1);
      app.setVisible(false);
      pick();
      expect(app.appScope).toBeNull();
    });

    it('tells Services when the scope changes', async () => {
      app.servicesTab = { onScopeChanged: mock() };
      await app.toggleAppMenu();
      app.pickApp(app.appMenu[1]);
      expect(app.servicesTab.onScopeChanged).toHaveBeenCalledTimes(1);
    });

    it('picking an app drops a Components or Messaging selection of another app, keeps one of the picked app', async () => {
      const clear = (app.clearSelection = mock());
      app.componentsTab = { selectedKey: 'u1', rootOf: (id: string) => (id === 'u1' ? 'r1' : id === 's1' ? 'r2' : null) };
      app.messagingTab = { selectedKey: { appIndex: 0, group: 'channel', name: 'a' } };
      await app.toggleAppMenu();
      app.pickApp(app.appMenu[2]);
      expect([clear.mock.calls.length, app.messagingTab.selectedKey]).toEqual([1, null]);
      app.componentsTab.selectedKey = 's1';
      app.messagingTab.selectedKey = { appIndex: 1, group: 'channel', name: 'b' };
      await app.toggleAppMenu();
      app.pickApp(app.appMenu[2]);
      expect([clear.mock.calls.length, app.messagingTab.selectedKey?.name]).toEqual([1, 'b']);
    });
  });
});

describe('Reactivity graph in the panel (rendered)', () => {
  const originals = { getContext: HTMLCanvasElement.prototype.getContext };
  const node = (componentId: string, name: string, children: any[] = []) => ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children });
  const tree = (...children: any[]) => ({ version: 2, apps: [node('aui-1', 'app', children)], generatedAt: 0 });
  const flows: Record<string, unknown> = { 'aui-4': snapshots.v2.counter, 'aui-5': snapshots.v2['user-card'] };
  const info = (instanceId: string, name: string, current: unknown) => ({ name, key: name, instanceId, aliases: [], bindables: [], properties: [{ name: 'value', value: current, type: 'number' }] });
  let panel: Awaited<ReturnType<typeof mount>>;

  async function mount() {
    const elements = await Promise.all([
      defineElement('panel-app', PanelApp, 'src/panel/panel-app.html'),
      defineElement('components-tab', ComponentsTab, 'src/panel/tabs/components-tab.html'),
      defineElement('profiler-waterfall', ProfilerWaterfall, 'src/panel/tabs/profiler-waterfall.html'),
      defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      defineElement('flow-steps', FlowSteps, 'src/sidebar/components/flow-steps.html'),
      defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
      defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
      defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      defineElement('reactivity-graph', ReactivityGraph, 'src/panel/reactivity-graph/reactivity-graph.html'),
    ]);
    localStorage.clear();
    localStorage.setItem('au-devtools.panel.tab', 'components');
    const host = stubDebugHost({
      getComponentTreeV2: mock().mockResolvedValue(tree(node('aui-4', 'counter'), node('aui-5', 'user-card'))),
      getDataFlow: mock((id: string) => Promise.resolve(flows[id])),
    });
    const fixture = createFixture('<panel-app></panel-app>', class {}, [...elements, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]);
    await fixture.startPromise;
    document.body.appendChild(fixture.appHost);
    const vm = CustomElement.for(fixture.appHost.querySelector('panel-app')!).viewModel as any;
    host.selectComponentByKey = mock((id: string) => vm.onElementPicked({ customElementInfo: info(id, id === 'aui-4' ? 'counter' : 'user-card', 1), customAttributesInfo: [] }));
    vm.status.state = 'detected';
    await settle();
    vm.componentsTab.selectTreeNode('aui-4');
    await settle();
    const one = <T extends Element = HTMLElement>(selector: string) => fixture.appHost.querySelector<T>(selector)!;
    const texts = (selector: string) => [...fixture.appHost.querySelectorAll(selector)].map((item) => item.textContent!.replace(/\s+/g, ' ').trim());
    return Object.assign(fixture, { vm, host, one, texts });
  }
  const settle = async () => {
    for (let i = 0; i < 4; i++) {
      await new Promise((resolve) => setTimeout(resolve, 0));
      await tasksSettled();
    }
  };
  const press = async (key: string) => {
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await settle();
  };

  beforeEach(async () => {
    HTMLCanvasElement.prototype.getContext = (() => ({ font: '', measureText: (text: string) => ({ width: text.length * 6.6 }) })) as never;
    panel = await mount();
  });
  afterEach(async () => {
    await panel.stop(true);
    document.body.innerHTML = '';
    HTMLCanvasElement.prototype.getContext = originals.getContext;
  });

  const focused = () => document.activeElement!.id || document.activeElement!.className;

  it('Components: Enter on a tree row goes to the inspector pane, Enter there does nothing, Esc comes back to the row', async () => {
    const { vm, host } = panel;
    const tree = vm.componentsTab.treeView;
    tree.focusRow('aui-4');
    await press('Enter');
    expect(focused()).toBe('inspector-pane');
    await press('Escape');
    expect(focused()).toBe('tree-aui-4');

    tree.focusRow('aui-5');
    await press('Enter');
    expect([focused(), vm.componentsTab.selectedKey]).toEqual(['inspector-pane', 'aui-5']);
    const selections = host.selectComponentByKey.mock.calls.length;
    await press('Enter');
    expect([focused(), host.selectComponentByKey.mock.calls.length]).toEqual(['inspector-pane', selections]);
    const reached = mock();
    document.addEventListener('keydown', reached);
    await press('Escape');
    document.removeEventListener('keydown', reached);
    expect([focused(), reached.mock.calls.length]).toEqual(['tree-aui-5', 0]);
  });

  it('Components: Ctrl+F and / in the pane go to Find component while an iframe row hides the inspector', async () => {
    const { vm, one } = panel;
    const label = () => document.activeElement!.getAttribute('aria-label');
    const find = async (id: string, init: KeyboardEventInit) => {
      vm.componentsTab.selectTreeNode(id);
      await settle();
      one('.inspector-pane').focus();
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }));
      await settle();
      return label();
    };
    const ctrlF = { key: 'f', ctrlKey: true };
    expect(await find('aui-4', ctrlF)).toBe('Filter properties');
    expect(await find('frame@http://localhost:4173/', ctrlF)).toBe('Find component');
    expect(await find('frame@http://localhost:4173/', { key: '/' })).toBe('Find component');
    expect(await find('aui-4', ctrlF)).toBe('Filter properties');
  });

  it('Components: an open value editor and an open menu keep Esc, the next Esc goes to the row', async () => {
    const { appHost, one, texts } = panel;
    one('.property-row').focus();
    await press('F2');
    expect(document.activeElement!.className).toContain('property-editor');
    await press('Escape');
    expect([focused(), texts('.property-editor')]).toEqual([one('.property-row').className, []]);
    one('.property-row').dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect(document.activeElement!.getAttribute('role')).toStartWith('menuitem');
    await press('Escape');
    expect([appHost.querySelectorAll('[role="menu"]').length, one('.inspector-pane').contains(document.activeElement)]).toEqual([0, true]);
    await press('Escape');
    expect(focused()).toBe('tree-aui-4');
  });

  it('Components: Esc opens the branch of the selected row, and goes to a listed row when the search hides the selected one', async () => {
    const { vm, one } = panel;
    const tree = vm.componentsTab.treeView;
    tree.setCollapsed('aui-1', true);
    await settle();
    one('.inspector-pane').focus();
    await press('Escape');
    expect(focused()).toBe('tree-aui-4');

    vm.componentsTab.setSearch('user');
    await settle();
    one('.inspector-pane').focus();
    await press('Escape');
    expect(focused()).toBe('tree-aui-1');
  });

  it('opens from the header and from a row on the data the rows have, without another page call, and Show row leads back', async () => {
    const { one, texts, host, vm } = panel;
    one('[data-section="reactivity"]').click();
    await settle();
    expect(host.getDataFlow).toHaveBeenCalledTimes(1);
    one('.section-header-row [data-icon="branch"]').click();
    await settle();
    expect([texts('#graph-title'), panel.appHost.querySelectorAll('.graph-box').length]).toEqual([['Reactivity of counter'], 12]);
    await press('Escape');
    expect(panel.appHost.querySelector('.graph-dialog') === null).toBe(true);
    one('[data-flow-property="doubled"] [data-icon="branch"]').click();
    await settle();
    await press('Enter');
    expect(texts('.graph-details h3')).toEqual(['doubled']);
    expect(host.getDataFlow).toHaveBeenCalledTimes(1);
    one('.graph-details [data-icon="go-to"]').click();
    await settle();
    expect(vm.componentsTab.graph).toBeNull();
    expect(document.activeElement?.closest('[data-flow-property]')?.getAttribute('data-flow-property')).toBe('doubled');
  });

  it('follows pushed values and another selection, with the section collapsed', async () => {
    const { vm, texts, one, host } = panel;
    vm.componentsTab.showGraph('value');
    await settle();
    expect(host.getDataFlow).toHaveBeenCalledTimes(1);
    await press('Enter');
    vm.applyPropertyPush({ componentId: 'aui-4', propertyName: 'value', newValue: 42, newType: 'number' });
    await settle();
    expect(texts('.graph-details code')).toEqual(['42']);
    vm.componentsTab.selectTreeNode('aui-5');
    await settle();
    expect(texts('#graph-title')).toEqual(['Reactivity of user-card']);
    expect(texts('.graph-notice')).toEqual(['']);
    await press('Escape');
    expect(document.activeElement === one('[data-section="reactivity"]')).toBe(true);
  });

  it('shows the getter value of the inspector until the component changes, and opens the getter from the details', async () => {
    const { vm, texts, one, host } = panel;
    host.getComputedProperties.mockResolvedValue([{ name: 'doubled', value: '2', type: 'number', hasGetter: true, hasSetter: false }]);
    const openMemberSource = mock().mockResolvedValue({ error: 'gone' });
    Object.assign(host, { openMemberSource });
    await vm.inspector.retry('computed');
    await settle();
    vm.componentsTab.showGraph('doubled');
    await settle();
    await press('Enter');
    expect(texts('.graph-details code')).toEqual(['2']);
    expect(one('.graph-details .nav-sources').title).toBe('Open doubled in Sources (Alt+O)');
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyO', key: 'o', altKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect(openMemberSource.mock.calls).toEqual([['aui-4', 'doubled']]);
    expect(texts('.graph-open-error')).toEqual(['Could not open doubled in Sources: It is no longer on the page.']);
    vm.applyPropertyPush({ componentId: 'aui-4', propertyName: 'value', newValue: 42, newType: 'number' });
    await settle();
    expect(texts('.graph-details code')).toEqual([]);
  });

  it('says that the component was detached, keeps the graph and reads no more', async () => {
    const { vm, texts, host } = panel;
    vm.componentsTab.showGraph('');
    await settle();
    host.getComponentTreeV2.mockResolvedValue(tree(node('aui-5', 'user-card')));
    await vm.componentsTab.loadComponentTree();
    await settle();
    expect([texts('.graph-notice'), panel.appHost.querySelectorAll('.graph-box').length]).toEqual([['This component is no longer on the page.'], 12]);
    const reads = host.getDataFlow.mock.calls.length;
    vm.inspector.notifyPropertyChanged('aui-4');
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(host.getDataFlow).toHaveBeenCalledTimes(reads);
  });

  it('dims during a reload and shows the component again on the new page', async () => {
    const { vm, texts, host } = panel;
    vm.componentsTab.showGraph('value');
    await settle();
    await press('Enter');
    vm.onInspectedPageNavigated();
    await tasksSettled();
    expect([texts('.graph-notice'), panel.appHost.querySelectorAll('.graph-old').length, panel.appHost.querySelectorAll('.graph-box').length]).toEqual([['Finding counter on the reloaded page…'], 1, 8]);
    host.getComponentTreeV2.mockResolvedValue(tree(node('aui-4', 'counter'), node('aui-5', 'user-card')));
    await vm.componentsTab.loadComponentTree();
    await settle();
    expect([texts('.graph-notice'), panel.appHost.querySelectorAll('.graph-old').length, texts('.graph-details h3')]).toEqual([[''], 0, ['value']]);
  });

  it('shows a failed read in the graph', async () => {
    const { vm, texts, host } = panel;
    host.getDataFlow.mockImplementation(() => Promise.resolve({ error: 'boom' }));
    vm.componentsTab.showGraph('');
    await settle();
    expect(texts('.graph-notice')).toEqual(['boom']);
    expect(panel.appHost.querySelector('.loading-bar') === null).toBe(true);
  });
});
