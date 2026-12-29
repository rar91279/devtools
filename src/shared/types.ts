export interface Property {
  type: string;
  debugId?: number;
  canExpand?: boolean;
  canEdit?: boolean;
  isEditing?: boolean;
  isExpanded?: boolean;
  isChanged?: boolean;
  isPending?: boolean;
  editError?: string | null;
  heldValue?: { value: unknown; type?: string } | null;
  name: string;
  value: unknown;
  expression?: string;
  /** Bindables: the mode of the parent binding into it */
  bindingMode?: BindingModeName;
  expandedValue?: ExpandedValue;
  /** Set on a `group` row: the kind of collection whose range of entries it holds */
  groupOf?: 'array' | 'map' | 'set';
  /** true for a typed or sealed array, its group rows and a sealed object: values can be edited but not added or deleted; frozen: not edited either */
  fixedSize?: boolean | 'frozen';
  watchable?: boolean;
  /** A Computed row: the value is the text the page made of it, so it is shown as it is and not copied */
  preview?: boolean;
  /** The getter has not run; the row offers to run it */
  unread?: boolean;
  /** A short word after the name, such as `hidden` on a shadowed scope row */
  tag?: { text: string; title: string };
  /** Why a value lists nothing, such as a WeakMap's entries; shown under the value on hover */
  title?: string;
  /** Why Log changes and Pause are not possible: a getter that nothing observes, or a field that cannot become an accessor; frozen: it cannot be written either */
  watchReason?: 'getter' | 'fixed' | 'frozen';
  /** Depth-0 rows: 'none' when no binding or watcher reads the property, 'dirty' when Aurelia polls its getter, 'unread' for an unread bindable or @observable */
  observe?: 'none' | 'dirty' | 'unread';
  watch?: PropertyWatch | null;
  watchPending?: boolean;
  watchError?: string | null;
}

/** The children of an expanded value; `key` is the Store tab's path for keeping branches open */
export interface ExpandedValue {
  properties: Property[];
  key?: string;
  /** The expanded value's own one-line preview, read at the same time as its children */
  preview?: string;
  /** Builds `properties` when a closed row is first opened (panel-side rows only; never crosses the page boundary) */
  build?: () => Property[];
}

/** A compared Map or Set that changed: its rows as on expand, or why they could not be read */
export type CollectionChange = { id: number; error: string } | ({ id: number } & ExpandedValue);

export interface IControllerInfo {
  instanceId?: string;
  name: string;
  aliases: string[];
  key: string;
  bindables: Property[];
  properties: Property[];
  overrideContext?: Property[];
  controller?: { properties: Property[] };
  /** Aurelia 2 projected content: the component whose template declared it, when that is not its tree parent */
  declaredIn?: { componentId: string; name: string };
  /** The tag the template wrote when it is not `name` */
  tag?: string;
  /** An if, switch or promise template controller: its branches and the one forced, if any */
  force?: ForceInfo;
}

export interface ForceInfo {
  kind: 'if' | 'switch' | 'promise';
  choices: string[];
  /** Index into choices while forced */
  forced: number | null;
}

export type ForceResult = { ok: true; force: ForceInfo } | HookCallError;

export type AureliaInfo = {
  /** The Sources pane read the paused frame's this, not the asked key */
  paused?: boolean;
  /** Paused inside a value converter call the Timeline recorded: the converter and its caller */
  converter?: PausedConverter;
  customElementInfo: IControllerInfo | null;
  customAttributesInfo: IControllerInfo[];
};

export interface AureliaComponentTreeNode {
  id: string;
  domPath: string;
  tagName: string | null;
  customElementInfo: IControllerInfo | null;
  customAttributesInfo: IControllerInfo[];
  children: AureliaComponentTreeNode[];
}

// plugin-api-v2
export interface PluginRow { label: string; value: unknown; hint?: string; edit?: string }
export interface PluginTable { columns: string[]; rows: unknown[][] }
export interface PluginSection { title: string; rows?: PluginRow[]; table?: PluginTable }
export interface PluginAction { id: string; label: string; choices?: string[]; value?: string }
export interface PluginContent { summary?: string; sections: PluginSection[]; actions?: PluginAction[]; truncated?: true }
/** A registry entry, listed without calling the plugin */
export interface PluginInfo { id: string; label: string; order: number; builtIn: boolean; version?: string; hasPanel: boolean; hasInspector: boolean; hasTimeline: boolean }

