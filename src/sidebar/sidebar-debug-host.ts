import {
  AureliaInfo,
  PluginActionResult,
  PluginInfo,
  PluginResult,
  ComponentTreeNode,
  ComponentTreeSnapshot,
  ComputedPropertyInfo,
  ConsoleLogResult,
  ConsoleLogTarget,
  ConsolePathSegment,
  ConsoleSlots,
  DISnapshot,
  EnhancedDISnapshot,
  HookCallError,
  ExpandedValue,
  HookEvent,
  RuntimeHookBatch,
  SetPropertyResult,
  LifecycleHooksSnapshot,
  OpenPanelMessage,
  Property,
  PropertyChangeRecord,
  PropertySnapshot,
  RouteSnapshot,
  SlotSnapshot,
  DefinitionInfo,
  DataFlowSnapshot,
  TemplateSnapshot,
  WatchOptions,
  PickedPayload,
  RouteSourceTarget,
  SourceNavResult,
  isHookCallError,
  PerformanceTrackConfig,
  UpdateHighlightStatus,
  ProfileSnapshotV3,
  ProfilingStatus,
  RecentUpdate,
  PendingActivation,
  TimelineConfig,
  TimelineSnapshot,
  RECORD_ON_START_KEY,
  RouteTestResult,
  RecordOnStart,
  RouterSnapshot,
  ServiceContainerInfo,
  ServiceRegistration,
  ContainerLookup,
  StoreCommandResult,
  StoreSnapshot,
  PropertyWatchState,
  SetPropertyWatchResult,
  DispatchSignalResult,
  MessagingGroup,
  MessagingListeners,
  MessagingSnapshot,
  MessageLogConfig,
  MessageLogSnapshot,
  SourceSite,
  ErrorEntry,
  FrameSelectMessage,
  FrameSurface,
  InspectedFrame,
  MemoryCounts,
  LeakCheckStatus,
  LeakReport,
  EditorOpenOutcome,
} from '../shared/types';
import { editorName, editorTemplate, editorUrl, fetchText, isJetBrainsUrl, openEditorUrl, projectFile, type EditorPrefs, type SourcePath } from '../shared/editor-link';
import { MAP_NOT_LOADED, NOT_FOUND, NO_SOURCE_MAP, SourceLocator, type Located, type ScriptSource } from './source-locator';
import { siteLabel } from './format';
import { isLocalOrigin, parseDevtoolsJson, WORKSPACE_JSON_PATH } from '../shared/workspace-root';
export interface DebugHostConsumer {
  followChromeSelection: boolean;
  onElementPicked(info: AureliaInfo | null): void;
  onPropertyChanges(changes: PropertyChangeRecord[], snapshot: PropertySnapshot): void;
  onHookEvents?(events: HookEvent[], dropped: number): void;
  onComponentPicked?(componentId: string): void;
  onPickerInterrupted?(): void;
  onInspectedPageNavigated?(): void;
  /** A same-document navigation (router pushState, hash change): the page and its hook stay */
  onInspectedUrlChanged?(): void;
  onPickerCancelled?(): void;
  /** The sidebar evaluates in the frame that owns the Elements selection; the panel keeps its chosen frame */
  followSelectionFrame?: boolean;
  onFrameGone?(): void;
  onFrameChanged?(): void;
}

export type EditorTarget =
  | { kind: 'component'; id: string; componentName?: string }
  | { kind: 'lifecycle'; id: string; hook: string; componentName?: string }
  | { kind: 'route'; routeId: string; target?: RouteSourceTarget; componentName?: string }
  | { kind: 'messaging'; appIndex: number; group: MessagingGroup; name: string; index: number }
  | { kind: 'service'; containerId: string; name: string }
  | { kind: 'site'; site: SourceSite };

function editorChoice(root: string, match: SourcePath): EditorFileChoice {
  const file = projectFile(root, match);
  const raw = 'relative' in match ? match.relative : match.absolute;
  return file ? { path: file.relative, absolute: file.absolute } : { path: raw, absolute: raw };
}

function notOpened(outcome: Exclude<EditorOpenOutcome, { kind: 'opened' }>, link: string, path: string, copied: boolean): string {
  const copiedNote = copied ? ' The path is copied.' : '';
  const jetbrains = isJetBrainsUrl(link);
  if (outcome.kind === 'missing') {
    const ide = outcome.product ?? 'your JetBrains IDE';
    return `${ide[0].toUpperCase()}${ide.slice(1)} could not find ${path}. Check that the project root in Settings is the folder ${ide} has open.${copiedNote}`;
  }
  if (outcome.kind === 'refused') {
    if (!jetbrains) return `Your editor answered ${outcome.status} and did not open the file.${copiedNote}`;
    return `Your JetBrains IDE did not open the file. In the IDE open Settings, search for "Allow unsigned requests", turn it on and try again.${copiedNote}`;
  }
  if (!jetbrains) return `Your editor did not answer.${copiedNote}`;
  const others = outcome.others.slice(0, 3).map(({ port, product }) => ` ${product} answers on port ${port}.`).join('');
  return `No JetBrains IDE answers on port ${new URL(link).port || 80}. Start the IDE, or choose another IDE in Settings.${copiedNote}${others}`;
}

export const noServiceClass =(name: string): string => `${name} is registered as a value, so there is no class to open.`;

export interface EditorFileChoice {
  path: string;
  absolute: string;
}

export interface EditorOpenResult {
  ok: boolean;
  message: string;
  /** Same-named files to pick from when the exact one cannot be found */
  choices?: EditorFileChoice[];
}

export type SiteOpenResult = EditorOpenResult;

export interface SearchResult {
  key: string;
  name: string;
  type: 'custom-element' | 'custom-attribute';
  containerless?: boolean;
  inShadowRoot?: boolean;
}

export interface DetectionSnapshot {
  state: 'checking' | 'detected' | 'not-found' | 'disabled' | null;
  version: number | null;
  hasPreHook: boolean;
}

export interface ExpressionEvaluation {
  success: boolean;
  value?: unknown;
  type?: string;
  error?: string;
}

type RuntimeMessage = { type?: string } & Record<string, any>;
type RuntimeMessageHandler = (message: RuntimeMessage, sender?: chrome.runtime.MessageSender) => void;

const INITIAL_SELECTION_DELAY_MS = 500;
const PICKED_PULL_MS = 250;
const exceptionMessage = ({ value, description, details }: chrome.devtools.inspectedWindow.EvaluationExceptionInfo): string => {
  const args = [...(details ?? [])];
  return value ? String(value) : description ? description.replace(/%s/g, () => String(args.shift() ?? '')) : 'Evaluation failed';
};

const orUnavailable = <T>(result: T | HookCallError | null): T | HookCallError => result ?? { error: 'DevTools hook not available' };

const STORE_CALL_TIMEOUT_MS = 2000;

export const withinTimeout = <T>(call: Promise<T>): Promise<T | HookCallError> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ error: 'The page did not answer in time' }), STORE_CALL_TIMEOUT_MS);
    void call.then((result) => {
      clearTimeout(timer);
      resolve(result);
    });
  });

interface PickerStart {
  started: boolean;
  streaming: boolean;
}

const PICKER_START = `(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const started = !!(h && typeof h.startPicker === 'function' && h.startPicker()); return { started, streaming: !!h && typeof h.setStreaming === 'function' }; } catch (e) { return { started: false, streaming: false }; } })()`;

