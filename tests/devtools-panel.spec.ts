import { describe, it, expect, beforeEach, afterEach, mock, spyOn, jest } from 'bun:test';
import './setup';
import { importFresh } from './helpers';
import { LAST_SELECTION_EVENT, LAST_SELECTION_KEY, OPEN_REQUEST_EVENT, OPEN_REQUEST_KEY, SELECTION_REPORT_EVENT, WATCH_RESTORED_EVENT } from '@/shared/types';

type Listener = (...args: any[]) => void;
const event = () => {
  const listeners: Listener[] = [];
  return { addListener: (fn: Listener) => listeners.push(fn), fire: (...args: any[]) => listeners.forEach((fn) => fn(...args)) };
};

function installChrome(panelOverrides: Record<string, unknown> = {}) {
  const panel = { show: mock(), onShown: event(), onHidden: event(), ...panelOverrides };
  const pane = { setPage: mock(), onShown: event(), onHidden: event() };
  const sourcesPane = { setPage: mock(), onShown: event(), onHidden: event() };
  const onMessage = event();
  const chrome = {
    runtime: { id: 'test', onMessage, onConnect: event(), getURL: (path: string) => path },
    devtools: {
      inspectedWindow: { tabId: 7, eval: mock() },
      panels: {
        create: mock((_title: string, _icon: string, _page: string, callback: (p: unknown) => void) => callback(panel)),
        elements: { onSelectionChanged: event(), createSidebarPane: mock((_title: string, callback: (p: unknown) => void) => callback(pane)) },
        sources: { onSelectionChanged: event(), createSidebarPane: mock((_title: string, callback: (p: unknown) => void) => callback(sourcesPane)) },
      },
      network: { onNavigated: event() },
    },
  };
  (globalThis as any).chrome = chrome;
  const send = (message: unknown, sender: unknown = {}, respond?: (reply: unknown) => void) => {
    let response: unknown;
    onMessage.fire(message, sender, (reply: unknown) => {
      response = reply;
      respond?.(reply);
    });
    return response;
  };
  return { chrome, panel, pane, sourcesPane, send };
}

// document.readyState gets no answer from the mocks of real-timer tests: the detection timers of a navigation would outlive their test
type Send = ReturnType<typeof installChrome>['send'];

// the page script never tears down; drop the window listeners each import adds, or later spec files' storage events reach a gone chrome mock
const pageListeners: Array<Parameters<Window['addEventListener']>> = [];
const addListener = window.addEventListener;
beforeEach(() => {
  window.addEventListener = ((...args: Parameters<Window['addEventListener']>) => {
    pageListeners.push(args);
    addListener.apply(window, args);
  }) as Window['addEventListener'];
});
afterEach(() => {
  window.addEventListener = addListener;
  for (const args of pageListeners.splice(0)) window.removeEventListener(...args);
});

describe('devtools page: Aurelia panel', () => {
  let original: unknown;

  beforeEach(() => {
    original = (globalThis as any).chrome;
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
  });

  it('creates the Aurelia panel once with panel.html', async () => {
    const { chrome } = installChrome();
    await importFresh('@/devtools/devtools');
    expect(chrome.devtools.panels.create).toHaveBeenCalledTimes(1);
    expect(chrome.devtools.panels.create.mock.calls[0][0]).toBe('Aurelia');
    expect(chrome.devtools.panels.create.mock.calls[0][2]).toBe('panel.html');
  });

  it('does not answer open-panel messages: only inspectAurelia() opens the panel', async () => {
    delete (window as any)[OPEN_REQUEST_KEY];
    const { panel, send } = installChrome();
    await importFresh('@/devtools/devtools');
    expect(send({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-1' })).toBeUndefined();
    expect(panel.show).not.toHaveBeenCalled();
    panel.onShown.fire(window);
    expect((window as any)[OPEN_REQUEST_KEY]).toBeUndefined();
  });

  it('dispatches au-devtools:visibility on the panel window', async () => {
    const { panel } = installChrome();
    await importFresh('@/devtools/devtools');
    const seen: boolean[] = [];
    const listener = (e: Event) => seen.push((e as CustomEvent).detail.visible);
    window.addEventListener('au-devtools:visibility', listener);
    panel.onShown.fire(window);
    panel.onHidden.fire();
    window.removeEventListener('au-devtools:visibility', listener);
    expect(seen).toEqual([true, false]);
  });

  it('installs the page hook when the panel is shown', async () => {
    const { chrome, panel } = installChrome();
    await importFresh('@/devtools/devtools');
    chrome.devtools.inspectedWindow.eval.mockClear();
    panel.onShown.fire(window);
    const expressions = chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]));
    expect(expressions.some((expression: string) => expression.includes('__au_devtools_installed__'))).toBe(true);
  });

  it('re-checks the hook only for a port from the inspected tab', async () => {
    const { chrome } = installChrome();
    await importFresh('@/devtools/devtools');
    const connect = (sender: unknown) => {
      chrome.devtools.inspectedWindow.eval.mockClear();
      chrome.runtime.onConnect.fire({ sender });
      return chrome.devtools.inspectedWindow.eval.mock.calls.length;
    };
    expect(connect({ tab: { id: 8 } })).toBe(0);
    expect(connect({})).toBe(0);
    expect(connect({ tab: { id: 7 } })).toBeGreaterThan(0);
  });
});

