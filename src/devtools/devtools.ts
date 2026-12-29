import type { DEVTOOLS_PAGE_PORT_PREFIX, FrameSelectMessage, FrameSurface, InspectRequestPayload, LAST_SELECTION_EVENT, LAST_SELECTION_KEY, OPEN_REQUEST_EVENT, OPEN_REQUEST_KEY, OpenPanelMessage, PANEL_VISIBILITY_EVENT, PanelVisibilityDetail, RuntimeHookBatch, PropertyWatchReport, SELECTION_REPORT_EVENT, SelectionReport, SetPropertyWatchResult, TreeChangedPayload, WATCH_RESTORED_EVENT, WatchStoppedPayload } from '../shared/types';
import type { PREF_AGENT_ACTIONS, PREF_EXCLUDE_RULES, PREF_HIDE_KEYS, PREF_PERFORMANCE_TRACK, PREF_RECORD_ORIGINS, PREF_UPDATE_HIGHLIGHT, PREF_UPDATE_OUTLINE } from '../sidebar/preferences';
import { hasEditorChoice, readEditorPrefs, readExcludeRules, readHideKeys } from '../sidebar/preferences';
import { fetchScript, fetchText } from '../shared/editor-link';
import { MAX_KEPT } from '../shared/profile-compare';
import { LEAK_NEXT, finishLeaks } from '../shared/leak-evals';
import { recordOnStartScript } from '../shared/record-on-start';
import { followContentHeight } from './pane-height';
import { createWorkspaceRoots, mappedOriginals, openResource, pageScripts } from '../shared/open-resource';
import { isViteUrl, packageVersions, provenAurelia } from '../shared/package-versions';
import { createVersionProof, type VersionProof } from '../shared/version-proof';
import { PAGE_LOADED, SourceLocator } from '../sidebar/source-locator';
import { createLinkHandler } from './link-handler';
import { createWatchKeeper, type FrameTree } from './watch-keeper';

// Each literal is checked against the shared constant
const VISIBILITY_EVENT: typeof PANEL_VISIBILITY_EVENT = 'au-devtools:visibility';
const PORT_PREFIX: typeof DEVTOOLS_PAGE_PORT_PREFIX = 'au-devtools-page:';
const OPEN_KEY: typeof OPEN_REQUEST_KEY = '__auDevtoolsOpenRequest';
const OPEN_EVENT: typeof OPEN_REQUEST_EVENT = 'au-devtools:open-request';
const REPORT_EVENT: typeof SELECTION_REPORT_EVENT = 'au-devtools:selection';
const SELECTION_KEY: typeof LAST_SELECTION_KEY = '__auDevtoolsLastSelection';
const SELECTION_EVENT: typeof LAST_SELECTION_EVENT = 'au-devtools:last-selection';
const RESTORED_EVENT: typeof WATCH_RESTORED_EVENT = 'au-devtools:watch-restored';
const PERFORMANCE_TRACK_PREF: typeof PREF_PERFORMANCE_TRACK = 'au-devtools.performanceTrack';
const UPDATE_HIGHLIGHT_PREF: typeof PREF_UPDATE_HIGHLIGHT = 'au-devtools.updateHighlight';
const UPDATE_OUTLINE_PREF: typeof PREF_UPDATE_OUTLINE = 'au-devtools.updateOutline';
const RECORD_ORIGINS_PREF: typeof PREF_RECORD_ORIGINS = 'au-devtools.recordOrigins';
const HIDE_KEYS_PREF: typeof PREF_HIDE_KEYS = 'au-devtools.hideKeys';
const AGENT_ACTIONS_PREF: typeof PREF_AGENT_ACTIONS = 'au-devtools.agentActions';
const EXCLUDE_RULES_PREF: typeof PREF_EXCLUDE_RULES = 'au-devtools.excludeRules';

// Stored settings the hook must follow; applied after every hook install and on storage changes, with or without a surface open
// top: for the top page only, whatever frames the surfaces read, because agents call the tools there
const PREF_HOOK_CALLS: Array<{ key: string; also?: string; top?: boolean; fallback?: boolean; method: string; args: (on: boolean) => unknown[] }> = [
  { key: PERFORMANCE_TRACK_PREF, method: 'configurePerformanceTrack', args: (on) => [{ enabled: on }] },
  { key: UPDATE_HIGHLIGHT_PREF, also: UPDATE_OUTLINE_PREF, method: 'enableUpdateHighlight', args: (on) => [on, readFlag(UPDATE_OUTLINE_PREF)] },
  { key: RECORD_ORIGINS_PREF, fallback: true, method: 'setOriginCapture', args: (on) => [on] },
  { key: HIDE_KEYS_PREF, method: 'setHideKeys', args: () => [readHideKeys()] },
  { key: AGENT_ACTIONS_PREF, top: true, method: 'allowAgentActions', args: (on) => [on] },
  { key: EXCLUDE_RULES_PREF, method: 'setExcludeRules', args: () => [readExcludeRules()] },
];