/** i18n tab, from the on-demand build/hook-plugins.js */
/** values: one per loaded locale that has the key, cut at 120 characters */
export interface I18nKeyRow { key: string; ns: string; values: Record<string, string> }
/** app: without the keys only aurelia-i18n brings */
export interface I18nQuery { filter?: string; regex?: boolean; ns?: string; untranslated?: boolean; app?: boolean }
/** keys: the first 5,000 of the matched, with the keys the page uses that no locale has (no values); total, untranslated (in the active locale) and missing (in every locale) count them all, without the library's with app: true; library: the keys only aurelia-i18n (Aurelia 1) brings */
export interface I18nSnapshot { locale: string; locales: string[]; loaded: string[]; chain: string[]; namespaces: string[]; keys: I18nKeyRow[]; total: number; matched: number; untranslated: number; missing: number; library: number; config: Array<{ label: string; value: string }> }
/** n: the index i18nElement(n) reveals */
export interface I18nUse { n: number; label: string }
/** kind: "missing" or "fell back to <locale>" */
export interface I18nMissingRow { key: string; ns: string; locale: string; kind: string; count: number }
export interface I18nMissingAnswer { recording: boolean; rows: I18nMissingRow[]; more: number; moreCapped: boolean }
/** n: the index validationElement(n) reveals */
export interface ValidationFieldRow { n: number; property: string; element: string; trigger: string; rules: string }
/** sequence counts from 1; when: the rule has a condition */
export interface ValidationRuleRow { property: string; rule: string; sequence: number; tag: string; when: boolean }
/** value: the preview of what the property holds now; missing where only a getter of the app could tell, and with an older hook */
export interface ValidationErrorRow { property: string; message: string; rule: string; value?: string }
/** id: componentId and property; validated: there is a result, valid or not; fieldCount counts every field, fields lists the first of the read's 500 */
export interface ValidationControllerRow { id: string; componentId: string; component: string; property: string; trigger: string; renderers: string[]; fieldCount: number; fields: ValidationFieldRow[]; objects: Array<{ name: string; rules: number }>; rules: ValidationRuleRow[]; errors: ValidationErrorRow[]; validated: boolean }
/** A v2 field with & validate that no listed controller has registered */
export interface ValidationOrphanRow { n: number; element: string; component: string }
/** controllers: the first 200, more counts the rest */
export interface ValidationSnapshot { version: 1 | 2; controllers: ValidationControllerRow[]; more: number; orphans: ValidationOrphanRow[] }
export interface PluginResult { id: string; label: string; order: number; builtIn: boolean; version?: string; content?: PluginContent | null; error?: string; slowMs?: number }
export type PluginActionResult = { ok: true } | { error: string };
export interface PropertyChangeRecord {
  componentKey: string;
  propertyName: string;
  propertyType: 'bindable' | 'property';
  oldValue: unknown;
  newValue: unknown;
  /** The row type of the new value (row-read rules); absent from older hooks */
  newType?: string;
  timestamp: number;
}

export interface PropertySnapshot {
  componentKey: string;
  bindables: Array<{ name: string; value: unknown; type: string }>;
  properties: Array<{ name: string; value: unknown; type: string }>;
  timestamp: number;
}

export interface LifecycleHookInfo {
  name: string;
  implemented: boolean;
  isAsync: boolean;
  router?: boolean;
  /** Aurelia 2 `@lifecycleHooks` classes that run this hook for the component; index is the entry's place in `controller.lifecycleHooks[name]` */
  classes?: Array<{ name: string; index: number }>;
}

export interface LifecycleHooksSnapshot {
  version: 1 | 2;
  hooks: LifecycleHookInfo[];
}

export interface ComputedPropertyInfo {
  name: string;
  /** Absent on rows whose getter did not run */
  value?: unknown;
  type?: string;
  hasGetter: boolean;
  hasSetter: boolean;
  /** The value of an accessor that was read, as a property row; without a setter it cannot be edited */
  row?: Property;
  /** A setter accessor Aurelia does not run on its own: its getter runs only on request */
  pending?: boolean;
  reading?: boolean;
  watchable?: boolean;
  watchReason?: Property['watchReason'];
  /** Depth-0 rows: 'none' when no binding or watcher reads the property, 'dirty' when Aurelia polls its getter */
  observe?: 'none' | 'dirty' | 'unread';
  watch?: PropertyWatch | null;
  watchPending?: boolean;
  watchError?: string | null;
}

export interface DependencyInfo {
  name: string;
  key: string;
  type: 'service' | 'token' | 'interface' | 'unknown';
}

export interface DISnapshot {
  dependencies: DependencyInfo[];
  containerDepth: number;
  unavailableReason?: DIUnavailableReason;
}

export interface ContainerInfo {
  id: number;
  depth: number;
  isRoot: boolean;
  registrationCount: number;
  ownerName?: string;
  /** Instance id of the component that owns this ancestor container */
  ownerId?: string;
}

export interface EnhancedDependencyInfo {
  name: string;
  registrationName?: string;
  key: string;
  type: 'service' | 'token' | 'interface' | 'unknown';
  containerDepth: number;
  containerInfo: ContainerInfo | null;
  resolvedValue?: unknown;
  resolvedType?: string;
  instanceName?: string;
  instancePreview?: Record<string, unknown>;
  /** Nearest container with an own registration of the key */
  answeredBy?: DependencyOwner & { lifetime: ServiceLifetime };
  /** Farther containers that register the key too */
  shadowed?: DependencyOwner[];
  /** What a resolver key does, or why nothing answers it */
  resolverText?: string;
}

export interface DependencyOwner {
  ownerName?: string;
  ownerId?: string;
  isRoot: boolean;
}

export interface ContainerHierarchy {
  current: ContainerInfo;
  ancestors: ContainerInfo[];
}

export interface AvailableService {
  name: string;
  key: string;
  type: 'service' | 'token' | 'interface' | 'resource' | 'unknown';
  isFromAncestor: boolean;
  lifetime?: ServiceLifetime;
  origin?: ServiceOrigin;
  instantiated?: boolean | null;
  minified?: true;
}

/** A view-model field holding an instance a container on the component's chain already holds: how resolve() injections show */
export interface HeldService extends DependencyOwner {
  field: string;
  /** The holding container's keys for the instance, aliases included */
  keys: string[];
  lifetime: ServiceLifetime;
}