describe('devtools page: inspect requests from the page', () => {
  let original: unknown;

  beforeEach(() => {
    original = (globalThis as any).chrome;
    delete (window as any)[OPEN_REQUEST_KEY];
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
  });

  const batch = (...kinds: string[]) => ({
    type: 'au-devtools:events',
    batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: kinds.map((kind) => ({ kind, seq: 0, t: 0, payload: { componentId: 'aui-3' } })) },
  });
  const top = { tab: { id: 7 }, frameId: 0, url: 'http://localhost/' };
  const request = () => (window as any)[OPEN_REQUEST_KEY];

  it('shows the panel and delivers the request on its first show', async () => {
    const { panel, send } = installChrome();
    await importFresh('@/devtools/devtools');
    send(batch('inspect-request'), top);
    expect(panel.show).toHaveBeenCalledTimes(1);
    expect(request()).toBeUndefined();

    const seen: number[] = [];
    const listener = () => seen.push(1);
    window.addEventListener(OPEN_REQUEST_EVENT, listener);
    panel.onShown.fire(window);
    window.removeEventListener(OPEN_REQUEST_EVENT, listener);
    expect(request()).toEqual({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-3', frameUrl: null });
    expect(seen).toEqual([1]);
  });

  it('delivers at once with the frame URL once the panel window exists', async () => {
    const { panel, send } = installChrome();
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    send(batch('inspect-request'), { tab: { id: 7 }, frameId: 3, url: 'http://localhost:4174/' });
    expect(panel.show).not.toHaveBeenCalled();
    expect(request()).toEqual({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-3', frameUrl: 'http://localhost:4174/' });
  });

  it('ignores other tabs and other event kinds', async () => {
    const { panel, send } = installChrome();
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    send(batch('inspect-request'), { tab: { id: 8 }, frameId: 0 });
    send(batch('tree-changed', 'picked'), top);
    expect(panel.show).not.toHaveBeenCalled();
    expect(request()).toBeUndefined();
  });
});

describe('devtools page: streaming follows visibility', () => {
  let original: unknown;
  let originalFetch: typeof fetch;

  beforeEach(() => {
    original = (globalThis as any).chrome;
    originalFetch = globalThis.fetch;
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
    globalThis.fetch = originalFetch;
  });

  const streamingCalls = (chrome: any) =>
    chrome.devtools.inspectedWindow.eval.mock.calls
      .map((call: unknown[]) => String(call[0]).match(/setStreaming\((true|false)\)/)?.[1])
      .filter(Boolean);

  it('dispatches au-devtools:visibility on the sidebar window', async () => {
    const { pane } = installChrome();
    await importFresh('@/devtools/devtools');
    const seen: boolean[] = [];
    const listener = (e: Event) => seen.push((e as CustomEvent).detail.visible);
    window.addEventListener('au-devtools:visibility', listener);
    pane.onShown.fire(window);
    pane.onHidden.fire();
    window.removeEventListener('au-devtools:visibility', listener);
    expect(seen).toEqual([true, false]);
  });

  it('streams while the panel or the sidebar is visible and stops only when both are hidden', async () => {
    const { chrome, panel, pane } = installChrome();
    await importFresh('@/devtools/devtools');

    panel.onShown.fire(window);
    expect(streamingCalls(chrome)).toEqual(['true']);
    pane.onShown.fire(window);
    panel.onHidden.fire();
    expect(streamingCalls(chrome)).toEqual(['true']);
    pane.onHidden.fire();
    expect(streamingCalls(chrome)).toEqual(['true', 'false']);
    pane.onShown.fire(window);
    expect(streamingCalls(chrome)).toEqual(['true', 'false', 'true']);
  });

  it('turns streaming on before it tells the panel it is shown, so what the panel reads then is followed by pushes', async () => {
    const { chrome, panel } = installChrome();
    await importFresh('@/devtools/devtools');
    let streamingWhenShown: string[] = [];
    const listener = () => (streamingWhenShown = streamingCalls(chrome));
    window.addEventListener('au-devtools:visibility', listener);
    panel.onShown.fire(window);
    window.removeEventListener('au-devtools:visibility', listener);
    expect(streamingWhenShown).toEqual(['true']);
  });

  it('turns streaming on again after the hook is reinstalled while a view is visible', async () => {
    const { chrome, panel } = installChrome();
    globalThis.fetch = mock(async () => ({ text: async () => 'HOOK_SOURCE' })) as any;
    let installed = true;
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, callback?: (r: unknown) => void) => {
      if (expression === 'document.readyState') return;
      if (expression.includes('__au_devtools_installed__')) callback?.(installed);
      else callback?.(undefined);
    });
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    chrome.devtools.inspectedWindow.eval.mockClear();

    installed = false;
    chrome.devtools.network.onNavigated.fire('http://x/');
    await new Promise((r) => setTimeout(r, 0));

    const expressions = chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]));
    const sourceAt = expressions.findIndex((e: string) => e.startsWith('HOOK_SOURCE'));
    expect(sourceAt).toBeGreaterThan(-1);
    expect(expressions.slice(sourceAt).some((e: string) => e.includes('setStreaming(true)'))).toBe(true);
  });

  it('a same-document navigation keeps the hook: unchanged timeOrigin skips the reinstall check', async () => {
    const { chrome, panel } = installChrome();
    globalThis.fetch = mock(async () => ({ text: async () => 'HOOK_SOURCE' })) as any;
    let origin = 1733480000000.5;
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, callback?: (r: unknown) => void) => {
      if (expression === 'document.readyState') return;
      if (expression === 'performance.timeOrigin') callback?.(origin);
      else if (expression.includes('__au_devtools_installed__')) callback?.(false);
      else callback?.(undefined);
    });
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    await new Promise((r) => setTimeout(r, 0));
    const checks = () => chrome.devtools.inspectedWindow.eval.mock.calls.filter((call: unknown[]) => String(call[0]).includes('__au_devtools_installed__')).length;
    const before = checks();

    chrome.devtools.network.onNavigated.fire('http://x/users/1');
    await new Promise((r) => setTimeout(r, 0));
    expect(checks()).toBe(before);

    origin = 1733480099999.25;
    chrome.devtools.network.onNavigated.fire('http://x/');
    await new Promise((r) => setTimeout(r, 0));
    expect(checks()).toBeGreaterThan(before);
  });
});

