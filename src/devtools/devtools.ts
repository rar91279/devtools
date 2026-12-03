import type { DEVTOOLS_PAGE_PORT_PREFIX, OpenPanelMessage, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail } from '../shared/types';
import type { PREF_PERFORMANCE_TRACK, PREF_UPDATE_HIGHLIGHT } from '../sidebar/preferences';

// devtools.js is a classic script, so it may only import types; the literal is checked against the shared constant
const VISIBILITY_EVENT: typeof PANEL_VISIBILITY_EVENT = 'au-devtools:visibility';
const PORT_PREFIX: typeof DEVTOOLS_PAGE_PORT_PREFIX = 'au-devtools-page:';
const PERFORMANCE_TRACK_PREF: typeof PREF_PERFORMANCE_TRACK = 'au-devtools.performanceTrack';
const UPDATE_HIGHLIGHT_PREF: typeof PREF_UPDATE_HIGHLIGHT = 'au-devtools.updateHighlight';

// Stored settings the hook must follow; applied after every hook install and on storage changes, with or without a surface open
const PREF_HOOK_CALLS: Array<{ key: string; method: string; args: (on: boolean) => unknown }> = [
  { key: PERFORMANCE_TRACK_PREF, method: 'configurePerformanceTrack', args: (on) => ({ enabled: on }) },
  { key: UPDATE_HIGHLIGHT_PREF, method: 'enableUpdateHighlight', args: (on) => on },
];

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function applyPref(row: (typeof PREF_HOOK_CALLS)[number]) {
  chrome.devtools.inspectedWindow.eval(`(function() {
    try {
      const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      if (hook && typeof hook.${row.method} === 'function') hook.${row.method}(${JSON.stringify(row.args(readFlag(row.key)))});
    } catch (e) {}
  })()`, () => {});
}

function applyPrefs() {
  PREF_HOOK_CALLS.forEach(applyPref);
}

window.addEventListener('storage', (event) => {
  const row = PREF_HOOK_CALLS.find((r) => r.key === event.key);
  if (row) applyPref(row);
});

// Held for the DevTools page's whole life: the background tells the page when it drops (DevTools closed)
function connectLifetimePort() {
  try {
    const port = chrome.runtime.connect({ name: PORT_PREFIX + chrome.devtools.inspectedWindow.tabId });
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      connectLifetimePort();
      applyPrefs();
    });
  } catch {}
}

let elementsSidebarPane = null;
let sidebarCreated = false;
let aureliaPanel: chrome.devtools.panels.ExtensionPanel | null = null;
let panelWindow: Window | null = null;
let sidebarWindow: Window | null = null;
let panelVisible = false;
let sidebarVisible = false;
let streaming = false;

// One owner for both visibilities: the hook has a single streaming flag, so it gets the OR of panel and sidebar
function evalStreaming(on: boolean) {
  chrome.devtools.inspectedWindow.eval(`(function() {
    try {
      const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      if (hook && typeof hook.setStreaming === 'function') hook.setStreaming(${JSON.stringify(on)});
    } catch (e) {}
  })()`);
}

function syncStreaming() {
  const on = panelVisible || sidebarVisible;
  if (on === streaming) return;
  streaming = on;
  evalStreaming(on);
}

const optOutCheckExpression = `
  (function() {
    try {
      const w = window;
      const doc = w.document;
      const meta = doc && doc.querySelector('meta[name="aurelia-devtools"]');
      const metaContent = (meta && meta.getAttribute('content') || '').toLowerCase();
      const rootAttr = (doc && doc.documentElement && doc.documentElement.getAttribute('data-aurelia-devtools') || '').toLowerCase();
      const disabled =
        w.__AURELIA_DEVTOOLS_DISABLED__ === true ||
        w.__AURELIA_DEVTOOLS_DISABLE__ === true ||
        w.AURELIA_DEVTOOLS_DISABLE === true ||
        metaContent.includes('disable') ||
        metaContent.includes('off') ||
        rootAttr === 'disable' ||
        rootAttr === 'disabled' ||
        rootAttr === 'off';
      if (disabled) {
        w.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'disabled';
        w.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = null;
        w.__AURELIA_DEVTOOLS_VERSION__ = null;
      }
      return disabled;
    } catch (e) {
      return false;
    }
  })()
`;

const HOOK_PRESENCE_CHECK = `!!(window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ && window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.__au_devtools_installed__)`;

let hookSourcePromise: Promise<string> | null = null;
let installPending = false;

function getHookSource(): Promise<string> {
  if (!hookSourcePromise) {
    hookSourcePromise = fetch(chrome.runtime.getURL('build/hook.js')).then((response) => response.text());
  }
  return hookSourcePromise;
}