// inspect() is the DevTools Command Line API, available to inspectedWindow.eval
const inspectVia = (lookup: 'getComponentHost' | 'getComponentType', id: string) =>
  `(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.${lookup} && h.${lookup}(${JSON.stringify(id)}); if (!n) return false; inspect(n); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

// The page resolves the function; the eval only carries the arguments as JSON
const inspectSource = (lookup: 'getConnectedAncestor' | 'getRouteSource' | 'getMessagingSource' | 'getLifecycleHookSource' | 'getServiceSource' | 'getSlotNode' | 'getTimelineTarget' | 'getLeakSource' | 'getMemberSource', ...args: unknown[]) =>
  `(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.${lookup} && h.${lookup}(${args.map((arg) => String(JSON.stringify(arg))).join(', ')}); if (!n) return false; if (typeof n !== 'function' && !n.nodeType) return n.url ? { site: { url: String(n.url), line: Number(n.line), column: Number(n.column) } } : n.error ? { error: String(n.error) } : false; inspect(n); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

// Same lookups as Open in Sources, but the page returns the function's text (or a known site) instead of calling inspect()
const sourceTextVia = (lookup: 'getComponentType' | 'getRouteSource' | 'getMessagingSource' | 'getLifecycleHookSource' | 'getServiceSource', ...args: unknown[]) =>
  `(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.${lookup} && h.${lookup}(${args.map((arg) => String(JSON.stringify(arg))).join(', ')}); if (!n) return false; if (typeof n === 'function') return { text: Function.prototype.toString.call(n).slice(0, 200000) }; return n.url ? { site: { url: String(n.url), line: Number(n.line), column: Number(n.column) } } : n.error ? { error: String(n.error) } : false; } catch (e) { return { error: String((e && e.message) || e) }; } })()`;


// getEventListeners and queryObjects are Command Line API functions, available to inspectedWindow.eval only
const MEMORY_COUNTS = (measure: boolean) =>
  `(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; if (!h || typeof h.getMemoryCounts !== 'function') return null; if (${measure} && typeof h.measurePageMemory === 'function') h.measurePageMemory(); const l = typeof getEventListeners === 'function' ? { window: getEventListeners(window), document: getEventListeners(document) } : undefined; return h.getMemoryCounts(l); } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

const LISTENERS = "typeof getEventListeners === 'function' ? { window: getEventListeners(window), document: getEventListeners(document) } : undefined";
const LEAK_NEXT = `(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; if (!h || typeof h.nextLeakCheck !== 'function') return null; return h.nextLeakCheck(${LISTENERS}); } catch (e) { return { error: String((e && e.message) || e) }; } })()`;
// The full garbage collection runs first, so the hook reads its weak references after it
const LEAK_FINISH = `(() => { try { const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; if (!h || typeof h.finishLeakCheck !== 'function') return null; const gc = typeof queryObjects === 'function'; if (gc) queryObjects(function AureliaDevtoolsGc() {}); return h.finishLeakCheck(gc, ${LISTENERS}, typeof $0 === 'undefined' ? undefined : $0); } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

const LEAK_GC_ROUNDS = 5;

export const COLLECT_GARBAGE ="typeof queryObjects === 'function' ? (queryObjects(function AureliaDevtoolsGc() {}), true) : false";

// The runtime Resource carries `type`; @types/chrome leaves it out
type PageResource = chrome.devtools.inspectedWindow.Resource & { type?: string };

function pageScripts(): Promise<ScriptSource[]> {
  return new Promise((resolve) => {
    const getResources = chrome?.devtools?.inspectedWindow?.getResources;
    if (typeof getResources !== 'function') return resolve([]);
    getResources((resources: PageResource[]) => resolve(resources.filter((resource) => resource.type === 'script').map((resource) => ({
      url: resource.url,
      content: () => new Promise<string | null>((done) => resource.getContent((content) => done(content ?? null))),
    }))));
  });
}

type EvalCallback<T> = (result: T, exception?: chrome.devtools.inspectedWindow.EvaluationExceptionInfo) => void;

interface FrameProbe {
  href: string;
  apps: number;
  version: 1 | 2 | null;
  frames?: string[];
}

// Reads the pre-hook's apps without the full hook, plus the current urls of same-origin child frames
const FRAME_PROBE = `(function __au_frame_probe__() {
  const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  const version = (h && h.version) || window.__AURELIA_DEVTOOLS_DETECTED_VERSION__ || window.__AURELIA_DEVTOOLS_VERSION__ || null;
  const running = h && Array.isArray(h.apps) ? h.apps.filter((app) => !app.stopped).length : 0;
  const frames = [];
  for (let i = 0; i < window.frames.length; i++) { try { frames.push(String(window.frames[i].location.href)); } catch (e) {} }
  return { href: location.href, apps: running || (version ? 1 : 0), version: version === 1 || version === 2 ? version : null, frames };
})()`;

// Same-origin iframe elements are visible to the top frame; a cross-origin frame has its own $0
const SELECTION_FRAME = `(function __au_selection_frame__() {
  const target = typeof $0 !== 'undefined' ? $0 : null;
  const doc = target && target.ownerDocument;
  return { top: location.href, url: !doc ? undefined : doc === document ? null : String(doc.location.href) };
})()`;
const SELECTION_IN_FRAME = `(function __au_selection_frame__() { return typeof $0 !== 'undefined' && !!$0; })()`;

const withoutHash = (url: string): string => url.replace(/#.*$/, '');
const originOf = (url: string): string | null => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

function frameLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.host + parsed.pathname;
  } catch {
    return url;
  }
}

function pageDocuments(): Promise<string[]> {
  return new Promise((resolve) => {
    const getResources = chrome?.devtools?.inspectedWindow?.getResources;
    if (typeof getResources !== 'function') return resolve([]);
    getResources((resources: PageResource[]) => resolve([...new Set(resources.filter((resource) => resource.type === 'document').map((resource) => resource.url))]));
  });
}

const FRAME_DISCOVERY_DEBOUNCE_MS = 300;

// No extension API selects the Console; the DevTools key forwarder runs its Ctrl+` "Show Console" action, which opens the drawer
function showConsoleDrawer(): void {
  const event = new KeyboardEvent('keydown', { key: '`', code: 'Backquote', ctrlKey: true, bubbles: true, cancelable: true });
  Object.defineProperty(event, 'keyCode', { value: 192 });
  document.dispatchEvent(event);
}

// openResource takes 0-based positions; older Chrome calls back without a status
function openResource(url: string, line: number, column: number): Promise<boolean> {
  const open = chrome?.devtools?.panels?.openResource;
  if (typeof open !== 'function') return Promise.resolve(false);
  return new Promise((resolve) => open(url, Math.max(0, line), Math.max(0, column), (status?: { isError?: boolean }) => resolve(!status?.isError)));
}

const pathLabel = (path: SourcePath) => ('relative' in path ? path.relative : path.absolute);

export class SidebarDebugHost {
  consumer: DebugHostConsumer | null = null;
  private pickedPullTimer: ReturnType<typeof setInterval> | null = null;
  private picking = false;
  private pickedPullPending = false;
  private propertyPollPending = false;
  private navigationListener: (() => void) | null = null;
  private propertyWatchInterval: number | null = null;
  private lastPropertySnapshot: PropertySnapshot | null = null;
  private watchingComponentKey: string | null = null;
  private useEventDrivenWatching = false;
  private selectionListener: (() => void) | null = null;
  private initialSelectionTimer: ReturnType<typeof setTimeout> | null = null;
  private propertyPollMs = 500;
  private pausedPolls: { picker: boolean; properties: boolean } | null = null;
  private stopHookEvents: (() => void) | null = null;
  private readonly locator = new SourceLocator({ scripts: pageScripts, fetchText });
  private readonly workspaceRoots = new Map<string, Promise<string | null>>();
  private selectedFrame: string | null = null;
  private selectedFrameId: number | null = null;
  private surface: FrameSurface = 'sidebar';
  private timeOrigin: number | null = null;

  get frameURL(): string | null {
    return this.selectedFrame;
  }

  attach(consumer: DebugHostConsumer) {
    this.consumer = consumer;

    if (!chrome?.devtools) return;

    this.selectionListener = () => {
      if (this.consumer?.followChromeSelection) {
        this.getSelectedElementInfo();
      }
    };
    chrome.devtools.panels.elements.onSelectionChanged.addListener(this.selectionListener);
    this.stopHookEvents = this.onRuntimeMessage('au-devtools:events', (message, sender) => this.onHookBatch(message as RuntimeHookBatch, sender));
    this.readTimeOrigin(() => undefined);
    this.navigationListener = () => this.readTimeOrigin((changed) => (changed ? this.onNavigated() : this.consumer?.onInspectedUrlChanged?.()));
    chrome.devtools.network?.onNavigated?.addListener(this.navigationListener);

    this.initialSelectionTimer = setTimeout(() => {
      this.initialSelectionTimer = null;
      if (this.consumer?.followChromeSelection) {
        this.getSelectedElementInfo();
      }
    }, INITIAL_SELECTION_DELAY_MS);
  }

  detach() {
    if (this.selectionListener && chrome?.devtools?.panels?.elements?.onSelectionChanged?.removeListener) {
      chrome.devtools.panels.elements.onSelectionChanged.removeListener(this.selectionListener);
    }
    this.selectionListener = null;
    if (this.initialSelectionTimer) {
      clearTimeout(this.initialSelectionTimer);
      this.initialSelectionTimer = null;
    }
    this.endPicking();
    if (this.navigationListener) chrome?.devtools?.network?.onNavigated?.removeListener?.(this.navigationListener);
    this.navigationListener = null;
    this.stopPropertyWatching();
    this.stopHookEvents?.();
    this.stopHookEvents = null;
    this.consumer = null;
  }

  isRuntimeAvailable(): boolean {
    try {
      return !!chrome?.runtime?.id;
    } catch {
      return false;
    }
  }

  private liveThemeName: string | null = null;

  /** DevTools' `setThemeChangeHandler` (not in @types/chrome) reports Settings > Appearance changes while open; `themeName` alone is fixed at load. */
  onThemeChange(listener: () => void): () => void {
    let active = true;
    try {
      const panels = chrome?.devtools?.panels as { setThemeChangeHandler?: (cb: (name: string) => void) => void } | undefined;
      panels?.setThemeChangeHandler?.((name) => {
        this.liveThemeName = name;
        if (active) listener();
      });
    } catch {
      // Older DevTools: the shell rereads themeName when the panel is shown
    }
    return () => {
      active = false;
    };
  }

  getThemeName(): string | null {
    try {
      return this.liveThemeName ?? (chrome?.devtools?.panels as { themeName?: string } | undefined)?.themeName ?? null;
    } catch {
      return null;
    }
  }

  onRuntimeMessage(type: string, handler: RuntimeMessageHandler): () => void {
    if (!chrome?.runtime?.onMessage?.addListener) return () => {};
    const listener = (message: RuntimeMessage, sender?: chrome.runtime.MessageSender) => {
      if (message?.type === type) handler(message, sender);
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => {
      chrome?.runtime?.onMessage?.removeListener?.(listener);
    };
  }

  refreshSelection(): void {
    this.getSelectedElementInfo();
  }

  getDetectionState(): Promise<DetectionSnapshot | null> {
    return this.evalExpression<DetectionSnapshot | null>(`(function() {
      const h = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const pre = !!(h && h.__au_devtools_prehook__);
      return {
        state: window.__AURELIA_DEVTOOLS_DETECTION_STATE__ || null,
        version: (pre && h.version) || window.__AURELIA_DEVTOOLS_DETECTED_VERSION__ || window.__AURELIA_DEVTOOLS_VERSION__ || null,
        hasPreHook: pre
      };
    })()`, null);
  }

  getExtensionVersion(): string {
    try {
      return chrome.runtime.getManifest().version;
    } catch {
      return '';
    }
  }

  reloadInspectedPage(): void {
    chrome?.devtools?.inspectedWindow?.reload?.();
  }

  // The pre-hook copy is a no-op when the content script's ran first; otherwise it keeps app capture and the Redux shim working
  async reloadAndRecord(config: RecordOnStart): Promise<boolean> {
    try {
      const read = (path: string) => fetch(chrome.runtime.getURL(path)).then((response) => response.text());
      const [prehook, hook] = await Promise.all([read('build/prehook.js'), read('build/hook.js')]);
      const injectedScript = `if (window === window.top) {\nwindow.${RECORD_ON_START_KEY} = ${JSON.stringify(config)};\n${prehook};\n${hook};\n}`;
      chrome.devtools.inspectedWindow.reload({ injectedScript });
      return true;
    } catch {
      return false;
    }
  }

  getInspectedTabId(): number | null {
    const tabId = chrome?.devtools?.inspectedWindow?.tabId;
    return typeof tabId === 'number' ? tabId : null;
  }

  openPanel(componentId?: string, tab?: string, focus?: OpenPanelMessage['focus']): Promise<boolean> {
    return this.sendToDevtoolsPage<{ shown?: boolean }>((tabId): OpenPanelMessage => ({ type: 'au-devtools:open-panel', tabId, ...(componentId ? { componentId } : {}), ...(tab ? { tab } : {}), ...(focus ? { focus } : {}) })).then((response) => response?.shown === true);
  }

  private sendToDevtoolsPage<R>(message: (tabId: number) => object): Promise<R | undefined> {
    const tabId = this.getInspectedTabId();
    if (tabId === null || !chrome?.runtime?.sendMessage) return Promise.resolve(undefined);
    return new Promise(resolve => {
      try {
        chrome.runtime.sendMessage(message(tabId), (response?: R) => {
          void chrome.runtime.lastError;
          resolve(response);
        });
      } catch {
        resolve(undefined);
      }
    });
  }

  // Frames: one frame at a time; every page eval goes through evalIn

  /** The top frame first, then every iframe with an Aurelia app or that cannot be evaluated; no probe when the page has no iframe */
  async listFrames(): Promise<InspectedFrame[]> {
    const documents = await pageDocuments();
    if (documents.length < 2) return [{ url: null, label: 'Top frame', title: documents[0] ?? '', apps: 0, version: null, inspectable: true }];
    const top = await this.probeFrame(null);
    const topOrigin = top ? originOf(top.href) : null;
    // The selected frame's url follows pushState, so it may be newer than its document resource
    const candidates = [...new Set([...documents, ...(top?.frames ?? []), ...(this.selectedFrame ? [this.selectedFrame] : [])])].filter((url) => url !== top?.href);
    const probed = await Promise.all(candidates.map(async (url) => ({ url, probe: await this.probeFrame(url) })));
    const frames: InspectedFrame[] = probed
      // A same-origin frame DevTools cannot find has moved on; the top frame already reported its current url
      .filter(({ url, probe }) => (probe ? probe.apps > 0 : originOf(url) !== topOrigin))
      .map(({ url, probe }) => ({
        url,
        label: probe ? frameLabel(url) : `${frameLabel(url)} (cannot inspect)`,
        title: url,
        apps: probe?.apps ?? 0,
        version: probe?.version ?? null,
        inspectable: !!probe,
      }));
    const topApps = top?.apps ?? 0;
    return [{ url: null, label: topApps ? 'Top frame' : 'Top frame (no Aurelia)', title: top?.href ?? '', apps: topApps, version: top?.version ?? null, inspectable: true }, ...frames];
  }

  private probeFrame(frameURL: string | null): Promise<FrameProbe | null> {
    return new Promise((resolve) => this.evalAt<FrameProbe | null>(frameURL, FRAME_PROBE, (result, exception) => resolve(exception?.isError || exception?.isException ? null : result ?? null)));
  }

  /** Installs the hook in the frame through the DevTools page, then targets every eval of this surface there */
  async selectFrame(frameURL: string | null, surface: FrameSurface = this.surface): Promise<boolean> {
    this.selectedFrame = frameURL;
    this.selectedFrameId = null;
    this.surface = surface;
    const response = await this.sendToDevtoolsPage<{ installed?: boolean }>((tabId): FrameSelectMessage => ({ type: 'au-devtools:frame', tabId, frameURL, surface }));
    return response?.installed === true;
  }

  onFrameDocumentAdded(listener: () => void): () => void {
    const added = chrome?.devtools?.inspectedWindow?.onResourceAdded;
    if (!added?.addListener) return () => {};
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onAdded = (resource: PageResource) => {
      if (resource?.type !== 'document') return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        listener();
      }, FRAME_DISCOVERY_DEBOUNCE_MS);
    };
    added.addListener(onAdded);
    return () => {
      if (timer) clearTimeout(timer);
      added.removeListener?.(onAdded);
    };
  }

  private evalAt<T>(frameURL: string | null, expression: string, callback: EvalCallback<T>): void {
    if (frameURL) chrome.devtools.inspectedWindow.eval<T>(expression, { frameURL }, callback);
    else chrome.devtools.inspectedWindow.eval<T>(expression, callback);
  }

  private evalIn<T>(expression: string, callback: EvalCallback<T> = () => {}): void {
    const frame = this.selectedFrame;
    this.evalAt<T>(frame, expression, (result, exception) => {
      if (frame && frame === this.selectedFrame && exception?.code === 'E_NOTFOUND') this.onSelectedFrameGone();
      callback(result, exception);
    });
  }

  private onSelectedFrameGone(): void {
    void this.selectFrame(null);
    this.consumer?.onFrameGone?.();
  }

  private fromSelectedFrame(sender?: chrome.runtime.MessageSender): boolean {
    if (!this.selectedFrame) return sender?.frameId === 0;
    if (!sender?.frameId || !sender.url) return false;
    if (sender.frameId !== this.selectedFrameId && withoutHash(sender.url) !== withoutHash(this.selectedFrame)) return false;
    // DevTools finds a frame by its current url, which follows pushState and hash changes inside the frame
    this.selectedFrameId = sender.frameId;
    this.selectedFrame = sender.url;
    return true;
  }

  /** The frame that owns $0; undefined when nothing is selected */
  private async selectionFrame(): Promise<string | null | undefined> {
    const where = await new Promise<{ top: string; url?: string | null } | null>((resolve) => this.evalAt<{ top: string; url?: string | null } | null>(null, SELECTION_FRAME, (result) => resolve(result ?? null)));
    if (!where || where.url !== undefined) return where?.url;
    for (const url of (await pageDocuments()).filter((doc) => doc !== where.top)) {
      const owns = await new Promise<boolean>((resolve) => this.evalAt<boolean>(url, SELECTION_IN_FRAME, (result) => resolve(result === true)));
      if (owns) return url;
    }
    return undefined;
  }

  private onHookBatch(message: RuntimeHookBatch, sender?: chrome.runtime.MessageSender): void {
    // runtime.sendMessage reaches every extension page, so only the inspected tab's selected frame counts
    if (sender?.tab?.id !== this.getInspectedTabId() || !this.fromSelectedFrame(sender)) return;
    const batch = message.batch;
    if (!Array.isArray(batch?.events)) return;
    this.consumer?.onHookEvents?.(batch.events, batch.dropped ?? 0);
    if (this.picking && batch.events.some((event) => event.kind === 'picker-cancelled')) {
      this.endPicking();
      this.consumer?.onPickerCancelled?.();
    }
    const picked = batch.events.find((event) => event.kind === 'picked');
    const componentId = (picked?.payload as PickedPayload | undefined)?.componentId;
    if (typeof componentId !== 'string') return;
    this.endPicking();
    this.consumer?.onComponentPicked?.(componentId);
  }

  setStreaming(on: boolean): Promise<unknown> {
    return this.evalHook('setStreaming', on);
  }

  getComponentTreeV2(): Promise<ComponentTreeSnapshot | HookCallError | null> {
    return this.evalHook<ComponentTreeSnapshot>('getComponentTreeV2');
  }

  watchComponent(componentId: string): Promise<boolean> {
    return this.evalHook<boolean>('watchComponent', componentId).then((r) => r === true);
  }

  unwatchComponent(componentId: string): Promise<boolean> {
    return this.evalHook<boolean>('unwatchComponent', componentId).then((r) => r === true);
  }

  setPropertyById(componentId: string, name: string, value: unknown): Promise<SetPropertyResult> {
    return this.evalHook<SetPropertyResult>('setPropertyById', componentId, name, value).then(
      (r) => r ?? { error: 'DevTools hook not available' }
    );
  }

  setPropertyPath(componentId: string, path: ConsolePathSegment[], value: unknown): Promise<SetPropertyResult> {
    return this.evalHook<SetPropertyResult>('setPropertyPath', componentId, path, value).then((r) => r ?? { error: 'DevTools hook not available' });
  }

  addPropertyEntry(componentId: string, path: ConsolePathSegment[], key: string | null, value: unknown): Promise<SetPropertyResult> {
    return this.evalHook<SetPropertyResult>('addPropertyEntry', componentId, path, key, value).then((r) => r ?? { error: 'DevTools hook not available' });
  }

  deletePropertyEntry(componentId: string, path: ConsolePathSegment[]): Promise<SetPropertyResult> {
    return this.evalHook<SetPropertyResult>('deletePropertyEntry', componentId, path).then((r) => r ?? { error: 'DevTools hook not available' });
  }

  copyValue(debugId: number): Promise<string | null> {
    return this.evalHook<string | null>('copyValueForId', debugId).then((r) => (typeof r === 'string' ? r : null));
  }

  getExpandedValue(debugId: number): Promise<ExpandedValue | null> {
    return this.evalExpression<ExpandedValue | null>(
      `window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getExpandedDebugValueForId(${JSON.stringify(debugId)})`,
      null
    );
  }

  evaluateExpression(componentKey: string, expression: string): Promise<ExpressionEvaluation> {
    const code = `
      (function() {
        try {
          const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
          if (!hook || typeof hook.evaluateInComponentContext !== 'function') {
            return { success: false, error: 'DevTools hook not available' };
          }
          return hook.evaluateInComponentContext(${JSON.stringify(componentKey)}, ${JSON.stringify(expression)});
        } catch (e) {
          return { success: false, error: e && e.message ? e.message : String(e) };
        }
      })()
    `;
    return new Promise(resolve => {
      if (!chrome?.devtools?.inspectedWindow) {
        resolve({ success: false, error: 'DevTools not available' });
        return;
      }
      this.evalIn<ExpressionEvaluation | null>(code, (result, exception) => {
        if (exception && (exception.isException || exception.isError)) {
          resolve({ success: false, error: exceptionMessage(exception) });
          return;
        }
        if (!result) {
          resolve({ success: false, error: 'Unknown response format' });
          return;
        }
        if (result.error && !result.success) {
          resolve({ success: false, error: String(result.error) });
          return;
        }
        resolve(result);
      });
    });
  }

  private evalExpression<T>(expression: string, fallback: T): Promise<T> {
    return new Promise(resolve => {
      if (!chrome?.devtools?.inspectedWindow) {
        resolve(fallback);
        return;
      }
      this.evalIn<T>(expression, (result, exception) => {
        if (exception && (exception.isException || exception.isError)) {
          resolve(fallback);
          return;
        }
        resolve(result ?? fallback);
      });
    });
  }

  private async getSelectedElementInfo() {
    if (!chrome?.devtools) return;
    if (this.consumer?.followSelectionFrame) {
      const frame = await this.selectionFrame();
      if (frame !== undefined && frame !== this.selectedFrame) {
        await this.selectFrame(frame, 'sidebar');
        this.consumer?.onFrameChanged?.();
      }
    }

    const selectionEval = `
      (function() {
        const target = typeof $0 !== 'undefined' ? $0 : null;
        const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
        if (!hook || !target) {
          return null;
        }

        function getDomPath(element) {
          if (!element || element.nodeType !== 1) return '';
          const segments = [];
          let current = element;
          while (current && current.nodeType === 1 && current !== document) {
            const tag = current.tagName ? current.tagName.toLowerCase() : 'unknown';
            let index = 1;
            let sibling = current;
            while ((sibling = sibling.previousElementSibling)) {
              if (sibling.tagName === current.tagName) index++;
            }
            segments.push(tag + ':nth-of-type(' + index + ')');
            current = current.parentElement;
          }
          segments.push('html');
          return segments.reverse().join(' > ');
        }

        // Get component info - traverse=true means it will walk up the DOM
        // to find the nearest Aurelia component/binding context
        let info = null;
        let isBindingContext = false;
        const selectedTagName = (target.tagName ? target.tagName.toLowerCase() : 'unknown') +
          (target.id ? '#' + target.id : target.classList && target.classList.length ? '.' + target.classList[0] : '');
        const overrideContext = hook.getOverrideContextForNode ? hook.getOverrideContextForNode(target) : null;

        if (hook.getCustomElementInfo) {
          info = hook.getCustomElementInfo(target, false);
        }

        // If no component found via getCustomElementInfo, try to find binding context
        // by walking up the DOM manually looking for $au or .au properties
        if (!info || (!info.customElementInfo && (!info.customAttributesInfo || !info.customAttributesInfo.length))) {
          let el = target.parentElement;
          while (el && el !== document.body) {
            // Check for Aurelia v2
            if (el.$au) {
              const auV2 = el.$au;
              const customElement = auV2['au:resource:custom-element'];
              if (customElement) {
                // Re-call with this element to get proper info extraction
                info = hook.getCustomElementInfo(el, false);
                if (info) {
                  isBindingContext = true;
                  break;
                }
              }
            }
            // Check for Aurelia v1
            if (el.au && el.au.controller) {
              info = hook.getCustomElementInfo(el, false);
              if (info) {
                isBindingContext = true;
                break;
              }
            }
            el = el.parentElement;
          }
        }

        if (info && info.customElementInfo && overrideContext?.properties?.length) {
          if (!info.customElementInfo.overrideContext || !info.customElementInfo.overrideContext.length) {
            info.customElementInfo.overrideContext = overrideContext.properties;
          }
        }

        if ((!info || (!info.customElementInfo && (!info.customAttributesInfo || !info.customAttributesInfo.length))) && overrideContext?.properties?.length) {
          info = {
            customElementInfo: {
              name: 'binding context',
              aliases: [],
              key: '__binding_context__',
              bindables: [],
              properties: [],
              overrideContext: overrideContext.properties
            },
            customAttributesInfo: []
          };
          isBindingContext = true;
        }

        if (!info) return { customElementInfo: null, customAttributesInfo: [], __selectedElement: selectedTagName };

        const domPath = getDomPath(target);
        info.__auDevtoolsDomPath = domPath;
        info.__selectedElement = selectedTagName;
        info.__isBindingContext = isBindingContext;
        if (info.customElementInfo) {
          info.customElementInfo.__auDevtoolsDomPath = domPath;
        }
        if (Array.isArray(info.customAttributesInfo)) {
          info.customAttributesInfo.forEach(attr => {
            if (attr) attr.__auDevtoolsDomPath = domPath;
          });
        }

        return info;
      })();
    `;

    this.evalIn(selectionEval, (info: AureliaInfo) => {
      if (info && this.consumer) {
        this.consumer.onElementPicked(info);
      }
    });
  }

  // Picker and highlight: the page-side overlay owns drawing; picks arrive as pushed 'picked' events

  highlight(componentId: string | null): Promise<unknown> {
    return this.evalHook('highlight', { componentId });
  }

  async startPicker(): Promise<boolean> {
    this.picking = true;
    const result = await this.evalExpression<PickerStart | null>(PICKER_START, null);
    if (!this.picking) return false;
    if (!result?.started) {
      this.picking = false;
      return false;
    }
    // Pull only when the hook cannot push (design D4): the one exception to the event-only picker
    if (!result.streaming) this.startPickedPull();
    return true;
  }

  stopPicker(): void {
    this.endPicking();
    void this.evalHook('stopPicker');
  }

  private endPicking(): void {
    this.picking = false;
    this.stopPickedPull();
    if (this.pausedPolls) this.pausedPolls.picker = false;
  }

  private startPickedPull(): void {
    this.stopPickedPull();
    if (this.pausedPolls) {
      this.pausedPolls.picker = true;
      return;
    }
    this.pickedPullTimer = setInterval(() => void this.pullPicked(), PICKED_PULL_MS);
  }

  private stopPickedPull(): void {
    if (this.pickedPullTimer) clearInterval(this.pickedPullTimer);
    this.pickedPullTimer = null;
  }

  private async pullPicked(): Promise<void> {
    if (this.pickedPullPending) return;
    this.pickedPullPending = true;
    const id = await this.evalHook<string | null>('getPickedComponentId').finally(() => { this.pickedPullPending = false; });
    if (typeof id !== 'string' || !this.picking) return;
    this.endPicking();
    this.consumer?.onComponentPicked?.(id);
  }

  // Chrome 158 fires onNavigated for pushState too; only a new document has a new timeOrigin
  private readTimeOrigin(done: (changed: boolean) => void): void {
    this.evalAt<unknown>(null, 'performance.timeOrigin', (origin) => {
      const known = typeof origin === 'number' ? origin : null;
      const changed = known === null || known !== this.timeOrigin;
      this.timeOrigin = known;
      done(changed);
    });
  }

  private onNavigated(): void {
    this.locator.clear();
    this.workspaceRoots.clear();
    this.selectedFrame = null;
    this.selectedFrameId = null;
    this.consumer?.onInspectedPageNavigated?.();
    if (!this.picking) return;
    this.endPicking();
    this.consumer?.onPickerInterrupted?.();
  }

  setActive(active: boolean): void {
    if (!active) {
      if (this.pausedPolls) return;
      this.pausedPolls = { picker: this.pickedPullTimer !== null, properties: this.propertyWatchInterval !== null };
      this.stopPickedPull();
      this.stopPropertyPoll();
      return;
    }
    const paused = this.pausedPolls;
    this.pausedPolls = null;
    if (paused?.picker && this.picking) this.startPickedPull();
    if (paused?.properties && this.watchingComponentKey) this.startPropertyPoll();
  }

  // Property watching
  startPropertyWatching(options: WatchOptions) {
    this.stopPropertyWatching();
    this.watchingComponentKey = options.componentKey;

    this.tryEventDrivenWatching(options.componentKey).then(success => {
      // watchComponent may have stopped this fallback while the check was in flight
      if (this.watchingComponentKey !== options.componentKey) return;
      if (success) {
        this.useEventDrivenWatching = true;
      } else {
        this.useEventDrivenWatching = false;
        this.propertyPollMs = options.pollInterval || 500;

        this.getPropertySnapshot(options.componentKey).then(snapshot => {
          this.lastPropertySnapshot = snapshot;
        });

        this.startPropertyPoll();
      }
    });
  }

  private tryEventDrivenWatching(componentKey: string): Promise<boolean> {
    return new Promise(resolve => {
      if (!chrome?.devtools) {
        resolve(false);
        return;
      }

      const expr = `
        (function() {
          try {
            const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook || typeof hook.attachPropertyWatchers !== 'function') return false;
            return hook.attachPropertyWatchers(${JSON.stringify(componentKey)});
          } catch { return false; }
        })();
      `;

      this.evalIn(expr, (result: boolean) => {
        resolve(result === true);
      });
    });
  }

  private startPropertyPoll(): void {
    this.stopPropertyPoll();
    if (this.pausedPolls) {
      this.pausedPolls.properties = true;
      return;
    }
    this.propertyWatchInterval = setInterval(() => this.checkForPropertyChanges(), this.propertyPollMs) as unknown as number;
  }

  private stopPropertyPoll(): void {
    if (this.propertyWatchInterval) clearInterval(this.propertyWatchInterval);
    this.propertyWatchInterval = null;
  }

  stopPropertyWatching() {
    this.stopPropertyPoll();

    if (this.useEventDrivenWatching && this.watchingComponentKey && chrome?.devtools) {
      const componentKey = this.watchingComponentKey;
      this.evalIn(`
        (function() {
          try {
            const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (hook && typeof hook.detachPropertyWatchers === 'function') {
              hook.detachPropertyWatchers(${JSON.stringify(componentKey)});
            }
          } catch {}
        })();
      `);
    }

    this.watchingComponentKey = null;
    this.lastPropertySnapshot = null;
    this.useEventDrivenWatching = false;
  }

  private checkForPropertyChanges() {
    if (!this.watchingComponentKey || this.propertyPollPending) return;
    this.propertyPollPending = true;

    this.getPropertySnapshot(this.watchingComponentKey).finally(() => { this.propertyPollPending = false; }).then(snapshot => {
      if (!snapshot || !this.lastPropertySnapshot) {
        this.lastPropertySnapshot = snapshot;
        return;
      }

      const changes = this.diffPropertySnapshots(this.lastPropertySnapshot, snapshot);
      if (changes.length > 0) {
        this.lastPropertySnapshot = snapshot;
        if (this.consumer) {
          this.consumer.onPropertyChanges(changes, snapshot);
        }
      }
    });
  }

  private diffPropertySnapshots(oldSnap: PropertySnapshot, newSnap: PropertySnapshot) {
    const changes: any[] = [];

    const compare = (oldProps: any[], newProps: any[], type: string) => {
      const oldMap = new Map(oldProps.map(p => [p.name, p]));
      const newMap = new Map(newProps.map(p => [p.name, p]));

      for (const [name, newProp] of newMap) {
        const oldProp = oldMap.get(name);
        if (!oldProp || !this.valuesEqual(oldProp.value, newProp.value)) {
          changes.push({
            componentKey: newSnap.componentKey,
            propertyName: name,
            propertyType: type,
            oldValue: oldProp?.value,
            newValue: newProp.value,
            timestamp: newSnap.timestamp,
          });
        }
      }
    };

    compare(oldSnap.bindables, newSnap.bindables, 'bindable');
    compare(oldSnap.properties, newSnap.properties, 'property');

    return changes;
  }

  private valuesEqual(a: unknown, b: unknown): boolean {
    if (a === b) return true;
    if (typeof a !== typeof b) return false;
    if (a === null || b === null) return a === b;
    if (typeof a === 'object') {
      try {
        return JSON.stringify(a) === JSON.stringify(b);
      } catch {
        return false;
      }
    }
    return false;
  }

  getPropertySnapshot(componentKey: string): Promise<PropertySnapshot | null> {
    return new Promise(resolve => {
      if (!chrome?.devtools) {
        resolve(null);
        return;
      }

      const expr = `
        (function() {
          try {
            const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook || !hook.getComponentByKey) return null;
            const info = hook.getComponentByKey(${JSON.stringify(componentKey)});
            if (!info) return null;

            const serialize = val => {
              if (val === null) return { value: null, type: 'null' };
              if (val === undefined) return { value: undefined, type: 'undefined' };
              const t = typeof val;
              if (t === 'function') return { value: '[Function]', type: 'function' };
              if (t === 'object') {
                try {
                  return { value: JSON.parse(JSON.stringify(val)), type: Array.isArray(val) ? 'array' : 'object' };
                } catch { return { value: '[Object]', type: 'object' }; }
              }
              return { value: val, type: t };
            };

            return {
              componentKey: ${JSON.stringify(componentKey)},
              bindables: (info.bindables || []).map(b => ({ name: b.name, ...serialize(b.value) })),
              properties: (info.properties || []).map(p => ({ name: p.name, ...serialize(p.value) })),
              timestamp: Date.now()
            };
          } catch { return null; }
        })();
      `;

      this.evalIn(expr, (result: PropertySnapshot | null) => {
        resolve(result);
      });
    });
  }

  // Search
  searchComponents(query: string): Promise<SearchResult[]> {
    return new Promise(resolve => {
      if (!chrome?.devtools) {
        resolve([]);
        return;
      }

      const expr = `
        (function() {
          try {
            const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook) return [];

            const results = [];
            const query = ${JSON.stringify(query.toLowerCase())};

            const processTree = (nodes) => {
              if (!nodes) return;
              for (const node of nodes) {
                if (node.customElementInfo) {
                  const name = node.customElementInfo.name || '';
                  if (name.toLowerCase().includes(query)) {
                    results.push({
                      key: node.customElementInfo.instanceId || node.customElementInfo.key || name,
                      name: name,
                      type: 'custom-element'
                    });
                  }
                }
                if (node.customAttributesInfo) {
                  for (const attr of node.customAttributesInfo) {
                    if (attr && attr.name && attr.name.toLowerCase().includes(query)) {
                      results.push({
                        key: attr.instanceId || attr.key || attr.name,
                        name: attr.name,
                        type: 'custom-attribute'
                      });
                    }
                  }
                }
                if (node.children) processTree(node.children);
              }
            };

            const v2 = hook.getComponentTreeV2 && hook.getComponentTreeV2();
            const walkV2 = (nodes) => {
              for (const node of nodes) {
                if (node.kind !== 'synthetic' && node.name.toLowerCase().includes(query)) {
                  results.push({
                    key: node.componentId,
                    name: node.name,
                    type: node.kind === 'custom-element' ? 'custom-element' : 'custom-attribute',
                    containerless: node.containerless,
                    inShadowRoot: node.inShadowRoot
                  });
                }
                walkV2(node.children);
              }
            };

            if (v2 && v2.version === 2) {
              walkV2(v2.apps);
            } else if (hook.getComponentTree) {
              processTree(hook.getComponentTree() || []);
            } else if (hook.getAllInfo) {
              const flat = hook.getAllInfo() || [];
              for (const item of flat) {
                if (item.customElementInfo) {
                  const name = item.customElementInfo.name || '';
                  if (name.toLowerCase().includes(query)) {
                    results.push({
                      key: item.customElementInfo.instanceId || item.customElementInfo.key || name,
                      name: name,
                      type: 'custom-element'
                    });
                  }
                }
              }
            }

            return results.slice(0, 20);
          } catch { return []; }
        })();
      `;

      this.evalIn(expr, (results: SearchResult[]) => {
        resolve(Array.isArray(results) ? results : []);
      });
    });
  }

  selectComponentByKey(key: string): void {
    if (!chrome?.devtools) return;
    if (this.initialSelectionTimer) {
      clearTimeout(this.initialSelectionTimer);
      this.initialSelectionTimer = null;
    }

    const expr = `
      (function() {
        try {
          const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
          if (!hook) return null;

          const targetKey = ${JSON.stringify(key)};
          let result = null;

          // Try getComponentByKey first if available
          if (hook.getComponentByKey) {
            const info = hook.getComponentByKey(targetKey);
            if (info) {
              const hostNode = hook.getComponentHost?.(targetKey);
              const onHost = hostNode && hook.getCustomElementInfo?.(hostNode, false);
              const sameElement = onHost?.customElementInfo?.instanceId === info.instanceId;
              result = { customElementInfo: info, customAttributesInfo: sameElement ? onHost.customAttributesInfo : [] };
            }
          }

          // Otherwise search through the tree
          if (!result) {
            const findInTree = (nodes) => {
              if (!nodes) return null;
              for (const node of nodes) {
                if (node.customElementInfo) {
                  const nodeKey = node.customElementInfo.instanceId || node.customElementInfo.key || node.customElementInfo.name;
                  if (nodeKey === targetKey) {
                    return {
                      customElementInfo: node.customElementInfo,
                      customAttributesInfo: node.customAttributesInfo || []
                    };
                  }
                }
                if (node.customAttributesInfo) {
                  for (const attr of node.customAttributesInfo) {
                    const attrKey = attr.instanceId || attr.key || attr.name;
                    if (attrKey === targetKey) {
                      return {
                        customElementInfo: null,
                        customAttributesInfo: [attr]
                      };
                    }
                  }
                }
                if (node.children) {
                  const found = findInTree(node.children);
                  if (found) return found;
                }
              }
              return null;
            };

            if (hook.getComponentTree) {
              result = findInTree(hook.getComponentTree() || []);
            }
          }

          // Fallback to flat list
          if (!result && hook.getAllInfo) {
            const flat = hook.getAllInfo() || [];
            for (const item of flat) {
              if (item.customElementInfo) {
                const nodeKey = item.customElementInfo.instanceId || item.customElementInfo.key || item.customElementInfo.name;
                if (nodeKey === targetKey) {
                  result = {
                    customElementInfo: item.customElementInfo,
                    customAttributesInfo: item.customAttributesInfo || []
                  };
                  break;
                }
              }
            }
          }

          return result;
        } catch { return null; }
      })();
    `;

    this.evalIn(expr, (info: AureliaInfo) => {
      if (info && this.consumer) {
        this.consumer.onElementPicked(info);
      }
    });
  }

  // Source navigation: id-only evals (design D5)
  revealInElements(componentId: string): Promise<SourceNavResult> {
    return this.navigate(inspectVia('getComponentHost', componentId));
  }

  /** Selects in Elements the host of the nearest ancestor component still on the page */
  revealConnectedAncestor(componentId: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getConnectedAncestor', componentId));
  }

  scrollIntoView(componentId: string): Promise<boolean | HookCallError> {
    return this.evalHook<boolean>('scrollComponentIntoView', componentId).then(orUnavailable);
  }

  openInSources(componentId: string): Promise<SourceNavResult> {
    return this.navigate(inspectVia('getComponentType', componentId));
  }

  openRouteSource(routeId: string, target?: RouteSourceTarget): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getRouteSource', routeId, target));
  }

  openMessagingSource(appIndex: number, group: MessagingGroup, name: string, index: number): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getMessagingSource', appIndex, group, name, index));
  }

  openMemberSource(componentId: string, member: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getMemberSource', componentId, member));
  }

  openLifecycleHook(componentId: string, hook: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getLifecycleHookSource', componentId, hook));
  }

  revealSlot(componentId: string, slotIndex: number): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getSlotNode', componentId, slotIndex));
  }

  revealTimelineTarget(rowId: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getTimelineTarget', rowId));
  }

  openServiceSource(containerId: string, name: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getServiceSource', containerId, name));
  }

  /** Original file first (DevTools shows a bound workspace file in its place), then the bundle position. */
  async openSourceSite(site: SourceSite): Promise<SiteOpenResult> {
    const located = await this.locator.locate(site.url, site.line - 1, site.column - 1);
    if ('url' in located && located.url && (await openResource(located.url, located.line - 1, located.column - 1))) {
      return { ok: true, message: `Opened ${pathLabel(located.file)}:${located.line} in Sources` };
    }
    if (!(await openResource(site.url, site.line - 1, site.column - 1))) {
      return { ok: false, message: `Could not open ${siteLabel(site)} in Sources. Reload the page with DevTools open and try again.` };
    }
    const error = 'error' in located ? located.error : '';
    const reason = error.startsWith(NO_SOURCE_MAP) ? 'the script has no source map'
      : error.startsWith(MAP_NOT_LOADED) ? 'the source map could not be loaded'
        : 'DevTools has not loaded the original file';
    return { ok: true, message: `Opened ${siteLabel(site)} in Sources. This is compiled code: ${reason}.` };
  }

  /** A script position as Long Animation Frames report it (a character offset), opened as line and column; line 1 when the script text is not available. */
  async openScriptAt(url: string, charPosition: number): Promise<SiteOpenResult> {
    const script = (await pageScripts()).find((s) => s.url === url);
    const before = ((await script?.content()) ?? '').slice(0, Math.max(0, charPosition)).split('\n');
    return this.openSourceSite({ url, line: before.length, column: before[before.length - 1].length + 1 });
  }

  /** The project folder a local dev server publishes for Chrome's automatic workspace folders, read once per origin and page load. */
  async detectWorkspaceRoot(): Promise<string | null> {
    const origin = await this.evalPage<string>('location.origin');
    if (typeof origin !== 'string' || !isLocalOrigin(origin)) return null;
    let root = this.workspaceRoots.get(origin);
    if (!root) {
      root = fetchText(origin + WORKSPACE_JSON_PATH).then((text) => (text === null ? null : parseDevtoolsJson(text)));
      this.workspaceRoots.set(origin, root);
    }
    return root;
  }

  async openInEditor(target: EditorTarget, prefs: EditorPrefs): Promise<EditorOpenResult> {
    const located = await this.locateForEditor(target);
    if ('choices' in located) return { ok: false, message: located.error, choices: located.choices.map((match) => editorChoice(prefs.root, match)) };
    if ('error' in located) return { ok: false, message: located.error };
    return this.openEditorAt(located.file, located.line, located.column, prefs);
  }

  openFileInEditor(choice: EditorFileChoice, prefs: EditorPrefs): Promise<EditorOpenResult> {
    return this.openEditorAt({ absolute: choice.absolute }, 1, 1, prefs);
  }

  private async openEditorAt(path: SourcePath, line: number, column: number, prefs: EditorPrefs): Promise<EditorOpenResult> {
    const file = projectFile(prefs.root, path);
    if (!file) return { ok: false, message: `The file ${'relative' in path ? path.relative : path.absolute} is outside the project folder ${prefs.root}. Check the project root in Settings.` };
    const label = `${file.relative}:${line}`;
    const link = editorUrl(editorTemplate(prefs), file, line, column);
    const outcome = await openEditorUrl(link);
    if (outcome.kind === 'opened') return { ok: true, message: `Opened ${label} in ${outcome.product ?? (prefs.preset === 'jetbrains' ? 'your JetBrains IDE' : editorName(prefs))}` };
    const copied = await navigator.clipboard?.writeText(`${file.absolute}:${line}:${column}`).then(() => true, () => false);
    return { ok: false, message: notOpened(outcome, link, file.absolute, !!copied) };
  }

  private async locateForEditor(target: EditorTarget): Promise<Located | { error: string; choices: SourcePath[] }> {
    if (target.kind === 'site') return this.locator.locate(target.site.url, target.site.line - 1, target.site.column - 1);
    const code = target.kind === 'component' ? sourceTextVia('getComponentType', target.id)
      : target.kind === 'lifecycle' ? sourceTextVia('getLifecycleHookSource', target.id, target.hook)
      : target.kind === 'route' ? sourceTextVia('getRouteSource', target.routeId, target.target)
      : target.kind === 'service' ? sourceTextVia('getServiceSource', target.containerId, target.name)
        : sourceTextVia('getMessagingSource', target.appIndex, target.group, target.name, target.index);
    const page = await this.evalPage<{ text: string } | { site: SourceSite } | HookCallError | false>(code);
    if (!page) return { error: NOT_FOUND };
    if ('error' in page) return target.kind === 'service' && page.error === 'no-class' ? { error: noServiceClass(target.name) } : page;
    if ('site' in page) return this.locator.locate(page.site.url, page.site.line - 1, page.site.column - 1);
    const position = await this.locator.findFunction(page.text);
    if (position) return this.locator.locate(position.url, position.line, position.column);
    // A name match would open the class at line 1, not the hook
    const name = target.kind === 'component' || target.kind === 'route' ? target.componentName : undefined;
    const matches = name ? await this.locator.byName(name) : [];
    if (matches.length === 1) return { file: matches[0], line: 1, column: 1 };
    if (matches.length > 1) return { error: `Several files are named ${name}. Pick one:`, choices: matches };
    return { error: NOT_FOUND };
  }

  private evalPage<T>(code: string): Promise<T | HookCallError> {
    return new Promise((resolve) => {
      if (!chrome?.devtools?.inspectedWindow) return resolve({ error: 'DevTools not available' });
      this.evalIn<T>(code, (result, exception) => resolve(exception && (exception.isException || exception.isError) ? { error: exceptionMessage(exception) } : result));
    });
  }

  private navigate(code: string): Promise<SourceNavResult> {
    return new Promise((resolve) => {
      if (!chrome?.devtools?.inspectedWindow) {
        resolve({ error: 'DevTools not available' });
        return;
      }
      this.evalIn<SourceNavResult | { site: SourceSite } | undefined>(code, (result, exception) => {
        if (exception && (exception.isException || exception.isError)) {
          resolve({ error: exceptionMessage(exception) });
          return;
        }
        if (result && typeof result === 'object' && 'site' in result) {
          resolve(this.openSourceSite(result.site).then(({ ok, message }) => ok || { error: message }));
          return;
        }
        resolve(isHookCallError(result) ? result : result === true);
      });
    });
  }

  // Enhanced info methods
  getLifecycleHooks(componentKey: string): Promise<LifecycleHooksSnapshot | HookCallError | null> {
    return this.evalHook('getLifecycleHooks', componentKey);
  }

  getComputedProperties(componentKey: string): Promise<ComputedPropertyInfo[] | HookCallError> {
    return this.evalHook<ComputedPropertyInfo[]>('getComputedProperties', componentKey).then(r => isHookCallError(r) ? r : r || []);
  }

  getDependencies(componentKey: string): Promise<DISnapshot | HookCallError | null> {
    return this.evalHook('getDependencies', componentKey);
  }

  getEnhancedDISnapshot(componentKey: string): Promise<EnhancedDISnapshot | DISnapshot | HookCallError | null> {
    return this.evalHook('getEnhancedDISnapshot', componentKey);
  }

  getRouteInfo(componentKey: string): Promise<RouteSnapshot | HookCallError | null> {
    return this.evalHook('getRouteInfo', componentKey);
  }

  getDefinition(componentKey: string): Promise<DefinitionInfo | HookCallError | null> {
    return this.evalHook('getDefinition', componentKey);
  }

  getSlotInfo(componentKey: string): Promise<SlotSnapshot | HookCallError | null> {
    return this.evalHook('getSlotInfo', componentKey);
  }

  getTemplateSnapshot(componentKey: string): Promise<TemplateSnapshot | HookCallError | null> {
    return this.evalHook('getTemplateSnapshot', componentKey);
  }

  getDataFlow(componentId: string): Promise<DataFlowSnapshot | HookCallError> {
    return this.evalHook<DataFlowSnapshot>('getDataFlow', componentId).then(orUnavailable);
  }

  getComponentTree(): Promise<ComponentTreeNode[]> {
    return new Promise(resolve => {
      if (!chrome?.devtools) {
        resolve([]);
        return;
      }

      const expr = `
        (function() {
          try {
            const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook || typeof hook.getSimplifiedComponentTree !== 'function') return [];
            return hook.getSimplifiedComponentTree();
          } catch { return []; }
        })();
      `;

      this.evalIn(expr, (result: ComponentTreeNode[]) => {
        resolve(Array.isArray(result) ? result : []);
      });
    });
  }

  configureTimeline(config?: Partial<TimelineConfig>): Promise<TimelineConfig | HookCallError> {
    return this.evalHook<TimelineConfig>('configureTimeline', config).then(orUnavailable);
  }

  configurePerformanceTrack(config: { enabled: boolean }): Promise<PerformanceTrackConfig | HookCallError> {
    return this.evalHook<PerformanceTrackConfig>('configurePerformanceTrack', config).then(orUnavailable);
  }

  setOriginCapture(on: boolean): Promise<true | HookCallError> {
    return this.evalHook<true>('setOriginCapture', on).then(orUnavailable);
  }

  enableUpdateHighlight(on: boolean): Promise<UpdateHighlightStatus | HookCallError> {
    return this.evalHook<UpdateHighlightStatus>('enableUpdateHighlight', on).then(orUnavailable);
  }

  getUpdateCounts(): Promise<Record<string, number> | HookCallError> {
    return this.evalHook<Record<string, number>>('getUpdateCounts').then(orUnavailable);
  }

  clearUpdateCounts(): Promise<true | HookCallError> {
    return this.evalHook<true>('clearUpdateCounts').then(orUnavailable);
  }

  getRecentUpdates(componentId: string): Promise<RecentUpdate[] | HookCallError> {
    return this.evalHook<RecentUpdate[]>('getRecentUpdates', componentId).then(orUnavailable);
  }

  /** false when the component has no pending activation */
  getPendingActivation(componentId: string): Promise<PendingActivation | false | HookCallError> {
    return this.evalHook<PendingActivation | false>('getPendingActivation', componentId).then(orUnavailable);
  }

  startProfiling(): Promise<ProfilingStatus | HookCallError> {
    return this.evalHook<ProfilingStatus>('startProfiling').then(orUnavailable);
  }

  stopProfiling(): Promise<ProfileSnapshotV3 | HookCallError> {
    return this.evalHook<ProfileSnapshotV3>('stopProfiling').then(orUnavailable);
  }

  async getPageUrl(): Promise<string> {
    const href = await this.evalCode<string>('location.href');
    return typeof href === 'string' ? href : '';
  }

  getProfilingStatus(): Promise<ProfilingStatus | HookCallError> {
    return this.evalHook<ProfilingStatus>('getProfilingStatus').then(orUnavailable);
  }

  /** Exact counts; the eval passes getEventListeners() results when DevTools has the Command Line API, and with measure starts a page memory measurement */
  getMemoryCounts(measure: boolean): Promise<MemoryCounts | HookCallError> {
    return this.evalCode<MemoryCounts>(MEMORY_COUNTS(measure)).then(orUnavailable);
  }

  /** queryObjects() forces a full garbage collection; false where the Command Line API is missing */
  collectGarbage(): Promise<boolean> {
    return this.evalCode<boolean>(COLLECT_GARBAGE).then((result) => result === true);
  }

  startLeakCheck(): Promise<LeakCheckStatus | HookCallError> {
    return this.evalHook<LeakCheckStatus>('startLeakCheck').then(orUnavailable);
  }

  nextLeakCheck(): Promise<LeakCheckStatus | HookCallError> {
    return this.evalCode<LeakCheckStatus>(LEAK_NEXT).then(orUnavailable);
  }

  /** Runs a full garbage collection when the Command Line API has queryObjects, then classifies what the second round trip removed */
  async finishLeakCheck(): Promise<LeakReport | HookCallError> {
    // queryObjects alone leaves removed components alive; short-lived allocations in the page make Chrome collect them
    for (let round = 0; round < LEAK_GC_ROUNDS; round++) {
      const left = await this.evalHook<number>('collectLeakGarbage');
      if (typeof left !== 'number' || left <= 0) break;
    }
    return this.evalCode<LeakReport>(LEAK_FINISH).then(orUnavailable);
  }

  cancelLeakCheck(): Promise<LeakCheckStatus | HookCallError> {
    return this.evalHook<LeakCheckStatus>('cancelLeakCheck').then(orUnavailable);
  }

  getLeakCheckStatus(): Promise<LeakCheckStatus | HookCallError> {
    return this.evalHook<LeakCheckStatus>('getLeakCheckStatus').then(orUnavailable);
  }

  openLeakSource(name: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getLeakSource', name));
  }

  logLeak(name: string): Promise<ConsoleLogResult> {
    return this.evalHook<ConsoleLogResult>('logLeak', name).then(orUnavailable);
  }

  hasCommandLineApi(): Promise<boolean> {
    return this.evalCode<boolean>("typeof queryObjects === 'function' && typeof getEventListeners === 'function'").then((result) => result === true);
  }

  getPlugins(): Promise<PluginInfo[] | HookCallError> {
    return this.evalHook<PluginInfo[]>('getPlugins').then(orUnavailable);
  }

  getPluginPanels(): Promise<PluginResult[] | HookCallError> {
    return this.evalHook<PluginResult[]>('getPluginPanels').then(orUnavailable);
  }

  getPluginSections(componentId: string, ids: string[]): Promise<PluginResult[] | HookCallError> {
    return this.evalHook<PluginResult[]>('getPluginSections', componentId, ids).then(orUnavailable);
  }

  runPluginAction(pluginId: string, actionId: string, value?: string, componentId?: string): Promise<PluginActionResult> {
    return this.evalHook<PluginActionResult>('runPluginAction', pluginId, actionId, value ?? null, componentId ?? null).then(orUnavailable);
  }

  getErrors(componentId?: string): Promise<ErrorEntry[] | HookCallError> {
    return this.evalHook<ErrorEntry[]>('getErrors', componentId).then(orUnavailable);
  }

  getErrorCounts(): Promise<Record<string, number> | HookCallError> {
    return this.evalHook<Record<string, number>>('getErrorCounts').then(orUnavailable);
  }

  clearErrors(componentId?: string): Promise<true | HookCallError> {
    return this.evalHook<true>('clearErrors', componentId).then(orUnavailable);
  }

  getTimeline(sinceSeq?: number): Promise<TimelineSnapshot | HookCallError> {
    return this.evalHook<TimelineSnapshot>('getTimeline', sinceSeq).then(orUnavailable);
  }

  clearTimeline(): Promise<true | HookCallError> {
    return this.evalHook<true>('clearTimeline').then(orUnavailable);
  }

  getRouterSnapshot(): Promise<RouterSnapshot | HookCallError> {
    return this.evalHook<RouterSnapshot>('getRouterSnapshot').then(orUnavailable);
  }

  routerLoad(path: string): Promise<boolean | HookCallError> {
    return this.evalHook<boolean>('routerLoad', path).then(orUnavailable);
  }

  testRoute(path: string): Promise<RouteTestResult | HookCallError> {
    return this.evalHook<RouteTestResult>('testRoute', path).then(orUnavailable);
  }

  listContainers(): Promise<ServiceContainerInfo[] | HookCallError> {
    return this.evalHook<ServiceContainerInfo[]>('listContainers').then(orUnavailable);
  }

  listRegistrations(containerId: string): Promise<ServiceRegistration[] | HookCallError> {
    return this.evalHook<ServiceRegistration[]>('listRegistrations', containerId).then(orUnavailable);
  }

  getServiceState(containerId: string, name: string): Promise<Property[] | HookCallError> {
    return this.evalHook<Property[]>('getServiceState', containerId, name).then(orUnavailable);
  }

  setServiceProperty(containerId: string, name: string, property: string, value: unknown): Promise<SetPropertyResult> {
    return this.evalHook<SetPropertyResult>('setServiceProperty', containerId, name, property, value).then(orUnavailable);
  }

  findContainerId(componentId: string): Promise<ContainerLookup | HookCallError> {
    return this.evalHook<ContainerLookup>('findContainerId', componentId).then(orUnavailable);
  }

  getStoreSnapshot(name?: string): Promise<StoreSnapshot | HookCallError> {
    return withinTimeout(this.evalHook<StoreSnapshot>('getStoreSnapshot', ...(name === undefined ? [] : [name])).then(orUnavailable));
  }

  getStoreState(name: string, index: number): Promise<unknown> {
    return withinTimeout(this.evalHook<unknown>('getStoreState', name, index).then(orUnavailable));
  }

  storeJumpTo(name: string, index: number): Promise<StoreCommandResult> {
    return withinTimeout(this.evalHook<StoreCommandResult>('storeJumpTo', name, index).then(orUnavailable));
  }

  storeReset(name: string): Promise<StoreCommandResult> {
    return withinTimeout(this.evalHook<StoreCommandResult>('storeReset', name).then(orUnavailable));
  }

  storeImport(name: string, json: string): Promise<StoreCommandResult> {
    return withinTimeout(this.evalHook<StoreCommandResult>('storeImport', name, json).then(orUnavailable));
  }

  storeEditState(name: string, path: ConsolePathSegment[], value: unknown): Promise<StoreCommandResult> {
    return withinTimeout(this.evalHook<StoreCommandResult>('storeEditState', name, path, value).then(orUnavailable));
  }

  configureStoreLog(config: { recording: boolean }): Promise<StoreCommandResult> {
    return this.evalHook<StoreCommandResult>('configureStoreLog', config).then(orUnavailable);
  }

  storeDispatch(name: string, json: string, action?: string): Promise<StoreCommandResult> {
    return withinTimeout(this.evalHook<StoreCommandResult>('storeDispatch', name, json, ...(action === undefined ? [] : [action])).then(orUnavailable));
  }

  selectConsoleReference(componentId: string): Promise<ConsoleSlots | HookCallError> {
    return this.evalHook<ConsoleSlots>('selectConsoleReference', componentId).then(orUnavailable);
  }

  getConsoleReferences(): Promise<ConsoleSlots | HookCallError> {
    return this.evalHook<ConsoleSlots>('getConsoleReferences').then(orUnavailable);
  }

  logExpression(componentKey: string, expression: string): Promise<{ ok: true } | HookCallError> {
    return this.evalHook<{ ok: true }>('logExpression', componentKey, expression)
      .then(orUnavailable)
      .then((result) => {
        if (!isHookCallError(result)) showConsoleDrawer();
        return result;
      });
  }

  logToConsole(target: ConsoleLogTarget, path: ConsolePathSegment[], label: string): Promise<ConsoleLogResult> {
    return this.evalHook<ConsoleLogResult>('logToConsole', target, path, label)
      .then(orUnavailable)
      .then((result) => {
        if (!isHookCallError(result) && result.found) showConsoleDrawer();
        return result;
      });
  }

  setPropertyWatch(instanceId: string, prop: string, state: PropertyWatchState): Promise<SetPropertyWatchResult> {
    return this.evalHook<SetPropertyWatchResult>('setPropertyWatch', instanceId, prop, state).then(orUnavailable);
  }

  getMessagingSnapshot(): Promise<MessagingSnapshot | HookCallError> {
    return this.evalHook<MessagingSnapshot>('getMessagingSnapshot').then(orUnavailable);
  }

  getMessagingListeners(appIndex: number, group: MessagingGroup, name: string): Promise<MessagingListeners | HookCallError> {
    return this.evalHook<MessagingListeners>('getMessagingListeners', appIndex, group, name).then(orUnavailable);
  }

  dispatchSignal(appIndex: number, name: string): Promise<DispatchSignalResult> {
    return this.evalHook<DispatchSignalResult>('dispatchSignal', appIndex, name).then(orUnavailable);
  }

  publishMessage(appIndex: number, channel: string, json: string): Promise<DispatchSignalResult> {
    return this.evalHook<DispatchSignalResult>('publishMessage', appIndex, channel, json).then(orUnavailable);
  }

  configureMessageLog(config: Partial<MessageLogConfig>): Promise<MessageLogConfig | HookCallError> {
    return this.evalHook<MessageLogConfig>('configureMessageLog', config).then(orUnavailable);
  }

  getMessageLog(sinceSeq = 0): Promise<MessageLogSnapshot | HookCallError> {
    return this.evalHook<MessageLogSnapshot>('getMessageLog', sinceSeq).then(orUnavailable);
  }

  clearMessageLog(): Promise<true | HookCallError> {
    return this.evalHook<true>('clearMessageLog').then(orUnavailable);
  }

  getMessageJson(seq: number): Promise<string | HookCallError> {
    return this.evalHook<string>('getMessageJson', seq).then(orUnavailable);
  }

  private evalHook<T>(method: string, ...args: unknown[]): Promise<T | HookCallError | null> {
    return this.evalCode<T>(`
        (function() {
          try {
            const hook = window.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook || typeof hook.${method} !== 'function') return null;
            return hook.${method}(${args.map((arg) => JSON.stringify(arg)).join(', ')});
          } catch (e) { return { error: String(e) }; }
        })();
      `);
  }

  private evalCode<T>(expr: string): Promise<T | HookCallError | null> {
    return new Promise(resolve => {
      if (!chrome?.devtools) {
        resolve(null);
        return;
      }

      this.evalIn<T | HookCallError | null>(expr, (result, exception) => {
        if (exception && (exception.isException || exception.isError)) {
          resolve({ error: exceptionMessage(exception) });
          return;
        }
        resolve(result ?? null);
      });
    });
  }
}