describe('devtools page: preferences applied to the hook', () => {
  let original: unknown;
  let originalFetch: typeof fetch;

  beforeEach(() => {
    original = (globalThis as any).chrome;
    originalFetch = globalThis.fetch;
    localStorage.clear();
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
    globalThis.fetch = originalFetch;
    localStorage.clear();
  });

  const tick = () => new Promise((r) => setTimeout(r, 0));
  const trackCalls = (chrome: any) =>
    chrome.devtools.inspectedWindow.eval.mock.calls
      .map((call: unknown[]) => String(call[0]).match(/configurePerformanceTrack\((\{[^)]*\})\)/)?.[1])
      .filter(Boolean);

  function withHookInstall(chrome: any, evalResult: (expression: string) => [unknown, unknown?] = () => [undefined]) {
    globalThis.fetch = mock(async () => ({ text: async () => 'HOOK_SOURCE' })) as any;
    const state = { installed: false };
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, callback?: (r: unknown, e?: unknown) => void) => {
      if (expression === 'document.readyState') return;
      if (expression.includes('__au_devtools_installed__')) callback?.(state.installed);
      else if (expression.startsWith('HOOK_SOURCE')) {
        state.installed = true;
        callback?.(undefined);
      } else callback?.(...evalResult(expression));
    });
    return state;
  }

  function withPort(chrome: any) {
    const ports: any[] = [];
    chrome.runtime.connect = mock((info: { name: string }) => {
      const listeners: Array<() => void> = [];
      const port = { name: info.name, onDisconnect: { addListener: (fn: () => void) => listeners.push(fn) }, disconnect: () => listeners.forEach((fn) => fn()) };
      ports.push(port);
      return port;
    });
    return ports;
  }

  it('applies the stored flag once per hook install, also after navigation with no surface open', async () => {
    localStorage.setItem('au-devtools.performanceTrack', 'true');
    const { chrome } = installChrome();
    withPort(chrome);
    const state = withHookInstall(chrome);
    await importFresh('@/devtools/devtools');
    await tick();
    expect(trackCalls(chrome)).toEqual(['{"enabled":true}']);

    state.installed = false;
    chrome.devtools.inspectedWindow.eval.mockClear();
    chrome.devtools.network.onNavigated.fire('http://x/');
    await tick();
    expect(trackCalls(chrome)).toEqual(['{"enabled":true}']);
  });

  it('applies the stored flag when DevTools reopens on a page whose hook is already installed', async () => {
    localStorage.setItem('au-devtools.performanceTrack', 'true');
    const { chrome } = installChrome();
    withPort(chrome);
    const state = withHookInstall(chrome);
    state.installed = true;
    await importFresh('@/devtools/devtools');
    await tick();
    expect(trackCalls(chrome)).toContain('{"enabled":true}');
    expect(chrome.devtools.inspectedWindow.eval.mock.calls.some((call: unknown[]) => String(call[0]).startsWith('HOOK_SOURCE'))).toBe(false);
  });

  it('sends enabled false when the pref is off', async () => {
    const { chrome } = installChrome();
    withPort(chrome);
    withHookInstall(chrome);
    await importFresh('@/devtools/devtools');
    await tick();
    expect(trackCalls(chrome)).toEqual(['{"enabled":false}']);
  });

  it('applies a storage change for the key', async () => {
    const { chrome } = installChrome();
    withPort(chrome);
    withHookInstall(chrome);
    // Earlier imports of the module keep their window listeners, so take this import's listener directly
    let onStorage: (event: StorageEvent) => void = () => undefined;
    const add = spyOn(window, 'addEventListener').mockImplementation(((type: string, fn: any) => {
      if (type === 'storage') onStorage = fn;
    }) as any);
    await importFresh('@/devtools/devtools');
    add.mockRestore();
    await tick();
    chrome.devtools.inspectedWindow.eval.mockClear();
    onStorage(new StorageEvent('storage', { key: 'au-devtools.performanceTrack', newValue: 'false' }));
    onStorage(new StorageEvent('storage', { key: 'au-devtools.theme', newValue: 'dark' }));
    expect(trackCalls(chrome)).toEqual(['{"enabled":false}']);
  });

  it('ignores a failing evaluation and keeps the pref', async () => {
    localStorage.setItem('au-devtools.performanceTrack', 'true');
    const { chrome } = installChrome();
    withPort(chrome);
    withHookInstall(chrome, () => [undefined, { isException: true, value: 'boom' }]);
    await importFresh('@/devtools/devtools');
    await tick();
    expect(trackCalls(chrome)).toEqual(['{"enabled":true}']);
    expect(localStorage.getItem('au-devtools.performanceTrack')).toBe('true');
  });

  const updateCalls = (chrome: any) =>
    chrome.devtools.inspectedWindow.eval.mock.calls
      .map((call: unknown[]) => String(call[0]).match(/enableUpdateHighlight\((true|false), (true|false)\)/)?.slice(1).join(', '))
      .filter(Boolean);

  it('applies the update highlight pref after every hook install, including navigation', async () => {
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    const { chrome } = installChrome();
    withPort(chrome);
    const state = withHookInstall(chrome);
    await importFresh('@/devtools/devtools');
    await tick();
    expect(updateCalls(chrome)).toEqual(['true, false']);

    state.installed = false;
    chrome.devtools.inspectedWindow.eval.mockClear();
    chrome.devtools.network.onNavigated.fire('http://x/');
    await tick();
    expect(updateCalls(chrome)).toEqual(['true, false']);
  });

  it.each([
    [null, 'true'],
    ['true', 'true'],
    ['false', 'false'],
  ])('with record origins stored as %p, sends %s after every hook install, including navigation', async (stored, sent) => {
    if (stored) localStorage.setItem('au-devtools.recordOrigins', stored);
    else localStorage.removeItem('au-devtools.recordOrigins');
    const originCalls = (chrome: any) =>
      chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]).match(/setOriginCapture\((true|false)\)/)?.[1]).filter(Boolean);
    const { chrome } = installChrome();
    withPort(chrome);
    const state = withHookInstall(chrome);
    await importFresh('@/devtools/devtools');
    await tick();
    expect(originCalls(chrome)).toEqual([sent]);

    state.installed = false;
    chrome.devtools.inspectedWindow.eval.mockClear();
    chrome.devtools.network.onNavigated.fire('http://x/');
    await tick();
    expect(originCalls(chrome)).toEqual([sent]);
    localStorage.removeItem('au-devtools.recordOrigins');
  });

  it('sends the stored Hide values pattern after a hook install and on its storage change', async () => {
    localStorage.setItem('au-devtools.hideKeys', 'email');
    const hideCalls = (chrome: any) => chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]).match(/setHideKeys\(("[^"]*")\)/)?.[1]).filter(Boolean);
    const { chrome } = installChrome();
    withPort(chrome);
    withHookInstall(chrome);
    let onStorage: (event: StorageEvent) => void = () => undefined;
    const add = spyOn(window, 'addEventListener').mockImplementation(((type: string, fn: any) => {
      if (type === 'storage') onStorage = fn;
    }) as any);
    await importFresh('@/devtools/devtools');
    add.mockRestore();
    await tick();
    expect(hideCalls(chrome)).toEqual(['"email"']);
    chrome.devtools.inspectedWindow.eval.mockClear();
    localStorage.setItem('au-devtools.hideKeys', '');
    onStorage(new StorageEvent('storage', { key: 'au-devtools.hideKeys', newValue: '' }));
    expect(hideCalls(chrome)).toEqual(['""']);
    localStorage.removeItem('au-devtools.hideKeys');
  });

  it('a new document gets the hook, the stored settings and streaming in one step, so no row is recorded without them', async () => {
    localStorage.setItem('au-devtools.excludeRules', JSON.stringify([{ on: 'event', layer: 'events', title: 'click' }]));
    localStorage.setItem('au-devtools.hideKeys', 'token');
    const { chrome, panel } = installChrome();
    withPort(chrome);
    const state = withHookInstall(chrome);
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    await tick();

    state.installed = false;
    chrome.devtools.inspectedWindow.eval.mockClear();
    chrome.devtools.network.onNavigated.fire('http://x/');
    await tick();
    const steps = chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0])).filter((expression: string) => /HOOK_SOURCE|setExcludeRules|setHideKeys|setStreaming/.test(expression));
    expect(steps).toHaveLength(1);
    const at = ['HOOK_SOURCE', 'setHideKeys(', 'setExcludeRules([{"on":"event","layer":"events","title":"click"}])', 'setStreaming(true)'].map((text) => steps[0].indexOf(text));
    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((x, y) => x - y));
  });

  it('sends the stored exclude rules after a hook install and on their storage change', async () => {
    const rules = [{ on: 'event', layer: 'events', title: 'input' }];
    localStorage.setItem('au-devtools.excludeRules', JSON.stringify(rules));
    const ruleCalls = (chrome: any) => chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]).match(/setExcludeRules\((\[.*?\])\)/)?.[1]).filter(Boolean);
    const { chrome } = installChrome();
    withPort(chrome);
    withHookInstall(chrome);
    let onStorage: (event: StorageEvent) => void = () => undefined;
    const add = spyOn(window, 'addEventListener').mockImplementation(((type: string, fn: any) => {
      if (type === 'storage') onStorage = fn;
    }) as any);
    await importFresh('@/devtools/devtools');
    add.mockRestore();
    await tick();
    expect(ruleCalls(chrome)).toEqual([JSON.stringify(rules)]);
    chrome.devtools.inspectedWindow.eval.mockClear();
    localStorage.removeItem('au-devtools.excludeRules');
    onStorage(new StorageEvent('storage', { key: 'au-devtools.excludeRules', newValue: null }));
    expect(ruleCalls(chrome)).toEqual(['[]']);
  });

  it('applies an update highlight storage change', async () => {
    const { chrome } = installChrome();
    withPort(chrome);
    withHookInstall(chrome);
    let onStorage: (event: StorageEvent) => void = () => undefined;
    const add = spyOn(window, 'addEventListener').mockImplementation(((type: string, fn: any) => {
      if (type === 'storage') onStorage = fn;
    }) as any);
    await importFresh('@/devtools/devtools');
    add.mockRestore();
    await tick();
    expect(updateCalls(chrome)).toEqual(['false, false']);
    chrome.devtools.inspectedWindow.eval.mockClear();
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    onStorage(new StorageEvent('storage', { key: 'au-devtools.updateHighlight', newValue: 'true' }));
    expect(updateCalls(chrome)).toEqual(['true, false']);
    chrome.devtools.inspectedWindow.eval.mockClear();
    localStorage.setItem('au-devtools.updateOutline', 'true');
    onStorage(new StorageEvent('storage', { key: 'au-devtools.updateOutline', newValue: 'true' }));
    expect(updateCalls(chrome)).toEqual(['true, true']);
    localStorage.removeItem('au-devtools.updateOutline');
  });

  it('opens a lifetime port for the inspected tab and re-applies the prefs after it reconnects', async () => {
    localStorage.setItem('au-devtools.performanceTrack', 'true');
    const { chrome } = installChrome();
    const ports = withPort(chrome);
    withHookInstall(chrome);
    await importFresh('@/devtools/devtools');
    await tick();
    expect(ports.map((p) => p.name)).toEqual(['au-devtools-page:7']);
    chrome.devtools.inspectedWindow.eval.mockClear();
    ports[0].disconnect();
    expect(ports.map((p) => p.name)).toEqual(['au-devtools-page:7', 'au-devtools-page:7']);
    expect(trackCalls(chrome)).toEqual(['{"enabled":true}']);
  });
});

