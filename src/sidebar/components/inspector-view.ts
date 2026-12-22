import { TROUBLESHOOTING_URL } from './state-notice';
import { bindable, INode, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../di';
import { IHighlightService } from '../highlight-service';
import { IAnnouncer } from '../announcer';
import { IEditorOpener } from '../editor-opener';
import { focusLeavesMenu, isLogShortcut, menuKeydown, watchAnnouncement, type WatchKind } from './property-list';
import type { EditorFileChoice } from '../editor-open';
import type { LocatedFile } from '../source-locator';
import { withinTimeout, type MemberName, type SidebarDebugHost } from '../sidebar-debug-host';
import { stringifyHidden } from '../../shared/hide-secrets';
import { isFindShortcut } from '../../shared/shortcuts';
import type { DependencyOwner, ElementBinding, EnhancedDependencyInfo, PluginActionResult, PluginInfo, PluginResult } from '../../shared/types';
import { BINDING_TYPE_LABELS, writtenBinding, formatExpandedValue, formatPath, formatTimestamp, modeTitle, observeTitle, valuesText, propertyMatches, serializeProperties, siteLabel, typeClass } from '../format';
import { PREF_SECTIONS, readHidePattern, readPref, starKeyOf, writePref } from '../preferences';
import {
  ComputedPropertyInfo,
  ConsoleLogTarget,
  ConsolePathSegment,
  ContainerInfo,
  DISnapshot,
  DIUnavailableReason,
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
  DataFlowChain,
  DataFlowHop,
  DataFlowListener,
  DataFlowSnapshot,
  RecentUpdate,
  type ScopeChain,
  type ScopeChainTarget,
  type ScopeFrame,
  type ActivationSettledPayload,
  type PendingActivation,
  isHookCallError,
} from '../../shared/types';

type WatchedRow = Pick<Property, 'watch' | 'expandedValue'>;
const countWatched = (rows: WatchedRow[] | undefined): number =>
  rows?.reduce((total, row) => total + (row.watch?.log || row.watch?.break ? 1 : 0) + countWatched(row.expandedValue?.properties), 0) ?? 0;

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
  editorTitle: string;
}

export type LoadedSection = 'lifecycle' | 'computed' | 'reactivity' | 'scope' | 'dependencies' | 'route' | 'slots' | 'template' | 'definition';

type NavAction = 'reveal' | 'open' | 'scroll' | 'editor';
// A hook error names the failed action; a plain false gets the likely reason and one next step
const NAV_FAILED: Record<NavAction, string> = {
  reveal: 'Could not reveal the component in Elements',
  open: 'Could not open the component class in Sources',
  scroll: 'Could not scroll the component into view',
  editor: 'Could not open the component class in your editor',
};
const NAV_ERRORS: Record<Exclude<NavAction, 'editor'>, string> = {
  reveal: 'This component is no longer on the page. Select it again.',
  open: 'Could not open the component class in Sources. Reload the page with DevTools open and try again.',
  scroll: 'This component has nothing rendered to scroll to.',
};
const GONE_NOTICE = 'This component is no longer on the page.';
const NO_PARENT_NOTICE = 'Its parent is no longer on the page either. Select a component on the page.';
const MAX_CHOICES = 5;
const evaluateErrorText = (error: string): string => (error === 'csp' ? "This page's Content Security Policy blocks Evaluate." : error);

export const PENDING_TICK_MS = 1000;
const RECENT_UPDATES_THROTTLE_MS = 250;
export const DETACHED_NOTICE = 'Component is no longer attached. Select it again.';

const isEditable = (element: Element | null): boolean =>
  !!element && (element.matches('input, textarea, select') || (element as HTMLElement).isContentEditable || element.closest('[contenteditable="true"], [contenteditable=""]') !== null);
const EXPRESSION_HISTORY_LIMIT = 10;
const COMPLETION_PATTERN = /(?:^|[^\w$.])this\.((?:[\w$]+\.)*)([\w$]*)$/;
const COMPLETION_LIMIT = 50;
const BARE_WORD = /(^|[^\w$.])([\w$]*)$/;
/** The hook sends these as preview text because inspectedWindow.eval cannot return them by value */
const PREVIEW_TYPES = new Set(['bigint', 'symbol', 'number']);
// The hook's error log keeps 200 as well
const ERROR_CAP = 200;

interface ErrorItem {
  entry: ErrorEntry;
  time: string;
  siteName: string;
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
  computed: false,
  reactivity: false,
  scope: false,
  dependencies: true,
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

const MISSING = '–';
const yesNo = (value: boolean | null): string => (value === null ? MISSING : value ? 'Yes' : 'No');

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
    rows: frame.rows.map((row) => (frame.hidden.includes(row.name) ? { ...row, tag: { text: 'hidden', title: `A nearer scope also has ${row.name}; bindings read that one.` } } : row)),
  };
}

export type MemberSection = 'computed' | 'definition' | 'template';

