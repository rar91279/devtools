import { describe, it, expect, beforeEach, afterEach, mock, jest, spyOn } from 'bun:test';
import { readFileSync } from 'fs';
import { join } from 'path';
import { importFresh } from './helpers';
import './setup';
import { ChromeTest } from './setup';

let SidebarDebugHostClass: any;

function createMockConsumer() {
  return {
    followChromeSelection: true,
    onElementPicked: mock(),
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

  describe('Sources pane', () => {
    const panels = () => (global as any).chrome.devtools.panels;

    afterEach(() => {
      delete panels().sources;
    });

    it('calls the listener on each Sources selection until unsubscribed', () => {
      const changed = ChromeTest.mkEvent();
      panels().sources = { onSelectionChanged: changed };
      const listener = mock();
      const stop = host.onSourcesSelectionChanged(listener);
      changed._trigger({ url: 'http://localhost:4173/src/app.ts', lineNumber: 98 });
      stop();
      changed._trigger({});
      expect(listener).toHaveBeenCalledTimes(1);
    });

    it('does nothing without the Sources API', () => {
      expect(() => host.onSourcesSelectionChanged(mock())()).not.toThrow();
    });

    it('reaches page globals through globalThis, so a paused frame local named window cannot shadow them', async () => {
      const expressions: string[] = [];
      ChromeTest.setEvalImplementation((expression: string, callback: (result: any) => void) => {
        expressions.push(expression);
        callback?.(null);
      });
      host.attach({ ...consumer, followChromeSelection: false });
      host.selectComponentByKey('aui-1');
      await host.getDetectionState();
      await host.readShownValues('aui-1', { element: { bindables: [], properties: [], overrideContext: [], controller: [] }, attributes: [], computed: null });
      await host.watchComponent('aui-1');
      expect(expressions.length).toBeGreaterThan(3);
      expect(expressions.filter((expression) => /window.__AURELIA/.test(expression))).toEqual([]);
    });

    describe('paused frame this', () => {
      const w = window as any;
      const vm = { counter: 0 };
      let componentIdOf: ReturnType<typeof mock>;

      beforeEach(() => {
        componentIdOf = mock((self: unknown) => (self === vm ? 'aui-7' : null));
        w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { componentIdOf, getComponentByKey: (key: string) => ({ name: key === 'aui-7' ? 'app' : 'user-card', instanceId: key }) };
        ChromeTest.setEvalImplementation((expression: string, callback: (result: any) => void) => callback(function (this: unknown) { return eval(expression); }.call(vm)));
        host.attach({ ...consumer, followChromeSelection: false });
      });

      afterEach(() => {
        delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      });

      it('reads the component of the paused frame this and marks the answer paused', async () => {
        expect(await host.selectComponentByKey('aui-2', { paused: true })).toBe(true);
        const picked = consumer.onElementPicked.mock.calls[0][0];
        expect([picked.customElementInfo.instanceId, picked.paused]).toEqual(['aui-7', true]);
      });

      it('reads the given key when the paused this is no component, or when not asked to follow it', async () => {
        componentIdOf.mockImplementation(() => null);
        await host.selectComponentByKey('aui-2', { paused: true });
        componentIdOf.mockImplementation(() => 'aui-7');
        await host.selectComponentByKey('aui-2');
        expect(consumer.onElementPicked.mock.calls.map(([p]: any) => [p.customElementInfo.instanceId, p.paused ?? false])).toEqual([['aui-2', false], ['aui-2', false]]);
        expect(componentIdOf).toHaveBeenCalledTimes(1);
      });

      it('paused in a recorded value converter call, reads the calling component and passes the call on', async () => {
        componentIdOf.mockImplementation(() => null);
        const call = { name: 'dateFormat', componentId: 'aui-7', componentName: 'user-card', expression: 'born | dateFormat', target: 'text', mode: 'toView', count: 1 };
        w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.converterCall = () => call;
        await host.selectComponentByKey('aui-2', { paused: true });
        await host.selectComponentByKey('aui-2');
        const picked = consumer.onElementPicked.mock.calls.map(([p]: any) => [p.customElementInfo.instanceId, p.paused ?? false, p.converter?.name ?? null]);
        expect(picked).toEqual([['aui-7', true, 'dateFormat'], ['aui-2', false, null]]);
      });
    });
  });

  describe('onThemeChange', () => {
    const panels = () => (global as any).chrome.devtools.panels;

    afterEach(() => {
      delete panels().setThemeChangeHandler;
    });

    it('follows DevTools theme changes through setThemeChangeHandler', () => {
      let handler: (name: string) => void = () => undefined;
      panels().setThemeChangeHandler = mock((cb: (name: string) => void) => (handler = cb));
      const listener = mock();
      host.onThemeChange(listener);
      handler('default');
      expect(listener).toHaveBeenCalledTimes(1);
      expect(host.getThemeName()).toBe('default');
    });

    it('does nothing without the DevTools API', () => {
      expect(() => host.onThemeChange(mock())()).not.toThrow();
    });
  });

  describe('logToConsole', () => {
    const keys: KeyboardEvent[] = [];
    const record = (event: Event) => keys.push(event as KeyboardEvent);

    beforeEach(() => {
      keys.length = 0;
      document.addEventListener('keydown', record);
    });

    afterEach(() => {
      document.removeEventListener('keydown', record);
    });

    it('opens the Console drawer through the DevTools Ctrl+` shortcut after a log', async () => {
      ChromeTest.setEvalImplementation((_expression, callback) => callback({ ok: true, found: true }));
      expect(await host.logToConsole({ kind: 'component', componentId: 'aui-1' }, [], '<x>')).toEqual({ ok: true, found: true });
      expect(keys.map((event) => [event.key, event.code, event.keyCode, event.ctrlKey])).toEqual([['`', 'Backquote', 192, true]]);
    });

    it.each([
      ['nothing was found', { ok: true, found: false }],
      ['the hook failed', { error: 'detached' }],
    ])('leaves the Console closed when %s', async (_label, result) => {
      ChromeTest.setEvalImplementation((_expression, callback) => callback(result));
      await host.logToConsole({ kind: 'component', componentId: 'aui-1' }, [], '<x>');
      expect(keys).toEqual([]);
    });
  });

  describe('logCopy', () => {
    const run = async (value: unknown, label: string) => {
      const log = spyOn(console, 'log').mockImplementation(() => {});
      log.mockClear();
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      const result = await host.logCopy(value, label);
      const calls = log.mock.calls.slice();
      log.mockRestore();
      return { result, calls };
    };

    it('logs the copy in the page with the prefix of every log', async () => {
      const value = JSON.parse('{"a":"\u2028 \\"); alert(1)","__proto__":{"b":1}}');
      const { result, calls } = await run(value, '100% payload.a');
      expect(result).toEqual({ ok: true, found: true });
      expect(calls[0][0]).toBe('%c[Aurelia DevTools]%c 100%% payload.a');
      expect(JSON.stringify(calls[0][3])).toBe(JSON.stringify(value));
    });

    it('logs undefined, and tells a page that throws', async () => {
      expect((await run(undefined, 'x')).calls[0].slice(3)).toEqual([undefined]);
      ChromeTest.setEvalImplementation((_expression, callback) => callback({ error: 'boom' }));
      expect(await host.logCopy(1, 'x')).toEqual({ error: 'boom' });
    });
  });

  describe('logValue', () => {
    const w = window as any;
    afterEach(() => delete w.__AURELIA_DEVTOOLS_DEBUG_LOOKUP__);

    it('logs what a row of the page stands for, not its shown text', async () => {
      const items = [1, 2];
      const instance = { items, when: new Date(0), none: null, gone: undefined };
      const entry = (name: string, type: string, extra = {}) => ({ name, type, value: 'shown', instance, ...extra });
      w.__AURELIA_DEVTOOLS_DEBUG_LOOKUP__ = { 1: entry('items', 'array', { expandableValue: items }), 2: entry('when', 'date'), 3: entry('none', 'null'), 4: entry('gone', 'undefined'), 5: entry('[0]', 'string') };
      const log = spyOn(console, 'log').mockImplementation(() => {});
      log.mockClear();
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      for (const id of [1, 2, 3, 4, 5]) expect(await host.logValue(id, 'app.x')).toEqual({ ok: true, found: true });
      expect(await host.logValue(6, 'app.x')).toEqual({ ok: true, found: false });
      const values = log.mock.calls.map((call) => call[3]);
      const head = log.mock.calls[0][0];
      log.mockRestore();
      expect(head).toBe('%c[Aurelia DevTools]%c app.x');
      expect(values.length).toBe(5);
      expect([values[0] === items, values[1] === instance.when, ...values.slice(2)]).toEqual([true, true, null, undefined, 'shown']);
    });

    it('answers unavailable without the page hook', async () => {
      ChromeTest.setEvalImplementation((_expression, callback) => callback(undefined));
      expect(await host.logValue(1, 'x')).toHaveProperty('error');
    });
  });

  describe('logExpression', () => {
    it('calls the hook with JSON literals and opens the Console drawer after a log', async () => {
      const keys: string[] = [];
      const record = (event: Event) => keys.push((event as KeyboardEvent).key);
      document.addEventListener('keydown', record);
      let seen = '';
      ChromeTest.setEvalImplementation((expression, callback) => {
        seen = expression;
        callback({ ok: true });
      });
      expect(await host.logExpression('aui-1', 'this["a"]')).toEqual({ ok: true });
      ChromeTest.setEvalImplementation((_expression, callback) => callback({ error: 'boom' }));
      expect(await host.logExpression('aui-1', 'x')).toEqual({ error: 'boom' });
      document.removeEventListener('keydown', record);
      expect(seen).toContain('logExpression');
      expect(seen).toContain(JSON.stringify('this["a"]'));
      expect(keys).toEqual(['`']);
    });
  });

  describe('getDetectionState', () => {
    const w = window as any;
    const pageKeys = ['__AURELIA_DEVTOOLS_GLOBAL_HOOK__', '__AURELIA_DEVTOOLS_DETECTION_STATE__', '__AURELIA_DEVTOOLS_VERSION__', '__AURELIA_DEVTOOLS_DETECTED_VERSION__'];

    afterEach(() => {
      for (const key of pageKeys) delete w[key];
    });

    async function evaluateInPage() {
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      return host.getDetectionState();
    }

    it('reports the pre-hook', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      w.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = 1;
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_prehook__: 1, version: 2, buffer: [{}, {}, {}], dropped: 4 };
      expect(await evaluateInPage()).toEqual({ state: 'detected', version: 2, hasPreHook: true, hookBuild: null });
    });

    it('falls back to the detected version the pre-hook wrote', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      w.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = 1;
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_installed__: true };
      expect(await evaluateInPage()).toEqual({ state: 'detected', version: 1, hasPreHook: false, hookBuild: true });
    });

    it('reports the build stamp the page hook carries', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_installed__: 'abc12345' };
      expect((await evaluateInPage()).hookBuild).toBe('abc12345');
    });

    it('reports no pre-hook when the global lacks the marker', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'not-found';
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_installed__: true };
      expect(await evaluateInPage()).toEqual({ state: 'not-found', version: null, hasPreHook: false, hookBuild: true });
    });

    it('ignores the removed __AURELIA_DEVTOOLS_VERSION__ global', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      w.__AURELIA_DEVTOOLS_VERSION__ = 2;
      expect(await evaluateInPage()).toEqual({ state: 'detected', version: null, hasPreHook: false, hookBuild: null });
    });

    it('reports a disabled page without a pre-hook', async () => {
      w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'disabled';
      expect(await evaluateInPage()).toEqual({ state: 'disabled', version: null, hasPreHook: false, hookBuild: null });
    });
  });

  describe('getExtensionVersion', () => {
    it('reads the manifest version', () => {
      (global as any).chrome.runtime.getManifest = mock().mockReturnValue({ version: '2.0.0' });
      expect(host.getExtensionVersion()).toBe('2.0.0');
    });

    it('prefers the version name of a release candidate', () => {
      (global as any).chrome.runtime.getManifest = mock().mockReturnValue({ version: '2.0.0', version_name: '2.0.0-rc.1' });
      expect(host.getExtensionVersion()).toBe('2.0.0-rc.1');
    });

    it('is empty when the extension context is gone', () => {
      (global as any).chrome.runtime.getManifest = mock(() => {
        throw new Error('Extension context invalidated.');
      });
      expect(host.getExtensionVersion()).toBe('');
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

  describe('reloadAndRecord', () => {
    it('reloads with the pre-hook and hook sources behind the record flag, top frame only', async () => {
      const reload = mock();
      const chromeAny = (global as any).chrome;
      chromeAny.devtools.inspectedWindow.reload = reload;
      chromeAny.runtime.getURL = (path: string) => `ext://${path}`;
      const fetchMock = mock((url: string) => Promise.resolve({ ok: true, text: () => Promise.resolve(url.endsWith('prehook.js') ? 'PRE();' : 'HOOK();') }));
      const realFetch = globalThis.fetch;
      (globalThis as any).fetch = fetchMock;
      try {
        await expect(host.reloadAndRecord({ profile: true })).resolves.toBe(true);
      } finally {
        (globalThis as any).fetch = realFetch;
      }
      const script: string = reload.mock.calls[0][0].injectedScript;
      expect(script).toBe('if (window === window.top) {\nwindow.__AURELIA_DEVTOOLS_RECORD_ON_START__ = {"profile":true};\nPRE();;\nHOOK();;\n}');
    });

    it('does not reload when the hook source cannot be read', async () => {
      const reload = mock();
      const chromeAny = (global as any).chrome;
      chromeAny.devtools.inspectedWindow.reload = reload;
      chromeAny.runtime.getURL = (path: string) => `ext://${path}`;
      const realFetch = globalThis.fetch;
      (globalThis as any).fetch = () => Promise.reject(new Error('offline'));
      try {
        await expect(host.reloadAndRecord({ layers: [], bufferSize: 500 })).resolves.toBe(false);
      } finally {
        (globalThis as any).fetch = realFetch;
      }
      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe('on-demand plugin script', () => {
    function page() {
      const state = { loaded: false, evaluated: 0, calls: [] as string[] };
      ChromeTest.setEvalImplementation(((expression: string, options?: any, callback?: Function) => {
        const reply = typeof options === 'function' ? options : callback;
        if (typeof reply !== 'function') return;
        if (expression === 'PLUGINS();') {
          state.evaluated++;
          state.loaded = true;
          reply(undefined);
        } else if (expression.includes('__au_plugins__')) reply(state.loaded);
        else {
          state.calls.push(expression.match(/hook\.(\w+)\(/)?.[1] ?? '');
          reply({ recording: true, rows: [], more: 0, moreCapped: false });
        }
      }) as any);
      return state;
    }

    async function withFetch(run: (fetchMock: ReturnType<typeof mock>) => Promise<void>) {
      (global as any).chrome.runtime.getURL = (path: string) => `ext://${path}`;
      const fetchMock = mock((_url: string) => Promise.resolve({ ok: true, text: () => Promise.resolve('PLUGINS();') }));
      const realFetch = globalThis.fetch;
      (globalThis as any).fetch = fetchMock;
      try {
        await run(fetchMock);
      } finally {
        (globalThis as any).fetch = realFetch;
      }
    }

    it('fetches the script once per panel and evaluates it once per document before an i18n call', async () => {
      jest.useRealTimers();
      await withFetch(async (fetchMock) => {
        const state = page();
        await expect(host.i18nRecord(true)).resolves.toMatchObject({ recording: true });
        await host.i18nMissing();
        expect(fetchMock.mock.calls.map((call) => call[0])).toEqual(['ext://build/hook-plugins.js']);
        expect(state.evaluated).toBe(1);
        expect(state.calls).toEqual(['i18nRecord', 'i18nMissing']);
        state.loaded = false;
        await host.i18nMissing();
        expect(state.evaluated).toBe(2);
        expect(fetchMock).toHaveBeenCalledTimes(1);
      });
    });

    it('loads the script once for Record creations', async () => {
      jest.useRealTimers();
      await withFetch(async () => {
        const state = page();
        await host.startCreations();
        await host.stopCreations();
        expect(state.evaluated).toBe(1);
        expect(state.calls).toEqual(['startCreations', 'stopCreations']);
      });
    });

    it('runs the validation calls through the same script', async () => {
      jest.useRealTimers();
      await withFetch(async () => {
        const state = page();
        await host.validationSnapshot();
        await host.validationRun('aui-1:validation', 'reset');
        expect(state.evaluated).toBe(1);
        expect(state.calls).toEqual(['validationSnapshot', 'validationRun']);
      });
    });

    it('asks for changed errors without loading the script', async () => {
      jest.useRealTimers();
      await withFetch(async () => {
        const state = page();
        expect(await host.validationChanged()).toBe(false);
        expect(state.evaluated).toBe(0);
      });
    });

    it('Loaded for Timeline rows: on loads the script, off never does', async () => {
      jest.useRealTimers();
      await withFetch(async (fetchMock) => {
        const state = page();
        await host.pluginTimeline(false);
        expect(state.evaluated).toBe(0);
        await host.pluginTimeline(true);
        expect(state.evaluated).toBe(1);
        state.loaded = false;
        await host.pluginTimeline(false);
        expect(state.evaluated).toBe(1);
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(state.calls).toEqual(['pluginTimeline', 'pluginTimeline', 'pluginTimeline']);
      });
    });

    it('answers an error when the script cannot be read, and reads it again next time', async () => {
      jest.useRealTimers();
      (global as any).chrome.runtime.getURL = (path: string) => `ext://${path}`;
      const realFetch = globalThis.fetch;
      (globalThis as any).fetch = () => Promise.reject(new Error('offline'));
      try {
        page();
        await expect(host.i18nMissing()).resolves.toEqual({ error: 'Could not load the page script for this tab' });
      } finally {
        (globalThis as any).fetch = realFetch;
      }
      await withFetch(async () => {
        page();
        await expect(host.i18nMissing()).resolves.toMatchObject({ recording: true });
      });
    });
  });

  describe('picker and highlight', () => {
    const evalMock = () => (global as any).chrome.devtools.inspectedWindow.eval;
    const codes = () => evalMock().mock.calls.map((call: any[]) => String(call[0]));
    const pulls = () => codes().filter((code: string) => code.includes('getPickedComponentId')).length;
    const flush = async () => {
      for (let i = 0; i < 4; i++) await Promise.resolve();
    };

    function replyStart(start: { started: boolean; streaming: boolean }, picks: Array<string | null> = []) {
      ChromeTest.setEvalImplementation((expression: string, callback?: Function) => {
        if (typeof callback !== 'function') return;
        if (expression.includes('startPicker')) callback(start);
        else if (expression.includes('getPickedComponentId')) callback(picks.length ? picks.shift() : null);
        else callback(null);
      });
    }

    beforeEach(() => {
      consumer.onComponentPicked = mock();
      host.attach(consumer);
    });

    it('startPicker calls the hook and reports streaming, with no legacy picker code', async () => {
      replyStart({ started: true, streaming: true });
      expect(await host.startPicker()).toBe(true);
      const code = codes().find((c: string) => c.includes('startPicker'))!;
      expect(code).toContain('h.startPicker()');
      expect(code).toContain("typeof h.setStreaming === 'function'");
      expect(code).not.toContain('aurelia-picker-highlight');
      expect(code).not.toContain('__aureliaDevtoolsStopPicker');
    });

    it('runs no pull loop when the hook streams', async () => {
      replyStart({ started: true, streaming: true });
      await host.startPicker();
      jest.advanceTimersByTime(1000);
      await flush();
      expect(pulls()).toBe(0);
    });

    it('pulls getPickedComponentId every 250 ms without streaming and delivers the first id once', async () => {
      replyStart({ started: true, streaming: false }, [null, 'aui-7']);
      await host.startPicker();
      jest.advanceTimersByTime(250);
      await flush();
      expect(consumer.onComponentPicked).not.toHaveBeenCalled();
      jest.advanceTimersByTime(250);
      await flush();
      expect(consumer.onComponentPicked.mock.calls).toEqual([['aui-7']]);
      const after = pulls();
      jest.advanceTimersByTime(1000);
      await flush();
      expect(pulls()).toBe(after);
    });

    it('stopPicker ends the pull loop and calls the hook', async () => {
      replyStart({ started: true, streaming: false });
      await host.startPicker();
      host.stopPicker();
      jest.advanceTimersByTime(1000);
      await flush();
      expect(pulls()).toBe(0);
      expect(codes().some((c: string) => c.includes('hook.stopPicker()'))).toBe(true);
    });

    it('navigation is passed to the consumer without a picker', () => {
      replyStart({ started: true, streaming: false });
      consumer.onInspectedPageNavigated = mock();
      ChromeTest.triggerNavigated();
      expect(consumer.onInspectedPageNavigated).toHaveBeenCalledTimes(1);
    });

    describe('page change check', () => {
      let origin: unknown;
      beforeEach(() => {
        origin = 1733480000000.5;
        ChromeTest.setEvalImplementation((expression: string, callback?: Function) => {
          if (typeof callback !== 'function') return;
          if (expression === 'performance.timeOrigin') callback(origin);
          else if (expression.includes('startPicker')) callback({ started: true, streaming: false });
          else callback(null);
        });
        host.detach();
        consumer.onInspectedPageNavigated = mock();
        consumer.onInspectedUrlChanged = mock();
        consumer.onPickerInterrupted = mock();
        host.attach(consumer);
      });

      it('an unchanged timeOrigin is a URL change only and the pick continues', async () => {
        await host.startPicker();
        ChromeTest.triggerNavigated();
        expect(consumer.onInspectedPageNavigated).not.toHaveBeenCalled();
        expect(consumer.onInspectedUrlChanged).toHaveBeenCalledTimes(1);
        expect(consumer.onPickerInterrupted).not.toHaveBeenCalled();
        expect(host.picking).toBe(true);
      });

      it('a changed timeOrigin is a page change', () => {
        origin = 1733480099999.25;
        ChromeTest.triggerNavigated();
        ChromeTest.triggerNavigated();
        expect(consumer.onInspectedPageNavigated).toHaveBeenCalledTimes(1);
        expect(consumer.onInspectedUrlChanged).toHaveBeenCalledTimes(1);
      });

      describe('batches of a new document', () => {
        const inspected = () => (global as any).chrome.devtools.inspectedWindow;
        let calls: string[];
        const send = (name: string, documentId: string) =>
          ChromeTest.triggerRuntimeMessage(
            { type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'navigation', seq: 1, t: 0, payload: name }] } },
            { tab: { id: 42 }, frameId: 0, documentId }
          );
        beforeEach(() => {
          inspected().tabId = 42;
          calls = [];
          consumer.onInspectedPageNavigated = mock(() => void calls.push('page'));
          consumer.onHookEvents = mock((events: any[]) => void calls.push(events[0].payload));
        });
        afterEach(() => {
          delete inspected().tabId;
        });

        it('reach the consumer after the page change, which is told once', () => {
          send('old', 'A');
          origin = 1733480099999.25;
          send('start', 'B');
          ChromeTest.triggerNavigated();
          send('end', 'B');
          expect(calls).toEqual(['old', 'page', 'start', 'end']);
        });

        it('tell a page change that is the first to send events', () => {
          origin = 1733480099999.25;
          send('start', 'B');
          expect(calls).toEqual(['page', 'start']);
        });

        it('wait in order for the check, one per document', () => {
          const answers: Array<() => void> = [];
          ChromeTest.setEvalImplementation((_expression: string, callback: Function) => void answers.push(() => callback(1733480099999.25)));
          send('start', 'B');
          send('end', 'B');
          expect(calls).toEqual([]);
          expect(answers).toHaveLength(1);
          answers[0]();
          expect(calls).toEqual(['page', 'start', 'end']);
        });

        it('are passed on when the page does not answer, and the report of Chrome still counts', () => {
          origin = undefined;
          send('start', 'B');
          expect(calls).toEqual(['start']);
          origin = 1733480099999.25;
          ChromeTest.triggerNavigated();
          expect(calls).toEqual(['start', 'page']);
        });
      });

      it('an unreadable timeOrigin is a page change', () => {
        origin = undefined;
        ChromeTest.triggerNavigated();
        ChromeTest.triggerNavigated();
        expect(consumer.onInspectedPageNavigated).toHaveBeenCalledTimes(2);
        expect(consumer.onInspectedUrlChanged).not.toHaveBeenCalled();
      });
    });

    it('navigation ends the pull loop and tells the consumer', async () => {
      consumer.onPickerInterrupted = mock();
      replyStart({ started: true, streaming: false });
      await host.startPicker();
      ChromeTest.triggerNavigated();
      jest.advanceTimersByTime(1000);
      await flush();
      expect(pulls()).toBe(0);
      expect(consumer.onPickerInterrupted).toHaveBeenCalledTimes(1);
    });

    it('a hidden surface pauses the pull loop and resumes it when shown', async () => {
      replyStart({ started: true, streaming: false });
      await host.startPicker();
      host.setActive(false);
      jest.advanceTimersByTime(1000);
      await flush();
      expect(pulls()).toBe(0);
      host.setActive(true);
      jest.advanceTimersByTime(250);
      await flush();
      expect(pulls()).toBe(1);
    });

    it('highlight passes the request through JSON.stringify', () => {
      host.highlight('aui-3');
      host.highlight(null);
      expect(codes()).toEqual(expect.arrayContaining([
        expect.stringContaining('hook.highlight({"componentId":"aui-3"})'),
        expect.stringContaining('hook.highlight({"componentId":null})'),
      ]));
    });

    it('highlightValue passes the value id, or null to clear', () => {
      host.highlightValue(12);
      host.highlightValue(null);
      expect(codes()).toEqual(expect.arrayContaining([
        expect.stringContaining('hook.highlightValue(12)'),
        expect.stringContaining('hook.highlightValue(null)'),
      ]));
    });

    describe('pushed picked events', () => {
      const chromeMock = () => (global as any).chrome;
      const batch = { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'picked', seq: 1, t: 0, payload: { componentId: 'aui-7' } }] };
      beforeEach(() => {
        chromeMock().devtools.inspectedWindow.tabId = 42;
      });
      afterEach(() => {
        delete chromeMock().devtools.inspectedWindow.tabId;
      });

      it('routes a picked event from the inspected tab to onComponentPicked once', () => {
        ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch }, { tab: { id: 42 }, frameId: 0 });
        expect(consumer.onComponentPicked.mock.calls).toEqual([['aui-7', false]]);
      });

      it('hands Shift only to the surface that started the picker, and only once', async () => {
        replyStart({ started: true, streaming: true });
        const shifted = { ...batch, events: [{ ...batch.events[0], payload: { componentId: 'aui-7', shift: true } }] };
        const send = () => ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: shifted }, { tab: { id: 42 }, frameId: 0 });
        send();
        await host.startPicker();
        send();
        send();
        expect(consumer.onComponentPicked.mock.calls).toEqual([['aui-7', false], ['aui-7', true], ['aui-7', false]]);
      });

      it('a picker-cancelled event ends picking and tells the consumer once', async () => {
        consumer.onPickerCancelled = mock();
        replyStart({ started: true, streaming: true });
        await host.startPicker();
        const cancelled = { ...batch, events: [{ kind: 'picker-cancelled', seq: 2, t: 0, payload: {} }] };
        ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: cancelled }, { tab: { id: 42 }, frameId: 0 });
        ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: cancelled }, { tab: { id: 42 }, frameId: 0 });
        expect(consumer.onPickerCancelled).toHaveBeenCalledTimes(1);
        expect(consumer.onComponentPicked).not.toHaveBeenCalled();
      });

      it('ignores a picked event from another tab', () => {
        ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch }, { tab: { id: 7 }, frameId: 0 });
        expect(consumer.onComponentPicked).not.toHaveBeenCalled();
      });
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

    describe('on an Aurelia 2 controller tree', () => {
      const w = window as any;
      const node = (componentId: string, name: string, extra: object = {}, children: object[] = []) =>
        ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children, ...extra });

      afterEach(() => delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__);

      it('finds containerless and shadow-DOM components the DOM scan misses', async () => {
        w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = {
          getComponentTreeV2: () => ({
            version: 2,
            generatedAt: 0,
            apps: [node('aui-1', 'app', {}, [
              node('aui-2', 'plain-note', { containerless: true }),
              node('aui-3', 'shadow-host', {}, [node('aui-4', 'shadow-child', { inShadowRoot: true })]),
              node('aui-5', 'if', { kind: 'template-controller' }),
            ])],
          }),
          getComponentTree: () => [],
        };
        ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));

        expect(await host.searchComponents('plain')).toEqual([
          { key: 'aui-2', name: 'plain-note', type: 'custom-element', containerless: true, inShadowRoot: false },
        ]);
        expect((await host.searchComponents('Child')).map((r) => [r.key, r.inShadowRoot])).toEqual([['aui-4', true]]);
        expect((await host.searchComponents('if'))[0].type).toBe('custom-attribute');
      });

      it('Elements pane uses the same matcher: class names and the written tag, first 20 in tree order', async () => {
        const many = Array.from({ length: 25 }, (_, i) => node(`aui-m${i}`, 'user-card'));
        w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = {
          getComponentTreeV2: () => ({
            version: 2,
            generatedAt: 0,
            apps: [node('aui-1', 'app', {}, [node('aui-2', 'user-card', { tag: 'person-card' }), node('aui-3', 'counter-badge'), ...many])],
          }),
          getComponentTree: () => [],
        };
        ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));

        expect((await host.searchComponents('PersonCard')).map((r) => r.key)).toEqual(['aui-2']);
        expect((await host.searchComponents('counterBadge')).map((r) => r.key)).toEqual(['aui-3']);
        const users = await host.searchComponents('UserCard');
        expect(users.map((r) => r.key)).toEqual(['aui-2', ...many.slice(0, 19).map((n) => n.componentId)]);
      });

      it('searches an Aurelia 1 page from the same tree read, without a full extraction', async () => {
        const getComponentTree = mock(() => []);
        w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = {
          getComponentTreeV2: () => ({ version: 1, generatedAt: 0, apps: [node('aui-1', 'app', {}, [node('aui-9', 'user-card')])] }),
          getComponentTree,
        };
        const expressions: string[] = [];
        ChromeTest.setEvalImplementation((expression, callback) => (expressions.push(expression), callback((0, eval)(expression))));

        expect((await host.searchComponents('user')).map((r) => [r.key, r.name])).toEqual([['aui-9', 'user-card']]);
        expect(getComponentTree).not.toHaveBeenCalled();
        expect(expressions.some((e) => e.includes('getComponentTree('))).toBe(false);
      });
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
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls.at(-1)[0];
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

    it('drops the answer of an earlier choice that arrives after a later one', () => {
      const callbacks: Array<(result: unknown) => void> = [];
      ChromeTest.setEvalImplementation((_expression, callback) => callbacks.push(callback));
      host.selectComponentByKey('aui-1');
      host.selectComponentByKey('aui-2');
      callbacks[1]({ customElementInfo: { name: 'second', key: 'aui-2' }, customAttributesInfo: [] });
      callbacks[0]({ customElementInfo: { name: 'first', key: 'aui-1' }, customAttributesInfo: [] });
      expect(consumer.onElementPicked).toHaveBeenCalledTimes(1);
      expect(consumer.onElementPicked.mock.calls[0][0].customElementInfo.key).toBe('aui-2');
    });

    it('records the console reference in the page for every choice, even one the inspector drops', () => {
      const w = window as any;
      const recorded: string[] = [];
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = {
        getComponentByKey: (key: string) => ({ name: key, instanceId: key }),
        selectConsoleReference: (id: string) => recorded.push(id),
      };
      const pending: Array<() => void> = [];
      ChromeTest.setEvalImplementation((expression, callback) => {
        const result = (0, eval)(expression);
        pending.push(() => callback(result));
      });

      try {
        host.selectComponentByKey('aui-1');
        host.selectComponentByKey('aui-2');
        pending[1]();
        pending[0]();
        expect(recorded).toEqual(['aui-1', 'aui-2']);
        expect(consumer.onElementPicked).toHaveBeenCalledTimes(1);
        expect(consumer.onElementPicked.mock.calls[0][0].customElementInfo.instanceId).toBe('aui-2');
      } finally {
        delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      }
    });

    it('keeps an explicit selection made before the initial Elements selection runs', () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      host.selectComponentByKey('aui-1');
      const evalMock = (global as any).chrome.devtools.inspectedWindow.eval;
      const before = evalMock.mock.calls.length;

      jest.advanceTimersByTime(500);

      expect(evalMock.mock.calls.length).toBe(before);
    });

    it('includes the custom attributes on the selected element host', () => {
      const w = window as any;
      const card = { name: 'counter-card', instanceId: 'aui-1' };
      const highlight = { name: 'highlight', instanceId: 'aui-2' };
      const el = document.createElement('counter-card');
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = {
        getComponentByKey: (key: string) => (key === 'aui-1' ? card : null),
        getComponentHost: (key: string) => (key === 'aui-1' ? el : null),
        getCustomElementInfo: (node: Element) => (node === el ? { customElementInfo: card, customAttributesInfo: [highlight] } : undefined),
      };
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));

      try {
        host.selectComponentByKey('aui-1');
        expect(consumer.onElementPicked).toHaveBeenCalledWith({ customElementInfo: card, customAttributesInfo: [highlight] });
      } finally {
        delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      }
    });
  });

  describe('a late read never rolls back a push', () => {
    const info = (counter: number) => ({ customElementInfo: { name: 'app', key: 'aui-1', instanceId: 'aui-1', properties: [{ name: 'counter', value: counter }] }, customAttributesInfo: [] });
    const push = (componentId: string) => ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, events: [{ kind: 'property-changed', seq: 1, t: 0, payload: { componentId, propertyName: 'counter', newValue: 1 } }], dropped: 0 } }, { tab: { id: 42 }, frameId: 0 });
    let callbacks: Array<(result: unknown) => void>;

    beforeEach(() => {
      (global as any).chrome.devtools.inspectedWindow.tabId = 42;
      consumer.onHookEvents = mock();
      host.attach(consumer);
      callbacks = [];
      ChromeTest.setEvalImplementation((_expression, callback) => callbacks.push(callback));
    });

    afterEach(() => {
      delete (global as any).chrome.devtools.inspectedWindow.tabId;
    });

    it('Selection read overtaken: reads once more and shows the second answer', async () => {
      const found = host.selectComponentByKey('aui-1');
      push('aui-1');
      callbacks[0](info(0));
      expect(callbacks).toHaveLength(2);
      push('aui-1');
      callbacks[1](info(1));
      expect(await found).toBe(true);
      expect(callbacks).toHaveLength(2);
      expect(consumer.onElementPicked.mock.calls.map(([picked]: any) => picked.customElementInfo.properties[0].value)).toEqual([1]);
    });

    it('Other component: a push of aui-2 leaves the read of aui-1 alone', async () => {
      const found = host.selectComponentByKey('aui-1');
      push('aui-2');
      callbacks[0](info(0));
      expect(await found).toBe(true);
      expect(callbacks).toHaveLength(1);
      expect(consumer.onElementPicked).toHaveBeenCalledTimes(1);
    });
  });

  describe('selectComponentByKey on a miss', () => {
    beforeEach(() => {
      host.attach(consumer);
    });

    it('answers not found without reading the whole page', () => {
      const w = window as any;
      const hook = { getComponentByKey: mock(() => null), getComponentTree: mock(() => []) };
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = hook;
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      try {
        host.selectComponentByKey('aui-404');
        expect(hook.getComponentByKey).toHaveBeenCalledWith('aui-404');
        expect(hook.getComponentTree).not.toHaveBeenCalled();
        expect(consumer.onElementPicked).not.toHaveBeenCalled();
      } finally {
        delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      }
    });
  });

  describe('source navigation', () => {
    const code = () => String((global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0]);

    it('scrolls a component into view through the hook', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.scrollIntoView('aui-4')).toBe(true);
      expect(code()).toContain('scrollComponentIntoView');
      expect(code()).toContain('"aui-4"');
    });

    it('reveals only an own host element by id through getHostElement and inspect, in the frame of the key', async () => {
      ChromeTest.setEvalToReturn([{ result: true }, { result: false }]);
      expect(await host.revealHostElement('aui-4')).toBe(true);
      expect(code()).toContain('getHostElement("aui-4")');
      expect(code()).toContain('inspect(');
      expect(await host.revealHostElement('aui-5')).toBe(false);
    });

    it('reveals by id through getComponentHost and inspect', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.revealInElements('aui-4')).toBe(true);
      expect(code()).toContain('getComponentHost("aui-4")');
      expect(code()).toContain('inspect(');
      expect(code()).not.toContain('findElementByComponentInfo');
    });

    it('reveals an element value through getValueNode and inspect', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.revealValue(12)).toBe(true);
      expect(code()).toContain('getValueNode(12)');
      expect(code()).toContain('inspect(');
      ChromeTest.setEvalToReturn([{ result: false }]);
      expect(await host.revealValue(12)).toBe(false);
    });

    it('reveals the nearest connected ancestor through getConnectedAncestor and inspect', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.revealConnectedAncestor('aui-4')).toBe(true);
      expect(code()).toContain('getConnectedAncestor("aui-4")');
      expect(code()).toContain('inspect(');
      ChromeTest.setEvalToReturn([{ result: false }]);
      expect(await host.revealConnectedAncestor('aui-4')).toBe(false);
    });

    it('opens the class by id through getComponentType and inspect', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openInSources('aui-4')).toBe(true);
      expect(code()).toContain('getComponentType("aui-4")');
      expect(code()).toContain('inspect(');
    });

    it('opens a route source through getRouteSource with JSON arguments only', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openRouteSource('//users/:id', 0)).toBe(true);
      expect(code()).toContain('getRouteSource("//users/:id", 0)');
      expect(code()).toContain('inspect(');
    });

    it('passes no target for the route component and quotes a hostile id', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      await host.openRouteSource('"); alert(1); ("');
      expect(code()).toContain(`getRouteSource(${JSON.stringify('"); alert(1); ("')}, undefined)`);
    });

    it('passes a route source { error } through', async () => {
      ChromeTest.setEvalToReturn([{ result: { error: 'Component is not loaded yet' } }]);
      expect(await host.openRouteSource('//reports', 'fallback')).toEqual({ error: 'Component is not loaded yet' });
      expect(code()).toContain('getRouteSource("//reports", "fallback")');
    });

    it.each([
      ['false', { result: false }, false],
      ['a hook error', { result: { error: 'boom' } }, { error: 'boom' }],
      ['an eval exception', { exception: { isException: true, value: 'ReferenceError: inspect' } }, { error: 'ReferenceError: inspect' }],
      ['no result', { result: undefined }, false],
    ])('maps %s to a SourceNavResult', async (_label, reply, expected) => {
      ChromeTest.setEvalToReturn([reply as any]);
      expect(await host.revealInElements('aui-4')).toEqual(expected);
    });

    it('has no findElementByComponentInfo path left', async () => {
      const { readFileSync } = await import('node:fs');
      const source = readFileSync(require.resolve('@/sidebar/sidebar-debug-host'), 'utf8');
      expect(source).not.toContain('findElementByComponentInfo');
      expect(source).not.toContain('__AURELIA_DEVTOOLS_PICKED_COMPONENT__');
    });
  });

  describe('package versions', () => {
    const devtools = () => (global as any).chrome.devtools;
    const CDN = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs';
    const BETA = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-beta.25/dist/native-modules/index.mjs';
    const MAPPED = 'http://localhost:5173/node_modules/.pnpm/@aurelia+i18n@2.0.0-rc.2/node_modules/@aurelia/i18n/dist/esm/index.mjs';
    const WEBPACK = 'webpack:///node_modules/.pnpm/@aurelia+kernel@2.0.0/node_modules/@aurelia/kernel/dist/esm/index.mjs';
    const IFRAME = 'http://localhost:4174/frame.html';
    let resources: Array<{ url: string; type: string; getContent: ReturnType<typeof mock> }>;
    let getResources: ReturnType<typeof mock>;
    let frameScripts: Record<string, string[]>;
    let frameApps: Record<string, Array<{ version: 1 | 2 }>>;
    const VITE = 'http://localhost:5199';
    const CLIENT = `${VITE}/@vite/client`;
    const dep = (file: string) => `${VITE}/node_modules/.vite/deps/${file}.js?v=1a2b3c4d`;
    const packageJson = (name: string) => `${VITE}/node_modules/${name}/package.json`;
    const realFetch = globalThis.fetch;
    let fetched: ReturnType<typeof mock>;
    const vitePage = (...scripts: string[]) => {
      resources = [res(`${VITE}/`, 'document'), ...[CLIENT, ...scripts].map((url) => res(url, 'script'))];
      frameScripts = { top: [CLIENT, ...scripts] };
    };
    const res = (url: string, type: string) => ({ url, type, getContent: mock() });

    beforeEach(() => {
      resources = [
        res('https://unpkg.com/aurelia@1.0.0/', 'document'),
        res('https://unpkg.com/@aurelia/kernel@2.0.0/x.css', 'stylesheet'),
        res(CDN, 'script'),
        res(MAPPED, 'sm-script'),
      ];
      frameScripts = { top: [CDN] };
      frameApps = { top: [{ version: 2 }] };
      fetched = mock(async (url: string) => {
        const name = /node_modules\/(.+)\/package\.json$/.exec(url)?.[1];
        return name && name !== '@aurelia/runtime-html' ? Response.json({ name, version: '2.0.0-rc.2' }) : new Response('<html>', { headers: { 'Content-Type': 'text/html' } });
      });
      globalThis.fetch = fetched as unknown as typeof fetch;
      getResources = mock((cb: (list: unknown[]) => void) => cb(resources));
      devtools().inspectedWindow.getResources = getResources;
      ChromeTest.setEvalImplementation(((expression: string, a?: unknown, b?: unknown) => {
        const callback = (typeof a === 'function' ? a : b) as Function;
        const frame = typeof a === 'object' && a ? (a as { frameURL: string }).frameURL : 'top';
        if (expression.includes('getEntriesByName')) {
          const asked: string[] = JSON.parse(expression.slice(expression.indexOf('['), expression.indexOf(']') + 1));
          return callback(asked.filter((url) => frameScripts[frame]?.includes(url)));
        }
        if (expression === 'location.origin') return callback(frame === 'top' ? VITE : new URL(frame).origin);
        if (expression.includes('hook.getApps')) return callback(frameApps[frame] ?? []);
        callback(expression === 'performance.timeOrigin' ? undefined : null);
      }) as any);
    });

    afterEach(() => {
      globalThis.fetch = realFetch;
      delete devtools().inspectedWindow.getResources;
    });

    const asked = () => fetched.mock.calls.map(([url]) => url as string);

    it('asks a Vite dev server for the installed versions, once per document', async () => {
      host.attach(consumer);
      vitePage(dep('aurelia_development'), dep('@aurelia_router_development'));
      const installed = (name: string) => ({ version: '2.0.0-rc.2', url: packageJson(name), installed: true as const });
      expect(await host.getPackageVersions()).toEqual({ aurelia: installed('aurelia'), '@aurelia/router': installed('@aurelia/router') });
      vitePage(dep('aurelia_development'), dep('@aurelia_router_development'), dep('@aurelia_dialog'));
      expect(Object.keys(await host.getPackageVersions())).toContain('@aurelia/dialog');
      expect(asked()).toEqual([packageJson('aurelia'), packageJson('@aurelia/router'), packageJson('@aurelia/dialog')]);
      ChromeTest.triggerNavigated();
      await host.getPackageVersions();
      expect(asked()).toHaveLength(6);
    });

    it('still finds them after a reload, when DevTools lists the same URLs as source-mapped scripts', async () => {
      vitePage(dep('aurelia_development'), dep('@aurelia_router_development'));
      resources = (resources as Array<{ url: string; type: string }>).map(({ url, type }) => res(url, type === 'script' ? 'sm-script' : type));
      expect(Object.keys(await host.getPackageVersions())).toEqual(['aurelia', '@aurelia/router']);
    });

    it('takes a missing package as unknown and does not ask again', async () => {
      vitePage();
      expect(Object.keys(await host.getPackageVersions())).toEqual(['aurelia']);
      await host.getPackageVersions();
      expect(asked()).toEqual([packageJson('@aurelia/runtime-html'), packageJson('aurelia')]);
    });

    it('finds the deps the resource timing buffer of the page no longer holds', async () => {
      vitePage(dep('aurelia'), dep('@aurelia_state'));
      frameScripts = { top: [CLIENT] };
      expect(Object.keys(await host.getPackageVersions())).toEqual(['aurelia', '@aurelia/state']);
    });

    it('asks no server on a page without Vite, with two apps, or without an app', async () => {
      await host.getPackageVersions();
      vitePage(dep('aurelia'));
      frameApps = { top: [{ version: 2 }, { version: 2 }] };
      expect(await host.getPackageVersions()).toEqual({});
      frameApps = { top: [] };
      expect(await host.getPackageVersions()).toEqual({});
      expect(asked()).toEqual([]);
    });

    it('asks no server of another origin', async () => {
      const other = 'http://localhost:5200/@vite/client';
      resources = [res(`${VITE}/`, 'document'), res(other, 'script')];
      frameScripts = { top: [other] };
      expect(await host.getPackageVersions()).toEqual({});
      expect(asked()).toEqual([]);
    });

    it('asks for the frame that loaded the Vite client only', async () => {
      const child = `${VITE}/child.html`;
      resources = [res(`${VITE}/`, 'document'), res(child, 'document'), res(CLIENT, 'script'), res(dep('aurelia'), 'script')];
      frameScripts = { top: [], [child]: [CLIENT, dep('aurelia')] };
      frameApps = { top: [{ version: 2 }], [child]: [{ version: 2 }] };
      expect(await host.getPackageVersions()).toEqual({});
      expect(asked()).toEqual([]);
      host.selectedFrame = child;
      expect(Object.keys(await host.getPackageVersions())).toEqual(['aurelia']);
    });

    it('says where the Vite dev server of the frame answers', async () => {
      expect(await host.viteBase()).toBeNull();
      vitePage(dep('aurelia'));
      expect(await host.viteBase()).toBe(`${VITE}/`);
      const below = `${VITE}/shop/app/@vite/client`;
      resources = [res(`${VITE}/`, 'document'), res(below, 'sm-script')];
      frameScripts = { top: [below] };
      expect(await host.viteBase()).toBe(`${VITE}/shop/app/`);
      const child = `${VITE}/child.html`;
      frameScripts = { top: [], [child]: [below] };
      expect(await host.viteBase()).toBeNull();
      host.selectedFrame = child;
      expect(await host.viteBase()).toBe(`${VITE}/shop/app/`);
      expect(asked()).toEqual([]);
    });

    it('takes a build, a pre-bundled file alone and the client of another origin as no Vite page', async () => {
      const other = 'http://localhost:5200/@vite/client';
      for (const url of [`${VITE}/assets/index-a1b2.js`, dep('aurelia'), other]) {
        resources = [res(`${VITE}/`, 'document'), res(url, 'script')];
        frameScripts = { top: [url] };
        expect(await host.viteBase()).toBeNull();
      }
    });

    it('sends a file to the server only for the Vite entry', async () => {
      vitePage();
      fetched.mockImplementation(async () => new Response(''));
      const choice = { path: 'src/a.ts', absolute: 'src/a.ts' };
      expect(await host.openFileInEditor(choice, { root: '', preset: 'vite', template: '' })).toEqual({ ok: true, message: 'Sent a.ts:1 to the dev server. Nothing opened? Settings > Editor' });
      expect(asked()).toEqual([`${VITE}/__open-in-editor?file=src%2Fa.ts%3A1%3A1`]);
      expect(await host.openInEditor({ kind: 'template', file: { relative: 'src/a.html' } }, { root: '', preset: 'vite', template: '' })).toMatchObject({ ok: true });
      expect(asked()[1]).toBe(`${VITE}/__open-in-editor?file=src%2Fa.html%3A1%3A1`);
      vitePage();
      frameScripts = { top: [] };
      expect(await host.openFileInEditor(choice, { root: '', preset: 'vite', template: '' })).toMatchObject({ ok: false });
      expect(asked()).toHaveLength(2);
    });

    it('reads script and source-mapped URLs only, never their content', async () => {
      expect(await host.getPackageVersions()).toEqual({ aurelia: { version: '2.0.0-rc.2', url: CDN }, '@aurelia/i18n': { version: '2.0.0-rc.2', url: MAPPED } });
      expect(resources.every((resource) => resource.getContent.mock.calls.length === 0)).toBe(true);
    });

    it('proves a CDN copy only for the frame that loaded it', async () => {
      resources = [res('http://localhost:4173/', 'document'), res(IFRAME, 'document'), res('http://localhost:4173/assets/index-4f2a.js', 'script'), res(BETA, 'script')];
      frameScripts = { top: ['http://localhost:4173/assets/index-4f2a.js'], [IFRAME]: [BETA] };
      frameApps = { top: [{ version: 2 }], [IFRAME]: [{ version: 2 }] };
      expect(await host.getPackageVersions()).toEqual({});
      host.selectedFrame = IFRAME;
      expect(await host.getPackageVersions()).toEqual({ aurelia: { version: '2.0.0-beta.25', url: BETA } });
    });

    it('asks the frame only about URLs that name a package', async () => {
      resources.push(res('http://localhost:4173/assets/index-4f2a.js', 'script'));
      await host.getPackageVersions();
      const asked = devtools().inspectedWindow.eval.mock.calls.map((call: unknown[]) => call[0] as string).filter((code: string) => code.includes('getEntriesByName'));
      expect(asked.length).toBe(1);
      expect(asked[0]).toContain(CDN);
      expect(asked[0]).not.toContain('index-4f2a');
    });

    it('shows no exact version when the frame holds two apps of that major', async () => {
      frameApps = { top: [{ version: 2 }, { version: 2 }] };
      expect(await host.getPackageVersions()).toEqual({});
    });

    it('keeps the Aurelia 1 packages when only the Aurelia 2 major has two apps', async () => {
      const V1 = 'https://unpkg.com/aurelia-framework@1.4.1/dist/amd/aurelia-framework.js';
      resources.push(res(V1, 'script'));
      frameScripts = { top: [CDN, V1] };
      frameApps = { top: [{ version: 2 }, { version: 2 }, { version: 1 }] };
      expect(await host.getPackageVersions()).toEqual({ 'aurelia-framework': { version: '1.4.1', url: V1 } });
    });

    it('drops source-mapped URLs when the page has more than one document', async () => {
      resources = [res('http://localhost:4173/', 'document'), res(IFRAME, 'document'), res(WEBPACK, 'sm-script')];
      expect(await host.getPackageVersions()).toEqual({});
    });

    it('drops source-mapped URLs while a frame is selected', async () => {
      resources = [res('http://localhost:4173/', 'document'), res(WEBPACK, 'sm-script')];
      frameApps = { top: [{ version: 2 }], [IFRAME]: [{ version: 2 }] };
      expect(Object.keys(await host.getPackageVersions())).toEqual(['@aurelia/kernel']);
      host.selectedFrame = IFRAME;
      expect(await host.getPackageVersions()).toEqual({});
    });

    it('keeps a found answer until the page changes', async () => {
      host.attach(consumer);
      await host.getPackageVersions();
      await host.getPackageVersions();
      expect(getResources).toHaveBeenCalledTimes(1);
      ChromeTest.triggerNavigated();
      resources = [];
      expect(await host.getPackageVersions()).toEqual({});
      expect(getResources).toHaveBeenCalledTimes(2);
    });

    it('reads again while nothing is proven, since source maps load later', async () => {
      resources = [res('https://example.com/assets/index-4f2a.js', 'script')];
      expect(await host.getPackageVersions()).toEqual({});
      resources.push(res(CDN, 'script'));
      expect(Object.keys(await host.getPackageVersions())).toEqual(['aurelia']);
    });

    it('answers empty without the resource API', async () => {
      delete devtools().inspectedWindow.getResources;
      expect(await host.getPackageVersions()).toEqual({});
    });
  });

  describe('open in editor', () => {
    const B ='http://app.test/assets/index.js';
    const MAP = JSON.stringify({ version: 3, sources: ['../src/components/user-card.ts', '../src/pages/user-card.ts'], mappings: 'AAAA;EAWE' });
    const BUNDLE = 'var a=1;\n  class UserCard { x = 1 }\n//# sourceMappingURL=index.js.map';
    const JETBRAINS = { root: 'C:\\dev\\app', preset: 'jetbrains', template: '' } as const;
    const SITE = { kind: 'site', site: { url: B, line: 2, column: 3 } } as const;
    const devtools = () => (global as any).chrome.devtools;
    const mapFetches = () => fetchMock.mock.calls.filter(([url]) => url === `${B}.map`).length;
    let fetchMock: ReturnType<typeof mock>;
    let writeText: ReturnType<typeof mock>;
    const realFetch = globalThis.fetch;
    const realOpen = window.open;

    beforeEach(() => {
      devtools().inspectedWindow.getResources = mock((cb: (resources: unknown[]) => void) => cb([
        { url: 'http://app.test/', type: 'document', getContent: mock((done: (content: string) => void) => done('<html><script>var inline;</script></html>')) },
        { url: B, type: 'script', getContent: mock((done: (content: string) => void) => done(BUNDLE)) },
      ]));
      fetchMock = mock(async (url: string) => new Response(url === `${B}.map` ? MAP : ''));
      globalThis.fetch = fetchMock as any;
      writeText = mock(async () => undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    });

    afterEach(() => {
      delete devtools().inspectedWindow.getResources;
      globalThis.fetch = realFetch;
      window.open = realOpen;
    });

    it('reads the class text by id, maps it and requests the JetBrains url', async () => {
      ChromeTest.setEvalToReturn([{ result: { text: 'class UserCard { x = 1 }' } }]);
      const result = await host.openInEditor({ kind: 'component', id: 'aui-4', componentName: 'user-card' }, JETBRAINS);
      expect(result).toEqual({ ok: true, message: 'Opened src/components/user-card.ts:12 in your JetBrains IDE' });
      const code = String(devtools().inspectedWindow.eval.mock.calls[0][0]);
      expect(code).toContain('getComponentType("aui-4")');
      expect(code).not.toContain('inspect(');
      expect(fetchMock).toHaveBeenCalledWith('http://localhost:63342/api/file/C:/dev/app/src/components/user-card.ts:12:3', expect.objectContaining({ referrerPolicy: 'no-referrer', credentials: 'omit' }));
    });

    it('finds the component around a template controller or a framework element, and none for a component itself', async () => {
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      const node = (componentId: string, kind: string, name: string, children: unknown[] = []) => ({ componentId, kind, name, children });
      const getComponentTreeV2 = mock((): unknown => ({
        apps: [node('aui-1', 'custom-element', 'app', [
          node('aui-2', 'template-controller', 'if', [node('aui-3', 'template-controller', 'repeat', [node('aui-4', 'custom-element', 'user-card')])]),
          node('aui-5', 'custom-element', 'frame-box', [node('aui-6', 'custom-element', 'au-slot', [node('aui-7', 'template-controller', 'if')])]),
          node('aui-8', 'custom-attribute', 'tooltip'),
        ])],
      }));
      (globalThis as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getComponentTreeV2 };
      try {
        const app = { id: 'aui-1', name: 'app' };
        const frameBox = { id: 'aui-5', name: 'frame-box' };
        const found: Record<string, unknown> = {};
        for (const id of ['aui-1', 'aui-2', 'aui-3', 'aui-4', 'aui-6', 'aui-7', 'aui-8', 'aui-9']) found[id] = await host.componentAround(id);
        expect(found).toEqual({ 'aui-1': null, 'aui-2': app, 'aui-3': app, 'aui-4': null, 'aui-6': frameBox, 'aui-7': frameBox, 'aui-8': null, 'aui-9': null });
        getComponentTreeV2.mockReturnValue({ error: 'boom' });
        expect(await host.componentAround('aui-2')).toBeNull();
      } finally {
        delete (globalThis as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      }
    });

    it('maps a stack site without asking the page', async () => {
      expect((await host.openInEditor(SITE, JETBRAINS)).ok).toBe(true);
      expect(devtools().inspectedWindow.eval).not.toHaveBeenCalled();
    });

    const TEMPLATE_URL = 'http://app.test/src/components/user-card.html';
    const COMPILED = [
      "import { CustomElement } from '@aurelia/runtime-html';",
      'export const name = "user-card";',
      'export const template = "<div class=\\"user-card\\"></div>";',
      'export function register(c) { CustomElement.define({ name, template }); }',
    ].join('\n');
    const withTemplateResource = (content: string | null, served: string | null = null) => {
      const withTemplate = JSON.stringify({ version: 3, sources: ['../src/components/user-card.ts', '../src/components/user-card.html'], mappings: 'AAAA;EAWE' });
      fetchMock.mockImplementation(async (url: string) => new Response(url === `${B}.map` ? withTemplate : ''));
      devtools().inspectedWindow.getResources = mock((cb: (resources: unknown[]) => void) => cb([
        { url: B, type: 'script', getContent: mock((done: (content: string) => void) => done(BUNDLE)) },
        ...(served === null ? [] : [{ url: TEMPLATE_URL, type: 'script', getContent: mock((done: (content: string) => void) => done(served)) }]),
        ...(content === null ? [] : [{ url: TEMPLATE_URL, type: 'sm-script', getContent: mock((done: (content: string) => void) => done(content)) }]),
      ]));
      ChromeTest.setEvalToReturn([{ result: { text: 'class UserCard { x = 1 }' } }]);
    };

    it('finds the template next to the located class file, with a Sources url when DevTools has its HTML', async () => {
      withTemplateResource('<div class="user-card">\n  ${name}\n</div>\n');
      expect(await host.findTemplate('aui-4', 'user-card')).toEqual({ file: { relative: 'src/components/user-card.html' }, url: TEMPLATE_URL, line: 1, column: 1 });
      expect(String(devtools().inspectedWindow.eval.mock.calls[0][0])).toContain('getComponentType("aui-4")');
    });

    it('gives the template no Sources url when DevTools has only the compiled module there', async () => {
      withTemplateResource(COMPILED);
      expect(await host.findTemplate('aui-4', 'user-card')).toEqual({ file: { relative: 'src/components/user-card.html' }, line: 1, column: 1 });
    });

    it('gives the template no Sources url when the served script at that url is the compiled module', async () => {
      withTemplateResource('<div class="user-card"></div>', '\nexport default "<div class=\\"user-card\\"></div>";');
      expect(await host.findTemplate('aui-4', 'user-card')).toEqual({ file: { relative: 'src/components/user-card.html' }, line: 1, column: 1 });
    });

    it('gives the template no Sources url when DevTools has nothing at that url', async () => {
      withTemplateResource(null);
      expect(await host.findTemplate('aui-4', 'user-card')).toEqual({ file: { relative: 'src/components/user-card.html' }, line: 1, column: 1 });
    });

    it('finds no template when the maps hold none', async () => {
      ChromeTest.setEvalToReturn([{ result: { text: 'class UserCard { x = 1 }' } }]);
      expect(await host.findTemplate('aui-4', 'user-card')).toBeNull();
    });

    it('opens a template target at line 1 without asking the page', async () => {
      const result = await host.openInEditor({ kind: 'template', file: { relative: 'src/components/user-card.html' } }, JETBRAINS);
      expect(result).toEqual({ ok: true, message: 'Opened src/components/user-card.html:1 in your JetBrains IDE' });
      expect(devtools().inspectedWindow.eval).not.toHaveBeenCalled();
      expect(fetchMock).toHaveBeenCalledWith('http://localhost:63342/api/file/C:/dev/app/src/components/user-card.html:1:1', expect.anything());
    });

    it('says what to show of each creation site, one without a map by its own line', async () => {
      const origins = await host.originsOf([SITE.site, { url: 'http://app.test/plain.js', line: 1, column: 1 }]);
      expect([...origins]).toEqual([
        [`${B}:2:3`, { url: 'http://app.test/src/components/user-card.ts', file: 'user-card.ts', line: 12 }],
        ['http://app.test/plain.js:1:1', { url: 'http://app.test/plain.js', file: 'plain.js', line: 1 }],
      ]);
    });

    describe('open a site in Sources', () => {
      type Status = { isError?: boolean; code?: string } | undefined;
      const ORIGINAL = 'http://app.test/src/components/user-card.ts';
      const FAILED = { isError: true, code: 'E_NOTFOUND' };
      let statuses: Status[];
      let openResource: ReturnType<typeof mock>;
      const opened = () => openResource.mock.calls.map((call) => call.slice(0, 3));

      beforeEach(() => {
        statuses = [];
        openResource = mock((_url: string, _line: number, _column: number, done: (status: Status) => void) => done(statuses.length ? statuses.shift() : { code: 'OK' }));
        devtools().panels.openResource = openResource;
      });

      afterEach(() => {
        delete devtools().panels.openResource;
      });

      it('opens the original file first, on 0-based positions', async () => {
        expect(await host.openSourceSite(SITE.site)).toEqual({ ok: true, message: 'Opened src/components/user-card.ts:12 in Sources' });
        expect(opened()).toEqual([[ORIGINAL, 11, 2]]);
      });

      it('opens a template URL at its first line, and says when DevTools has not loaded it', async () => {
        const url = 'http://app.test/src/components/user-card.html';
        expect(await host.openTemplateInSources(url)).toBe(true);
        statuses = [FAILED];
        expect(await host.openTemplateInSources(url)).toEqual({ error: 'DevTools has not loaded user-card.html. Reload the page with DevTools open and try again.' });
        expect(opened()).toEqual([[url, 0, 0], [url, 0, 0]]);
      });

      it('treats a callback without a status as success', async () => {
        statuses = [undefined];
        expect((await host.openSourceSite(SITE.site)).ok).toBe(true);
        expect(opened()).toHaveLength(1);
      });

      it('falls back to the bundle position when DevTools does not have the original', async () => {
        statuses = [FAILED];
        expect(await host.openSourceSite(SITE.site)).toEqual({ ok: true, message: 'Opened index.js:2 in Sources. This is compiled code: DevTools has not loaded the original file.' });
        expect(opened()).toEqual([[ORIGINAL, 11, 2], [B, 1, 2]]);
      });

      it('opens the bundle and says so when the script has no source map', async () => {
        const site = { url: 'http://app.test/assets/plain.js', line: 3, column: 1 };
        expect(await host.openSourceSite(site)).toEqual({ ok: true, message: 'Opened plain.js:3 in Sources. This is compiled code: the script has no source map.' });
        expect(opened()).toEqual([[site.url, 2, 0]]);
      });

      it('opens the bundle and says so when the named source map cannot be loaded', async () => {
        fetchMock.mockImplementation(async () => new Response('not found', { status: 404 }));
        expect(await host.openSourceSite(SITE.site)).toEqual({ ok: true, message: 'Opened index.js:2 in Sources. This is compiled code: the source map could not be loaded.' });
        expect(opened()).toEqual([[B, 1, 2]]);
      });

      it('reports a failure when the bundle does not open either', async () => {
        statuses = [FAILED, FAILED];
        expect(await host.openSourceSite(SITE.site)).toEqual({ ok: false, message: 'Could not open user-card.ts:12 in Sources. Reload the page with DevTools open and try again.' });
      });

      it('turns a script character position into a line and column, line 1 for an unknown script', async () => {
        const open = spyOn(host, 'openSourceSite').mockResolvedValue({ ok: true, message: 'Opened' });
        const offset = BUNDLE.indexOf('\n') + 3;
        await host.openScriptAt(B, offset);
        await host.openScriptAt('http://app.test/unknown.js', 50);
        expect(open.mock.calls).toEqual([[{ url: B, line: 2, column: 3 }], [{ url: 'http://app.test/unknown.js', line: 1, column: 1 }]]);
      });

      it('reports a failure without DevTools', async () => {
        delete devtools().panels.openResource;
        expect((await host.openSourceSite(SITE.site)).ok).toBe(false);
      });

      it('keeps true and { error } for a site the page returns', async () => {
        ChromeTest.setEvalToReturn([{ result: { site: SITE.site } }]);
        expect(await host.openMessagingSource(0, 'type', 'CounterChanged', 0)).toBe(true);
        expect(opened()[0]).toEqual([ORIGINAL, 11, 2]);
        statuses = [FAILED, FAILED];
        ChromeTest.setEvalToReturn([{ result: { site: SITE.site } }]);
        expect(await host.openMessagingSource(0, 'type', 'CounterChanged', 0)).toEqual({ error: 'Could not open user-card.ts:12 in Sources. Reload the page with DevTools open and try again.' });
      });
    });

    it('follows a site that the page returns for a messaging subscriber', async () => {
      ChromeTest.setEvalToReturn([{ result: { site: { url: B, line: 2, column: 3 } } }]);
      const result = await host.openInEditor({ kind: 'messaging', appIndex: 0, group: 'channels', name: 'counter:changed', index: 1 }, JETBRAINS);
      expect(result.message).toBe('Opened src/components/user-card.ts:12 in your JetBrains IDE');
      expect(String(devtools().inspectedWindow.eval.mock.calls[0][0])).toContain('getMessagingSource(0, "channels", "counter:changed", 1)');
    });

    it('falls back to the component name when the text is not in any script', async () => {
      const built = { result: { text: 'class Built {}' } };
      ChromeTest.setEvalToReturn([built, built, built]);
      const several = await host.openInEditor({ kind: 'component', id: 'aui-1', componentName: 'user-card' }, JETBRAINS);
      expect(several).toEqual({
        ok: false,
        message: 'Several files are named user-card. Pick one:',
        choices: [
          { path: 'src/components/user-card.ts', absolute: 'C:/dev/app/src/components/user-card.ts' },
          { path: 'src/pages/user-card.ts', absolute: 'C:/dev/app/src/pages/user-card.ts' },
        ],
      });
      const none = await host.openInEditor({ kind: 'component', id: 'aui-1', componentName: 'nav-bar' }, JETBRAINS);
      expect(none).toEqual({ ok: false, message: "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build." });
      const nameless = await host.openInEditor({ kind: 'route', routeId: '//x' }, JETBRAINS);
      expect(nameless).toEqual({ ok: false, message: "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build." });
    });

    it('reads a member and a watch callback by id', async () => {
      ChromeTest.setEvalToReturn([{ result: { text: 'class UserCard { x = 1 }' } }]);
      expect((await host.openInEditor({ kind: 'member', id: 'aui-4', member: 'doubled', componentName: 'user-card' }, JETBRAINS)).ok).toBe(true);
      expect(String(devtools().inspectedWindow.eval.mock.calls[0][0])).toContain('getMemberSource("aui-4", "doubled")');
      ChromeTest.setEvalToReturn([{ result: { text: 'class UserCard { x = 1 }' } }]);
      expect((await host.openInEditor({ kind: 'watch', id: 'aui-4', index: 0, componentName: 'user-card' }, JETBRAINS)).ok).toBe(true);
      expect(String(devtools().inspectedWindow.eval.mock.calls.at(-1)[0])).toContain('getWatchSource("aui-4", 0)');
    });

    it('reads a lifecycle hook by id and name without the component name fallback', async () => {
      ChromeTest.setEvalToReturn([{ result: { text: 'class UserCard { x = 1 }' } }]);
      expect((await host.openInEditor({ kind: 'lifecycle', id: 'aui-4', hook: 'binding', componentName: 'user-card' }, JETBRAINS)).ok).toBe(true);
      const code = String(devtools().inspectedWindow.eval.mock.calls[0][0]);
      expect(code).toContain('getLifecycleHookSource("aui-4", "binding")');
      expect(code).not.toContain('inspect(');
      ChromeTest.setEvalToReturn([{ result: { text: 'binding() {}' } }]);
      ChromeTest.setEvalToReturn([{ result: { text: 'class UserCard { x = 1 }' } }]);
      await host.openInEditor({ kind: 'lifecycle', id: 'aui-4', hook: 'loading', classIndex: 0, componentName: 'user-card' }, JETBRAINS);
      expect(String(devtools().inspectedWindow.eval.mock.calls.at(-1)[0])).toContain('getLifecycleHookSource("aui-4", "loading", 0)');
      ChromeTest.setEvalToReturn([{ result: { text: 'binding() {}' } }]);
      expect(await host.openInEditor({ kind: 'lifecycle', id: 'aui-1', hook: 'binding', componentName: 'user-card' }, JETBRAINS)).toEqual({ ok: false, message: "Could not find this code in the page's scripts. Reload the page with DevTools open, or turn on source maps in your build." });
    });

    it('opens a chosen file at line 1 with the usual outcome', async () => {
      fetchMock = mock(async () => new Response(''));
      globalThis.fetch = fetchMock as any;
      expect(await host.openFileInEditor({ path: 'src/pages/user-card.ts', absolute: 'C:/dev/app/src/pages/user-card.ts' }, JETBRAINS)).toEqual({ ok: true, message: 'Opened src/pages/user-card.ts:1 in your JetBrains IDE' });
      expect(fetchMock.mock.calls.some(([url]) => String(url).endsWith('C:/dev/app/src/pages/user-card.ts:1:1'))).toBe(true);
      expect(await host.openFileInEditor({ path: '../x.ts', absolute: 'C:/dev/x.ts' }, JETBRAINS)).toEqual({ ok: false, file: 'x.ts', message: 'The file C:/dev/x.ts is outside the project folder C:\\dev\\app. Check the project root in Settings.' });
    });

    it('opens the single name match at line 1', async () => {
      globalThis.fetch = mock(async () => new Response(JSON.stringify({ version: 3, sources: ['../src/components/user-card.ts'], mappings: 'AAAA' }))) as any;
      ChromeTest.setEvalToReturn([{ result: { text: 'class Built {}' } }]);
      expect(await host.openInEditor({ kind: 'component', id: 'aui-1', componentName: 'user-card' }, JETBRAINS)).toEqual({ ok: true, message: 'Opened src/components/user-card.ts:1 in your JetBrains IDE' });
    });

    it('never builds a url for a file outside the project root', async () => {
      fetchMock = mock(async () => new Response(JSON.stringify({ version: 3, sources: ['webpack:///../../secret.txt'], mappings: 'AAAA;EAWE' })));
      globalThis.fetch = fetchMock as any;
      expect(await host.openInEditor(SITE, JETBRAINS)).toEqual({ ok: false, file: 'secret.txt', message: 'The file ../../secret.txt is outside the project folder C:\\dev\\app. Check the project root in Settings.' });
      expect(fetchMock.mock.calls.some(([url]) => String(url).includes('63342'))).toBe(false);
    });

    it('passes page errors through', async () => {
      ChromeTest.setEvalToReturn([{ result: { error: 'Component is not loaded yet' } }]);
      expect(await host.openInEditor({ kind: 'route', routeId: '//reports' }, JETBRAINS)).toEqual({ ok: false, message: 'Component is not loaded yet' });
    });

    it.each([
      ['vscode', 'VS Code'],
      ['zed', 'Zed'],
    ] as const)('opens %s links through the inspected tab every time, never with window.open', async (preset, name) => {
      const tabs = (global as any).chrome.tabs;
      devtools().inspectedWindow.tabId = 7;
      tabs.update = mock(async () => ({}));
      window.open = mock(() => ({}) as Window);
      const prefs = { ...JETBRAINS, preset };
      expect(await host.openInEditor(SITE, prefs)).toEqual({ ok: true, message: `Sent src/components/user-card.ts:12 to ${name}. If nothing opens, check that ${name} is installed.` });
      expect(await host.openFileInEditor({ path: 'src/b.ts', absolute: 'C:/dev/app/src/b.ts' }, prefs)).toEqual({ ok: true, message: `Sent src/b.ts:1 to ${name}. If nothing opens, check that ${name} is installed.` });
      expect(tabs.update.mock.calls).toEqual([
        [7, { url: `${preset}://file/C:/dev/app/src/components/user-card.ts:12:3` }],
        [7, { url: `${preset}://file/C:/dev/app/src/b.ts:1:1` }],
      ]);
      expect(window.open).not.toHaveBeenCalled();
      delete tabs.update;
      delete devtools().inspectedWindow.tabId;
    });

    it('copies the path when the inspected tab does not take the editor link', async () => {
      const vscode = { ...JETBRAINS, preset: 'vscode' } as const;
      (global as any).chrome.tabs.update = mock(async () => { throw new Error('No tab with id'); });
      expect(await host.openInEditor(SITE, vscode)).toEqual({ ok: false, file: 'user-card.ts', message: 'Your editor did not answer. The path is copied.' });
      delete (global as any).chrome.tabs.update;
      expect(writeText).toHaveBeenCalledWith('C:/dev/app/src/components/user-card.ts:12:3');
    });

    it('copies the path when the editor url request fails', async () => {
      globalThis.fetch = mock(async (url: string) => {
        if (url.endsWith('.map')) return new Response(MAP);
        throw new TypeError('Failed to fetch');
      }) as any;
      expect((await host.openInEditor(SITE, JETBRAINS)).message).toBe('No JetBrains IDE answers on port 63342. Start the IDE, or choose another IDE in Settings. The path is copied.');
    });

    it('drops cached scripts and maps on navigation', async () => {
      host.attach(consumer);
      await host.openInEditor(SITE, JETBRAINS);
      await host.openInEditor({ kind: 'site', site: { url: B, line: 1, column: 1 } }, JETBRAINS);
      expect(mapFetches()).toBe(1);
      ChromeTest.setEvalToReturn([]);
      ChromeTest.triggerNavigated();
      await host.openInEditor(SITE, JETBRAINS);
      expect(mapFetches()).toBe(2);
    });
    describe('workspace root from the dev server', () => {
      const JSON_URL = 'http://localhost:4173/.well-known/appspecific/com.chrome.devtools.json';
      const DEVTOOLS_JSON = JSON.stringify({ workspace: { root: '/home/me/app', uuid: 'x' } });
      const jsonFetches = () => fetchMock.mock.calls.filter(([url]) => String(url).endsWith('com.chrome.devtools.json')).map(([url]) => url);

      beforeEach(() => {
        fetchMock = mock(async (url: string) => new Response(String(url).endsWith('com.chrome.devtools.json') ? DEVTOOLS_JSON : ''));
        globalThis.fetch = fetchMock as any;
      });

      it('reads the folder of a local origin once and again after navigation', async () => {
        host.attach(consumer);
        ChromeTest.setEvalToReturn([{ result: undefined }]);
        expect(await host.detectWorkspaceRoot('http://localhost:4173')).toBe('/home/me/app');
        expect(await host.detectWorkspaceRoot('http://localhost:4173')).toBe('/home/me/app');
        expect(jsonFetches()).toEqual([JSON_URL]);
        ChromeTest.triggerNavigated();
        await host.detectWorkspaceRoot('http://localhost:4173');
        expect(jsonFetches()).toEqual([JSON_URL, JSON_URL]);
      });

      it('never fetches for a remote origin', async () => {
        expect(await host.detectWorkspaceRoot('https://example.com')).toBeNull();
        expect(fetchMock).not.toHaveBeenCalled();
      });

      it('detects nothing when the file is missing or invalid', async () => {
        globalThis.fetch = mock(async () => new Response('nope', { status: 404 })) as any;
        expect(await host.detectWorkspaceRoot('http://127.0.0.1:8080')).toBeNull();
        globalThis.fetch = mock(async () => new Response(JSON.stringify({ workspace: { root: 'C:\\' } }))) as any;
        expect(await host.detectWorkspaceRoot('http://[::1]:3000')).toBeNull();
      });
    });
  });

  describe('evaluate and expand run the page code', () => {
    const w = globalThis as any;
    const runInPage = () => w.chrome.devtools.inspectedWindow.eval.mockImplementation((expr: string, a?: unknown, b?: unknown) => {
      const cb = (typeof a === 'function' ? a : b) as (result: unknown, exception?: unknown) => void;
      let result: unknown;
      try {
        result = (0, eval)(expr);
      } catch (e) {
        return cb(undefined, { isException: true, value: String(e) });
      }
      cb(result);
    });

    beforeEach(runInPage);
    afterEach(() => { delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; });

    it('evaluateExpression: no hook, a throwing hook, an eval exception and a result', async () => {
      expect(await host.evaluateExpression('k', 'this.a')).toEqual({ success: false, error: 'The page did not answer. Reload the page.' });
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { evaluateInComponentContext: () => { throw new Error('boom'); } };
      const thrown = await host.evaluateExpression('k', 'this.a');
      expect(thrown.success).toBe(false);
      expect(thrown.error).toContain('boom');
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { evaluateInComponentContext: (key: string, expression: string) => ({ success: true, value: `${key}:${expression}`, type: 'string' }) };
      expect(await host.evaluateExpression('k', 'this.a')).toEqual({ success: true, value: 'k:this.a', type: 'string' } as any);
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { evaluateInComponentContext: () => ({ success: false, error: 'This component is no longer on the page.' }) };
      expect(await host.evaluateExpression('k', 'this.a')).toEqual({ success: false, error: 'This component is no longer on the page.' });
      ChromeTest.setEvalToReturn([{ result: undefined, exception: { isException: true, value: 'SyntaxError: x' } }]);
      expect(await host.evaluateExpression('k', 'this.a')).toEqual({ success: false, error: 'SyntaxError: x' });
    });

    it('a call made while hook.js installs waits for the install and then runs', async () => {
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_prehook__: 1 };
      const call = host.configureTimeline({ recording: true });
      await Promise.resolve();
      jest.advanceTimersByTime(300);
      Object.assign(w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__, { __au_devtools_installed__: 'b', configureTimeline: (config: object) => ({ ...config, layers: [] }) });
      for (let i = 0; i < 5; i++) {
        jest.advanceTimersByTime(100);
        await Promise.resolve();
      }
      expect(await call).toEqual({ recording: true, layers: [] } as any);
    });

    it('a call to a page without the hook global answers at once', async () => {
      const calls = () => w.chrome.devtools.inspectedWindow.eval.mock.calls.length;
      const before = calls();
      expect(await host.configureTimeline({ recording: true })).toEqual({ error: 'The page did not answer. Reload the page.' });
      expect(calls() - before).toBe(1);
    });

    it('a call during an install that never ends answers after at most 3 s', async () => {
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_prehook__: 1 };
      let answer: unknown;
      void host.configureTimeline({ recording: true }).then((r: unknown) => { answer = r; });
      for (let i = 0; i < 40 && answer === undefined; i++) {
        jest.advanceTimersByTime(100);
        await Promise.resolve();
        await Promise.resolve();
      }
      expect(answer).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it('an installed hook without the method answers at once', async () => {
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_installed__: 'b' };
      expect(await host.configureTimeline({ recording: true })).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it('getExpandedValue: null without a hook or on a throw, else the value', async () => {
      expect(await host.getExpandedValue(3)).toBeNull();
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getExpandedDebugValueForId: () => { throw new Error('boom'); } };
      expect(await host.getExpandedValue(3)).toBeNull();
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getExpandedDebugValueForId: (id: number) => ({ properties: [{ name: 'id', value: id }] }) };
      expect(await host.getExpandedValue(3)).toEqual({ properties: [{ name: 'id', value: 3 }] } as any);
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

  describe('values read after a write', () => {
    beforeEach(() => {
      consumer.onValueWritten = mock();
      host.attach(consumer);
    });

    it('tells the consumer after a successful write by name, by path and of a date', async () => {
      ChromeTest.setEvalToReturn([{ result: { ok: true } }, { result: { ok: true } }, { result: { ok: true } }]);
      await host.setPropertyById('aui-1', 'step', 5);
      await host.setPropertyPath('aui-2', ['users', 0, 'name'], 'Ann');
      await host.setDatePath('aui-3', ['due'], 0);
      expect(consumer.onValueWritten.mock.calls).toEqual([['aui-1'], ['aui-2'], ['aui-3']]);
    });

    it('stays quiet after a failed write', async () => {
      ChromeTest.setEvalToReturn([{ result: { error: 'read-only' } }, { result: null }]);
      await host.setPropertyById('aui-1', 'step', 5);
      await host.setPropertyPath('aui-1', ['step'], 5);
      expect(consumer.onValueWritten).not.toHaveBeenCalled();
    });
  });

  describe('argument encoding', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };

    it.each([
      [Infinity, 'Infinity'],
      [-Infinity, '-Infinity'],
      [NaN, 'NaN'],
      [-0, '-0'],
      [10n, '10n'],
      [42, '42'],
    ])('sends %p as source', async (value, source) => {
      ChromeTest.setEvalToReturn([{ result: { success: true } }]);
      await host.setPropertyById('aui-1', 'x', value);
      expect(lastCode()).toContain(`hook.setPropertyById("aui-1", "x", ${source})`);
    });

    it('still JSON-encodes an object argument', async () => {
      ChromeTest.setEvalToReturn([{ result: { success: true } }]);
      await host.setPropertyById('aui-1', 'x', { n: 1, s: 'a' });
      expect(lastCode()).toContain(`hook.setPropertyById("aui-1", "x", ${JSON.stringify({ n: 1, s: 'a' })})`);
    });
  });

  describe('timeline', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };

    it('configureTimeline embeds its config with JSON.stringify', async () => {
      const config = { recording: true, layers: ['events'], bufferSize: 50 };
      ChromeTest.setEvalToReturn([{ result: config }]);
      expect(await host.configureTimeline(config)).toEqual(config);
      expect(lastCode()).toContain(`hook.configureTimeline(${JSON.stringify(config)})`);
    });

    it('configurePerformanceTrack embeds its config', async () => {
      ChromeTest.setEvalToReturn([{ result: { enabled: true, version: 2 } }]);
      expect(await host.configurePerformanceTrack({ enabled: true })).toEqual({ enabled: true, version: 2 });
      expect(lastCode()).toContain('hook.configurePerformanceTrack({"enabled":true})');
    });

    it('update highlight calls embed their arguments', async () => {
      ChromeTest.setEvalToReturn([{ result: { enabled: true, status: 'ok' } }]);
      expect(await host.enableUpdateHighlight(true)).toEqual({ enabled: true, status: 'ok' });
      expect(lastCode()).toContain('hook.enableUpdateHighlight(true, true)');
      await host.enableUpdateHighlight(true, false);
      expect(lastCode()).toContain('hook.enableUpdateHighlight(true, false)');
      ChromeTest.setEvalToReturn([{ result: { 'aui-2': 3 } }]);
      expect(await host.getUpdateCounts()).toEqual({ 'aui-2': 3 });
      expect(lastCode()).toContain('hook.getUpdateCounts()');
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.clearUpdateCounts()).toBe(true);
      expect(lastCode()).toContain('hook.clearUpdateCounts()');
      ChromeTest.setEvalToReturn([{ result: [{ t: 1, target: 'text', expression: 'value' }] }]);
      expect(await host.getRecentUpdates('aui-2')).toEqual([{ t: 1, target: 'text', expression: 'value' }]);
      expect(lastCode()).toContain('hook.getRecentUpdates("aui-2")');
      ChromeTest.setEvalToReturn([{ result: { since: 5, waitingFor: { componentId: 'aui-3', name: 'slow-panel' } } }]);
      expect(await host.getPendingActivation('aui-2')).toEqual({ since: 5, waitingFor: { componentId: 'aui-3', name: 'slow-panel' } });
      expect(lastCode()).toContain('hook.getPendingActivation("aui-2")');
      ChromeTest.setEvalToReturn([{ result: false }]);
      expect(await host.getPendingActivation('aui-2')).toBe(false);
      ChromeTest.setEvalToReturn([{ result: ['aui-2'] }]);
      expect(await host.getDirtyChecked(null)).toEqual(['aui-2']);
      expect(lastCode()).toContain('hook.getDirtyChecked()');
    });

    it.each(['enableUpdateHighlight', 'getUpdateCounts', 'clearUpdateCounts', 'getRecentUpdates', 'getPendingActivation', 'getDirtyChecked'])('%s reports a missing hook or an exception', async (method) => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host[method](true)).toEqual({ error: 'The page did not answer. Reload the page.' });
      ChromeTest.setEvalToReturn([{ result: undefined, exception: { isException: true, value: 'boom' } }]);
      expect(await host[method](true)).toEqual({ error: 'boom' });
    });

    it('setDatePath reports a missing hook', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.setDatePath('aui-1', ['createdAt'], 0)).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it('stopProfiling ends each activity where its last row ends', async () => {
      ChromeTest.setEvalToReturn([{ result: { version: 3, activities: [{ start: 0, end: 987, spans: [{ start: 0, end: 1601 }, { start: 0, end: 5 }] }], otherRequests: [] } }]);
      expect((await host.stopProfiling()).activities[0].end).toBe(1601);
      expect(lastCode()).toContain('hook.stopProfiling()');
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.stopProfiling()).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it.each(['startProfiling', 'getProfilingStatus'])('%s calls the hook and reports a missing hook', async (method) => {
      ChromeTest.setEvalToReturn([{ result: { recording: true, activities: 0, spans: 0, truncated: false } }]);
      expect(await host[method]()).toEqual({ recording: true, activities: 0, spans: 0, truncated: false });
      expect(lastCode()).toContain(`hook.${method}()`);
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host[method]()).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    describe('memory', () => {
      const g = globalThis as any;
      afterEach(() => {
        delete g.getEventListeners;
        delete g.queryObjects;
        delete g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      });

      it('getMemoryCounts passes getEventListeners(window) and (document) when the Command Line API is there', async () => {
        ChromeTest.setEvalToReturn([{ result: { domNodes: 3 } }]);
        expect(await host.getMemoryCounts(true)).toEqual({ domNodes: 3 });
        const calls: unknown[] = [];
        g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { measurePageMemory: () => calls.push('measure'), getMemoryCounts: (l: unknown) => (calls.push(l), 'counts') };
        expect(eval(lastCode())).toBe('counts');
        expect(calls).toEqual(['measure', undefined]);
        g.getEventListeners = (target: unknown) => (target === window ? 'win' : target === document ? 'doc' : '?');
        await host.getMemoryCounts(false);
        calls.length = 0;
        eval(lastCode());
        expect(calls).toEqual([{ window: 'win', document: 'doc' }]);
      });

      it('getMemoryCounts reports a missing hook', async () => {
        ChromeTest.setEvalToReturn([{ result: null }]);
        expect(await host.getMemoryCounts(true)).toEqual({ error: 'The page did not answer. Reload the page.' });
      });

      it('collectGarbage runs queryObjects and is false without the Command Line API', async () => {
        ChromeTest.setEvalToReturn([{ result: true }]);
        expect(await host.collectGarbage()).toBe(true);
        expect(eval(lastCode())).toBe(false);
        const queried: unknown[] = [];
        g.queryObjects = (fn: Function) => queried.push(fn.name);
        expect(eval(lastCode())).toBe(true);
        expect(queried).toEqual(['AureliaDevtoolsGc']);
      });

      it('finishLeakCheck collects by allocation while components are left, then runs queryObjects before finishLeakCheck(true, listeners, $0)', async () => {
        const evalMock = (global as any).chrome.devtools.inspectedWindow.eval;
        const before = evalMock.mock.calls.length;
        ChromeTest.setEvalToReturn([{ result: 2 }, { result: 0 }, { result: { gc: 'full', leaked: [], kept: [], before: null, after: null } }]);
        expect(await host.finishLeakCheck()).toMatchObject({ gc: 'full' });
        const codes = evalMock.mock.calls.slice(before).map((call: unknown[]) => call[0] as string);
        expect(codes).toHaveLength(3);
        expect(codes[0]).toContain('hook.collectLeakGarbage()');
        expect(codes[1]).toContain('hook.collectLeakGarbage()');
        const calls: unknown[] = [];
        g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { finishLeakCheck: (...args: unknown[]) => (calls.push(['finish', ...args]), 'report') };
        expect(eval(lastCode())).toBe('report');
        expect(calls).toEqual([['finish', false, undefined, undefined]]);
        calls.length = 0;
        g.queryObjects = (fn: Function) => calls.push(fn.name);
        g.getEventListeners = (target: unknown) => (target === window ? 'win' : 'doc');
        g.$0 = 'selected';
        try {
          eval(lastCode());
        } finally {
          delete g.$0;
        }
        expect(calls).toEqual(['AureliaDevtoolsGc', ['finish', true, { window: 'win', document: 'doc' }, 'selected']]);
      });

      it('finishLeakCheck runs one full collection of its own and one more round when five rounds leave something', async () => {
        const evalMock = (global as any).chrome.devtools.inspectedWindow.eval;
        const before = evalMock.mock.calls.length;
        ChromeTest.setEvalToReturn([...Array(5).fill({ result: 1 }), { result: true }, { result: 1 }, { result: { gc: 'full', leaked: [], kept: [], before: null, after: null } }]);
        expect(await host.finishLeakCheck()).toMatchObject({ gc: 'full' });
        const steps = evalMock.mock.calls.slice(before).map(([code]: [string]) => ['collectLeakGarbage', 'finishLeakCheck', 'queryObjects'].find((name) => code.includes(name)));
        expect(steps).toEqual([...Array(5).fill('collectLeakGarbage'), 'queryObjects', 'collectLeakGarbage', 'finishLeakCheck']);
        expect(jest.getTimerCount()).toBe(0);
      });

      it('nextLeakCheck passes the listeners and the other leak calls reach the hook', async () => {
        ChromeTest.setEvalToReturn([{ result: { step: 'second-trip' } }]);
        expect(await host.nextLeakCheck()).toEqual({ step: 'second-trip' });
        const calls: unknown[] = [];
        g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { nextLeakCheck: (l: unknown) => (calls.push(l), 'next') };
        g.getEventListeners = () => 'list';
        expect(eval(lastCode())).toBe('next');
        expect(calls).toEqual([{ window: 'list', document: 'list' }]);
        for (const [method, code] of [['startLeakCheck', 'hook.startLeakCheck()'], ['cancelLeakCheck', 'hook.cancelLeakCheck()'], ['getLeakCheckStatus', 'hook.getLeakCheckStatus()']] as const) {
          ChromeTest.setEvalToReturn([{ result: { step: 'off' } }]);
          expect(await host[method]()).toEqual({ step: 'off' });
          expect(lastCode()).toContain(code);
        }
        ChromeTest.setEvalToReturn([{ result: { ok: true, found: true } }]);
        expect(await host.logLeak('leaky-panel')).toEqual({ ok: true, found: true });
        expect(lastCode()).toContain('hook.logLeak("leaky-panel")');
        ChromeTest.setEvalToReturn([{ result: null }]);
        expect(await host.startLeakCheck()).toEqual({ error: 'The page did not answer. Reload the page.' });
      });

      it('reads the creation totals without loading the on-demand script', async () => {
        ChromeTest.setEvalToReturn([{ result: { on: true } }]);
        expect(await host.getCreations()).toEqual({ on: true } as never);
        const asked: unknown[] = [];
        g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_installed__: 'x', getCreations: (full: boolean) => (asked.push(full), { on: true }) };
        expect(eval(lastCode())).toEqual({ on: true });
        expect(asked).toEqual([false]);
        g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { __au_devtools_installed__: 'x' };
        expect(eval(lastCode())).toEqual({ on: false });
        g.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = {};
        expect(eval(lastCode())).toBeNull();
        ChromeTest.setEvalToReturn([{ result: null }]);
        expect(await host.getCreations()).toEqual({ error: 'The page did not answer. Reload the page.' });
      });

      it('hasCommandLineApi checks queryObjects and getEventListeners', async () => {
        ChromeTest.setEvalToReturn([{ result: false }]);
        expect(await host.hasCommandLineApi()).toBe(false);
        expect(eval(lastCode())).toBe(false);
        g.queryObjects = () => {};
        g.getEventListeners = () => ({});
        expect(eval(lastCode())).toBe(true);
      });
    });

    it('configurePerformanceTrack reports a missing hook', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.configurePerformanceTrack({ enabled: true })).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it('getTimeline embeds sinceSeq', async () => {
      const snapshot = { rows: [], dropped: 0, config: { recording: false, layers: [], bufferSize: 500 } };
      ChromeTest.setEvalToReturn([{ result: snapshot }]);
      expect(await host.getTimeline(12)).toEqual(snapshot);
      expect(lastCode()).toContain('hook.getTimeline(12)');
    });

    it('clearTimeline calls the hook', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.clearTimeline()).toBe(true);
      expect(lastCode()).toContain('hook.clearTimeline()');
    });

    it.each(['configureTimeline', 'getTimeline', 'clearTimeline'])('%s returns { error } on an eval exception', async (method) => {
      ChromeTest.setEvalToReturn([{ result: undefined, exception: { isException: true, value: 'boom' } }]);
      expect(await host[method]()).toEqual({ error: 'boom' });
    });

    it('returns { error } when the hook is missing', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.getTimeline(0)).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it('hands pushed timeline events to the consumer', () => {
      (global as any).chrome.devtools.inspectedWindow.tabId = 42;
      consumer.onHookEvents = mock();
      host.attach(consumer);
      const events = [{ kind: 'timeline', seq: 1, t: 0, payload: { id: 'tl-1', layer: 'events', title: 'click', seq: 1, t: 0 } }];
      ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, events, dropped: 0 } }, { tab: { id: 42 }, frameId: 0 });
      expect(consumer.onHookEvents.mock.calls).toEqual([[events, 0]]);
      delete (global as any).chrome.devtools.inspectedWindow.tabId;
    });
  });

  describe('router', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };

    it('getRouterSnapshot calls the hook', async () => {
      const snapshot = { status: 'no-router', current: null, tree: null, isNavigating: false };
      ChromeTest.setEvalToReturn([{ result: snapshot }]);
      expect(await host.getRouterSnapshot()).toEqual(snapshot);
      expect(lastCode()).toContain('hook.getRouterSnapshot()');
    });

    it.each(['/users/2', 'a "quoted" path', "'); alert(1); ('"])('routerLoad embeds %p only as a JSON literal', async (path) => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.routerLoad(path)).toBe(true);
      expect(lastCode()).toContain(`hook.routerLoad(${JSON.stringify(path)})`);
    });

    it('passes a hook { error } through', async () => {
      ChromeTest.setEvalToReturn([{ result: { error: 'boom' } }]);
      expect(await host.getRouterSnapshot()).toEqual({ error: 'boom' });
      ChromeTest.setEvalToReturn([{ result: { error: 'bad path' } }]);
      expect(await host.routerLoad('')).toEqual({ error: 'bad path' });
    });

    it.each(['getRouterSnapshot', 'routerLoad'])('%s returns { error } on an eval exception', async (method) => {
      ChromeTest.setEvalToReturn([{ result: undefined, exception: { isException: true, value: 'boom' } }]);
      expect(await host[method]('/x')).toEqual({ error: 'boom' });
    });

    it('returns { error } when the hook is missing', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.getRouterSnapshot()).toEqual({ error: 'The page did not answer. Reload the page.' });
    });
  });

  describe('listsEveryGuard', () => {
    const METADATA = (Symbol as { metadata?: symbol }).metadata ?? Symbol.for('Symbol.metadata');
    const CE = 'au:resource:custom-element';
    const component = (Type: any, definition: object = {}, routes?: unknown[]) =>
      Object.defineProperty(Type, METADATA, { value: { [CE]: { template: '<p></p>', dependencies: [], ...definition }, ...(routes ? { 'au:resource:route-configuration': { routes } } : {}) } });
    const ask = async (...types: unknown[]) => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      await host.listsEveryGuard(types.map((_, index) => `//${index}`));
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      const page = globalThis as any;
      const before = page.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      page.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getRouteSource: (id: string) => types[Number(id.slice(2))] };
      try {
        return (0, eval)(calls[calls.length - 1][0]);
      } finally {
        page.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = before;
      }
    };
    class AuthHook { canLoad() {} }

    it('says yes for a component whose hooks are all methods', async () => {
      expect(await ask(component(class { canLoad() {} }))).toBe(true);
      expect(await ask(component(class {}, { dependencies: [class Child {}, { Helper: class {} }], template: null }))).toBe(true);
      expect(await ask(component(class {}, { template: '<au-viewport></au-viewport>' }, [{}]), component(class { canLoad() {} }))).toBe(true);
    });

    it.each<[string, () => unknown]>([
      ['a class that cannot be read', () => ({ error: 'Component is not loaded yet' })],
      ['a class that is no component', () => class {}],
      ['a hook class of the component', () => component(class {}, { dependencies: [AuthHook] })],
      ['a hook class in an imported module', () => component(class {}, { dependencies: [{ AuthHook }] })],
      ['a registration of unknown content', () => component(class {}, { dependencies: [{ register() {} }] })],
      ['a canLoad set on the instance', () => component(class { canLoad = () => true; })],
      ['child routes', () => component(class { static routes = [{}]; canLoad() {} })],
      ['child routes of the decorator', () => component(class {}, {}, [{}])],
      ['child routes of getRouteConfig', () => component(class { getRouteConfig() {} })],
      ['a viewport', () => component(class {}, { template: '<au-viewport default="a"></au-viewport>' })],
    ])('says no for %s', async (_what, make) => {
      expect(await ask(make())).toBe(false);
    });

    it('is not sure when the page gives no answer', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.listsEveryGuard(['//a'])).toBe(false);
    });
  });

  describe('messaging', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };
    const hostile = '"); alert(1); ("';

    it('getMessagingSnapshot calls the hook inside try', async () => {
      const snapshot = { apps: [] };
      ChromeTest.setEvalToReturn([{ result: snapshot }]);
      expect(await host.getMessagingSnapshot()).toEqual(snapshot);
      expect(lastCode()).toContain('hook.getMessagingSnapshot()');
      expect(lastCode()).toContain('try');
    });

    it('getMessagingListeners and dispatchSignal embed arguments as JSON only', async () => {
      ChromeTest.setEvalToReturn([{ result: { opaque: false, rows: [] } }]);
      expect(await host.getMessagingListeners(1, 'channel', hostile)).toEqual({ opaque: false, rows: [] });
      expect(lastCode()).toContain(`hook.getMessagingListeners(1, "channel", ${JSON.stringify(hostile)})`);
      ChromeTest.setEvalToReturn([{ result: { ok: true } }]);
      expect(await host.dispatchSignal(0, hostile)).toEqual({ ok: true });
      expect(lastCode()).toContain(`hook.dispatchSignal(0, ${JSON.stringify(hostile)})`);
      ChromeTest.setEvalToReturn([{ result: { ok: true } }]);
      expect(await host.publishMessage(0, hostile, hostile)).toEqual({ ok: true });
      expect(lastCode()).toContain(`hook.publishMessage(0, ${JSON.stringify(hostile)}, ${JSON.stringify(hostile)})`);
    });

    it.each(['getMessagingSnapshot', 'getMessagingListeners', 'dispatchSignal', 'publishMessage'])('%s returns the typed error', async (method) => {
      ChromeTest.setEvalToReturn([{ result: undefined, exception: { isException: true, value: 'boom' } }]);
      expect(await host[method](0, 'signal', 'x')).toEqual({ error: 'boom' });
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host[method](0, 'signal', 'x')).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it('openMessagingSource inspects getMessagingSource with JSON arguments', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openMessagingSource(0, 'channel', hostile, 2)).toBe(true);
      expect(lastCode()).toContain(`getMessagingSource(0, "channel", ${JSON.stringify(hostile)}, 2)`);
      expect(lastCode()).toContain('inspect(');
      expect(lastCode()).toContain('try');
    });

    it('passes the containerId of a child event aggregator as JSON', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      await host.openMessagingSource(0, 'channel', 'scope:ping', 0, hostile);
      expect(lastCode()).toContain(`getMessagingSource(0, "channel", "scope:ping", 0, ${JSON.stringify(hostile)})`);
      ChromeTest.setEvalToReturn([{ result: { opaque: false, rows: [] } }]);
      await host.getMessagingListeners(0, 'channel', 'scope:ping', 'aui-7');
      expect(lastCode()).toContain('hook.getMessagingListeners(0, "channel", "scope:ping", "aui-7")');
      ChromeTest.setEvalToReturn([{ result: { ok: true } }]);
      await host.publishMessage(0, 'scope:ping', '{}', 'aui-7');
      expect(lastCode()).toContain('hook.publishMessage(0, "scope:ping", "{}", "aui-7")');
    });

    it('openLifecycleHook inspects getLifecycleHookSource with JSON arguments', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openLifecycleHook('aui-4', 'binding')).toBe(true);
      expect(lastCode()).toContain('getLifecycleHookSource("aui-4", "binding")');
      expect(lastCode()).toContain('inspect(');
      ChromeTest.setEvalToReturn([{ result: { error: 'Hook not implemented' } }]);
      expect(await host.openLifecycleHook('aui-4', 'bound')).toEqual({ error: 'Hook not implemented' });
    });

    it('openLifecycleHook passes a hook class place', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openLifecycleHook('aui-4', 'loading', 1)).toBe(true);
      expect(lastCode()).toContain('getLifecycleHookSource("aui-4", "loading", 1)');
    });

    it('openWatchSource inspects getWatchSource with JSON arguments', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openWatchSource('aui-4', 1)).toBe(true);
      expect(lastCode()).toContain('getWatchSource("aui-4", 1)');
      expect(lastCode()).toContain('inspect(');
    });

    it('openMemberSource inspects getMemberSource with JSON arguments', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openMemberSource('aui-4', 'logValue')).toBe(true);
      expect(lastCode()).toContain('getMemberSource("aui-4", "logValue")');
      expect(lastCode()).toContain('inspect(');
    });

    it('hasMethod asks for the member without opening it', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.hasMethod('aui-4', 'logValue')).toBe(true);
      expect(lastCode()).toContain('getMemberSource("aui-4", "logValue")');
      expect(lastCode()).not.toContain('inspect(');
      ChromeTest.setEvalToReturn([{ result: false }]);
      expect(await host.hasMethod('aui-4', 'nope')).toBe(false);
    });

    it('openLeakSource inspects getLeakSource with the component name', async () => {
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.openLeakSource('leaky-panel')).toBe(true);
      expect(lastCode()).toContain('getLeakSource("leaky-panel")');
      expect(lastCode()).toContain('inspect(');
    });

    it('openMessagingSource passes false and { error } through', async () => {
      ChromeTest.setEvalToReturn([{ result: false }]);
      expect(await host.openMessagingSource(0, 'channel', 'au:router:navigation-end', 0)).toBe(false);
      ChromeTest.setEvalToReturn([{ result: { error: 'gone' } }]);
      expect(await host.openMessagingSource(0, 'channel', 'x', 9)).toEqual({ error: 'gone' });
    });

    it('openMessagingSource opens a subscribe site with openResource on 0-based lines', async () => {
      const realFetch = globalThis.fetch;
      globalThis.fetch = mock(async () => new Response('')) as any;
      const openResource = mock((_url: string, _line: number, _column: number, done?: () => void) => done?.());
      (global as any).chrome.devtools.panels.openResource = openResource;
      ChromeTest.setEvalToReturn([{ result: { site: { url: 'http://x/src/app.ts', line: 39, column: 5 } } }]);
      expect(await host.openMessagingSource(0, 'type', 'CounterChanged', 0)).toBe(true);
      expect(openResource.mock.calls[0].slice(0, 3)).toEqual(['http://x/src/app.ts', 38, 4]);
      expect(lastCode()).toContain('site:');
      delete (global as any).chrome.devtools.panels.openResource;
      globalThis.fetch = realFetch;
    });

    it('message log calls pass their arguments as JSON', async () => {
      ChromeTest.setEvalToReturn([{ result: { recording: true } }]);
      expect(await host.configureMessageLog({ recording: true })).toEqual({ recording: true });
      expect(lastCode()).toContain('hook.configureMessageLog({"recording":true})');
      ChromeTest.setEvalToReturn([{ result: { entries: [], recording: true, dropped: 0 } }]);
      expect(await host.getMessageLog(7)).toEqual({ entries: [], recording: true, dropped: 0 });
      expect(lastCode()).toContain('hook.getMessageLog(7)');
      ChromeTest.setEvalToReturn([{ result: true }]);
      expect(await host.clearMessageLog()).toBe(true);
      ChromeTest.setEvalToReturn([{ result: '{}' }]);
      expect(await host.getMessageJson(3)).toBe('{}');
      expect(lastCode()).toContain('hook.getMessageJson(3)');
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.getMessageLog()).toEqual({ error: 'The page did not answer. Reload the page.' });
    });
  });

  describe('store', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };

    it('getStoreSnapshot embeds the store name as a JSON literal inside the try wrapper', async () => {
      const snapshot = { status: 'none', stores: [], state: null, actions: [], currentIndex: 0, timeTravel: false };
      ChromeTest.setEvalToReturn([{ result: snapshot }]);
      expect(await host.getStoreSnapshot('a "b"')).toEqual(snapshot);
      expect(lastCode()).toContain(`hook.getStoreSnapshot(${JSON.stringify('a "b"')})`);
      expect(lastCode()).toContain('try {');
    });

    it('getStoreSnapshot without a name calls the hook without arguments', async () => {
      ChromeTest.setEvalToReturn([{ result: { status: 'none' } }]);
      await host.getStoreSnapshot();
      expect(lastCode()).toContain('hook.getStoreSnapshot()');
    });

    it('getStoreState, storeJumpTo and storeReset embed their arguments', async () => {
      ChromeTest.setEvalToReturn([{ result: { count: 1 } }, { result: { ok: true } }, { result: { ok: true } }]);
      expect(await host.getStoreState('default', 2)).toEqual({ count: 1 });
      expect(lastCode()).toContain('hook.getStoreState("default", 2)');
      expect(await host.storeJumpTo('default', 1)).toEqual({ ok: true });
      expect(lastCode()).toContain('hook.storeJumpTo("default", 1)');
      expect(await host.storeReset("x'); alert(1); ('")).toEqual({ ok: true });
      expect(lastCode()).toContain(`hook.storeReset(${JSON.stringify("x'); alert(1); ('")})`);
    });

    it.each(['getStoreSnapshot', 'getStoreState', 'storeJumpTo', 'storeReset'])('%s returns { error } after 2 s without an answer', async (method) => {
      (global as any).chrome.devtools.inspectedWindow.eval.mockImplementation(() => undefined);
      const pending = host[method]('default', 1);
      jest.advanceTimersByTime(2000);
      expect(await pending).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it.each(['getStoreSnapshot', 'storeJumpTo'])('%s returns { error } when the hook is missing', async (method) => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host[method]('default', 1)).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it.each([
      ['another tab', { tab: { id: 7 }, frameId: 0 }],
      ['an iframe', { tab: { id: 42 }, frameId: 1 }],
    ])('drops store-action events from %s', (_label, sender) => {
      (global as any).chrome.devtools.inspectedWindow.tabId = 42;
      consumer.onHookEvents = mock();
      host.attach(consumer);
      const events = [{ kind: 'store-action', seq: 1, t: 0, payload: { store: 'default', index: 1, t: 0, action: { type: 'a' } } }];
      ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, events, dropped: 0 } }, sender);
      expect(consumer.onHookEvents).not.toHaveBeenCalled();
      ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, events, dropped: 0 } }, { tab: { id: 42 }, frameId: 0 });
      expect(consumer.onHookEvents.mock.calls).toEqual([[events, 0]]);
      delete (global as any).chrome.devtools.inspectedWindow.tabId;
    });
  });

  describe('services', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };
    const tricky = `a"b'); alert(1); ('`;

    it('listContainers calls the hook', async () => {
      const list = [{ containerId: 'root:0', label: 'Root container', componentId: null, parentId: null, ownNames: { app: ['AuthService'], framework: [] } }];
      ChromeTest.setEvalToReturn([{ result: list }]);
      expect(await host.listContainers()).toEqual(list);
      expect(lastCode()).toContain('hook.listContainers()');
    });

    it('listResources calls the hook', async () => {
      const list = { rows: [], version: 2 };
      ChromeTest.setEvalToReturn([{ result: list }]);
      expect(await host.listResources()).toEqual(list);
      expect(lastCode()).toContain('hook.listResources()');
    });

    it('getResourceUsage passes the key as a JSON literal', async () => {
      const usage = { key: 'value-converter:money@root:0', components: [], total: 0, more: 0 };
      ChromeTest.setEvalToReturn([{ result: usage }]);
      expect(await host.getResourceUsage('value-converter:money@root:0')).toEqual(usage);
      expect(lastCode()).toContain('hook.getResourceUsage("value-converter:money@root:0")');
    });

    it('embeds every argument only as a JSON literal', async () => {
      ChromeTest.setEvalToReturn([{ result: [] }]);
      await host.listRegistrations(tricky);
      expect(lastCode()).toContain(`hook.listRegistrations(${JSON.stringify(tricky)})`);
      await host.getServiceState('root:0', tricky);
      expect(lastCode()).toContain(`hook.getServiceState("root:0", ${JSON.stringify(tricky)})`);
      ChromeTest.setEvalToReturn([{ result: { ok: true } }]);
      expect(await host.setServiceProperty('root:0', 'AuthService', tricky, { v: tricky })).toEqual({ ok: true });
      expect(lastCode()).toContain(`hook.setServiceProperty("root:0", "AuthService", ${JSON.stringify(tricky)}, ${JSON.stringify({ v: tricky })})`);
      ChromeTest.setEvalToReturn([{ result: { containerId: 'aui-3', own: true } }]);
      expect(await host.findContainerId(tricky)).toEqual({ containerId: 'aui-3', own: true });
      expect(lastCode()).toContain(`hook.findContainerId(${JSON.stringify(tricky)})`);
    });

    it('passes a hook { error } through and maps exceptions and a missing hook', async () => {
      ChromeTest.setEvalToReturn([{ result: { error: 'container-not-found' } }]);
      expect(await host.listRegistrations('aui-9')).toEqual({ error: 'container-not-found' });
      ChromeTest.setEvalToReturn([{ result: undefined, exception: { isException: true, value: 'boom' } }]);
      expect(await host.getServiceState('root:0', 'X')).toEqual({ error: 'boom' });
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.listContainers()).toEqual({ error: 'The page did not answer. Reload the page.' });
    });
  });

  describe('console references', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };

    it('selectConsoleReference and getConsoleReferences call the hook and return the slots', async () => {
      const slots = ['aui-2', 'aui-1', null, null, null];
      ChromeTest.setEvalToReturn([{ result: slots }, { result: slots }]);
      expect(await host.selectConsoleReference('aui-2')).toEqual(slots);
      expect(lastCode()).toContain('hook.selectConsoleReference("aui-2")');
      expect(await host.getConsoleReferences()).toEqual(slots);
      expect(lastCode()).toContain('hook.getConsoleReferences()');
    });

    it('logToConsole embeds target, path and label only as JSON literals', async () => {
      const label = `<x>.a"b'); alert(1); ('</script>`;
      const target = { kind: 'service' as const, containerId: 'root:0', name: `"x"` };
      ChromeTest.setEvalToReturn([{ result: { ok: true, found: true } }]);
      expect(await host.logToConsole(target, ['items', 0], label)).toEqual({ ok: true, found: true });
      expect(lastCode()).toContain(`hook.logToConsole(${JSON.stringify(target)}, ["items",0], ${JSON.stringify(label)})`);
    });

    it('maps a missing hook to an error', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.logToConsole({ kind: 'component', componentId: 'aui-1' }, [], '<x>')).toEqual({ error: 'The page did not answer. Reload the page.' });
    });
  });

  describe('property watch and break', () => {
    const lastCode = () => {
      const calls = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls;
      return calls[calls.length - 1][0] as string;
    };

    it('setPropertyWatch passes JSON arguments, and that the user asked for it, inside the try wrapper', async () => {
      ChromeTest.setEvalToReturn([{ result: { log: true, break: false } }]);
      expect(await host.setPropertyWatch('aui-3', 'va"lue', { log: true, break: false })).toEqual({ log: true, break: false });
      expect(lastCode()).toContain('hook.setPropertyWatch("aui-3", "va\\"lue", {"log":true,"break":false}, true)');
      expect(lastCode()).toContain('try {');
    });

    it('setPropertyWatch reports an accepted watch to the devtools page, a refused one not', async () => {
      const chrome = (global as any).chrome;
      const sendMessage = (chrome.runtime.sendMessage = mock());
      chrome.devtools.inspectedWindow.tabId = 42;
      ChromeTest.setEvalToReturn([{ result: { log: true, break: false } }, { result: { error: 'value is not observed yet' } }]);
      await host.setPropertyWatch('aui-3', ['user', 'name'], { log: true, break: false });
      await host.setPropertyWatch('aui-3', 'value', { log: true, break: false });
      expect(sendMessage.mock.calls.map((call: unknown[]) => call[0])).toEqual([
        { type: 'au-devtools:property-watch', tabId: 42, frameURL: null, componentId: 'aui-3', path: ['user', 'name'], state: { log: true, break: false } },
      ]);
    });

    it('setPropertyWatch reports the watch under the row that switched it on', async () => {
      const chrome = (global as any).chrome;
      const sendMessage = (chrome.runtime.sendMessage = mock());
      const setBy = { id: 'aui-3', path: ['session', 'user'] };
      ChromeTest.setEvalToReturn([{ result: { log: false, break: false, setBy } }]);
      await host.setPropertyWatch('service#root:0#SessionStore', 'user', { log: false, break: false });
      expect(sendMessage.mock.calls.map((call: any[]) => [call[0].componentId, call[0].path, call[0].state])).toEqual([['aui-3', ['session', 'user'], { log: false, break: false }]]);
    });

    it('setPropertyWatch passes hook errors through and maps a missing hook', async () => {
      ChromeTest.setEvalToReturn([{ result: { error: 'value is not observed yet' } }, { result: null }]);
      expect(await host.setPropertyWatch('aui-3', 'value', { log: true, break: false })).toEqual({ error: 'value is not observed yet' });
      expect(await host.setPropertyWatch('aui-3', 'value', { log: true, break: false })).toEqual({ error: 'The page did not answer. Reload the page.' });
    });

    it('issues one picked-id pull while the previous one is pending', () => {
      ChromeTest.setEvalImplementation(() => {});
      host.picking = true;
      const evalMock = (global as any).chrome.devtools.inspectedWindow.eval;
      evalMock.mockClear();

      host.pullPicked();
      host.pullPicked();

      expect(evalMock).toHaveBeenCalledTimes(1);
    });
  });

  describe('getTemplateSnapshot', () => {
    it('returns template snapshot from hook', async () => {
      const mockSnapshot = {
        bindings: [{ id: 'b1', type: 'property', expression: 'foo' }],
        controllers: [],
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

  describe('getDataFlow', () => {
    const w = window as any;
    afterEach(() => delete w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__);

    it('embeds the id with JSON.stringify inside a try and returns the snapshot', async () => {
      ChromeTest.setEvalToReturn([{ result: { chains: [] } }]);
      expect(await host.getDataFlow('aui-4')).toEqual({ chains: [] });
      const code = (global as any).chrome.devtools.inspectedWindow.eval.mock.calls[0][0];
      expect(code).toContain('getDataFlow');
      expect(code).toContain(JSON.stringify('aui-4'));
      expect(code).toContain('try');
    });

    it('returns a typed error when the page call throws', async () => {
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getDataFlow: () => { throw new Error('boom'); } };
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      expect(await host.getDataFlow('aui-4')).toEqual({ error: 'Error: boom' });
    });

    it('returns a typed error when the hook is missing', async () => {
      ChromeTest.setEvalToReturn([{ result: null }]);
      expect(await host.getDataFlow('aui-4')).toEqual({ error: expect.any(String) });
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

    it('fills the DevTools error description with its details', async () => {
      const error = { isError: true, code: 'E_FAILED', description: 'Operation failed: %s', details: ['Inspected target navigated or closed'] };
      const expected = 'Operation failed: Inspected target navigated or closed';
      ChromeTest.setEvalToReturn([{ result: undefined, exception: error }]);
      expect(await host.getRouteInfo('k')).toEqual({ error: expected });
      ChromeTest.setEvalToReturn([{ result: undefined, exception: error }]);
      expect(await host.revealInElements('aui-4')).toEqual({ error: expected });
      ChromeTest.setEvalToReturn([{ result: undefined, exception: error }]);
      expect(await host.evaluateExpression('k', '1')).toEqual({ success: false, error: expected });
    });

    it('revealSlot inspects the projected node and passes { error } through', async () => {
      const node = document.createElement('span');
      const inspected: unknown[] = [];
      w.inspect = (value: unknown) => inspected.push(value);
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getSlotNode: (id: string, index: number) => (id === 'aui-4' && index === 1 ? node : { error: 'empty' }) };
      evaluateInPage();
      expect(await host.revealSlot('aui-4', 1)).toBe(true);
      expect(inspected.length === 1 && inspected[0] === node).toBe(true);
      expect(await host.revealSlot('aui-4', 0)).toEqual({ error: 'empty' });
      delete w.inspect;
    });

    it('revealTimelineTarget inspects the recorded element and passes gone through', async () => {
      const button = document.createElement('button');
      const inspected: unknown[] = [];
      w.inspect = (value: unknown) => inspected.push(value);
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getTimelineTarget: (id: string) => (id === 'tl-3' ? button : { error: 'gone' }) };
      evaluateInPage();
      expect(await host.revealTimelineTarget('tl-3')).toBe(true);
      expect(inspected.length === 1 && inspected[0] === button).toBe(true);
      expect(await host.revealTimelineTarget('tl-4')).toEqual({ error: 'gone' });
      delete w.inspect;
    });

    it('openServiceSource inspects the class and passes no-class through', async () => {
      class ScopedCounter {}
      const inspected: unknown[] = [];
      w.inspect = (value: unknown) => inspected.push(value);
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getServiceSource: (id: string, name: string) => (id === 'root:0' && name === 'ScopedCounter' ? ScopedCounter : { error: 'no-class' }) };
      evaluateInPage();
      expect(await host.openServiceSource('root:0', 'ScopedCounter')).toBe(true);
      expect(inspected[0] === ScopedCounter).toBe(true);
      expect(await host.openServiceSource('root:0', 'AppConfig')).toEqual({ error: 'no-class' });
      delete w.inspect;
    });

    it('openResourceSource inspects the class and passes no-class through', async () => {
      class UserCard {}
      const inspected: unknown[] = [];
      w.inspect = (value: unknown) => inspected.push(value);
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getResourceSource: (key: string) => (key === 'element:user-card@root:0' ? UserCard : { error: 'no-class' }) };
      evaluateInPage();
      expect(await host.openResourceSource('element:user-card@root:0')).toBe(true);
      expect(inspected[0] === UserCard).toBe(true);
      expect(await host.openResourceSource('element:nope@root:0')).toEqual({ error: 'no-class' });
      delete w.inspect;
    });

    it('revealI18nElement selects the element the i18n key use names', async () => {
      const input = document.createElement('input');
      const inspected: unknown[] = [];
      w.inspect = (value: unknown) => inspected.push(value);
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { i18nElement: (n: number) => (n === 0 ? input : null) };
      evaluateInPage();
      expect(await host.revealI18nElement(0)).toBe(true);
      expect(inspected[0] === input).toBe(true);
      expect(await host.revealI18nElement(3)).toBe(false);
      delete w.inspect;
    });

    it('revealValidationElement selects the field the Validation tab lists', async () => {
      const input = document.createElement('input');
      const inspected: unknown[] = [];
      w.inspect = (value: unknown) => inspected.push(value);
      w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { validationElement: (n: number) => (n === 1 ? input : null) };
      evaluateInPage();
      expect(await host.revealValidationElement(1)).toBe(true);
      expect(inspected[0] === input).toBe(true);
      expect(await host.revealValidationElement(0)).toBe(false);
      delete w.inspect;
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
    const flush = async () => {
      for (let i = 0; i < 4; i++) await Promise.resolve();
    };

    function replyWithoutStreaming() {
      ChromeTest.setEvalImplementation((expression: string, callback?: Function) => {
        if (typeof callback !== 'function') return;
        if (expression.includes('h.startPicker')) callback({ started: true, streaming: false });
        else callback(null);
      });
    }

    async function startPull() {
      host.attach(consumer);
      jest.advanceTimersByTime(500);
      replyWithoutStreaming();
      await host.startPicker();
      await flush();
    }

    it('pauses the picker pull', async () => {
      await startPull();
      host.setActive(false);
      expect(host.pickedPullTimer).toBeNull();

      const before = evalMock().mock.calls.length;
      jest.advanceTimersByTime(5000);
      expect(evalMock().mock.calls.length).toBe(before);
    });

    it('restores the pull', async () => {
      await startPull();
      host.setActive(false);
      host.setActive(true);
      expect(host.pickedPullTimer).not.toBeNull();

      const picks = evalCount('getPickedComponentId');
      jest.advanceTimersByTime(500);
      expect(evalCount('getPickedComponentId')).toBeGreaterThan(picks);
    });

    it('starts no picker pull while paused', async () => {
      host.attach(consumer);
      replyWithoutStreaming();
      host.setActive(false);
      await host.startPicker();
      expect(host.pickedPullTimer).toBeNull();
      host.setActive(true);
      expect(host.pickedPullTimer).not.toBeNull();
    });

    it('does not resume a picker stopped while paused', async () => {
      host.attach(consumer);
      replyWithoutStreaming();
      await host.startPicker();
      host.setActive(false);
      host.stopPicker();
      host.setActive(true);
      expect(host.pickedPullTimer).toBeNull();
    });

    it('restarts nothing that was not running and is idempotent', () => {
      host.attach(consumer);
      host.setActive(true);
      expect(host.pickedPullTimer).toBeNull();

      host.setActive(false);
      host.setActive(false);
      host.setActive(true);
      host.setActive(true);
      expect(host.pickedPullTimer).toBeNull();
    });
  });

  describe('getInspectedTabId', () => {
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
      ['watchComponent', ['aui-"1'], `hook.watchComponent("aui-\\"1", ${JSON.stringify(location.pathname)})`],
      ['unwatchComponent', ['aui-2'], `hook.unwatchComponent("aui-2", ${JSON.stringify(location.pathname)})`],
      ['setPropertyById', ['aui-3', 'value', { n: "4'" }], 'hook.setPropertyById("aui-3", "value", {"n":"4\'"})'],
      ['setPropertyPath', ['aui-3', ['users', 0, 'name'], 'Ann'], 'hook.setPropertyPath("aui-3", ["users",0,"name"], "Ann")'],
      ['setDatePath', ['aui-1', ['createdAt'], 0], 'hook.setDatePath("aui-1", ["createdAt"], 0)'],
      ['addPropertyEntry', ['aui-3', ['tags'], null, 42], 'hook.addPropertyEntry("aui-3", ["tags"], null, 42)'],
      ['deletePropertyEntry', ['aui-3', ['users', 1]], 'hook.deletePropertyEntry("aui-3", ["users",1])'],
    ])('%s embeds its arguments with JSON.stringify', async (method, args, call) => {
      reply({ ok: true });
      await host[method](...args);
      expect(expressions[0]).toContain(call);
    });

    it('embeds an undefined argument as undefined so the call still parses', async () => {
      reply({ ok: true });
      await host.editPluginValue('plugin', 'edit-1', undefined, 'aui-3');
      expect(expressions[0]).toContain('hook.editPluginValue("plugin", "edit-1", undefined, "aui-3")');
      expect(() => new Function(expressions[0])).not.toThrow();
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
  describe('frames', () => {
    const chromeMock = () => (global as any).chrome;
    const evalMock = () => chromeMock().devtools.inspectedWindow.eval;
    const IFRAME = 'http://localhost:4173/';
    const CROSS = 'http://localhost:4174/';
    const TOP = 'http://localhost:4173/frames.html';
    const optionsOf = (call: unknown[]) => (typeof call[1] === 'function' ? undefined : call[1]);
    const flush = async () => {
      for (let i = 0; i < 30; i++) await Promise.resolve();
    };
    let docs: string[];
    let probes: Record<string, unknown>;

    // frame key: '' for the top frame; an Error answers like a frame DevTools cannot find
    function frameEval(answer: (expression: string, frame: string) => unknown) {
      evalMock().mockImplementation((expression: string, a?: unknown, b?: unknown) => {
        const cb = (typeof a === 'function' ? a : b) as ((r: unknown, e?: unknown) => void) | undefined;
        const frame = typeof a === 'object' && a ? String((a as { frameURL: string }).frameURL) : '';
        const value = answer(expression, frame);
        if (value instanceof Error) cb?.(undefined, { isError: true, code: (value as { code?: string }).code ?? 'E_NOTFOUND', description: 'Object not found: %s', details: [frame] });
        else cb?.(value);
      });
    }

    beforeEach(() => {
      chromeMock().devtools.inspectedWindow.tabId = 42;
      docs = [IFRAME, CROSS, TOP];
      probes = { '': { href: TOP, apps: 0, version: null }, [IFRAME]: { href: IFRAME, apps: 1, version: 2 }, [CROSS]: new Error('gone') };
      chromeMock().devtools.inspectedWindow.getResources = mock((cb: (resources: unknown[]) => void) =>
        cb([...docs.map((url) => ({ url, type: 'document' })), { url: 'http://localhost:4173/app.js', type: 'script' }]));
      frameEval((expression, frame) => (expression.includes('__au_frame_probe__') ? probes[frame] : null));
      chromeMock().runtime.sendMessage.mockImplementation((_m: unknown, cb: Function) => cb({ installed: true }));
    });
    afterEach(() => {
      delete chromeMock().devtools.inspectedWindow.tabId;
      delete chromeMock().devtools.inspectedWindow.getResources;
    });

    it('drops a frame DevTools could no longer find from the list, as gone, until a probe finds it again', async () => {
      probes[CROSS] = { href: CROSS, apps: 1, version: 2 };
      await host.getComponentTreeV2({ cached: false }, CROSS);
      probes[CROSS] = new Error('gone');
      frameEval((expression, frame) => (expression.includes('__au_frame_probe__') ? probes[frame] : frame === CROSS ? new Error('gone') : null));
      await host.getComponentTreeV2({ cached: false }, CROSS);
      expect((await host.listFrames()).map((frame: { url: string | null }) => frame.url)).toEqual([null, IFRAME]);
      probes[CROSS] = { href: CROSS, apps: 1, version: 2 };
      expect((await host.listFrames()).map((frame: { url: string | null }) => frame.url)).toEqual([null, IFRAME, CROSS]);
    });

    it('lists the top frame and probes every other document once', async () => {
      expect(await host.listFrames()).toEqual([
        { url: null, label: 'Top frame (no Aurelia)', title: TOP, apps: 0, version: null, inspectable: true },
        { url: IFRAME, label: 'localhost:4173/', title: IFRAME, apps: 1, version: 2, inspectable: true },
        { url: CROSS, label: 'localhost:4174/ (cannot inspect)', title: CROSS, apps: 0, version: null, inspectable: false },
      ]);
      expect(evalMock().mock.calls.map(optionsOf)).toEqual([undefined, { frameURL: IFRAME }, { frameURL: CROSS }]);
    });

    it('labels an Aurelia top frame "Top frame", skips iframes without apps and de-duplicates documents', async () => {
      docs = [IFRAME, IFRAME, CROSS, TOP];
      probes[''] = { href: TOP, apps: 1, version: 2 };
      probes[CROSS] = { href: CROSS, apps: 0, version: null };
      const frames = await host.listFrames();
      expect(frames.map((frame: { label: string }) => frame.label)).toEqual(['Top frame', 'localhost:4173/']);
      expect(evalMock().mock.calls.length).toBe(3);
    });

    it('labels a frame by its current host and path and keeps the url DevTools evaluates it at', async () => {
      probes[CROSS] = { href: `${CROSS}moved`, apps: 1, version: 2 };
      const frames = await host.listFrames();
      expect(frames[2]).toEqual({ url: CROSS, label: 'localhost:4174/moved', title: `${CROSS}moved`, apps: 1, version: 2, inspectable: true });
    });

    it('runs no probe when the page has no iframe documents', async () => {
      docs = [TOP];
      const frames = await host.listFrames();
      expect(frames.map((frame: { url: string | null }) => frame.url)).toEqual([null]);
      expect(evalMock()).not.toHaveBeenCalled();
    });

    it('evaluates every call in the selected frame, and in the top frame again after selecting it', async () => {
      expect(await host.selectFrame(IFRAME, 'panel')).toBe(true);
      expect(chromeMock().runtime.sendMessage.mock.calls[0][0]).toEqual({ type: 'au-devtools:frame', tabId: 42, frameURL: IFRAME, surface: 'panel', reads: [null] });
      expect(host.frameURL).toBe(IFRAME);
      evalMock().mockClear();
      await host.getComponentTreeV2();
      await host.evaluateExpression('aui-1', 'x');
      await host.getDetectionState();
      await host.setPropertyPath('aui-1', ['a', 0], 1);
      await host.revealInElements('aui-1');
      expect(evalMock().mock.calls.map(optionsOf)).toEqual(Array(5).fill({ frameURL: IFRAME }));
      await host.selectFrame(null, 'panel');
      evalMock().mockClear();
      await host.getComponentTreeV2();
      expect(evalMock().mock.calls.map(optionsOf)).toEqual([undefined]);
    });

    it('calls inspectedWindow.eval in one helper only', () => {
      const source = readFileSync(join(import.meta.dir, '..', 'src', 'sidebar', 'sidebar-debug-host.ts'), 'utf8');
      expect(source.match(/inspectedWindow\.eval</g)?.length).toBe(2);
      expect(source.match(/inspectedWindow\.eval\(/g)).toBeNull();
    });

    it('falls back to the top frame and tells the consumer when the selected frame is gone', async () => {
      consumer.onFrameGone = mock();
      host.attach(consumer);
      await host.selectFrame(IFRAME, 'panel');
      frameEval(() => new Error('gone'));
      await host.getComponentTreeV2();
      expect(host.frameURL).toBeNull();
      expect(consumer.onFrameGone).toHaveBeenCalledTimes(1);
    });

    describe('a frame without a document', () => {
      let gone: Set<string>;
      let held: unknown;
      let questions: string[];
      const read = (frame?: string) => host.getComponentTreeV2({ cached: false }, frame);
      const tick = async (ms = 500) => {
        jest.advanceTimersByTime(ms);
        await flush();
      };
      const urls = async () => (await host.listFrames()).map((frame: { url: string | null }) => frame.url);

      beforeEach(async () => {
        gone = new Set();
        held = true;
        questions = [];
        probes[CROSS] = { href: CROSS, apps: 1, version: 2 };
        frameEval((expression, frame) => {
          if (gone.has(frame)) return new Error('gone');
          if (expression.includes('__au_frame_probe__')) return probes[frame];
          if (expression.includes('__au_holds_iframe__')) return questions.push(expression), held;
          return expression === 'performance.timeOrigin' ? 1 : null;
        });
        consumer.onFrameGone = mock();
        consumer.onFrameTreeChanged = mock();
        consumer.onSelectedFrameReloaded = mock();
        host.attach(consumer);
        await host.selectFrame(CROSS, 'panel');
      });
      afterEach(() => {
        host.detach();
        delete consumer.onFrameGone;
        delete consumer.onFrameTreeChanged;
        delete consumer.onSelectedFrameReloaded;
      });

      it('stays selected while the top page holds its iframe, with one question for all evals, and is read again when it answers', async () => {
        gone.add(CROSS);
        await Promise.all([read(), read(), read()]);
        expect([questions.length, host.frameURL, await host.awaitsFrame(CROSS)]).toEqual([1, CROSS, true]);
        await tick();
        gone.clear();
        await tick();
        expect([host.frameURL, await host.awaitsFrame(CROSS)]).toEqual([CROSS, false]);
        expect(consumer.onFrameTreeChanged.mock.calls).toEqual([[CROSS]]);
        const asked = questions.length;
        await tick(20000);
        expect([questions.length, consumer.onFrameGone.mock.calls.length]).toEqual([asked, 0]);
      });

      it('tells the reload when the frame answers with another document', async () => {
        let origin = 1;
        const answers = evalMock().getMockImplementation();
        evalMock().mockImplementation((expression: string, a: any, b: any) =>
          expression === 'performance.timeOrigin' && a?.frameURL === CROSS && !gone.size ? b(origin) : answers(expression, a, b));
        gone.add(CROSS);
        await read();
        origin = 2;
        gone.clear();
        await tick();
        expect(consumer.onSelectedFrameReloaded).toHaveBeenCalledTimes(1);
      });

      it.each([['holds no such iframe', false], ['cannot tell', new Error('no page')]])('is gone at once when the top page %s', async (_name, answer) => {
        held = answer;
        gone.add(CROSS);
        await read();
        expect([host.frameURL, consumer.onFrameGone.mock.calls.length]).toEqual([null, 1]);
        expect(await urls()).toEqual([null, IFRAME]);
      });

      it('is gone after 20 more tries, and at once when its iframe is removed meanwhile', async () => {
        gone.add(CROSS);
        await read();
        for (let i = 0; i < 19; i++) await tick();
        expect([host.frameURL, consumer.onFrameGone.mock.calls.length]).toEqual([CROSS, 0]);
        await tick();
        expect([host.frameURL, consumer.onFrameGone.mock.calls.length]).toEqual([null, 1]);

        gone.clear();
        await urls();
        await host.selectFrame(CROSS, 'panel');
        gone.add(CROSS);
        await read();
        held = false;
        await tick();
        expect([host.frameURL, consumer.onFrameGone.mock.calls.length]).toEqual([null, 2]);
      });

      it('stays in the frame list, also when the list is the first to miss it', async () => {
        expect(await urls()).toEqual([null, IFRAME, CROSS]);
        gone.add(CROSS);
        const frames = await host.listFrames();
        expect(frames[2]).toEqual({ url: CROSS, label: 'localhost:4174/', title: CROSS, apps: 1, version: 2, inspectable: true });
        expect(consumer.onFrameGone).not.toHaveBeenCalled();
        for (let i = 0; i < 20; i++) await tick();
        expect(consumer.onFrameGone).toHaveBeenCalledTimes(1);
        expect(await urls()).toEqual([null, IFRAME]);
      });

      it.each([['selected', () => undefined], ['only read', async () => {
        await host.selectFrame(null, 'panel');
        await host.readFrames([CROSS]);
      }]])('stays in the list while the top page is the only document left, and goes once its iframe is removed: %s', async (name, start) => {
        docs = [CROSS, TOP];
        await start();
        expect(await urls()).toEqual([null, CROSS]);
        docs = [TOP];
        gone.add(CROSS);
        expect(await urls()).toEqual([null, CROSS]);
        expect(consumer.onFrameGone).not.toHaveBeenCalled();
        held = false;
        await tick();
        expect(await urls()).toEqual([null]);
        expect(consumer.onFrameGone).toHaveBeenCalledTimes(name === 'selected' ? 1 : 0);
      });

      it('is gone at once when the list is the first to miss it and its iframe is removed', async () => {
        docs = [CROSS, TOP];
        await urls();
        docs = [TOP];
        gone.add(CROSS);
        held = false;
        expect(await urls()).toEqual([null]);
        expect(consumer.onFrameGone).toHaveBeenCalledTimes(1);
      });

      it('that is not the selected one tells only its row, when it answers and when the wait is over', async () => {
        await host.selectFrame(null, 'panel');
        await host.readFrames([CROSS]);
        for (const back of [true, false]) {
          consumer.onFrameTreeChanged.mockClear();
          gone.add(CROSS);
          await read(CROSS);
          if (back) gone.clear();
          for (let i = 0; i < 20; i++) await tick();
          expect(consumer.onFrameTreeChanged.mock.calls).toEqual([[CROSS]]);
        }
        expect(consumer.onFrameGone).not.toHaveBeenCalled();
        expect(await host.awaitsFrame(CROSS)).toBe(false);
      });

      it.each([['navigates', () => ChromeTest.triggerNavigated()], ['closes', () => host.detach()]])('is not waited for any more when the page %s', async (name, end) => {
        gone.add(CROSS);
        await read();
        if (name === 'navigates') frameEval((expression) => (expression === 'performance.timeOrigin' ? 2 : null));
        end();
        evalMock().mockClear();
        await tick(20000);
        expect(evalMock().mock.calls.filter((call: unknown[]) => optionsOf(call) || String(call[0]).includes('__au_holds_iframe__'))).toEqual([]);
        expect(consumer.onFrameGone).not.toHaveBeenCalled();
      });

      it.each(['E_NOTFOUND', 'E_FAILED', 'E_PROTOCOLERROR'])('leaves the check without an answer: %s', async (code) => {
        expect(await host.documentsChecked()).toBe(true);
        frameEval((_expression, frame) => (frame ? Object.assign(new Error('between two documents'), { code }) : 1));
        expect(await host.documentsChecked()).toBe(false);
        expect(consumer.onSelectedFrameReloaded).not.toHaveBeenCalled();
      });

      it('is told apart by the current address where the page can read it, else by the address it was loaded with', async () => {
        gone.add(CROSS);
        await read();
        const holds = (...iframes: unknown[]) => new Function('document', `return ${questions[0]}`)({ querySelectorAll: () => iframes });
        const at = (src: string, href?: string) => ({ src, get contentWindow() {
          if (href === undefined) throw new Error('cross-origin');
          return { location: { href } };
        } });
        expect([holds(at(CROSS)), holds(at(`${CROSS}#/users`)), holds(at('', CROSS)), holds(at(CROSS, 'about:blank')), holds(at(IFRAME, IFRAME), at(CROSS))]).toEqual(Array(5).fill(true));
        expect([holds(), holds(at(IFRAME)), holds(at('')), holds(at('about:blank', 'about:blank')), holds(at('', 'about:srcdoc')), holds(at(CROSS, `${CROSS}moved`))]).toEqual(Array(6).fill(false));
      });
    });

    it('goes back to the top frame on navigation', async () => {
      host.attach(consumer);
      await host.selectFrame(IFRAME, 'panel');
      ChromeTest.triggerNavigated();
      expect(host.frameURL).toBeNull();
    });

    describe('a frame that reloads', () => {
      let origins: Record<string, unknown>;
      let calls: string[];
      const batch = (name: string) => ({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'navigation', seq: 1, t: 0, payload: name }] } });
      const send = (name: string, documentId: string, url = CROSS, frameId = 3) => ChromeTest.triggerRuntimeMessage(batch(name), { tab: { id: 42 }, frameId, documentId, url });

      beforeEach(async () => {
        origins = { '': 1, [CROSS]: 10, [IFRAME]: 20 };
        calls = [];
        frameEval((expression, frame) => (expression === 'performance.timeOrigin' ? origins[frame] : null));
        consumer.onInspectedPageNavigated = mock(() => void calls.push('page'));
        consumer.onSelectedFrameReloaded = mock(() => void calls.push('frame'));
        consumer.onHookEvents = mock((events: any[]) => void calls.push(events[0].payload));
        host.attach(consumer);
        await host.selectFrame(CROSS, 'panel');
      });
      afterEach(() => {
        delete consumer.onSelectedFrameReloaded;
        host.detach();
      });

      it('is told once, before the batches of its new document', () => {
        send('old', 'A');
        origins[CROSS] = 11;
        send('start', 'B');
        send('end', 'B');
        expect(calls).toEqual(['old', 'frame', 'start', 'end']);
      });

      it('lets Editor read the scripts anew once more, for a class that no script leads to a file', async () => {
        const read = mock((done: (content: string) => void) => done('var a;'));
        Object.assign(chrome.devtools.inspectedWindow, { getResources: (done: (list: unknown[]) => void) => done([{ url: `${CROSS}app.js`, type: 'script', getContent: read }]) });
        frameEval((expression, frame) => (expression === 'performance.timeOrigin' ? origins[frame] : expression.includes('readyState') ? true : { text: 'class UserCard {}' }));
        const click = () => host.locateForEditor({ kind: 'service', containerId: 'root:0', name: 'UserCard' });
        for (const reads of [2, 2]) {
          expect(await click()).toHaveProperty('error');
          expect(read).toHaveBeenCalledTimes(reads);
        }
        origins[CROSS] = 11;
        await host.documentsChecked();
        for (const reads of [3, 3]) {
          expect(await click()).toHaveProperty('error');
          expect(read).toHaveBeenCalledTimes(reads);
        }
      });

      it('ends the picker of the old document and says so once', async () => {
        const frames: string[] = [];
        frameEval((expression, frame) => {
          if (expression === 'performance.timeOrigin') return origins[frame];
          if (expression.includes('getPickedComponentId')) frames.push(frame);
          return expression.includes('startPicker') ? { started: true, streaming: false } : null;
        });
        consumer.onPickerInterrupted = mock(() => void calls.push('picker'));
        await host.startPicker();
        await host.documentsChecked();
        expect([host.picking, calls]).toEqual([true, []]);
        origins[CROSS] = 11;
        await host.documentsChecked();
        jest.advanceTimersByTime(1000);
        expect([host.picking, calls, frames]).toEqual([false, ['frame', 'picker'], []]);
        origins[CROSS] = 12;
        await host.documentsChecked();
        expect(calls).toEqual(['frame', 'picker', 'frame']);
        delete consumer.onPickerInterrupted;
      });

      it('is told also when the old document sent no batch', () => {
        origins[CROSS] = 11;
        send('start', 'B');
        expect(calls).toEqual(['frame', 'start']);
      });

      it('is told when it loads another address', () => {
        send('old', 'A');
        origins[`${CROSS}users`] = 11;
        send('start', 'B', `${CROSS}users`);
        expect(calls).toEqual(['old', 'frame', 'start']);
        expect(host.frameURL).toBe(`${CROSS}users`);
      });

      it('is told by a check too, and not again by the batch that follows', async () => {
        origins[CROSS] = 11;
        await host.documentsChecked();
        send('start', 'B');
        await host.documentsChecked();
        expect(calls).toEqual(['frame', 'start']);
      });

      it('counts as the page alone when the whole page reloads, whichever is seen first', () => {
        send('old', 'A');
        Object.assign(origins, { '': 2, [CROSS]: 11 });
        send('start', 'B');
        ChromeTest.triggerNavigated();
        expect(calls).toEqual(['old', 'page']);
      });

      it('is not told for another frame, or for one of two frames with one address', async () => {
        send('old', 'A');
        send('other', 'C', IFRAME, 4);
        send('twin', 'D', CROSS, 5);
        send('old', 'A');
        send('twin', 'D', CROSS, 5);
        await host.selectFrame(IFRAME, 'panel');
        send('other', 'C', IFRAME, 4);
        expect(calls.filter((call) => call === 'frame' || call === 'page')).toEqual([]);
      });

      it('is looked at again with the next batch when it does not answer', () => {
        send('old', 'A');
        origins[CROSS] = undefined;
        send('start', 'B');
        origins[CROSS] = 11;
        send('end', 'B');
        expect(calls).toEqual(['old', 'start', 'frame', 'end']);
      });
    });

    it('reports new document resources, debounced', () => {
      let added: (resource: { type?: string }) => void = () => undefined;
      chromeMock().devtools.inspectedWindow.onResourceAdded = { addListener: (fn: typeof added) => (added = fn), removeListener: mock() };
      const listener = mock();
      const stop = host.onFrameDocumentAdded(listener);
      added({ type: 'document' });
      added({ type: 'script' });
      added({ type: 'document' });
      jest.advanceTimersByTime(299);
      expect(listener).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(listener).toHaveBeenCalledTimes(1);
      stop();
      delete chromeMock().devtools.inspectedWindow.onResourceAdded;
    });

    describe('frame rows of the panel', () => {
      const lastOptions = () => optionsOf(evalMock().mock.calls.at(-1));
      const lastExpression = () => String(evalMock().mock.calls.at(-1)[0]);

      it('reads a tree in the given frame whatever frame is selected', async () => {
        await host.selectFrame(IFRAME, 'panel');
        await host.getComponentTreeV2({ cached: false }, null);
        expect(lastOptions()).toBeUndefined();
        await host.selectFrame(null, 'panel');
        await host.getComponentTreeV2({ cached: false }, CROSS);
        expect(lastOptions()).toEqual({ frameURL: CROSS });
        await host.getComponentTreeV2({ cached: false });
        expect(lastOptions()).toBeUndefined();
      });

      it('highlights, clears and reveals a frame row in its frame by the raw id', async () => {
        await host.highlight(`aui-3@${CROSS}`);
        expect(lastOptions()).toEqual({ frameURL: CROSS });
        expect(lastExpression()).toContain('{"componentId":"aui-3"}');
        await host.highlight(null);
        expect(lastOptions()).toEqual({ frameURL: CROSS });
        await host.revealInElements(`aui-3@${CROSS}`);
        expect(lastOptions()).toEqual({ frameURL: CROSS });
        expect(lastExpression()).toContain('"aui-3"');
        await host.highlight('aui-3');
        expect(lastOptions()).toBeUndefined();
        await host.selectFrame(IFRAME, 'panel');
        await host.highlight('aui-3');
        expect(lastOptions()).toEqual({ frameURL: IFRAME });
        await host.highlight('aui-3@');
        expect(lastOptions()).toBeUndefined();
        expect(lastExpression()).toContain('{"componentId":"aui-3"}');
      });

      it('reads the frame owners in the top frame', async () => {
        await host.selectFrame(IFRAME, 'panel');
        frameEval((expression, frame) => (expression.includes('getFrameHosts') && frame === '' ? [{ src: CROSS, ownerId: 'aui-2' }] : null));
        expect(await host.getFrameHosts()).toEqual([{ src: CROSS, ownerId: 'aui-2' }]);
      });

      it('tells the DevTools page every frame the panel reads, with the top frame', async () => {
        await host.selectFrame(IFRAME, 'panel');
        await host.readFrames([CROSS]);
        expect(chromeMock().runtime.sendMessage.mock.calls.at(-1)[0]).toEqual({ type: 'au-devtools:frame', tabId: 42, frameURL: IFRAME, surface: 'panel', reads: [null, CROSS] });
        await host.selectFrame(null, 'panel');
        expect(chromeMock().runtime.sendMessage.mock.calls.at(-1)[0]).toEqual({ type: 'au-devtools:frame', tabId: 42, frameURL: null, surface: 'panel', reads: [null, CROSS] });
      });

      it('passes only tree changes of the other frames it reads, with their frame', async () => {
        const events = [{ kind: 'tree-changed', seq: 1, t: 0, payload: { added: [], removed: [] } }, { kind: 'update-counts', seq: 2, t: 0, payload: { counts: { 'aui-1': 1 } } }];
        consumer.onHookEvents = mock();
        consumer.onFrameTreeChanged = mock();
        host.attach(consumer);
        await host.selectFrame(IFRAME, 'panel');
        await host.readFrames([CROSS]);
        const send = (sender: unknown) => ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, events, dropped: 0 } }, sender);
        send({ tab: { id: 42 }, frameId: 4, url: `${CROSS}#/x` });
        send({ tab: { id: 42 }, frameId: 0, url: TOP });
        send({ tab: { id: 42 }, frameId: 5, url: 'http://localhost:4199/' });
        expect(consumer.onHookEvents).not.toHaveBeenCalled();
        expect(consumer.onFrameTreeChanged.mock.calls).toEqual([[CROSS], [null]]);
        send({ tab: { id: 42 }, frameId: 3, url: IFRAME });
        expect(consumer.onHookEvents).toHaveBeenCalledTimes(1);
      });
    });

    describe('hook batches from the selected frame', () => {
      const batch = { source: 'aurelia-devtools-hook', v: 1, events: [{ kind: 'tree-changed', seq: 1, t: 0, payload: { added: [], removed: [] } }], dropped: 0 };
      const send = (sender: unknown) => ChromeTest.triggerRuntimeMessage({ type: 'au-devtools:events', batch }, sender);

      beforeEach(async () => {
        consumer.onHookEvents = mock();
        host.attach(consumer);
        await host.selectFrame(IFRAME, 'panel');
      });

      it('accepts the selected iframe by url without its hash and drops the top frame', () => {
        send({ tab: { id: 42 }, frameId: 3, url: 'http://localhost:4173/#/users' });
        send({ tab: { id: 42 }, frameId: 0, url: TOP });
        send({ tab: { id: 42 }, frameId: 4, url: CROSS });
        expect(consumer.onHookEvents).toHaveBeenCalledTimes(1);
      });

      it('follows the frame to a new url once its frame id is known', () => {
        send({ tab: { id: 42 }, frameId: 3, url: IFRAME });
        send({ tab: { id: 42 }, frameId: 3, url: 'http://localhost:4173/users' });
        expect(consumer.onHookEvents).toHaveBeenCalledTimes(2);
        expect(host.frameURL).toBe('http://localhost:4173/users');
      });
    });

    describe('sidebar following the Elements selection', () => {
      const SELECTION = '__au_selection_frame__';

      beforeEach(() => {
        consumer.followSelectionFrame = true;
      });

      it('evaluates the selection in the same-origin iframe that owns $0', async () => {
        frameEval((expression, frame) => (expression.includes(SELECTION) ? { top: TOP, url: IFRAME } : frame === IFRAME ? { customElementInfo: { name: 'counter' } } : null));
        host.attach(consumer);
        ChromeTest.triggerSelectionChanged();
        await flush();
        expect(host.frameURL).toBe(IFRAME);
        expect(chromeMock().runtime.sendMessage.mock.calls[0][0]).toMatchObject({ type: 'au-devtools:frame', frameURL: IFRAME, surface: 'sidebar' });
        expect(consumer.onElementPicked).toHaveBeenCalledWith({ customElementInfo: { name: 'counter' } });
      });

      it('names a same-origin iframe by the url it loaded, where DevTools still finds it after a pushState', async () => {
        host.attach(consumer);
        ChromeTest.triggerSelectionChanged();
        await flush();
        const expression = evalMock().mock.calls.map((call: unknown[]) => String(call[0])).find((source: string) => source.includes(SELECTION));
        const ownerDocument = { location: { href: `${IFRAME}moved` }, defaultView: { performance: { getEntriesByType: (type: string) => (type === 'navigation' ? [{ name: IFRAME }] : []) } } };
        expect(new Function('$0', `return ${expression}`)({ ownerDocument })).toEqual({ top: location.href, url: IFRAME, current: `${IFRAME}moved` });
      });

      describe('after a pushState in a same-origin iframe', () => {
        const MOVED = `${IFRAME}moved`;
        const selectIn = (answering: string) =>
          frameEval((expression, frame) => {
            if (expression.includes(SELECTION)) return frame === '' ? { top: TOP, url: IFRAME, current: MOVED } : frame === answering ? true : new Error('gone');
            return frame === answering ? { customElementInfo: { name: 'user-card' } } : frame ? new Error('gone') : null;
          });
        beforeEach(() => {
          consumer.onFrameGone = mock();
          consumer.onFrameChanged = mock();
        });
        const select = async () => {
          ChromeTest.triggerSelectionChanged();
          await flush();
        };

        it('keeps the loaded url while DevTools answers there', async () => {
          selectIn(IFRAME);
          host.attach(consumer);
          await select();
          expect(host.frameURL).toBe(IFRAME);
          expect(consumer.onElementPicked).toHaveBeenCalledWith({ customElementInfo: { name: 'user-card' } });
        });

        it('uses the current url when DevTools moved the frame there, and leaves the loaded url unmarked', async () => {
          selectIn(MOVED);
          host.attach(consumer);
          await select();
          expect(host.frameURL).toBe(MOVED);
          expect(consumer.onElementPicked).toHaveBeenCalledWith({ customElementInfo: { name: 'user-card' } });
          expect(consumer.onFrameGone).not.toHaveBeenCalled();
          expect((host as any).goneFrames.has(IFRAME)).toBe(false);
        });

        it('finds the frame of $0 again when DevTools stops answering at the selected url, before falling back to the top frame', async () => {
          selectIn(IFRAME);
          host.attach(consumer);
          await select();
          expect(host.frameURL).toBe(IFRAME);
          selectIn(MOVED);
          await host.getComponentTreeV2({ cached: false });
          await flush();
          expect(host.frameURL).toBe(MOVED);
          expect(consumer.onFrameGone).not.toHaveBeenCalled();
          expect(consumer.onElementPicked).toHaveBeenCalledTimes(2);
        });

        it('falls back to the top frame when $0 is in no frame DevTools answers', async () => {
          selectIn(IFRAME);
          host.attach(consumer);
          await select();
          selectIn('nowhere');
          await host.getComponentTreeV2({ cached: false });
          await flush();
          expect(host.frameURL).toBeNull();
          expect(consumer.onFrameGone).toHaveBeenCalledTimes(1);
        });
      });

      it('asks each other document for $0 when the top frame cannot see it', async () => {
        frameEval((expression, frame) => {
          if (expression.includes(SELECTION)) return frame ? frame === CROSS : { top: TOP };
          return frame === CROSS ? { customElementInfo: { name: 'app' } } : null;
        });
        host.attach(consumer);
        ChromeTest.triggerSelectionChanged();
        await flush();
        expect(host.frameURL).toBe(CROSS);
        expect(consumer.onElementPicked).toHaveBeenCalledWith({ customElementInfo: { name: 'app' } });
      });

      it('stays on the top frame for a top-frame element without messaging the DevTools page', async () => {
        frameEval((expression) => (expression.includes(SELECTION) ? { top: TOP, url: null } : { customElementInfo: { name: 'app' } }));
        host.attach(consumer);
        ChromeTest.triggerSelectionChanged();
        await flush();
        expect(host.frameURL).toBeNull();
        expect(chromeMock().runtime.sendMessage).not.toHaveBeenCalled();
        expect(consumer.onElementPicked).toHaveBeenCalledWith({ customElementInfo: { name: 'app' } });
      });

      it('lets a pick win over a read of $0 that is still looking for its frame', async () => {
        const where: Array<() => void> = [];
        host.attach(consumer);
        const answers = evalMock().getMockImplementation();
        evalMock().mockImplementation((expression: string, a: any, b: any) =>
          expression.includes(SELECTION) ? where.push(() => answers(expression, a, b)) : answers(expression, a, b));
        host.refreshSelection();
        expect(where).toHaveLength(1);
        consumer.onComponentPicked = mock();
        const before = evalMock().mock.calls.length;
        (host as any).takeHookBatch({ batch: { events: [{ kind: 'picked', payload: { componentId: 'aui-2' } }] } }, { frameId: 0 });
        expect(consumer.onComponentPicked).toHaveBeenCalledTimes(1);
        where[0]();
        await flush();
        expect(evalMock().mock.calls.length).toBe(before);
        delete consumer.onComponentPicked;
      });

      it('leaves the panel on its frame: without followSelectionFrame the selection is read in the current frame', async () => {
        consumer.followSelectionFrame = false;
        frameEval((expression) => (expression.includes(SELECTION) ? { top: TOP, url: IFRAME } : null));
        host.attach(consumer);
        ChromeTest.triggerSelectionChanged();
        await flush();
        expect(host.frameURL).toBeNull();
        expect(evalMock().mock.calls.some((call: unknown[]) => String(call[0]).includes(SELECTION))).toBe(false);
      });
    });
  });

  describe('following the Elements selection', () => {
    const select = async (target: Element) => {
      (globalThis as any).$0 = target;
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      host.attach(consumer);
      ChromeTest.triggerSelectionChanged();
      for (let i = 0; i < 4; i++) await Promise.resolve();
    };

    afterEach(() => {
      delete (globalThis as any).$0;
      delete (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      document.body.innerHTML = '';
    });

    it('reports an element outside any component with its label', async () => {
      (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getCustomElementInfo: () => null };
      await select(document.body);
      expect(consumer.onElementPicked).toHaveBeenCalledWith({ customElementInfo: null, customAttributesInfo: [], __selectedElement: 'body' });
    });

    it('labels an element inside a component with its first class, or its id', async () => {
      document.body.innerHTML = '<user-card><div class="card wide"></div><p id="intro" class="lead"></p></user-card>';
      const card = document.querySelector('user-card')!;
      (card as any).$au = { 'au:resource:custom-element': {} };
      (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { getCustomElementInfo: (el: Element) => (el === card ? { customElementInfo: { name: 'user-card' }, customAttributesInfo: [] } : null) };
      await select(card.querySelector('div')!);
      expect(consumer.onElementPicked.mock.calls[0][0]).toMatchObject({ __selectedElement: 'div.card', __isBindingContext: true });
      consumer.onElementPicked.mockClear();
      ChromeTest.reset();
      host = new SidebarDebugHostClass();
      await select(card.querySelector('p')!);
      expect(consumer.onElementPicked.mock.calls[0][0]).toMatchObject({ __selectedElement: 'p#intro', __isBindingContext: true });
    });

    it('asks the hook for the bindings on an element inside a component, not on the host', async () => {
      document.body.innerHTML = '<counter-el><button class="increment"></button></counter-el>';
      const counter = document.querySelector('counter-el')!;
      const button = counter.querySelector('button')!;
      (counter as any).$au = { 'au:resource:custom-element': {} };
      const own = [{ id: 'binding-0', type: 'listener', expression: 'increment()', target: 'click' }];
      const bindingsOn = mock((node: Node, componentHost: Node) => (node === button && componentHost === counter ? own : null));
      (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = { bindingsOn, getCustomElementInfo: (el: Element) => (el === counter ? { customElementInfo: { name: 'counter' }, customAttributesInfo: [] } : null) };
      await select(button);
      expect(consumer.onElementPicked.mock.calls[0][0].__ownBindings).toEqual(own);
      consumer.onElementPicked.mockClear();
      ChromeTest.reset();
      host = new SidebarDebugHostClass();
      await select(counter);
      expect(consumer.onElementPicked.mock.calls[0][0].__ownBindings).toBeUndefined();
    });
  });
});