function readFlag(key: string, fallback = false): boolean {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value === 'true';
  } catch {
    return fallback;
  }
}

// null is the top frame; each surface reads its frames (the panel: its selection's frame plus the frames its tree reads), and the hook streams and follows the settings in the frames shown surfaces read
type Frame = string | null;
// The top frame, the selection's frame and at most 8 frame rows
const MAX_SURFACE_FRAMES = 10;
const surfaceFrames: Record<FrameSurface, Frame[]> = { panel: [null], sidebar: [null], sources: [null] };

function activeFrames(): Frame[] {
  const windows: Record<FrameSurface, Window | null> = { panel: panelWindow, sidebar: sidebarWindow, sources: sourcesWindow };
  const shown = (['panel', 'sidebar', 'sources'] as const).filter((surface) => windows[surface]);
  return shown.length ? [...new Set(shown.flatMap((surface) => surfaceFrames[surface]))] : [null];
}

// Callback form on purpose: the Chrome 151 promise form resolves the bare value and rejects DevTools errors without their code
function evalIn<T>(frame: Frame, expression: string, callback: (result: T) => void = () => {}) {
  if (frame) chrome.devtools.inspectedWindow.eval<T>(expression, { frameURL: frame }, callback);
  else chrome.devtools.inspectedWindow.eval<T>(expression, callback);
}

const hookCall = (method: string, args: unknown[]) => `(function() {
    try {
      const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      if (hook && typeof hook.${method} === 'function') hook.${method}(${args.map((arg) => JSON.stringify(arg)).join(', ')});
    } catch (e) {}
  })()`;

function applyPref(row: (typeof PREF_HOOK_CALLS)[number], frames = row.top ? [null] : activeFrames(), on = readFlag(row.key, row.fallback)) {
  frames.forEach((frame) => (frame && row.top) || evalIn(frame, hookCall(row.method, row.args(on))));
}

function applyPrefs(frames?: Frame[]) {
  PREF_HOOK_CALLS.forEach((row) => applyPref(row, frames));
}

