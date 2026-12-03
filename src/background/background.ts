import type { DEVTOOLS_PAGE_PORT_PREFIX as DevtoolsPortPrefix, DevtoolsClosedMessage } from '../shared/types';

chrome.runtime.onMessage.addListener((req, sender) => {
  if (sender.tab && req.aureliaDetected) {
    chrome.action.setIcon({
      tabId: sender.tab.id,
      path: {
        16: `../images/16.png`,
        48: `../images/48.png`,
        128: `../images/128.png`,
      },
    });

    chrome.action.setTitle({
      title: `Aurelia ${req.version} Devtools`,
      tabId: sender.tab.id,
    });

    chrome.action.setPopup({
      tabId: sender.tab.id,
      popup: `popups/enabled-v${req.version}.html`,
    });
  }
});

const DEVTOOLS_PAGE_PORT_PREFIX: typeof DevtoolsPortPrefix = 'au-devtools-page:';

// The DevTools page holds this port for its whole life, so a disconnect means DevTools closed (or the worker restarted)
chrome.runtime.onConnect.addListener((port) => {
  if (!port.name.startsWith(DEVTOOLS_PAGE_PORT_PREFIX)) return;
  const tabId = Number(port.name.slice(DEVTOOLS_PAGE_PORT_PREFIX.length));
  if (!Number.isInteger(tabId)) return;
  port.onDisconnect.addListener(() => {
    const message: DevtoolsClosedMessage = { type: 'au-devtools:devtools-closed' };
    try {
      chrome.tabs.sendMessage(tabId, message, () => void chrome.runtime.lastError);
    } catch {}
  });
});