export interface WatchRow {
  index: number;
  expression: string;
  name: string;
  isMember: boolean;
  editorTitle: string;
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
/** A setter row shows "get set" as its property list tag, so it sits right after the value instead of after the hidden row actions; a getter nothing reads is not marked, since no view expects it to update */
export function kindTagged({ observe: raw, ...computed }: ComputedPropertyInfo): ComputedPropertyInfo {
  const observe = raw === 'none' ? undefined : raw;
  const row = computed.row && { ...computed.row, tag: { text: 'get set', title: 'Getter and setter' }, observe };
  return { ...computed, ...(observe && { observe }), ...(row && { row }) };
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
    title: [by && `from ${owner}${lifetime && ` · ${lifetime}`}`, shadowed.length && `also registered in ${shadowed.map(ownerLabel).join(', ')} (not used)`, row.resolverText, row.aka?.length && `a.k.a. ${row.aka.join(', ')}`].filter(Boolean).join('; '),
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

const DI_UNAVAILABLE_MESSAGES: Record<'none' | DIUnavailableReason, string> = {
  none: 'Injects no services.',
  build: 'Not available for this build.',
};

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
  return { rows: kept, count: query ? `${kept.length} of ${all.length}` : String(all.length), shown: kept.length > 0 };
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

function restorePluginSections(): Record<string, boolean> {
  const stored = readPref<Record<string, unknown>>(PREF_SECTIONS, (raw) => JSON.parse(raw), {});
  return Object.fromEntries(Object.entries(stored).filter(([key, value]) => key.startsWith(PLUGIN_PREFIX) && typeof value === 'boolean').map(([key, value]) => [key.slice(PLUGIN_PREFIX.length), value as boolean]));
}

function emptyErrors(): Record<LoadedSection, string | null> {
  return { lifecycle: null, computed: null, reactivity: null, scope: null, dependencies: null, route: null, slots: null, template: null, definition: null };
}

export const REACTIVITY_DEBOUNCE_MS = 150;
export const PLUGIN_REFRESH_MS = 500;
export const NAV_INFO_MS = 6000;
const FLOW_COLLAPSE_ABOVE = 8;
const REPEAT_FLAGS = ['$first', '$last', '$middle', '$even', '$odd'];
const contextRank = (name: string) => (name === '$index' ? 1 : name === '$length' ? 2 : name.startsWith('$') ? 3 : 0);

export interface FlowHopView {
  key: string;
  componentId: string | null;
  property: string;
  text: string;
  detail: string;
  note: string;
  /** Empty when it equals the row's own mode; the title then carries the mode */
  mode: string;
  modeTitle: string;
  title: string | null;
  reacts: string | null;
  depth: number;
  /** "and <n> more" in place of a hop for views past the read cap */
  more: string | null;
}

export interface FlowRowView {
  property: string;
  bindable: boolean;
  kind: 'bindable' | 'property' | 'getter';
  /** Why the view does not follow the property; null when Aurelia observes it */
  observeTitle: string | null;
  mode: string | null;
  modeTitle: string;
  summary: string;
  showFrom: boolean;
  notBound: boolean;
  from: FlowHopView[];
  /** A getter's reads; linked when the section has that row */
  reads: Array<{ name: string; linked: boolean }>;
  more: string | null;
  reacts: FlowListenerView[];
  to: FlowHopView[];
}

export interface FlowListenerView extends DataFlowListener {
  /** A getter with its own row: the button goes to that row instead of Sources */
  toRow: boolean;
  title: string;
}

const count = (n: number) => (n ? String(n) : 'none');

function hopView(hop: DataFlowHop, index: number, downstream: boolean, rowMode: string | null): FlowHopView {
  const reacts = downstream && hop.componentId && hop.listeners.length ? `reacts: ${hop.listeners.join(', ')}` : null;
  const modeTitleText = modeTitle(hop.mode, hop.componentId || !downstream ? 'component' : 'element');
  const sameMode = hop.mode === rowMode;
  return {
    key: `${index}:${hop.componentId ?? hop.componentName}:${hop.property}`,
    componentId: hop.componentId,
    property: hop.property,
    text: [hop.componentName, hop.property || hop.expression].filter(Boolean).join(' · '),
    detail: hop.binding ?? '',
    note: hop.note ?? '',
    mode: sameMode ? '' : hop.mode,
    modeTitle: modeTitleText,
    title: sameMode ? modeTitleText : null,
    reacts,
    depth: hop.depth ?? 0,
    more: hop.more ? `and ${hop.more} more` : null,
  };
}

/** A fromView binding in the component's own template: the child writes the property, so the value comes from there */
const writesBack = (hop: DataFlowHop) => hop.mode === 'fromView' && !hop.depth && !hop.controller;
const fromViewOnly = (chain: DataFlowChain) => chain.to.length > 0 && chain.to.every(writesBack);

function flowRows(snapshot: DataFlowSnapshot | null): FlowRowView[] {
  const chains = snapshot?.chains ?? [];
  const rows = new Set(chains.map((chain) => chain.property));
  return chains.map((chain) => {
    const from = [...chain.to.filter(writesBack), ...chain.from].map((hop, i) => hopView(hop, i, false, chain.mode));
    const to = chain.to.filter((hop) => !writesBack(hop));
    const parts = [`Reacts here: ${count(chain.reacts.length)}`, `Goes to: ${count(to.filter((hop) => !hop.controller && !hop.more).length)}`];
    if (chain.bindable || from.length) parts.unshift(from.length ? `Comes from ${from[0].text}` : 'not bound');
    return {
      property: chain.property,
      bindable: chain.bindable,
      kind: chain.bindable ? 'bindable' : chain.getter ? 'getter' : 'property',
      observeTitle: chain.getter && chain.observe === 'none' ? null : observeTitle(chain.property, chain.observe, snapshot?.v1Note ? 1 : 2, fromViewOnly(chain)),
      mode: chain.mode,
      modeTitle: modeTitle(chain.mode),
      summary: parts.join('; '),
      showFrom: chain.bindable || from.length > 0 || !!chain.reads?.length,
      notBound: chain.bindable && !from.length,
      from,
      reads: (chain.reads ?? []).map((name) => ({ name, linked: rows.has(name) })),
      more: chain.more ? `and ${chain.more} more` : null,
      reacts: chain.reacts.map((listener) => {
        const toRow = listener.kind === 'getter' && rows.has(listener.member);
        return { ...listener, toRow, title: toRow ? `Show the ${listener.member} row` : `Open ${listener.member} in Sources` };
      }),
      to: to.map((hop, i) => hopView(hop, i, true, chain.mode)),
    };
  });
}

export class InspectorView {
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
  @bindable updateHighlight = false;
  /** Turns Track updates on, like Alt+U */
  @bindable turnOnUpdates: (() => void) | null = null;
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
  computedProperties: ComputedPropertyInfo[] = [];
  dependencies: DISnapshot | null = null;
  enhancedDI: EnhancedDISnapshot | null = null;
  injectedServices: InjectedService[] = [];
  /** Dependency injection open for this component: the user's choice, closed on first selection when nothing is injected */
  diOpen = true;
  private diDefaultFor: string | null = null;
  routeInfo: RouteSnapshot | null = null;
  slotInfo: SlotSnapshot | null = null;
  templateSnapshot: TemplateSnapshot | null = null;
  definition: DefinitionInfo | null = null;
  templateFile: LocatedFile | null = null;
  private templateKey: string | null = null;
  dataFlow: DataFlowSnapshot | null = null;
  scopeChain: ScopeChain | null = null;
  scopeExpanded: Record<number, boolean> = {};
  flowExpanded: Record<string, boolean> = {};
  /** Newest first, built once per error so a push adds rows without rebuilding the shown ones */
  errorItems: ErrorItem[] = [];
  recentUpdates: RecentUpdate[] = [];
  timelineRecording = true;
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
  private filterOwnerKey: string | null = null;

  private readonly debugHost = resolve(IDebugHost);
  private readonly highlighter = resolve(IHighlightService);
  private readonly announcer = resolve(IAnnouncer);
  private readonly editor = resolve(IEditorOpener);
  // A window capture listener: the Components tab stays attached while another tab is shown, and a handled key never reaches the DevTools keyboard forwarder on document
  private readonly onShortcut = (event: KeyboardEvent) => {
    if (this.host.closest('[hidden]')) return;
    if (!event.altKey || event.ctrlKey || event.metaKey || !this.component || isEditable(document.activeElement)) return;
    if (event.shiftKey) {
      if (event.code !== 'KeyO') return;
      void this.openInEditor();
    } else if (isLogShortcut(event)) {
      const active = document.activeElement;
      if (event.defaultPrevented || active?.closest('.property-row')) return;
      void this.logComponent();
    } else if (event.code === 'KeyE' && this.showReveal) void this.revealInElements();
    else if (event.code === 'KeyO' && this.showSourcesAction) void this.openInSources();
    else if (event.code === 'KeyS' && this.canShowContainer) this.showOwnContainer();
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
    this.forceState = null;
    this.forceError = null;
    this.forceCase = this.component?.force?.forced ?? null;
    if (this.componentKey !== this.filterOwnerKey) {
      this.propertyFilter = '';
      this.isMoreOpen = false;
      this.builtInPropertiesOpen = false;
      this.clearExpressionResult();
      this.resultExpression = '';
      this.expressionInput = '';
      this.completionOpen = false;
    }
    this.filterOwnerKey = this.componentKey;
    this.setNavNotice(null);
    this.hookError = null;
    this.memberErrors = {};
    this.watchesOpen = false;
    this.clearReactivityTimer();
    this.clearPluginTimer();
    this.dataFlow = null;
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
    void this.loadErrors();
    void this.loadTemplateFile();
    void this.loadRecentUpdates();
    void this.loadPendingActivation();
    void this.loadPlugins();
  }

  updateHighlightChanged(): void {
    void this.loadRecentUpdates();
  }

  attached(): void {
    window.addEventListener('keydown', this.onShortcut, true);
  }

  detaching(): void {
    window.removeEventListener('keydown', this.onShortcut, true);
    this.clearReactivityTimer();
    this.clearPluginTimer();
    if (this.navInfoTimer) clearTimeout(this.navInfoTimer);
    if (this.recentUpdatesTimer) clearTimeout(this.recentUpdatesTimer);
    this.recentUpdatesTimer = null;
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

  get kindLabel(): string {
    if (this.component?.force || this.isBuiltInController) return 'template controller';
    return this.nodeType === 'custom-attribute' ? 'custom attribute' : 'custom element';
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
    if (id === 'dependencies') {
      this.diOpen = !this.diOpen;
      this.diDefaultFor = this.componentKey;
    }
    this.expandedSections[id] = id === 'dependencies' ? this.diOpen : !this.expandedSections[id];
    this.persistSections();
    if (id === 'updates') void this.loadRecentUpdates();
    if (id === 'definition') void this.loadTemplateFile();
    if (id !== 'reactivity' && id !== 'internals') return;
    if (this.canLoadReactivity) void this.loadReactivity();
    else this.clearReactivityTimer();
  }

  get internalsOpen(): boolean {
    return this.expandedSections.internals || !!this.propertyFilter.trim();
  }

  toggleMoreActions(): void {
    this.isMoreOpen = !this.isMoreOpen;
    if (this.isMoreOpen) queueTask(() => [...this.host.querySelectorAll<HTMLElement>('.more-actions [role="menuitem"]')].find((item) => item.checkVisibility?.() !== false)?.focus());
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
    try {
      const results = await Promise.all(LOADED_SECTIONS.map((section) => LOADERS[section](this.debugHost, componentKey, this.component, !!this.contextTag)));
      if (componentKey !== this.componentKey) return;

      this.expandedBindingIds = {};
      this.expandedControllerIds = {};
      LOADED_SECTIONS.forEach((section, index) => this.apply(section, results[index]));
    } catch {
      this.clearEnhancedInfo();
    } finally {
      if (componentKey === this.componentKey) this.isLoading = false;
    }
  }

  async retry(section: LoadedSection): Promise<void> {
    if (!(await this.reload(section))) return;
    if (!this.sectionErrors[section]) {
      this.host.querySelector<HTMLElement>(`[data-section="${section}"]`)?.focus();
    }
  }

  private async reload(section: LoadedSection): Promise<boolean> {
    const componentKey = this.componentKey;
    if (!componentKey) return false;
    const result = await LOADERS[section](this.debugHost, componentKey, this.component, !!this.contextTag);
    if (componentKey !== this.componentKey) return false;
    this.apply(section, result);
    return true;
  }

  /** Writes through a Computed setter, then re-reads the section so the row shows what the getter returns now */
  writeComputed = async (name: string, value: unknown): Promise<SetPropertyResult> => {
    const instanceId = this.component?.instanceId;
    if (!instanceId) return { error: 'Component is detached' };
    const result = await this.debugHost.setPropertyById(instanceId, name, value);
    if (isHookCallError(result) || !(await this.reload('computed'))) return result;
    const written = this.computedProperties.find((row) => row.name === name);
    if (written?.pending) await this.readComputed(written);
    return result;
  };

  /** Runs one getter the page has not run for the section, and swaps its row for the value row */
  async readComputed(computed: ComputedPropertyInfo): Promise<void> {
    const instanceId = this.component?.instanceId;
    if (!instanceId || computed.reading) return;
    computed.reading = true;
    const result = await withinTimeout(this.debugHost.readComputed(instanceId, computed.name));
    computed.reading = false;
    if (instanceId !== this.component?.instanceId) return;
    if (!result || isHookCallError(result)) {
      this.memberErrors = { computed: `Could not read ${computed.name}${isHookCallError(result) ? `: ${result.error}` : ''}` };
      return;
    }
    this.computedProperties = this.computedProperties.map((row) => (row === computed ? kindTagged(result) : row));
  }

  private apply(section: LoadedSection, result: unknown): void {
    const error = isHookCallError(result) ? result.error : null;
    this.sectionErrors[section] = error;
    const data = error ? null : result;
    switch (section) {
      case 'lifecycle':
        this.lifecycleHooks = data as LifecycleHooksSnapshot | null;
        break;
      case 'computed':
        this.computedProperties = ((data as ComputedPropertyInfo[] | null) ?? []).map(kindTagged);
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
    return !!this.componentKey && this.internalsOpen && this.expandedSections.reactivity && !this.readonly;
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
    this.pluginSections = Array.isArray(list) ? list.filter((plugin) => plugin.hasInspector) : [];
    for (const plugin of this.pluginSections) this.expandedPlugins[plugin.id] ??= false;
    const open = this.pluginSections.filter((plugin) => this.expandedPlugins[plugin.id]).map((plugin) => plugin.id);
    if (open.length) await this.loadPluginSections(open);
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
    const added = entries.map((entry) => ({ entry, time: formatTimestamp(entry.t), siteName: entry.site ? siteLabel(entry.site) : '' })).reverse();
    this.errorItems = [...added, ...this.errorItems].slice(0, ERROR_CAP);
  }

  get hasErrors(): boolean {
    return this.errorItems.length > 0;
  }

  async openErrorSite(entry: ErrorEntry): Promise<void> {
    if (!entry.site) return;
    this.announcer.announce((await this.debugHost.openSourceSite(entry.site)).message);
  }

  async clearErrors(): Promise<void> {
    const key = this.componentKey;
    if (!key) return;
    await this.debugHost.clearErrors(key);
    this.errorItems = [];
    this.host.dispatchEvent(new CustomEvent('errors-cleared', { bubbles: true, detail: key }));
    this.announcer.announce('Errors cleared');
  }

  // Updates: offering Turn on while tracking is off; pulled only while expanded, refreshed when the selected component's update count changes

  get recentUpdateRows(): Array<RecentUpdate & { time: string; values: string }> {
    return this.recentUpdates.map((update) => ({ ...update, time: formatTimestamp(update.t), values: valuesText(update) }));
  }

  private async loadRecentUpdates(): Promise<void> {
    const componentKey = this.componentKey;
    if (!componentKey || !this.expandedSections.updates || !this.updateHighlight) {
      this.recentUpdates = [];
      return;
    }
    const result = await this.debugHost.getRecentUpdates(componentKey);
    if (componentKey !== this.componentKey) return;
    // An array comes from a hook of an older build, which does not say whether the Timeline records
    const { updates, recording } = Array.isArray(result) ? { updates: result, recording: true } : isHookCallError(result) ? { updates: [], recording: true } : result;
    this.recentUpdates = updates;
    this.timelineRecording = recording;
  }

  get updatesCount(): string {
    if (!this.updateHighlight) return 'off';
    if (!this.expandedSections.updates) return '';
    return this.recentUpdates.length ? String(this.recentUpdates.length) : 'none';
  }

  get showCauseHint(): boolean {
    return !this.timelineRecording && this.recentUpdates.length > 0;
  }

  showUpdateCause(update: RecentUpdate): void {
    if (update.cause) this.showTimelineRow?.(update.cause.rowId, update.t);
  }

  notifyUpdateCounts(componentIds: string[]): void {
    const key = this.componentKey;
    if (!key || !this.expandedSections.updates || this.recentUpdatesTimer || !componentIds.includes(key)) return;
    this.recentUpdatesTimer = setTimeout(() => {
      this.recentUpdatesTimer = null;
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

  get flowRows(): FlowRowView[] {
    return flowRows(this.dataFlow);
  }

  get reactivityCount(): number | null {
    return this.dataFlow?.chains.length ?? null;
  }

  get reactivityEmpty(): boolean {
    return this.dataFlow?.chains.length === 0;
  }

  get flowV1Note(): boolean {
    return !!this.dataFlow?.v1Note;
  }

  toggleFlow(property: string): void {
    this.flowExpanded[property] = !this.flowExpanded[property];
  }

  // Rows start open when there are few; a row keeps its state across refreshes
  private syncFlowExpansion(): void {
    const chains = this.dataFlow?.chains ?? [];
    const open = chains.length <= FLOW_COLLAPSE_ABOVE;
    for (const chain of chains) if (!(chain.property in this.flowExpanded)) this.flowExpanded[chain.property] = open;
    const pending = this.pendingFlowFocus;
    if (!pending || pending.componentId !== this.componentKey) return;
    this.pendingFlowFocus = null;
    if (!chains.some((chain) => chain.property === pending.property)) return;
    this.showFlowRow(pending.property, `Showing ${pending.property} of ${this.component?.name ?? 'the component'}`);
  }

  /** Opens and focuses a row of this section */
  showFlowRow(property: string, message = `Showing ${property}`): void {
    this.flowExpanded[property] = true;
    queueTask(() => {
      const head = this.host.querySelector<HTMLElement>(`[data-flow-property="${CSS.escape(property)}"] .flow-head`);
      head?.scrollIntoView?.({ block: 'nearest' });
      head?.focus();
      this.announcer.announce(message);
    });
  }

  /** Selects the hop's component; in the panel its row for the property opens and takes focus */
  goToHop(hop: FlowHopView): void {
    if (!hop.componentId || this.readonly) return;
    this.pendingFlowFocus = this.selectComponent && hop.property ? { componentId: hop.componentId, property: hop.property } : null;
    this.selectComponent?.(hop.componentId);
  }

  activateListener(listener: FlowListenerView): void {
    if (listener.toRow) this.showFlowRow(listener.member);
    else void this.openListener(listener);
  }

  async openListener(listener: DataFlowListener): Promise<void> {
    const id = this.componentKey;
    if (!id || this.readonly) return;
    const result = await this.debugHost.openMemberSource(id, listener.member);
    if (result !== true) this.announcer.announce(`Could not open ${listener.member} in Sources${isHookCallError(result) ? `: ${result.error}` : '.'}`);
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
    if (this.componentKey === this.diDefaultFor) return;
    this.diDefaultFor = this.componentKey;
    this.diOpen = this.expandedSections.dependencies && !this.diEmpty;
  }

  get diEmpty(): boolean {
    return this.diUnavailableReason === 'none';
  }

  clearEnhancedInfo(): void {
    this.isLoading = false;
    this.sectionErrors = { ...emptyErrors(), reactivity: this.sectionErrors.reactivity };
    this.lifecycleHooks = null;
    this.computedProperties = [];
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
      attributes: { rows: attributes, count: query ? `${attributeKept} of ${attributeTotal}` : String(this.attributes.length), shown: attributes.length > 0 },
    };
    return { ...sections, query, none: !!query && !Object.values(sections).some((s) => s.shown) };
  }

  /** The item first, then $index and $length; the flags go to one muted line */
  get contextRows(): Property[] {
    return [...this.filtered.context.rows].sort((a, b) => contextRank(a.name) - contextRank(b.name));
  }

  get contextFlags(): string {
    const query = this.propertyFilter.trim().toLowerCase();
    const flags = (this.component?.overrideContext ?? []).filter((row) => REPEAT_FLAGS.includes(row.name) && row.value === true);
    return (query ? matching(flags, query) : flags).map((row) => row.name).join(' ');
  }

  onFilterKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Escape' || !this.propertyFilter) return;
    event.preventDefault();
    event.stopPropagation();
    this.clearFilter();
  }

  clearFilter(): void {
    this.propertyFilter = '';
    this.filterInput?.focus();
  }

  onInspectorKeydown(event: KeyboardEvent): void {
    if (!isFindShortcut(event)) return;
    event.preventDefault();
    event.stopPropagation();
    this.filterInput?.focus();
    this.filterInput?.select();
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

  get computedWatched(): number {
    return this.readonly ? 0 : countWatched(this.computedProperties);
  }

  async toggleComputedWatch(computed: ComputedPropertyInfo, kind: WatchKind): Promise<void> {
    const instanceId = this.component?.instanceId;
    if (!instanceId || this.readonly || computed.watchPending || !computed.watchable) return;
    const previous = computed.watch ?? { log: false, break: false };
    computed.watchPending = true;
    const result = await withinTimeout(this.debugHost.setPropertyWatch(instanceId, computed.name, { ...previous, [kind]: !previous[kind] }));
    computed.watchPending = false;
    if (isHookCallError(result)) {
      this.memberErrors = { computed: `Could not watch ${computed.name}: ${result.error}` };
      return;
    }
    computed.watch = result.log || result.break ? result : null;
    const message = watchAnnouncement(`${this.component?.name ?? ''}.${computed.name}`, previous, result);
    if (message) this.announcer.announce(message);
  }

  computedWatchBadge(watch: ComputedPropertyInfo['watch'], readonly: boolean): string {
    if (readonly) return '';
    return [watch?.log && 'logs changes', watch?.break && 'pauses on change'].filter(Boolean).join(', ');
  }

  readonlyChanged(readonly: boolean): void {
    if (!readonly) return;
    const count = countWatched(this.component?.bindables) + countWatched(this.component?.properties) + countWatched(this.computedProperties) + this.attributes.reduce((total, attr) => total + countWatched(attr.bindables), 0);
    if (count > 0) this.announcer.announce(`Stopped ${count} watches on ${this.component?.name ?? 'component'}: component was detached.`);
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
    // From the container that answers ("from Root"), not the nearest one that registers the key
    const owner = dep.answeredBy;
    // The Aurelia 1 Root carries no owner id, so the Services tab starts from the app root instead of the nearer registration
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
    else if (isHookCallError(result)) this.announcer.announce(result.error === 'empty' ? 'This slot has no content on the page anymore.' : `Could not reveal the slot content in Elements: ${result.error}`);
    else this.announcer.announce(NAV_ERRORS.reveal);
  }

  get currentContainerLabel(): string {
    return this.enhancedDI?.containerHierarchy?.current?.ownerName || this.headerName || 'this component';
  }

  get diUnavailableReason(): 'none' | DIUnavailableReason | null {
    const di = this.enhancedDI ?? this.dependencies;
    if (!di) return null;
    if (di.unavailableReason === 'build') return 'build';
    if (di.dependencies?.length || (di as EnhancedDISnapshot).held?.length) return null;
    return di.unavailableReason ?? 'none';
  }

  get diUnavailableMessage(): string | null {
    const reason = this.diUnavailableReason;
    return reason ? DI_UNAVAILABLE_MESSAGES[reason] : null;
  }

  get showDISection(): boolean {
    return this.isEnhancedDI || !!this.sectionErrors.dependencies || !!this.dependencies;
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

  get definitionRows(): DefinitionRow[] {
    const d = this.definition;
    if (!d) return [];
    const row = (label: string, value: string, title: string | null = null): DefinitionRow => ({ label, value, title });
    return [
      row('Name', d.name || MISSING),
      row('Aliases', d.aliases?.length ? d.aliases.join(', ') : MISSING),
      row('Containerless', yesNo(d.containerless)),
      row('Shadow DOM', d.shadow ?? MISSING),
      ...(d.ssr ? [d.ssr === 'adopted' ? row('Server HTML', 'Adopted', 'This element took over the HTML the server sent') : row('Server HTML', 'Rendered in the browser', 'Created on the client after hydration')] : []),
      row('Native <slot>', yesNo(d.hasSlots), 'Uses shadow DOM <slot> elements. <au-slot> projections are listed under Slots.'),
      row('Capture', yesNo(d.capture)),
      row('Registered resources', d.dependencies ? String(d.dependencies.length) : MISSING, d.dependencies?.length ? d.dependencies.join(', ') : null),
      ...(d.watches?.length ? [] : [row('Watches', d.watches ? '0' : MISSING)]),
    ];
  }

  get watchRows(): WatchRow[] {
    const reason = this.editor.unavailableReason;
    return (this.definition?.watches ?? []).map((watch, index) => {
      const name = watch.callback ?? '(anonymous)';
      return { index, expression: watch.expression, name, isMember: watch.callbackIsMember, editorTitle: reason ?? `Open watch callback ${name} in your editor` };
    });
  }

  get showTemplate(): boolean {
    return this.hasTemplateInfo || this.hasTemplateMeta || !!this.sectionErrors.template;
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

  get templateBindingsCount(): number {
    return this.templateSnapshot?.bindings?.length ?? 0;
  }

  get templateControllersCount(): number {
    return this.templateSnapshot?.controllers?.length ?? 0;
  }

  get hasTemplateMeta(): boolean {
    const snapshot = this.templateSnapshot;
    return !!snapshot && (snapshot.hasSlots || snapshot.shadowMode !== 'none' || snapshot.isContainerless);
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

  formatBindingValue(value: unknown): string {
    return formatExpandedValue(value);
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
    this.expressionResult = PREVIEW_TYPES.has(this.expressionResultType) && typeof result.value === 'string' ? result.value : formatExpandedValue(result.value);
  }

  async logExpression(): Promise<void> {
    const expression = this.resultExpression || this.expressionInput.trim();
    const componentKey = this.componentKey;
    if (!expression || !componentKey) return;
    this.expressionError = '';
    const result = await this.debugHost.logExpression(componentKey, expression);
    if (isHookCallError(result)) this.expressionError = evaluateErrorText(result.error);
    else this.announcer.announce('Logged to the Console');
  }

  originChanged(origin: string | null, previous: string | null): void {
    if (previous && origin !== previous) this.expressionHistory = [];
  }

  private withThisHint(error: string): string {
    const name = /^(\w+) is not defined$/.exec(error)?.[1];
    const component = this.component;
    const known = name && [...(component?.bindables ?? []), ...(component?.properties ?? [])].some((p) => p.name === name);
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

  // Console references

  get consoleRef(): string | null {
    return this.consoleSlot === null || this.consoleSlot === undefined ? null : `$au${this.consoleSlot}`;
  }

  readonly typeClass = typeClass;
  readonly observeTitle = observeTitle;

  /** A getter-only Computed row's mark title goes on its first focusable control: Read when it has one, else Sources */
  computedSourcesDescription(computed: ComputedPropertyInfo, readonly: boolean, version: number | null): string | null {
    if (computed.row || (computed.pending && !readonly)) return null;
    return observeTitle(computed.name, computed.observe, version);
  }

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

  logComputed(computed: ComputedPropertyInfo): Promise<void> {
    return this.log([computed.name], computed.name);
  }

  onConsoleDetached(): void {
    this.setNavNotice(DETACHED_NOTICE);
  }

  private async log(path: ConsolePathSegment[], name: string): Promise<void> {
    const target = this.componentLogTarget;
    if (!target) return;
    const result = await this.debugHost.logToConsole(target, path, formatPath(`<${this.component?.name ?? ''}>`, path));
    if (isHookCallError(result)) {
      if (result.error === 'detached') this.onConsoleDetached();
      else this.announcer.announce(`Couldn't log ${name}: ${result.error}`);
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

    try {
      await navigator.clipboard.writeText(stringifyHidden(exportData, readHidePattern()));
    } catch {
      return;
    }

    this.announcer.announce('Copied component as JSON');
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
    return this.detached ? 'Component was detached' : 'Reveal the host element in the Elements panel (Alt+E)';
  }

  get openTitle(): string {
    return this.detached ? 'Component was detached' : 'Open the component class in Sources (Alt+O)';
  }

  get editorDisabled(): 'true' | null {
    return this.openUnavailable || this.navBusy === 'editor' ? 'true' : null;
  }

  get editorTitle(): string {
    if (this.openUnavailable) return this.openTitle;
    return this.editor.unavailableReason ?? 'Open the component class in your editor (Alt+Shift+O)';
  }

  get hookRows(): Array<{ name: string; implemented: boolean; isAsync: boolean; router?: boolean; label: string; sourcesTitle: string; editorTitle: string; classRows: HookClassRow[] }> {
    const owner = this.component?.name ?? 'component';
    const reason = this.editor.unavailableReason;
    return (this.lifecycleHooks?.hooks ?? []).filter((hook) => hook.implemented || hook.classes?.length).map((hook) => ({
      ...hook,
      label: hook.router ? `router hook ${hook.name}` : hook.name,
      sourcesTitle: `Open ${owner}.${hook.name}() in Sources`,
      editorTitle: reason ?? `Open ${owner}.${hook.name}() in your editor`,
      classRows: (hook.classes ?? []).map(({ name, index }) => {
        const method = `${name}.${hook.name}()`;
        return { hook: hook.name, index, method, text: `${hook.implemented ? 'also runs' : 'runs'} ${method}`, editorTitle: reason ?? `Open ${method} in your editor` };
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
    this.memberErrors = { [section]: isHookCallError(result) ? `Could not open ${name} in Sources: ${result.error}` : `Could not open ${name} in Sources. Reload the page with DevTools open and try again.` };
  }

  async openMemberInEditor(section: MemberSection, name: string, watchIndex: number | null = null): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.memberErrors = {};
    const componentName = this.component?.name;
    const opened = await this.editor.open(watchIndex === null ? { kind: 'member', id, member: name, componentName } : { kind: 'watch', id, index: watchIndex, componentName });
    if (!opened.ok && id === this.componentKey && !this.editor.unavailableReason) this.memberErrors = { [section]: `Could not open ${name} in your editor: ${opened.message}` };
  }

  async openHookInSources(hook: string, hookClass?: HookClassRow): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.hookError = null;
    const result = hookClass ? await this.debugHost.openLifecycleHook(id, hook, hookClass.index) : await this.debugHost.openLifecycleHook(id, hook);
    if (result === true || id !== this.componentKey) return;
    const what = hookClass?.method ?? hook;
    this.hookError = isHookCallError(result) ? `Could not open ${what} in Sources: ${result.error}` : `Could not open ${what} in Sources. Reload the page with DevTools open and try again.`;
  }

  async openHookInEditor(hook: string, hookClass?: HookClassRow): Promise<void> {
    const id = this.componentKey;
    if (!id) return;
    this.hookError = null;
    const opened = await this.editor.open(hookClass ? { kind: 'lifecycle', id, hook, classIndex: hookClass.index } : { kind: 'lifecycle', id, hook, componentName: this.component?.name });
    if (!opened.ok && id === this.componentKey && !this.editor.unavailableReason) this.hookError = `Could not open ${hookClass?.method ?? hook} in your editor: ${opened.message}`;
  }

  get errorEditorTitle(): string {
    return this.editor.unavailableReason ?? 'Open this error in your editor';
  }

  openInEditor(): Promise<void> {
    return this.navigate('editor');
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
    return this.editor.unavailableReason ?? `Open template ${this.templateName} in your editor`;
  }

  async openTemplateInSources(): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const url = this.templateFile?.url;
    if (!id || !url) return;
    this.setNavNotice(null);
    const result = await this.debugHost.openTemplateInSources(url);
    if (result !== true && id === this.componentKey) this.setNavNotice(`Could not open the template in Sources: ${isHookCallError(result) ? result.error : 'Reload the page with DevTools open and try again.'}`);
  }

  async openTemplateInEditor(): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const file = this.templateFile?.file;
    if (!id || !file) return;
    this.setNavNotice(null);
    const opened = await this.editor.open({ kind: 'template', file });
    if (!opened.ok && id === this.componentKey && !this.editor.unavailableReason) this.setNavNotice(`Could not open the template in your editor: ${opened.message}`);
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

  private async navigate(action: NavAction): Promise<void> {
    this.isMoreOpen = false;
    const id = this.componentKey;
    const unavailable = action === 'open' ? this.openUnavailable : action === 'editor' ? !!this.editorDisabled : this.revealUnavailable;
    if (!id || unavailable || this.navBusy) return;
    this.navBusy = action;
    this.setNavNotice(null);
    this.highlighter.clear();
    if (action === 'editor') {
      const opened = await this.editor.open({ kind: 'component', id, componentName: this.component?.name });
      this.navBusy = null;
      if (!opened.ok && id === this.componentKey) this.setNavNotice(opened.choices ? opened.message : `${NAV_FAILED.editor}: ${opened.message}`, { choices: opened.choices });
      else if (id === this.componentKey) this.showHandOver(opened.message);
      return;
    }
    const result = await (action === 'reveal' ? this.debugHost.revealInElements(id) : action === 'open' ? this.debugHost.openInSources(id) : this.debugHost.scrollIntoView(id));
    this.navBusy = null;
    if (result === true || id !== this.componentKey) return;
    const gone = action !== 'open' && (action === 'reveal' ? result === false : isHookCallError(result) && result.error === 'gone');
    if (gone) this.setNavNotice(this.selectParent ? GONE_NOTICE : NAV_ERRORS.reveal, { gone: !!this.selectParent });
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
    if (this.navInfoTimer) clearTimeout(this.navInfoTimer);
    this.navInfoTimer = setTimeout(() => {
      this.navInfo = null;
      this.navInfoTimer = null;
    }, NAV_INFO_MS);
  }

  private setNavNotice(message: string | null, extras: { choices?: EditorFileChoice[]; gone?: boolean } = {}): void {
    this.navInfo = null;
    this.navError = message;
    this.navChoices = extras.choices ?? [];
    this.navGone = !!extras.gone;
  }
}