describe('devtools page: frames', () => {
  let original: unknown;
  let originalFetch: typeof fetch;
  const IFRAME = 'http://localhost:4173/';
  const OTHER = 'http://localhost:4174/';
  const tick = () => new Promise((r) => setTimeout(r, 0));

  beforeEach(() => {
    original = (globalThis as any).chrome;
    originalFetch = globalThis.fetch;
    localStorage.clear();
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
    globalThis.fetch = originalFetch;
    localStorage.clear();
  });

  // calls as [expression, frameURL or null]; installed tracks the hook per frame ('' is the top frame)
  function withFrames(chrome: any) {
    globalThis.fetch = mock(async () => ({ text: async () => 'HOOK_SOURCE' })) as any;
    const installed: Record<string, boolean> = { '': true };
    const calls: Array<[string, string | null]> = [];
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, a?: unknown, b?: unknown) => {
      const callback = (typeof a === 'function' ? a : b) as ((r: unknown) => void) | undefined;
      const frame = a && typeof a === 'object' ? (a as { frameURL: string }).frameURL : '';
      if (expression === 'document.readyState') return;
      calls.push([expression, frame || null]);
      if (expression.includes('__au_devtools_installed__')) callback?.(installed[frame] === true);
      else if (expression.startsWith('HOOK_SOURCE')) {
        installed[frame] = true;
        callback?.(undefined);
      } else callback?.(undefined);
    });
    return { installed, calls };
  }

  function select(chrome: any, frameURL: string | null, surface = 'panel', tabId = 7): Promise<unknown> {
    return new Promise((resolve) => {
      (chrome.runtime.onMessage as any).fire({ type: 'au-devtools:frame', tabId, frameURL, surface }, {}, resolve);
      setTimeout(() => resolve(undefined), 50);
    });
  }

  const inFrame = (calls: Array<[string, string | null]>, frame: string | null, pattern: RegExp) =>
    calls.filter(([expression, at]) => at === frame && pattern.test(expression)).map(([expression]) => expression.match(pattern)![0]);

  it('installs the hook in the chosen frame, streams there and re-applies the stored settings there', async () => {
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    const { chrome, panel } = installChrome();
    const { calls } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    await tick();
    calls.length = 0;

    expect(await select(chrome, IFRAME)).toEqual({ installed: true });
    expect(calls.some(([expression, at]) => expression.startsWith('HOOK_SOURCE') && at === IFRAME)).toBe(true);
    expect(inFrame(calls, IFRAME, /setStreaming\((true|false)\)/)).toEqual(['setStreaming(true)']);
    expect(inFrame(calls, IFRAME, /enableUpdateHighlight\((true|false), (true|false)\)/)).toEqual(['enableUpdateHighlight(true, false)']);
    expect(inFrame(calls, null, /setStreaming\((true|false)\)/)).toEqual(['setStreaming(false)']);
    expect(inFrame(calls, null, /enableUpdateHighlight\((true|false), (true|false)\)/)).toEqual(['enableUpdateHighlight(false, false)']);
  });

  it('lets agents change the app only in the top page, off by default, at once and whatever frame the panel reads', async () => {
    const { chrome, panel } = installChrome();
    const { calls } = withFrames(chrome);
    let onStorage: (event: StorageEvent) => void = () => undefined;
    const add = spyOn(window, 'addEventListener').mockImplementation(((type: string, fn: any) => {
      if (type === 'storage') onStorage = fn;
    }) as any);
    await importFresh('@/devtools/devtools');
    add.mockRestore();
    panel.onShown.fire(window);
    await tick();
    const allow = /allowAgentActions\((true|false)\)/;
    expect(new Set(inFrame(calls, null, allow))).toEqual(new Set(['allowAgentActions(false)']));
    calls.length = 0;
    await select(chrome, IFRAME);
    expect(inFrame(calls, null, allow)).toEqual([]);
    for (const on of ['true', 'false']) {
      localStorage.setItem('au-devtools.agentActions', on);
      onStorage(new StorageEvent('storage', { key: 'au-devtools.agentActions', newValue: on }));
    }
    localStorage.removeItem('au-devtools.agentActions');
    expect(inFrame(calls, null, allow)).toEqual(['allowAgentActions(true)', 'allowAgentActions(false)']);
    expect(inFrame(calls, IFRAME, allow)).toEqual([]);
  });

  it('keeps the top frame while the sidebar still inspects it, and moves streaming between iframes', async () => {
    const { chrome, panel, pane } = installChrome();
    const { calls } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    pane.onShown.fire(window);
    await select(chrome, IFRAME);
    calls.length = 0;

    await select(chrome, OTHER);
    expect(inFrame(calls, IFRAME, /setStreaming\((true|false)\)/)).toEqual(['setStreaming(false)']);
    expect(inFrame(calls, OTHER, /setStreaming\((true|false)\)/)).toEqual(['setStreaming(true)']);
    expect(inFrame(calls, null, /setStreaming\((true|false)\)/)).toEqual([]);
  });

  it('streams in every frame the panel reads and turns a frame off when the panel stops reading it', async () => {
    const { chrome, panel } = installChrome();
    const { calls } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    await tick();
    calls.length = 0;

    const read = (frameURL: string | null, reads: Array<string | null>) =>
      new Promise((resolve) => (chrome.runtime.onMessage as any).fire({ type: 'au-devtools:frame', tabId: 7, frameURL, surface: 'panel', reads }, {}, resolve));
    expect(await read(IFRAME, [null, OTHER])).toEqual({ installed: true });
    expect(calls.some(([expression, at]) => expression.startsWith('HOOK_SOURCE') && at === OTHER)).toBe(true);
    expect(inFrame(calls, OTHER, /setStreaming\((true|false)\)/)).toEqual(['setStreaming(true)']);
    expect(inFrame(calls, IFRAME, /setStreaming\((true|false)\)/)).toEqual(['setStreaming(true)']);
    expect(inFrame(calls, null, /setStreaming\((true|false)\)/)).toEqual([]);
    calls.length = 0;

    await read(IFRAME, [null]);
    expect(inFrame(calls, OTHER, /setStreaming\((true|false)\)/)).toEqual(['setStreaming(false)']);
    expect(inFrame(calls, null, /setStreaming\((true|false)\)/)).toEqual([]);
  });

  it('ignores a frame request for another tab', async () => {
    const { chrome } = installChrome();
    const { calls } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    calls.length = 0;
    expect(await select(chrome, IFRAME, 'panel', 8)).toBeUndefined();
    expect(calls.filter(([, at]) => at === IFRAME)).toEqual([]);
  });

  it('goes back to the top frame on navigation', async () => {
    const { chrome, panel } = installChrome();
    const { calls, installed } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    await select(chrome, IFRAME);
    calls.length = 0;
    installed[''] = false;
    chrome.devtools.network.onNavigated.fire('http://x/');
    await tick();
    expect(calls.some(([expression, at]) => expression.startsWith('HOOK_SOURCE') && at === null)).toBe(true);
    expect(calls.filter(([, at]) => at === IFRAME)).toEqual([]);
  });

  it('marks the page detected only for detections from the top frame', async () => {
    const { chrome } = installChrome();
    const { calls } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    calls.length = 0;
    (chrome.runtime.onMessage as any).fire({ aureliaDetected: true, version: 2 }, { tab: { id: 7 }, frameId: 3 });
    expect(calls).toEqual([]);
    (chrome.runtime.onMessage as any).fire({ aureliaDetected: true, version: 2 }, { tab: { id: 7 }, frameId: 0 });
    expect(calls.length).toBeGreaterThan(0);
  });

  it('ignores detections from another tab', async () => {
    const { chrome } = installChrome();
    const { calls } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    calls.length = 0;
    (chrome.runtime.onMessage as any).fire({ aureliaDetected: true, version: 2 }, { tab: { id: 8 }, frameId: 0 });
    expect(calls).toEqual([]);
  });

  it('splices only 1 or 2 as the detected version, never page text', async () => {
    const { chrome } = installChrome();
    const { calls } = withFrames(chrome);
    await importFresh('@/devtools/devtools');
    calls.length = 0;
    (chrome.runtime.onMessage as any).fire({ aureliaDetected: true, version: '2;alert(1)' }, { tab: { id: 7 }, frameId: 0 });
    const marks = calls.map(([expression]) => expression).filter((expression) => expression.includes("__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected'"));
    expect(marks.length).toBe(1);
    expect(marks[0]).toContain('__AURELIA_DEVTOOLS_DETECTED_VERSION__ = null;');
    expect(marks[0]).not.toContain('alert');
  });
});