export interface EnhancedDISnapshot {
  version: 1 | 2;
  dependencies: EnhancedDependencyInfo[];
  held?: HeldService[];
  containerHierarchy: ContainerHierarchy | null;
  availableServices: AvailableService[];
  unavailableReason?: DIUnavailableReason;
}

export interface RouteParamInfo {
  name: string;
  value: string;
}

export interface RouteSnapshot {
  currentRoute: string | null;
  params: RouteParamInfo[];
  queryParams: RouteParamInfo[];
  navigationId: string | null;
  isNavigating: boolean;
}

export interface SlotInfo {
  name: string;
  hasContent: boolean;
  nodeCount: number;
}

/** One Aurelia 2 `@watch`; `expression` is "function" for a getter function, `callback` the member name or the function's name */
export interface WatchInfo {
  expression: string;
  callback: string | null;
  /** The callback is a member name, opened by name; else by its index in the watch list */
  callbackIsMember: boolean;
}

/** null: the field does not exist for this kind or Aurelia version */
export interface DefinitionInfo {
  name: string;
  aliases: string[] | null;
  containerless: boolean | null;
  shadow: 'open' | 'closed' | 'none' | null;
  hasSlots: boolean | null;
  capture: boolean | null;
  dependencies: string[] | null;
  watches: WatchInfo[] | null;
  /** False when the hook cannot reach the component class, so Open in Sources has nothing to open; always false on Aurelia 1 */
  hasType: boolean;
  /** The view-model class name as the page has it (minified in minified builds) */
  className: string | null;
  /** Aurelia.hydrate() apps only: the element took over the server HTML, or was created in the browser after hydration */
  ssr?: 'adopted' | 'client';
}

export interface SlotSnapshot {
  slots: SlotInfo[];
  hasDefaultSlot: boolean;
}

// Template Debugger Types
export type BindingModeName = 'oneTime' | 'toView' | 'fromView' | 'twoWay';

/** A template binding of the containing component whose target is the selected element; `id` when it is a row of the component's own Template list */
export interface ElementBinding {
  id?: string;
  type: TemplateBinding['type'];
  expression: string;
  target: string;
  mode?: BindingModeName;
  /** The custom attribute on the element that the binding sets */
  attr?: string;
}

export interface TemplateBinding {
  id: string;
  type: 'property' | 'attribute' | 'interpolation' | 'listener' | 'ref' | 'let';
  expression: string;
  target: string;
  value: unknown;
  valueType: string;
  mode?: BindingModeName;
  /** The target is a component's property, not an element */
  toComponent?: true;
  /** A listener that calls a view-model method: its name, for Open in Sources */
  member?: string;
  isBound: boolean;
}

/** One hop of a data flow chain; `componentId` is null for an element target */
export interface DataFlowHop {
  componentId: string | null;
  componentName: string;
  /** The source property upstream, the target property downstream; empty when the source is not a plain property */
  property: string;
  expression: string;
  mode: BindingModeName;
  /** Upstream only: the binding as written, e.g. `value.two-way="counter"` */
  binding?: string;
  /** Upstream repeat or `with` hops: which item supplied the name, e.g. `item 2 of 4` */
  note?: string;
  /** Upstream repeat hops over an Array: the zero-based index of that item */
  index?: number;
  /** Downstream elements only: `#<id>` or the first class, to tell equal tags apart */
  mark?: string;
  /** Downstream components only: what reacts to the property there */
  listeners: string[];
  /** Downstream: a template controller; the hops after it with a greater depth sit in its views */
  controller?: boolean;
  /** Downstream: how many template-controller views this hop sits in */
  depth?: number;
  /** Downstream: views past the read cap, shown as "and <n> more" instead of a hop */
  more?: number;
}

export interface DataFlowListener {
  kind: 'changed' | 'property-changed' | 'watch' | 'getter';
  label: string;
  /** The method or getter to open in Sources */
  member: string;
}

export interface DataFlowChain {
  property: string;
  bindable: boolean;
  mode: BindingModeName | null;
  expression: string | null;
  from: DataFlowHop[];
  reacts: DataFlowListener[];
  to: DataFlowHop[];
  /** Upstream hops beyond the first 8 */
  more?: number;
  /** A getter of the component; reads: the own properties it reads (empty when Aurelia polls it) */
  getter?: true;
  reads?: string[];
  /** As on property rows: no subscriber, or a polled getter */
  observe?: 'none' | 'dirty' | 'unread';
}

export type ScopeFrameKind = 'component' | 'repeat' | 'with' | 'context';

export interface ScopeFrame {
  kind: ScopeFrameKind;
  label: string;
  componentId?: string;
  boundary: boolean;
  beyondBoundary: boolean;
  rows: Property[];
  /** Row names a nearer frame also has: bindings read the nearer one */
  hidden: string[];
}

export interface ScopeChain {
  /** Nearest first */
  frames: ScopeFrame[];
}

export type ScopeChainTarget = { componentId: string } | { nodeId: string };

export interface DataFlowSnapshot {
  chains: DataFlowChain[];
  v1Note?: true;
}

export interface RepeatItem {
  index: number;
  value: unknown;
}

export interface TemplateControllerInfo {
  id: string;
  type: 'if' | 'else' | 'repeat' | 'with' | 'switch' | 'case' | 'au-slot' | 'portal' | 'other';
  name: string;
  expression?: string;
  isActive: boolean;
  condition?: unknown;
  items?: RepeatItem[];
  itemCount?: number;
  localVariable?: string;
  cachedViews?: number;
}