window.addEventListener('storage', (event) => {
  const row = PREF_HOOK_CALLS.find((r) => r.key === event.key || r.also === event.key);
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
  frames.forEach((frame) => evalIn(frame, hookCall('setStreaming', [on])));
}

function syncStreaming() {
  const on = panelVisible || sidebarVisible || sourcesVisible;
  if (on === streaming) return;
  streaming = on;
  evalStreaming(on);
  // Components can have gone while no surface was shown
  if (on) void watches.refresh();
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

const scriptSources = new Map<string, Promise<string>>();
// Frames with an install in flight, and who waits for it
const installs = new Map<Frame, Array<(installed: boolean) => void>>();

function getPageScript(file: string): Promise<string> {
  let source = scriptSources.get(file);
  if (!source) {
    source = fetch(chrome.runtime.getURL(`build/${file}`)).then((response) => response.text());
    scriptSources.set(file, source);
    source.catch(() => scriptSources.delete(file));
  }
  return source;
}

// Any page can forge the agents-wanted signal, so nothing is read from it: the top frame gets this one file, once per document
const AGENTS_WANTED_IN = `(function() {
    const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    return hook && typeof hook.provideAgents === 'function' && !hook.__au_agents__ ? performance.timeOrigin : null;
  })()`;
let agentsDocument: number | null = null;
let agentsLoading: object | null = null;

function loadAgents() {
  if (agentsLoading) return versionsSoon();
  const load = (agentsLoading = {});
  const done = () => {
    if (agentsLoading === load) agentsLoading = null;
  };
  evalIn<number | null>(null, AGENTS_WANTED_IN, (origin) => {
    if (typeof origin !== 'number' || origin === agentsDocument) {
      versionsSoon();
      return done();
    }
    followPackages();
    // The versions go first, so the first answer has them; a slow dev server does not hold the script back for long
    const versions = Promise.race([sendVersions(), new Promise((resolve) => setTimeout(resolve, VERSIONS_WAIT_MS))]);
    Promise.all([getPageScript('hook-agents.js'), versions]).then(([source]) => {
      if (agentsLoading !== load) return;
      if (agentRecording) evalIn(null, `location.origin === ${JSON.stringify(agentRecording.origin)} && ${hookCall('provideAgentRecording', [agentRecording.kept])}`);
      chrome.devtools.inspectedWindow.eval(source, (_result, failed) => {
        if (!failed) agentsDocument = origin;
        done();
      });
    }, done);
  });
}

const READ_AGENT_RECORDING = `(function() {
    try {
      const kept = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getAgentRecording();
      return typeof kept === 'string' && kept.length <= ${MAX_KEPT} ? { origin: location.origin, kept } : null;
    } catch (e) { return null; }
  })()`;
// What an agent's next stop compares with, over a reload of the same origin; only held here, so it goes when DevTools closes
let agentRecording: { origin: string; kept: string } | null = null;

function keepAgentRecording() {
  evalIn<typeof agentRecording>(null, READ_AGENT_RECORDING, (read) => {
    if (typeof read?.kept === 'string' && typeof read.origin === 'string') agentRecording = { origin: read.origin, kept: read.kept };
  });
}

function dropForeignRecording(url: string) {
  const { origin } = agentRecording ?? {};
  if (origin && !(url === origin || url?.startsWith(`${origin}/`))) agentRecording = null;
}

// Forged by a page, this only reloads that page, which it can do anyway
function reloadForAgent() {
  Promise.all([getPageScript('prehook.js'), getPageScript('hook.js')]).then(([prehook, hook]) => {
    chrome.devtools.inspectedWindow.reload({ injectedScript: recordOnStartScript({ profile: true, agent: true }, prehook, hook) });
  }, () => {});
}

const answerAgent = (what: string, answer: unknown) => hookCall('provideAnswer', [what, answer]);

function loadPluginScript() {
  getPageScript('hook-plugins.js').then((source) => evalIn(null, source, () => evalIn(null, answerAgent('plugins', null))), () => {});
}

const readClass = (id: string) => `(function() {
    try {
      const type = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentType(${JSON.stringify(id)});
      return typeof type === 'function' ? { document: performance.timeOrigin, origin: location.origin, text: Function.prototype.toString.call(type).slice(0, 1000) } : null;
    } catch (e) { return null; }
  })()`;
// The class text comes from the page, so only what the page's own origin serves is searched and fetched for it
let classOrigin = '';
const ownUrl = (url: string) => url.startsWith(`${classOrigin}/`);
const classLocator = new SourceLocator({
  scripts: () => pageScripts().then((scripts) => scripts.filter(({ url }) => ownUrl(url))),
  originals: () => mappedOriginals().then((urls) => urls.filter(ownUrl)),
  loaded: () => evalTop(PAGE_LOADED).then((loaded) => loaded === true),
  fetchText: (url) => (ownUrl(url) ? fetchText(url) : Promise.resolve(null)),
  fetchScript: (url) => (ownUrl(url) ? fetchScript(url) : Promise.resolve({ text: null, sourceMap: null })),
});

// The file as the page's source map names it; null when that is not certain
async function locateClass(id: string) {
  const type = (await evalTop(readClass(id))) as { document: number; origin: string; text: string } | null | undefined;
  if (typeof type?.document !== 'number' || typeof type.origin !== 'string' || typeof type.text !== 'string') return evalIn(null, answerAgent(id, null));
  classOrigin = type.origin;
  const position = await classLocator.findFunction(type.text);
  const located = position && (await classLocator.locate(position.url, position.line, position.column));
  const found = located && 'file' in located ? { file: 'relative' in located.file ? located.file.relative : located.file.absolute, line: located.line } : null;
  evalIn(null, `performance.timeOrigin === ${type.document} && ${answerAgent(id, found)}`);
}

function answerAsked(what: unknown) {
  if (what === 'plugins') loadPluginScript();
  else if (typeof what === 'string' && /^aui-\d+$/.test(what)) void locateClass(what).catch(() => evalIn(null, answerAgent(what, null)));
}

// The steps of Check for leaks that only DevTools can run; the answer goes to the agent inside the page
const COLLECT_LEAKS = 'globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.collectLeakGarbage?.()';
const evalTop = (code: string) => new Promise<unknown>((resolve) => evalIn(null, code, resolve));

const VERSIONS_WAIT_MS = 3000;
const VERSIONS_PAUSE_MS = 500;
const READ_APPS = `(function() {
    try {
      return { origin: performance.timeOrigin, apps: globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getApps().map(({ version }) => ({ version })) };
    } catch (e) { return null; }
  })()`;
let versionProof: { origin: number; proof: VersionProof } | null = null;
let versionsRun: object | null = null;
let versionsTimer: ReturnType<typeof setTimeout> | undefined;
let followsPackages = false;

// Only an extension page can prove package versions, so it hands them to the top frame's agent tools
async function sendVersions(): Promise<void> {
  const run = (versionsRun = {});
  const page = await new Promise<{ origin: number; apps: Array<{ version: number }> } | null | undefined>((resolve) => evalIn(null, READ_APPS, resolve));
  if (typeof page?.origin !== 'number' || !Array.isArray(page.apps)) return;
  const { origin, apps } = page;
  if (versionProof?.origin !== origin) versionProof = { origin, proof: createVersionProof(evalIn) };
  const proven = provenAurelia(await versionProof.proof.read(null, Promise.resolve(apps)));
  if (run === versionsRun) evalIn(null, `performance.timeOrigin === ${origin} && ${hookCall('provideVersions', [proven])}`);
}

function versionsSoon() {
  clearTimeout(versionsTimer);
  versionsTimer = setTimeout(() => void sendVersions().catch(() => {}), VERSIONS_PAUSE_MS);
}

function followPackages() {
  if (followsPackages) return;
  followsPackages = true;
  chrome.devtools.inspectedWindow.onResourceAdded?.addListener(({ url }) => {
    if (isViteUrl(url) || Object.keys(packageVersions([url])).length) versionsSoon();
  });
}

function installHooksIfAllowed() {
  activeFrames().forEach((frame) => installIn(frame));
}

// One evaluation: the panel evaluates in the page too, and a recording it resumes in between would keep rows the settings leave out or hide
function installSource(source: string, frame: Frame): string {
  const settings = PREF_HOOK_CALLS.filter((row) => !frame || !row.top).map((row) => hookCall(row.method, row.args(readFlag(row.key, row.fallback))));
  return [source, ...settings, ...(streaming ? [hookCall('setStreaming', [true])] : [])].join('\n;');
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
    getPageScript('hook.js')
      .then((source) => {
        evalIn(frame, installSource(source, frame), () => finish(true));
      })
      .catch(() => finish(false));
  });
}

