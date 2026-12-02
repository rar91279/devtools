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
  const onMessage = event();
  const chrome = {
    runtime: { id: 'test', onMessage, onConnect: event(), getURL: (path: string) => path },
    devtools: {
      inspectedWindow: { tabId: 7, eval: mock() },
      panels: {
        create: mock((_title: string, _icon: string, _page: string, callback: (p: unknown) => void) => callback(panel)),
        elements: { onSelectionChanged: event() },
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
  return { chrome, panel, send };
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
