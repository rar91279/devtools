import type { ContentToPageMessage, DevtoolsClosedMessage } from '../shared/types';

function ignoreLastError() {
  void chrome.runtime.lastError;
}

try {
  const port = chrome.runtime.connect({ name: 'content-connection' });
  port?.onDisconnect?.addListener(ignoreLastError);
} catch {}

// Relay the DevTools-closed signal into the page, where the hook stops its DevTools-only work
try {
  chrome.runtime.onMessage.addListener((message: Partial<DevtoolsClosedMessage>) => {
    if (message?.type !== 'au-devtools:devtools-closed') return;
    const relay: ContentToPageMessage = { source: 'aurelia-devtools-content', type: 'devtools-closed' };
    window.postMessage(relay, '*');
  });
} catch {}

// Forward hook event batches (HookBatchMessage) from the page's MAIN world
try {
  window.addEventListener('message', (event: MessageEvent) => {
    const data = event.data;
    if (event.source !== window || data?.source !== 'aurelia-devtools-hook' || data.v !== 1 || !Array.isArray(data.events)) return;
    try {
      chrome.runtime.sendMessage({ type: 'au-devtools:events', batch: data }, ignoreLastError);
    } catch {}
  });
} catch {}