function leaveFrame(frame: Frame) {
  if (streaming) evalStreaming(false, [frame]);
  PREF_HOOK_CALLS.forEach((row) => row.top || applyPref(row, [frame], false));
}

// The previous frame stops streaming and drops the settings; the new one gets the hook, streaming and the settings
chrome.runtime.onMessage.addListener((message: Partial<FrameSelectMessage>, _sender, sendResponse) => {
  if (message?.type !== 'au-devtools:frame' || message.tabId !== chrome.devtools.inspectedWindow.tabId || !message.surface) return;
  const before = activeFrames();
  const frame = message.frameURL ?? null;
  surfaceFrames[message.surface] = [...new Set([frame, ...(message.reads ?? [])])].slice(0, MAX_SURFACE_FRAMES);
  const after = activeFrames();
  before.filter((f) => !after.includes(f)).forEach(leaveFrame);
  const added = after.filter((f) => f !== frame && !before.includes(f));
  let left = added.length + 1;
  let result = false;
  const done = (installed: boolean, main: boolean) => {
    if (main) result = installed;
    if (--left === 0) sendResponse({ installed: result });
  };
  installIn(frame, (installed) => done(installed, true));
  added.forEach((f) => installIn(f, (installed) => done(installed, false)));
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

    // Path is relative to the extension root, not the devtools folder
    pane.setPage('../sidebar.html');
    installHooksIfAllowed();
    pane.onShown.addListener((win: Window) => {
      sidebarWindow = win;
      sidebarVisible = true;
      win.addEventListener(REPORT_EVENT, keepSelection);
      installHooksIfAllowed();
      syncStreaming();
      dispatchPanelVisibility(win, true);
    });
    pane.onHidden.addListener(() => {
      sidebarVisible = false;
      if (sidebarWindow) dispatchPanelVisibility(sidebarWindow, false);
      syncStreaming();
    });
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
chrome.runtime.onConnect.addListener((port) => {
  if (port.sender?.tab?.id === chrome.devtools.inspectedWindow.tabId) installHooksIfAllowed();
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

chrome.devtools.network.onNavigated.addListener((url) => readTimeOrigin((changed) => {
  if (changed) {
    dropForeignRecording(url);
    surfaceFrames.panel = [null];
    surfaceFrames.sidebar = [null];
    surfaceFrames.sources = [null];
    lastSelection = null;
    agentsLoading = null;
    watches.reloaded();
    workspaceRoots.clear();
    locator.clear();
    classLocator.clear();
    installHooksIfAllowed();
  }
  detectAfterLoad();
}));

const locator = new SourceLocator({ scripts: pageScripts, originals: mappedOriginals, fetchText, fetchScript });
const workspaceRoots = createWorkspaceRoots();

const inspectedOrigin = () => new Promise<string | null>((resolve) =>
  chrome.devtools.inspectedWindow.eval<string>('location.origin', (origin) => resolve(typeof origin === 'string' ? origin : null)));

const READ_TREE = `(function() {
    const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    if (!hook || typeof hook.getComponentTreeV2 !== 'function') return null;
    return { document: performance.timeOrigin, apps: hook.getComponentTreeV2().apps };
  })()`;

const watches = createWatchKeeper({
  readTree: (frame) => new Promise((resolve) => evalIn<FrameTree | null | undefined>(frame, READ_TREE, resolve)),
  setWatch: (frame, ...args) => new Promise((resolve) => evalIn<SetPropertyWatchResult | undefined>(frame, `globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.setPropertyWatch?.(${args.map((arg) => JSON.stringify(arg)).join(', ')})`, resolve)),
  // No surface may read this frame, so it gets the hook without streaming and settings
  installIn: (frame) => installIn(frame, () => activeFrames().includes(frame) || leaveFrame(frame)),
  onRestored: (frame, componentId) => {
    const detail: SelectionReport = { componentId, frameUrl: frame };
    [panelWindow, sidebarWindow, sourcesWindow].forEach((win) => win?.dispatchEvent(new CustomEvent(RESTORED_EVENT, { detail })));
  },
  readOrigin: inspectedOrigin,
});

chrome.runtime.onMessage.addListener((message: Partial<PropertyWatchReport>) => {
  if (message?.type === 'au-devtools:property-watch' && message.tabId === chrome.devtools.inspectedWindow.tabId) void watches.report(message as PropertyWatchReport);
});

chrome.runtime.onMessage.addListener((message: Partial<RuntimeHookBatch>, sender) => {
  if (message?.type !== 'au-devtools:events' || sender?.tab?.id !== chrome.devtools.inspectedWindow.tabId) return;
  const frame = sender.frameId === 0 ? null : sender.url ?? null;
  for (const { kind, payload } of message.batch?.events ?? []) {
    if (kind === 'tree-changed') watches.treeChanged(frame, (payload as TreeChangedPayload).removed);
    else if (kind === 'watch-stopped') watches.stopped(frame, payload as WatchStoppedPayload);
    else if (sender.frameId !== 0) continue;
    else if (kind === 'agents-wanted') loadAgents();
    else if (kind === 'agents-recorded') keepAgentRecording();
    else if (kind === 'agents-reload') reloadForAgent();
    else if (kind === 'agents-ask') answerAsked(payload);
    else if (kind === 'agents-leak-next') evalIn(null, LEAK_NEXT);
    else if (kind === 'agents-leak-finish') void finishLeaks(() => evalTop(COLLECT_LEAKS), evalTop);
  }
});

// DevTools calls this for its own source links once the user picks AureliaDevTools under Link handling;
// custom-scheme links go through the inspected tab, which needs no user gesture and leaves no blank tab
function registerLinkHandler() {
  if (typeof chrome.devtools.panels.setOpenResourceHandler !== 'function') return;
  chrome.devtools.panels.setOpenResourceHandler(createLinkHandler({
    prefs: () => inspectedOrigin().then((origin) => readEditorPrefs(origin)),
    hasChoice: hasEditorChoice,
    viteBase: () => createVersionProof(evalIn).viteBase(null),
    detectRoot: () => inspectedOrigin().then(workspaceRoots.detect),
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
      const root = win.document.querySelector('sources-app');
      if (root) followContentHeight(pane, root);
      sourcesVisible = true;
      installHooksIfAllowed();
      syncStreaming();
      dispatchPanelVisibility(win, true);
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
      syncStreaming();
      dispatchPanelVisibility(win, true);
    });
    panel.onHidden.addListener(() => {
      panelVisible = false;
      if (panelWindow) dispatchPanelVisibility(panelWindow, false);
      syncStreaming();
    });
  });
}

// Chrome runs show() only inside a DevTools-dispatched user action, such as inspectAurelia() in the Console
function showPanel(): void {
  if (!panelVisible) (aureliaPanel as (chrome.devtools.panels.ExtensionPanel & { show?: () => void }) | null)?.show?.();
}

let pendingOpen: OpenPanelMessage | null = null;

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
