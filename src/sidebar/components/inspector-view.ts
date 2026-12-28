import { TROUBLESHOOTING_URL } from './state-notice';
import { bindable, INode, queueTask, resolve } from 'aurelia';
import { tasksSettled } from '@aurelia/runtime';
import { IDebugHost } from '../di';
import { IHighlightService } from '../highlight-service';
import { IAnnouncer } from '../announcer';
import { HAND_OVER_MS, IEditorOpener } from '../editor-opener';
import { countWatched, focusLeavesMenu, heldRows, isLogShortcut, keepProperties, menuButtonKeydown, menuKeydown } from './property-list';
import type { EditorFileChoice } from '../editor-open';
import type { LocatedFile } from '../source-locator';
import { withinTimeout, type MemberName, type SidebarDebugHost } from '../sidebar-debug-host';
import { formatNumber } from '../../shared/notation';
import { siteText } from '../../shared/stack';
import { stringifyHidden } from '../../shared/hide-secrets';
import type { DependencyOwner, ElementBinding, EnhancedDependencyInfo, PluginActionResult, PluginInfo, PluginResult, UpdateCause } from '../../shared/types';
import { BINDING_TYPE_LABELS, formatExpandedValue, formatPath, formatTimestamp, updateCount, updateLine, type UpdateLine, propertyMatches, serializeProperties } from '../format';
import { writtenBinding } from '../../shared/written-binding';
import { matchesText } from '../text-match';
import { FlowChains, fromViewOnly, NOT_BOUND, type FlowStep } from '../../shared/flow-chains';
import { explainText, isCodeField, markClass, METHOD_READS, modeTitle, observeTitle } from '../../shared/observe-text';
import { PREF_SECTIONS, readHidePattern, readPref, starKeyOf, writePref } from '../preferences';
import {
  ComputedPropertyInfo,
  ConsoleLogTarget,
  ConsolePathSegment,
  ContainerInfo,
  DISnapshot,
  EnhancedDISnapshot,
  ErrorEntry,
  ForceInfo,
  ForceResult,
  IControllerInfo,
  LifecycleHooksSnapshot,
  RouteSnapshot,
  SlotInfo,
  SlotSnapshot,
  DefinitionInfo,
  TemplateBinding,
  TemplateControllerInfo,
  TemplateSnapshot,
  Property,
  SetPropertyResult,
  DataFlowSnapshot,
  RecentUpdate,
  type ScopeChain,
  type ScopeChainTarget,
  type ScopeFrame,
  type ActivationSettledPayload,
  type PendingActivation,
  isHookCallError,
} from '../../shared/types';
import { COMPONENT_GONE, couldNot, couldNotOpen, couldNotOpenInEditor, noMatch } from '../../shared/sentences';
import { writeClipboard } from '../clipboard';

export type SelectedNodeType = 'custom-element' | 'custom-attribute';
// shortcut: built-in names plus forceable ones, since the selection carries no template-controller flag; upgrade with a flag from the hook if a custom template controller reads "custom attribute"
const BUILT_IN_TEMPLATE_CONTROLLERS = new Set(['if', 'else', 'repeat', 'with', 'switch', 'case', 'default-case', 'promise', 'pending', 'then', 'catch', 'portal', 'virtual-repeat', 'replaceable']);
export type SectionId =
  | 'bindables'
  | 'properties'
  | 'context'
  | 'controller'
  | 'attributes'
  | 'updates'
  | 'errors'
  | 'lifecycle'
  | 'computed'
  | 'reactivity'
  | 'scope'
  | 'dependencies'
  | 'route'
  | 'slots'
  | 'template'
  | 'definition'
  | 'internals'
  | 'expression';
interface HookClassRow {
  hook: string;
  index: number;
  method: string;
  text: string;
}

export type LoadedSection = 'lifecycle' | 'computed' | 'reactivity' | 'scope' | 'dependencies' | 'route' | 'slots' | 'template' | 'definition';

type NavAction = 'reveal' | 'open' | 'scroll' | 'editor';
// A hook error names the failed action; a plain false gets the likely reason and one next step
const NAV_FAILED: Record<NavAction, string> = {
  reveal: couldNot('reveal the component in Elements'),
  open: couldNot('open the component class in Sources'),
  scroll: couldNot('scroll the component into view'),
  editor: couldNotOpenInEditor('the component class'),
};
const NAV_ERRORS: Record<Exclude<NavAction, 'editor'>, string> = {
  reveal: COMPONENT_GONE,
  open: couldNotOpen('the component class'),
  scroll: 'This component has nothing rendered to scroll to.',
};
const NO_PARENT_NOTICE = 'Its parent is no longer on the page either. Select a component on the page.';
const MAX_CHOICES = 5;
const evaluateErrorText = (error: string): string => (error === 'csp' ? "This page's Content Security Policy blocks Evaluate." : error);

export const PENDING_TICK_MS = 1000;
const RECENT_UPDATES_THROTTLE_MS = 250;

const isEditable = (element: Element | null): boolean =>
  !!element && (element.matches('input, textarea, select') || (element as HTMLElement).isContentEditable || element.closest('[contenteditable="true"], [contenteditable=""]') !== null);
const EXPRESSION_HISTORY_LIMIT = 10;
const COMPLETION_PATTERN = /(?:^|[^\w$.])this\.((?:[\w$]+\.)*)([\w$]*)$/;
const COMPLETION_LIMIT = 50;
const BARE_WORD = /(^|[^\w$.])([\w$]*)$/;
/** The hook sends these as preview text because inspectedWindow.eval cannot return them by value */
const PREVIEW_TYPES = new Set(['bigint', 'symbol', 'number', 'function']);
// The hook's error log keeps 200 as well
const ERROR_CAP = 200;

/** The updates of one cause: "element" is what the event ran on, when the head line names its handler instead */
interface UpdateGroup {
  newest: RecentUpdate;
  time: string;
  cause: UpdateCause | null;
  element: string;
  rows: UpdateLine[];
}

interface ErrorItem {
  entry: ErrorEntry;
  time: string;
}

const DEFAULT_SECTIONS: Record<SectionId, boolean> = {
  bindables: true,
  properties: true,
  context: true,
  controller: false,
  attributes: true,
  updates: false,
  errors: true,
  lifecycle: false,
  computed: true,
  reactivity: false,
  scope: false,
  dependencies: false,
  route: false,
  slots: false,
  template: false,
  definition: false,
  internals: false,
  expression: false,
};

const LOADED_SECTIONS: LoadedSection[] = ['lifecycle', 'computed', 'scope', 'dependencies', 'route', 'slots', 'template', 'definition'];

const BINDING_CONTEXT_KEY = '__binding_context__';
const domPathOf = (info: IControllerInfo | null): string | undefined => (info as { __auDevtoolsDomPath?: string } | null)?.__auDevtoolsDomPath;
// An Elements selection that is not a component reads the chain from the selected node
const scopeTarget = (key: string, info: IControllerInfo | null, nodeSelected = false): ScopeChainTarget => {
  const nodeId = key === BINDING_CONTEXT_KEY || nodeSelected ? domPathOf(info) : undefined;
  return nodeId ? { nodeId } : { componentId: key };
};

const LOADERS: Record<LoadedSection, (host: SidebarDebugHost, key: string, info: IControllerInfo | null, nodeSelected?: boolean) => Promise<unknown>> = {
  lifecycle: (host, key) => host.getLifecycleHooks(key),
  computed: (host, key) => host.getComputedProperties(key),
  reactivity: (host, key) => host.getDataFlow(key),
  scope: (host, key, info, nodeSelected) => host.getScopeChain(scopeTarget(key, info, nodeSelected)),
  dependencies: (host, key) => host.getEnhancedDISnapshot(key),
  route: (host, key) => host.getRouteInfo(key),
  slots: (host, key) => host.getSlotInfo(key),
  template: (host, key) => host.getTemplateSnapshot(key),
  definition: (host, key) => host.getDefinition(key),
};

export interface ScopeFrameView {
  key: number;
  kind: ScopeFrame['kind'];
  label: string;
  tag: string | null;
  tagTitle: string | null;
  canExpand: boolean;
  componentId: string | null;
  canSelect: boolean;
  beyond: boolean;
  dividerBefore: boolean;
  rows: Property[];
  logLabel: string;
}

function scopeFrameView(frame: ScopeFrame, index: number, previous: ScopeFrame | undefined, own: boolean, canSelect: boolean): ScopeFrameView {
  const boundary = frame.kind === 'component' && !own;
  return {
    key: index,
    kind: frame.kind,
    label: frame.label,
    tag: own ? 'this component' : boundary ? 'boundary' : null,
    tagTitle: own ? 'Its values are under Properties' : null,
    canExpand: !own,
    componentId: frame.componentId ?? null,
    canSelect: boundary && canSelect && !!frame.componentId,
    beyond: frame.beyondBoundary,
    dividerBefore: frame.beyondBoundary && !previous?.beyondBoundary,
    logLabel: frame.kind === 'component' ? frame.label.replace(/ view-model$/, '') : 'Scope chain ',
    rows: frame.rows.map((row) => (frame.hidden.includes(row.name) ? { ...row, tag: { text: 'hidden', title: `A nearer scope also has ${row.name}; bindings read that one.` } } : row)),
  };
}

export type MemberSection = 'computed' | 'definition' | 'template';

export interface WatchRow {
  index: number;
  expression: string;
  name: string;
  isMember: boolean;
}

export interface DefinitionRow {
  label: string;
  value: string;
  title: string | null;
}

interface DepFact {
  text: string;
  cls: string;
  /** A " · " follows: another fact or the owner comes after it */
  sep: boolean;
}

type InjectedService = EnhancedDependencyInfo & { field?: string; aka?: string[]; facts?: DepFact[]; owner?: string; shadowCount?: number; title?: string };

const KEY_KINDS: Record<EnhancedDependencyInfo['type'], string> = { interface: 'interface', service: 'class', token: 'token', unknown: '' };

const ownerLabel = (owner: DependencyOwner) => owner.ownerName ?? 'a parent container';

// One line: kind, lifetime (Aurelia 1 NewInstance.of keys make a new instance whatever the registration says) and owner, or the head of the resolver text when no container answers; the rest goes to the title
/** Every accessor as a property row, its kind as the tag right after the value; a getter nothing reads is not marked, since no view expects it to update */
export function kindTagged({ observe: raw, ...computed }: ComputedPropertyInfo): ComputedPropertyInfo & { row: Property } {
  const observe = raw === 'none' ? undefined : raw;
  const { name, value, type = 'unknown', hasSetter, pending, watchable, watchReason, watch } = computed;
  const tag = hasSetter ? { text: 'get set', title: 'Getter and setter' } : { text: 'get', title: 'Getter' };
  const row = { ...(computed.row ?? { name, value, type, canEdit: false, preview: true, unread: pending }), tag, observe, watchable, watchReason, watch };
  return { ...computed, ...(observe && { observe }), row };
}