function installHooksIfAllowed() {
  // The hook bundle contains its own opt-out and already-installed guards;
  // the presence check just avoids re-evaluating the full script on every call
  chrome.devtools.inspectedWindow.eval<boolean>(HOOK_PRESENCE_CHECK, (installed) => {
    // One install at a time, so the stored settings are applied once per install
    if (installPending) return;
    // A reopened DevTools finds the hook already there, with the track turned off when DevTools closed
    if (installed === true) return applyPrefs();
    installPending = true;
    getHookSource()
      .then((source) => {
        chrome.devtools.inspectedWindow.eval(source, () => {
          installPending = false;
          if (streaming) evalStreaming(true);
          applyPrefs();
        });
      })
      .catch(() => {
        installPending = false;
      });
  });
}

// Set initial detection state
function initializeDetectionState() {
  chrome.devtools.inspectedWindow.eval(`
    if (!(${optOutCheckExpression})) {
      window.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'checking';
    }
  `);
  installHooksIfAllowed();
}

// Create an enhanced Elements sidebar - this is now the primary UI
function createElementsSidebar() {
  if (!chrome?.devtools?.panels?.elements?.createSidebarPane) return;
  if (elementsSidebarPane) return;

  chrome.devtools.panels.elements.createSidebarPane('Aurelia', function(pane) {
    elementsSidebarPane = pane;
    sidebarCreated = true;

    let pageSet = false;
    try {
      // Use the new sidebar-specific HTML page
      // Path is relative to extension root, not devtools folder
      pane.setPage('../sidebar.html');
      pageSet = true;
    } catch (error) {
      console.error('Failed to set sidebar page:', error);
      pageSet = false;
    }

    // Ensure hooks are installed when sidebar opens
    installHooksIfAllowed();

    if (pageSet) {
      try {
        pane.onShown.addListener((win: Window) => {
          sidebarWindow = win;
          sidebarVisible = true;
          installHooksIfAllowed();
          dispatchPanelVisibility(win, true);
          syncStreaming();
        });
        pane.onHidden.addListener(() => {
          sidebarVisible = false;
          if (sidebarWindow) dispatchPanelVisibility(sidebarWindow, false);
          syncStreaming();
        });
      } catch {}
    } else {
      // Fallback to setExpression if setPage fails
      const updateSidebar = () => {
        if (!elementsSidebarPane) return;
        const expr = `(() => {
          try {
            const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook) {
              return { status: 'no-hook', message: 'Aurelia DevTools hook not available' };
            }

            const result = {
              status: 'ok',
              selectedNode: {
                nodeType: $0 ? $0.nodeType : null,
                nodeName: $0 ? $0.nodeName : null,
              },
            };

            // Get binding info for the selected node
            if (hook.getNodeBindingInfo) {
              const bindingInfo = hook.getNodeBindingInfo($0);
              if (bindingInfo) {
                if (bindingInfo.interpolations && bindingInfo.interpolations.length) {
                  result.interpolations = bindingInfo.interpolations.map(i => i.expression);
                }
                if (bindingInfo.bindings && bindingInfo.bindings.length) {
                  result.bindings = bindingInfo.bindings.map(b => ({
                    expression: b.expression,
                    target: b.targetProperty,
                    mode: b.mode,
                  }));
                }
                if (bindingInfo.nearestComponent) {
                  result.nearestComponent = bindingInfo.nearestComponent.name;
                }
              }
            }

            // Get component info if available
            if (hook.getCustomElementInfo) {
              const info = hook.getCustomElementInfo($0, true);
              if (info && (info.customElementInfo || (info.customAttributesInfo && info.customAttributesInfo.length))) {
                if (info.customElementInfo) {
                  result.component = info.customElementInfo.name;
                  result.componentBindables = (info.customElementInfo.bindables || []).map(b => b.name + ': ' + b.value);
                }
                if (info.customAttributesInfo && info.customAttributesInfo.length) {
                  result.customAttributes = info.customAttributesInfo.map(a => a.name);
                }
              }
            }

            // Check if we have any useful info
            const hasInfo = result.interpolations || result.bindings || result.component || result.customAttributes;
            if (!hasInfo) {
              return { status: 'no-aurelia', message: 'No Aurelia bindings found for this node' };
            }

            return result;
          } catch (e) { return { status: 'error', message: String(e && e.message || e) }; }
        })()`;
        try {
          elementsSidebarPane.setExpression(expr, 'Aurelia');
        } catch {
          elementsSidebarPane.setObject({ message: 'Unable to evaluate Aurelia info' }, 'Aurelia');
        }
      };

      try { pane.onShown.addListener(updateSidebar); } catch {}
      chrome.devtools.panels.elements.onSelectionChanged.addListener(updateSidebar);
      updateSidebar();
    }
  });
}

