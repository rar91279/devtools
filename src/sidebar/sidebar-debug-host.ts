import {
  AppSummary,
  AureliaInfo,
  PropertyChangedPayload,
  PluginActionResult,
  PluginInfo,
  I18nQuery,
  I18nSnapshot,
  I18nUse,
  I18nMissingAnswer,
  ValidationSnapshot,
  PluginResult,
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
  ForceResult,
  LifecycleHooksSnapshot,
  Property,
  RouteSnapshot,
  SlotSnapshot,
  DefinitionInfo,
  DataFlowSnapshot,
  TemplateSnapshot,
  PickedPayload,
  RouteSourceTarget,
  SourceNavResult,
  isHookCallError,
  PerformanceTrackConfig,
  UnknownElement,
  UpdateHighlightStatus,
  ProfileSnapshotV3,
  ProfilingStatus,
  RecentUpdate,
  RecentUpdatesResult,
  PendingActivation,
  TimelineConfig,
  TimelineSnapshot,
  RouteTestResult,
  RecordOnStart,
  RouterSnapshot,
  ServiceContainerInfo,
  ResourceList,
  ResourceUsage,
  ConverterCalls,
  ServiceRegistration,
  ContainerLookup,
  RegistrationConsumer,
  StoreCommandResult,
  StoreSnapshot,
  PropertyWatchReport,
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
  CreationRecording,
  LeakReport,
  ScopeChain,
  ScopeChainTarget,
} from '../shared/types';
import { COLLECT_GARBAGE, LEAK_NEXT, LISTENERS, finishLeaks } from '../shared/leak-evals';
import { recordOnStartScript } from '../shared/record-on-start';
import { pageLogHead } from '../shared/page-log';
import { fileOf, siteKey, siteText, type ShownSite } from '../shared/stack';
import { fetchScript, fetchText, type EditorPrefs, type SourcePath } from '../shared/editor-link';
import { splitFrameKey } from '../shared/frame-key';
import { FRAMEWORK_ELEMENTS } from '../shared/framework-elements';
import { noServiceClass, openEditorAt, openLocated, type EditorFileChoice, type EditorOpenResult, type EditorTarget } from './editor-open';
import { MAP_NOT_LOADED, NOT_FOUND, PAGE_LOADED, SourceLocator, hasNoSourceMap, type Located, type LocatedFile } from './source-locator';
import { pathLabel } from './format';
import { SourceSites, shownSite } from './source-sites';
import { nameMatcher } from './text-match';
import { createWorkspaceRoots, mappedOriginals, openResource, pageScripts, resourceContents } from '../shared/open-resource';
import type { PackageVersions } from '../shared/package-versions';
import { createVersionProof } from '../shared/version-proof';
import { NO_ANSWER, couldNot, couldNotOpen } from '../shared/sentences';
import { untilLastRow } from '../shared/profile';

// The Aurelia build plugins serve a template as a JS module (`export const template = …`), which helps nobody in Sources
const isCompiledModule = (content: string) => /^\s*(?:import|export)\b/.test(content) || content.includes('CustomElement.define');
export interface DebugHostConsumer {
  followChromeSelection: boolean;
  onElementPicked(info: AureliaInfo | null): void;
  onHookEvents?(events: HookEvent[], dropped: number): void;
  /** `openInEditor`: picked with Shift, in the picker this surface started */
  onComponentPicked?(componentId: string, openInEditor?: boolean): void;
  onPickerInterrupted?(): void;
  onInspectedPageNavigated?(): void;
  /** The selected frame has another document, and the page around it stays; not called when the whole page reloads */
  onSelectedFrameReloaded?(): void;
  /** A same-document navigation (router pushState, hash change): the page and its hook stay */
  onInspectedUrlChanged?(): void;
  onPickerCancelled?(): void;
  /** The sidebar evaluates in the frame that owns the Elements selection; the panel keeps its chosen frame */
  followSelectionFrame?: boolean;
  onFrameGone?(): void;
  onFrameChanged?(): void;
  /** The tree of a frame the panel reads is to be read again: it changed in a frame that is not the selected one (null: the top frame), or the wait for a frame without a document is over */
  onFrameTreeChanged?(frame: string | null): void;
  /** A write to the component succeeded; its other values may have changed through a handler */
  onValueWritten?(componentKey: string): void;
}

export type SiteOpenResult = EditorOpenResult;

export interface SearchResult {
  key: string;
  name: string;
  type: 'custom-element' | 'custom-attribute';
  containerless?: boolean;
  inShadowRoot?: boolean;
  tag?: string;
}

export interface DetectionSnapshot {
  state: 'checking' | 'detected' | 'not-found' | 'disabled' | null;
  version: number | null;
  hasPreHook: boolean;
  hookBuild?: string | true | null;
}