describe('devtools page: watches after a reload', () => {
  let original: unknown;

  beforeEach(() => {
    original = (globalThis as any).chrome;
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
  });

  const watch = { type: 'au-devtools:property-watch', tabId: 7, frameURL: null, componentId: 'aui-2', path: 'value', state: { log: true, break: true } };
  const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

  async function open() {
    const { chrome, panel, send } = installChrome();
    const state = { document: 1, origin: 'http://localhost', id: 'aui-2', fails: false };
    const calls: string[] = [];
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, a?: unknown, b?: unknown) => {
      const callback = (typeof a === 'function' ? a : b) as ((r: unknown) => void) | undefined;
      if (expression === 'document.readyState') return;
      if (expression.includes('setPropertyWatch')) {
        calls.push(expression.match(/setPropertyWatch\?\.\((.*)\)/)![1]);
        callback?.({ log: true, break: true });
      } else if (expression === 'performance.timeOrigin') callback?.(state.document);
      else if (expression === 'location.origin') callback?.(state.origin);
      else if (expression.includes('getComponentTreeV2')) {
        const tree = state.fails ? { error: 'boom' } : { apps: [{ componentId: 'aui-1', name: 'app', children: [{ componentId: state.id, name: 'counter', children: [] }] }] };
        const page = { __AURELIA_DEVTOOLS_GLOBAL_HOOK__: { getComponentTreeV2: () => tree } };
        callback?.(new Function('globalThis', 'performance', `return ${expression}`)(page, { timeOrigin: state.document }));
      }
      else callback?.(expression.includes('__au_devtools_installed__') || undefined);
    });
    await importFresh('@/devtools/devtools');
    panel.onShown.fire(window);
    const navigate = async (next: Partial<typeof state>) => {
      Object.assign(state, next);
      chrome.devtools.network.onNavigated.fire('http://localhost/');
      await settle();
    };
    return { calls, navigate, send, state };
  }

  it('sets the watch again on the new document and tells the panel', async () => {
    const { calls, navigate, send } = await open();
    const restored: unknown[] = [];
    const listener = (e: Event) => restored.push((e as CustomEvent).detail);
    window.addEventListener(WATCH_RESTORED_EVENT, listener);
    send(watch);
    await settle();
    await navigate({ document: 2, id: 'aui-9' });
    window.removeEventListener(WATCH_RESTORED_EVENT, listener);
    expect(calls).toEqual(['"aui-9", "value", {"log":true,"break":true}']);
    expect(restored).toEqual([{ componentId: 'aui-9', frameUrl: null }]);
  });

  it('sets a watch again that changed while the page could not read its tree', async () => {
    const { calls, navigate, send, state } = await open();
    send(watch);
    await settle();
    state.fails = true;
    send({ ...watch, state: { log: true, break: false } });
    await settle();
    await navigate({ document: 2, id: 'aui-9', fails: false });
    expect(calls).toEqual(['"aui-9", "value", {"log":true,"break":false}']);
  });

  it('sets nothing on a pushState, for another tab or on another origin', async () => {
    const { calls, navigate, send } = await open();
    send({ ...watch, tabId: 8 });
    await settle();
    await navigate({ document: 2 });
    send(watch);
    await settle();
    await navigate({});
    await navigate({ document: 3, origin: 'http://other' });
    expect(calls).toEqual([]);
  });

  it('forgets a watch whose component the hook reports as removed, in the inspected tab only', async () => {
    const { calls, navigate, send } = await open();
    const removed = { type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'tree-changed', seq: 1, t: 0, payload: { added: [], removed: ['aui-2'] } }] } };
    send(watch);
    await settle();
    send(removed, { tab: { id: 8 }, frameId: 0 });
    await navigate({ document: 2 });
    expect(calls.length).toBe(1);
    send(removed, { tab: { id: 7 }, frameId: 0, url: 'http://localhost/' });
    await navigate({ document: 3 });
    expect(calls.length).toBe(1);
  });
});

describe('devtools page: DevTools link handler', () => {
  let original: unknown;
  let originalFetch: typeof fetch;

  beforeEach(() => {
    original = (globalThis as any).chrome;
    originalFetch = globalThis.fetch;
    localStorage.clear();
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
    globalThis.fetch = originalFetch;
    localStorage.clear();
  });

  function withLinkApis(chrome: any) {
    const setOpenResourceHandler = mock();
    const openResource = mock((_url: string, _line: number, _column: number, callback?: (status: unknown) => void) => callback?.({}));
    Object.assign(chrome.devtools.panels, { setOpenResourceHandler, openResource });
    chrome.devtools.inspectedWindow.getResources = (callback: (resources: unknown[]) => void) => callback([]);
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, callback?: (result: unknown) => void) => {
      if (expression === 'location.origin') callback?.('http://localhost:4173');
      if (expression === 'performance.timeOrigin') callback?.(undefined);
    });
    const requests: string[] = [];
    globalThis.fetch = mock(async (url: string) => {
      requests.push(String(url));
      return String(url).endsWith('com.chrome.devtools.json')
        ? new Response(JSON.stringify({ workspace: { root: 'C:/dev/app', uuid: 'x' } }))
        : new Response('', { status: String(url).includes('/api/file/') ? 200 : 404 });
    }) as any;
    return { setOpenResourceHandler, openResource, requests };
  }

  it('registers one handler without a URL scheme', async () => {
    const { chrome } = installChrome();
    const { setOpenResourceHandler } = withLinkApis(chrome);
    await importFresh('@/devtools/devtools');
    expect(setOpenResourceHandler).toHaveBeenCalledTimes(1);
    expect(setOpenResourceHandler.mock.calls[0]).toHaveLength(1);
    expect(typeof setOpenResourceHandler.mock.calls[0][0]).toBe('function');
  });

  it('loads without the API in older Chrome', async () => {
    installChrome();
    await importFresh('@/devtools/devtools');
  });

  it('reads the detected root once per origin until the page navigates', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: '', preset: 'jetbrains', template: '' }));
    const { chrome } = installChrome();
    const { setOpenResourceHandler, requests } = withLinkApis(chrome);
    await importFresh('@/devtools/devtools');
    const handle = setOpenResourceHandler.mock.calls[0][0];
    expect(await handle({ url: 'http://localhost:4173/src/main.ts' }, 3, 2)).toEqual({ opened: 'editor', url: 'http://localhost:63342/api/file/C:/dev/app/src/main.ts:3:2' });
    await handle({ url: 'http://localhost:4173/src/app.ts' }, 1, 1);
    const manifests = () => requests.filter((url) => url.endsWith('com.chrome.devtools.json'));
    expect(manifests()).toEqual(['http://localhost:4173/.well-known/appspecific/com.chrome.devtools.json']);
    chrome.devtools.network.onNavigated.fire('http://localhost:4173/');
    await handle({ url: 'http://localhost:4173/src/app.ts' }, 1, 1);
    expect(manifests()).toHaveLength(2);
  });

  it('falls back to Sources with 0-based positions', async () => {
    const { chrome } = installChrome();
    const { setOpenResourceHandler, openResource } = withLinkApis(chrome);
    await importFresh('@/devtools/devtools');
    const handle = setOpenResourceHandler.mock.calls[0][0];
    expect(await handle({ url: 'https://cdn.example.com/lib.css' }, 4, 2)).toEqual({ opened: 'sources', reason: 'other-origin' });
    expect(openResource.mock.calls[0].slice(0, 3)).toEqual(['https://cdn.example.com/lib.css', 3, 1]);
  });

  it('hands custom-scheme editor links to the inspected tab', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/dev/app', preset: 'vscode', template: '' }));
    const { chrome } = installChrome();
    const { setOpenResourceHandler } = withLinkApis(chrome);
    (chrome as any).tabs = { update: mock(async () => ({})) };
    await importFresh('@/devtools/devtools');
    const handle = setOpenResourceHandler.mock.calls[0][0];
    await handle({ url: 'http://localhost:4173/src/main.ts' }, 3, 2);
    expect((chrome as any).tabs.update.mock.calls).toEqual([[7, { url: 'vscode://file/C:/dev/app/src/main.ts:3:2' }]]);
  });

  it('is registered only by the devtools page', async () => {
    const { Glob } = await import('bun');
    const files: string[] = [];
    for await (const file of new Glob('src/**/*.ts').scan('.')) {
      if ((await Bun.file(file).text()).includes('setOpenResourceHandler')) files.push(file.replaceAll('\\', '/'));
    }
    expect(files).toEqual(['src/devtools/devtools.ts']);
  });
});