export interface TemplateSnapshot {
  bindings: TemplateBinding[];
  controllers: TemplateControllerInfo[];
}

// main-world-early-hook
export type HookEventKind =
  | 'app-started' | 'app-stopped'
  | 'tree-changed'
  | 'property-changed'
  | 'timeline'
  | 'timeline-config'
  | 'navigation'
  | 'store-action'
  | 'message-logged'
  | 'picked'
  | 'picker-cancelled'
  | 'picker-hover'
  | 'update-counts'
  | 'error'
  | 'plugins-changed'
  | 'activations-pending'
  | 'activation-settled'
  | 'watch-stopped'
  | 'inspect-request'
  | 'agents-wanted'
  | 'agents-reload'
  | 'agents-recorded'
  | 'agents-leak-next'
  | 'agents-leak-finish'
  | 'agents-ask';

export interface HookEvent<T = unknown> { kind: HookEventKind; seq: number; t: number; payload: T }

export interface PreHookApp { aurelia: unknown; host: Element | null; startedAt: number; stopped?: boolean }

export interface ReduxConnectionRecord {
  name: string | undefined;
  initialState?: unknown;
  listeners: Array<(message: unknown) => void>;
  real?: unknown;
}

export interface PreHook {
  __au_devtools_prehook__: 1;
  apps: PreHookApp[];
  buffer: HookEvent[];
  dropped: number;
  version: 1 | 2 | null;
  emit(kind: HookEventKind, payload: unknown): void;
  redux: { connections: ReduxConnectionRecord[]; shim: unknown };
  /** Real callback and call stack of every EventAggregator subscription since page start. */
  subscriptions: WeakMap<Function, { callback: unknown; stack?: string; once?: true }>;
  pageLoad?: PageLoad;
}

export interface PageLoad { requestedUrl: string; finalUrl: string; t: number }

export interface AppSummary { version: 1 | 2; host: string; startedAt: number; rootId?: string; router?: boolean; stores?: string[]; plugins?: string[]; hydrated?: true }

/** A hyphenated tag in a component's own template that nothing registered */
export interface UnknownElement { tag: string; componentId: string; componentName: string; count: number }

export type DIUnavailableReason = 'build';

// aurelia-panel-shell

export interface HookCallError {
  error: string;
}

export function isHookCallError(value: unknown): value is HookCallError {
  return typeof value === 'object' && value !== null && typeof (value as HookCallError).error === 'string';
}

export interface OpenPanelMessage {
  type: 'au-devtools:open-panel';
  tabId: number;
  componentId?: string;
  /** The frame the component lives in, null for the top frame; absent keeps the panel's frame */
  frameUrl?: string | null;
}

export interface InspectRequestPayload { componentId: string }

// iframe-apps
export type FrameSurface = 'panel' | 'sidebar' | 'sources';

/** url null: the top frame */
export interface InspectedFrame {
  url: string | null;
  label: string;
  title: string;
  apps: number;
  version: 1 | 2 | null;
  inspectable: boolean;
}

export interface FrameSelectMessage {
  type: 'au-devtools:frame';
  tabId: number;
  frameURL: string | null;
  surface: FrameSurface;
  /** Further frames the surface reads (the panel's top frame and expanded frame rows); they get the hook, streaming and the settings too */
  reads?: Array<string | null>;
}

export const PANEL_VISIBILITY_EVENT = 'au-devtools:visibility' as const;

// Panel and Elements pane window -> devtools page: each selection
export const SELECTION_REPORT_EVENT = 'au-devtools:selection' as const;
export interface SelectionReport { componentId: string; frameUrl: string | null }
// Devtools page -> Sources pane window: the last selection, kept on the window for a pane that is still starting
export const LAST_SELECTION_KEY = '__auDevtoolsLastSelection' as const;
export const LAST_SELECTION_EVENT = 'au-devtools:last-selection' as const;

// Devtools page -> panel window: the request stays on the window, so a panel that is still starting reads it when it attaches
export const OPEN_REQUEST_KEY = '__auDevtoolsOpenRequest' as const;
export const OPEN_REQUEST_EVENT = 'au-devtools:open-request' as const;

// DevTools lifetime: devtools page -> background (port) -> contentscript -> page
export const DEVTOOLS_PAGE_PORT_PREFIX = 'au-devtools-page:' as const;
export interface DevtoolsClosedMessage { type: 'au-devtools:devtools-closed' }
export interface ContentToPageMessage { source: 'aurelia-devtools-content'; type: 'devtools-closed' }

export type PanelVisibilityDetail = { visible: boolean };

// controller-component-tree
export interface ComponentNode {
  componentId: string;
  name: string;
  kind: 'custom-element' | 'custom-attribute' | 'template-controller' | 'synthetic';
  containerless: boolean;
  inShadowRoot: boolean;
  appIndex: number;
  children: ComponentNode[];
  /** Start of a tracked activation pending at least 500 ms */
  pendingSince?: number;
  /** Activating, but started before tracking began */
  pending?: true;
  /** The rendered branch of a promise template controller */
  branch?: 'pending' | 'resolved' | 'rejected';
  /** Aurelia 2 if and switch: the bound expression, at most 200 characters */
  condition?: string;
  /** Kept by a template controller in a hidden, cached view (tree read with the cached option); 'else' when an Aurelia 2 if keeps it in its else view */
  inactive?: true | 'else';
  /** The tag the template wrote when it is not `name` (Aurelia 1 require as, Aurelia 2 aliases) */
  tag?: string;
  /** Custom attributes: the tag of the element they stand on */
  hostTag?: string;
  /** Its branch is forced from the inspector */
  forced?: true;
  /** An open dialog shows it, outside the app's host */
  dialog?: true;
}

