import { describe, it, expect, beforeEach, afterEach, mock } from 'bun:test';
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
