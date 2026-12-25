import { describe, it, expect, beforeEach, afterEach, mock, spyOn, jest } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { DI, Registration } from 'aurelia';
import type { AureliaInfo, IControllerInfo } from '@/shared/types';
import { SidebarApp } from '@/sidebar/sidebar-app';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { PANEL_VISIBILITY_EVENT, SELECTION_REPORT_EVENT, WATCH_RESTORED_EVENT } from '@/shared/types';
import { readSharedStyles } from './helpers';
import { COLLECTION_EXPANDED_EVENT, EDIT_CLOSED_EVENT } from '@/sidebar/components/property-list';

function stubSidebarDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    attach: mock(),
    detach: mock(),
    setActive: mock(),
    isRuntimeAvailable: mock().mockReturnValue(true),
    getExtensionVersion: mock().mockReturnValue('2.0.0'),
    detectWorkspaceRoot: mock().mockResolvedValue(null),
    listFrames: mock().mockResolvedValue([{ url: null, label: 'Top frame', title: '', apps: 0, version: null, inspectable: true }]),
    getThemeName: mock().mockReturnValue('default'),
    onThemeChange: mock().mockReturnValue(mock()),
    onRuntimeMessage: mock().mockReturnValue(mock()),
    refreshSelection: mock(),
    getDetectionState: mock().mockResolvedValue({ state: 'detected', version: 2 }),
    startPicker: mock().mockResolvedValue(true),
    stopPicker: mock(),
    highlight: mock().mockResolvedValue(true),
    openInSources: mock().mockResolvedValue(true),
    startPropertyWatching: mock(),
    watchComponent: mock().mockResolvedValue(true),
    unwatchComponent: mock().mockResolvedValue(true),
    selectConsoleReference: mock().mockResolvedValue([null, null, null, null, null]),
    getConsoleReferences: mock().mockResolvedValue([null, null, null, null, null]),
    getPropertySnapshot: mock().mockResolvedValue(null),
    logToConsole: mock().mockResolvedValue({ ok: true, found: true }),
    stopPropertyWatching: mock(),
    revealInElements: mock().mockResolvedValue(true),
    revealHostElement: mock().mockResolvedValue(false),
    searchComponents: mock().mockResolvedValue([]),
    selectComponentByKey: mock(),
    getLifecycleHooks: mock().mockResolvedValue(null),
    getComputedProperties: mock().mockResolvedValue([]),
    getEnhancedDISnapshot: mock().mockResolvedValue(null),
    getRouteInfo: mock().mockResolvedValue(null),
    getSlotInfo: mock().mockResolvedValue(null),
    getScopeChain: mock().mockResolvedValue(null),
    getDefinition: mock().mockResolvedValue(null),
    getTemplateSnapshot: mock().mockResolvedValue(null),
    getErrors: mock().mockResolvedValue([]),
    getPendingActivation: mock().mockResolvedValue(false),
    getPlugins: mock().mockResolvedValue([]),
    getPluginSections: mock().mockResolvedValue([]),
    runPluginAction: mock().mockResolvedValue({ ok: true }),
    evaluateExpression: mock().mockResolvedValue({ success: true, value: 1, type: 'number' }),
    getExpandedValue: mock().mockResolvedValue(null),
    configurePerformanceTrack: mock().mockResolvedValue({ enabled: false, version: 2 }),
    getPackageVersions: mock().mockResolvedValue({}),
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
  let debugHost: ReturnType<typeof stubSidebarDebugHost> & Record<string, any>;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.className = '';
    debugHost = stubSidebarDebugHost();
    app = DI.createContainer().get(SidebarApp);
    app.debugHost = debugHost;
  });

  describe('frames', () => {
    it('asks the debug host to follow the Elements selection into its frame', () => {
      expect(app.followSelectionFrame).toBe(true);
    });

    it('reads the detection state of the new frame when the selection moves there', async () => {
      debugHost.getDetectionState.mockResolvedValue({ state: 'detected', version: 1 });
      app.onFrameChanged();
      await flush();
      expect(app.status.version).toBe(1);
    });
  });

  describe('lifecycle', () => {
    beforeEach(() => jest.useFakeTimers());
    // an attached app keeps its window shortcut listener; it would hear the key presses of later spec files
    afterEach(() => {
      app.detaching();
      jest.useRealTimers();
    });

    it('attaching wires the host, restores preferences and starts polling', async () => {
      localStorage.setItem('au-devtools.followChromeSelection', 'false');
      app.attaching();

      expect(debugHost.attach).toHaveBeenCalledWith(app);
      expect(app.followChromeSelection).toBe(false);
      expect(debugHost.onRuntimeMessage).not.toHaveBeenCalled();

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

    it('follows a live DevTools theme change', () => {
      let onTheme: () => void = () => undefined;
      debugHost.onThemeChange.mockImplementation((cb: () => void) => ((onTheme = cb), mock()));
      debugHost.getThemeName.mockReturnValue('dark');
      app.attaching();
      expect(document.documentElement.className).toBe('dark');

      debugHost.getThemeName.mockReturnValue('default');
      onTheme();
      expect(document.documentElement.className).toBe('light');
    });

    it('rereads the DevTools theme when the panel becomes visible', () => {
      debugHost.getThemeName.mockReturnValue('dark');
      app.attaching();
      debugHost.getThemeName.mockReturnValue('default');
      document.dispatchEvent(new Event('visibilitychange'));
      expect(document.documentElement.className).toBe('light');
      app.detaching();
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
      debugHost.onThemeChange.mockReturnValue(unsubscribe);
      app.attaching();

      app.detaching();
      jest.advanceTimersByTime(5000);

      expect(unsubscribe).toHaveBeenCalledTimes(1);
      expect(debugHost.detach).toHaveBeenCalled();
      expect(debugHost.getDetectionState).toHaveBeenCalledTimes(1);
    });

    it('listens to no legacy property-change or tree-change relay', () => {
      const handlers: Record<string, (message: any) => void> = {};
      debugHost.onRuntimeMessage.mockImplementation((type: string, handler: any) => {
        handlers[type] = handler;
        return mock();
      });
      app.attaching();
      expect(handlers['au-devtools:tree-change']).toBeUndefined();
      expect(handlers['au-devtools:property-change']).toBeUndefined();
    });

    it('stops polling once the extension runtime is gone', () => {
      app.attaching();
      debugHost.isRuntimeAvailable.mockReturnValue(false);

      jest.advanceTimersByTime(2000);
      jest.advanceTimersByTime(2000);

      expect(app.status.invalidated).toBe(true);
      expect(debugHost.getDetectionState).toHaveBeenCalledTimes(1);
    });
  });

  describe('detection', () => {
    it('maps the page state into the view', async () => {
      debugHost.getDetectionState.mockResolvedValue({ state: 'detected', version: 1 });
      await app.refreshDetectionState();
      expect(app.status.state).toBe('detected');
      expect(app.status.version).toBe(1);
      expect(app.versionLabel).toBe('Aurelia 1');

      debugHost.getDetectionState.mockResolvedValue({ state: 'disabled', version: null });
      await app.refreshDetectionState();
      expect(app.status.state).toBe('disabled');
      expect(app.status.version).toBeNull();

      debugHost.getDetectionState.mockResolvedValue({ state: 'not-found', version: null });
      await app.refreshDetectionState();
      expect(app.status.state).toBe('not-found');

      debugHost.getDetectionState.mockResolvedValue({ state: null, version: null });
      await app.refreshDetectionState();
      expect(app.status.state).toBe('checking');
    });

    it('reads the detection state at once when an app starts or a tree arrives while not detected', async () => {
      debugHost.getDetectionState.mockResolvedValue({ state: null, version: null });
      await app.refreshDetectionState();
      expect(app.status.state).toBe('checking');
      debugHost.getDetectionState.mockClear();
      debugHost.getDetectionState.mockResolvedValue({ state: 'detected', version: 2 });
      app.onHookEvents([{ kind: 'app-started', seq: 1, t: 0, payload: { appIndex: 0 } }], 0);
      await flush();
      expect(app.status.state).toBe('detected');
      app.onHookEvents([{ kind: 'app-started', seq: 2, t: 0, payload: { appIndex: 1 } }], 0);
      app.status.state = 'checking';
      app.onHookEvents([{ kind: 'tree-changed', seq: 3, t: 0, payload: { added: [], removed: [] } }], 0);
      await flush();
      expect(debugHost.getDetectionState).toHaveBeenCalledTimes(2);
    });

    it('ignores a missing snapshot', async () => {
      app.status.state = 'detected';
      debugHost.getDetectionState.mockResolvedValue(null);
      await app.refreshDetectionState();
      expect(app.status.state).toBe('detected');
    });

    it('syncs selection once when Aurelia appears', async () => {
      app.status.state = 'checking';
      await app.refreshDetectionState();
      expect(debugHost.refreshSelection).toHaveBeenCalledTimes(1);

      await app.refreshDetectionState();
      expect(debugHost.refreshSelection).toHaveBeenCalledTimes(1);
    });

    it('exposes the detection status through view-model accessors', () => {
      app.status.state = 'not-found';
      app.status.hasPreHook = true;
      expect(app.status.notice).toBe('not-found');
      app.status.state = 'detected';
      expect(app.status.isDetected).toBe(true);
      app.status.invalidated = true;
      expect(app.status.isDetected).toBe(false);
      expect(app.status.notice).toBe('invalidated');
    });

    it('checkExtensionInvalidated reflects the runtime', () => {
      expect(app.checkExtensionInvalidated()).toBe(false);
      debugHost.isRuntimeAvailable.mockReturnValue(false);
      expect(app.checkExtensionInvalidated()).toBe(true);
      expect(app.status.invalidated).toBe(true);
    });
  });

  describe('onElementPicked', () => {
    it('selects a custom element and its attributes', () => {
      const element = ci('my-component', 'my-key');
      const attr = ci('tooltip', 'tooltip-key');

      app.onElementPicked(ai(element, [attr]));

      expect(app.selectedElement).toBe(element);
      expect(app.selectedNodeType).toBe('custom-element');
      expect(app.selectedElementAttributes).toEqual([attr]);
    });

    it('reports the selection on its window for the Sources pane', () => {
      debugHost.frameURL = 'http://localhost:4173/frame.html';
      const reports: unknown[] = [];
      const listener = (event: Event) => reports.push((event as CustomEvent).detail);
      window.addEventListener(SELECTION_REPORT_EVENT, listener);
      app.onElementPicked(ai({ ...ci('user-card'), instanceId: 'aui-4' }));
      app.onElementPicked(null);
      window.removeEventListener(SELECTION_REPORT_EVENT, listener);
      expect(reports).toEqual([{ componentId: 'aui-4', frameUrl: 'http://localhost:4173/frame.html' }]);
    });

    it('falls back to the first custom attribute', () => {
      const attr = ci('my-attr', 'attr-key');
      app.onElementPicked(ai(null, [attr]));
      expect(app.selectedElement).toBe(attr);
      expect(app.selectedNodeType).toBe('custom-attribute');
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

    it('names an element outside any component and clears the inspector', () => {
      app.selectedElement = ci('existing');
      app.onElementPicked({ ...ai(null), __selectedElement: 'body' });
      expect(app.selectedElement).toBeNull();
      expect(app.outsideComponentLabel).toBe('body');
      app.onElementPicked(ai(ci('c')));
      expect(app.outsideComponentLabel).toBeNull();
    });

    it('records the binding context origin', () => {
      app.onElementPicked({ ...ai(ci('parent')), __selectedElement: 'div', __isBindingContext: true });
      expect(app.selectedElementTagName).toBe('div');
      expect(app.isShowingBindingContext).toBe(true);
    });

    it('asks the hook to watch the selected component before any fallback poll', async () => {
      app.onElementPicked(ai(ci('my-component', 'component-key')));
      expect(debugHost.watchComponent.mock.calls).toEqual([['component-key']]);
      await flush();
      expect(debugHost.startPropertyWatching).not.toHaveBeenCalled();
    });

    it('prefers the instance id as the component key', () => {
      app.onElementPicked(ai({ ...ci('c', 'def-key'), instanceId: 'aui-3' }));
      expect(app.selectedComponentKey).toBe('aui-3');
    });
  });

  describe('live state', () => {
    const push = (componentId: string, propertyName: string, newValue: unknown) =>
      ({ kind: 'property-changed', seq: 1, t: 0, payload: { componentId, propertyName, propertyType: 'bindable', oldValue: null, newValue, timestamp: 0 } });
    const pick = (id: string, extra: Partial<IControllerInfo> = {}) => app.onElementPicked(ai({ ...ci('counter', 'def'), instanceId: id, ...extra }));

    it('watches the selected component and unwatches the previous one', async () => {
      pick('aui-3');
      await flush();
      expect(debugHost.watchComponent.mock.calls).toEqual([['aui-3']]);
      expect(debugHost.stopPropertyWatching).toHaveBeenCalled();

      pick('aui-4');
      await flush();
      expect(debugHost.unwatchComponent.mock.calls).toEqual([['aui-3']]);
      expect(debugHost.watchComponent.mock.calls.at(-1)).toEqual(['aui-4']);
    });

    it('applies a push for the selected component to that row only', async () => {
      const value = { name: 'value', value: 3, type: 'number' };
      const label = { name: 'label', value: 'a', type: 'string' };
      pick('aui-3', { bindables: [value, label] });
      const selected = app.selectedElement;

      app.onHookEvents([push('aui-3', 'value', 4)], 0);

      expect(app.selectedElement).toBe(selected);
      expect(value).toMatchObject({ value: 4, isChanged: true });
      expect(label).toEqual({ name: 'label', value: 'a', type: 'string' });
    });

    it('reads the selected component again when its watch is set again after a reload', () => {
      pick('aui-3', {});
      app.attaching();
      debugHost.selectComponentByKey.mockClear();
      const restored = (componentId: string, frameUrl: string | null) => window.dispatchEvent(new CustomEvent(WATCH_RESTORED_EVENT, { detail: { componentId, frameUrl } }));
      restored('aui-9', null);
      restored('aui-3', 'http://localhost/frame.html');
      expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
      restored('aui-3', null);
      expect(debugHost.selectComponentByKey.mock.calls).toEqual([['aui-3']]);
      app.detaching();
      restored('aui-3', null);
      expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
    });

    it('announces a stopped nested watch once and clears its row badge', () => {
      const name = { name: 'name', value: 'Ada', type: 'string', watchable: true, watch: { log: true, break: false } };
      const user = { name: 'selectedUser', value: {}, type: 'object', canExpand: true, expandedValue: { properties: [name] } };
      pick('aui-3', { properties: [user] });
      const announce = spyOn(app.announcer, 'announce');
      const stopped = { kind: 'watch-stopped', seq: 2, t: 0, payload: { componentId: 'aui-3', path: ['selectedUser', 'name'], segment: 'selectedUser' } };
      app.onHookEvents([stopped as any], 0);
      expect(announce.mock.calls).toEqual([['Stopped the watch on selectedUser.name: selectedUser was replaced.']]);
      expect(name.watch).toBeNull();
    });

    it('ignores pushes for other components', () => {
      const value = { name: 'value', value: 3, type: 'number' };
      pick('aui-3', { bindables: [value] });
      app.onHookEvents([push('aui-9', 'value', 4)], 0);
      expect(value.value).toBe(3);
    });

    it('falls back to the 500 ms poll without a notice when watching is unavailable', async () => {
      debugHost.watchComponent.mockResolvedValue(false);
      debugHost.stopPropertyWatching.mockClear();
      pick('aui-3');
      await flush();
      expect('liveUpdatesNotice' in app).toBe(false);
      expect(debugHost.startPropertyWatching).toHaveBeenCalledWith({ componentKey: 'aui-3', pollInterval: 500 });
      expect(debugHost.stopPropertyWatching).not.toHaveBeenCalled();
    });

    it('does not act on a watch result after another component was selected', async () => {
      debugHost.watchComponent.mockResolvedValueOnce(false);
      debugHost.stopPropertyWatching.mockClear();
      pick('aui-3');
      pick('aui-4');
      await flush();
      expect(debugHost.stopPropertyWatching).toHaveBeenCalledTimes(1);
      expect(debugHost.startPropertyWatching).not.toHaveBeenCalled();
    });

    it('unwatches when the selection is cleared', async () => {
      pick('aui-3');
      await flush();
      app.clearSelection();
      expect(debugHost.unwatchComponent.mock.calls).toEqual([['aui-3']]);
    });

    it('records each new selection as a console reference once', async () => {
      pick('aui-3');
      pick('aui-4');
      await flush();
      pick('aui-4');
      await flush();

      expect(debugHost.selectConsoleReference.mock.calls).toEqual([['aui-3'], ['aui-4']]);
    });

    it('maps the returned slots to component ids, skipping empty and page-owned slots', async () => {
      debugHost.selectConsoleReference.mockResolvedValue(['aui-4', null, 'aui-3', null, null]);
      pick('aui-4');
      await flush();

      expect(app.consoleSlots).toEqual({ 'aui-4': 0, 'aui-3': 2 });
    });

    it('exposes the selected component slot for the inspector header', async () => {
      debugHost.selectConsoleReference.mockResolvedValue(['aui-4', 'aui-3', null, null, null]);
      pick('aui-3');
      await flush();
      expect(app.selectedConsoleSlot).toBe(1);
      app.clearSelection();
      expect(app.selectedConsoleSlot).toBeNull();
    });

    it('refreshes the slots from the page', async () => {
      debugHost.getConsoleReferences.mockResolvedValue(['aui-7', 'aui-3', null, null, null]);
      await app.refreshConsoleSlots();

      expect(app.consoleSlots).toEqual({ 'aui-7': 0, 'aui-3': 1 });
    });

    it('keeps the slots when the page answers with an error', async () => {
      app.consoleSlots = { 'aui-1': 0 };
      debugHost.getConsoleReferences.mockResolvedValue({ error: 'DevTools hook not available' });
      await app.refreshConsoleSlots();

      expect(app.consoleSlots).toEqual({ 'aui-1': 0 });
    });

    it('routes tree-changed to tree listeners and ignores other kinds', () => {
      const listener = mock();
      const stop = app.onTreeChanged(listener);
      app.onHookEvents([{ kind: 'tree-changed', seq: 1, t: 0, payload: { added: ['a'], removed: [] } }, { kind: 'timeline', seq: 2, t: 0, payload: {} }], 0);
      stop();
      app.onHookEvents([{ kind: 'tree-changed', seq: 3, t: 0, payload: { added: [], removed: [] } }], 0);
      expect(listener.mock.calls).toEqual([[{ added: ['a'], removed: [] }]]);
    });

    it('takes dropped events as a possible tree change, once per batch', () => {
      const listener = mock();
      app.onTreeChanged(listener);
      const timeline = { kind: 'timeline', seq: 1, t: 0, payload: {} };
      app.onHookEvents([timeline], 3);
      expect(listener.mock.calls).toEqual([[{ added: [], removed: [] }]]);
      app.onHookEvents([timeline, { kind: 'tree-changed', seq: 2, t: 0, payload: { added: ['a'], removed: [] } }], 3);
      expect(listener.mock.calls.slice(1)).toEqual([[{ added: ['a'], removed: [] }]]);
    });

    it('hands navigation events with their t to navigation listeners in one call per batch', () => {
      const listener = mock();
      const stop = app.onNavigationEvents(listener);
      const start = { kind: 'navigation', seq: 1, t: 5, payload: { channel: 'au:router:navigation-start', id: 1, instructions: 'a', trigger: 'api' } };
      const end = { kind: 'navigation', seq: 3, t: 9, payload: { channel: 'au:router:navigation-end', id: 1, instructions: 'a', trigger: null } };
      app.onHookEvents([start, { kind: 'timeline', seq: 2, t: 0, payload: {} }, end], 0);
      app.onHookEvents([{ kind: 'timeline', seq: 4, t: 0, payload: {} }], 0);
      stop();
      app.onHookEvents([start], 0);
      expect(listener.mock.calls).toEqual([[[start, end]]]);
    });

    it('hands timeline rows and the dropped count to timeline listeners', () => {
      const listener = mock();
      const stop = app.onTimelineRows(listener);
      app.onHookEvents([{ kind: 'timeline', seq: 2, t: 0, payload: { seq: 7 } }], 3);
      stop();
      expect(listener.mock.calls).toEqual([[[{ seq: 7 }], 3]]);
    });

    it('hands the last timeline-config recording flag of a batch to recording listeners', () => {
      const listener = mock();
      const stop = app.onTimelineRecording(listener);
      app.onHookEvents([{ kind: 'timeline-config', seq: 1, t: 0, payload: { recording: true } }, { kind: 'timeline-config', seq: 2, t: 0, payload: { recording: false } }], 0);
      app.onHookEvents([{ kind: 'timeline-config', seq: 2, t: 0, payload: { recording: true, agent: true } }], 0);
      app.onHookEvents([{ kind: 'timeline', seq: 3, t: 0, payload: {} }], 0);
      stop();
      app.onHookEvents([{ kind: 'timeline-config', seq: 4, t: 0, payload: { recording: true } }], 0);
      expect(listener.mock.calls).toEqual([[false, undefined], [true, true]]);
    });

    it('hands store-action events and the dropped count to store listeners', () => {
      const listener = mock();
      const stop = app.onStoreActions(listener);
      const action = { kind: 'store-action', seq: 1, t: 5, payload: { store: 'default', index: 1, t: 5, action: { type: 'a' } } };
      app.onHookEvents([action, { kind: 'timeline', seq: 2, t: 0, payload: {} }], 3);
      app.onHookEvents([{ kind: 'timeline', seq: 4, t: 0, payload: {} }], 0);
      stop();
      app.onHookEvents([action], 0);
      expect(listener.mock.calls).toEqual([[[action], 3]]);
    });

    it('tells message listeners once per batch with a message-logged event or dropped events', () => {
      const listener = mock();
      const stop = app.onMessagesLogged(listener);
      const logged = { kind: 'message-logged', seq: 1, t: 0, payload: { seq: 4 } };
      app.onHookEvents([logged, logged] as any, 0);
      app.onHookEvents([{ kind: 'timeline', seq: 2, t: 0, payload: {} }], 0);
      app.onHookEvents([{ kind: 'timeline', seq: 3, t: 0, payload: {} }], 2);
      stop();
      app.onHookEvents([logged] as any, 0);
      expect(listener).toHaveBeenCalledTimes(2);
    });

    it('hands pending and settled activations to activation listeners in one call per batch', () => {
      const listener = mock();
      const stop = app.onActivations(listener);
      const pending = { kind: 'activations-pending', seq: 1, t: 0, payload: { items: [{ componentId: 'aui-3', since: 7 }] } };
      const settled = { kind: 'activation-settled', seq: 2, t: 0, payload: { componentId: 'aui-4', after: 900 } };
      app.onHookEvents([pending, settled] as any, 0);
      app.onHookEvents([{ kind: 'timeline', seq: 3, t: 0, payload: {} }], 0);
      stop();
      app.onHookEvents([pending] as any, 0);
      expect(listener.mock.calls).toEqual([[[{ componentId: 'aui-3', since: 7 }], [{ componentId: 'aui-4', after: 900 }]]]);
    });

    it('reads the proven package versions when Settings opens and forgets them when the page changes', async () => {
      const versions = { aurelia: { version: '2.0.0-rc.2', url: 'https://unpkg.com/aurelia@2.0.0-rc.2/x.js' } };
      debugHost.getPackageVersions.mockResolvedValue(versions);
      expect(debugHost.getPackageVersions).not.toHaveBeenCalled();
      app.openSettings(null);
      await flush();
      expect(app.packageVersions).toEqual(versions);
      app.onInspectedPageNavigated();
      expect(app.packageVersions).toBeNull();
    });

    it('tells page listeners when the inspected page navigates', () => {
      const listener = mock();
      const stop = app.onPageNavigated(listener);
      app.onInspectedPageNavigated();
      stop();
      app.onInspectedPageNavigated();
      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  describe('exclude rules', () => {
    it('saves an added rule once, announces it and removes it again', () => {
      const input = { on: 'event', layer: 'events', title: 'input' } as const;
      app.addExcludeRule(input);
      app.addExcludeRule({ ...input });
      expect(JSON.parse(localStorage.getItem('au-devtools.excludeRules')!)).toEqual([input]);
      expect(app.announcer.message).toBe('input rows will not be recorded');
      app.addExcludeRule({ on: 'component', name: 'clock' });
      app.removeExcludeRule({ ...input });
      expect(app.excludeRules).toEqual([{ on: 'component', name: 'clock' }]);
      expect(JSON.parse(localStorage.getItem('au-devtools.excludeRules')!)).toEqual([{ on: 'component', name: 'clock' }]);
      expect(app.announcer.message).toBe('input rows recorded again');
    });

    it('picks up rules another surface saved', () => {
      app.attaching();
      localStorage.setItem('au-devtools.excludeRules', JSON.stringify([{ on: 'message', name: 'tick' }]));
      window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.excludeRules' }));
      expect(app.excludeRules).toEqual([{ on: 'message', name: 'tick' }]);
      app.detaching();
    });
  });

  describe('stars', () => {
    it('Toggle and badge: stars the selected name for the page origin and reads the store back after a reload', async () => {
      debugHost.getPageUrl = mock().mockResolvedValue('http://localhost:4173/users?x=1');
      await app.refreshStars();
      app.selectedElement = ci('user-card');
      expect(app.selectedStarred).toBe(false);
      expect(app.starToggle).toBe(app.toggleStar);
      app.toggleStar();
      expect(app.selectedStarred).toBe(true);
      expect(JSON.parse(localStorage.getItem('au-devtools.stars.http://localhost:4173')!)).toEqual(['user-card']);
      expect(app.announcer.message).toBe('Starred user-card');

      const fresh = DI.createContainer().get(SidebarApp) as any;
      fresh.debugHost = debugHost;
      await fresh.refreshStars();
      expect(fresh.stars).toEqual(['user-card']);

      app.toggleStar();
      expect(app.selectedStarred).toBe(false);
      expect(localStorage.getItem('au-devtools.stars.http://localhost:4173')).toBe('[]');
    });

    it('Star on a written tag: stores "tag (name)" and leaves the plain name unstarred', async () => {
      debugHost.getPageUrl = mock().mockResolvedValue('http://localhost:4173/');
      await app.refreshStars();
      app.selectedElement = { ...ci('user-card'), tag: 'person-card' };
      app.toggleStar();
      expect(app.stars).toEqual(['person-card (user-card)']);
      expect(app.selectedStarred).toBe(true);
      expect(app.announcer.message).toBe('Starred person-card (user-card)');
      app.selectedElement = ci('user-card');
      expect(app.selectedStarred).toBe(false);
    });

    it('picks up stars another surface wrote for the same origin', async () => {
      debugHost.getPageUrl = mock().mockResolvedValue('http://localhost:4173/');
      app.attaching();
      await app.refreshStars();
      localStorage.setItem('au-devtools.stars.http://localhost:4173', '["user-card"]');
      window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.stars.http://localhost:4173' }));
      expect(app.stars).toEqual(['user-card']);
      app.detaching();
    });

    it('keeps no stars and offers no Star button when the page url cannot be read', async () => {
      jest.useFakeTimers();
      await app.refreshStars();
      expect(app.starToggle).toBeNull();
      app.selectedElement = ci('user-card');
      app.toggleStar();
      expect(app.stars).toEqual([]);
      jest.clearAllTimers();
      jest.useRealTimers();
    });

    describe('after a reload', () => {
      const settle = async () => {
        for (let i = 0; i < 5; i++) await Promise.resolve();
      };

      beforeEach(async () => {
        jest.useFakeTimers();
        localStorage.setItem('au-devtools.editor-root.http://localhost:5173', 'C:\\dev\\app');
        localStorage.setItem('au-devtools.stars.http://localhost:5173', '["user-card"]');
        localStorage.setItem('au-devtools.editor-root.http://localhost:4181', 'C:\\dev\\v1');
        localStorage.setItem('au-devtools.stars.http://localhost:4181', '["app"]');
        debugHost.getPageUrl = mock().mockResolvedValue('http://localhost:5173/');
        await app.refreshStars();
      });

      afterEach(() => {
        jest.clearAllTimers();
        jest.useRealTimers();
      });

      it('keeps the root and stars while the url read fails, until it answers', async () => {
        const origins: (string | null)[] = [];
        const setOrigin = app.editor.setOrigin.bind(app.editor);
        app.editor.setOrigin = (origin: string | null) => {
          origins.push(origin);
          setOrigin(origin);
        };
        debugHost.getPageUrl = mock()
          .mockRejectedValueOnce(new Error('navigating'))
          .mockRejectedValueOnce(new Error('navigating'))
          .mockResolvedValue('http://localhost:5173/');
        app.onInspectedPageNavigated();
        await settle();
        expect(app.editor.origin).toBe('http://localhost:5173');
        expect(app.editor.prefs.root).toBe('C:\\dev\\app');
        expect(app.stars).toEqual(['user-card']);
        expect(app.starToggle).toBe(app.toggleStar);
        jest.advanceTimersByTime(200);
        await settle();
        jest.advanceTimersByTime(200);
        await settle();
        expect(debugHost.getPageUrl).toHaveBeenCalledTimes(3);
        expect(origins).toEqual(['http://localhost:5173']);
        jest.advanceTimersByTime(2000);
        await settle();
        expect(debugHost.getPageUrl).toHaveBeenCalledTimes(3);
      });

      it('switches to the new origin once it answers', async () => {
        debugHost.getPageUrl = mock().mockRejectedValueOnce(new Error('navigating')).mockResolvedValue('http://localhost:4181/');
        app.onInspectedPageNavigated();
        await settle();
        expect(app.stars).toEqual(['user-card']);
        jest.advanceTimersByTime(200);
        await settle();
        expect(app.editor.origin).toBe('http://localhost:4181');
        expect(app.editor.prefs.root).toBe('C:\\dev\\v1');
        expect(app.stars).toEqual(['app']);
      });

      it('reads the dev server folder of the new origin once it answers', async () => {
        debugHost.detectWorkspaceRoot = mock().mockResolvedValue('C:\\dev\\from-server');
        debugHost.getPageUrl = mock().mockRejectedValueOnce(new Error('navigating')).mockResolvedValue('http://localhost:4181/?profile');
        app.onInspectedPageNavigated();
        await settle();
        jest.advanceTimersByTime(200);
        await settle();
        expect(debugHost.detectWorkspaceRoot).toHaveBeenLastCalledWith('http://localhost:4181');
        expect(app.editor.detectedRoot).toBe('C:\\dev\\from-server');
      });

      it('stops retrying after 2 s and on a new read', async () => {
        debugHost.getPageUrl = mock().mockRejectedValue(new Error('gone'));
        app.onInspectedPageNavigated();
        for (let i = 0; i < 15; i++) {
          await settle();
          jest.advanceTimersByTime(200);
        }
        expect(debugHost.getPageUrl).toHaveBeenCalledTimes(11);
        expect(app.editor.origin).toBe('http://localhost:5173');
      });

      it('keeps one retry chain when two reads fail at once', async () => {
        debugHost.getPageUrl = mock().mockRejectedValue(new Error('gone'));
        void app.refreshStars();
        void app.refreshStars();
        for (let i = 0; i < 15; i++) {
          await settle();
          jest.advanceTimersByTime(200);
        }
        expect(debugHost.getPageUrl).toHaveBeenCalledTimes(12);
      });

      it('lets no read retry after detach', async () => {
        debugHost.getPageUrl = mock().mockRejectedValue(new Error('gone'));
        void app.refreshStars();
        void app.refreshStars();
        await settle();
        app.detaching();
        jest.advanceTimersByTime(2000);
        await settle();
        expect(debugHost.getPageUrl).toHaveBeenCalledTimes(2);
      });

      it('ignores a slow read that a newer read overtook', async () => {
        let answerSlow!: (url: string) => void;
        debugHost.getPageUrl = mock()
          .mockReturnValueOnce(new Promise<string>((resolve) => (answerSlow = resolve)))
          .mockResolvedValue('http://localhost:4181/');
        void app.refreshStars();
        await app.refreshStars();
        answerSlow('http://localhost:5173/');
        await settle();
        expect(app.editor.origin).toBe('http://localhost:4181');
        expect(app.stars).toEqual(['app']);
      });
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
          { componentKey: 'test-key', propertyName: 'message', propertyType: 'property', oldValue: 'old', newValue: null, timestamp: 1 },
        ],
        { componentKey: 'test-key', bindables: [], properties: [], timestamp: 1 }
      );

      expect(bindable.value).toBe(5);
      expect(property.value).toBeNull();
      expect(property.type).toBe('null');
    });

    it('keeps a date row and shows its pushed ISO text as a Date', () => {
      const property = { name: 'createdAt', value: 'Date 2026-12-07T10:00:00.000Z', type: 'date' };
      app.selectedElement = { ...ci('test', 'test-key'), properties: [property] };
      app.onPropertyChanges(
        [{ componentKey: 'test-key', propertyName: 'createdAt', propertyType: 'property', oldValue: null, newValue: '2026-12-08T10:00:00.000Z', timestamp: 1 }],
        { componentKey: 'test-key', bindables: [], properties: [], timestamp: 1 }
      );
      expect(property).toEqual({ name: 'createdAt', value: 'Date 2026-12-08T10:00:00.000Z', type: 'date' });
    });

    it('takes the row type a polled change carries', () => {
      const property = { name: 'createdAt', value: 'null', type: 'null' };
      const label = { name: 'label', value: 'Date 2026-12-07T10:00:00.000Z', type: 'date' };
      app.selectedElement = { ...ci('test', 'test-key'), properties: [property, label] };
      app.onPropertyChanges(
        [
          { componentKey: 'test-key', propertyName: 'createdAt', propertyType: 'property', oldValue: null, newValue: '2026-12-08T10:00:00.000Z', newType: 'date', timestamp: 1 },
          { componentKey: 'test-key', propertyName: 'label', propertyType: 'property', oldValue: null, newValue: 'tomorrow', newType: 'string', timestamp: 1 },
        ],
        { componentKey: 'test-key', bindables: [], properties: [], timestamp: 1 }
      );
      expect([property.type, property.value, label.type, label.value]).toEqual(['date', 'Date 2026-12-08T10:00:00.000Z', 'string', 'tomorrow']);
      expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
    });

    it('reads the component again once when polled rows turn into objects', () => {
      const user = { name: 'user', value: 'null', type: 'null' };
      const items = { name: 'items', value: 'null', type: 'null' };
      app.selectedElement = { ...ci('test', 'test-key'), properties: [user, items] };
      app.onPropertyChanges(
        [
          { componentKey: 'test-key', propertyName: 'user', propertyType: 'property', oldValue: null, newValue: { a: 1 }, newType: 'object', timestamp: 1 },
          { componentKey: 'test-key', propertyName: 'items', propertyType: 'property', oldValue: null, newValue: [1], newType: 'array', timestamp: 1 },
        ],
        { componentKey: 'test-key', bindables: [], properties: [], timestamp: 1 }
      );
      expect(user.type).toBe('object');
      expect(debugHost.selectComponentByKey.mock.calls).toEqual([['test-key']]);
    });

    it('reads the component again once per push batch when pushed rows turn into objects', () => {
      const user = { name: 'user', value: 'null', type: 'null' };
      const items = { name: 'items', value: 'null', type: 'null' };
      app.selectedElement = { ...ci('test', 'test-key'), properties: [user, items] };
      const push = (propertyName: string, newValue: unknown, newType: string) => ({ kind: 'property-changed', seq: 1, t: 0, payload: { componentId: 'test-key', propertyName, propertyType: 'property', oldValue: null, newValue, newType, timestamp: 0 } });
      app.onHookEvents([push('user', { a: 1 }, 'object'), push('items', [1], 'array')]);
      expect([user.type, items.type]).toEqual(['object', 'array']);
      expect(debugHost.selectComponentByKey.mock.calls).toEqual([['test-key']]);
      app.onHookEvents([push('user', { a: 2 }, 'object')]);
      expect(debugHost.selectComponentByKey).toHaveBeenCalledTimes(1);
    });

    it('waits with the read for an object push until an edit on another row closes', () => {
      const user = { name: 'user', value: 'null', type: 'null' };
      const label = { name: 'label', value: 'a', type: 'string', isEditing: true };
      app.selectedElement = { ...ci('test', 'test-key'), properties: [user, label] };
      app.attaching();
      app.onHookEvents([{ kind: 'property-changed', seq: 1, t: 0, payload: { componentId: 'test-key', propertyName: 'user', propertyType: 'property', oldValue: null, newValue: { a: 1 }, newType: 'object', timestamp: 0 } }]);
      expect(user.type).toBe('object');
      expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
      label.isEditing = false;
      window.dispatchEvent(new CustomEvent(EDIT_CLOSED_EVENT));
      window.dispatchEvent(new CustomEvent(EDIT_CLOSED_EVENT));
      expect(debugHost.selectComponentByKey.mock.calls).toEqual([['test-key']]);
      app.detaching();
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
    it('a component link selects the host of that component in Elements while following, so the pane follows $0', async () => {
      app.followChromeSelection = true;
      debugHost.revealHostElement = mock().mockResolvedValue(true);
      const post = spyOn(chrome.runtime, 'sendMessage');
      await app.selectInPane('aui-1');
      expect(debugHost.revealHostElement.mock.calls).toEqual([['aui-1']]);
      expect(debugHost.selectComponentByKey).not.toHaveBeenCalled();
      expect(post).not.toHaveBeenCalled();
    });

    it('a component link to a component without a host element selects it in the pane', async () => {
      app.followChromeSelection = true;
      debugHost.revealHostElement = mock().mockResolvedValue(false);
      debugHost.selectComponentByKey = mock().mockResolvedValue(true);
      await app.selectInPane('aui-2');
      expect(debugHost.selectComponentByKey.mock.calls).toEqual([['aui-2']]);
    });

    it('a component link in the pane selects that component in the pane while not following, and announces one that is gone', async () => {
      app.followChromeSelection = false;
      debugHost.revealHostElement = mock().mockResolvedValue(true);
      debugHost.selectComponentByKey = mock().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      const announce = spyOn(app.announcer, 'announce');
      await app.selectInPane('aui-1');
      expect(debugHost.selectComponentByKey.mock.calls).toEqual([['aui-1']]);
      expect(announce).not.toHaveBeenCalled();
      await app.selectInPane('aui-9');
      expect(announce).toHaveBeenCalledWith('This component is no longer on the page. Select it again.');
      expect(debugHost.revealHostElement).not.toHaveBeenCalled();
    });

    it('togglePicker starts and stops the page picker', async () => {
      app.status.state = 'detected';
      await app.togglePicker();
      expect(app.isElementPickerActive).toBe(true);
      expect(debugHost.startPicker).toHaveBeenCalled();
      await app.togglePicker();
      expect(app.isElementPickerActive).toBe(false);
      expect(debugHost.stopPicker).toHaveBeenCalled();
    });

    it('starting the picker dismisses the panel first-run hint', async () => {
      localStorage.removeItem('au-devtools.panel.first-run-hint');
      app.status.state = 'detected';
      await app.togglePicker();
      expect(localStorage.getItem('au-devtools.panel.first-run-hint')).toBe('false');
    });

    it('the follow setting persists and resyncs when enabled', () => {
      app.applySetting('follow', false);
      expect(app.followChromeSelection).toBe(false);
      expect(localStorage.getItem('au-devtools.followChromeSelection')).toBe('false');
      expect(debugHost.refreshSelection).not.toHaveBeenCalled();

      app.applySetting('follow', true);
      expect(app.followChromeSelection).toBe(true);
      expect(debugHost.refreshSelection).toHaveBeenCalled();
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

    it('shows the iframe check only when the page has an iframe with an app', async () => {
      await applySnapshot({ state: 'not-found', hasPreHook: true });
      await Promise.resolve();
      expect(app.pageHasIframes).toBe(false);
      debugHost.listFrames.mockResolvedValue([{ url: null }, { url: 'http://localhost/frame.html', apps: 1 }]);
      await applySnapshot({ state: 'detected', version: 2 });
      await applySnapshot({ state: 'not-found', hasPreHook: true });
      await Promise.resolve();
      expect(app.pageHasIframes).toBe(true);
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

    it('shows no version label and announces a plain detection while the version is unknown', async () => {
      const announce = spyOn(app.announcer, 'announce');
      await applySnapshot({ state: 'detected', version: null });
      expect(app.versionLabel).toBe('');
      expect(announce).toHaveBeenLastCalledWith('Aurelia app detected');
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

    it('shows the older inspector notice and reloads only from its button', async () => {
      debugHost.reloadInspectedPage = mock();
      await applySnapshot({ state: 'detected', version: 2, hookBuild: true });
      expect(app.status.staleHook).toBe(true);
      expect(debugHost.reloadInspectedPage).not.toHaveBeenCalled();
      app.reloadPage();
      expect(debugHost.reloadInspectedPage).toHaveBeenCalledTimes(1);
      await applySnapshot({ state: 'detected', version: 2, hookBuild: __HOOK_BUILD__ });
      expect(app.status.staleHook).toBe(false);
    });

    it('selects the parent of a gone component in Elements', async () => {
      debugHost.revealConnectedAncestor = mock().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
      expect(await app.selectParent('aui-3')).toBe(true);
      expect(debugHost.revealConnectedAncestor).toHaveBeenCalledWith('aui-3');
      expect(await app.selectParent('aui-3')).toBe(false);
    });

  });

});

describe('SidebarApp surface hide', () => {
  it('clears the highlight and stops the picker when the sidebar hides', () => {
    jest.useFakeTimers();
    const debugHost = stubSidebarDebugHost();
    const app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(SidebarApp) as any;
    app.attaching();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    expect(debugHost.highlight).toHaveBeenCalledWith(null);
    expect(debugHost.stopPicker).toHaveBeenCalled();
    app.detaching();
    jest.useRealTimers();
  });

  it('stops detection polling and pauses the host polls while hidden, and resumes when shown', () => {
    jest.useFakeTimers();
    const debugHost = stubSidebarDebugHost();
    const app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(SidebarApp) as any;
    app.attaching();
    const visibility = (visible: boolean) => window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible } }));
    try {
      visibility(false);
      expect(debugHost.setActive).toHaveBeenLastCalledWith(false);
      const polls = debugHost.getDetectionState.mock.calls.length;
      jest.advanceTimersByTime(10000);
      expect(debugHost.getDetectionState.mock.calls.length).toBe(polls);
      visibility(true);
      expect(debugHost.setActive).toHaveBeenLastCalledWith(true);
      jest.advanceTimersByTime(2000);
      expect(debugHost.getDetectionState.mock.calls.length).toBeGreaterThan(polls);
    } finally {
      app.detaching();
      jest.useRealTimers();
    }
  });

  it('re-reads the console slots when the surface becomes visible', async () => {
    const debugHost = stubSidebarDebugHost({ getConsoleReferences: mock().mockResolvedValue(['aui-5', null, null, null, null]) });
    const app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(SidebarApp) as any;
    app.attaching();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    await flush();
    expect(app.consoleSlots).toEqual({ 'aui-5': 0 });
    app.detaching();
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
      await defineElement('settings-page', (await import('@/sidebar/components/settings-page')).SettingsPage, 'src/sidebar/components/settings-page.html'),
    ];
    const host = stubSidebarDebugHost({ getDetectionState: mock().mockResolvedValue(null) });
    const { appHost, startPromise, stop } = createFixture('<sidebar-app></sidebar-app>', class {}, [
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

    vm.status.hasPreHook = false;
    vm.status.state = 'not-found';
    await tasksSettled();
    expect(appHost.querySelector('.notice-title')!.textContent).toBe('No Aurelia application detected');
    expect(regions()).toHaveLength(1);
    expect(region.contains(appHost.querySelector('.notice'))).toBe(false);

    vm.status.state = 'detected';
    await tasksSettled();
    expect(regions()).toHaveLength(1);
    expect(regions()[0]).toBe(region);
    expect(region.isConnected).toBe(true);

    await stop(true);
  });
});

describe('SidebarApp picker (rendered)', () => {
  it('shows the strip while picking and focuses the inspector header after a pick', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { CustomElement, IPlatform, PLATFORM } = await import('aurelia');
    const { StateNotice } = await import('@/sidebar/components/state-notice');
    const { PropertyList } = await import('@/sidebar/components/property-list');
    const { InspectorView } = await import('@/sidebar/components/inspector-view');
    const { defineElement } = await import('./helpers');
    const elements = [
      await defineElement('sidebar-app', SidebarApp, 'src/sidebar/sidebar-app.html'),
      await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      await defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      await defineElement('settings-page', (await import('@/sidebar/components/settings-page')).SettingsPage, 'src/sidebar/components/settings-page.html'),
    ];
    const host = stubSidebarDebugHost();
    const { appHost, startPromise, stop } = createFixture('<sidebar-app></sidebar-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    document.body.appendChild(appHost);
    const vm = CustomElement.for(appHost.querySelector('sidebar-app')!).viewModel as any;
    vm.status.state = 'detected';
    await tasksSettled();

    const pick = appHost.querySelector<HTMLButtonElement>('button[aria-keyshortcuts="Alt+P"]')!;
    expect(pick.disabled).toBe(false);
    pick.click();
    await tasksSettled();
    expect(pick.getAttribute('aria-pressed')).toBe('true');
    const strip = appHost.querySelector('.picker-strip')!;
    expect(strip.getAttribute('role')).toBe('status');
    expect(strip.textContent).toContain('Click a component on the page. Esc to cancel.');
    (strip.querySelector('button') as HTMLButtonElement).click();
    await tasksSettled();
    expect(host.stopPicker).toHaveBeenCalledTimes(1);
    expect(appHost.querySelector('.picker-strip')).toBeNull();
    expect(pick.getAttribute('aria-pressed')).toBe('false');

    pick.click();
    vm.onComponentPicked('aui-9');
    expect(host.selectComponentByKey).toHaveBeenCalledWith('aui-9');
    vm.onElementPicked({ customElementInfo: { name: 'counter', key: 'aui-9', instanceId: 'aui-9', bindables: [], properties: [] }, customAttributesInfo: [] });
    await tasksSettled();
    await new Promise((r) => setTimeout(r, 0));
    expect(document.activeElement?.classList.contains('component-header')).toBe(true);
    expect(vm.announcer.message).toBe('Selected counter');

    pick.click();
    await tasksSettled();
    expect(pick.getAttribute('aria-pressed')).toBe('true');
    const stops = host.stopPicker.mock.calls.length;
    vm.onPickerCancelled();
    await tasksSettled();
    expect(pick.getAttribute('aria-pressed')).toBe('false');
    expect(appHost.querySelector('.picker-strip')).toBeNull();
    expect(host.stopPicker.mock.calls.length).toBe(stops);
    expect(vm.announcer.message).toBe('Picker cancelled');

    vm.onPickerInterrupted();
    await tasksSettled();
    const error = appHost.querySelector('.notice-error')!;
    expect(error.textContent).toContain('Picker stopped: page reloaded');
    await stop(true);
  });
});

describe('SidebarApp toolbar and not-following strip (rendered)', () => {
  it('has Pick, Find component and Settings only, and shows the strip while following is off', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { CustomElement, IPlatform, PLATFORM } = await import('aurelia');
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
    localStorage.clear();
    const host = stubSidebarDebugHost();
    const { appHost, startPromise, stop } = createFixture('<sidebar-app></sidebar-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('sidebar-app')!).viewModel as any;
    vm.status.state = 'detected';
    await tasksSettled();

    const toolbar = appHost.querySelector('[role="toolbar"]')!;
    expect([...toolbar.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Pick a component on the page', 'Settings']);
    expect(toolbar.querySelector('component-search')).not.toBeNull();
    expect(toolbar.textContent).not.toContain('Aurelia');
    expect(readFileSync('src/sidebar/sidebar-app.html', 'utf8')).toMatch(/<button if\.bind="!settingsOpen"\s+type="button"\s+class="tool-btn \$\{isElementPickerActive/);
    expect(appHost.querySelector('[aria-label="Follow Elements selection"]')).toBeNull();
    expect(appHost.querySelector('.not-following')).toBeNull();

    vm.applySetting('follow', false);
    await tasksSettled();
    const strip = appHost.querySelector('.not-following')!;
    expect(strip.textContent).toContain('Not following the Elements selection.');
    const again = strip.querySelector('button')!;
    expect(again.textContent!.trim()).toBe('Follow again');
    again.click();
    await tasksSettled();
    expect(vm.followChromeSelection).toBe(true);
    expect(localStorage.getItem('au-devtools.followChromeSelection')).toBe('true');
    expect(vm.announcer.message).toBe('Following the Elements selection');
    expect(appHost.querySelector('.not-following')).toBeNull();
    await stop(true);
  });
});

describe('SidebarApp selection states (rendered)', () => {
  it('shows the containing component, a host without a note, and an element outside any component', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { CustomElement, IPlatform, PLATFORM } = await import('aurelia');
    const { StateNotice } = await import('@/sidebar/components/state-notice');
    const { PropertyList } = await import('@/sidebar/components/property-list');
    const { InspectorView } = await import('@/sidebar/components/inspector-view');
    const { defineElement } = await import('./helpers');
    const elements = [
      await defineElement('sidebar-app', SidebarApp, 'src/sidebar/sidebar-app.html'),
      await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      await defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      await defineElement('settings-page', (await import('@/sidebar/components/settings-page')).SettingsPage, 'src/sidebar/components/settings-page.html'),
    ];
    const host = stubSidebarDebugHost();
    const { appHost, startPromise, stop } = createFixture('<sidebar-app></sidebar-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('sidebar-app')!).viewModel as any;
    vm.status.state = 'detected';
    const text = (selector: string) => appHost.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim() ?? null;
    const card = ci('user-card', 'aui-4');

    vm.onElementPicked({ ...ai(card), __selectedElement: 'div.card', __isBindingContext: true });
    await tasksSettled();
    expect(text('inspector-view .component-name')).toBe('user-card');
    expect(text('inspector-view .context-note')).toBe('Showing user-card, the component that contains div.card.');

    const counter = ci('counter', 'aui-5');
    const own = (expression: string, target: string, type = 'property') => ({ type, expression, target, mode: 'toView' });
    vm.onElementPicked({ ...ai(counter), __selectedElement: 'button.increment', __isBindingContext: true, __ownBindings: [{ id: 'binding-3', type: 'listener', expression: 'increment()', target: 'click' }, { type: 'interpolation', expression: 'label', target: 'text' }] });
    await tasksSettled();
    expect(text('inspector-view .context-note')).toBe('Showing counter, the component that contains button.increment. Its bindings: click.trigger="increment()", ${label}.');

    vm.onElementPicked({ ...ai(counter), __selectedElement: 'input', __isBindingContext: true, __ownBindings: [own('name', 'value'), own('a', 'class.on', 'attribute'), own('Hi ${tip}', 'title', 'interpolation'), own('x', 'color'), own('y', 'size')] });
    await tasksSettled();
    expect(text('inspector-view .context-note')).toBe('Showing counter, the component that contains input. Its bindings: value.bind="name", class.on.bind="a", title="Hi ${tip}" and 2 more.');

    vm.onElementPicked({ ...ai(card), __selectedElement: 'user-card', __isBindingContext: false, __ownBindings: [own('name', 'value')] });
    await tasksSettled();
    expect(text('inspector-view .context-note')).toBeNull();

    vm.onElementPicked({ ...ai(null), __selectedElement: 'body' });
    await tasksSettled();
    expect(vm.selectedElement).toBeNull();
    expect(text('inspector-view .component-name')).toBeNull();
    expect(text('.outside-notice')).toBe('<body> is not inside an Aurelia component. Select an element inside the app, or pick one on the page.');
    expect(appHost.querySelector('inspector-view')!.hasAttribute('hidden')).toBe(true);

    vm.onElementPicked(ai(card));
    await tasksSettled();
    expect(text('.outside-notice')).toBeNull();
    expect(text('inspector-view .component-name')).toBe('user-card');
    await stop(true);
  });
});

describe('SidebarApp component links (rendered)', () => {
  it('selects the host of the declaring component in Elements and has no Aurelia panel bar', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { CustomElement, IPlatform, PLATFORM } = await import('aurelia');
    const { StateNotice } = await import('@/sidebar/components/state-notice');
    const { PropertyList } = await import('@/sidebar/components/property-list');
    const { InspectorView } = await import('@/sidebar/components/inspector-view');
    const { defineElement } = await import('./helpers');
    const elements = [
      await defineElement('sidebar-app', SidebarApp, 'src/sidebar/sidebar-app.html'),
      await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      await defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      await defineElement('settings-page', (await import('@/sidebar/components/settings-page')).SettingsPage, 'src/sidebar/components/settings-page.html'),
    ];
    const host = stubSidebarDebugHost({ selectComponentByKey: mock().mockResolvedValue(true), revealHostElement: mock().mockResolvedValue(true) });
    const { appHost, startPromise, stop } = createFixture('<sidebar-app></sidebar-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('sidebar-app')!).viewModel as any;
    vm.status.state = 'detected';
    vm.onElementPicked(ai({ ...ci('user-card', 'aui-4'), declaredIn: { componentId: 'aui-1', name: 'app' } } as IControllerInfo));
    await tasksSettled();
    host.selectComponentByKey.mockClear();
    appHost.querySelector<HTMLButtonElement>('button[aria-label="Select app"]')!.click();
    await tasksSettled();
    expect(host.revealHostElement.mock.calls).toEqual([['aui-1']]);
    expect(host.selectComponentByKey).not.toHaveBeenCalled();
    expect(appHost.textContent).not.toContain('Open in Aurelia panel');
    expect(appHost.textContent).not.toContain('Switch to the Aurelia tab');
    expect(appHost.querySelector('.open-panel-bar')).toBeNull();
    await stop(true);
  });
});

describe('SidebarApp without the per-component timeline', () => {
  it('has no timeline state, handlers or styles', () => {
    const app = DI.createContainer().get(SidebarApp) as any;
    for (const name of ['isRecording', 'timelineEvents', 'expandedTimelineIds', 'startRecording', 'stopRecording', 'onInteraction', 'clearTimeline', 'toggleTimelineEvent']) {
      expect(name in app).toBe(false);
    }
    const css = readSharedStyles();
    expect(css).not.toMatch(/\.timeline-|\.recording-dot|\.text-btn\.recording/);
    const template = readFileSync(resolvePath(__dirname, '../src/sidebar/sidebar-app.html'), 'utf8');
    expect(template).not.toMatch(/timelineEvents|toggleTimelineEvent|Start recording/);
  });
});

describe('SidebarApp performance track sync (rendered)', () => {
  it('checks the box when the other surface stores the flag, without sending it', async () => {
    localStorage.clear();
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { IPlatform, PLATFORM, Registration } = await import('aurelia');
    const { SidebarDebugHost } = await import('@/sidebar/sidebar-debug-host');
    const { StateNotice } = await import('@/sidebar/components/state-notice');
    const { PropertyList } = await import('@/sidebar/components/property-list');
    const { InspectorView } = await import('@/sidebar/components/inspector-view');
    const { SettingsPage } = await import('@/sidebar/components/settings-page');
    const { defineElement } = await import('./helpers');
    const elements = [
      await defineElement('sidebar-app', SidebarApp, 'src/sidebar/sidebar-app.html'),
      await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      await defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      await defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
    ];
    const host = stubSidebarDebugHost({ getDetectionState: mock().mockResolvedValue(null), configurePerformanceTrack: mock() });
    const { appHost, startPromise, stop } = createFixture('<sidebar-app></sidebar-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    (appHost.querySelector('button[aria-label="Settings"]') as HTMLButtonElement).click();
    await tasksSettled();
    const checkbox = () =>
      [...appHost.querySelectorAll('[role="region"] label')].find((l) => l.textContent!.includes('Performance panel'))!.querySelector('input') as HTMLInputElement;
    expect(checkbox().checked).toBe(false);

    localStorage.setItem('au-devtools.performanceTrack', 'true');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.performanceTrack', newValue: 'true' }));
    await tasksSettled();
    expect(checkbox().checked).toBe(true);
    expect(host.configurePerformanceTrack).not.toHaveBeenCalled();

    await stop(true);
    localStorage.clear();
  });
});

describe('SidebarApp settings footer (rendered)', () => {
  it('shows the exact Aurelia version a script URL proves in the Settings footer', async () => {
    const { createFixture } = await import('@aurelia/testing');
    const { tasksSettled } = await import('@aurelia/runtime');
    const { CustomElement, IPlatform, PLATFORM, Registration } = await import('aurelia');
    const { SidebarDebugHost } = await import('@/sidebar/sidebar-debug-host');
    const { StateNotice } = await import('@/sidebar/components/state-notice');
    const { PropertyList } = await import('@/sidebar/components/property-list');
    const { InspectorView } = await import('@/sidebar/components/inspector-view');
    const { SettingsPage } = await import('@/sidebar/components/settings-page');
    const { defineElement } = await import('./helpers');
    const elements = [
      await defineElement('sidebar-app', SidebarApp, 'src/sidebar/sidebar-app.html'),
      await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
      await defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
      await defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
      await defineElement('settings-page', SettingsPage, 'src/sidebar/components/settings-page.html'),
    ];
    const url = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs';
    const host = stubSidebarDebugHost({
      getDetectionState: mock().mockResolvedValue(null),
      getPackageVersions: mock().mockResolvedValue({ aurelia: { version: '2.0.0-rc.2', url } }),
    });
    const { appHost, startPromise, stop } = createFixture('<sidebar-app></sidebar-app>', class {}, [
      ...elements,
      Registration.instance(IPlatform, PLATFORM),
      Registration.instance(SidebarDebugHost, host),
    ]);
    await startPromise;
    const vm = CustomElement.for(appHost.querySelector('sidebar-app')!).viewModel as any;
    vm.status.version = 2;
    (appHost.querySelector('button[aria-label="Settings"]') as HTMLButtonElement).click();
    await flush();
    await tasksSettled();
    const line = appHost.querySelectorAll('settings-page .settings-about > span')[2];
    expect(line.textContent!.trim()).toBe('Aurelia 2.0.0-rc.2 on this page');
    expect(line.getAttribute('title')).toBe(`From aurelia in ${url}`);
    expect(appHost.querySelector('inspector-view')?.hasAttribute('package-versions') ?? false).toBe(false);
    await stop(true);
  });
});

describe('SidebarApp update highlight sync', () => {
  it('turns the setting on when the other surface stores it', async () => {
    localStorage.clear();
    const { DI, Registration } = await import('aurelia');
    const { SidebarDebugHost } = await import('@/sidebar/sidebar-debug-host');
    const host = stubSidebarDebugHost({ getDetectionState: mock().mockResolvedValue(null), enableUpdateHighlight: mock() });
    const app = DI.createContainer().register(Registration.instance(SidebarDebugHost, host)).get(SidebarApp) as any;
    app.attaching();
    expect(app.updateHighlight).toBe(false);
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    window.dispatchEvent(new StorageEvent('storage', { key: 'au-devtools.updateHighlight', newValue: 'true' }));
    expect(app.updateHighlight).toBe(true);
    app.detaching();
    localStorage.clear();
  });
});

describe('SidebarApp Map and Set compare', () => {
  let app: any;
  let debugHost: ReturnType<typeof stubSidebarDebugHost> & Record<string, any>;
  const expanded = (debugId: number, extra: Record<string, unknown> = {}) => ({ name: 'roles', type: 'map', value: 'Map(1) {"a" => 1}', debugId, canExpand: true, isExpanded: true, expandedValue: { properties: [{ name: 'size', type: 'number', value: 1, debugId: 50 }, { name: '[0]', type: 'object', value: '"a" => 1', debugId: 51 }] }, ...extra });
  const collapsed = (debugId: number) => ({ name: 'tags', type: 'set', value: 'Set(0) {}', debugId, canExpand: true, isExpanded: false });
  const flushAll = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  const pick = (properties: any[]) => app.onElementPicked(ai({ ...ci('holder', 'def'), instanceId: 'aui-1', properties }));
  const expandEvent = () => window.dispatchEvent(new CustomEvent(COLLECTION_EXPANDED_EVENT));

  beforeEach(() => {
    jest.useFakeTimers();
    debugHost = stubSidebarDebugHost({ collectionStamps: mock().mockResolvedValue([]) });
    app = DI.createContainer().register(Registration.instance(SidebarDebugHost, debugHost)).get(SidebarApp) as any;
    app.attaching();
  });

  afterEach(() => {
    app.detaching();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('asks once a second for the expanded Map and Set rows only', async () => {
    pick([expanded(7), collapsed(8)]);
    expandEvent();
    await flushAll();
    expect(debugHost.collectionStamps.mock.calls).toEqual([[[7]]]);
    jest.advanceTimersByTime(1000);
    await flushAll();
    expect(debugHost.collectionStamps.mock.calls).toEqual([[[7]], [[7]]]);
  });

  it('never asks with no expanded Map or Set row', async () => {
    pick([collapsed(8), { name: 'list', type: 'array', value: '[]', debugId: 9, isExpanded: true, expandedValue: { properties: [] } }]);
    expandEvent();
    jest.advanceTimersByTime(5000);
    await flushAll();
    expect(debugHost.collectionStamps).not.toHaveBeenCalled();
  });

  it('stops asking while the inspector is hidden and asks again when shown', async () => {
    pick([expanded(7)]);
    expandEvent();
    await flushAll();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    debugHost.collectionStamps.mockClear();
    jest.advanceTimersByTime(5000);
    await flushAll();
    expect(debugHost.collectionStamps).not.toHaveBeenCalled();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    await flushAll();
    expect(debugHost.collectionStamps.mock.calls).toEqual([[[7]]]);
  });

  it('sends one empty ask after the last row closes, then stops', async () => {
    const row = expanded(7);
    pick([row]);
    expandEvent();
    await flushAll();
    row.isExpanded = false;
    jest.advanceTimersByTime(1000);
    await flushAll();
    jest.advanceTimersByTime(5000);
    await flushAll();
    expect(debugHost.collectionStamps.mock.calls).toEqual([[[7]], [[]]]);
  });

  it('asks for expanded groups of a Map and replaces changed rows with the changed mark', async () => {
    const group = { name: '[0 … 99]', type: 'group', groupOf: 'map', value: '', debugId: 12, isExpanded: true, expandedValue: { properties: [] } };
    const row = expanded(7);
    const unchanged = row.expandedValue.properties[1];
    pick([row, { ...expanded(11), expandedValue: { properties: [group] } }]);
    debugHost.collectionStamps.mockResolvedValue([{ id: 7, preview: 'Map(2) {"a" => 1, "b" => 2}', properties: [{ name: 'size', type: 'number', value: 2, debugId: 50 }, { name: '[0]', type: 'object', value: '"a" => 1', debugId: 51 }, { name: '[1]', type: 'object', value: '"b" => 2', debugId: 52 }] }, { id: 12, error: 'boom' }]);
    expandEvent();
    await flushAll();
    expect(debugHost.collectionStamps.mock.calls[0][0]).toEqual([7, 11, 12]);
    expect(row.value).toBe('Map(2) {"a" => 1, "b" => 2}');
    expect((row as any).isChanged).toBe(true);
    const rows = row.expandedValue.properties as any[];
    expect(rows.map((p) => p.debugId)).toEqual([50, 51, 52]);
    expect(rows[1] === unchanged).toBe(true);
    expect(rows[1].isChanged).toBeUndefined();
    expect(rows[0].isChanged).toBe(true);
    expect(rows[2].isChanged).toBe(true);
  });
});