export interface ComponentTreeSnapshot { version: 1 | 2; apps: ComponentNode[]; generatedAt: number }

export interface HookBatchMessage { source: 'aurelia-devtools-hook'; v: 1; events: HookEvent[]; dropped: number }

export interface RuntimeHookBatch { type: 'au-devtools:events'; batch: HookBatchMessage }

export interface TreeChangedPayload { added: string[]; removed: string[] }

export type PropertyChangedPayload = Omit<PropertyChangeRecord, 'componentKey'> & { componentId: string };

export type SetPropertyResult = { ok: true } | HookCallError;

// console-references
export type ConsoleSlots = Array<string | null>;
/** A Map entry or Set item: its position for messages and the debug id of the row that holds its original key */
export interface EntrySegment {
  entry: number;
  id: number;
}
export type ConsolePathSegment = string | number | EntrySegment;
export type ConsoleLogTarget =
  | { kind: 'component'; componentId: string }
  | { kind: 'context'; componentId: string }
  | { kind: 'service'; containerId: string; name: string }
  | { kind: 'store'; name: string; index?: number }
  | { kind: 'listener'; appIndex: number; group: MessagingGroup; name: string; index: number; containerId?: string }
  | { kind: 'message'; seq: number };
export type ConsoleLogResult = { ok: true; found: boolean } | HookCallError;

// property-watch-and-break
export interface PropertyWatchState { log: boolean; break: boolean }
/** The last write of a watched value, as text; bound: through a binding */
export interface LastWrite { from: string; to: string; fn: string | null; bound?: true; site: SourceSite }
/** The watch as a row shows it; last: only while the line of the last write is known */
export interface PropertyWatch extends PropertyWatchState { last?: LastWrite }
/** setBy: another row of the same value switched its one watch on, so the watch belongs to that component or service */
export type SetPropertyWatchResult = (PropertyWatchState & { setBy?: { id: string; path: string[] } }) | HookCallError;
// Panel and Elements pane -> devtools page: a watch the page accepted; both off ends it
export interface PropertyWatchReport {
  type: 'au-devtools:property-watch';
  tabId: number;
  frameURL: string | null;
  /** or service#<container>#<name> */
  componentId: string;
  path: string | string[];
  state: PropertyWatchState;
}
// Devtools page -> panel and pane windows: a watch is on again after a reload
export const WATCH_RESTORED_EVENT = 'au-devtools:watch-restored' as const;

// overlay-highlight-and-reveal
export interface HighlightRequest { componentId: string | null }
/** `shift` is absent from a hook of an earlier version */
export interface PickedPayload { componentId: string; shift?: boolean }
export interface PickerHoverPayload { componentId: string | null }
export type SourceNavResult = boolean | HookCallError;

// app-timeline-tab
export const TIMELINE_LAYERS = ['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins'] as const;
export type TimelineLayer = (typeof TIMELINE_LAYERS)[number];
/** The panel makes the rows of a store itself; the hook knows no such layer */
export type PanelTimelineLayer = TimelineLayer | 'store';
export type PanelTimelineRow = TimelineRow<PanelTimelineLayer>;
export interface TimelineRow<Layer = TimelineLayer> {
  id: string; layer: Layer; t: number; duration?: number;
  title: string;
  componentId?: string; componentName?: string; causes?: string[];
  payload?: unknown;
  seq: number;
  detail?: Record<string, string | number | boolean | null>;
  stack?: string; site?: SourceSite;
  /** Warnings: how often the same text was printed. */
  count?: number;
  cause?: UpdateCause;
}

// errors
export type ErrorSource = 'error' | 'promise' | 'lifecycle' | 'navigation';
export interface ErrorEntry {
  id: number; t: number; message: string; source: ErrorSource;
  code?: string; stack?: string; site?: SourceSite; docsUrl?: string;
  componentId?: string; componentName?: string; causes?: string[];
  /** The path a failed navigation was going to */
  route?: string;
}
/** agent: an agent began this recording, so its stop may end it */
export interface TimelineConfig { recording: boolean; layers: TimelineLayer[]; bufferSize: number; agent?: boolean }
/** Saved rules the hook applies before a Timeline row or a message enters its buffer; exact, case-sensitive. The panel applies those for store rows */
export type ExcludeRule = { on: 'event'; layer: PanelTimelineLayer; title: string } | { on: 'component'; name: string } | { on: 'message'; name: string };
/** Set by "Reload and record" before the hook installs on the reloaded page. */
export const RECORD_ON_START_KEY = '__AURELIA_DEVTOOLS_RECORD_ON_START__' as const;
export type RecordOnStart = Partial<Pick<TimelineConfig, 'layers' | 'bufferSize'>> & { profile?: boolean; /** The recording is an agent's */ agent?: true };
/** timeOrigin identifies the document: rows are numbered from 1 again in a new one */
export interface TimelineSnapshot { rows: TimelineRow[]; dropped: number; config: TimelineConfig; timeOrigin: number }

