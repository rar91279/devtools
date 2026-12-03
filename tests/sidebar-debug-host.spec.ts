import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import { importFresh } from './helpers';
import './setup';
import { ChromeTest } from './setup';

let SidebarDebugHostClass: any;

function createMockConsumer() {
  return {
    followChromeSelection: true,
    onElementPicked: mock(),
    onPropertyChanges: mock(),
  };
}

describe('SidebarDebugHost', () => {
  let host: any;
  let consumer: any;

  beforeEach(async () => {
    ChromeTest.reset();
    jest.useFakeTimers();

    const mod = await importFresh('@/sidebar/sidebar-debug-host');
    SidebarDebugHostClass = mod.SidebarDebugHost;

    host = new SidebarDebugHostClass();
    consumer = createMockConsumer();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  describe('attach', () => {
    it('sets consumer reference', () => {
      host.attach(consumer);
      expect(host.consumer).toBe(consumer);
    });

    it('registers selection changed listener', () => {
      host.attach(consumer);

      expect((global as any).chrome.devtools.panels.elements.onSelectionChanged.hasListeners()).toBe(true);
    });
  });

  describe('getDetectionState', () => {
    const w = window as any;
    const pageKeys = ['__AURELIA_DEVTOOLS_GLOBAL_HOOK__', '__AURELIA_DEVTOOLS_DETECTION_STATE__', '__AURELIA_DEVTOOLS_VERSION__'];

    afterEach(() => {
      for (const key of pageKeys) delete w[key];
    });

    async function evaluateInPage() {
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      return host.getDetectionState();
    }

    it('reports the pre-hook and its early events', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      w.__AURELIA_DEVTOOLS_VERSION__ = 2;
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_prehook__: 1, version: 2, buffer: [{}, {}, {}], dropped: 4 };
      expect(await evaluateInPage()).toEqual({ state: 'detected', version: 2, hasPreHook: true, earlyEvents: { count: 3, dropped: 4 } });
    });

    it('reports no pre-hook when the global lacks the marker', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'not-found';
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_installed__: true };
      expect(await evaluateInPage()).toEqual({ state: 'not-found', version: null, hasPreHook: false, earlyEvents: { count: 0, dropped: 0 } });
    });

    it('reports a disabled page without a pre-hook', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'disabled';
      expect(await evaluateInPage()).toEqual({ state: 'disabled', version: null, hasPreHook: false, earlyEvents: { count: 0, dropped: 0 } });
    });
  });

  describe('reloadInspectedPage', () => {
    it('reloads the inspected window once', () => {
      const reload = mock();
      (global as any).chrome.devtools.inspectedWindow.reload = reload;
      host.reloadInspectedPage();
      expect(reload).toHaveBeenCalledTimes(1);
    });
  });

  describe('updateValues', () => {
    it('calls inspectedWindow.eval with correct arguments', () => {
      const componentInfo = { name: 'test', key: 'test-key' };
      const property = { name: 'value', value: 42 };

      host.updateValues(componentInfo, property);

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const call = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(call).toContain('updateValues');
    });
  });

  describe('element picker', () => {
    beforeEach(() => {
      host.attach(consumer);
    });

    it('startElementPicker injects picker code', () => {
      host.startElementPicker();

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('aurelia-picker');
    });

    it('startElementPicker starts polling', () => {
      host.startElementPicker();

      expect(host.pickerPollingInterval).not.toBeNull();
    });

    it('stopElementPicker stops polling', () => {
      host.startElementPicker();
      host.stopElementPicker();

      expect(host.pickerPollingInterval).toBeNull();
    });

    it('stopElementPicker calls cleanup function', () => {
      host.stopElementPicker();

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('__aureliaDevtoolsStopPicker');
    });
  });

  describe('property watching', () => {
    beforeEach(() => {
      host.attach(consumer);
    });

    it('startPropertyWatching sets watching state', async () => {
      ChromeTest.setEvalToReturn([
        { result: false },
        { result: null }
      ]);

      host.startPropertyWatching({ componentKey: 'test-key', pollInterval: 500 });

      expect(host.watchingComponentKey).toBe('test-key');

      await Promise.resolve();
      await Promise.resolve();

      expect(host.propertyWatchInterval).not.toBeNull();
    });

    it('startPropertyWatching uses event-driven watching when available', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);

      host.startPropertyWatching({ componentKey: 'test-key', pollInterval: 500 });

      await Promise.resolve();
      await Promise.resolve();

      expect(host.watchingComponentKey).toBe('test-key');
      expect((host as any).useEventDrivenWatching).toBe(true);
      expect(host.propertyWatchInterval).toBeNull();
    });

    it('stopPropertyWatching clears watching state', async () => {
      ChromeTest.setEvalToReturn([
        { result: false },
        { result: null }
      ]);
      host.startPropertyWatching({ componentKey: 'test-key', pollInterval: 500 });

      await Promise.resolve();
      await Promise.resolve();

      host.stopPropertyWatching();

      expect(host.watchingComponentKey).toBeNull();
      expect(host.propertyWatchInterval).toBeNull();
    });

    it('stopPropertyWatching detaches event-driven watchers', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      host.startPropertyWatching({ componentKey: 'test-key' });

      await Promise.resolve();
      await Promise.resolve();

      ChromeTest.setEvalToReturn([{ result: undefined }]);
      host.stopPropertyWatching();

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      expect(host.watchingComponentKey).toBeNull();
      expect((host as any).useEventDrivenWatching).toBe(false);
    });
  });

  describe('searchComponents', () => {
    it('returns empty array when no chrome.devtools', async () => {
      ChromeTest.removeChrome();

      const results = await host.searchComponents('test');

      expect(results).toEqual([]);

      ChromeTest.restoreChrome();
    });

    it('calls inspectedWindow.eval with search query', async () => {
      ChromeTest.setEvalToReturn([{
        result: [
          { key: 'comp-1', name: 'my-component', type: 'custom-element' }
        ]
      }]);

      const promise = host.searchComponents('my');

      const results = await promise;

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      expect(results).toHaveLength(1);
      expect(results[0].name).toBe('my-component');
    });

    it('returns empty array when result is not array', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);

      const results = await host.searchComponents('test');

      expect(results).toEqual([]);
    });
  });

  describe('selectComponentByKey', () => {
    beforeEach(() => {
      host.attach(consumer);
    });

    it('calls inspectedWindow.eval with component key', () => {
      ChromeTest.setEvalToReturn([{ result: null }]);

      host.selectComponentByKey('my-key');

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('my-key');
    });

    it('notifies consumer when component found', () => {
      const componentInfo = {
        customElementInfo: { name: 'test', key: 'test-key' },
        customAttributesInfo: []
      };
      ChromeTest.setEvalToReturn([{ result: componentInfo }]);

      host.selectComponentByKey('test-key');

      expect(consumer.onElementPicked).toHaveBeenCalledWith(componentInfo);
    });
  });

  describe('revealInElements', () => {
    it('calls inspectedWindow.eval with component info', () => {
      ChromeTest.setEvalToReturn([{ result: true }]);

      const componentInfo = {
        name: 'test',
        type: 'custom-element',
        customElementInfo: { name: 'test' },
        customAttributesInfo: []
      };

      host.revealInElements(componentInfo);

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('findElementByComponentInfo');
      expect(code).toContain('inspect');
    });
  });

  describe('enhanced info methods', () => {
    it('getLifecycleHooks calls hook method', async () => {
      ChromeTest.setEvalToReturn([{
        result: { hooks: [{ name: 'attached', implemented: true }] }
      }]);

      const result = await host.getLifecycleHooks('test-key');

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('getLifecycleHooks');
      expect(result.hooks).toHaveLength(1);
    });

    it('getComputedProperties returns array', async () => {
      ChromeTest.setEvalToReturn([{
        result: [{ name: 'fullName', hasGetter: true }]
      }]);

      const result = await host.getComputedProperties('test-key');

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('fullName');
    });

    it('getComputedProperties returns empty array on null', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);

      const result = await host.getComputedProperties('test-key');

      expect(result).toEqual([]);
    });

    it('getDependencies calls hook method', async () => {
      ChromeTest.setEvalToReturn([{
        result: { dependencies: [{ name: 'HttpClient', type: 'class' }] }
      }]);

      const result = await host.getDependencies('test-key');

      expect(result.dependencies).toHaveLength(1);
    });

    it('getRouteInfo calls hook method', async () => {
      ChromeTest.setEvalToReturn([{
        result: { currentRoute: '/users', params: [] }
      }]);

      const result = await host.getRouteInfo('test-key');

      expect(result.currentRoute).toBe('/users');
    });

    it('getSlotInfo calls hook method', async () => {
      ChromeTest.setEvalToReturn([{
        result: { slots: [{ name: 'default', hasContent: true }] }
      }]);

      const result = await host.getSlotInfo('test-key');

      expect(result.slots).toHaveLength(1);
    });
  });

  describe('getPropertySnapshot', () => {
    it('returns null when no chrome.devtools', async () => {
      ChromeTest.removeChrome();

      const result = await host.getPropertySnapshot('test-key');

      expect(result).toBeNull();

      ChromeTest.restoreChrome();
    });

    it('returns snapshot from eval', async () => {
      const snapshot = {
        componentKey: 'test-key',
        bindables: [{ name: 'value', value: 1, type: 'number' }],
        properties: [],
        timestamp: Date.now()
      };
      ChromeTest.setEvalToReturn([{ result: snapshot }]);

      const result = await host.getPropertySnapshot('test-key');

      expect(result).toEqual(snapshot);
    });
  });

  describe('property snapshot diffing', () => {
    it('detects changes between snapshots', () => {
      const oldSnap = {
        componentKey: 'test',
        bindables: [{ name: 'count', value: 1, type: 'number' }],
        properties: [],
        timestamp: 1000
      };

      const newSnap = {
        componentKey: 'test',
        bindables: [{ name: 'count', value: 2, type: 'number' }],
        properties: [],
        timestamp: 2000
      };

      const changes = host.diffPropertySnapshots(oldSnap, newSnap);

      expect(changes).toHaveLength(1);
      expect(changes[0].propertyName).toBe('count');
      expect(changes[0].oldValue).toBe(1);
      expect(changes[0].newValue).toBe(2);
    });

    it('returns empty array when no changes', () => {
      const oldSnap = {
        componentKey: 'test',
        bindables: [{ name: 'count', value: 1, type: 'number' }],
        properties: [],
        timestamp: 1000
      };

      const newSnap = {
        componentKey: 'test',
        bindables: [{ name: 'count', value: 1, type: 'number' }],
        properties: [],
        timestamp: 2000
      };

      const changes = host.diffPropertySnapshots(oldSnap, newSnap);

      expect(changes).toHaveLength(0);
    });
  });

  describe('valuesEqual', () => {
    it('returns true for identical primitives', () => {
      expect(host.valuesEqual(1, 1)).toBe(true);
      expect(host.valuesEqual('test', 'test')).toBe(true);
      expect(host.valuesEqual(true, true)).toBe(true);
    });

    it('returns false for different primitives', () => {
      expect(host.valuesEqual(1, 2)).toBe(false);
      expect(host.valuesEqual('a', 'b')).toBe(false);
    });

    it('returns true for equal objects', () => {
      expect(host.valuesEqual({ a: 1 }, { a: 1 })).toBe(true);
    });

    it('returns false for different objects', () => {
      expect(host.valuesEqual({ a: 1 }, { a: 2 })).toBe(false);
    });

    it('handles null values', () => {
      expect(host.valuesEqual(null, null)).toBe(true);
      expect(host.valuesEqual(null, 1)).toBe(false);
    });
  });

  describe('getComponentTree', () => {
    it('returns component tree from hook', async () => {
      const mockTree = [
        { key: 'app', name: 'App', tagName: 'app', type: 'custom-element', hasChildren: true },
        { key: 'header', name: 'Header', tagName: 'header', type: 'custom-element', hasChildren: false },
      ];
      ChromeTest.setEvalToReturn([{ result: mockTree }]);

      const result = await host.getComponentTree();

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('getSimplifiedComponentTree');
      expect(result).toEqual(mockTree);
    });

    it('returns empty array when result is not array', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);

      const result = await host.getComponentTree();

      expect(result).toEqual([]);
    });

    it('returns empty array when chrome.devtools unavailable', async () => {
      const original = (global as any).chrome.devtools;
      delete (global as any).chrome.devtools;

      const result = await host.getComponentTree();

      expect(result).toEqual([]);

      (global as any).chrome.devtools = original;
    });
  });

  describe('timeline / interaction recording', () => {
    it('startInteractionRecording calls hook and returns true on success', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);

      const result = await host.startInteractionRecording();

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('startInteractionRecording');
      expect(result).toBe(true);
    });

    it('startInteractionRecording returns false on failure', async () => {
      ChromeTest.setEvalToReturn([{ result: false }]);

      const result = await host.startInteractionRecording();

      expect(result).toBe(false);
    });

    it('startInteractionRecording returns false when chrome.devtools unavailable', async () => {
      const original = (global as any).chrome.devtools;
      delete (global as any).chrome.devtools;

      const result = await host.startInteractionRecording();

      expect(result).toBe(false);

      (global as any).chrome.devtools = original;
    });

    it('stopInteractionRecording calls hook and returns true on success', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);

      const result = await host.stopInteractionRecording();

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('stopInteractionRecording');
      expect(result).toBe(true);
    });

    it('stopInteractionRecording returns false on failure', async () => {
      ChromeTest.setEvalToReturn([{ result: false }]);

      const result = await host.stopInteractionRecording();

      expect(result).toBe(false);
    });

    it('clearInteractionLog calls hook method', () => {
      ChromeTest.setEvalToReturn([{ result: undefined }]);

      host.clearInteractionLog();

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('clearInteractionLog');
    });

    it('clearInteractionLog does nothing when chrome.devtools unavailable', () => {
      const original = (global as any).chrome.devtools;
      delete (global as any).chrome.devtools;

      expect(() => host.clearInteractionLog()).not.toThrow();

      (global as any).chrome.devtools = original;
    });
  });

  describe('getTemplateSnapshot', () => {
    it('returns template snapshot from hook', async () => {
      const mockSnapshot = {
        componentKey: 'test-key',
        componentName: 'test',
        bindings: [{ id: 'b1', type: 'property', expression: 'foo' }],
        controllers: [],
        instructions: [],
        hasSlots: false,
        shadowMode: 'none',
        isContainerless: false,
      };
      ChromeTest.setEvalToReturn([{ result: mockSnapshot }]);

      const result = await host.getTemplateSnapshot('test-key');

      expect((global as any).chrome.devtools.inspectedWindow.eval).toHaveBeenCalled();
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('getTemplateSnapshot');
      expect(result).toEqual(mockSnapshot);
    });

    it('returns null when no result', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);

      const result = await host.getTemplateSnapshot('test-key');

      expect(result).toBeNull();
    });
  });

  describe('hook call errors', () => {
    const w = window as any;
    afterEach(() => delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__);

    function evaluateInPage() {
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
    }

    it('resolves { error } when the hook throws', async () => {
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = {
        getDependencies: () => {
          throw new TypeError('container is undefined');
        },
      };
      evaluateInPage();
      expect(await host.getDependencies('k')).toEqual({ error: 'TypeError: container is undefined' });
    });

    it('resolves { error } when the eval reports an exception', async () => {
      ChromeTest.setEvalToReturn([{ result: undefined, exception: { isException: true, value: 'ReferenceError: x' } }]);
      expect(await host.getRouteInfo('k')).toEqual({ error: 'ReferenceError: x' });
    });

    it('keeps null as no data', async () => {
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getSlotInfo: () => null };
      evaluateInPage();
      expect(await host.getSlotInfo('k')).toBeNull();
    });

    it('passes a HookCallError from getComputedProperties through', async () => {
      ChromeTest.setEvalToReturn([{ result: { error: 'boom' } }]);
      expect(await host.getComputedProperties('k')).toEqual({ error: 'boom' });
    });
  });

  describe('setActive', () => {
    const evalMock = () => (global as any).chrome.devtools.inspectedWindow.eval;
    const evalCount = (needle: string) => evalMock().mock.calls.filter((call: any[]) => String(call[0]).includes(needle)).length;

    async function startBothPolls() {
      host.attach(consumer);
      jest.advanceTimersByTime(500);
      ChromeTest.setEvalImplementation((expression: string, callback?: Function) => {
        if (typeof callback === 'function') callback(expression.includes('attachPropertyWatchers') ? false : null);
      });
      host.startElementPicker();
      host.startPropertyWatching({ componentKey: 'k', pollInterval: 500 });
      await Promise.resolve();
      await Promise.resolve();
    }

    it('pauses the picker poll and the property poll', async () => {
      await startBothPolls();
      host.setActive(false);
      expect(host.pickerPollingInterval).toBeNull();
      expect(host.propertyWatchInterval).toBeNull();

      const before = evalMock().mock.calls.length;
      jest.advanceTimersByTime(5000);
      expect(evalMock().mock.calls.length).toBe(before);
    });

    it('restores both polls with the same options', async () => {
      await startBothPolls();
      host.setActive(false);
      host.setActive(true);
      expect(host.pickerPollingInterval).not.toBeNull();
      expect(host.propertyWatchInterval).not.toBeNull();
      expect(host.watchingComponentKey).toBe('k');

      const picks = evalCount('__AURELIA_DEVTOOLS_PICKED_COMPONENT__');
      const snapshots = evalCount('getComponentByKey("k")');
      jest.advanceTimersByTime(500);
      expect(evalCount('__AURELIA_DEVTOOLS_PICKED_COMPONENT__')).toBeGreaterThan(picks);
      expect(evalCount('getComponentByKey("k")')).toBe(snapshots + 1);
    });

    it('starts no property poll while paused and exactly one after resume', async () => {
      host.attach(consumer);
      jest.advanceTimersByTime(500);
      ChromeTest.setEvalImplementation((expression: string, callback?: Function) => {
        if (typeof callback === 'function') callback(expression.includes('attachPropertyWatchers') ? false : null);
      });
      host.setActive(false);
      host.startPropertyWatching({ componentKey: 'k', pollInterval: 500 });
      await Promise.resolve();
      await Promise.resolve();
      expect(host.propertyWatchInterval).toBeNull();

      const paused = evalCount('getComponentByKey("k")');
      jest.advanceTimersByTime(5000);
      expect(evalCount('getComponentByKey("k")')).toBe(paused);

      host.setActive(true);
      const resumed = evalCount('getComponentByKey("k")');
      jest.advanceTimersByTime(500);
      expect(evalCount('getComponentByKey("k")')).toBe(resumed + 1);
    });

    it('starts no picker poll while paused', () => {
      host.attach(consumer);
      host.setActive(false);
      host.startElementPicker();
      expect(host.pickerPollingInterval).toBeNull();
      host.setActive(true);
      expect(host.pickerPollingInterval).not.toBeNull();
    });

    it('does not resume a picker stopped while paused', () => {
      host.attach(consumer);
      host.startElementPicker();
      host.setActive(false);
      host.stopElementPicker();
      host.setActive(true);
      expect(host.pickerPollingInterval).toBeNull();
    });

    it('restarts nothing that was not running and is idempotent', () => {
      host.attach(consumer);
      host.setActive(true);
      expect(host.pickerPollingInterval).toBeNull();
      expect(host.propertyWatchInterval).toBeNull();

      host.setActive(false);
      host.setActive(false);
      host.setActive(true);
      host.setActive(true);
      expect(host.pickerPollingInterval).toBeNull();
      expect(host.propertyWatchInterval).toBeNull();
    });
  });

  describe('openPanel', () => {
    const chromeMock = () => (global as any).chrome;
    beforeEach(() => {
      chromeMock().devtools.inspectedWindow.tabId = 42;
    });
    afterEach(() => {
      delete chromeMock().devtools.inspectedWindow.tabId;
    });

    it('reads the inspected tab id', () => {
      expect(host.getInspectedTabId()).toBe(42);
    });

    it('sends the open-panel message and resolves the shown flag', async () => {
      chromeMock().runtime.sendMessage.mockImplementation((_message: unknown, callback: Function) => callback({ shown: true }));
      expect(await host.openPanel('aui-7')).toBe(true);
      expect(chromeMock().runtime.sendMessage).toHaveBeenCalledWith(
        { type: 'au-devtools:open-panel', tabId: 42, componentId: 'aui-7' },
        expect.any(Function)
      );
    });

    it('resolves false without a response', async () => {
      chromeMock().runtime.sendMessage.mockImplementation((_message: unknown, callback: Function) => callback(undefined));
      expect(await host.openPanel()).toBe(false);
      expect(chromeMock().runtime.sendMessage.mock.calls[0][0]).toEqual({ type: 'au-devtools:open-panel', tabId: 42 });
    });

    it('resolves false outside DevTools', async () => {
      delete chromeMock().devtools.inspectedWindow.tabId;
      expect(await host.openPanel('x')).toBe(false);
    });
  });

  describe('controller-component-tree calls', () => {
    let expressions: string[];
    const reply = (result: unknown, exception?: unknown) =>
      ChromeTest.setEvalImplementation((expression, callback) => {
        expressions.push(expression);
        callback?.(result, exception);
      });

    beforeEach(() => {
      expressions = [];
    });

    it.each([
      ['setStreaming', [true], 'hook.setStreaming(true)'],
      ['getComponentTreeV2', [], 'hook.getComponentTreeV2()'],
      ['watchComponent', ['aui-"1'], 'hook.watchComponent("aui-\\"1")'],
      ['unwatchComponent', ['aui-2'], 'hook.unwatchComponent("aui-2")'],
      ['setPropertyById', ['aui-3', 'value', { n: "4'" }], 'hook.setPropertyById("aui-3", "value", {"n":"4\'"})'],
    ])('%s embeds its arguments with JSON.stringify', async (method, args, call) => {
      reply({ ok: true });
      await host[method](...args);
      expect(expressions[0]).toContain(call);
    });

    it('maps results and errors', async () => {
      reply(true);
      expect(await host.watchComponent('aui-1')).toBe(true);
      reply(null);
      expect(await host.watchComponent('aui-1')).toBe(false);
      reply({ version: 2, apps: [], generatedAt: 1 });
      expect(await host.getComponentTreeV2()).toEqual({ version: 2, apps: [], generatedAt: 1 });
      reply({ error: 'boom' });
      expect(await host.getComponentTreeV2()).toEqual({ error: 'boom' });
      reply(undefined, { isException: true, value: 'ReferenceError: x' });
      expect(await host.setPropertyById('aui-1', 'a', 1)).toEqual({ error: 'ReferenceError: x' });
      reply(null);
      expect(await host.setPropertyById('aui-1', 'a', 1)).toEqual({ error: expect.any(String) });
    });
  });

  describe('hook event batches', () => {
    const chromeMock = () => (global as any).chrome;
    const batch = { source: 'aurelia-devtools-hook', v: 1, events: [{ kind: 'tree-changed', seq: 1, t: 0, payload: { added: [], removed: [] } }], dropped: 2 };

    beforeEach(() => {
      chromeMock().devtools.inspectedWindow.tabId = 42;
      consumer.onHookEvents = mock();
      host.attach(consumer);
    });
    afterEach(() => {
      delete chromeMock().devtools.inspectedWindow.tabId;
    });

    it('hands batches from the inspected tab top frame to the consumer', () => {
      ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch }, { tab: { id: 42 }, frameId: 0 });
      expect(consumer.onHookEvents.mock.calls).toEqual([[batch.events, 2]]);
    });

    it.each([
      ['another tab', { tab: { id: 7 }, frameId: 0 }],
      ['an iframe', { tab: { id: 42 }, frameId: 1 }],
      ['a missing sender', undefined],
    ])('drops batches from %s', (_label, sender) => {
      ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch }, sender);
      expect(consumer.onHookEvents).not.toHaveBeenCalled();
    });

    it('stops handing batches after detach', () => {
      host.detach();
      ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch }, { tab: { id: 42 }, frameId: 0 });
      expect(consumer.onHookEvents).not.toHaveBeenCalled();
    });
  });
});