describe('devtools page: detection after navigation', () => {
  let original: unknown;
  let originalFetch: typeof fetch;

  beforeEach(() => {
    original = (globalThis as any).chrome;
    originalFetch = globalThis.fetch;
    globalThis.fetch = mock(async () => ({ text: async () => 'HOOK_SOURCE' })) as any;
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
    (globalThis as any).chrome = original;
    globalThis.fetch = originalFetch;
  });

  const isDetection = (expression: string) => expression.includes("querySelector('[aurelia-app]')");

  async function navigateWith(readyStates: () => string) {
    const { chrome } = installChrome();
    const calls = { readyState: 0, detection: 0 };
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, callback?: (r: unknown) => void) => {
      if (expression === 'document.readyState') {
        calls.readyState++;
        callback?.(readyStates());
      } else if (isDetection(expression)) {
        calls.detection++;
        callback?.({ status: 'not-found', version: null });
      } else callback?.(undefined);
    });
    await importFresh('@/devtools/devtools');
    calls.detection = 0;
    return { chrome, calls, navigate: () => chrome.devtools.network.onNavigated.fire('http://x/') };
  }

  it('runs the detection check once the page is complete plus 1 s', async () => {
    let polls = 0;
    const { calls, navigate } = await navigateWith(() => (++polls < 3 ? 'loading' : 'complete'));
    navigate();
    jest.advanceTimersByTime(500);
    expect(calls.readyState).toBe(3);
    jest.advanceTimersByTime(999);
    expect(calls.detection).toBe(0);
    jest.advanceTimersByTime(1);
    expect(calls.detection).toBe(1);
  });

  it('lets a newer navigation cancel the pending check', async () => {
    const { calls, navigate } = await navigateWith(() => 'complete');
    navigate();
    jest.advanceTimersByTime(500);
    navigate();
    jest.advanceTimersByTime(5000);
    expect(calls.detection).toBe(1);
  });

  it('polls for at most 10 s and then checks anyway', async () => {
    const { calls, navigate } = await navigateWith(() => 'loading');
    navigate();
    jest.advanceTimersByTime(30000);
    expect(calls.readyState).toBeLessThanOrEqual(41);
    expect(calls.detection).toBe(1);
  });
});

describe('devtools page: Sources pane', () => {
  let original: unknown;

  beforeEach(() => {
    original = (globalThis as any).chrome;
  });

  afterEach(() => {
    (globalThis as any).chrome = original;
  });

  const surfaceWindow = () => Object.assign(new EventTarget(), { document }) as unknown as Window & Record<string, unknown>;
  const report = (win: EventTarget, componentId: string, frameUrl: string | null = null) =>
    win.dispatchEvent(new CustomEvent(SELECTION_REPORT_EVENT, { detail: { componentId, frameUrl } }));

  it('creates an Aurelia pane in Sources with sources.html', async () => {
    const { chrome, sourcesPane } = installChrome();
    await importFresh('@/devtools/devtools');
    expect(chrome.devtools.panels.sources.createSidebarPane.mock.calls[0][0]).toBe('Aurelia');
    expect(sourcesPane.setPage).toHaveBeenCalledWith('../sources.html');
  });

  it('hands the last selection of the panel or the Elements pane to the Sources pane when it shows', async () => {
    const { panel, pane, sourcesPane } = installChrome();
    await importFresh('@/devtools/devtools');
    const panelWindow = surfaceWindow();
    const paneWindow = surfaceWindow();
    const sourcesWindow = surfaceWindow();
    panel.onShown.fire(panelWindow);
    pane.onShown.fire(paneWindow);
    report(panelWindow, 'aui-1');
    report(paneWindow, 'aui-2', 'http://localhost:4173/frame.html');

    let delivered = 0;
    sourcesWindow.addEventListener(LAST_SELECTION_EVENT, () => delivered++);
    sourcesPane.onShown.fire(sourcesWindow);
    expect(sourcesWindow[LAST_SELECTION_KEY]).toEqual({ componentId: 'aui-2', frameUrl: 'http://localhost:4173/frame.html' });
    expect(delivered).toBe(1);

    report(panelWindow, 'aui-3');
    sourcesPane.onHidden.fire();
    sourcesPane.onShown.fire(sourcesWindow);
    expect(sourcesWindow[LAST_SELECTION_KEY]).toEqual({ componentId: 'aui-3', frameUrl: null });
    expect(delivered).toBe(2);
  });

  it('a component shown by the Sources pane (the paused frame this) never becomes the last selection', async () => {
    const { panel, sourcesPane } = installChrome();
    await importFresh('@/devtools/devtools');
    const panelWindow = surfaceWindow();
    const sourcesWindow = surfaceWindow();
    panel.onShown.fire(panelWindow);
    report(panelWindow, 'aui-2');
    sourcesPane.onShown.fire(sourcesWindow);
    report(sourcesWindow, 'aui-1');
    sourcesPane.onHidden.fire();
    sourcesPane.onShown.fire(sourcesWindow);
    expect(sourcesWindow[LAST_SELECTION_KEY]).toEqual({ componentId: 'aui-2', frameUrl: null });
  });

  it('delivers nothing before any selection', async () => {
    const { sourcesPane } = installChrome();
    await importFresh('@/devtools/devtools');
    const sourcesWindow = surfaceWindow();
    let delivered = 0;
    sourcesWindow.addEventListener(LAST_SELECTION_EVENT, () => delivered++);
    sourcesPane.onShown.fire(sourcesWindow);
    expect(delivered).toBe(0);
  });

  it('streams while the Sources pane is shown', async () => {
    const { chrome, sourcesPane } = installChrome();
    await importFresh('@/devtools/devtools');
    const sourcesWindow = surfaceWindow();
    const streaming = () => chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]).match(/setStreaming\((true|false)\)/)?.[1]).filter(Boolean);
    sourcesPane.onShown.fire(sourcesWindow);
    sourcesPane.onHidden.fire();
    expect(streaming()).toEqual(['true', 'false']);
  });

  it('reaches the hook through globalThis, so a paused frame local named window cannot shadow it', async () => {
    const { chrome, sourcesPane } = installChrome();
    await importFresh('@/devtools/devtools');
    sourcesPane.onShown.fire(surfaceWindow());
    const expressions = chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]));
    expect(expressions.filter((expression: string) => /\bwindow\.__AURELIA_DEVTOOLS_GLOBAL_HOOK__/.test(expression))).toEqual([]);
  });

  it('forgets the selection when the page navigates', async () => {
    const { chrome, panel, sourcesPane } = installChrome();
    let origin = 1;
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, callback?: (r: unknown) => void) => callback?.(expression === 'performance.timeOrigin' ? origin : undefined));
    await importFresh('@/devtools/devtools');
    const panelWindow = surfaceWindow();
    panel.onShown.fire(panelWindow);
    report(panelWindow, 'aui-1');
    origin = 2;
    chrome.devtools.network.onNavigated.fire('http://x/');
    await new Promise((r) => setTimeout(r, 0));
    const sourcesWindow = surfaceWindow();
    sourcesPane.onShown.fire(sourcesWindow);
    expect(sourcesWindow[LAST_SELECTION_KEY]).toBeUndefined();
  });
});