function describeInjected(row: InjectedService): InjectedService {
  const by = row.answeredBy;
  const lifetime = by && by.lifetime !== 'unknown' ? by.lifetime : '';
  const note = !by && row.resolverText ? row.resolverText.split(/:| \(/)[0] : '';
  const shown = by && /^NewInstance\.of\(/.test(row.name) ? 'new instance' : lifetime;
  const texts = ([[KEY_KINDS[row.type], 'dep-kind'], [shown, 'dep-fact'], [note, 'dep-fact']] as const).filter(([text]) => text);
  const owner = by ? ownerLabel(by) : undefined;
  const shadowed = row.shadowed ?? [];
  return {
    ...row,
    owner,
    facts: texts.map(([text, cls], i) => ({ text, cls, sep: i < texts.length - (owner ? 0 : 1) })),
    shadowCount: shadowed.length && shadowed.length + 1,
    title: [by && `from ${owner}${lifetime && ` · ${lifetime}`}`, shadowed.length && `also registered in ${shadowed.map(ownerLabel).join(', ')} (not used)`, row.resolverText, row.aka?.length && `aliases: ${row.aka.join(', ')}`].filter(Boolean).join('; '),
  };
}

// shortcut: name heuristics (field name, then the I-key), not an alias flag; upgrade with a per-key alias flag from the hook if a real app shows the wrong name
function shownKey(field: string, keys: string[]): string {
  const bare = (key: string) => key.replace(/^I(?=[A-Z])/, '').toLowerCase();
  return keys.find((key) => bare(key) === field.toLowerCase()) ?? keys.find((key) => /^I[A-Z]/.test(key)) ?? keys[0];
}

// One row per key: a declared dependency takes the field that holds its instance; a held service nobody declared (resolve()) gets its own row
function mergeInjected(di: EnhancedDISnapshot): InjectedService[] {
  const rows: InjectedService[] = di.dependencies.map((dep) => ({ ...dep }));
  for (const held of di.held ?? []) {
    const row = rows.find((dep) => !dep.field && held.keys.includes(dep.registrationName ?? dep.name));
    if (row) row.field = held.field;
    else {
      const name = shownKey(held.field, held.keys);
      rows.push({ name, registrationName: name, key: name, aka: held.keys.filter((key) => key !== name), type: /^I[A-Z]/.test(name) ? 'interface' : 'service', containerDepth: -1, containerInfo: null, answeredBy: held, field: held.field });
    }
  }
  return rows.map(describeInjected);
}

const BINDING_MODE_CLASSES: Record<string, string> = {
  oneTime: 'mode-one-time',
  toView: 'mode-to-view',
  fromView: 'mode-from-view',
  twoWay: 'mode-two-way',
};


interface FilteredSection<T> {
  rows: T[];
  count: string;
  shown: boolean;
}

type Named = Parameters<typeof propertyMatches>[0];

export interface FilteredSections {
  query: string;
  none: boolean;
  matches: number;
  bindables: FilteredSection<Property>;
  properties: FilteredSection<Property>;
  context: FilteredSection<Property>;
  controller: FilteredSection<Property>;
  computed: FilteredSection<ComputedPropertyInfo>;
  attributes: FilteredSection<IControllerInfo>;
}

type Matcher = (row: Named, query: string) => boolean;

const nameMatches: Matcher = (row, query) => row.name.toLowerCase().includes(query);

function matching<T extends Named>(rows: T[] | undefined, query: string, matches: Matcher = propertyMatches): T[] {
  return (rows ?? []).filter((row) => matches(row, query));
}

function section<T extends Named>(rows: T[] | undefined, query: string, matches?: Matcher): FilteredSection<T> {
  const all = rows ?? [];
  const kept = query ? matching(all, query, matches) : all;
  return { rows: kept, count: query ? `${formatNumber(kept.length)} of ${formatNumber(all.length)}` : formatNumber(all.length), shown: kept.length > 0 };
}

export function componentKeyOf(info: IControllerInfo | null): string | null {
  if (!info) return null;
  return info.instanceId || info.key || info.name || null;
}

function restoreSections(): Record<SectionId, boolean> {
  const sections = { ...DEFAULT_SECTIONS };
  const stored = readPref<Partial<Record<SectionId, unknown>>>(PREF_SECTIONS, (raw) => JSON.parse(raw), {});
  for (const id of Object.keys(DEFAULT_SECTIONS) as SectionId[]) {
    if (typeof stored[id] === 'boolean') sections[id] = stored[id] as boolean;
  }
  return sections;
}

const PLUGIN_PREFIX = 'plugin:';
const VALIDATION = 'au:validation';
/** `& validate`, `& validateOnBlur` and the like, as the hook writes them: "name&validate" */
const VALIDATED = /&\s*validate\w*(?=[:&}\s]|$)/;

function restorePluginSections(): Record<string, boolean> {
  const stored = readPref<Record<string, unknown>>(PREF_SECTIONS, (raw) => JSON.parse(raw), {});
  return Object.fromEntries(Object.entries(stored).filter(([key, value]) => key.startsWith(PLUGIN_PREFIX) && typeof value === 'boolean').map(([key, value]) => [key.slice(PLUGIN_PREFIX.length), value as boolean]));
}

function emptyErrors(): Record<LoadedSection, string | null> {
  return { lifecycle: null, computed: null, reactivity: null, scope: null, dependencies: null, route: null, slots: null, template: null, definition: null };
}

export const REACTIVITY_DEBOUNCE_MS = 150;
export const PLUGIN_REFRESH_MS = 500;
const FLOW_COLLAPSE_ABOVE = 8;
const MAX_UNOBSERVED = 5;
const REPEAT_FLAGS = ['$first', '$last', '$middle', '$even', '$odd'];
const contextRank = (name: string) => (name === '$index' ? 1 : name === '$length' ? 2 : name.startsWith('$') ? 3 : 0);

export class InspectorView {
  readonly formatNumber = formatNumber;
  @bindable component: IControllerInfo | null = null;
  @bindable attributes: IControllerInfo[] = [];
  @bindable nodeType: SelectedNodeType = 'custom-element';
  @bindable contextTag: string | null = null;
  /** With contextTag: the selected element's own bindings in this component */
  @bindable ownBindings: ElementBinding[] = [];
  @bindable readonly = false;
  /** False shows the values without edit or force controls, as the Sources pane does; unlike readonly, the component is still there */
  @bindable editable = true;
  /** Kept hidden by a template controller: still there, but with no element on the page */
  @bindable cached = false;
  /** The page reloaded and the component is looked for: its watches may come back */
  @bindable finding = false;
  /** The surface showing the inspector: a pane hides the action that points at itself */
  @bindable surface: 'panel' | 'elements' | 'sources' = 'panel';
  @bindable aureliaVersion: number | null = null;
  @bindable showContainer: ((componentId: string, componentName: string) => void) | null = null;
  @bindable showRegistration: ((componentId: string, componentName: string, key: string, fromRoot?: boolean) => void) | null = null;
  @bindable consoleSlot: number | null = null;
  /** Panel only: selects a component in the Components tab; false when it is gone */
  @bindable selectComponent: ((componentId: string) => void) | null = null;
  /** Selects the nearest ancestor still on the page; false when there is none */
  @bindable selectParent: ((componentId: string) => boolean | Promise<boolean>) | null = null;
  /** Panel only: shows the component's route in the Router tab */
  @bindable showInRouter: ((componentId: string) => void) | null = null;
  /** Panel only: shows the component's first validation controller in the Validation tab */
  @bindable showValidation: ((componentId: string) => void) | null = null;
  /** Panel only: shows the Timeline row that caused an update, or the moment t when the row is gone */
  @bindable showTimelineRow: ((rowId: string, t: number) => void) | null = null;
  /** Panel only: shows the chain of one property as a graph, or the whole component for an empty name */
  @bindable showGraph: ((property: string) => void) | null = null;
  /** The graph takes its data from the Reactivity section, which then loads while collapsed too */
  @bindable graphOpen = false;
  @bindable updateHighlight = false;
  /** Turns Track updates on, like Alt+U */
  @bindable turnOnUpdates: (() => void) | null = null;
  @bindable turnOffUpdates: (() => void) | null = null;
  @bindable starred = false;
  /** Stars or unstars the component's name; no Star button without it */
  @bindable toggleStar: (() => void) | null = null;
  @bindable origin: string | null = null;

  expandedSections: Record<SectionId, boolean> = restoreSections();
  builtInPropertiesOpen = false;
  expandedPlugins: Record<string, boolean> = restorePluginSections();
  pluginSections: PluginInfo[] = [];
  pluginResults: Record<string, PluginResult | undefined> = {};
  sectionErrors: Record<LoadedSection, string | null> = emptyErrors();
  isLoading = false;
  isMoreOpen = false;
  navBusy: NavAction | null = null;
  navError: string | null = null;
  navInfo: string | null = null;
  private navInfoTimer: ReturnType<typeof setTimeout> | null = null;
  navChoices: EditorFileChoice[] = [];
  navGone = false;
  hookError: string | null = null;
  memberErrors: Partial<Record<MemberSection, string>> = {};
  watchesOpen = false;
  moreButton: HTMLButtonElement | null = null;

  lifecycleHooks: LifecycleHooksSnapshot | null = null;
  computedProperties: ReturnType<typeof kindTagged>[] = [];
  private computedOwner: string | null = null;
  /** The rows read since the last change of the component. The section keeps showing older values; the graph does not */
  currentComputed: ComputedPropertyInfo[] = [];
  /** Counts the changes of the selected component, so that a getter read before a change is not taken as current after it */
  private changes = 0;
  dependencies: DISnapshot | null = null;
  enhancedDI: EnhancedDISnapshot | null = null;
  injectedServices: InjectedService[] = [];
  routeInfo: RouteSnapshot | null = null;
  slotInfo: SlotSnapshot | null = null;
  templateSnapshot: TemplateSnapshot | null = null;
  definition: DefinitionInfo | null = null;
  templateFile: LocatedFile | null = null;
  private templateKey: string | null = null;
  dataFlow: DataFlowSnapshot | null = null;
  flow = new FlowChains(null);
  scopeChain: ScopeChain | null = null;
  scopeExpanded: Record<number, boolean> = {};
  flowExpanded: Record<string, boolean> = {};
  /** The dotted name clicked last, with the custom attribute it belongs to */
  explained: { name: string; attribute: string | null } | null = null;
  readonly methodReads = METHOD_READS;
  readonly markClass = markClass;
  readonly observeTitle = observeTitle;
  /** Newest first, built once per error so a push adds rows without rebuilding the shown ones */
  errorItems: ErrorItem[] = [];
  recentUpdates: RecentUpdate[] = [];
  /** How often the shown component updated, as its tree row says; 0 while not known */
  private updateTotal = 0;
  /** A push is newer than a read that was still on its way */
  private updateTotalReads = 0;
  private pushedTotal = 0;
  /** Turn on was pressed for the shown component, so its last action was not recorded */
  private turnedOn = false;
  pendingActivation: PendingActivation | null = null;
  pendingNow = Date.now();
  isReactivityLoading = false;
  expandedBindingIds: Record<string, boolean> = {};
  expandedControllerIds: Record<string, boolean> = {};

  expressionInput = '';
  expressionResult = '';
  expressionResultType = '';
  expressionError = '';
  expressionHistory: string[] = [];
  expressionInputEl?: HTMLInputElement;
  members: MemberName[] = [];
  membersFor: string | null = null;
  completionOpen = false;
  completionIndex = 0;
  private resultExpression = '';

  propertyFilter = '';
  filterInput: HTMLInputElement | null = null;
  sections: HTMLElement | null = null;
  private filterOwnerKey: string | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly highlighter = resolve(IHighlightService);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  // Only the keys whose buttons stand in the closed More actions menu; button-keys.ts presses the others. A window capture listener: the Components tab stays attached while another tab is shown, and a handled key never reaches the DevTools keyboard forwarder on document
  private readonly onShortcut = (event: KeyboardEvent) => {
    if (event.defaultPrevented || this.graphOpen || this.host.closest('[hidden]')) return;
    if (!event.altKey || event.ctrlKey || event.metaKey || !this.component || isEditable(document.activeElement)) return;
    if (isLogShortcut(event)) {
      if (document.activeElement?.closest('.property-row')) return;
      void this.logComponent();
    } else if (event.code === 'KeyS' && !event.shiftKey && this.canShowContainer) this.showOwnContainer();
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  private readonly host = resolve(INode) as HTMLElement;
  private reactivityTimer: ReturnType<typeof setTimeout> | null = null;
  private reactivityRunning: string | null = null;
  private reactivityAgain = false;
  private pluginTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingFlowFocus: { componentId: string; property: string } | null = null;
  private recentUpdatesTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingTicker: ReturnType<typeof setInterval> | null = null;
  /** The force state the last Force or Restore answered, until another component is selected */
  forceState: ForceInfo | null = null;
  forceError: string | null = null;
  forceCase: number | null = null;

  componentChanged(): void {
    if (this.componentKey !== this.filterOwnerKey) this.turnedOn = false;
    this.forceState = null;
    this.forceError = null;
    this.forceCase = this.component?.force?.forced ?? null;
    if (this.componentKey !== this.filterOwnerKey) {
      this.updateTotal = 0;
      this.propertyFilter = '';
      this.isMoreOpen = false;
      this.builtInPropertiesOpen = false;
      this.clearExpressionResult();
      this.resultExpression = '';
      this.expressionInput = '';
      this.completionOpen = false;
      this.explained = null;
      if (this.pendingFlowFocus?.componentId !== this.componentKey) this.pendingFlowFocus = null;
    }
    this.filterOwnerKey = this.componentKey;
    this.setNavNotice(null);
    this.hookError = null;
    this.memberErrors = {};
    this.watchesOpen = false;
    this.clearReactivityTimer();
    this.clearPluginTimer();
    this.changes++;
    this.currentComputed = [];
    this.dataFlow = null;
    this.flow = new FlowChains(null);
    this.flowExpanded = {};
    this.sectionErrors.reactivity = null;
    this.loadSections();
  }

  binding(): void {
    this.filterOwnerKey = this.componentKey;
    if (this.component) this.loadSections();
  }

  private loadSections(): void {
    this.loadEnhancedInfo();
    void this.loadReactivity();
    void this.loadUnobservedMark();
    void this.loadErrors();
    void this.loadTemplateFile();
    this.loadUpdates();
    void this.loadPendingActivation();
    void this.loadPlugins();
  }

  graphOpenChanged(open: boolean): void {
    if (this.expandedSections.reactivity) return;
    if (open) void this.loadReactivity();
    else this.clearReactivityTimer();
  }

  updateHighlightChanged(): void {
    this.dropUpdates();
  }

  attached(): void {
    window.addEventListener('keydown', this.onShortcut, true);
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onShortcut, true);
    this.clearReactivityTimer();
    this.clearPluginTimer();
    if (this.navInfoTimer) clearTimeout(this.navInfoTimer);
    this.clearRecentUpdatesTimer();
    this.setPendingActivation(null);
  }

  get componentKey(): string | null {
    return componentKeyOf(this.component);
  }

  get starText(): string {
    return this.starred ? '★' : '☆';
  }

  get starKey(): string {
    return this.component ? starKeyOf(this.component) : '';
  }

  get starTitle(): string {
    return `${this.starred ? 'Unstar' : 'Star'} every ${this.starKey} on this site`;
  }

  get headerName(): string {
    return this.component?.tag ?? this.component?.name ?? '';
  }

  get force(): ForceInfo | null {
    return this.canEdit ? this.forceState ?? this.component?.force ?? null : null;
  }

  get canEdit(): boolean {
    return this.editable && !this.readonly;
  }

  get forceIsSwitch(): boolean {
    return this.force?.kind === 'switch';
  }

  get forceChoices(): Array<{ index: number; label: string; pressed: boolean }> {
    const force = this.force;
    return force ? force.choices.map((label, index) => ({ index, label, pressed: force.forced === index })) : [];
  }

  get isForced(): boolean {
    return this.force?.forced != null;
  }

  async forceBranch(choice: number | null): Promise<void> {
    const id = this.component?.instanceId;
    if (!id) return;
    if (choice == null) return this.isForced ? this.restoreBranch() : undefined;
    this.applyForce(await this.debugHost.forceBranch(id, choice), id);
  }

  async restoreBranch(): Promise<void> {
    const id = this.component?.instanceId;
    if (id) this.applyForce(await this.debugHost.restoreBranch(id), id);
  }

  private applyForce(result: ForceResult, id: string): void {
    const name = this.component?.name;
    if (id !== this.component?.instanceId) return;
    if (isHookCallError(result)) {
      this.forceError = result.error;
      return;
    }
    this.forceError = null;
    this.forceState = result.force;
    this.forceCase = result.force.forced;
    const forced = result.force.forced;
    this.announcer.announce(forced == null ? `${name} restored` : `${name} forced to ${result.force.choices[forced]}`);
  }

  /** Empty for a custom element, the usual case */
  get kindLabel(): string {
    if (this.component?.force || this.isBuiltInController) return 'template controller';
    return this.nodeType === 'custom-attribute' ? 'custom attribute' : '';
  }

  get busy(): string | null {
    return this.isLoading ? 'true' : null;
  }

  private persistSections(): void {
    const plugins = Object.fromEntries(Object.entries(this.expandedPlugins).map(([id, open]) => [PLUGIN_PREFIX + id, open]));
    writePref(PREF_SECTIONS, JSON.stringify({ ...this.expandedSections, ...plugins }));
  }

  get isBuiltInController(): boolean {
    return BUILT_IN_TEMPLATE_CONTROLLERS.has(this.component?.name ?? '');
  }

  get propertiesOpen(): boolean {
    return this.isBuiltInController ? this.builtInPropertiesOpen : this.expandedSections.properties;
  }

  toggleSection(id: SectionId): void {
    if (id === 'properties' && this.isBuiltInController) {
      this.builtInPropertiesOpen = !this.builtInPropertiesOpen;
      return;
    }
    this.expandedSections[id] = !this.expandedSections[id];
    this.persistSections();
    if (id === 'updates') void this.loadRecentUpdates();
    if (id === 'definition') void this.loadTemplateFile();
    if (id !== 'reactivity') return;
    if (this.canLoadReactivity) void this.loadReactivity();
    else this.clearReactivityTimer();
  }

  get internalsOpen(): boolean {
    return this.expandedSections.internals || !!this.propertyFilter.trim();
  }

  toggleMoreActions(): void {
    if (this.isMoreOpen) this.isMoreOpen = false;
    else this.showMoreActions();
  }

  onMoreButtonKeydown(event: KeyboardEvent): boolean {
    return menuButtonKeydown(event, () => this.showMoreActions());
  }

  private showMoreActions(): void {
    this.isMoreOpen = true;
    queueTask(() => [...this.host.querySelectorAll<HTMLElement>('.more-actions [role="menuitem"]')].find((item) => item.checkVisibility?.() !== false)?.focus());
    void this.loadTemplateFile();
  }

  // Loaded sections

  async loadEnhancedInfo(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) {
      this.clearEnhancedInfo();
      return;
    }

    this.isLoading = true;
    const changes = this.changes;
    try {
      const results = await Promise.all(LOADED_SECTIONS.map((section) => LOADERS[section](this.debugHost, componentKey, this.component, !!this.contextTag)));
      if (componentKey !== this.componentKey) return;

      this.expandedBindingIds = {};
      this.expandedControllerIds = {};
      LOADED_SECTIONS.forEach((section, index) => this.apply(section, results[index], changes));
    } catch {
      this.clearEnhancedInfo();
    } finally {
      if (componentKey === this.componentKey) this.isLoading = false;
    }
  }

  async retry(section: LoadedSection): Promise<void> {
    if (!(await this.reload(section))) return;
    // After the render: a section with nothing to say is gone by then
    if (!this.sectionErrors[section]) queueTask(() => (this.host.querySelector<HTMLElement>(`[data-section="${section}"]`) ?? this.host.querySelector<HTMLElement>('.component-header'))?.focus());
  }

  private async reload(section: LoadedSection): Promise<boolean> {
    const componentKey = this.componentKey;
    if (!componentKey) return false;
    const changes = this.changes;
    const result = await LOADERS[section](this.debugHost, componentKey, this.component, !!this.contextTag);
    if (componentKey !== this.componentKey) return false;
    this.apply(section, result, changes);
    return true;
  }

  /** Writes through a Computed setter, then re-reads the section so the row shows what the getter returns now */
  writeComputed = async (name: string, value: unknown): Promise<SetPropertyResult> => {
    const instanceId = this.component?.instanceId;
    if (!instanceId) return { error: COMPONENT_GONE };
    const result = await this.debugHost.setPropertyById(instanceId, name, value);
    if (isHookCallError(result) || !(await this.reload('computed'))) return result;
    const written = this.computedProperties.find((row) => row.name === name);
    if (written?.pending) await this.readComputed(name);
    return result;
  };

  /** Runs one getter the page has not run for the section, and swaps its row for the value row */
  readonly readComputed = async (name: string): Promise<void> => {
    const instanceId = this.component?.instanceId;
    const computed = this.computedProperties.find((row) => row.name === name);
    if (!instanceId || !computed || computed.reading) return;
    computed.reading = true;
    const changes = this.changes;
    const result = await withinTimeout(this.debugHost.readComputed(instanceId, computed.name));
    computed.reading = false;
    if (instanceId !== this.component?.instanceId) return;
    if (!result || isHookCallError(result)) {
      this.memberErrors = { computed: couldNot(`read ${computed.name}`, isHookCallError(result) ? result.error : undefined) };
      return;
    }
    this.computedProperties = this.computedProperties.map((row) => (row === computed ? kindTagged(result) : row));
    if (changes === this.changes) this.currentComputed = [...this.currentComputed.filter((row) => row.name !== result.name), result];
  };

  /** Whether the values of the getters can be seen, here or in the graph */
  get followsComputed(): boolean {
    return this.computedProperties.length > 0 && (this.expandedSections.computed || this.graphOpen);
  }

  /** Lays a later read of the getters over the shown rows. A getter that ran on request does not run again: its row keeps the value, and an open one follows what is inside */
  followComputed(next: ComputedPropertyInfo[], held: ReadonlySet<Property>): void {
    if (this.sectionErrors.computed) return;
    let changed = false;
    const current = new Map(this.currentComputed.map((row) => [row.name, row]));
    const fresh: ComputedPropertyInfo[] = [];
    const rows = next.map((info) => {
      const read = kindTagged(info);
      const old = this.computedProperties.find((row) => row.name === read.name);
      if (!old || (old.pending && !read.pending)) {
        changed = true;
        fresh.push(read);
        return read;
      }
      if (read.pending) {
        const shown = current.get(read.name) ?? read;
        const inside = read.row.expandedValue;
        const value = inside?.preview ?? old.row?.value;
        if (inside && old.row) keepProperties([old.row], [{ ...old.row, value, expandedValue: inside }], held, () => (changed = true));
        fresh.push(inside ? { ...shown, value } : shown);
        return old;
      }
      const { row, ...values } = read;
      keepProperties([old.row], [row], held, () => (changed = true));
      Object.assign(old, values);
      fresh.push(old);
      return old;
    });
    if (rows.length !== this.computedProperties.length || rows.some((row, i) => row !== this.computedProperties[i])) this.computedProperties = rows;
    if (changed || fresh.length !== current.size) this.currentComputed = fresh;
  }

  /** Another read of the same component keeps the rows of its getters, and with them the focus; one just written, or read on request before, gets a new row */
  private keepComputed(next: ReturnType<typeof kindTagged>[]): ReturnType<typeof kindTagged>[] {
    const same = this.computedOwner === this.componentKey;
    this.computedOwner = this.componentKey;
    if (!same) return next;
    const held = heldRows();
    return next.map((read) => {
      const old = this.computedProperties.find((row) => row.name === read.name);
      if (!old || old.row.isPending || !old.pending !== !read.pending) return read;
      const { row, ...values } = read;
      keepProperties([old.row], [row], held);
      return Object.assign(old, values);
    });
  }

  private apply(section: LoadedSection, result: unknown, changes = this.changes): void {
    const error = isHookCallError(result) ? result.error : null;
    this.sectionErrors[section] = error;
    const data = error ? null : result;
    switch (section) {
      case 'lifecycle':
        this.lifecycleHooks = data as LifecycleHooksSnapshot | null;
        break;
      case 'computed':
        this.computedProperties = this.keepComputed(((data as ComputedPropertyInfo[] | null) ?? []).map(kindTagged));
        this.currentComputed = changes === this.changes ? this.computedProperties : [];
        break;
      case 'dependencies':
        this.applyDI(data as EnhancedDISnapshot | DISnapshot | null);
        break;
      case 'route':
        this.routeInfo = data as RouteSnapshot | null;
        break;
      case 'slots':
        this.slotInfo = data as SlotSnapshot | null;
        break;
      case 'template':
        this.templateSnapshot = data as TemplateSnapshot | null;
        break;
      case 'reactivity':
        this.flow = new FlowChains(data as DataFlowSnapshot | null);
        this.dataFlow = data as DataFlowSnapshot | null;
        this.syncFlowExpansion();
        break;
      case 'definition':
        this.definition = data as DefinitionInfo | null;
        break;
      case 'scope':
        this.scopeChain = data as ScopeChain | null;
        this.scopeExpanded = this.initialScopeExpansion();
        break;
    }
  }

  // Reactivity: loaded only while expanded, refreshed after property changes of the selected component

  private get canLoadReactivity(): boolean {
    return !!this.componentKey && (this.expandedSections.reactivity || this.graphOpen) && !this.readonly;
  }

  private async loadReactivity(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || !this.canLoadReactivity) return;
    if (this.reactivityRunning === componentKey) {
      this.reactivityAgain = true;
      return;
    }
    this.reactivityRunning = componentKey;
    this.reactivityAgain = false;
    this.isReactivityLoading = true;
    try {
      const result = await LOADERS.reactivity(this.debugHost, componentKey, this.component);
      if (componentKey === this.componentKey) this.apply('reactivity', result);
    } finally {
      if (this.reactivityRunning === componentKey) this.reactivityRunning = null;
      if (componentKey === this.componentKey) {
        this.isReactivityLoading = false;
        if (this.reactivityAgain) void this.loadReactivity();
      }
    }
  }

  /** The mark on the closed header. The rows say that Aurelia may observe nothing here; the data flow decides, since it also knows one-time and fromView bindings */
  private async loadUnobservedMark(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || this.readonly || this.canLoadReactivity || !this.nothingObserved) return;
    const flow = await LOADERS.reactivity(this.debugHost, componentKey, this.component);
    if (componentKey !== this.componentKey || this.dataFlow || isHookCallError(flow)) return;
    if ((flow as DataFlowSnapshot | null)?.chains.length === 0) this.apply('reactivity', flow);
  }

  private get nothingObserved(): boolean {
    const { bindables = [], properties = [] } = this.component ?? {};
    return !bindables.length && this.unobservedFields.length > 0 && properties.every(({ name, observe }) => observe === 'none' || observe === 'unread' || /^[$_]/.test(name));
  }

  // Plugin sections: listed without calling the plugin, pulled only while expanded

  private async loadPlugins(): Promise<void> {
    const componentKey = this.componentKey;
    this.pluginResults = {};
    if (!componentKey || this.readonly) {
      this.pluginSections = [];
      return;
    }
    const list = await this.debugHost.getPlugins();
    if (componentKey !== this.componentKey) return;
    const sections = Array.isArray(list) ? list.filter((plugin) => plugin.hasInspector) : [];
    const validates = !sections.some(({ id }) => id === VALIDATION) || (await this.hasValidation(componentKey));
    if (componentKey !== this.componentKey) return;
    this.pluginSections = validates ? sections : sections.filter(({ id }) => id !== VALIDATION);
    for (const plugin of this.pluginSections) this.expandedPlugins[plugin.id] ??= false;
    const open = this.pluginSections.filter((plugin) => this.expandedPlugins[plugin.id]).map((plugin) => plugin.id);
    if (open.length) await this.loadPluginSections(open);
  }

  /** A controller the view-model holds, else a binding with a validate behavior: its controller can be a private field or a parent's. The bindings are read only when there is no controller */
  private async hasValidation(componentKey: string): Promise<boolean> {
    const results = await this.debugHost.getPluginSections(componentKey, [VALIDATION]);
    if (isHookCallError(results) || results.some(({ content, error }) => content || error)) return true;
    const template = await this.debugHost.getTemplateSnapshot(componentKey);
    return !!template && !isHookCallError(template) && !!template.bindings?.some(({ expression }) => VALIDATED.test(expression));
  }

  async loadPluginSections(ids: string[]): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey) return;
    const results = await this.debugHost.getPluginSections(componentKey, ids);
    if (componentKey !== this.componentKey) return;
    for (const id of ids) {
      const plugin = this.pluginSections.find((p) => p.id === id);
      const result = isHookCallError(results) ? undefined : results.find((r) => r.id === id);
      this.pluginResults[id] = result ?? (plugin && { ...plugin, error: isHookCallError(results) ? results.error : 'No longer registered' });
    }
  }

  togglePlugin(id: string): void {
    this.expandedPlugins[id] = !this.expandedPlugins[id];
    this.persistSections();
    if (this.expandedPlugins[id]) void this.loadPluginSections([id]);
  }

  runPluginAction(pluginId: string, actionId: string, value?: string): Promise<PluginActionResult> {
    return this.debugHost.runPluginAction(pluginId, actionId, value, this.componentKey ?? undefined);
  }

  editPluginValue(pluginId: string, editId: string, value: unknown): Promise<PluginActionResult> {
    return this.debugHost.editPluginValue(pluginId, editId, value, this.componentKey ?? undefined);
  }

  notifyPluginsChanged(): void {
    void this.loadPlugins();
  }

  // Errors: recorded by the hook from install on, pushed as they happen

  private async loadErrors(): Promise<void> {
    const componentKey = this.componentKey;
    this.errorItems = [];
    if (!componentKey) return;
    const result = await this.debugHost.getErrors(componentKey);
    if (componentKey !== this.componentKey || !Array.isArray(result)) return;
    const loaded = new Set(result.map((entry) => entry.id));
    const pushed = this.errorItems.filter((item) => !loaded.has(item.entry.id));
    this.errorItems = [];
    this.addErrors(result);
    if (pushed.length) this.errorItems = [...pushed, ...this.errorItems].sort((a, b) => b.entry.id - a.entry.id).slice(0, ERROR_CAP);
  }

  notifyErrors(entries: ErrorEntry[]): void {
    const key = this.componentKey;
    const own = entries.filter((entry) => key && entry.componentId === key);
    if (own.length) this.addErrors(own);
  }

  /** Entries come oldest first, like the hook's log */
  private addErrors(entries: ErrorEntry[]): void {
    const added = entries.map((entry) => ({ entry, time: formatTimestamp(entry.t) })).reverse();
    this.errorItems = [...added, ...this.errorItems].slice(0, ERROR_CAP);
  }

  get errorRows(): Array<ErrorItem & { id: number; siteName: string }> {
    return this.errorItems.map((item) => ({ ...item, id: item.entry.id, siteName: item.entry.site ? siteText(this.debugHost.sites.shown(item.entry.site)) : '' }));
  }

  get hasErrors(): boolean {
    return this.errorItems.length > 0;
  }

  async openErrorSite(entry: ErrorEntry): Promise<void> {
    if (!entry.site) return;
    this.announcer.announce((await this.debugHost.openSourceSite(entry.site)).message);
  }

  /** The page's error log was emptied */
  dropErrors(): void {
    this.errorItems = [];
  }

  async clearErrors(): Promise<void> {
    const key = this.componentKey;
    if (!key) return;
    await this.debugHost.clearErrors(key);
    this.dropErrors();
    this.host.dispatchEvent(new CustomEvent('errors-cleared', { bubbles: true, detail: key }));
    this.announcer.announce('Errors cleared');
  }

  // Updates: offering Turn on while tracking is off and Turn off while it is on; the list is pulled only while expanded, refreshed when the selected component's update count changes

  get recentUpdateGroups(): UpdateGroup[] {
    const groups = new Map<string, UpdateGroup>();
    for (const update of this.recentUpdates) {
      const time = formatTimestamp(update.t);
      const { cause } = update;
      const key = JSON.stringify([time, cause]);
      const group = groups.get(key) ?? {
        newest: update,
        time,
        cause: cause ?? null,
        element: cause?.event ? cause.label : '',
        rows: [],
      };
      groups.set(key, group);
      group.rows.push(updateLine(update));
    }
    return [...groups.values()];
  }

  /** Also when the surface is shown again: the page sends nothing while it is hidden */
  loadUpdates(): void {
    this.clearRecentUpdatesTimer();
    void this.loadUpdateTotal();
    void this.loadRecentUpdates();
  }

  /** The page starts to count from zero */
  dropUpdates(): void {
    this.updateTotal = 0;
    this.loadUpdates();
  }

  private clearRecentUpdatesTimer(): void {
    if (this.recentUpdatesTimer) clearTimeout(this.recentUpdatesTimer);
    this.recentUpdatesTimer = null;
  }

  private async loadUpdateTotal(): Promise<void> {
    const read = ++this.updateTotalReads;
    const componentKey = this.componentKey;
    if (!componentKey || !this.updateHighlight) return;
    const counts = await this.debugHost.getUpdateCounts();
    if (read === this.updateTotalReads && counts && !isHookCallError(counts)) this.updateTotal = counts[componentKey] ?? 0;
  }

  private async loadRecentUpdates(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || !this.expandedSections.updates || !this.updateHighlight) {
      this.recentUpdates = [];
      return;
    }
    const result = await this.debugHost.getRecentUpdates(componentKey);
    if (componentKey !== this.componentKey) return;
    // An array comes from a hook of an older build
    this.recentUpdates = Array.isArray(result) ? result : isHookCallError(result) ? [] : result.updates;
  }

  get updatesCount(): string {
    if (!this.updateHighlight) return 'off';
    if (!this.expandedSections.updates) return this.updateTotal ? updateCount(this.updateTotal) : '';
    return this.recentUpdates.length ? String(this.recentUpdates.length) : 'none';
  }

  get noUpdatesText(): string {
    return this.turnedOn ? 'Repeat the action to see its updates.' : 'No updates yet. They appear here when a binding of this component writes to the page.';
  }

  turnOnTracking(): void {
    this.turnedOn = true;
    this.turnOnUpdates?.();
  }

  /** The pressed button goes away, so the section header takes the focus */
  turnOffTracking(): void {
    this.host.querySelector<HTMLElement>('[data-section="updates"]')?.focus();
    this.turnOffUpdates?.();
    this.turnedOn = false;
  }

  showUpdateCause(update: RecentUpdate): void {
    if (update.cause?.rowId) this.showTimelineRow?.(update.cause.rowId, update.t);
  }

  notifyUpdateCounts(counts: Record<string, number>): void {
    const total = this.componentKey ? counts[this.componentKey] : undefined;
    if (total === undefined) return;
    this.updateTotalReads++;
    this.pushedTotal = total;
    this.recentUpdatesTimer ??= setTimeout(() => {
      this.recentUpdatesTimer = null;
      this.updateTotal = this.pushedTotal;
      void this.loadRecentUpdates();
    }, RECENT_UPDATES_THROTTLE_MS);
  }

  // Still activating: pulled on selection and on activation events; a ticker counts the seconds while shown

  private async loadPendingActivation(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || this.aureliaVersion === 1) {
      this.setPendingActivation(null);
      return;
    }
    const result = await this.debugHost.getPendingActivation(componentKey);
    if (componentKey === this.componentKey) this.setPendingActivation(result && !isHookCallError(result) ? result : null);
  }

  private setPendingActivation(pending: PendingActivation | null): void {
    this.pendingActivation = pending;
    this.pendingNow = Date.now();
    if (pending?.since == null) {
      if (this.pendingTicker) clearInterval(this.pendingTicker);
      this.pendingTicker = null;
    } else {
      this.pendingTicker ??= setInterval(() => (this.pendingNow = Date.now()), PENDING_TICK_MS);
    }
  }

  get pendingText(): string {
    const since = this.pendingActivation?.since;
    return since == null ? 'Still activating.' : `Still activating (${(Math.max(0, this.pendingNow - since) / 1000).toFixed(1)} s).`;
  }

  notifyActivations(pendingIds: string[], settled: ActivationSettledPayload[]): void {
    const key = this.componentKey;
    if (!key) return;
    const own = settled.find((entry) => entry.componentId === key);
    if (own) this.announcer.announce(`${this.component?.name ?? 'Component'} finished activating after ${(own.after / 1000).toFixed(1)} s`);
    if (pendingIds.includes(key) || this.pendingActivation) void this.loadPendingActivation();
  }

  selectDeclaredIn(): void {
    const declaring = this.component?.declaredIn;
    if (declaring) this.selectComponent?.(declaring.componentId);
  }

  selectWaitingFor(): void {
    const child = this.pendingActivation?.waitingFor;
    if (child) this.selectComponent?.(child.componentId);
  }

  notifyPropertyChanged(componentKey: string): void {
    if (componentKey !== this.componentKey) return;
    this.changes++;
    if (this.currentComputed.length) this.currentComputed = [];
    this.schedulePluginRefresh();
    // Throttled like the plugin refresh: values pushed in every stream batch would hold a debounce off forever
    if (!this.canLoadReactivity || this.reactivityTimer) return;
    this.reactivityTimer = setTimeout(() => {
      this.reactivityTimer = null;
      void this.loadReactivity();
    }, REACTIVITY_DEBOUNCE_MS);
  }

  private schedulePluginRefresh(): void {
    if (this.pluginTimer) return;
    this.pluginTimer = setTimeout(() => {
      this.pluginTimer = null;
      const open = this.pluginSections.filter((plugin) => this.expandedPlugins[plugin.id]).map((plugin) => plugin.id);
      if (open.length) void this.loadPluginSections(open);
    }, PLUGIN_REFRESH_MS);
  }

  private clearPluginTimer(): void {
    if (this.pluginTimer) clearTimeout(this.pluginTimer);
    this.pluginTimer = null;
  }

  private clearReactivityTimer(): void {
    if (this.reactivityTimer) clearTimeout(this.reactivityTimer);
    this.reactivityTimer = null;
  }

  get showReactivity(): boolean {
    return !!this.component;
  }

  get reactivityCount(): string | null {
    const open = this.expandedSections.reactivity;
    if (this.unobserved.length) return open ? null : `${formatNumber(this.unobserved.length)} not observed`;
    const count = this.dataFlow?.chains.length;
    return count ? formatNumber(count) : null;
  }

  get reactivityEmpty(): boolean {
    return this.dataFlow?.chains.length === 0;
  }

  /** State Aurelia does not observe, while the section has no row. A field that a binding writes always has a row */
  get unobserved(): string[] {
    return this.reactivityEmpty ? this.unobservedFields.map(({ name }) => name) : [];
  }

  /** The fields Aurelia does not observe, for the line below the rows */
  get notObservedFields(): Property[] {
    const fromView = this.fromViewFields;
    return this.flow.rows.length ? this.unobservedFields.filter(({ name }) => !fromView.includes(name)) : [];
  }

  private get unobservedFields(): Property[] {
    if (this.isBuiltInController) return [];
    return (this.component?.properties ?? []).filter((property) => property.observe === 'none' && !isCodeField(property, this.injectedFields));
  }

  /** Below the rows, one line per name: the unobserved state of a component without rows, then the clicked name that no row explains */
  get explanations(): Array<{ name: string; text: string }> {
    const text = this.notObservedText;
    const lines = this.unobserved.slice(0, MAX_UNOBSERVED).map((name) => ({ name, text }));
    const clicked = this.clickedExplanation;
    return clicked && !lines.some(({ name }) => name === clicked.name) ? [...lines, clicked] : lines;
  }

  get moreUnobserved(): number {
    return this.unobserved.filter((name) => !this.explanations.some((line) => line.name === name)).length;
  }

  get explainsNotObserved(): boolean {
    return this.explanations.some(({ text }) => text === this.notObservedText);
  }

  private get notObservedText(): string {
    return explainText('none', this.aureliaVersion)!;
  }

  private get clickedExplanation(): { name: string; text: string } | null {
    if (!this.explained || !this.flowKnown) return null;
    const { name, attribute } = this.explained;
    if (!attribute && this.rowExplains(name)) return null;
    const rows = attribute
      ? this.attributes.find((attr) => attr.name === attribute)?.bindables
      : [...(this.component?.bindables ?? []), ...(this.component?.properties ?? []), ...this.computedProperties.map(({ row }) => row)];
    const text = explainText(rows?.find((row) => row.name === name)?.observe, this.aureliaVersion);
    return text ? { name: attribute ? `${attribute}.${name}` : name, text } : null;
  }

  /** The section shows all it can: its rows, an error, or the last state of a component that is gone */
  private get flowKnown(): boolean {
    return !!this.dataFlow || !this.canLoadReactivity || !!this.sectionErrors.reactivity;
  }

  private rowExplains(property: string): boolean {
    return this.flow.rows.some((row) => row.property === property && !!row.observeTitle);
  }

  /** Opens Reactivity at the reason why the view does not follow a property */
  readonly explain = (property: Property, attribute: string | null = null): void => {
    const componentId = this.componentKey;
    if (!componentId) return;
    this.propertyFilter = '';
    this.explained = { name: property.name, attribute };
    this.pendingFlowFocus = { componentId, property: attribute ? `${attribute}.${property.name}` : property.name };
    if (!this.expandedSections.reactivity) this.toggleSection('reactivity');
    if (this.flowKnown) this.focusPendingFlow();
  };

  get canShowGraph(): boolean {
    return !!this.showGraph && this.expandedSections.reactivity && this.flow.rows.length > 0;
  }

  get flowV1Note(): boolean {
    return !!this.dataFlow?.v1Note;
  }

  get canExpandFlow(): boolean {
    return this.expandedSections.reactivity && this.flow.rows.length > 1;
  }

  get flowCollapsed(): boolean {
    return this.flow.rows.some((row) => !this.flowExpanded[row.property]);
  }

  toggleAllFlow(): void {
    const open = this.flowCollapsed;
    for (const row of this.flow.rows) this.flowExpanded[row.property] = open;
    this.announcer.announce(open ? 'All rows expanded' : 'All rows collapsed');
  }

  toggleFlow(property: string): void {
    this.flowExpanded[property] = !this.flowExpanded[property];
  }

  // Rows start open when there are few; a row keeps its state across refreshes
  private syncFlowExpansion(): void {
    const chains = this.dataFlow?.chains ?? [];
    const open = chains.length <= FLOW_COLLAPSE_ABOVE;
    for (const chain of chains) this.flowExpanded[chain.property] ??= open;
    this.focusPendingFlow();
  }

  private focusPendingFlow(): void {
    const pending = this.pendingFlowFocus;
    if (!pending || pending.componentId !== this.componentKey) return;
    this.pendingFlowFocus = null;
    const message = `Showing ${pending.property} of ${this.component?.name ?? 'the component'}`;
    if (this.explanations.some(({ name }) => name === pending.property)) this.focusFlow(`[data-explains="${CSS.escape(pending.property)}"]`, message);
    else if (this.flow.rows.some((row) => row.property === pending.property)) this.showFlowRow(pending.property, message);
  }

  /** Opens and focuses a row of this section */
  showFlowRow(property: string, message = `Showing ${property}`): void {
    if (!this.expandedSections.reactivity) this.toggleSection('reactivity');
    this.flowExpanded[property] = true;
    this.focusFlow(`[data-flow-property="${CSS.escape(property)}"] .flow-head`, message);
  }

  private focusFlow(selector: string, message: string): void {
    const show = () => {
      const target = this.host.querySelector<HTMLElement>(selector);
      // The reason stands below the head it belongs to
      for (const element of [target?.closest('.flow-row')?.querySelector('.flow-reason'), target]) element?.scrollIntoView?.({ block: 'nearest' });
      target?.focus();
      this.announcer.announce(message);
    };
    // A sentence follows from getters of getters, which render several tasks later
    void tasksSettled().then(show, show);
  }

  activateFlowStep = (step: FlowStep): void => {
    if (step.link === 'component') this.goToHop(step);
    else if (step.link === 'row') this.showFlowRow(step.property);
    else if (step.link === 'sources') void this.openFlowMember(step.property);
  };

  /** Selects the step's component; in the panel its row for the property opens and takes focus */
  private goToHop({ componentId, property }: FlowStep): void {
    if (!componentId || this.readonly) return;
    this.pendingFlowFocus = this.selectComponent && property ? { componentId, property } : null;
    this.selectComponent?.(componentId);
  }

  private async openFlowMember(member: string): Promise<void> {
    const id = this.componentKey;
    if (!id || this.readonly) return;
    const error = await this.openMember(member, 'sources');
    if (error) this.announcer.announce(error);
  }

  /** Opens a method or getter of the component; answers what went wrong */
  async openMember(member: string, place: 'sources' | 'editor'): Promise<string | null> {
    const id = this.componentKey;
    if (!id) return COMPONENT_GONE;
    if (place === 'editor') {
      const opened = await this.editor.open({ kind: 'member', id, member, componentName: this.component?.name });
      if (opened.ok) return null;
      this.editor.dropNote();
      return couldNotOpenInEditor(member, opened.message);
    }
    const result = await this.debugHost.openMemberSource(id, member);
    return result === true ? null : couldNotOpen(member, result);
  }

  private applyDI(di: EnhancedDISnapshot | DISnapshot | null): void {
    if (di && 'version' in di) {
      this.enhancedDI = di as EnhancedDISnapshot;
      this.dependencies = null;
      this.injectedServices = mergeInjected(this.enhancedDI);
    } else {
      this.enhancedDI = null;
      this.injectedServices = [];
      this.dependencies = (di as DISnapshot | null) ?? null;
    }
  }

  clearEnhancedInfo(): void {
    this.isLoading = false;
    this.sectionErrors = { ...emptyErrors(), reactivity: this.sectionErrors.reactivity };
    this.lifecycleHooks = null;
    this.computedProperties = [];
    this.currentComputed = [];
    this.dependencies = null;
    this.enhancedDI = null;
    this.injectedServices = [];
    this.routeInfo = null;
    this.slotInfo = null;
    this.templateSnapshot = null;
    this.definition = null;
    this.scopeChain = null;
    this.expandedBindingIds = {};
    this.expandedControllerIds = {};
  }

  // Property filter

  get filtered(): FilteredSections {
    const query = this.propertyFilter.trim().toLowerCase();
    const attributes = query
      ? this.attributes.map((attr) => ({ ...attr, bindables: matching(attr.bindables, query) })).filter((attr) => attr.bindables.length)
      : this.attributes;
    const attributeTotal = this.attributes.reduce((total, attr) => total + (attr.bindables?.length ?? 0), 0);
    const attributeKept = attributes.reduce((total, attr) => total + (attr.bindables?.length ?? 0), 0);
    const computed = section(this.computedProperties, query, nameMatches);
    const sections = {
      bindables: section(this.component?.bindables, query),
      properties: section(this.component?.properties, query),
      context: section(this.component?.overrideContext?.filter((row) => !REPEAT_FLAGS.includes(row.name)), query),
      controller: section(this.component?.controller?.properties, query),
      computed: { ...computed, shown: query ? computed.shown : this.showComputed },
      attributes: { rows: attributes, count: query ? `${formatNumber(attributeKept)} of ${formatNumber(attributeTotal)}` : formatNumber(this.attributes.length), shown: attributes.length > 0 },
    };
    const matches = attributeKept + [sections.bindables, sections.properties, sections.context, sections.controller, sections.computed].reduce((total, s) => total + s.rows.length, 0);
    return { ...sections, query, matches, none: !!query && !Object.values(sections).some((s) => s.shown) };
  }

  get filterCount(): string {
    const { query, matches } = this.filtered;
    return query ? matchesText(matches) : '';
  }

  /** The item first, then $index and $length; the flags stand in the scope chain */
  get contextRows(): Property[] {
    return [...this.filtered.context.rows].sort((a, b) => contextRank(a.name) - contextRank(b.name));
  }

  focusFirstRow(): void {
    this.sections?.querySelector<HTMLElement>('.property-row[tabindex="0"], .section-header')?.focus();
  }

  clearFilter(): void {
    this.propertyFilter = '';
    this.filterInput?.focus();
  }

  // Watch and Break counts

  get bindablesWatched(): number {
    return this.readonly ? 0 : countWatched(this.component?.bindables);
  }

  get propertiesWatched(): number {
    return this.readonly ? 0 : countWatched(this.component?.properties);
  }

  get attributesWatched(): number {
    return this.readonly ? 0 : this.attributes.reduce((total, attr) => total + countWatched(attr.bindables), 0);
  }

  private get computedWatchCount(): number {
    return countWatched(this.computedProperties.map(({ row }) => row));
  }

  get computedWatched(): number {
    return this.readonly ? 0 : this.computedWatchCount;
  }

  readonlyChanged(readonly: boolean): void {
    if (!readonly) return;
    const count = countWatched(this.component?.bindables) + countWatched(this.component?.properties) + this.computedWatchCount + this.attributes.reduce((total, attr) => total + countWatched(attr.bindables), 0);
    if (!count) return;
    const text = `Stopped ${count} watches on ${this.component?.name ?? 'component'}: it is no longer on the page.`;
    // Both bindables follow the same change; the queued task runs after both are set
    queueTask(() => this.finding || this.announcer.announce(text));
  }

  get hasLifecycleHooks(): boolean {
    return (this.lifecycleHooks?.hooks?.length ?? 0) > 0;
  }

  get showLifecycle(): boolean {
    return this.hasLifecycleHooks || !!this.sectionErrors.lifecycle;
  }

  get hasComputedProperties(): boolean {
    return this.computedProperties.length > 0;
  }

  get showComputed(): boolean {
    return this.hasComputedProperties || !!this.sectionErrors.computed;
  }

  get hasDependencies(): boolean {
    return (this.dependencies?.dependencies?.length ?? 0) > 0;
  }

  get isEnhancedDI(): boolean {
    return !!this.enhancedDI;
  }

  get hasContainerHierarchy(): boolean {
    return !!this.enhancedDI?.containerHierarchy && this.injectedServices.length > 0;
  }

  get canShowContainer(): boolean {
    return !!this.showContainer && this.nodeType === 'custom-element' && !this.readonly && !!this.componentKey;
  }

  get canShowRegistration(): boolean {
    return !!this.showRegistration && this.canShowContainer;
  }

  showDependency(dep: EnhancedDependencyInfo): void {
    const id = this.componentKey;
    // From the container that answers ("from Root container"), not the nearest one that registers the key
    const owner = dep.answeredBy;
    // The Aurelia 1 root container carries no owner id, so the Services tab starts from the app root instead of the nearer registration
    if (id && this.canShowRegistration) this.showRegistration!(owner?.ownerId ?? id, this.component?.name ?? id, dep.registrationName ?? dep.name, !!owner?.isRoot && !owner.ownerId);
  }

  showOwnContainer(): void {
    this.isMoreOpen = false;
    const id = this.componentKey;
    if (id && this.canShowContainer) this.showContainer!(id, this.component?.name ?? id);
  }

  get containerAncestorsReversed(): ContainerInfo[] {
    const ancestors = this.enhancedDI?.containerHierarchy?.ancestors ?? [];
    return [...ancestors].reverse();
  }

  selectOwner(owner: Pick<ContainerInfo, 'ownerId'>): void {
    if (owner.ownerId) this.selectComponent?.(owner.ownerId);
  }

  /** Link labels name Components only in the panel; the Elements pane selects in itself */
  get selectSuffix(): string {
    return this.surface === 'panel' ? ' in Components' : '';
  }

  get canShowInRouter(): boolean {
    return !!this.showInRouter && !!this.componentKey && !this.readonly;
  }

  /** The built-in Validation section found a controller on this component */
  get canShowValidation(): boolean {
    return !!this.showValidation && !!this.componentKey && !this.readonly && !!this.pluginResults['au:validation']?.content;
  }

  showInValidation(): void {
    const id = this.componentKey;
    if (id && this.canShowValidation) this.showValidation!(id);
  }

  showRouteInRouter(): void {
    const id = this.componentKey;
    if (id && this.canShowInRouter) this.showInRouter!(id);
  }

  async revealSlot(slot: SlotInfo, index: number): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    const name = slot.name || 'default';
    const result = await this.debugHost.revealSlot(id, index);
    if (result === true) this.announcer.announce(`Revealed the ${name} slot content in Elements`);
    else if (isHookCallError(result)) this.announcer.announce(result.error === 'empty' ? 'This slot has no content on the page anymore.' : couldNot('reveal the slot content in Elements', result.error));
    else this.announcer.announce(COMPONENT_GONE);
  }

  get currentContainerLabel(): string {
    return this.enhancedDI?.containerHierarchy?.current?.ownerName || this.headerName || 'this component';
  }

  get diUnavailable(): boolean {
    return (this.enhancedDI ?? this.dependencies)?.unavailableReason === 'build';
  }

  get showDISection(): boolean {
    return this.injectedServices.length > 0 || this.hasDependencies || this.diUnavailable || !!this.sectionErrors.dependencies;
  }

  readonly keyKinds = KEY_KINDS;

  get hasRouteInfo(): boolean {
    return !!this.routeInfo?.currentRoute;
  }

  get showRoute(): boolean {
    return this.hasRouteInfo || !!this.sectionErrors.route;
  }

  get hasSlots(): boolean {
    return (this.slotInfo?.slots?.length ?? 0) > 0;
  }

  // Scope chain

  get showScopeChain(): boolean {
    return (this.scopeChain?.frames.length ?? 0) > 1 || !!this.sectionErrors.scope;
  }

  get scopeIntro(): string {
    const node = this.componentKey === BINDING_CONTEXT_KEY || this.contextTag ? domPathOf(this.component)?.split(' > ').pop()?.split(':')[0] : undefined;
    if (node) return `Bindings on <${node}> look up names in these scopes, nearest first.`;
    return `Bindings on <${this.component?.name ?? ''}> look up names in these scopes, nearest first. The component's own template sees only its view-model.`;
  }

  get scopeFrames(): ScopeFrameView[] {
    const frames = this.scopeChain?.frames ?? [];
    return frames.map((frame, index) => scopeFrameView(frame, index, frames[index - 1], this.isOwnFrame(frame, index), this.canEdit));
  }

  toggleScopeFrame(key: number): void {
    this.scopeExpanded[key] = !this.scopeExpanded[key];
  }

  selectFrame(frame: ScopeFrameView): void {
    if (frame.componentId) this.selectComponent?.(frame.componentId);
  }

  private isOwnFrame(frame: ScopeFrame, index: number): boolean {
    return index === 0 && !!frame.componentId && frame.componentId === this.componentKey;
  }

  // Every frame starts open but the own one and the nearest item frame, whose values Repeat context shows
  private initialScopeExpansion(): Record<number, boolean> {
    const frames = this.scopeChain?.frames ?? [];
    const item = frames.findIndex((frame) => frame.kind === 'repeat' || frame.kind === 'with');
    return Object.fromEntries(frames.map((frame, index) => [index, index !== item && !this.isOwnFrame(frame, index)]));
  }

  get showSlots(): boolean {
    return this.hasSlots || !!this.sectionErrors.slots;
  }

  get activeSlotCount(): number {
    return this.slotInfo?.slots?.filter((s) => s.hasContent).length ?? 0;
  }

  // Template debugger

  get hasTemplateInfo(): boolean {
    return this.templateBindingsCount > 0 || this.templateControllersCount > 0;
  }

  get showDefinition(): boolean {
    return !!this.definition || !!this.sectionErrors.definition;
  }

  /** Only what says something: no row for "no", "none" or 0; Watches has its own row */
  get definitionRows(): DefinitionRow[] {
    const d = this.definition;
    if (!d) return [];
    const row = (label: string, value: string | false | null | undefined, title: string | null = null): DefinitionRow[] => (value ? [{ label, value, title }] : []);
    return [
      row('Name', d.name || '–'),
      row('Aliases', d.aliases?.join(', ')),
      row('Containerless', d.containerless && 'Yes'),
      row('Shadow DOM', d.shadow !== 'none' && d.shadow),
      d.ssr === 'adopted' ? row('Server HTML', 'Adopted', 'This element took over the HTML the server sent') : row('Server HTML', d.ssr && 'Rendered in the browser', 'Created on the client after hydration'),
      row('Native <slot>', d.hasSlots && 'Yes', 'Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.'),
      row('Capture', d.capture && 'Yes'),
      row('Registered resources', d.dependencies?.length ? String(d.dependencies.length) : null, d.dependencies?.join(', ')),
    ].flat();
  }

  get watchRows(): WatchRow[] {
    return (this.definition?.watches ?? []).map((watch, index) => ({ index, expression: watch.expression, name: watch.callback ?? '(anonymous)', isMember: watch.callbackIsMember }));
  }

  get showTemplate(): boolean {
    return this.hasTemplateInfo || !!this.sectionErrors.template;
  }

  get templateBindings(): TemplateBinding[] {
    const bindings = this.templateSnapshot?.bindings ?? [];
    const own = this.ownBindingIds;
    return Object.keys(own).length ? [...bindings.filter((b) => own[b.id]), ...bindings.filter((b) => !own[b.id])] : bindings;
  }

  get ownBindingIds(): Record<string, true> {
    const ids: Record<string, true> = {};
    if (this.contextTag) for (const binding of this.ownBindings ?? []) if (binding.id) ids[binding.id] = true;
    return ids;
  }

  get ownBindingTitle(): string {
    return `Binds ${this.contextTag}, the selected element`;
  }

  /** The first three, as written, with the separator after each */
  get ownBindingsShown(): { text: string; sep: string }[] {
    const shown = this.contextTag ? (this.ownBindings ?? []).slice(0, 3) : [];
    return shown.map((binding, i) => ({ text: writtenBinding(binding), sep: i < shown.length - 1 ? ', ' : '' }));
  }

  get ownBindingsMore(): string {
    const more = (this.ownBindings?.length ?? 0) - 3;
    return more > 0 ? ` and ${more} more` : '';
  }

  get templateControllers(): TemplateControllerInfo[] {
    return this.templateSnapshot?.controllers ?? [];
  }

  get templateCount(): number {
    return this.templateBindingsCount + this.templateControllersCount;
  }

  get templateBindingsCount(): number {
    return this.templateSnapshot?.bindings?.length ?? 0;
  }

  get templateControllersCount(): number {
    return this.templateSnapshot?.controllers?.length ?? 0;
  }

  toggleBindingExpand(binding: TemplateBinding): void {
    this.expandedBindingIds[binding.id] = !this.expandedBindingIds[binding.id];
  }

  toggleControllerExpand(controller: TemplateControllerInfo): void {
    this.expandedControllerIds[controller.id] = !this.expandedControllerIds[controller.id];
  }

  bindingTypeLabel(type: string): string {
    return BINDING_TYPE_LABELS[type] ?? type;
  }

  bindingModeLabel(mode: string | undefined): string {
    return mode ?? 'toView';
  }

  bindingModeTitle(binding: TemplateBinding): string {
    if (binding.type === 'listener') return 'event → handler';
    return modeTitle(binding.mode ?? 'toView', binding.toComponent ? 'component' : 'element');
  }

  bindingModeClass(mode: string | undefined): string {
    return BINDING_MODE_CLASSES[mode ?? 'toView'] ?? BINDING_MODE_CLASSES.toView;
  }

  formatBindingValue(value: unknown, type: string): string {
    return PREVIEW_TYPES.has(type) && typeof value === 'string' ? value : formatExpandedValue(value);
  }

  isConditionalController(controller: TemplateControllerInfo): boolean {
    return controller.type === 'if' || controller.type === 'else';
  }

  hasRepeatItems(controller: TemplateControllerInfo): boolean {
    return controller.type === 'repeat' && (controller.items?.length ?? 0) > 0;
  }

  // Expression evaluation

  get canEvaluate(): boolean {
    return !!this.componentKey && this.expressionInput.trim().length > 0;
  }

  // shortcut: completes only at the end of the input, not at a caret in the middle; upgrade if users ask
  get completionQuery(): { path: string[]; prefix: string; key: string } | null {
    const match = COMPLETION_PATTERN.exec(this.expressionInput);
    if (!match || !this.componentKey) return null;
    const path = match[1].split('.').filter(Boolean);
    return { path, prefix: match[2], key: `${this.componentKey} ${path.join('.')}` };
  }

  get completions(): MemberName[] {
    const query = this.completionOpen ? this.completionQuery : null;
    if (!query || query.key !== this.membersFor) return [];
    const prefix = query.prefix.toLowerCase();
    return this.members.filter((member) => member.name.toLowerCase().startsWith(prefix)).slice(0, COMPLETION_LIMIT);
  }

  get activeCompletionId(): string | null {
    return this.completions.length ? `evaluate-opt-${this.completionIndex}` : null;
  }

  async onExpressionInput(): Promise<void> {
    const query = this.completionQuery;
    this.completionIndex = 0;
    this.completionOpen = !!query;
    if (!query || (query.key === this.membersFor && query.prefix)) return;
    const members = await this.debugHost.getMemberNames(this.componentKey!, query.path);
    if (this.completionQuery?.key !== query.key) return;
    this.members = members;
    this.membersFor = query.key;
  }

  acceptCompletion(member: MemberName): void {
    const query = this.completionQuery;
    if (!query) return;
    const head = this.expressionInput.slice(0, this.expressionInput.length - query.prefix.length) + member.name;
    this.expressionInput = member.fn ? `${head}()` : head;
    this.completionOpen = false;
    if (member.fn) queueTask(() => this.expressionInputEl?.setSelectionRange(head.length + 1, head.length + 1));
  }

  pickCompletion(member: MemberName, event: MouseEvent): void {
    event.preventDefault();
    this.acceptCompletion(member);
  }

  closeCompletion(): void {
    this.completionOpen = false;
  }

  onExpressionKeydown(event: KeyboardEvent): void {
    if (event.ctrlKey && event.key === ' ') {
      event.preventDefault();
      if (!this.completionQuery) this.expressionInput = this.expressionInput.replace(BARE_WORD, '$1this.$2');
      void this.onExpressionInput();
      return;
    }
    const options = this.completions;
    if (options.length && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
      event.preventDefault();
      this.completionIndex = (this.completionIndex + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length;
      return;
    }
    const active = options[this.completionIndex];
    const typedInFull = active && !active.fn && active.name === this.completionQuery?.prefix;
    if (active && (event.key === 'Tab' || (event.key === 'Enter' && !typedInFull))) {
      event.preventDefault();
      this.acceptCompletion(active);
      return;
    }
    if (typedInFull) this.completionOpen = false;
    if (options.length && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.completionOpen = false;
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      this.evaluateExpression();
    }
  }

  async evaluateExpression(): Promise<void> {
    const expression = this.expressionInput.trim();
    const componentKey = this.componentKey;
    if (!expression) return;

    this.expressionError = '';
    this.expressionResult = '';
    this.expressionResultType = '';
    this.resultExpression = expression;

    if (!componentKey) {
      this.expressionError = 'No component selected';
      return;
    }

    if (!this.expressionHistory.includes(expression)) {
      this.expressionHistory = [expression, ...this.expressionHistory.slice(0, EXPRESSION_HISTORY_LIMIT - 1)];
    }

    const result = await this.debugHost.evaluateExpression(componentKey, expression);
    if (componentKey !== this.componentKey) return;
    if (!result.success) {
      this.expressionError = this.withThisHint(evaluateErrorText(result.error || 'Evaluation failed'));
      return;
    }

    this.expressionResultType = result.type || typeof result.value;
    this.expressionResult = this.formatBindingValue(result.value, this.expressionResultType);
  }

  async logExpression(): Promise<void> {
    const expression = this.resultExpression || this.expressionInput.trim();
    const componentKey = this.componentKey;
    if (!expression || !componentKey) return;
    this.expressionError = '';
    const result = await this.debugHost.logExpression(componentKey, expression);
    if (isHookCallError(result)) this.expressionError = evaluateErrorText(result.error);
    else this.announcer.announce('Logged to console');
  }

  originChanged(origin: string | null, previous: string | null): void {
    if (previous && origin !== previous) this.expressionHistory = [];
  }

  private withThisHint(error: string): string {
    const name = /^(\w+) is not defined$/.exec(error)?.[1];
    const component = this.component;
    const known = name && [...(component?.bindables ?? []), ...(component?.properties ?? []), ...this.computedProperties].some((p) => p.name === name);
    return known ? `${error}. Did you mean this.${name}?` : error;
  }

  selectHistoryExpression(expression: string): void {
    this.expressionInput = expression;
  }

  clearExpressionResult(): void {
    this.expressionResult = '';
    this.expressionResultType = '';
    this.expressionError = '';
  }

  get noPropertyText(): string {
    return noMatch('properties', this.filtered.query);
  }

  // Console references

  get consoleRef(): string | null {
    return this.consoleSlot === null || this.consoleSlot === undefined ? null : `$au${this.consoleSlot}`;
  }

  readonly notBoundText = NOT_BOUND;

  /** Properties whose only bindings are fromView, once Reactivity has loaded */
  get fromViewFields(): string[] {
    return (this.dataFlow?.chains ?? []).filter(fromViewOnly).map((chain) => chain.property);
  }

  get injectedFields(): string[] {
    return this.injectedServices.flatMap((service) => (service.field ? [service.field] : []));
  }

  /** The panel's selected tree row already shows the slot */
  get consoleLine(): string | null {
    return this.surface === 'panel' ? null : this.consoleRef;
  }

  get canLog(): boolean {
    return !!this.component?.instanceId;
  }

  get componentLogTarget(): ConsoleLogTarget | null {
    const id = this.component?.instanceId;
    return id ? { kind: 'component', componentId: id } : null;
  }

  get contextLogTarget(): ConsoleLogTarget | null {
    const id = this.component?.instanceId;
    return id ? { kind: 'context', componentId: id } : null;
  }

  logComponent(): Promise<void> {
    this.isMoreOpen = false;
    return this.log([], this.component?.name ?? '');
  }

  onConsoleDetached(): void {
    this.setNavNotice(COMPONENT_GONE);
  }

  private async log(path: ConsolePathSegment[], name: string): Promise<void> {
    const target = this.componentLogTarget;
    if (!target) return;
    const result = await this.debugHost.logToConsole(target, path, formatPath(this.component?.name ?? '', path));
    if (isHookCallError(result)) {
      if (result.error === 'detached') this.onConsoleDetached();
      else this.announcer.announce(couldNot(`log ${name}`, result.error));
      return;
    }
    if (!result.found) {
      this.announcer.announce(`${name} no longer exists`);
      return;
    }
    this.announcer.announce(`Logged ${name} to console`);
  }

  // Export and reveal

  async exportComponentAsJson(): Promise<void> {
    this.isMoreOpen = false;
    if (!this.component) return;

    const exportData = {
      meta: {
        name: this.component.name,
        type: this.nodeType,
        key: this.component.key,
        exportedAt: new Date().toISOString(),
      },
      bindables: serializeProperties(this.component.bindables),
      properties: serializeProperties(this.component.properties),
      overrideContext: serializeProperties(this.component.overrideContext),
      customAttributes: this.attributes.map((attr) => ({
        name: attr.name,
        bindables: serializeProperties(attr.bindables),
        properties: serializeProperties(attr.properties),
      })),
    };

    const failure = await writeClipboard(stringifyHidden(exportData, readHidePattern()), 'the component');
    if (failure) this.setNavNotice(failure);
    else this.announcer.announce('Copied component as JSON');
  }

  // Source navigation: Reveal in Elements and Open in Sources, both by component id

  get revealUnavailable(): boolean {
    return this.readonly || this.cached;
  }

  private get detached(): boolean {
    return this.readonly && !this.cached;
  }

  /** Hooks that do not report the class can never open it, so the actions are not shown */
  get showOpenActions(): boolean {
    return this.definition?.hasType !== false;
  }

  get showReveal(): boolean {
    return !this.cached && this.surface !== 'elements';
  }

  get showSourcesAction(): boolean {
    return this.showOpenActions && this.surface !== 'sources';
  }

  get openUnavailable(): boolean {
    return this.detached || !this.showOpenActions;
  }

  get revealDisabled(): 'true' | null {
    return this.revealUnavailable || this.navBusy === 'reveal' ? 'true' : null;
  }

  get scrollDisabled(): 'true' | null {
    return this.revealUnavailable || this.navBusy === 'scroll' ? 'true' : null;
  }

  get openDisabled(): 'true' | null {
    return this.openUnavailable || this.navBusy === 'open' ? 'true' : null;
  }

  readonly troubleshootingUrl = TROUBLESHOOTING_URL;

  get revealTitle(): string {
    return this.detached ? COMPONENT_GONE : 'Reveal the host element in the Elements panel (Alt+E)';
  }

  get openTitle(): string {
    return this.detached ? COMPONENT_GONE : 'Open the component class in Sources (Alt+O)';
  }

  get editorDisabled(): 'true' | null {
    return this.openUnavailable || this.navBusy === 'editor' ? 'true' : null;
  }

  get editorTitle(): string {
    if (this.openUnavailable) return this.openTitle;
    return this.editor.titleOf('Open the component class', 'Alt+Shift+O');
  }

  get hookRows(): Array<{ name: string; implemented: boolean; isAsync: boolean; router?: boolean; label: string; sourcesTitle: string; editorTitle: string; classRows: HookClassRow[] }> {
    const owner = this.component?.name ?? 'component';
    return (this.lifecycleHooks?.hooks ?? []).filter((hook) => hook.implemented || hook.classes?.length).map((hook) => ({
      ...hook,
      label: hook.router ? `router hook ${hook.name}` : hook.name,
      sourcesTitle: `Open ${owner}.${hook.name}() in Sources`,
      editorTitle: this.editor.titleOf(`Open ${owner}.${hook.name}()`),
      classRows: (hook.classes ?? []).map(({ name, index }) => {
        const method = `${name}.${hook.name}()`;
        return { hook: hook.name, index, method, text: `${hook.implemented ? 'also runs' : 'runs'} ${method}` };
      }),
    }));
  }

  get memberEditorReason(): string | null {
    return this.editor.unavailableReason;
  }

  /** A computed getter, a listener's method or a watch callback; `watchIndex` opens a function callback by its place in the watch list */
  async openMemberInSources(section: MemberSection, name: string, watchIndex: number | null = null): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.memberErrors = {};
    const result = watchIndex === null ? await this.debugHost.openMemberSource(id, name) : await this.debugHost.openWatchSource(id, watchIndex);
    if (result === true || id !== this.componentKey) return;
    this.memberErrors = { [section]: couldNotOpen(name, result) };
  }

  async openMemberInEditor(section: MemberSection, name: string, watchIndex: number | null = null): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.memberErrors = {};
    const componentName = this.component?.name;
    const opened = await this.editor.open(watchIndex === null ? { kind: 'member', id, member: name, componentName } : { kind: 'watch', id, index: watchIndex, componentName });
    if (opened.ok || id !== this.componentKey || this.editor.unavailableReason) return;
    this.memberErrors = { [section]: couldNotOpenInEditor(name, opened.message) };
    this.editor.dropNote();
  }

  async openHookInSources(hook: string, hookClass?: HookClassRow): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.hookError = null;
    const result = hookClass ? await this.debugHost.openLifecycleHook(id, hook, hookClass.index) : await this.debugHost.openLifecycleHook(id, hook);
    if (result === true || id !== this.componentKey) return;
    const what = hookClass?.method ?? hook;
    this.hookError = couldNotOpen(what, result);
  }

  async openHookInEditor(hook: string, hookClass?: HookClassRow): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.hookError = null;
    const opened = await this.editor.open(hookClass ? { kind: 'lifecycle', id, hook, classIndex: hookClass.index } : { kind: 'lifecycle', id, hook, componentName: this.component?.name });
    if (opened.ok || id !== this.componentKey || this.editor.unavailableReason) return;
    this.hookError = couldNotOpenInEditor(hookClass?.method ?? hook, opened.message);
    this.editor.dropNote();
  }

  openInEditor(): Promise<void> {
    return this.navigate('editor');
  }

  /** Right after a pick the sections still belong to the component before, so they cannot say that there is nothing to open. A pick inside an if or repeat opens the component around it, not the class of Aurelia */
  openPickedInEditor(): Promise<void> {
    return this.navigate('editor', true);
  }

  nodeTypeChanged(): void {
    void this.loadTemplateFile();
  }

  // Scans the page scripts and their source maps, so it waits until a template entry could be shown
  private async loadTemplateFile(): Promise<void> {
    const id = this.nodeType === 'custom-element' ? this.componentKey : null;
    if (id === this.templateKey) return;
    this.templateKey = null;
    this.templateFile = null;
    const name = this.component?.name;
    if (!id || !name || this.detached || !(this.isMoreOpen || this.expandedSections.definition)) return;
    this.templateKey = id;
    try {
      const found = await this.debugHost.findTemplate(id, name);
      if (id === this.templateKey) this.templateFile = found;
    } catch {
      if (id === this.templateKey) this.templateKey = null;
    }
  }

  get templateName(): string {
    const file = this.templateFile?.file;
    return file ? ('relative' in file ? file.relative : file.absolute).split('/').pop()! : '';
  }

  get templateEditorTitle(): string {
    return this.editor.titleOf(`Open template ${this.templateName}`);
  }

  async openTemplateInSources(): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const url = this.templateFile?.url;
    if (!id || !url) return;
    this.setNavNotice(null);
    const result = await this.debugHost.openTemplateInSources(url);
    if (result !== true && id === this.componentKey) this.setNavNotice(couldNotOpen('the template', result));
  }

  async openTemplateInEditor(): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const file = this.templateFile?.file;
    if (!id || !file) return;
    this.setNavNotice(null);
    const opened = await this.editor.open({ kind: 'template', file });
    if (!opened.ok && id === this.componentKey && !this.editor.unavailableReason) this.setNavNotice(couldNotOpenInEditor('the template', opened.message));
    else if (opened.ok && id === this.componentKey) this.showHandOver(opened.message);
  }

  async openErrorSiteInEditor(entry: ErrorEntry): Promise<void> {
    if (entry.site) await this.editor.open({ kind: 'site', site: entry.site });
  }

  revealInElements(): Promise<void> {
    return this.navigate('reveal');
  }

  openInSources(): Promise<void> {
    return this.navigate('open');
  }

  scrollIntoView(): Promise<void> {
    return this.navigate('scroll');
  }

  onMenuKeydown(event: KeyboardEvent): boolean {
    return menuKeydown(event, () => { this.isMoreOpen = false; });
  }

  onMenuFocusout(event: FocusEvent): void {
    if (focusLeavesMenu(event)) this.isMoreOpen = false;
  }

  private async navigate(action: NavAction, picked = false): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const unavailable = action === 'open' ? this.openUnavailable : action === 'editor' ? !!this.editorDisabled : this.revealUnavailable;
    if (!id || (unavailable && !picked) || this.navBusy) return;
    this.navBusy = action;
    this.setNavNotice(null);
    this.highlighter.clear();
    if (action === 'editor') {
      const componentName = this.component?.name;
      const around = picked ? await this.debugHost.componentAround(id) : null;
      const opened = await this.editor.open({ kind: 'component', id: around?.id ?? id, componentName: around?.name ?? componentName });
      this.navBusy = null;
      if (!opened.ok && id === this.componentKey) this.setNavNotice(opened.choices ? opened.message : `${NAV_FAILED.editor}: ${opened.message}`, { choices: opened.choices });
      else if (id === this.componentKey) this.showHandOver(opened.message);
      return;
    }
    const result = await (action === 'reveal' ? this.debugHost.revealInElements(id) : action === 'open' ? this.debugHost.openInSources(id) : this.debugHost.scrollIntoView(id));
    this.navBusy = null;
    if (result === true || id !== this.componentKey) return;
    const gone = action !== 'open' && (action === 'reveal' ? result === false : isHookCallError(result) && result.error === 'gone');
    if (gone) this.setNavNotice(COMPONENT_GONE, { gone: !!this.selectParent });
    else this.setNavNotice(isHookCallError(result) ? `${NAV_FAILED[action]}: ${result.error}` : NAV_ERRORS[action]);
  }

  get shownNavChoices(): EditorFileChoice[] {
    return this.navChoices.slice(0, MAX_CHOICES);
  }

  get moreNavChoices(): string {
    const more = this.navChoices.length - MAX_CHOICES;
    return more > 0 ? `and ${more} more. Turn on source maps so the exact file can be found.` : '';
  }

  async openChoice(choice: EditorFileChoice): Promise<void> {
    const id = this.componentKey;
    const opened = await this.editor.openFile(choice);
    if (id === this.componentKey) this.setNavNotice(opened.ok ? null : `${NAV_FAILED.editor}: ${opened.message}`);
  }

  async selectGoneParent(): Promise<void> {
    const id = this.componentKey;
    if (!id || !this.selectParent) return;
    const found = await this.selectParent(id);
    if (id === this.componentKey) this.setNavNotice(found ? null : NO_PARENT_NOTICE);
  }

  // A link handed to the editor with no answer back may open nothing, so the message stays in sight for a while
  private showHandOver(message: string): void {
    if (message.startsWith('Opened ')) return;
    this.navInfo = message;
    this.editor.dropNote();
    if (this.navInfoTimer) clearTimeout(this.navInfoTimer);
    this.navInfoTimer = setTimeout(() => {
      this.navInfo = null;
      this.navInfoTimer = null;
    }, HAND_OVER_MS);
  }

  private setNavNotice(message: string | null, extras: { choices?: EditorFileChoice[]; gone?: boolean } = {}): void {
    this.navInfo = null;
    this.navError = message;
    if (message) this.editor.dropNote();
    this.navChoices = extras.choices ?? [];
    this.navGone = !!extras.gone;
  }
}