export interface MemberName {
  name: string;
  fn: boolean;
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

const orUnavailable = <T>(result: T | HookCallError | null): T | HookCallError => result ?? { error: NO_ANSWER };

const STORE_CALL_TIMEOUT_MS = 2000;
const HOOK_INSTALLING = '__au_installing__';
const INSTALL_WAIT_MS = 3000;
const INSTALL_POLL_MS = 100;

const CREATIONS_STATUS =
  '(() => { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; return h?.__au_devtools_installed__ ? (h.getCreations?.(false) ?? { on: false }) : null; })()';

const PLUGIN_SCRIPT_PRESENT = '!!globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__?.__au_plugins__';

export const withinTimeout = <T>(call: Promise<T>, ms = STORE_CALL_TIMEOUT_MS): Promise<T | HookCallError> =>
  new Promise((resolve) => {
    const timer = setTimeout(() => resolve({ error: NO_ANSWER }), ms);
    void call.then((result) => {
      clearTimeout(timer);
      resolve(result);
    });
  });

interface PickerStart {
  started: boolean;
  streaming: boolean;
}

const PICKER_START = `(() => { try { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const started = !!(h && typeof h.startPicker === 'function' && h.startPicker()); return { started, streaming: !!h && typeof h.setStreaming === 'function' }; } catch (e) { return { started: false, streaming: false }; } })()`;

// inspect() is the DevTools Command Line API, available to inspectedWindow.eval
const inspectVia = (lookup: 'getComponentHost' | 'getHostElement' | 'getComponentType', id: string) =>
  `(() => { try { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.${lookup} && h.${lookup}(${JSON.stringify(id)}); if (!n) return false; inspect(n); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

// The page resolves the function; the eval only carries the arguments as JSON
const inspectSource = (lookup: 'getConnectedAncestor' | 'getValueNode' | 'getRouteSource' | 'getMessagingSource' | 'getLifecycleHookSource' | 'getServiceSource' | 'getResourceSource' | 'getSlotNode' | 'getTimelineTarget' | 'getLeakSource' | 'getMemberSource' | 'getWatchSource' | 'i18nElement' | 'validationElement', ...args: unknown[]) =>
  `(() => { try { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.${lookup} && h.${lookup}(${args.map((arg) => String(JSON.stringify(arg))).join(', ')}); if (!n) return false; if (typeof n !== 'function' && !n.nodeType) return n.url ? { site: { url: String(n.url), line: Number(n.line), column: Number(n.column) } } : n.error ? { error: String(n.error) } : false; inspect(n); return true; } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

// Same lookups as Open in Sources, but the page returns the function's text (or a known site) instead of calling inspect()
const sourceTextVia = (lookup: 'getComponentType' | 'getRouteSource' | 'getMessagingSource' | 'getLifecycleHookSource' | 'getServiceSource' | 'getResourceSource' | 'getLeakSource' | 'getMemberSource' | 'getWatchSource', ...args: unknown[]) =>
  `(() => { try { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; const n = h && h.${lookup} && h.${lookup}(${args.map((arg) => String(JSON.stringify(arg))).join(', ')}); if (!n) return false; if (typeof n === 'function') return { text: Function.prototype.toString.call(n).slice(0, 200000) }; return n.url ? { site: { url: String(n.url), line: Number(n.line), column: Number(n.column) } } : n.error ? { error: String(n.error) } : false; } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

// A template controller or a framework element has a class of Aurelia; the markup in it belongs to the component around it
const COMPONENT_AROUND = (componentId: string) =>
  `(() => { try {
    const framework = ${JSON.stringify([...FRAMEWORK_ELEMENTS])};
    const find = (nodes, around) => {
      for (const node of nodes) {
        const own = node.kind === 'custom-element' && !framework.includes(node.name);
        if (node.componentId === ${JSON.stringify(componentId)}) return { around: own || node.kind === 'custom-attribute' ? null : around };
        const found = find(node.children, own ? { id: node.componentId, name: node.name } : around);
        if (found) return found;
      }
    };
    return find(globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getComponentTreeV2().apps, null)?.around ?? null;
  } catch { return null; } })()`;

const HAS_METHOD = (componentId: string, member: string) =>
  `(() => { try { return typeof globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getMemberSource(${JSON.stringify(componentId)}, ${JSON.stringify(member)}) === 'function'; } catch { return false; } })()`;

/** Whether the route tree lists every canLoad that a navigation to these routes runs, outermost first. A hook class the component registers, a canLoad set on the instance and child routes show only in the component's class */
const LISTS_EVERY_GUARD = (routeIds: string[]) =>
  `(() => { try {
    const guards = (value) => typeof value === 'function' ? 'canLoad' in (value.prototype ?? {}) : typeof value?.register === 'function';
    return ${JSON.stringify(routeIds)}.every((id, index, all) => {
      const Type = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.getRouteSource(id);
      if (typeof Type !== 'function') return false;
      const metadata = Type[Symbol.metadata ?? Symbol.for('Symbol.metadata')];
      const definition = metadata?.['au:resource:custom-element'];
      if (!definition || (definition.dependencies ?? []).some((item) => guards(item) || (item && typeof item === 'object' && Object.values(item).some(guards)))) return false;
      if (!('canLoad' in Type.prototype)) for (let base = Type; base && base !== Function.prototype; base = Object.getPrototypeOf(base)) if (Function.prototype.toString.call(base).includes('canLoad')) return false;
      if (index < all.length - 1) return true;
      const template = definition.template;
      return !Type.routes?.length && !metadata['au:resource:route-configuration']?.routes?.length && !Type.prototype.getRouteConfig && !/au-viewport/i.test(typeof template === 'string' ? template : template?.outerHTML ?? '');
    });
  } catch { return false; } })()`;

// A root aggregator call carries no containerId at all, so its page code stays what it was
const childArg = (containerId?: string): string[] => (containerId ? [containerId] : []);
const classArg = (classIndex?: number): number[] => (classIndex === undefined ? [] : [classIndex]);

// getEventListeners and queryObjects are Command Line API functions, available to inspectedWindow.eval only
const MEMORY_COUNTS = (measure: boolean) =>
  `(() => { try { const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__; if (!h || typeof h.getMemoryCounts !== 'function') return null; if (${measure} && typeof h.measurePageMemory === 'function') h.measurePageMemory(); const l = ${LISTENERS}; return h.getMemoryCounts(l); } catch (e) { return { error: String((e && e.message) || e) }; } })()`;

// The runtime Resource carries `type`; @types/chrome leaves it out
type PageResource = chrome.devtools.inspectedWindow.Resource & { type?: string };

type EvalCallback<T> = (result: T, exception?: chrome.devtools.inspectedWindow.EvaluationExceptionInfo) => void;

interface FrameProbe {
  href: string;
  apps: number;
  version: 1 | 2 | null;
  frames?: string[];
}

// Reads the pre-hook's apps without the full hook, plus the current urls of same-origin child frames
const FRAME_PROBE = `(function __au_frame_probe__() {
  const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  const version = (h && h.version) || globalThis.__AURELIA_DEVTOOLS_DETECTED_VERSION__ || null;
  const running = h && Array.isArray(h.apps) ? h.apps.filter((app) => !app.stopped).length : 0;
  const frames = [];
  for (let i = 0; i < globalThis.frames.length; i++) { try { frames.push(String(globalThis.frames[i].location.href)); } catch (e) {} }
  return { href: location.href, apps: running || (version ? 1 : 0), version: version === 1 || version === 2 ? version : null, frames };
})()`;

// Same-origin iframe elements are visible to the top frame; a cross-origin frame has its own $0.
// DevTools finds a frame by the url it loaded, after a pushState at times by its current one
const SELECTION_FRAME = `(function __au_selection_frame__() {
  const target = typeof $0 !== 'undefined' ? $0 : null;
  const doc = target && target.ownerDocument;
  if (!doc) return { top: location.href, url: undefined };
  if (doc === document) return { top: location.href, url: null };
  const loaded = doc.defaultView && doc.defaultView.performance.getEntriesByType('navigation')[0];
  return { top: location.href, url: String(loaded ? loaded.name : doc.location.href), current: String(doc.location.href) };
})()`;
type SelectionWhere = { top: string; url?: string | null; current?: string };
const SELECTION_IN_FRAME = `(function __au_selection_frame__() { return typeof $0 !== 'undefined' && !!$0; })()`;

const withoutHash = (url: string): string => url.replace(/#.*$/, '');
const originOf = (url: string): string | null => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

const FRAME_WAIT_MS = 500;
const FRAME_WAITS = 20;

// While an iframe has no document its window is at about:blank or not readable, and only the address it was loaded with names it
const holdsIframe = (frameURL: string) => `(function __au_holds_iframe__() {
  return [...document.querySelectorAll('iframe')].some((iframe) => {
    let url;
    try { url = String(iframe.contentWindow.location.href); } catch (e) {}
    return (url && url !== 'about:blank' ? url : iframe.src).replace(/#.*$/, '') === ${JSON.stringify(withoutHash(frameURL))};
  });
})()`;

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


/** The names of the open rows of a list, each with the open rows below it */
export type OpenRows = Array<[string, OpenRows]>;

type RowLists<T> = Record<'bindables' | 'properties' | 'overrideContext' | 'controller', T>;

export interface ShownValuesAsk {
  element: RowLists<OpenRows>;
  attributes: Array<{ id: string; open: RowLists<OpenRows> }>;
  /** null leaves the getters alone */
  computed: OpenRows | null;
  /** Debug ids of the open getters by name: the value of one that ran on request is followed without running it */
  computedIds?: Record<string, number>;
  /** Read also when the page has not run since the last read */
  always?: boolean;
}

export interface ShownValues {
  element: RowLists<Property[]>;
  attributes: Array<RowLists<Property[]> & { instanceId: string }>;
  computed: ComputedPropertyInfo[] | HookCallError | null;
  /** How long the page took */
  ms: number;
}

/** The page has not run since the last read, as at a breakpoint, so its values are the same */
export interface PageStopped {
  stopped: true;
}

// A message the page sends itself arrives only while it runs, and unlike a timer it is not slowed down in a background tab
const noteValueRead = () => `
          (() => {
            const reads = (hook.valueReads ??= new Set());
            const surface = ${JSON.stringify(location.pathname)};
            const { port1, port2 } = new MessageChannel();
            reads.add(surface);
            port1.onmessage = () => { reads.delete(surface); port1.close(); };
            port2.postMessage(0);
          })();`;

const argumentSource = (arg: unknown): string => {
  if (arg === undefined) return 'undefined';
  if (typeof arg === 'bigint') return `${arg}n`;
  if (Object.is(arg, -0)) return '-0';
  if (typeof arg === 'number' && !Number.isFinite(arg)) return String(arg);
  return JSON.stringify(arg);
};

export class SidebarDebugHost {
  consumer: DebugHostConsumer | null = null;
  private pickedPullTimer: ReturnType<typeof setInterval> | null = null;
  private picking = false;
  private pickedPullPending = false;
  private navigationListener: (() => void) | null = null;
  private selectionListener: (() => void) | null = null;
  private initialSelectionTimer: ReturnType<typeof setTimeout> | null = null;
  private selectSeq = 0;
  private pickSeq = 0;
  // Sequence number of the last property push per component: a read answer that a push overtook must not roll the value back
  private readonly pushes = new Map<string, number>();
  private pushSeq = 0;
  private pausedPolls: { picker: boolean } | null = null;
  private stopHookEvents: (() => void) | null = null;
  private readonly locator = new SourceLocator({
    scripts: pageScripts,
    originals: mappedOriginals,
    loaded: () => new Promise((resolve) => this.evalIn<boolean>(PAGE_LOADED, (loaded) => resolve(loaded === true))),
    fetchText,
    fetchScript,
  });
  /** What to show of a place in code */
  readonly sites = new SourceSites((site) => this.locateSite(site));
  private readonly workspaceRoots = createWorkspaceRoots();
  private versionProof = this.newVersionProof();
  private selectedFrame: string | null = null;
  private selectedFrameId: number | null = null;
  /** Iframes the panel's tree reads besides its selected frame; the top frame is always read */
  private readFrameURLs: string[] = [];
  private highlightFrame: string | null | undefined = undefined;
  /** Frames DevTools could no longer find (E_NOTFOUND); left out of the list while their document lingers in the resources */
  private readonly goneFrames = new Set<string>();
  /** Frames without a document whose iframe may still be there, each with the first answer: whether the top page holds it */
  private awaitedFrames = new Map<string, Promise<boolean>>();
  /** What listFrames answered last; a frame that is waited for keeps its row */
  private listed: InspectedFrame[] = [];
  private findingFrame = false;
  private surface: FrameSurface = 'sidebar';
  private timeOrigin: number | null = null;
  /** The top document the last batch came from */
  private batchDocument: string | null = null;
  /** The document of the selected frame; null until it is read */
  private frameOrigin: number | null = null;
  /** Documents of the selected frame whose batches need no check */
  private readonly frameDocuments = new Set<string>();
  /** Batches of a document that is not known yet, until its page change is checked */
  private heldBatches: Array<[RuntimeHookBatch, chrome.runtime.MessageSender]> | null = null;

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
    this.stopHookEvents?.();
    this.stopHookEvents = null;
    this.awaitedFrames = new Map();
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

  /** Sources reports a new selection at each pause; not in @types/chrome */
  onSourcesSelectionChanged(listener: () => void): () => void {
    const changed = (chrome?.devtools?.panels as { sources?: { onSelectionChanged?: chrome.events.Event<() => void> } } | undefined)?.sources?.onSelectionChanged;
    if (!changed?.addListener) return () => {};
    changed.addListener(listener);
    return () => changed.removeListener?.(listener);
  }

  refreshSelection(): void {
    this.getSelectedElementInfo();
  }

  getDetectionState(): Promise<DetectionSnapshot | null> {
    return this.evalExpression<DetectionSnapshot | null>(`(function() {
      const h = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
      const pre = !!(h && h.__au_devtools_prehook__);
      return {
        state: globalThis.__AURELIA_DEVTOOLS_DETECTION_STATE__ || null,
        version: (pre && h.version) || globalThis.__AURELIA_DEVTOOLS_DETECTED_VERSION__ || null,
        hasPreHook: pre,
        hookBuild: (h && h.__au_devtools_installed__) || null
      };
    })()`, null);
  }

  getExtensionVersion(): string {
    try {
      const manifest = chrome.runtime.getManifest();
      return manifest.version_name ?? manifest.version;
    } catch {
      return '';
    }
  }

  reloadInspectedPage(): void {
    chrome?.devtools?.inspectedWindow?.reload?.();
  }

  /** Reload and record requests so far, by any tab */
  reloads = 0;

  async reloadAndRecord(config: RecordOnStart): Promise<boolean> {
    this.reloads++;
    try {
      const read = (path: string) => fetch(chrome.runtime.getURL(path)).then((response) => response.text());
      const [prehook, hook] = await Promise.all([read('build/prehook.js'), read('build/hook.js')]);
      chrome.devtools.inspectedWindow.reload({ injectedScript: recordOnStartScript(config, prehook, hook) });
      return true;
    } catch {
      return false;
    }
  }

  getInspectedTabId(): number | null {
    const tabId = chrome?.devtools?.inspectedWindow?.tabId;
    return typeof tabId === 'number' ? tabId : null;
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

  /** The top frame first, then every iframe with an Aurelia app or that cannot be evaluated; no probe when the page has no iframe and none is read */
  async listFrames(): Promise<InspectedFrame[]> {
    const documents = await pageDocuments();
    if (documents.length < 2 && !this.selectedFrame && !this.readFrameURLs.length) return [{ url: null, label: 'Top frame', title: documents[0] ?? '', apps: 0, version: null, inspectable: true }];
    const top = await this.probeFrame(null);
    const topOrigin = top ? originOf(top.href) : null;
    const candidates = [...new Set([...documents, ...(top?.frames ?? []), ...(this.selectedFrame ? [this.selectedFrame] : []), ...this.readFrameURLs])].filter((url) => url !== top?.href);
    const probed = await Promise.all(
      candidates.map(async (url) => {
        const probe = await this.probeFrame(url);
        return { url, probe, kept: probe ? null : await this.awaitedRow(url) };
      }),
    );
    const frames: InspectedFrame[] = probed
      // A same-origin frame DevTools cannot find has moved on; the top frame already reported its current url
      .filter(({ url, probe, kept }) => kept || (probe ? probe.apps > 0 : originOf(url) !== topOrigin && !this.goneFrames.has(url)))
      .map(({ url, probe, kept }) => kept ?? {
        url,
        // DevTools evaluates at the url the frame loaded; the label shows where its app is now
        label: probe ? frameLabel(probe.href) : `${frameLabel(url)} (cannot inspect)`,
        title: probe?.href ?? url,
        apps: probe?.apps ?? 0,
        version: probe?.version ?? null,
        inspectable: !!probe,
      });
    const topApps = top?.apps ?? 0;
    this.listed = [{ url: null, label: topApps ? 'Top frame' : 'Top frame (no Aurelia)', title: top?.href ?? '', apps: topApps, version: top?.version ?? null, inspectable: true }, ...frames];
    return this.listed;
  }

  /** The row of a frame the panel reads, while its iframe has no document for the moment */
  private async awaitedRow(url: string): Promise<InspectedFrame | null> {
    const row = this.listed.find((frame) => frame.url === url && frame.inspectable);
    const read = () => url === this.selectedFrame || this.readFrameURLs.includes(url);
    if (!row || !read()) return null;
    // With a reload of the page the frame went too, and that is no frame that is gone
    await this.documentsChecked();
    return read() && (await this.awaitsFrame(url)) ? row : null;
  }

  /** Whether the frame has no document for the moment, as while it reloads; false when it answers or is gone */
  async awaitsFrame(frameURL: string): Promise<boolean> {
    if (this.goneFrames.has(frameURL)) return false;
    if (!this.awaitedFrames.has(frameURL)) await new Promise<void>((resolve) => this.evalAt(frameURL, 'performance.timeOrigin', () => resolve()));
    return this.awaitedFrames.get(frameURL) ?? false;
  }

  private probeFrame(frameURL: string | null): Promise<FrameProbe | null> {
    return new Promise((resolve) => this.evalAt<FrameProbe | null>(frameURL, FRAME_PROBE, (result, exception) => resolve(exception?.isError || exception?.isException ? null : result ?? null), true));
  }

  /** Installs the hook in the frame through the DevTools page, then targets every eval of this surface there */
  async selectFrame(frameURL: string | null, surface: FrameSurface = this.surface): Promise<boolean> {
    const moved = frameURL !== this.selectedFrame;
    this.selectedFrame = frameURL;
    this.selectedFrameId = null;
    this.surface = surface;
    if (moved) {
      this.forgetFrameDocument();
      this.checkFrameDocument();
    }
    return this.sendFrames();
  }

  /** The panel's frame rows that are read: they get the hook and streaming, and their tree changes reach onFrameTreeChanged */
  readFrames(frameURLs: string[]): Promise<boolean> {
    this.readFrameURLs = frameURLs;
    return this.sendFrames();
  }

  private async sendFrames(): Promise<boolean> {
    const { selectedFrame: frameURL, surface } = this;
    // The panel's tree reads the top frame whichever frame its selection is in
    const reads = this.surface === 'panel' && (frameURL || this.readFrameURLs.length) ? { reads: [null, ...this.readFrameURLs] } : {};
    const response = await this.sendToDevtoolsPage<{ installed?: boolean }>((tabId): FrameSelectMessage => ({ type: 'au-devtools:frame', tabId, frameURL, surface, ...reads }));
    return response?.installed === true;
  }

  /** Each iframe of the top frame with the id of the component that renders it */
  getFrameHosts(): Promise<Array<{ src: string; ownerId: string | null }>> {
    return this.evalHookAt<Array<{ src: string; ownerId: string | null }>>(null, 'getFrameHosts').then((r) => (Array.isArray(r) ? r : []));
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

  /** A probe's failure only says the frame cannot be inspected; any other eval's E_NOTFOUND means the frame is gone or reloads */
  private evalAt<T>(frameURL: string | null, expression: string, callback: EvalCallback<T>, probe = false): void {
    // Callback form on purpose: the Chrome 151 promise form rejects DevTools errors without their code, so E_NOTFOUND would be lost
    if (!frameURL) return chrome.devtools.inspectedWindow.eval<T>(expression, callback);
    chrome.devtools.inspectedWindow.eval<T>(expression, { frameURL }, (result, exception) => {
      if (exception?.code === 'E_NOTFOUND') {
        if (!probe) this.onNoDocument(frameURL);
      }
      else if (!exception) this.goneFrames.delete(frameURL);
      callback(result, exception);
    });
  }

  private evalIn<T>(expression: string, callback: EvalCallback<T> = () => {}, frame = this.selectedFrame): void {
    this.evalAt<T>(frame, expression, (result, exception) => {
      if (this.consumer?.followSelectionFrame && frame && frame === this.selectedFrame && exception?.code === 'E_NOTFOUND') void this.findSelectionFrame(frame);
      callback(result, exception);
    });
  }

  /** The pane looks for the frame of $0 once more first, since DevTools may have moved a same-origin frame to its pushState url */
  private async findSelectionFrame(frame: string): Promise<void> {
    if (this.findingFrame) return;
    this.findingFrame = true;
    const found = await this.selectionFrame().finally(() => (this.findingFrame = false));
    if (frame !== this.selectedFrame) return;
    if (typeof found === 'string' && found !== frame) return this.getSelectedElementInfo();
    this.leaveSelectedFrame();
  }

  /** An iframe that reloads has no document for a moment, so a frame is gone only when the top page holds it no more or it stays without one */
  private onNoDocument(frame: string): void {
    if (this.consumer?.followSelectionFrame) return void this.goneFrames.add(frame);
    if (this.goneFrames.has(frame)) return this.onFrameLost(frame);
    if (this.awaitedFrames.has(frame)) return;
    const awaited = this.awaitedFrames;
    let tellHeld!: (held: boolean) => void;
    awaited.set(frame, new Promise((resolve) => (tellHeld = resolve)));
    const ask = (waitsLeft: number) =>
      this.evalAt<boolean>(null, holdsIframe(frame), (held) => {
        const waits = held === true && waitsLeft > 0 && awaited === this.awaitedFrames;
        tellHeld(waits);
        if (awaited !== this.awaitedFrames) return;
        if (waits) return void setTimeout(() => awaited === this.awaitedFrames && look(waitsLeft - 1), FRAME_WAIT_MS);
        awaited.delete(frame);
        this.goneFrames.add(frame);
        this.onFrameLost(frame);
        if (waitsLeft < FRAME_WAITS) this.consumer?.onFrameTreeChanged?.(frame);
      });
    const look = (waitsLeft: number) =>
      this.evalAt(frame, 'performance.timeOrigin', (_origin, exception) => {
        if (awaited !== this.awaitedFrames) return;
        if (exception?.code === 'E_NOTFOUND') return ask(waitsLeft);
        awaited.delete(frame);
        this.checkDocuments(() => this.consumer?.onFrameTreeChanged?.(frame));
      }, true);
    ask(FRAME_WAITS);
  }

  private onFrameLost(frame: string): void {
    if (frame === this.selectedFrame) this.leaveSelectedFrame();
  }

  private leaveSelectedFrame(): void {
    void this.selectFrame(null);
    this.consumer?.onFrameGone?.();
  }

  private fromSelectedFrame(sender?: chrome.runtime.MessageSender): boolean {
    if (!this.selectedFrame) return sender?.frameId === 0;
    if (!sender?.frameId || !sender.url) return false;
    if (sender.frameId !== this.selectedFrameId && withoutHash(sender.url) !== withoutHash(this.selectedFrame)) return false;
    // sender.url, like DevTools, names the frame by the url it loaded, not by pushState
    this.selectedFrameId = sender.frameId;
    this.selectedFrame = sender.url;
    return true;
  }

  /** The frame that owns $0; undefined when nothing is selected */
  private async selectionFrame(): Promise<string | null | undefined> {
    const where = await new Promise<SelectionWhere | null>((resolve) => this.evalAt<SelectionWhere | null>(null, SELECTION_FRAME, (result) => resolve(result ?? null)));
    if (where?.url && where.current && withoutHash(where.current) !== withoutHash(where.url)) {
      if (await this.answersAt(where.url)) return where.url;
      return (await this.answersAt(where.current)) ? where.current : where.url;
    }
    if (!where || where.url !== undefined) return where?.url;
    for (const url of (await pageDocuments()).filter((doc) => doc !== where.top)) {
      const owns = await new Promise<boolean>((resolve) => this.evalAt<boolean>(url, SELECTION_IN_FRAME, (result) => resolve(result === true)));
      if (owns) return url;
    }
    return undefined;
  }

  private answersAt(frameURL: string): Promise<boolean> {
    return new Promise((resolve) => this.evalAt(frameURL, SELECTION_IN_FRAME, (_result, exception) => resolve(exception?.code !== 'E_NOTFOUND'), true));
  }

  /** A frame the panel reads besides its selected one: null for the top frame, undefined for none */
  private readFrameOf(sender?: chrome.runtime.MessageSender): string | null | undefined {
    if (!this.readFrameURLs.length && this.surface !== 'panel') return undefined;
    if (sender?.frameId === 0) return this.selectedFrame ? null : undefined;
    const url = sender?.url ? withoutHash(sender.url) : null;
    return this.readFrameURLs.find((frame) => withoutHash(frame) === url);
  }

  private onHookBatch(message: RuntimeHookBatch, sender?: chrome.runtime.MessageSender): void {
    // runtime.sendMessage reaches every extension page, so only the inspected tab's selected frame counts
    if (!sender || sender.tab?.id !== this.getInspectedTabId()) return;
    if (this.heldBatches) return void this.heldBatches.push([message, sender]);
    if (this.isNewDocument(sender)) {
      this.heldBatches = [[message, sender]];
      return this.turnPageEarly();
    }
    this.takeHookBatch(message, sender);
  }

  private isNewDocument(sender: chrome.runtime.MessageSender): boolean {
    const { frameId, documentId } = sender;
    if (!documentId) return false;
    if (frameId === 0) {
      if (documentId === this.batchDocument) return false;
      this.batchDocument = documentId;
      return true;
    }
    if (this.frameDocuments.has(documentId) || !this.selectedFrame || !this.fromSelectedFrame(sender)) return false;
    this.frameDocuments.add(documentId);
    return true;
  }

  /** A reloaded page or frame can send events before its change is known; they reach the consumer after the change, never as events of the old document */
  private turnPageEarly(): void {
    this.checkDocuments(() => {
      const held = this.heldBatches ?? [];
      this.heldBatches = null;
      for (const [message, sender] of held) this.takeHookBatch(message, sender);
    });
  }

  /** The page first: its reload also replaces the document of the frame, and counts once */
  private checkDocuments(done: (answered: boolean) => void): void {
    this.evalAt<unknown>(null, 'performance.timeOrigin', (origin) => {
      if (typeof origin === 'number' && this.timeOrigin !== null && origin !== this.timeOrigin) {
        this.timeOrigin = origin;
        this.onNavigated();
      }
      this.checkFrameDocument(done);
    });
  }

  private checkFrameDocument(done: (answered: boolean) => void = () => {}): void {
    const frame = this.selectedFrame;
    if (!frame) return done(true);
    this.evalAt<unknown>(frame, 'performance.timeOrigin', (origin) => {
      if (frame === this.selectedFrame) {
        const before = this.frameOrigin;
        if (typeof origin !== 'number') this.frameDocuments.clear();
        else this.frameOrigin = origin;
        if (before !== null && this.frameOrigin !== before) {
          this.locator.lookAgain();
          this.consumer?.onSelectedFrameReloaded?.();
          this.interruptPicker();
        }
      }
      done(typeof origin === 'number');
    }, true);
  }

  /** For a read that found another document before a batch of it came; tells the consumer when the page or the selected frame has reloaded. False when no document of the frame answers: between two of them Chrome gives E_NOTFOUND, E_FAILED or E_PROTOCOLERROR */
  documentsChecked(): Promise<boolean> {
    return new Promise((resolve) => this.checkDocuments(resolve));
  }

  private forgetFrameDocument(): void {
    this.frameOrigin = null;
    this.frameDocuments.clear();
  }

  private takeHookBatch(message: RuntimeHookBatch, sender: chrome.runtime.MessageSender): void {
    if (!this.fromSelectedFrame(sender)) {
      const frame = this.readFrameOf(sender);
      if (frame !== undefined && message.batch?.events?.some((event) => event.kind === 'tree-changed')) this.consumer?.onFrameTreeChanged?.(frame);
      return;
    }
    const batch = message.batch;
    if (!Array.isArray(batch?.events)) return;
    for (const event of batch.events) {
      const id = event.kind === 'property-changed' && (event.payload as PropertyChangedPayload | undefined)?.componentId;
      if (id) this.pushes.set(id, ++this.pushSeq);
    }
    this.consumer?.onHookEvents?.(batch.events, batch.dropped ?? 0);
    if (this.picking && batch.events.some((event) => event.kind === 'picker-cancelled')) {
      this.endPicking();
      this.consumer?.onPickerCancelled?.();
    }
    const picked = batch.events.find((event) => event.kind === 'picked')?.payload as PickedPayload | undefined;
    if (typeof picked?.componentId !== 'string') return;
    // Every surface hears the pick, but the editor opens once
    const openInEditor = this.picking && picked.shift === true;
    this.endPicking();
    this.pickSeq++;
    this.consumer?.onComponentPicked?.(picked.componentId, openInEditor);
  }

  setStreaming(on: boolean): Promise<unknown> {
    return this.evalHook('setStreaming', on);
  }

  /** In the selected frame, or in frameURL when given (null: the top frame) */
  getComponentTreeV2(options?: { cached: boolean }, frameURL?: string | null): Promise<ComponentTreeSnapshot | HookCallError | null> {
    const frame = frameURL === undefined ? this.selectedFrame : frameURL;
    return options ? this.evalHookAt<ComponentTreeSnapshot>(frame, 'getComponentTreeV2', options) : this.evalHookAt<ComponentTreeSnapshot>(frame, 'getComponentTreeV2');
  }

  // Each extension page owns its watch, so closing the Elements pane's watch leaves the panel's running
  watchComponent(componentId: string): Promise<boolean> {
    return this.evalHook<boolean>('watchComponent', componentId, location.pathname).then((r) => r === true);
  }

  unwatchComponent(componentId: string): Promise<boolean> {
    return this.evalHook<boolean>('unwatchComponent', componentId, location.pathname).then((r) => r === true);
  }

  setPropertyById(componentId: string, name: string, value: unknown): Promise<SetPropertyResult> {
    return this.written(componentId, this.evalHook<SetPropertyResult>('setPropertyById', componentId, name, value));
  }

  forceBranch(componentId: string, choice: number): Promise<ForceResult> {
    return this.evalHook<ForceResult>('forceBranch', componentId, choice).then((r) => r ?? { error: NO_ANSWER });
  }

  restoreBranch(componentId: string): Promise<ForceResult> {
    return this.evalHook<ForceResult>('restoreBranch', componentId).then((r) => r ?? { error: NO_ANSWER });
  }

  setPropertyPath(componentId: string, path: ConsolePathSegment[], value: unknown): Promise<SetPropertyResult> {
    return this.written(componentId, this.evalHook<SetPropertyResult>('setPropertyPath', componentId, path, value));
  }

  setDatePath(componentId: string, path: ConsolePathSegment[], time: number): Promise<SetPropertyResult> {
    return this.written(componentId, this.evalHook<SetPropertyResult>('setDatePath', componentId, path, time));
  }

  private written(componentId: string, call: Promise<SetPropertyResult | null>): Promise<SetPropertyResult> {
    return call.then((r) => {
      if (r && !isHookCallError(r)) this.consumer?.onValueWritten?.(componentId);
      return r ?? { error: NO_ANSWER };
    });
  }

  addPropertyEntry(componentId: string, path: ConsolePathSegment[], key: unknown, value: unknown): Promise<SetPropertyResult> {
    return this.evalHook<SetPropertyResult>('addPropertyEntry', componentId, path, key, value).then((r) => r ?? { error: NO_ANSWER });
  }

  deletePropertyEntry(componentId: string, path: ConsolePathSegment[]): Promise<SetPropertyResult> {
    return this.evalHook<SetPropertyResult>('deletePropertyEntry', componentId, path).then((r) => r ?? { error: NO_ANSWER });
  }

  /** The values of a component as the page has them now, with the children of its open rows, in one eval; null when it is gone */
  readShownValues(componentKey: string, ask: ShownValuesAsk): Promise<ShownValues | PageStopped | HookCallError | null> {
    return this.evalCode<ShownValues | PageStopped>(`
      (function() {
        try {
          const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
          if (!hook?.getComponentByKey) return null;
          const ask = ${JSON.stringify(ask)};
          if (!ask.always && hook.valueReads?.has(${JSON.stringify(location.pathname)})) return { stopped: true };
          ${noteValueRead()}
          const start = performance.now();
          const follow = (rows, open) => {
            const inner = new Map(open);
            for (const row of inner.size && rows || []) {
              if (!inner.has(row.name) || row.debugId === undefined) continue;
              row.expandedValue = hook.getExpandedDebugValueForId(row.debugId, true) || undefined;
              follow(row.expandedValue?.properties, inner.get(row.name));
            }
            return rows || [];
          };
          const read = (id, open) => {
            const info = hook.getComponentByKey(id);
            return info && {
              instanceId: id,
              bindables: follow(info.bindables, open.bindables),
              properties: follow(info.properties, open.properties),
              overrideContext: follow(info.overrideContext, open.overrideContext),
              controller: open.controller.length ? follow(info.controller?.properties, open.controller) : [],
            };
          };
          const element = read(${JSON.stringify(componentKey)}, ask.element);
          if (!element) return null;
          const attributes = ask.attributes.map(({ id, open }) => read(id, open)).filter(Boolean);
          const computed = ask.computed && hook.getComputedProperties(element.instanceId);
          for (const entry of Array.isArray(computed) ? computed : []) {
            const debugId = entry.pending && ask.computedIds?.[entry.name];
            if (debugId) entry.row = { name: entry.name, debugId };
          }
          if (Array.isArray(computed)) follow(computed.map((entry) => entry.row).filter(Boolean), ask.computed);
          return { element, attributes, computed, ms: performance.now() - start };
        } catch (e) { return { error: String(e) }; }
      })();
    `);
  }

  copyValue(debugId: number): Promise<string | null> {
    return this.evalHook<string | null>('copyValueForId', debugId).then((r) => (typeof r === 'string' ? r : null));
  }

  getExpandedValue(debugId: number): Promise<ExpandedValue | null> {
    return this.evalHook<ExpandedValue>('getExpandedDebugValueForId', debugId).then((r) => (r && !isHookCallError(r) ? r : null));
  }

  getMemberNames(componentKey: string, path: string[]): Promise<MemberName[]> {
    return this.evalHook<MemberName[]>('getMemberNames', componentKey, path).then((r) => (Array.isArray(r) ? r : []));
  }

  evaluateExpression(componentKey: string, expression: string): Promise<ExpressionEvaluation> {
    return this.evalHook<ExpressionEvaluation>('evaluateInComponentContext', componentKey, expression).then((r) => {
      if (!r) return { success: false, error: NO_ANSWER };
      return 'success' in r ? r : { success: false, error: r.error };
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
      const picks = this.pickSeq;
      const frame = await this.selectionFrame();
      // A component picked meanwhile is the newer selection
      if (picks !== this.pickSeq) return;
      if (frame !== undefined && frame !== this.selectedFrame) {
        await this.selectFrame(frame, 'sidebar');
        this.consumer?.onFrameChanged?.();
      }
    }

    const selectionEval = `
      (function() {
        const target = typeof $0 !== 'undefined' ? $0 : null;
        const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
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
        let componentHost = null;
        const selectedTagName = (target.tagName ? target.tagName.toLowerCase() : 'unknown') +
          (target.id ? '#' + target.id : target.classList && target.classList.length ? '.' + target.classList[0] : '');
        const overrideContext = hook.getOverrideContextForNode ? hook.getOverrideContextForNode(target) : null;

        if (hook.getCustomElementInfo) {
          info = hook.getCustomElementInfo(target, false);
        }

        // Aurelia 1 also answers for an element that stands directly in a component's template
        if (info?.customElementInfo && !target.$au && !target.aurelia && !target.au?.controller) {
          isBindingContext = true;
          componentHost = target;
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
                  componentHost = el;
                  break;
                }
              }
            }
            // Check for Aurelia v1, also for a component without a host element that rendered this one
            if (!el.$au) {
              const found = hook.getCustomElementInfo(el, false);
              if (found && found.customElementInfo) {
                info = found;
                isBindingContext = true;
                componentHost = el;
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
        if (componentHost && hook.bindingsOn) {
          try { info.__ownBindings = hook.bindingsOn(target, componentHost); } catch {}
        }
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

  /** A frame row key (`id@<frame URL>`) highlights in that frame; null clears where the last highlight was */
  highlight(componentKey: string | null): Promise<unknown> {
    const { id, frame } = componentKey ? splitFrameKey(componentKey) : { id: null, frame: this.highlightFrame };
    this.highlightFrame = frame === undefined ? this.selectedFrame : frame;
    return this.evalHookAt(this.highlightFrame, 'highlight', { componentId: id });
  }

  /** Draws the overlay around the element a property row holds; null clears it */
  highlightValue(debugId: number | null): Promise<unknown> {
    return this.evalHook('highlightValue', debugId);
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
    this.pickSeq++;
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
    this.sites.clear();
    this.workspaceRoots.clear();
    this.versionProof = this.newVersionProof();
    this.selectedFrame = null;
    this.selectedFrameId = null;
    this.forgetFrameDocument();
    this.readFrameURLs = [];
    this.highlightFrame = undefined;
    this.goneFrames.clear();
    this.awaitedFrames = new Map();
    this.listed = [];
    this.pushes.clear();
    this.consumer?.onInspectedPageNavigated?.();
    this.interruptPicker();
  }

  /** The picker went with its document */
  private interruptPicker(): void {
    if (!this.picking) return;
    this.endPicking();
    this.consumer?.onPickerInterrupted?.();
  }

  setActive(active: boolean): void {
    if (!active) {
      if (this.pausedPolls) return;
      this.pausedPolls = { picker: this.pickedPullTimer !== null };
      this.stopPickedPull();
      return;
    }
    const paused = this.pausedPolls;
    this.pausedPolls = null;
    if (paused?.picker && this.picking) this.startPickedPull();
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
            const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook) return [];

            const results = [];

            const tree = hook.getComponentTreeV2 && hook.getComponentTreeV2();
            const walk = (nodes) => {
              for (const node of nodes) {
                if (node.kind !== 'synthetic') {
                  results.push({
                    key: node.componentId,
                    name: node.name,
                    tag: node.tag,
                    type: node.kind === 'custom-element' ? 'custom-element' : 'custom-attribute',
                    containerless: node.containerless,
                    inShadowRoot: node.inShadowRoot
                  });
                }
                if (node.children) walk(node.children);
              }
            };

            if (tree && Array.isArray(tree.apps)) walk(tree.apps);

            return results;
          } catch { return []; }
        })();
      `;

      const matcher = nameMatcher(query);
      this.evalIn(expr, (rows: SearchResult[]) => {
        resolve(Array.isArray(rows) ? rows.filter((row) => (!!row.tag && matcher.test(row.tag)) || matcher.test(row.name)).slice(0, 20) : []);
      });
    });
  }

  /** Resolves false when no component has that key any more; paused reads the paused frame's this when it is a component (answer marked paused) */
  selectComponentByKey(key: string, options?: { paused?: boolean }): Promise<boolean> {
    if (!chrome?.devtools) return Promise.resolve(false);
    const seq = ++this.selectSeq;
    const since = this.pushSeq;
    if (this.initialSelectionTimer) {
      clearTimeout(this.initialSelectionTimer);
      this.initialSelectionTimer = null;
    }

    const expr = `
      (function(self) {
        try {
          const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
          if (!hook) return null;

          const ownKey = ${options?.paused === true} && hook.componentIdOf?.(self);
          const converter = ${options?.paused === true} && !ownKey ? hook.converterCall?.() : null;
          const pausedKey = ownKey || converter?.componentId;
          const targetKey = pausedKey || ${JSON.stringify(key)};
          let result = null;

          if (hook.getComponentByKey) {
            const info = hook.getComponentByKey(targetKey);
            if (info) {
              const hostNode = hook.getComponentHost?.(targetKey);
              const onHost = hostNode && hook.getCustomElementInfo?.(hostNode, false);
              const sameElement = onHost?.customElementInfo?.instanceId === info.instanceId;
              result = { customElementInfo: info, customAttributesInfo: sameElement ? onHost.customAttributesInfo : [] };
              hook.selectConsoleReference?.(info.instanceId || targetKey);
              if (pausedKey) result.paused = true;
              if (pausedKey && converter) result.converter = converter;
              ${options?.paused === true ? noteValueRead() : ''}
            }
          }

          return result;
        } catch { return null; }
      })(this);
    `;

    return new Promise((resolve) => {
      const answer = (mayReadAgain: boolean) => (info: AureliaInfo) => {
        if (info && mayReadAgain && seq === this.selectSeq && (this.pushes.get(info.customElementInfo?.instanceId ?? key) ?? 0) > since) {
          this.evalIn(expr, answer(false));
          return;
        }
        if (info && this.consumer && seq === this.selectSeq) this.consumer.onElementPicked(info);
        resolve(!!info);
      };
      this.evalIn(expr, answer(true));
    });
  }

  // Source navigation: id-only evals (design D5)
  revealInElements(componentKey: string): Promise<SourceNavResult> {
    const { id, frame } = splitFrameKey(componentKey);
    return this.navigate(inspectVia('getComponentHost', id), frame === undefined ? this.selectedFrame : frame);
  }

  /** Selects the component's own host element in Elements; false for a containerless component */
  revealHostElement(componentKey: string): Promise<SourceNavResult> {
    const { id, frame } = splitFrameKey(componentKey);
    return this.navigate(inspectVia('getHostElement', id), frame === undefined ? this.selectedFrame : frame);
  }

  /** Selects in Elements the node a property row holds */
  revealValue(debugId: number): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getValueNode', debugId));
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

  openMessagingSource(appIndex: number, group: MessagingGroup, name: string, index: number, containerId?: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getMessagingSource', appIndex, group, name, index, ...childArg(containerId)));
  }

  openMemberSource(componentId: string, member: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getMemberSource', componentId, member));
  }

  /** Whether Open in Sources can open the member now */
  async hasMethod(componentId: string, member: string): Promise<boolean> {
    return (await this.evalPage<boolean>(HAS_METHOD(componentId, member))) === true;
  }

  openWatchSource(componentId: string, index: number): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getWatchSource', componentId, index));
  }

  openLifecycleHook(componentId: string, hook: string, classIndex?: number): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getLifecycleHookSource', componentId, hook, ...classArg(classIndex)));
  }

  sourcesMatching(text: string): Promise<Set<string> | null> {
    return this.locator.sourcesMatching(text);
  }

  /** The component's template file, next to its located class or by its name; null when no map source holds it. Its `url` only when Sources would show HTML there. */
  async findTemplate(componentId: string, componentName: string): Promise<LocatedFile | null> {
    // Runs with each selection, so it reads no script twice
    const located = await this.locateForEditor({ kind: 'component', id: componentId, componentName }, (text) => this.locator.findInKept(text));
    const found = await this.locator.templateFor('file' in located ? located.file : null, componentName);
    if (!found?.url) return found;
    const contents = await resourceContents(found.url);
    if (contents.length && !contents.some(isCompiledModule)) return found;
    const { url: _url, ...withoutUrl } = found;
    return withoutUrl;
  }

  async openTemplateInSources(url: string): Promise<SourceNavResult> {
    return (await openResource(url, 0, 0)) || { error: `DevTools has not loaded ${url.split('/').pop()}. Reload the page with DevTools open and try again.` };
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

  openResourceSource(key: string): Promise<SourceNavResult> {
    return this.navigate(inspectSource('getResourceSource', key));
  }

  private locateSite(site: SourceSite): Promise<Located> {
    return this.locator.locate(site.url, site.line - 1, site.column - 1);
  }

  /** Original file first (DevTools shows a bound workspace file in its place), then the bundle position. */
  async openSourceSite(site: SourceSite): Promise<SiteOpenResult> {
    const located = await this.locateSite(site);
    if ('url' in located && located.url && (await openResource(located.url, located.line - 1, located.column - 1))) {
      return { ok: true, message: `Opened ${pathLabel(located.file)}:${located.line} in Sources` };
    }
    if (!(await openResource(site.url, site.line - 1, site.column - 1))) {
      return { ok: false, message: couldNotOpen(siteText(shownSite(site, located))) };
    }
    const reason = hasNoSourceMap(located) ? 'the script has no source map'
      : 'error' in located && located.error.startsWith(MAP_NOT_LOADED) ? 'the source map could not be loaded'
        : 'DevTools has not loaded the original file';
    return { ok: true, message: `Opened ${siteText({ file: fileOf(site.url), line: site.line })} in Sources. This is compiled code: ${reason}.` };
  }

  /** What to show of each site, keyed by `siteKey`. One at a time, so each map is loaded once. */
  async originsOf(sites: SourceSite[]): Promise<Map<string, ShownSite>> {
    const origins = new Map<string, ShownSite>();
    for (const site of sites) origins.set(siteKey(site), shownSite(site, await this.locateSite(site)));
    return origins;
  }

  async openScriptAt(url: string, charPosition: number): Promise<SiteOpenResult> {
    return this.openSourceSite(await this.scriptSiteAt(url, charPosition));
  }

  /** A script position as Long Animation Frames report it (a character offset), as line and column; line 1 when the script text is not available. */
  async scriptSiteAt(url: string, charPosition: number): Promise<SourceSite> {
    const script = (await pageScripts()).find((s) => s.url === url);
    const before = ((await script?.content()) ?? '').slice(0, Math.max(0, charPosition)).split('\n');
    return { url, line: before.length, column: before[before.length - 1].length + 1 };
  }

  /** The project folder a local dev server publishes for Chrome's automatic workspace folders, read once per origin and page load. */
  detectWorkspaceRoot(origin: string): Promise<string | null> {
    return this.workspaceRoots.detect(origin);
  }

  /** The component whose markup a template controller or a framework element stands in; null for a component itself */
  async componentAround(componentId: string): Promise<{ id: string; name: string } | null> {
    const around = await this.evalPage<{ id: string; name: string } | null>(COMPONENT_AROUND(componentId));
    return around && !isHookCallError(around) ? around : null;
  }

  async openInEditor(target: EditorTarget, prefs: EditorPrefs): Promise<EditorOpenResult> {
    const [located, viteBase] = await Promise.all([this.locateForEditor(target), this.viteBaseFor(prefs)]);
    return openLocated(located, prefs, this.openExternal, viteBase);
  }

  async openFileInEditor(choice: EditorFileChoice, prefs: EditorPrefs): Promise<EditorOpenResult> {
    return openEditorAt({ absolute: choice.absolute }, 1, 1, prefs, this.openExternal, await this.viteBaseFor(prefs));
  }

  /** The address below which the Vite dev server that serves the inspected frame answers; null on any other page */
  viteBase(): Promise<string | null> {
    return this.versionProof.viteBase(this.selectedFrame);
  }

  private viteBaseFor({ preset }: EditorPrefs): Promise<string | null> {
    return preset === 'vite' ? this.viteBase() : Promise.resolve(null);
  }

  /** Custom-scheme editor links go to the OS through the inspected tab, as the DevTools link handler does: no user gesture needed and no blank tab */
  readonly openExternal = (url: string): Promise<boolean> =>
    chrome.tabs.update(chrome.devtools.inspectedWindow.tabId, { url }).then(() => true, () => false);

  async locateForEditor(target: EditorTarget, find = (text: string) => this.locator.findFunction(text)): Promise<Located | { error: string; choices: SourcePath[] }> {
    if (target.kind === 'site') return this.locateSite(target.site);
    if (target.kind === 'template') return { file: target.file, line: 1, column: 1 };
    const code = target.kind === 'component' ? sourceTextVia('getComponentType', target.id)
      : target.kind === 'lifecycle' ? sourceTextVia('getLifecycleHookSource', target.id, target.hook, ...classArg(target.classIndex))
      : target.kind === 'member' ? sourceTextVia('getMemberSource', target.id, target.member)
      : target.kind === 'watch' ? sourceTextVia('getWatchSource', target.id, target.index)
      : target.kind === 'route' ? sourceTextVia('getRouteSource', target.routeId, target.target)
      : target.kind === 'service' ? sourceTextVia('getServiceSource', target.containerId, target.name)
      : target.kind === 'resource' ? sourceTextVia('getResourceSource', target.key)
      : target.kind === 'leak' ? sourceTextVia('getLeakSource', target.name)
        : sourceTextVia('getMessagingSource', target.appIndex, target.group, target.name, target.index, ...childArg(target.containerId));
    const page = await this.evalPage<{ text: string } | { site: SourceSite } | HookCallError | false>(code);
    if (!page) return { error: NOT_FOUND };
    if ('error' in page) return target.kind === 'service' && page.error === 'no-class' ? { error: noServiceClass(target.name) } : page;
    if ('site' in page) return this.locateSite(page.site);
    const position = await find(page.text);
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

  private navigate(code: string, frame = this.selectedFrame): Promise<SourceNavResult> {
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
      }, frame);
    });
  }

  // Enhanced info methods
  getLifecycleHooks(componentKey: string): Promise<LifecycleHooksSnapshot | HookCallError | null> {
    return this.evalHook('getLifecycleHooks', componentKey);
  }

  getComputedProperties(componentKey: string): Promise<ComputedPropertyInfo[] | HookCallError> {
    return this.evalHook<ComputedPropertyInfo[]>('getComputedProperties', componentKey).then(r => isHookCallError(r) ? r : r || []);
  }

  readComputed(componentKey: string, name: string): Promise<ComputedPropertyInfo | HookCallError | null> {
    return this.evalHook<ComputedPropertyInfo | null>('readComputed', componentKey, name);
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

  getScopeChain(target: ScopeChainTarget): Promise<ScopeChain | HookCallError> {
    return this.evalHook<ScopeChain>('getScopeChain', target).then(orUnavailable);
  }

  getDataFlow(componentId: string): Promise<DataFlowSnapshot | HookCallError> {
    return this.evalHook<DataFlowSnapshot>('getDataFlow', componentId).then(orUnavailable);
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

  enableUpdateHighlight(on: boolean, outline = true): Promise<UpdateHighlightStatus | HookCallError> {
    return this.evalHook<UpdateHighlightStatus>('enableUpdateHighlight', on, outline).then(orUnavailable);
  }

  getUpdateCounts(): Promise<Record<string, number> | HookCallError> {
    return this.evalHook<Record<string, number>>('getUpdateCounts').then(orUnavailable);
  }

  clearUpdateCounts(): Promise<true | HookCallError> {
    return this.evalHook<true>('clearUpdateCounts').then(orUnavailable);
  }

  /** An array comes from a hook of an older build */
  getRecentUpdates(componentId: string): Promise<RecentUpdatesResult | RecentUpdate[] | HookCallError> {
    return this.evalHook<RecentUpdatesResult | RecentUpdate[]>('getRecentUpdates', componentId).then(orUnavailable);
  }

  /** false when the component has no pending activation */
  getPendingActivation(componentId: string): Promise<PendingActivation | false | HookCallError> {
    return this.evalHook<PendingActivation | false>('getPendingActivation', componentId).then(orUnavailable);
  }

  startProfiling(): Promise<ProfilingStatus | HookCallError> {
    return this.evalHook<ProfilingStatus>('startProfiling').then(orUnavailable);
  }

  stopProfiling(): Promise<ProfileSnapshotV3 | HookCallError> {
    return this.evalHook<ProfileSnapshotV3>('stopProfiling').then(orUnavailable).then((read) => (isHookCallError(read) ? read : { ...read, activities: read.activities.map(untilLastRow) }));
  }

  /** Exact package versions proven for the inspected frame's app */
  getPackageVersions(appsRead: Promise<AppSummary[] | HookCallError> = this.getApps()): Promise<PackageVersions> {
    return this.versionProof.read(this.selectedFrame, appsRead.then((read) => (isHookCallError(read) ? [] : read)));
  }

  private newVersionProof() {
    return createVersionProof((frame, expression, done) => this.evalAt(frame, expression, done, true));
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
    return finishLeaks(() => this.evalHook<number>('collectLeakGarbage'), (code) => this.evalCode<LeakReport>(code)).then(orUnavailable);
  }

  cancelLeakCheck(): Promise<LeakCheckStatus | HookCallError> {
    return this.evalHook<LeakCheckStatus>('cancelLeakCheck').then(orUnavailable);
  }

  startCreations(): Promise<CreationRecording | HookCallError> {
    return this.evalPlugin<CreationRecording>('startCreations');
  }

  stopCreations(): Promise<CreationRecording | HookCallError> {
    return this.evalPlugin<CreationRecording>('stopCreations');
  }

  /** The totals without the stacks. Never loads the script: a page without it (never recorded, or reloaded) is not recording */
  getCreations(): Promise<CreationRecording | { on: false } | HookCallError> {
    return this.evalCode<CreationRecording | { on: false }>(CREATIONS_STATUS).then(orUnavailable);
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

  getApps(): Promise<AppSummary[] | HookCallError> {
    return this.evalHook<AppSummary[]>('getApps').then(orUnavailable);
  }

  getPlugins(): Promise<PluginInfo[] | HookCallError> {
    return this.evalHook<PluginInfo[]>('getPlugins').then(orUnavailable);
  }

  /** build/hook-plugins.js is read once per panel and evaluated in a document only when it lacks it */
  private pluginSource: Promise<string> | null = null;

  private async evalPlugin<T>(method: string, ...args: unknown[]): Promise<T | HookCallError> {
    const frame = this.selectedFrame;
    if ((await this.evalCode<boolean>(PLUGIN_SCRIPT_PRESENT, frame)) !== true) {
      this.pluginSource ??= fetch(chrome.runtime.getURL('build/hook-plugins.js')).then((response) => response.text());
      const source = await this.pluginSource.catch(() => (this.pluginSource = null));
      if (source === null) return { error: couldNot('load the page script for this tab') };
      await this.evalCode(source, frame);
    }
    return this.evalHookAt<T>(frame, method, ...args).then(orUnavailable);
  }

  /** The built-in i18n and Validation Timeline rows; off never loads the script */
  pluginTimeline(on: boolean): Promise<boolean | HookCallError> {
    return on ? this.evalPlugin<boolean>('pluginTimeline', true) : this.evalHook<boolean>('pluginTimeline', false).then((result) => result ?? false);
  }

  i18nSnapshot(query: I18nQuery = {}): Promise<I18nSnapshot | HookCallError> {
    return this.evalPlugin<I18nSnapshot>('i18nSnapshot', query);
  }

  i18nUses(key: string, ns: string): Promise<I18nUse[] | HookCallError> {
    return this.evalPlugin<I18nUse[]>('i18nUses', key, ns);
  }

  /** The script is already in the page: the uses it reveals were read through it */
  revealI18nElement(n: number): Promise<SourceNavResult> {
    return this.navigate(inspectSource('i18nElement', n));
  }

  i18nMissing(): Promise<I18nMissingAnswer | HookCallError> {
    return this.evalPlugin<I18nMissingAnswer>('i18nMissing');
  }

  i18nRecord(on: boolean): Promise<I18nMissingAnswer | HookCallError> {
    return this.evalPlugin<I18nMissingAnswer>('i18nRecord', on);
  }

  i18nClear(): Promise<I18nMissingAnswer | HookCallError> {
    return this.evalPlugin<I18nMissingAnswer>('i18nClear');
  }

  i18nRetranslate(): Promise<boolean | HookCallError> {
    return this.evalPlugin<boolean>('i18nRetranslate');
  }

  i18nSetLocale(locale: string): Promise<boolean | HookCallError> {
    return this.evalPlugin<boolean>('i18nSetLocale', locale);
  }

  validationSnapshot(): Promise<ValidationSnapshot | HookCallError> {
    return this.evalPlugin<ValidationSnapshot>('validationSnapshot');
  }

  /** Whether the page's errors differ from the last snapshot; never loads the script */
  validationChanged(): Promise<boolean> {
    return this.evalHook<boolean>('validationChanged').then((changed) => changed === true);
  }

  validationRun(id: string, action: 'validate' | 'reset'): Promise<true | HookCallError> {
    return this.evalPlugin<true>('validationRun', id, action);
  }

  /** The script is already in the page: the fields it reveals were read through it */
  revealValidationElement(n: number): Promise<SourceNavResult> {
    return this.navigate(inspectSource('validationElement', n));
  }

  /** id: that plugin only, so no other plugin's function runs */
  getPluginPanels(id?: string): Promise<PluginResult[] | HookCallError> {
    return (id ? this.evalHook<PluginResult[]>('getPluginPanels', id) : this.evalHook<PluginResult[]>('getPluginPanels')).then(orUnavailable);
  }

  getPluginSections(componentId: string, ids: string[]): Promise<PluginResult[] | HookCallError> {
    return this.evalHook<PluginResult[]>('getPluginSections', componentId, ids).then(orUnavailable);
  }

  runPluginAction(pluginId: string, actionId: string, value?: string, componentId?: string): Promise<PluginActionResult> {
    return this.evalHook<PluginActionResult>('runPluginAction', pluginId, actionId, value ?? null, componentId ?? null).then(orUnavailable);
  }

  editPluginValue(pluginId: string, editId: string, value: unknown, componentId?: string): Promise<PluginActionResult> {
    return this.evalHook<PluginActionResult>('editPluginValue', pluginId, editId, value, componentId ?? null).then(orUnavailable);
  }

  getErrors(componentId?: string): Promise<ErrorEntry[] | HookCallError> {
    return this.evalHook<ErrorEntry[]>('getErrors', componentId).then(orUnavailable);
  }

  getErrorCounts(): Promise<Record<string, number> | HookCallError> {
    return this.evalHook<Record<string, number>>('getErrorCounts').then(orUnavailable);
  }

  getUnknownElements(): Promise<UnknownElement[] | HookCallError> {
    return this.evalHook<UnknownElement[]>('getUnknownElements').then(orUnavailable);
  }

  /** Component id -> the key or first text of a component directly in a repeat, in one frame (null: the top frame) */
  getItemTexts(frameURL: string | null): Promise<Record<string, string> | HookCallError> {
    return this.evalHookAt<Record<string, string>>(frameURL, 'getItemTexts').then(orUnavailable);
  }

  /** Ids of the components in one frame (null: the top frame) with a property Aurelia polls */
  getDirtyChecked(frameURL: string | null): Promise<string[] | HookCallError> {
    return this.evalHookAt<string[]>(frameURL, 'getDirtyChecked').then(orUnavailable);
  }

  getWarningCounts(): Promise<Record<string, number> | HookCallError> {
    return this.evalHook<Record<string, number>>('getWarningCounts').then(orUnavailable);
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

  async listsEveryGuard(routeIds: string[]): Promise<boolean> {
    return (await this.evalPage<boolean>(LISTS_EVERY_GUARD(routeIds))) === true;
  }

  listResources(): Promise<ResourceList | HookCallError> {
    return this.evalHook<ResourceList>('listResources').then(orUnavailable);
  }

  getResourceUsage(key: string): Promise<ResourceUsage | HookCallError> {
    return this.evalHook<ResourceUsage>('getResourceUsage', key).then(orUnavailable);
  }

  /** The bindings that called a value converter while the Timeline recorded */
  getConverterCalls(name: string): Promise<ConverterCalls | HookCallError> {
    return this.evalHook<ConverterCalls>('getConverterCalls', name).then(orUnavailable);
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

  getRegistrationConsumers(containerId: string, name: string): Promise<RegistrationConsumer[] | HookCallError> {
    return this.evalHook<RegistrationConsumer[]>('getRegistrationConsumers', containerId, name).then(orUnavailable);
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

  storeEditState(name: string, path: Array<string | number>, value: unknown): Promise<StoreCommandResult> {
    return withinTimeout(this.evalHook<StoreCommandResult>('storeEditState', name, path, value).then(orUnavailable));
  }

  storePin(name: string, path: Array<string | number> | null): Promise<StoreCommandResult> {
    return withinTimeout(this.evalHook<StoreCommandResult>('storePin', name, path).then(orUnavailable));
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

  /** Logs a value the page no longer has, such as an event's payload: the copy the panel shows */
  logCopy(value: unknown, label: string): Promise<ConsoleLogResult> {
    const json = JSON.stringify(value);
    const copy = json === undefined ? 'undefined' : `JSON.parse(${JSON.stringify(json)})`;
    const head = JSON.stringify(pageLogHead(label));
    return this.evalExpression<ConsoleLogResult | null>(`(() => { try { console.log(...${head}, ${copy}); return { ok: true, found: true }; } catch (e) { return { error: String((e && e.message) || e) }; } })()`, null)
      .then(orUnavailable)
      .then((result) => {
        if (!isHookCallError(result)) showConsoleDrawer();
        return result;
      });
  }

  /** Logs the page's own value behind a shown row */
  logValue(debugId: number, label: string): Promise<ConsoleLogResult> {
    const head = JSON.stringify(pageLogHead(label));
    return this.evalExpression<ConsoleLogResult | null>(`(() => { try {
      const row = window.__AURELIA_DEVTOOLS_DEBUG_LOOKUP__[${debugId}];
      if (!row) return { ok: true, found: false };
      const { instance, name, expandableValue } = row;
      const held = expandableValue === undefined && Object(instance) === instance && name in instance;
      console.log(...${head}, expandableValue !== undefined ? expandableValue : held ? instance[name] : row.type === 'null' ? null : row.type === 'undefined' ? undefined : row.value);
      return { ok: true, found: true };
    } catch (e) { return { error: String((e && e.message) || e) }; } })()`, null)
      .then(orUnavailable)
      .then((result) => {
        if (!isHookCallError(result) && result.found) showConsoleDrawer();
        return result;
      });
  }

  /** instanceId: a component, or service#<container>#<name>. The devtools page keeps an accepted watch to set it again after a reload. Only a click or a key comes here, so the hook may create an observer */
  async setPropertyWatch(instanceId: string, prop: string | string[], state: PropertyWatchState): Promise<SetPropertyWatchResult> {
    const frameURL = this.selectedFrame;
    const result = await this.evalHook<SetPropertyWatchResult>('setPropertyWatch', instanceId, prop, state, true).then(orUnavailable);
    if (!isHookCallError(result)) {
      const { setBy, ...watch } = result;
      void this.sendToDevtoolsPage((tabId): PropertyWatchReport => ({ type: 'au-devtools:property-watch', tabId, frameURL, componentId: setBy?.id ?? instanceId, path: setBy?.path ?? prop, state: watch }));
    }
    return result;
  }

  getMessagingSnapshot(): Promise<MessagingSnapshot | HookCallError> {
    return this.evalHook<MessagingSnapshot>('getMessagingSnapshot').then(orUnavailable);
  }

  getMessagingListeners(appIndex: number, group: MessagingGroup, name: string, containerId?: string): Promise<MessagingListeners | HookCallError> {
    return this.evalHook<MessagingListeners>('getMessagingListeners', appIndex, group, name, ...childArg(containerId)).then(orUnavailable);
  }

  dispatchSignal(appIndex: number, name: string): Promise<DispatchSignalResult> {
    return this.evalHook<DispatchSignalResult>('dispatchSignal', appIndex, name).then(orUnavailable);
  }

  publishMessage(appIndex: number, channel: string, json: string, containerId?: string): Promise<DispatchSignalResult> {
    return this.evalHook<DispatchSignalResult>('publishMessage', appIndex, channel, json, ...childArg(containerId)).then(orUnavailable);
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
    return this.evalHookAt<T>(this.selectedFrame, method, ...args);
  }

  // The prehook global exists before hook.js is evaluated; a call in between waits for the install
  private evalHookAt<T>(frame: string | null, method: string, ...args: unknown[]): Promise<T | HookCallError | null> {
    const expression = `
        (function() {
          try {
            const hook = globalThis.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
            if (!hook || typeof hook.${method} !== 'function') return hook && !hook.__au_devtools_installed__ ? '${HOOK_INSTALLING}' : null;
            return hook.${method}(${args.map(argumentSource).join(', ')});
          } catch (e) { return { error: String(e) }; }
        })();
      `;
    return this.evalCode<T>(expression, frame, INSTALL_WAIT_MS / INSTALL_POLL_MS);
  }

  private evalCode<T>(expr: string, frame = this.selectedFrame, installRetries = 0): Promise<T | HookCallError | null> {
    return new Promise(resolve => {
      if (!chrome?.devtools) {
        resolve(null);
        return;
      }

      const run = (retriesLeft: number) => this.evalIn<T | HookCallError | null>(expr, (result, exception) => {
        if (exception && (exception.isException || exception.isError)) {
          resolve({ error: exceptionMessage(exception) });
          return;
        }
        if (result !== HOOK_INSTALLING) resolve(result ?? null);
        else if (retriesLeft > 0) setTimeout(() => run(retriesLeft - 1), INSTALL_POLL_MS);
        else resolve(null);
      }, frame);
      run(installRetries);
    });
  }
}
