import type { DEVTOOLS_PAGE_PORT_PREFIX, FrameSelectMessage, FrameSurface, InspectRequestPayload, LAST_SELECTION_EVENT, LAST_SELECTION_KEY, OPEN_REQUEST_EVENT, OPEN_REQUEST_KEY, OpenPanelMessage, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail, RuntimeHookBatch, SELECTION_REPORT_EVENT, SelectionReport } from '../shared/types';
import type { PREF_PERFORMANCE_TRACK, PREF_RECORD_ORIGINS, PREF_UPDATE_HIGHLIGHT } from '../sidebar/preferences';
import { PREF_EDITOR, readPref } from '../sidebar/preferences';
import { DEFAULT_EDITOR, fetchScript, fetchText, parseEditorPrefs } from '../shared/editor-link';
import { isLocalOrigin, parseDevtoolsJson, WORKSPACE_JSON_PATH } from '../shared/workspace-root';
import { SourceLocator, type ScriptSource } from '../sidebar/source-locator';
import { createLinkHandler } from './link-handler';

// Each literal is checked against the shared constant
const VISIBILITY_EVENT: typeof PANEL_VISIBILITY_EVENT = 'au-devtools:visibility';
const PORT_PREFIX: typeof DEVTOOLS_PAGE_PORT_PREFIX = 'au-devtools-page:';
const OPEN_KEY: typeof OPEN_REQUEST_KEY = '__auDevtoolsOpenRequest';
const OPEN_EVENT: typeof OPEN_REQUEST_EVENT = 'au-devtools:open-request';
const REPORT_EVENT: typeof SELECTION_REPORT_EVENT = 'au-devtools:selection';
const SELECTION_KEY: typeof LAST_SELECTION_KEY = '__auDevtoolsLastSelection';
const SELECTION_EVENT: typeof LAST_SELECTION_EVENT = 'au-devtools:last-selection';
const PERFORMANCE_TRACK_PREF: typeof PREF_PERFORMANCE_TRACK = 'au-devtools.performanceTrack';
const UPDATE_HIGHLIGHT_PREF: typeof PREF_UPDATE_HIGHLIGHT = 'au-devtools.updateHighlight';
const RECORD_ORIGINS_PREF: typeof PREF_RECORD_ORIGINS = 'au-devtools.recordOrigins';

// Stored settings the hook must follow; applied after every hook install and on storage changes, with or without a surface open
const PREF_HOOK_CALLS: Array<{ key: string; method: string; args: (on: boolean) => unknown }> = [
  { key: PERFORMANCE_TRACK_PREF, method: 'configurePerformanceTrack', args: (on) => ({ enabled: on }) },
  { key: UPDATE_HIGHLIGHT_PREF, method: 'enableUpdateHighlight', args: (on) => on },
  { key: RECORD_ORIGINS_PREF, method: 'setOriginCapture', args: (on) => on },
];

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

// null is the top frame; each surface inspects one frame, and the hook streams and follows the settings in the frames shown surfaces inspect
type Frame = string | null;
const surfaceFrames: Record<FrameSurface, Frame> = { panel: null, sidebar: null, sources: null };

function activeFrames(): Frame[] {
  const windows: Record<FrameSurface, Window | null> = { panel: panelWindow, sidebar: sidebarWindow, sources: sourcesWindow };
  const shown = (['panel', 'sidebar', 'sources'] as const).filter((surface) => windows[surface]);
  return shown.length ? [...new Set(shown.map((surface) => surfaceFrames[surface]))] : [null];
}

function evalIn<T>(frame: Frame, expression: string, callback: (result: T) => void = () => {}) {
  if (frame) chrome.devtools.inspectedWindow.eval<T>(expression, { frameURL: frame }, callback);
  else chrome.devtools.inspectedWindow.eval<T>(expression, callback);
}

const hookCall = (method: string, arg: unknown) => `(function() {
    try {
      const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      if (hook && typeof hook.${method} === 'function') hook.${method}(${JSON.stringify(arg)});
    } catch (e) {}
  })()`;

function applyPref(row: (typeof PREF_HOOK_CALLS)[number], frames = activeFrames(), on = readFlag(row.key)) {
  frames.forEach((frame) => evalIn(frame, hookCall(row.method, row.args(on))));
}