// performance-track
export interface PerformanceTrackConfig { enabled: boolean; version: 1 | 2 | null }

// router-tab
export interface RouteNodeInfo {
  id: string;
  componentId?: string;
  path: string; finalPath: string; component: string | null;
  params: Record<string, string>; queryParams: Record<string, string>;
  data: unknown; title: string | null; active: boolean; children: RouteNodeInfo[];
  config: RouteConfigInfo; lazy: boolean; hooks: RouteHookInfo[] | null; configError?: string; hooksError?: string;
}
/** Which route a path would match, from the router's recognizer; `route` is null when nothing matches. */
export interface RouteTestResult {
  route: string | null;
  params: Record<string, string>;
  query: Record<string, string>;
  redirectTo?: string;
  fallback?: string;
  /** Why this child level could not check its path. */
  error?: string;
  /** The open child route's answer for the rest of the path. */
  child?: RouteTestResult;
  /** The rest of the path that no router could check. */
  rest?: string;
}

export interface RouterSnapshot {
  status: 'ok' | 'no-router' | 'unsupported';
  /** 1 for an aurelia-router (Aurelia 1) snapshot: hooks and sources only for the root and the active route. */
  version?: 1;
  current: { path: string; url: string; title: string | null } | null;
  tree: RouteNodeInfo | null;
  isNavigating: boolean;
}
// router-route-details
export interface RouteConfigInfo { viewport: string; transitionPlan: string; caseSensitive: boolean; nav: boolean; id?: string; redirectTo?: string; fallback?: string }
export type RouteHookName =
  | 'canLoad' | 'loading' | 'loaded' | 'canUnload' | 'unloading'
  | 'canActivate' | 'activate' | 'canDeactivate' | 'deactivate'
  | 'authorize' | 'preActivate' | 'preRender' | 'postRender';
export interface RouteHookInfo { name: RouteHookName; owner: string; source: 'component' | 'lifecycle' | 'pipeline' }
export type RouteSourceTarget = number | 'fallback';
export interface RouterNavigationEvent { channel: string; id: number | null; instructions: string; trigger: string | null; error?: string; redirectedFrom?: string; /** Cancel events of @aurelia/router: its own text, see cancelText */ reason?: string; /** Aurelia 1, cancelled or redirected: the only guard that can have done it, "canActivate of InvoiceList" or "canDeactivate of Home" */ guard?: string }

// services-tab
export type ServiceLifetime = 'singleton' | 'transient' | 'instance' | 'callback' | 'alias' | 'array' | 'unknown';
export type ServiceOrigin = 'app' | 'framework' | 'resource';
export type ServiceKeyKind = 'interface' | 'class' | 'string' | 'other';
export interface ServiceContainerInfo {
  containerId: string; label: string; componentId: string | null; parentId: string | null;
  /** Own registration names per listed origin, as listRegistrations names them; resource rows are left out */
  ownNames: Record<Exclude<ServiceOrigin, 'resource'>, string[]>;
}
export interface ServiceRegistration {
  name: string; keyKind: ServiceKeyKind;
  lifetime: ServiceLifetime; origin: ServiceOrigin; instantiated: boolean | null;
  aliasOf?: string; count?: number;
  minified?: true;
  /** Registered as a literal object, array or primitive: no class to open */
  noClass?: true;
}
export interface ContainerLookup { containerId: string; own: boolean; fromRoot?: boolean }
/** A component that declares a registration's key or holds its instance in an own field */
export interface RegistrationConsumer { componentId: string; name: string; how: 'declared' | 'field'; field?: string }

// resources-tab
export type ResourceKind = 'element' | 'attribute' | 'value-converter' | 'binding-behavior';
/** containerId is the Services container id (Aurelia 2 only); rendered counts rendered elements and attributes, and the binding uses of converters and behaviors */
export interface ResourceRow {
  key: string; kind: ResourceKind; name: string; aliases: string[];
  templateController?: true; framework: boolean; className: string | null;
  containerId?: string; containerLabel: string;
  localTo?: { componentId: string; name: string };
  rendered?: number;
}
export interface ResourceList { rows: ResourceRow[]; version: 1 | 2 }
/** The rendered components whose templates use a resource, in tree order, at most 200; more counts the rest */
/** components: one row per name with the id of its first instance; the first 200, more counts the rest; the outer instances counts every component */
export interface ResourceUsage { key: string; components: Array<{ componentId: string; name: string; count: number; instances: number }>; total: number; instances: number; more: number }
/** One binding (Aurelia 2) or component and expression (Aurelia 1, no target) that called a value converter while the Timeline recorded */
export interface ConverterCall { componentId?: string; componentName?: string; expression: string; target?: string; mode: 'toView' | 'fromView'; count: number }
export interface ConverterCalls { recording: boolean; calls: ConverterCall[]; more: number }
/** The value converter call the page is paused in */
export type PausedConverter = ConverterCall & { name: string };