describe('devtools page: judgement of the agent tools', () => {
  const realTimeout = globalThis.setTimeout;
  const timers: Array<ReturnType<typeof setTimeout>> = [];
  let original: unknown;
  let originalFetch: typeof fetch;

  beforeEach(() => {
    original = (globalThis as any).chrome;
    originalFetch = globalThis.fetch;
    globalThis.setTimeout = ((...args: Parameters<typeof setTimeout>) => {
      const timer = realTimeout(...args);
      timers.push(timer);
      return timer;
    }) as typeof setTimeout;
  });

  // The page script's timers read the global chrome, so they would call into the mock of the next test
  afterEach(() => {
    timers.splice(0).forEach(clearTimeout);
    globalThis.setTimeout = realTimeout;
    (globalThis as any).chrome = original;
    globalThis.fetch = originalFetch;
  });

  const top = { tab: { id: 7 }, frameId: 0, url: 'http://localhost/' };
  const wanted = (payload: unknown = null) => ({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'agents-wanted', seq: 0, t: 0, payload }] } });
  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  // page: the timeOrigin of a document that still needs the script, or null
  async function setUp() {
    const page = { origin: 100 as number | null, answers: true };
    const { chrome, send, panel } = installChrome();
    const fetched = mock(async (file: string) => ({ text: async () => `SOURCE ${file}` }));
    globalThis.fetch = fetched as any;
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, ...rest: any[]) => {
      if (expression === 'document.readyState' || (!page.answers && expression.includes('hook-agents'))) return;
      const callback = rest.at(-1);
      if (typeof callback !== 'function') return;
      if (expression === 'performance.timeOrigin') callback(page.origin);
      else if (expression.includes('provideAgents')) callback(page.origin);
      else callback(expression.includes('__au_devtools_installed__') ? true : undefined);
    });
    await importFresh('@/devtools/devtools');
    const evaluated = () => chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0])).filter((expression: string) => expression.startsWith('SOURCE'));
    return { page, chrome, send, panel, fetched, evaluated };
  }

  it('evaluates its own file without a panel, once per document, whatever the payload holds', async () => {
    const { send, panel, evaluated, chrome } = await setUp();
    send(wanted({ file: 'evil.js', code: 'steal()' }), top);
    send(wanted('steal()'), top);
    await settle();
    send(wanted(), top);
    await settle();
    expect(evaluated()).toEqual(['SOURCE build/hook-agents.js']);
    expect(chrome.devtools.inspectedWindow.eval.mock.calls.some((call: unknown[]) => String(call[0]).includes('steal'))).toBe(false);
    expect(panel.show).not.toHaveBeenCalled();
  });

  describe('package versions', () => {
    const VITE = 'http://localhost:5199';
    const dep = (name: string) => `${VITE}/node_modules/.vite/deps/${name}.js?v=1`;
    const PROVE = 'provideVersions';

    async function vitePage() {
      const versions: Record<string, string> = { aurelia: '2.0.1', '@aurelia/router': '2.0.0' };
      const setup = await setUp();
      const { chrome, fetched, page } = setup;
      const loaded = [`${VITE}/@vite/client`, dep('aurelia')];
      const added = event();
      const answer = chrome.devtools.inspectedWindow.eval.getMockImplementation()!;
      Object.assign(chrome.devtools.inspectedWindow, {
        onResourceAdded: added,
        getResources: (done: (resources: unknown[]) => void) => done([{ url: `${VITE}/`, type: 'document' }, ...loaded.map((url) => ({ url, type: 'script' }))]),
      });
      chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, ...rest: any[]) => {
        const done = rest.at(-1);
        if (expression.includes('getApps')) done({ origin: page.origin ?? 100, apps: [{ version: 2 }] });
        else if (expression === 'location.origin') done(VITE);
        else if (expression.includes('getEntriesByName')) done(loaded);
        else answer(expression, ...rest);
      });
      fetched.mockImplementation(async (file: string) => {
        const name = /node_modules\/(.+)\/package\.json$/.exec(file)?.[1];
        return (name ? { ok: true, headers: new Headers({ 'Content-Type': 'application/json' }), json: async () => ({ name, version: versions[name] }) } : { text: async () => `SOURCE ${file}` }) as any;
      });
      const evals = () => chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0])).filter((expression: string) => expression.startsWith('SOURCE') || expression.includes(PROVE));
      return { ...setup, loaded, evals, addResource: (url: string) => added.fire({ url, type: 'script' }) };
    }

    it('hands the proven versions over before the script, so the first answer has them', async () => {
      const { send, evals } = await vitePage();
      send(wanted(), top);
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(evals().length).toBe(2);
      expect(evals()[0]).toContain('"exact":{"2":"2.0.1"},"mixed":[]');
      expect(evals()[0]).toContain('performance.timeOrigin === 100');
      expect(evals()[1]).toBe('SOURCE build/hook-agents.js');
    });

    it('proves again once more packages load or the page asks again, and nothing before an agent asked', async () => {
      const { page, send, loaded, evals, addResource } = await vitePage();
      loaded.push(dep('@aurelia_router'));
      addResource(dep('@aurelia_router'));
      await new Promise((resolve) => setTimeout(resolve, 600));
      expect(evals()).toEqual([]);
      loaded.pop();
      send(wanted(), top);
      await new Promise((resolve) => setTimeout(resolve, 20));
      loaded.push(dep('@aurelia_router'));
      addResource(`${VITE}/src/app.ts`);
      addResource(dep('@aurelia_router'));
      await new Promise((resolve) => setTimeout(resolve, 600));
      expect(evals().length).toBe(3);
      expect(evals()[2]).toContain('@aurelia/router is 2.0.0, but Aurelia is 2.0.1');
      page.origin = null;
      send(wanted(), top);
      await new Promise((resolve) => setTimeout(resolve, 600));
      expect(evals().length).toBe(4);
      expect(evals()[3]).toContain(PROVE);
    });
  });

  describe('a recording of an agent over a reload', () => {
    const signal = (kind: string, payload: unknown = null) => ({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind, seq: 0, t: 0, payload }] } });
    async function withRecording(read: unknown = { origin: 'http://localhost', kept: '[1]' }) {
      const setup = await setUp();
      const { chrome, page } = setup;
      const reload = mock((_options: { injectedScript: string }) => {});
      Object.assign(chrome.devtools.inspectedWindow, { reload });
      const answer = chrome.devtools.inspectedWindow.eval.getMockImplementation()!;
      chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, ...rest: any[]) => (expression.includes('getAgentRecording') ? rest.at(-1)(read) : answer(expression, ...rest)));
      await settle();
      const provided = () => chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0])).filter((expression: string) => expression.includes('provideAgentRecording'));
      const goTo = async (url: string) => {
        page.origin = page.origin! + 1;
        chrome.devtools.network.onNavigated.fire(url);
        setup.send(wanted(), top);
        await settle();
      };
      return { ...setup, reload, provided, goTo };
    }

    it('reloads with its own configuration, whatever the payload holds, and only for the top frame', async () => {
      const { send, reload } = await withRecording();
      send(signal('agents-reload'), { ...top, frameId: 3 });
      send(signal('agents-reload'), { ...top, tab: { id: 8 } });
      await settle();
      expect(reload).not.toHaveBeenCalled();
      send(signal('agents-reload', { layers: ['evil'] }), top);
      await settle();
      expect(reload.mock.calls).toEqual([[{ injectedScript: 'if (window === window.top) {\nwindow.__AURELIA_DEVTOOLS_RECORD_ON_START__ = {"profile":true,"agent":true};\nSOURCE build/prehook.js;\nSOURCE build/hook.js;\n}' }]]);
    });

    it('runs one more full collection for an agent when five rounds leave something', async () => {
      const { chrome, send } = await setUp();
      const answer = chrome.devtools.inspectedWindow.eval.getMockImplementation()!;
      const run: string[] = [];
      chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, ...rest: any[]) => {
        const step = ['collectLeakGarbage', 'finishLeakCheck', 'queryObjects'].find((name) => expression.includes(name));
        if (!step) return answer(expression, ...rest);
        run.push(step);
        rest.at(-1)(1);
      });
      send(signal('agents-leak-finish'), top);
      await settle();
      expect(run).toEqual([...Array(5).fill('collectLeakGarbage'), 'queryObjects', 'collectLeakGarbage', 'finishLeakCheck']);
    });

    it('runs the steps of an agent\'s leak check in the top frame, collecting until nothing is left', async () => {
      const { chrome, send } = await setUp();
      const answer = chrome.devtools.inspectedWindow.eval.getMockImplementation()!;
      const run: string[] = [];
      let left = 2;
      chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, ...rest: any[]) => {
        const step = ['nextLeakCheck', 'collectLeakGarbage', 'finishLeakCheck'].find((name) => expression.includes(name));
        if (!step) return answer(expression, ...rest);
        run.push(step);
        rest.at(-1)(step === 'collectLeakGarbage' ? left-- : {});
      });
      for (const kind of ['agents-leak-next', 'agents-leak-finish']) {
        send(signal(kind), { ...top, frameId: 3 });
        send(signal(kind), { ...top, tab: { id: 8 } });
      }
      await settle();
      expect(run).toEqual([]);
      send(signal('agents-leak-next'), top);
      expect(run).toEqual(['nextLeakCheck']);
      send(signal('agents-leak-finish'), top);
      await settle();
      expect(run.slice(1)).toEqual(['collectLeakGarbage', 'collectLeakGarbage', 'collectLeakGarbage', 'finishLeakCheck']);
    });

    it('hands the last recording to the next document of the same origin, before the script', async () => {
      const { send, provided, goTo, chrome } = await withRecording();
      send(wanted(), top);
      await settle();
      expect(provided()).toEqual([]);
      send(signal('agents-recorded'), top);
      await goTo('http://localhost/users');
      expect(provided().length).toBe(1);
      expect(provided()[0]).toContain('location.origin === "http://localhost" &&');
      expect(provided()[0]).toContain('hook.provideAgentRecording("[1]")');
      const order = chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]));
      expect(order.lastIndexOf(provided()[0])).toBeLessThan(order.lastIndexOf('SOURCE build/hook-agents.js'));
    });

    it('drops it on another origin, also for the way back', async () => {
      const { send, provided, goTo } = await withRecording();
      send(signal('agents-recorded'), top);
      await goTo('http://localhost.example/');
      await goTo('http://localhost/');
      expect(provided()).toEqual([]);
    });

    it('keeps nothing when the page holds none', async () => {
      const { send, provided, goTo } = await withRecording(null);
      send(signal('agents-recorded'), top);
      await goTo('http://localhost/');
      expect(provided()).toEqual([]);
    });
  });

  describe('what an agent asks for', () => {
    const PAGE = 'http://localhost:5000';
    const CLASS = 'class Counter { value = 0; }';
    const MAP = JSON.stringify({ version: 3, sources: ['../src/counter.ts'], mappings: 'AAAA;EAWE' });
    const ask = (payload: unknown) => ({ type: 'au-devtools:events', batch: { source: 'aurelia-devtools-hook', v: 1, dropped: 0, events: [{ kind: 'agents-ask', seq: 0, t: 0, payload }] } });
    const script = (text = CLASS, map = 'app.js.map') => `var a;\n  ${text}\n${map && `//# sourceMappingURL=${map}`}`;

    async function page(scripts: Record<string, string>, text: unknown = CLASS) {
      const setup = await setUp();
      const { chrome, fetched } = setup;
      const answer = chrome.devtools.inspectedWindow.eval.getMockImplementation()!;
      Object.assign(chrome.devtools.inspectedWindow, { getResources: (done: (list: unknown[]) => void) => done(Object.entries(scripts).map(([url, content]) => ({ url, type: 'script', getContent: (read: (content: string) => void) => read(content) }))) });
      chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, ...rest: any[]) => (expression.includes('getComponentType') ? rest.at(-1)({ document: 100, origin: PAGE, text }) : answer(expression, ...rest)));
      fetched.mockImplementation(async (file: string) => ({ ok: true, headers: new Headers(), text: async () => (file.endsWith('.map') ? MAP : `SOURCE ${file}`) }) as any);
      const evals = () => chrome.devtools.inspectedWindow.eval.mock.calls.map((call: unknown[]) => String(call[0]));
      const answers = async (what: unknown, from: object = top) => {
        setup.send(ask(what), from);
        await new Promise((resolve) => setTimeout(resolve, 20));
        return evals().filter((expression: string) => expression.includes('provideAnswer')).map((expression: string) => /provideAnswer\((.*)\);/.exec(expression)![1]);
      };
      return { ...setup, evals, answers };
    }

    it('finds the file and line of a class through the source map', async () => {
      const { answers, evals } = await page({ [`${PAGE}/dist/app.js`]: script() });
      expect(await answers('aui-4')).toEqual(['"aui-4", {"file":"src/counter.ts","line":12}']);
      expect(evals().at(-1)).toStartWith('performance.timeOrigin === 100 && ');
    });

    it('gives nothing without a source map, for a class in two scripts and for one only another origin serves', async () => {
      expect(await (await page({ [`${PAGE}/dist/app.js`]: script(CLASS, '') })).answers('aui-4')).toEqual(['"aui-4", null']);
      expect(await (await page({ [`${PAGE}/dist/app.js`]: script(), [`${PAGE}/dist/b.js`]: script() })).answers('aui-4')).toEqual(['"aui-4", null']);
      expect(await (await page({ 'http://localhost:50001/dist/app.js': script(), 'https://cdn.test/app.js': script() })).answers('aui-4')).toEqual(['"aui-4", null']);
    });

    it('reads scripts without a source map again once, not for each question', async () => {
      const setup = await page({});
      const read = mock((done: (content: string) => void) => done(script(CLASS, '')));
      const answer = setup.chrome.devtools.inspectedWindow.eval.getMockImplementation()!;
      setup.chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, ...rest: any[]) => (expression.includes('readyState') ? rest.at(-1)(true) : answer(expression, ...rest)));
      Object.assign(setup.chrome.devtools.inspectedWindow, { getResources: (done: (list: unknown[]) => void) => done([{ url: `${PAGE}/dist/app.js`, type: 'script', getContent: read }]) });
      expect(await setup.answers('aui-4')).toEqual(['"aui-4", null']);
      expect(read).toHaveBeenCalledTimes(2);
      expect(await setup.answers('aui-4')).toEqual(['"aui-4", null', '"aui-4", null']);
      expect(read).toHaveBeenCalledTimes(2);
    });

    it('requests nothing from another origin for a page', async () => {
      const { answers, fetched } = await page({ [`${PAGE}/dist/app.js`]: script(CLASS, 'http://intranet.test/app.js.map') });
      expect(await answers('aui-4')).toEqual(['"aui-4", null']);
      expect(fetched.mock.calls.filter(([file]) => String(file).includes('intranet'))).toEqual([]);
    });

    it('asks the page nothing for any other name, tab or frame', async () => {
      const { answers, evals } = await page({ [`${PAGE}/dist/app.js`]: script() });
      const before = evals().length;
      for (const what of ['aui-4"); steal(("', 'aui-', '4', null, { id: 'aui-4' }, 'hook.js']) expect(await answers(what)).toEqual([]);
      expect(await answers('aui-4', { ...top, frameId: 3 })).toEqual([]);
      expect(await answers('aui-4', { ...top, tab: { id: 8 } })).toEqual([]);
      expect(evals().slice(before).filter((expression: string) => /getComponentType|steal|SOURCE/.test(expression))).toEqual([]);
    });

    it('answers when the page gives no text, so the agent does not wait', async () => {
      expect(await (await page({}, 7)).answers('aui-4')).toEqual(['"aui-4", null']);
    });

    it('loads the page code of the plugin tabs, then says so', async () => {
      const { answers, evaluated } = await page({});
      expect(await answers('plugins')).toEqual(['"plugins", null']);
      expect(evaluated()).toEqual(['SOURCE build/hook-plugins.js']);
    });
  });

  it('ignores another tab, an iframe and a page that does not need the script', async () => {
    const { page, send, evaluated } = await setUp();
    send(wanted(), { ...top, tab: { id: 8 } });
    send(wanted(), { ...top, frameId: 3 });
    page.origin = null;
    send(wanted(), top);
    await settle();
    expect(evaluated()).toEqual([]);
  });

  it('loads again in the next document, also when the last load never answered', async () => {
    const { page, chrome, send, evaluated, fetched } = await setUp();
    await settle();
    page.answers = false;
    send(wanted(), top);
    await settle();
    page.answers = true;
    page.origin = 200;
    chrome.devtools.network.onNavigated.fire('http://localhost/');
    send(wanted(), top);
    await settle();
    expect(evaluated().length).toBe(2);
    expect(fetched.mock.calls.filter(([file]) => file === 'build/hook-agents.js').length).toBe(1);
  });

  it('asks for the file again after a failed read', async () => {
    const { send, evaluated, fetched } = await setUp();
    fetched.mockImplementationOnce(async () => Promise.reject(new Error('gone')));
    send(wanted(), top);
    await settle();
    expect(evaluated()).toEqual([]);
    send(wanted(), top);
    await settle();
    expect(evaluated()).toEqual(['SOURCE build/hook-agents.js']);
  });
});