function applyPrefs(frames = activeFrames()) {
  PREF_HOOK_CALLS.forEach((row) => applyPref(row, frames));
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
let sourcesWindow: Window | null = null;
let panelVisible = false;
let sidebarVisible = false;
let sourcesVisible = false;
let streaming = false;

// One owner for both visibilities: the hook has a single streaming flag, so it gets the OR of panel and sidebar
function evalStreaming(on: boolean, frames = activeFrames()) {
  frames.forEach((frame) => evalIn(frame, hookCall('setStreaming', on)));
}

function syncStreaming() {
  const on = panelVisible || sidebarVisible || sourcesVisible;
  if (on === streaming) return;
  streaming = on;
  evalStreaming(on);
}

const optOutCheckExpression = `
  (function() {
    try {
      const w = globalThis;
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
      }
      return disabled;
    } catch (e) {
      return false;
    }
  })()
`;

// globalThis, not window: while the page is paused, evals run in the paused call frame, where a local named window shadows the global
const HOOK_PRESENCE_CHECK = `!!(globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ && globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.__au_devtools_installed__)`;

let hookSourcePromise: Promise<string> | null = null;
// Frames with an install in flight, and who waits for it
const installs = new Map<Frame, Array<(installed: boolean) => void>>();

function getHookSource(): Promise<string> {
  if (!hookSourcePromise) {
    hookSourcePromise = fetch(chrome.runtime.getURL('build/hook.js')).then((response) => response.text());
  }
  return hookSourcePromise;
}

function installHooksIfAllowed() {
  activeFrames().forEach((frame) => installIn(frame));
}

function installIn(frame: Frame, done: (installed: boolean) => void = () => {}) {
  // The hook bundle contains its own opt-out and already-installed guards;
  // the presence check just avoids re-evaluating the full script on every call
  evalIn<boolean>(frame, HOOK_PRESENCE_CHECK, (installed) => {
    // One install at a time, so the stored settings are applied once per install
    const waiting = installs.get(frame);
    if (waiting) return void waiting.push(done);
    // A reopened DevTools finds the hook already there, with the track turned off when DevTools closed
    if (installed === true) {
      if (streaming) evalStreaming(true, [frame]);
      applyPrefs([frame]);
      return done(true);
    }
    installs.set(frame, [done]);
    const finish = (ok: boolean) => {
      const callbacks = installs.get(frame) ?? [];
      installs.delete(frame);
      callbacks.forEach((callback) => callback(ok));
    };
    getHookSource()
      .then((source) => {
        evalIn(frame, source, () => {
          if (streaming) evalStreaming(true, [frame]);
          applyPrefs([frame]);
          finish(true);
        });
      })
      .catch(() => finish(false));
  });
}

// The previous frame stops streaming and drops the settings; the new one gets the hook, streaming and the settings
chrome.runtime.onMessage.addListener((message: Partial<FrameSelectMessage>, _sender, sendResponse) => {
  if (message?.type !== 'au-devtools:frame' || message.tabId !== chrome.devtools.inspectedWindow.tabId || !message.surface) return;
  const before = activeFrames();
  const frame = message.frameURL ?? null;
  surfaceFrames[message.surface] = frame;
  const after = activeFrames();
  for (const left of before.filter((f) => !after.includes(f))) {
    if (streaming) evalStreaming(false, [left]);
    PREF_HOOK_CALLS.forEach((row) => applyPref(row, [left], false));
  }
  installIn(frame, (installed) => sendResponse({ installed }));
  return true;
});

// Set initial detection state
function initializeDetectionState() {
  chrome.devtools.inspectedWindow.eval(`
    if (!(${optOutCheckExpression})) {
      globalThis.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'checking';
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
          win.addEventListener(REPORT_EVENT, keepSelection);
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
            const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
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
    globalThis.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = ${version === 1 || version === 2 ? version : 'null'};
    globalThis.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
  `);
}

// Listen for Aurelia detection messages
chrome.runtime.onMessage.addListener((req, sender) => {
  // Iframes report their own apps; the panel finds those through its Frame select
  if (sender.tab?.id === chrome.devtools.inspectedWindow.tabId && sender.frameId === 0 && req.aureliaDetected && req.version) {
    chrome.devtools.inspectedWindow.eval(optOutCheckExpression, (disabled, isException) => {
      if (isException || disabled) return;
      updateDetectionState(req.version);
    });
  }
});

// Runs when DevTools opens and after every navigation; an app that starts later is still reported by the detector
const DETECTION_EXPRESSION = `
  // Return the detected version if available, or try to detect
  (function() {
    if (${optOutCheckExpression}) {
      return { status: 'disabled', version: null };
    }

    const preHookVersion = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ && globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.version;
    if (preHookVersion || globalThis.__AURELIA_DEVTOOLS_DETECTED_VERSION__) {
      return { status: 'detected', version: preHookVersion || globalThis.__AURELIA_DEVTOOLS_DETECTED_VERSION__ };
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
      globalThis.__AURELIA_DEVTOOLS_DETECTED_VERSION__ = version;
      globalThis.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'detected';
      return { status: 'detected', version };
    }

    globalThis.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'not-found';
    return { status: 'not-found', version: null };
  })();
`;

function runDetection() {
  chrome.devtools.inspectedWindow.eval(DETECTION_EXPRESSION, (result: any, isException) => {
    if (isException || !result || result.status === 'disabled') {
      return;
    }
    if (result.status === 'detected' && result.version) {
      updateDetectionState(result.version);
    } else if (sidebarCreated && result.status === 'not-found') {
      chrome.devtools.inspectedWindow.eval(`
        globalThis.__AURELIA_DEVTOOLS_DETECTION_STATE__ = 'not-found';
      `);
    }
  });
}

const READY_POLL_MS = 250;
const READY_POLL_LIMIT = 40;
const AFTER_LOAD_MS = 1000;
let navigation = 0;

// A newer navigation drops the pending check; a page that never completes is checked after 10 s anyway
function detectAfterLoad() {
  const current = ++navigation;
  let polls = 0;
  const detect = () => setTimeout(() => current === navigation && runDetection(), AFTER_LOAD_MS);
  const poll = () => chrome.devtools.inspectedWindow.eval<string>('document.readyState', (state) => {
    if (current !== navigation) return;
    if (state === 'complete' || ++polls >= READY_POLL_LIMIT) detect();
    else setTimeout(poll, READY_POLL_MS);
  });
  poll();
}

runDetection();
chrome.runtime.onConnect.addListener(() => {
  installHooksIfAllowed();
});

// Chrome 158 fires onNavigated for router pushState too; only a new document (new timeOrigin) loses the hook
let timeOrigin: number | null = null;
const readTimeOrigin = (done: (changed: boolean) => void) => chrome.devtools.inspectedWindow.eval<unknown>('performance.timeOrigin', (origin) => {
  const known = typeof origin === 'number' ? origin : null;
  const changed = known === null || known !== timeOrigin;
  timeOrigin = known;
  done(changed);
});
readTimeOrigin(() => undefined);

chrome.devtools.network.onNavigated.addListener(() => readTimeOrigin((changed) => {
  if (changed) {
    surfaceFrames.panel = null;
    surfaceFrames.sidebar = null;
    surfaceFrames.sources = null;
    lastSelection = null;
    workspaceRoots.clear();
    locator.clear();
    installHooksIfAllowed();
  }
  detectAfterLoad();
}));

// The runtime Resource carries `type`; @types/chrome leaves it out
type PageResource = chrome.devtools.inspectedWindow.Resource & { type?: string };

function pageScripts(): Promise<ScriptSource[]> {
  return new Promise((resolve) => {
    if (typeof chrome.devtools.inspectedWindow.getResources !== 'function') return resolve([]);
    chrome.devtools.inspectedWindow.getResources((resources: PageResource[]) => resolve(resources.filter((resource) => resource.type === 'script' || resource.type === 'document').map((resource) => ({
      url: resource.url,
      document: resource.type === 'document',
      content: () => new Promise<string | null>((done) => resource.getContent((content) => done(content ?? null))),
    }))));
  });
}

const locator = new SourceLocator({ scripts: pageScripts, fetchText, fetchScript });
const workspaceRoots = new Map<string, Promise<string | null>>();

const inspectedOrigin = () => new Promise<string | null>((resolve) =>
  chrome.devtools.inspectedWindow.eval<string>('location.origin', (origin) => resolve(typeof origin === 'string' ? origin : null)));

// The folder a local dev server publishes in com.chrome.devtools.json, read once per origin and page load
async function detectWorkspaceRoot(): Promise<string | null> {
  const origin = await inspectedOrigin();
  if (!origin || !isLocalOrigin(origin)) return null;
  let root = workspaceRoots.get(origin);
  if (!root) {
    root = fetchText(origin + WORKSPACE_JSON_PATH).then((text) => (text === null ? null : parseDevtoolsJson(text)));
    workspaceRoots.set(origin, root);
  }
  return root;
}

// openResource takes 0-based positions; older Chrome calls back without a status
function openResource(url: string, line: number, column: number): Promise<boolean> {
  return new Promise((resolve) => chrome.devtools.panels.openResource(url, Math.max(0, line), Math.max(0, column), (status?: { isError?: boolean }) => resolve(!status?.isError)));
}

// DevTools calls this for its own source links once the user picks AureliaDevTools under Link handling;
// custom-scheme links go through the inspected tab, which needs no user gesture and leaves no blank tab
function registerLinkHandler() {
  if (typeof chrome.devtools.panels.setOpenResourceHandler !== 'function') return;
  chrome.devtools.panels.setOpenResourceHandler(createLinkHandler({
    prefs: () => readPref(PREF_EDITOR, parseEditorPrefs, DEFAULT_EDITOR),
    detectRoot: detectWorkspaceRoot,
    locate: (url, line, column) => locator.locate(url, line, column),
    inspectedOrigin,
    openExternal: (url) => chrome.tabs.update(chrome.devtools.inspectedWindow.tabId, { url }).then(() => true, () => false),
    openResource,
  }));
}

function dispatchPanelVisibility(win: Window, visible: boolean) {
  win.dispatchEvent(new CustomEvent<PanelVisibilityDetail>(VISIBILITY_EVENT, { detail: { visible } }));
}

// The component last selected in the panel or the Elements pane, for the Sources pane
let lastSelection: SelectionReport | null = null;

function keepSelection(event: Event) {
  const detail = (event as CustomEvent<SelectionReport>).detail;
  if (detail?.componentId) lastSelection = { componentId: detail.componentId, frameUrl: detail.frameUrl ?? null };
}

function createSourcesPane() {
  const sources = chrome?.devtools?.panels?.sources as (typeof chrome.devtools.panels.sources & { createSidebarPane?: typeof chrome.devtools.panels.elements.createSidebarPane }) | undefined;
  if (!sources?.createSidebarPane) return;
  sources.createSidebarPane('Aurelia', (pane) => {
    pane.setPage('../sources.html');
    pane.onShown.addListener((win: Window) => {
      sourcesWindow = win;
      sourcesVisible = true;
      installHooksIfAllowed();
      dispatchPanelVisibility(win, true);
      syncStreaming();
      if (!lastSelection) return;
      (win as any)[SELECTION_KEY] = lastSelection;
      win.dispatchEvent(new Event(SELECTION_EVENT));
    });
    pane.onHidden.addListener(() => {
      sourcesVisible = false;
      if (sourcesWindow) dispatchPanelVisibility(sourcesWindow, false);
      syncStreaming();
    });
  });
}

function createAureliaPanel() {
  if (!chrome?.devtools?.panels?.create) return;

  chrome.devtools.panels.create('Aurelia', 'images/16.png', 'panel.html', (panel) => {
    aureliaPanel = panel;
    panel.onShown.addListener((win: Window) => {
      panelWindow = win;
      win.addEventListener(REPORT_EVENT, keepSelection);
      if (pendingOpen) deliverOpen(win, pendingOpen);
      pendingOpen = null;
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

function showPanel(): boolean {
  const panel = aureliaPanel as (chrome.devtools.panels.ExtensionPanel & { show?: () => void }) | null;
  const shown = typeof panel?.show === 'function';
  if (shown) panel!.show!();
  return shown;
}

let pendingOpen: OpenPanelMessage | null = null;

chrome.runtime.onMessage.addListener((message: Partial<OpenPanelMessage>, _sender, sendResponse) => {
  if (message?.type !== 'au-devtools:open-panel' || message.tabId !== chrome.devtools.inspectedWindow.tabId) return;
  // A panel that exists hears the message itself; one that is still to load gets it on its first show
  if (!panelWindow) pendingOpen = message as OpenPanelMessage;
  sendResponse({ shown: showPanel() });
});

function deliverOpen(win: Window, message: OpenPanelMessage) {
  (win as any)[OPEN_KEY] = message;
  win.dispatchEvent(new Event(OPEN_EVENT));
}

// inspectAurelia() in the Console: bring the panel to the front and select the component there
chrome.runtime.onMessage.addListener((message: Partial<RuntimeHookBatch>, sender) => {
  if (message?.type !== 'au-devtools:events' || sender?.tab?.id !== chrome.devtools.inspectedWindow.tabId) return;
  const request = message.batch?.events?.filter((event) => event.kind === 'inspect-request').pop();
  if (!request) return;
  const open: OpenPanelMessage = {
    type: 'au-devtools:open-panel',
    tabId: chrome.devtools.inspectedWindow.tabId,
    componentId: (request.payload as InspectRequestPayload).componentId,
    frameUrl: sender.frameId === 0 ? null : sender.url ?? null,
  };
  showPanel();
  if (panelWindow) deliverOpen(panelWindow, open);
  else pendingOpen = open;
});

// Must be at the end of the file after hooksAsStringv2 is defined
connectLifetimePort();
initializeDetectionState();
createElementsSidebar();
createAureliaPanel();
createSourcesPane();
registerLinkHandler();