// Update detection state when version is detected
function updateDetectionState(version) {
  chrome.devtools.inspectedWindow.eval(`
    window.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = ${version};
    window.__AURELIA_DEVTOOLS_VERSION__ = ${version};
    window.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
  `);
}

// Listen for Aurelia detection messages
chrome.runtime.onMessage.addListener((req, sender) => {
  if (sender.tab && req.aureliaDetected && req.version) {
    chrome.devtools.inspectedWindow.eval(optOutCheckExpression, (disabled, isException) => {
      if (isException || disabled) return;
      updateDetectionState(req.version);
    });
  }
});

// Also try to detect immediately when devtools opens
// This handles the case where Aurelia was already detected before devtools opened
chrome.devtools.inspectedWindow.eval(
  `
  // Return the detected version if available, or try to detect
  (function() {
    if (${optOutCheckExpression}) {
      return { status: 'disabled', version: null };
    }

    const preHookVersion = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ && window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.version;
    if (preHookVersion || window.__AURELIA_DEVTOOLS_DETECTED_VERSION__) {
      return { status: 'detected', version: preHookVersion || window.__AURELIA_DEVTOOLS_DETECTED_VERSION__ };
    }

    // Try to detect Aurelia directly
    let version = null;

    // Check for Aurelia v1 indicators
    if (document.querySelector('[aurelia-app]') || window.aurelia) {
      version = 1;
    }
    // Check for Aurelia v2 indicators
    else if (window.Aurelia) {
      version = 2;
    }
    // Additional v2 check - look for elements with $au property
    else {
      const elements = document.querySelectorAll('*');
      for (let el of elements) {
        if (el.$au) {
          version = 2;
          break;
        }
      }
    }
    // Additional v1 check - look for elements with .au property
    if (!version) {
      const elements = document.querySelectorAll('*');
      for (let el of elements) {
        if (el.au && (el.au.controller || Object.keys(el.au).some(key => el.au[key] && el.au[key].behavior))) {
          version = 1;
          break;
        }
      }
    }

    if (version) {
      window.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = version;
      window.__AURELIA_DEVTOOLS_VERSION__ = version;
      window.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      return { status: 'detected', version };
    }

    window.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'not-found';
    return { status: 'not-found', version: null };
  })();
`,
  (result: any, isException) => {
    if (isException || !result || result.status === 'disabled') {
      return;
    }
    if (result.status === 'detected' && result.version) {
      updateDetectionState(result.version);
    } else if (sidebarCreated && result.status === 'not-found') {
      chrome.devtools.inspectedWindow.eval(`
        window.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'not-found';
      `);
    }
  }
);
chrome.runtime.onConnect.addListener(() => {
  installHooksIfAllowed();
});

// Also re-install hooks on navigation to handle SPA reloads and page loads
chrome.devtools.network.onNavigated.addListener(() => {
  installHooksIfAllowed();
});

function dispatchPanelVisibility(win: Window, visible: boolean) {
  win.dispatchEvent(new CustomEvent<PanelVisibilityDetail>(VISIBILITY_EVENT, { detail: { visible } }));
}

function createAureliaPanel() {
  if (!chrome?.devtools?.panels?.create) return;

  chrome.devtools.panels.create('Aurelia', 'images/16.png', 'panel.html', (panel) => {
    aureliaPanel = panel;
    panel.onShown.addListener((win: Window) => {
      panelWindow = win;
      panelVisible = true;
      installHooksIfAllowed();
      dispatchPanelVisibility(win, true);
      syncStreaming();
    });
    panel.onHidden.addListener(() => {
      panelVisible = false;
      if (panelWindow) dispatchPanelVisibility(panelWindow, false);
      syncStreaming();
    });
  });
}

chrome.runtime.onMessage.addListener((message: Partial<OpenPanelMessage>, _sender, sendResponse) => {
  if (message?.type !== 'au-devtools:open-panel' || message.tabId !== chrome.devtools.inspectedWindow.tabId) return;
  const panel = aureliaPanel as (chrome.devtools.panels.ExtensionPanel & { show?: () => void }) | null;
  const shown = typeof panel?.show === 'function';
  if (shown) panel!.show!();
  sendResponse({ shown });
});

// Must be at the end of the file after hooksAsStringv2 is defined
connectLifetimePort();
initializeDetectionState();
createElementsSidebar();
createAureliaPanel();