// state-store-tab
export interface StoreInfo { name: string; source: 'state' | 'store-v1' | 'redux-shim' }
// state is left out (stateOmitted: true) when it is too large to push or snapshot; read it with getStoreState
// prev is the record whose state the action started from, changes the number of state paths it changed
/** Who made a Store action or published message when the extension itself did: its Dispatch or Publish */
export type RecordOrigin = 'store-tab' | 'messaging-tab' | 'agent';
/** stack: the dispatching code's frames, kept while Record where actions and messages come from is on */
export interface StoreActionRecord { store: string; index: number; t: number; action: unknown; state?: unknown; stateOmitted?: true; stateDropped?: true; tooLarge?: true; prev?: number; changes?: number; stack?: string; origin?: RecordOrigin; cause?: UpdateCause; /** The pinned path's value after this action; null when the state was dropped before the pin was set */ pinned?: string | null }
export interface StoreSnapshot {
  status: 'ok' | 'none'; stores: StoreInfo[]; state: unknown; actions: StoreActionRecord[];
  store?: string;
  currentIndex: number;
  timeTravel: boolean;
  /** Actions are not recorded now */
  paused?: true;
  /** The state path pinned in the log */
  pin?: Array<string | number>;
  /** aurelia-store only: the registered action names, for Dispatch */
  actionNames?: string[];
}
export type StoreCommandResult = { ok: true } | HookCallError;

// update-highlighting
/** The event, publish or navigation whose task made a row or a binding write; parent: the cause it ran inside; rowId: its Timeline row, absent when no recording kept it; event: the event and its handler, "click → save()", and the component whose template holds it, on the cause of an update, a store action or a message */
export interface UpdateCause { rowId?: string; label: string; parent?: string; event?: string; componentId?: string; componentName?: string }
/** t: of the first write its cause made. value and previous: one-line previews (at most 60 characters) of what the binding wrote and wrote before */
export interface RecentUpdate { t: number; target: string; expression: string; cause?: UpdateCause; value?: string; previous?: string }
export interface RecentUpdatesResult { updates: RecentUpdate[] }
export interface UpdateCountsPayload { counts: Record<string, number>; last?: Record<string, Omit<RecentUpdate, 't'>> }

// pending-activations
export interface ActivationsPendingPayload { items: { componentId: string; since: number }[] }
export interface ActivationSettledPayload { componentId: string; after: number }
/** A nested watch stopped because `segment`, a parent on its path, was replaced */
export interface WatchStoppedPayload { componentId: string; path: string[]; segment: string }
/** since is null when the activation began before tracking */
export interface PendingActivation { since: number | null; waitingFor?: { componentId: string; name: string } }
export interface UpdateHighlightStatus { enabled: boolean; status: 'ok' | 'pending' | 'unsupported' }
export interface UpdateFlash { componentId: string; name: string; count: number; className: string; rect: { x: number; y: number; width: number; height: number } }

// message-bus-tab
// published and lastT count publishes since the Messaging log started recording
export interface MessagingName { name: string; count: number; published?: number; lastT?: number }
export interface MessagingChannel extends MessagingName { framework: boolean; opaque: boolean }
// null: the instance is absent (nothing resolved IEventAggregator / no signal binding yet)
export type MessagingPart<T> = T[] | null | 'unavailable' | HookCallError;
export interface MessagingApp {
  appIndex: number;
  version: 1 | 2;
  channels: MessagingPart<MessagingChannel>;
  types: MessagingPart<MessagingName>;
  signals: MessagingPart<MessagingName>;
  /** Event aggregators that already exist in component containers; absent when there are none */
  aggregators?: MessagingAggregator[];
}
export interface MessagingAggregator {
  containerId: string;
  owner: string;
  channels: MessagingPart<MessagingChannel>;
  types: MessagingPart<MessagingName>;
}
export interface MessagingSnapshot { apps: MessagingApp[] }
export type MessagingGroup = 'channel' | 'type' | 'signal';
export interface MessagingListener {
  label: string;
  bound?: true;
  kind?: 'text' | 'interp' | 'vc' | 'flush';
  ownerId?: string;
  ownerName?: string;
  /** Where it subscribed, as file:line; only for subscriptions made while the hook was attached. */
  site?: string;
  /** The subscribe site itself, for Open in Sources */
  src?: SourceSite;
  once?: true;
  /** Why Open in Sources cannot show this subscriber. */
  sourceless?: string;
}
export interface SourceSite { url: string; line: number; column: number }
export interface MessageLogEntry {
  seq: number;
  t: number;
  appIndex: number;
  name: string;
  group: 'channel' | 'type';
  framework: boolean;
  preview: string;
  payload: unknown;
  delivered: MessagingListener[];
  /** Published on the event aggregator of this component container, whose component is owner */
  containerId?: string;
  owner?: string;
  /** Published on an event aggregator outside every app and component container */
  unregistered?: true;
  stack?: string;
  origin?: RecordOrigin;
  cause?: UpdateCause;
  /** Recorded for an agent while the user's own log was off, so the panel does not get it */
  agent?: true;
}
export interface MessageLogConfig { recording: boolean }
export interface MessageLogSnapshot { entries: MessageLogEntry[]; recording: boolean; dropped: number }
export interface MessagingListeners { opaque: boolean; rows: MessagingListener[] }
export type DispatchSignalResult = { ok: true } | HookCallError;

// profiler-tab

