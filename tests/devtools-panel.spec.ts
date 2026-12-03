import { describe, it, expect, beforeEach, afterEach, mock, spyOn } from 'bun:test';
import './setup';
import { importFresh } from './helpers';

type Listener = (...args: any[]) => void;
const event = () => {
  const listeners: Listener[] = [];
  return { addListener: (fn: Listener) => listeners.push(fn), fire: (...args: any[]) => listeners.forEach((fn) => fn(...args)) };
};

function installChrome(panelOverrides: Record<string, unknown> = {}) {
  const panel = { show: mock(), onShown: event(), onHidden: event(), ...panelOverrides };
  const pane = { setPage: mock(), onShown: event(), onHidden: event() };
  const onMessage = event();
  const chrome = {
    runtime: { id: 'test', onMessage, onConnect: event(), getURL: (path: string) => path },
    devtools: {
      inspectedWindow: { tabId: 7, eval: mock() },
      panels: {
        create: mock((_title: string, _icon: string, _page: string, callback: (p: unknown) => void) => callback(panel)),
        elements: { onSelectionChanged: event(), createSidebarPane: mock((_title: string, callback: (p: unknown) => void) => callback(pane)) },
      },
      network: { onNavigated: event() },
    },
  };
  (globalThis as any).chrome = chrome;
  const send = (message: unknown) => {
    let response: unknown;
    onMessage.fire(message, {}, (reply: unknown) => (response = reply));
    return response;
  };
  return { chrome, panel, pane, send };
}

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

  it('shows the panel for an open-panel request from the inspected tab', async () => {
    const { panel, send } = installChrome();
    await importFresh('@/devtools/devtools');
    expect(send({ type: 'au-devtools:open-panel', tabId: 7, componentId: 'aui-1' })).toEqual({ shown: true });
    expect(panel.show).toHaveBeenCalledTimes(1);
  });

  it('ignores requests for another tab', async () => {
    const { panel, send } = installChrome();
    await importFresh('@/devtools/devtools');
    expect(send({ type: 'au-devtools:open-panel', tabId: 8 })).toBeUndefined();
    expect(panel.show).not.toHaveBeenCalled();
  });

  it('reports shown: false without panel.show', async () => {
    const { send } = installChrome({ show: undefined });
    await importFresh('@/devtools/devtools');
    expect(send({ type: 'au-devtools:open-panel', tabId: 7 })).toEqual({ shown: false });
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

  it('turns streaming on again after the hook is reinstalled while a view is visible', async () => {
    const { chrome, panel } = installChrome();
    globalThis.fetch = mock(async () => ({ text: async () => 'HOOK_SOURCE' })) as any;
    let installed = true;
    chrome.devtools.inspectedWindow.eval.mockImplementation((expression: string, callback?: (r: unknown) => void) => {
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
    const sourceAt = expressions.indexOf('HOOK_SOURCE');
    expect(sourceAt).toBeGreaterThan(-1);
    expect(expressions.slice(sourceAt + 1).some((e: string) => e.includes('setStreaming(true)'))).toBe(true);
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
      if (expression.includes('__au_devtools_installed__')) callback?.(state.installed);
      else if (expression === 'HOOK_SOURCE') {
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
    expect(chrome.devtools.inspectedWindow.eval.mock.calls.some((call: unknown[]) => call[0] === 'HOOK_SOURCE')).toBe(false);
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
      .map((call: unknown[]) => String(call[0]).match(/enableUpdateHighlight\((true|false)\)/)?.[1])
      .filter(Boolean);

  it('applies the update highlight pref after every hook install, including navigation', async () => {
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    const { chrome } = installChrome();
    withPort(chrome);
    const state = withHookInstall(chrome);
    await importFresh('@/devtools/devtools');
    await tick();
    expect(updateCalls(chrome)).toEqual(['true']);

    state.installed = false;
    chrome.devtools.inspectedWindow.eval.mockClear();
    chrome.devtools.network.onNavigated.fire('http://x/');
    await tick();
    expect(updateCalls(chrome)).toEqual(['true']);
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
    expect(updateCalls(chrome)).toEqual(['false']);
    chrome.devtools.inspectedWindow.eval.mockClear();
    localStorage.setItem('au-devtools.updateHighlight', 'true');
    onStorage(new StorageEvent('storage', { key: 'au-devtools.updateHighlight', newValue: 'true' }));
    expect(updateCalls(chrome)).toEqual(['true']);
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