export type WaterfallKind = 'navigation' | 'activate' | 'deactivate' | 'hook' | 'router-hook' | 'compile' | 'render' | 'request' | 'update';
export interface RequestInfo { method: string; url: string; status?: number; failed?: true; by?: { spanId: number; how: 'in' | 'probably' }; via: 'fetch' | 'xhr' | 'http-client'; timing?: RequestTiming | 'hidden'; endsAt: 'response-end' | 'headers'; /** Body read: call to settle */ read?: { start: number; end: number } }
export interface RequestTiming { connect: number; waitingForServer: number; download: number }
// waiting: ms between the call returning a promise and the promise settling, the tail of start..end
/** One binding of an update span: its expression text, its target when known, how often and how long it updated. */
export interface BindingStat { expression: string; target?: string; count: number; time: number }
export interface WaterfallSpan { id: number; parent: number | null; kind: WaterfallKind; label: string; componentId?: string; name?: string; start: number; end: number; waiting?: number; count?: number; request?: RequestInfo; error?: string; /** Update time of the component's own bindings that ran inside this span */ ownUpdates?: number; /** Update spans: the longest bindings first, at most 10 */ bindings?: BindingStat[]; /** Update spans: bindings left out of `bindings` */ moreBindings?: number }
export interface Activity { index: number; start: number; end: number; /** The end the hook gave, when rows go on after it: they only wait */ lastEvent?: number; trigger: { kind: 'navigation' | 'event' | 'activation' | 'updates'; text: string }; spans: WaterfallSpan[]; cut?: true; frames?: LongFrame[]; /** The handled DOM events in order, at most 100 */ events?: HandledEvent[]; cause?: UpdateCause }
export interface ProfileSnapshotV3 { version: 3; timeOrigin: number; startedAt: number; stoppedAt: number; truncated: false | 'activities' | 'spans'; activities: Activity[]; otherRequests: WaterfallSpan[]; interactions?: SlowInteraction[] }
/** "click → increment()", just before the handler ran */
export interface HandledEvent { start: number; text: string }
/** The longest script of the animation frame that handled a slow interaction; `charPosition` is an offset into the script at `url`. */
export interface InteractionScript { name: string; url: string; charPosition: number; duration: number; /** Missing in older saved profiles */ start?: number }
/** A long animation frame that overlaps an activity, with its longest script when Chrome names one. */
export interface LongFrame { start: number; duration: number; blocking: number; script?: InteractionScript }
/** One interaction of 200 ms or more (Event Timing), in the profile clock. */
export interface SlowInteraction { type: string; target: string; componentId?: string; componentName?: string; start: number; duration: number; inputDelay: number; processing: number; presentation: number; script?: InteractionScript }
export interface SavedProfile { format: 'aurelia-devtools-profile'; version: 1; savedAt: string; page: { url: string; aureliaVersion: 1 | 2 | null }; profile: ProfileSnapshotV3 }
export interface SavedTimeline { format: 'aurelia-devtools-timeline'; version: 1; savedAt: string; page: SavedProfile['page']; dropped: number; rows: PanelTimelineRow[] }
export interface ProfilingStatus { recording: boolean; activities: number; spans: number; truncated: false | 'activities' | 'spans' }

// creation-sampling

export type CreationKind = 'component' | 'view' | 'binding' | 'subscription';
/** One distinct creation stack (outermost frame last, as V8 prints it) and how many sampled creations had it */
export interface CreationStack { kind: CreationKind; stack: string; count: number }
export interface CreationRecording { on: boolean; rate: number; totals: Record<CreationKind, number>; sampled: number; stacks: CreationStack[]; capped: boolean; unavailable: CreationKind[] }

// memory-counts

export type PageMemory = { state: 'not-isolated' } | { state: 'measuring' } | { state: 'measured'; bytes: number } | { state: 'failed'; error: string };
/** One `getEventListeners()` result entry; the eval string passes them for window and document. */
export interface PageListener { listener: unknown; useCapture: boolean; type?: string }
export type PageListeners = Record<string, PageListener[]>;
/** Exact counts of one Memory snapshot; null where the page cannot be counted (Aurelia 1 components, listeners without the Command Line API). */
export interface MemoryCounts {
  takenAt: number;
  components: number | null;
  /** Custom elements on the page by name */
  componentNames?: Record<string, number> | null;
  views: number | null;
  bindings: number | null;
  messageSubscribers: number | null;
  signalSubscribers: number | null;
  domNodes: number;
  listeners: number | null;
  pageMemory: PageMemory;
}

// leak-check

export type LeakStep = 'off' | 'first-trip' | 'second-trip';
/** agent: an agent runs the check */
export interface LeakCheckStatus { step: LeakStep; agent?: true }
/** Why a removed component is still in memory; hook is the wrapped lifecycle hook that added the item, when there was one. */
export type LeakReason =
  | { kind: 'listener'; target: 'window' | 'document'; type: string; hook?: string }
  | { kind: 'message'; channel: string; hook?: string }
  | { kind: 'interval'; hook?: string }
  | { kind: 'signal'; name: string; hook?: string }
  | { kind: 'selected' }
  | { kind: 'bindings'; count: number }
  | { kind: 'path'; path: string };
/** className is the view-model class, for the Memory panel's Class filter */
export interface LeakedComponent { name: string; className?: string; count: number; removedSecondsAgo: number; reasons: LeakReason[] }
export interface LeakReport { gc: 'full' | 'none'; leaked: LeakedComponent[]; kept: Array<{ name: string; count: number }>; before: MemoryCounts | null; after: MemoryCounts | null }

/** What happened to an Open in editor request; refused and no-answer leave the file closed. */
export type EditorOpenOutcome = { kind: 'opened'; product: string | null } | { kind: 'no-file-service'; product: string | null } | { kind: 'refused'; product: string | null; status: number } | { kind: 'no-answer'; others: Array<{ port: number; product: string }> };
