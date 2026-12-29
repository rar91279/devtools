import { hideInMessage } from '../../shared/hide-secrets';
import { detailKeydown, focusRow, listKeydown, treeKeydown } from '../../sidebar/list-keys';
import { TypingPause } from '../../sidebar/typing-pause';
import { computed, observable, queueTask, resolve } from 'aurelia';
import { IDebugHost } from '../../sidebar/di';
import { IAnnouncer } from '../../sidebar/announcer';
import { IEditorOpener } from '../../sidebar/editor-opener';
import { parseBoolean, readHidePattern, readPref, writePref } from '../../sidebar/preferences';
import { INVALID_REGEX, regexPrefKey, textMatcher, TextMatcher } from '../../sidebar/text-match';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from './navigation-retry';
import { TableColumns } from '../table-columns';
import { selectTitle } from '../select-title';
import { causeElement, causeParent, causePrefix, originBodyShown, originView, type OriginView } from './origin-note';
import { formatTimestamp, toProperties } from '../../sidebar/format';
import type { TreeBadge, TreeItem, TreeView } from '../../sidebar/components/tree-view';
import { logShortcut } from '../../sidebar/components/property-list';
import type { TabDefinition } from '../../sidebar/components/tab-bar';
import { VIRTUAL_MIN_ROWS, scrollRowIntoView, sliceWindow, type RowWindow } from '../../sidebar/virtual-window';
import { formatNumber, plural } from '../../shared/notation';
import { siteText } from '../../shared/stack';
import { frameKey } from '../../shared/frame-key';
import { matchesText, type StatusRefresh } from '../status';
import {
  type ExcludeRule,
  ConsoleLogTarget,
  HookEvent,
  MessageLogEntry,
  Property,
  MessagingApp,
  MessagingChannel,
  MessagingGroup,
  MessagingListener,
  MessagingListeners,
  MessagingName,
  MessagingPart,
  MessagingSnapshot,
  PANEL_VISIBILITY_EVENT,
  PanelVisibilityDetail,
  RouterNavigationEvent,
  SourceSite,
  isHookCallError,
} from '../../shared/types';
import { COMPONENT_GONE, clearTitle, couldNot, couldNotOpen, noMatch, opensWith } from '../../shared/sentences';
import { writeClipboard } from '../../sidebar/clipboard';

export const LOADING_DELAY_MS = 300;
export const NAVIGATION_COALESCE_MS = 250;
export const PREF_MESSAGING_FRAMEWORK = 'au-devtools.messaging.framework';
/** The first navigation of a page can end before anything listens; its `page-load` row comes once the app has started */
const NAVIGATED: ReadonlySet<string> = new Set(['au:router:navigation-end', 'page-load']);
const NO_ROW = 'Select a subscriber';
const GROWTH_TITLE = 'More than in the previous snapshot. Growth on a first visit to a route is normal; only growth on every repeated visit suggests a leak.';
const TYPE_TITLE = 'Class name in this build (may be minified)';
const MINIFIED_TITLE = 'Class names are minified in production builds';
const NO_SUBSCRIBERS = 'Published with no subscribers';
export const MESSAGE_CAP = 500;
export const PREF_MESSAGING_PRESERVE_LOG = 'au-devtools.messaging.preserve-log';
const EARLIER_MESSAGE = 'This message is no longer kept in the page';

/** A logged message and the page it was published on; seq starts again on every page */
type PagedMessage = MessageLogEntry & { page: number };
const messageKey = (m: PagedMessage) => `${m.page}-${m.seq}`;
const MESSAGE_ROW_PX = 20;
const UNAVAILABLE = 'Not available in this Aurelia version.';
const ROOT_AGGREGATOR = 'Root event aggregator';
const UNREGISTERED = 'an unregistered event aggregator';

export interface MessagingShell {
  /** The app the toolbar switcher picked, as its index; null or absent shows every app */
  appScope?: number | null;
  /** What the switcher calls each app; empty while not known */
  appNames?: string[];
  status: { version: number | null };
  activeTab?: string;
  settingsOpen?: boolean;
  messagingTab?: MessagingTab | null;
  onNavigationEvents(listener: (events: HookEvent<RouterNavigationEvent>[]) => void): () => void;
  onPageNavigated(listener: () => void): () => void;
  onMessagesLogged(listener: () => void): () => void;
  selectComponent(componentId: string): void;
  showTimelineRow?(rowId: string, t: number, pagesAgo?: number): void;
  recordOrigins?: boolean;
  openSettings?(fieldId: string): void;
  applySetting?(key: 'recordOrigins', value: boolean): void;
  excludeRules?: ExcludeRule[];
  addExcludeRule?(rule: ExcludeRule): void;
  removeExcludeRule?(rule: ExcludeRule): void;
}

interface NameEntry {
  id: string;
  appIndex: number;
  /** Set for a name of an event aggregator a component container holds */
  containerId?: string;
  group: MessagingGroup;
  name: string;
  label: string;
  count: number;
  opaque: boolean;
  published?: number;
  lastT?: number;
}

export interface ListenerRow {
  index: number;
  domId: string;
  label: string;
  title: string;
  ariaLabel: string;
  kind: string;
  owner: string;
  keyshortcuts: string | null;
  listener: MessagingListener;
}

/** What listens to a signal, in Aurelia's words; the label of a flush says it already */
const SIGNAL_KINDS: Record<NonNullable<MessagingListener['kind']>, string> = { text: 'binding', interp: 'binding', vc: 'value converter', flush: '' };
const STATUS_GROUPS: [MessagingGroup, string][] = [['channel', 'channel'], ['type', 'message type'], ['signal', 'signal']];

const nameId = (appIndex: number, group: MessagingGroup, name: string, containerId?: string) => (containerId ? `${appIndex}:${containerId}:${group}:${name}` : `${appIndex}:${group}:${name}`);
const aggregatorLabel = (owner: string) => `${owner} event aggregator`;
const messageLabel = (m: MessageLogEntry) => m.name + (m.owner ? ` on ${m.owner}` : m.unregistered ? ` on ${UNREGISTERED}` : '');

export interface PublishTarget {
  value: string;
  label: string;
}
const listOf = <T>(part: MessagingPart<T>): T[] => (Array.isArray(part) ? part : []);
const typeTitle = (name: string) => (name.length <= 2 ? MINIFIED_TITLE : TYPE_TITLE);

export type MessagingSubTab = 'messages' | 'subscribers';

export interface MessageRow {
  key: string;
  /** "Page reloaded at …" on the row between two pages' messages */
  divider?: string;
  position: number;
  domId: string;
  time: string;
  label: string;
  title: string | null;
  preview: string;
  countText: string;
  countTitle: string;
  none: boolean;
  ariaLabel: string;
}

export interface DeliveredRow {
  key: number;
  label: string;
  mutedSite: string;
  sourcesTip: string;
  kind: string;
  ownerId?: string;
  ownerName?: string;
  src?: SourceSite;
}

export class MessagingTab {
  shell: MessagingShell | null = null;
  snapshot: MessagingSnapshot | null = null;
  snapshotError: string | null = null;
  loadingShown = false;
  busy = false;
  // a message that arrives while a snapshot read runs may postdate it
  private refreshAgain = false;
  showFramework = readPref(PREF_MESSAGING_FRAMEWORK, parseBoolean, false);
  @observable filterText = '';
  filter = '';
  regex = readPref(regexPrefKey('messaging'), parseBoolean, false);
  selectedId: string | null = null;
  selectedKey: { appIndex: number; group: MessagingGroup; name: string; containerId?: string } | null = null;
  listeners: MessagingListeners | null = null;
  listenerError: string | null = null;
  rowIndex: number | null = null;
  growth: Record<string, number> = {};
  @observable subTab: MessagingSubTab = 'messages';
  messages: PagedMessage[] = [];
  preserveLog = readPref(PREF_MESSAGING_PRESERVE_LOG, parseBoolean, false);
  private page = 0;
  /** When each kept page was left, for its divider */
  private pagesLeft = new Map<number, number>();
  @observable messageFilterText = '';
  messageFilter = '';
  paused = false;
  selectedMessageKey: string | null = null;
  originsTurnedOn = false;
  detailOpen: Record<'payload' | 'origin' | 'received', boolean> = { payload: true, origin: true, received: true };
  publishOpen = false;
  publishText = '{}';
  publishError: string | null = null;
  /** containerId of the event aggregator Publish goes through; empty for the app's root aggregator */
  publishOn = '';
  /** The message scroller's position above the log, its height and the row height: the inputs of the rendered window */
  messageViewTop = 0;
  messageViewHeight = 0;
  messageRowHeight = MESSAGE_ROW_PX;

  publishInput: HTMLTextAreaElement | null = null;
  treeView: TreeView | null = null;
  filterInput: HTMLInputElement | null = null;
  messageFilterInput: HTMLInputElement | null = null;
  readonly formatNumber = formatNumber;
  readonly typing = new TypingPause((text) => (this.messageFilter = text));
  list: HTMLElement | null = null;
  messageDetail: HTMLElement | null = null;
  subscriberDetail: HTMLElement | null = null;
  messageList: HTMLElement | null = null;
  messageScroller: HTMLElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  // toLocaleTimeString is the costliest part of a row, and every new message rebuilds all rows
  private readonly timeTexts = new WeakMap<MessageLogEntry, string>();

  private readonly debugHost = resolve(IDebugHost);
  private readonly announcer = resolve(IAnnouncer);
  readonly editor = resolve(IEditorOpener);
  private panelVisible = true;
  private counts = new Map<string, number>();
  private loadingTimer: ReturnType<typeof setTimeout> | null = null;
  private navigationTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retriesLeft = 0;
  private sinceSeq = 0;
  private live = false;
  private polling = false;
  private pollAgain = false;
  // The last read got no answer (a new page without the hook yet): read again once the page answers a snapshot
  private logMissed = false;
  private unsubscribers: Array<() => void> = [];
  private readonly onShortcut = logShortcut(
    () => this.isVisible && (this.messagesShown ? !!this.selectedMessage : this.showDetail && !this.isOpaque),
    () => (this.messagesShown ? this.logPayload() : this.log()),
  );
  private readonly onVisibility = (event: Event) => {
    this.panelVisible = (event as CustomEvent<PanelVisibilityDetail>).detail?.visible !== false;
    this.syncVisibility();
  };

  readonly onSelect = (id: string) => this.select(id);
  readonly onOpen = (id: string) => {
    if (!this.entries.has(id)) return;
    void this.select(id).then(() => this.focusFirstListener());
  };

  activate(shell: MessagingShell): void {
    this.shell = shell;
    shell.messagingTab = this;
  }

  attaching(): void {
    const shell = this.shell;
    if (shell) {
      this.unsubscribers.push(
        shell.onNavigationEvents((events) => this.onNavigation(events)),
        shell.onPageNavigated(() => this.onPageNavigated()),
        shell.onMessagesLogged(() => this.onMessagesLogged()),
      );
    }
    window.addEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.addEventListener('keydown', this.onShortcut, true);
    this.live = true;
    void this.debugHost.configureMessageLog({ recording: true });
    this.syncVisibility();
  }

  attached(): void {
    if (this.messageScroller && typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.updateMessageView());
      this.resizeObserver.observe(this.messageScroller);
    }
    this.updateMessageView();
  }

  detaching(): void {
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.live = false;
    this.unsubscribers.forEach((stop) => stop());
    this.unsubscribers = [];
    window.removeEventListener(PANEL_VISIBILITY_EVENT, this.onVisibility);
    window.removeEventListener('keydown', this.onShortcut, true);
    for (const timer of [this.loadingTimer, this.navigationTimer, this.retryTimer]) if (timer) clearTimeout(timer);
    this.loadingTimer = this.navigationTimer = this.retryTimer = null;
    this.typing.cancel();
    if (this.shell?.messagingTab === this) this.shell.messagingTab = null;
  }

  // Visibility: the panel must be shown and the Messaging tab active

  get isVisible(): boolean {
    const active = this.shell?.activeTab;
    return this.panelVisible && !this.shell?.settingsOpen && (active === undefined || active === 'messaging');
  }

  /** Called by the panel when the active tab changes. */
  onTabActive(): void {
    this.syncVisibility();
  }

  private syncVisibility(): void {
    if (this.isVisible) {
      void this.refresh();
      if (this.pollsLog) void this.pollMessages();
    } else {
      this.clearTimers();
    }
  }

  private get readsLog(): boolean {
    return this.live && this.isVisible && this.pollsLog;
  }

  private onMessagesLogged(): void {
    if (this.readsLog) void this.pollMessages();
  }

  private clearTimers(): void {
    for (const timer of [this.navigationTimer, this.retryTimer]) if (timer) clearTimeout(timer);
    this.navigationTimer = this.retryTimer = null;
  }

  // The new page answers only once it has loaded and its app has started, so retry until then
  private onPageNavigated(): void {
    this.retriesLeft = NAVIGATION_RETRIES;
    if (this.preserveLog && this.messages.length) this.pagesLeft.set(this.page, Date.now());
    else this.dropMessages();
    this.page++;
    this.sinceSeq = 0;
    if (!this.paused) void this.debugHost.configureMessageLog({ recording: true });
    this.syncVisibility();
  }

  subTabChanged(): void {
    this.syncVisibility();
  }

  // Messages reads the log always; Subscribers only while recording, to keep its counts current
  private get pollsLog(): boolean {
    return this.subTab === 'messages' || !this.paused;
  }

  get messagesShown(): boolean {
    return this.subTab === 'messages';
  }

  get subscribersShown(): boolean {
    return this.subTab === 'subscribers';
  }

  get messagePreview(): string {
    return this.selectedMessage?.preview ?? '';
  }

  get noDelivery(): boolean {
    return !!this.selectedMessage && this.selectedMessage.delivered.length === 0;
  }

  get subTabs(): TabDefinition[] {
    return [
      { id: 'messages', label: 'Messages' },
      { id: 'subscribers', label: 'Subscribers' },
    ];
  }

  // Message log: the hook records while the panel is open; the visible Messages view reads what is new

  async pollMessages(): Promise<void> {
    // One read at a time, so two reads from the same seq never add a message twice; a notice during it reads once more after
    if (this.polling) {
      this.pollAgain = true;
      return;
    }
    this.polling = true;
    let answered = false;
    try {
      const result = await this.debugHost.getMessageLog(this.sinceSeq);
      if (result && !isHookCallError(result) && Array.isArray(result.entries)) {
        answered = true;
        if (result.recording === this.paused) void this.debugHost.configureMessageLog({ recording: !this.paused });
        const fresh = result.entries.filter((entry) => entry.seq > this.sinceSeq);
        if (fresh.length) {
          this.sinceSeq = fresh[fresh.length - 1].seq;
          const firstKey = this.messagesVirtual ? this.messageRows[0]?.key : undefined;
          const page = this.page;
          this.messages = [...fresh.reverse().map((entry) => ({ ...entry, page })), ...this.messages].slice(0, MESSAGE_CAP);
          this.keepMessagePlace(firstKey);
          if (this.subTab === 'subscribers' && !this.navigationTimer) {
            if (this.busy) this.refreshAgain = true;
            else void this.refresh();
          }
        }
      }
    } catch {
      // The page is navigating or the hook is not there yet; the next snapshot answer reads again
    } finally {
      this.polling = false;
      this.logMissed = !answered;
    }
    if (this.pollAgain) {
      this.pollAgain = false;
      if (this.readsLog) await this.pollMessages();
    }
  }


  get messageMatcher(): TextMatcher {
    return textMatcher(this.messageFilter, this.regex);
  }

  get channelMatcher(): TextMatcher {
    return textMatcher(this.filter, this.regex);
  }

  get messageFilterTitle(): string {
    return this.messageMatcher.invalid ? INVALID_REGEX : '';
  }

  readonly messageColumns = new TableColumns('messaging-messages', 'message', [
    { id: 'time', label: 'Time' },
    { id: 'message', label: 'Message' },
    { id: 'preview', label: 'Preview' },
    { id: 'delivered', label: 'Received by' },
  ]);

  readonly subscriberColumns = new TableColumns('messaging-subscribers', 'subscriber', [
    { id: 'subscriber', label: 'Subscriber' },
    { id: 'kind', label: 'Kind' },
    { id: 'owner', label: 'Owner' },
  ]);

  get filterTitle(): string {
    return this.channelMatcher.invalid ? INVALID_REGEX : '';
  }

  // Explicit deps: the rows are built from the raw list, so no message or row object gets an observer
  private inScope(appIndex: number): boolean {
    const scope = this.shell?.appScope;
    return scope === null || scope === undefined || scope === appIndex;
  }

  @computed({ deps: ['messages', 'messageFilter', 'regex', 'showFramework', 'shell.appScope'], flush: 'sync' })
  get messageRows(): MessageRow[] {
    const matcher = this.messageMatcher;
    const rows: MessageRow[] = [];
    let position = 0;
    for (const m of this.messages) {
      if (!(this.showFramework || !m.framework) || !this.inScope(m.appIndex) || !(matcher.test(m.name) || matcher.test(m.preview))) continue;
      const left = this.pagesLeft.get(m.page);
      const last = rows.at(-1);
      if (left !== undefined && last && !last.divider && !last.key.startsWith(`${m.page}-`)) {
        const text = `Page reloaded at ${formatTimestamp(left).slice(0, 8)}`;
        rows.push({ key: `divider-${m.page}`, divider: text, position: 0, domId: `messaging-divider-${m.page}`, time: '', label: '', title: null, preview: '', countText: '', countTitle: '', none: false, ariaLabel: text });
      }
      rows.push(this.messageRow(m, ++position));
    }
    return rows;
  }

  /** Characters of the longest name: the names are in a code font, so all rows and the header get one width. One more, so that rounding cuts no name */
  @computed({ deps: ['messageRows'], flush: 'sync' })
  get messageNameLength(): number {
    return this.messageRows.reduce((longest, row) => Math.max(longest, row.label.length), 'Message'.length) + 1;
  }

  @computed({ deps: ['messageRows'], flush: 'sync' })
  get messageOptionCount(): number {
    return this.messageRows.filter((row) => !row.divider).length;
  }

  private messageRow(m: PagedMessage, position: number): MessageRow {
        const count = m.delivered.length;
        const label = messageLabel(m);
        let time = this.timeTexts.get(m);
        if (time === undefined) this.timeTexts.set(m, (time = formatTimestamp(m.t)));
        return {
          key: messageKey(m),
          position,
          domId: `messaging-message-${messageKey(m)}`,
          time,
          label,
          title: [label, m.group === 'type' && typeTitle(m.name)].filter(Boolean).join('\n'),
          preview: m.group === 'type' && m.preview.startsWith(`${m.name} `) ? m.preview.slice(m.name.length + 1) : m.preview,
          countText: formatNumber(count),
          countTitle: count ? plural(count, 'subscriber') : NO_SUBSCRIBERS,
          none: !count,
          ariaLabel: `${time}, ${label}, ${m.preview}, ${count ? plural(count, 'subscriber') : 'no subscribers'}`,
        };
  }

  get messagesVirtual(): boolean {
    return this.messageRows.length > VIRTUAL_MIN_ROWS;
  }

  /** Above VIRTUAL_MIN_ROWS only the rows in view plus an overscan are rendered */
  @computed({ deps: ['messageRows', 'messageViewTop', 'messageViewHeight', 'messageRowHeight'] })
  get renderedMessages(): RowWindow<MessageRow> {
    return sliceWindow(this.messageRows, this.messageViewTop, this.messageViewHeight, this.messageRowHeight);
  }

  get messageWindowTop(): number {
    return this.renderedMessages.start * this.messageRowHeight;
  }

  get messagesHeight(): number {
    return this.messageRows.length * this.messageRowHeight;
  }

  /** The log holds the tab stop while the tab stop row is scrolled out of the window */
  get messageListTabIndex(): number | null {
    const key = this.messageTabStop;
    return this.messagesVirtual && !this.renderedMessages.items.some((row) => row.key === key) ? 0 : null;
  }

  updateMessageView(): void {
    const { messageScroller: scroller, messageList: list } = this;
    if (!scroller || !list) return;
    const measured = list.querySelector<HTMLElement>('[role="option"]')?.offsetHeight;
    if (measured) this.messageRowHeight = measured;
    this.messageViewTop = scroller.scrollTop - list.offsetTop;
    this.messageViewHeight = scroller.clientHeight;
  }

  // A long log has no rows for the browser's scroll anchoring to hold on to, so the scroller moves down by the rows added above
  private keepMessagePlace(firstKey: string | undefined): void {
    const scroller = this.messageScroller;
    if (firstKey === undefined || !scroller || scroller.scrollTop <= 0) return;
    // in a task: the spacer has grown by then, or the browser would clamp the new position
    queueTask(() => {
      const added = this.messageRows.findIndex((row) => row.key === firstKey);
      if (added <= 0) return;
      scroller.scrollTop += added * this.messageRowHeight;
      this.updateMessageView();
    });
  }

  /** Scrolls the selected message of a long log into the rendered window, then focuses it */
  private focusMessage(): void {
    const { messageScroller: scroller, messageList: list } = this;
    const at = this.messageRows.findIndex((row) => row.key === this.selectedMessageKey);
    if (this.messagesVirtual && scroller && list && at >= 0) {
      scrollRowIntoView(scroller, at, this.messageRowHeight, list.offsetTop, 'nearest');
      this.updateMessageView();
    }
    const options = { preventScroll: this.messagesVirtual };
    queueTask(() => this.messageList?.querySelector<HTMLElement>('[role="option"][tabindex="0"]')?.focus(options));
  }

  onMessageListFocus(event: FocusEvent): void {
    if (event.target !== event.currentTarget) return;
    this.selectedMessageKey ??= this.messageTabStop;
    this.focusMessage();
  }

  private readonly subscribersRefresh = { things: 'channels and signals', run: () => this.refresh() };

  get statusRefresh(): StatusRefresh | null {
    return this.subTab === 'subscribers' ? this.subscribersRefresh : null;
  }

  @computed({ deps: ['subTab', 'messageRows', 'messageOptionCount', 'messageFilter', 'filter', 'regex', 'entries', 'showFramework'], flush: 'sync' })
  get matchText(): string {
    if (this.subTab === 'messages') return this.messageFilter ? matchesText(this.messageOptionCount) : '';
    const matcher = this.channelMatcher;
    if (!this.filter || matcher.invalid) return '';
    return matchesText(this.shownEntries.filter((entry) => matcher.test(entry.label)).length);
  }

  /** Messages kept (Aurelia's own only while included), or the channels the Subscribers view lists */
  @computed({ deps: ['subTab', 'messages', 'messages.length', 'entries', 'showFramework', 'shell.appScope'], flush: 'sync' })
  get statusItems(): string[] {
    if (this.subTab === 'messages') return [plural(this.messages.filter((m) => (this.showFramework || !m.framework) && this.inScope(m.appIndex)).length, 'message')];
    const entries = this.shownEntries;
    const items = STATUS_GROUPS.map(([group, word]) => plural(entries.filter((entry) => entry.group === group).length, word)).filter((item) => !item.startsWith('0 '));
    return items.length ? items : [plural(0, 'channel')];
  }

  private get shownEntries(): NameEntry[] {
    return [...this.entries.values()].filter((entry) => (this.showFramework || !this.isFrameworkEntry(entry)) && this.inScope(entry.appIndex));
  }

  get clearTitle(): string {
    return clearTitle(!this.noMessages, 'Clear the message log');
  }

  get noMessages(): boolean {
    return this.messages.length === 0;
  }

  get noMessageMatchText(): string {
    return this.messageFilter.trim() ? noMatch('messages', this.messageFilter) : 'Only framework messages so far.';
  }

  get noMessageMatches(): boolean {
    return this.messages.length > 0 && this.messageRows.length === 0;
  }

  @computed({ deps: ['messages', 'selectedMessageKey'], flush: 'sync' })
  get selectedMessage(): PagedMessage | null {
    return this.messages.find((m) => messageKey(m) === this.selectedMessageKey) ?? null;
  }

  get messageOrigin(): OriginView {
    return originView(this.selectedMessage ?? {}, this.debugHost.sites, !!this.shell?.recordOrigins, 'messaging', this.originsTurnedOn);
  }

  get originExpanded(): boolean {
    return originBodyShown(this.messageOrigin, this.detailOpen.origin);
  }

  toggleDetail(section: 'payload' | 'origin' | 'received'): void {
    this.detailOpen[section] = !this.detailOpen[section];
  }

  get messageIsEarlier(): boolean {
    return !!this.selectedMessage && this.selectedMessage.page !== this.page;
  }

  get causePrefix(): string {
    return causePrefix(this.selectedMessage?.cause);
  }

  get causeElement(): string {
    return causeElement(this.selectedMessage?.cause);
  }

  get causeParentText(): string {
    return causeParent(this.selectedMessage?.cause);
  }

  readonly selectComponent = (componentId: string): void => this.shell?.selectComponent(frameKey(componentId, this.debugHost.frameURL));

  showCause(): void {
    const message = this.selectedMessage;
    if (message?.cause?.rowId) this.shell?.showTimelineRow?.(message.cause.rowId, message.t, this.page - message.page);
  }

  /** Turns the recording of origins on from the section that lacked a stack */
  recordOrigins(): void {
    this.originsTurnedOn = true;
    this.shell?.applySetting?.('recordOrigins', true);
  }

  async openSite(site: SourceSite): Promise<void> {
    this.announcer.announce((await this.debugHost.openSourceSite(site)).message);
  }

  async openSiteInEditor(site: SourceSite): Promise<void> {
    await this.editor.open({ kind: 'site', site });
  }

  get messageExcludeChips(): Array<{ rule: ExcludeRule; name: string }> {
    return (this.shell?.excludeRules ?? []).flatMap((rule) => (rule.on === 'message' ? [{ rule, name: rule.name }] : []));
  }

  get canExcludeMessage(): boolean {
    return !!this.shell?.addExcludeRule;
  }

  excludeMessage(): void {
    const name = this.selectedMessage?.name;
    if (name) this.shell?.addExcludeRule?.({ on: 'message', name });
  }

  get messageTitle(): string {
    const m = this.selectedMessage;
    return m ? messageLabel(m) : '';
  }

  get messageSummary(): string {
    const m = this.selectedMessage;
    if (!m) return '';
    return `${formatTimestamp(m.t)} · ${m.delivered.length ? plural(m.delivered.length, 'subscriber') : 'no subscribers'}`;
  }

  get payloadProperties(): Property[] {
    return toProperties(this.selectedMessage?.payload);
  }

  /** Null for a message from before a reload: the page no longer has it, so its rows log the copy they show */
  get payloadLogTarget(): ConsoleLogTarget | null {
    const m = this.selectedMessage;
    return m && m.page === this.page ? { kind: 'message', seq: m.seq } : null;
  }

  get payloadLogLabel(): string {
    return `${this.selectedMessage?.name ?? ''} payload`;
  }

  get payloadIsObject(): boolean {
    return this.payloadProperties.length > 0;
  }

  get deliveredRows(): DeliveredRow[] {
    const earlier = this.messageIsEarlier;
    return (this.selectedMessage?.delivered ?? []).map((listener, key) => {
      const { label, site } = this.namesOf(listener);
      return {
        key,
        label,
        mutedSite: listener.src ? '' : site,
        sourcesTip: site ? `Open ${label} in Sources (${site})` : '',
        kind: [listener.once ? 'subscribeOnce' : '', listener.bound ? 'bound' : ''].filter(Boolean).join(' '),
        ownerId: earlier ? undefined : listener.ownerId,
        ownerName: listener.ownerName,
        src: listener.src,
      };
    });
  }

  get messageTabStop(): string | null {
    return this.selectedMessageKey ?? this.messageRows.find((row) => !row.divider)?.key ?? null;
  }

  selectMessage(key: string): void {
    this.selectedMessageKey = key;
    this.focusMessage();
  }

  onMessageKeydown(event: KeyboardEvent): boolean {
    const rows = this.messageRows.filter((row) => !row.divider);
    return listKeydown(event, {
      count: rows.length,
      at: rows.findIndex((row) => row.key === this.messageTabStop),
      select: (index) => this.selectMessage(rows[index].key),
      detail: () => this.messageDetail,
    });
  }

  togglePause(): void {
    this.paused = !this.paused;
    void this.debugHost.configureMessageLog({ recording: !this.paused });
    if (!this.paused && this.readsLog) void this.pollMessages();
    this.announcer.announce(this.paused ? 'Message recording paused' : 'Message recording resumed');
  }

  get pauseText(): string {
    return this.paused ? 'Resume' : 'Pause';
  }

  get pauseTitle(): string {
    return this.paused ? 'Resume recording messages (Ctrl+E)' : 'Pause recording messages (Ctrl+E)';
  }

  async clearMessages(): Promise<void> {
    await this.debugHost.clearMessageLog();
    this.dropMessages();
    if (this.readsLog) void this.pollMessages();
    this.announcer.announce('Messages cleared');
  }

  private dropMessages(): void {
    this.messages = [];
    this.pagesLeft.clear();
    this.selectedMessageKey = null;
  }

  setPreserveLog(on: boolean): void {
    this.preserveLog = on;
    writePref(PREF_MESSAGING_PRESERVE_LOG, String(on));
  }

  /** A message from before a reload: its seq now names a message of the new page */
  private isEarlier(m: PagedMessage): boolean {
    if (m.page === this.page) return false;
    this.announcer.announce(EARLIER_MESSAGE);
    return true;
  }

  async logPayload(): Promise<void> {
    const m = this.selectedMessage;
    if (!m || this.isEarlier(m)) return;
    let result = await this.debugHost.logToConsole({ kind: 'message', seq: m.seq }, [], `${m.name} payload`);
    // the page holds a payload weakly and can free it while its message is still listed
    if (isHookCallError(result) && result.error === 'not-found') result = await this.debugHost.logCopy(m.payload, `${m.name} payload`);
    if (isHookCallError(result)) this.announcer.announce(couldNot('log the payload', result.error));
    else if (!result.found) this.announcer.announce(EARLIER_MESSAGE);
    else this.announcer.announce(`Logged the ${m.name} payload to console`);
  }

  async copyPayload(): Promise<void> {
    const m = this.selectedMessage;
    if (!m || this.isEarlier(m)) return;
    const json = await this.debugHost.getMessageJson(m.seq);
    if (isHookCallError(json)) {
      this.announcer.announce(couldNot('copy the payload', json.error));
      return;
    }
    const failure = await writeClipboard(hideInMessage(m.name, json, readHidePattern()), 'the payload');
    this.announcer.announce(failure ?? `Copied the ${m.name} payload as JSON`);
  }

  messageFilterTextChanged(): void {
    this.typing.run(this.messageFilterText);
  }

  clearMessageFilter(): void {
    this.messageFilterText = '';
    this.messageFilterInput?.focus();
  }

  /** The selection follows the focus here, as with the arrow keys */
  focusMessages(first: boolean): void {
    const rows = this.messageRows.filter((row) => !row.divider);
    const row = (first ? null : rows.find((r) => r.key === this.selectedMessageKey)) ?? rows[0];
    if (row) this.selectMessage(row.key);
  }

  private onNavigation(events: HookEvent<RouterNavigationEvent>[]): void {
    if (!this.isVisible || this.navigationTimer || !events.some((event) => NAVIGATED.has(event.payload?.channel))) return;
    this.navigationTimer = setTimeout(() => {
      this.navigationTimer = null;
      void this.refresh();
    }, NAVIGATION_COALESCE_MS);
  }

  // Derived view state

  get apps(): MessagingApp[] {
    return this.snapshot?.apps ?? [];
  }

  @computed({ deps: ['snapshot'], flush: 'sync' })
  get entries(): Map<string, NameEntry> {
    const entries = new Map<string, NameEntry>();
    const add = (appIndex: number, group: MessagingGroup, item: MessagingName, opaque = false, containerId?: string) => {
      const id = nameId(appIndex, group, item.name, containerId);
      entries.set(id, { id, appIndex, containerId, group, name: item.name, label: item.name, count: item.count, opaque, published: item.published, lastT: item.lastT });
    };
    for (const app of this.apps) {
      listOf(app.channels).forEach((c) => add(app.appIndex, 'channel', c, c.opaque));
      listOf(app.types).forEach((t) => add(app.appIndex, 'type', t));
      listOf(app.signals).forEach((s) => add(app.appIndex, 'signal', s));
      for (const child of app.aggregators ?? []) {
        listOf(child.channels).forEach((c) => add(app.appIndex, 'channel', c, c.opaque, child.containerId));
        listOf(child.types).forEach((t) => add(app.appIndex, 'type', t, false, child.containerId));
      }
    }
    return entries;
  }

  @computed({ deps: ['snapshot', 'growth', 'showFramework', 'shell.appScope', 'shell.appNames'], flush: 'sync' })
  get treeItems(): TreeItem[] {
    const growth = this.growth;
    const nameItem = (appIndex: number, group: MessagingGroup, item: MessagingName, containerId?: string): TreeItem => {
      const id = nameId(appIndex, group, item.name, containerId);
      const unheard = group !== 'signal' && item.count === 0 && !!item.published;
      const disposed = group !== 'signal' && item.count === 0 && !unheard;
      const badges: TreeBadge[] = [{ text: plural(item.count, 'subscriber'), word: plural(item.count, 'subscriber') + (disposed ? ', disposed' : ''), count: true, className: 'messaging-count' }];
      if (growth[id]) badges.push({ text: `+${formatNumber(growth[id])}`, word: `${formatNumber(growth[id])} more than the previous snapshot`, count: true, className: 'messaging-growth', title: GROWTH_TITLE });
      if (item.published) {
        const last = item.lastT ? `, last ${formatTimestamp(item.lastT)}` : '';
        badges.push({ text: `· ${formatNumber(item.published)} published`, word: `${formatNumber(item.published)} published`, count: true, className: 'messaging-published', title: `${formatNumber(item.published)} published since the panel opened or the log was cleared${last}` });
      }
      if (unheard) badges.push({ text: '⚠', word: 'published with no subscribers', count: true, className: 'messaging-warning', title: NO_SUBSCRIBERS });
      return {
        id,
        label: item.name,
        badges,
        children: [],
        className: unheard ? 'messaging-warn' : disposed ? 'messaging-muted' : undefined,
        title: group === 'type' ? typeTitle(item.name) : undefined,
        keyshortcuts: 'Alt+Enter',
        opens: item.count && !(item as Partial<MessagingChannel>).opaque ? 'Go to its subscribers' : undefined,
        highlightId: null,
      };
    };
    const group = (id: string, label: string, children: TreeItem[], extra: Partial<TreeItem> = {}): TreeItem => ({ id, label, children, highlightId: null, ...extra });
    const groupsOf = (app: MessagingApp): TreeItem[] => {
      const n = app.appIndex;
      const channels = listOf<MessagingChannel>(app.channels);
      const groups = [
        group(`${n}:channels`, 'Channels in Root container', channels.filter((c) => !c.framework).map((c) => nameItem(n, 'channel', c)), { title: 'Root container only' }),
        group(`${n}:types`, 'Message types', listOf(app.types).map((t) => nameItem(n, 'type', t)), { title: 'Messages published and subscribed by class' }),
        ...(app.aggregators ?? []).map((child) =>
          group(`${n}:${child.containerId}:aggregator`, `Channels in ${child.owner}`, [
            ...listOf<MessagingChannel>(child.channels).filter((c) => this.showFramework || !c.framework).map((c) => nameItem(n, 'channel', c, child.containerId)),
            ...listOf(child.types).map((t) => nameItem(n, 'type', t, child.containerId)),
          ], { title: `Event aggregator registered in ${child.owner}'s own container` })),
      ];
      if (this.showFramework) groups.push(group(`${n}:framework`, 'Framework channels', channels.filter((c) => c.framework).map((c) => nameItem(n, 'channel', c)), { collapsed: true }));
      groups.push(group(`${n}:signals`, 'Signals', listOf(app.signals).map((s) => nameItem(n, 'signal', s))));
      return groups;
    };
    const apps = this.apps;
    if (apps.length === 1) return groupsOf(apps[0]);
    return apps.flatMap((app, i) => (this.inScope(app.appIndex) ? [group(`app:${app.appIndex}`, this.appName(app, i), groupsOf(app))] : []));
  }

  private appName(app: MessagingApp, i: number): string {
    return this.shell?.appNames?.[app.appIndex] ?? `App ${i + 1}`;
  }

  get emptyMessages(): string[] {
    if (this.filter) return [];
    const multi = this.apps.length > 1;
    return this.apps.flatMap((app, i) => {
      if (!this.inScope(app.appIndex)) return [];
      const prefix = multi ? `${this.appName(app, i)}: ` : '';
      const lines: string[] = [];
      const part = (value: MessagingPart<unknown>, title: string, empty: string | null) => {
        if (value === 'unavailable') lines.push(`${title}: ${UNAVAILABLE}`);
        else if (isHookCallError(value)) lines.push(`${title} could not be read: ${value.error}`);
        else if (Array.isArray(value) && !value.length && empty) lines.push(empty);
      };
      if (app.channels === null) lines.push(`No event aggregator yet. Aurelia creates it the first time the app injects ${app.version === 1 ? '' : 'I'}EventAggregator.`);
      else {
        const appChannels = Array.isArray(app.channels) ? app.channels.filter((c) => !c.framework) : app.channels;
        part(appChannels, 'Channels', 'No channels yet. They appear when the app subscribes to a message.');
        part(app.types, 'Message types', 'No message types yet. They appear when the app subscribes with a message class.');
      }
      if (app.signals === null) lines.push('No signals yet. They appear after the first binding that uses & signal.');
      else part(app.signals, 'Signals', 'No signals yet. They appear after the first binding that uses & signal.');
      return lines.map((line) => prefix + line);
    });
  }

  get noMatches(): boolean {
    const matcher = this.channelMatcher;
    if (!this.filter || matcher.invalid || !this.snapshot) return false;
    return ![...this.entries.values()].some((entry) => this.inScope(entry.appIndex) && matcher.test(entry.label) && (this.showFramework || !this.isFrameworkEntry(entry)));
  }

  @computed({ deps: ['snapshot'], flush: 'sync' })
  get frameworkIds(): Set<string> {
    return new Set(this.apps.flatMap((app) => listOf<MessagingChannel>(app.channels).filter((c) => c.framework).map((c) => nameId(app.appIndex, 'channel', c.name))));
  }

  /** The hook names an arrow function by its subscribe site, in the file as the page runs it */
  private namesOf(listener: MessagingListener): { label: string; site: string } {
    const { src, site: recorded, label } = listener;
    const site = src ? siteText(this.debugHost.sites.shown(src)) : recorded?.replace(/:\d+$/, '') ?? '';
    return label === recorded ? { label: site, site: '' } : { label, site };
  }

  private isFrameworkEntry(entry: NameEntry): boolean {
    return this.frameworkIds.has(entry.id);
  }

  get noMatchText(): string {
    return noMatch('channels or signals', this.filter);
  }

  get showFirstError(): boolean {
    return !!this.snapshotError;
  }

  get selected(): NameEntry | null {
    return this.selectedId ? this.entries.get(this.selectedId) ?? null : null;
  }

  get selectedGone(): boolean {
    return !!this.selectedKey && !!this.snapshot && !this.selected;
  }

  get goneText(): string {
    return `${this.selectedKey?.name ?? ''} is no longer subscribed.`;
  }

  get showDetail(): boolean {
    return !!this.selected;
  }

  get selectedTitle(): string {
    return this.selected?.label ?? '';
  }

  get selectedSummary(): string {
    const entry = this.selected;
    if (!entry) return '';
    const kind = entry.group === 'type' ? 'message type' : entry.group;
    const published = entry.published ? ` · ${formatNumber(entry.published)} published` : '';
    return `${kind} · ${plural(entry.count, 'subscriber')}${published}`;
  }

  get isOpaque(): boolean {
    return !!this.selected?.opaque;
  }

  get opaqueText(): string {
    return `${plural(this.selected?.count ?? 0, 'subscriber')} through the router's event wrapper. They cannot be named, and Open in Sources would show router code.`;
  }

  get isSignal(): boolean {
    return this.selected?.group === 'signal';
  }

  get ownerHeader(): string {
    return this.listeners?.rows.some((listener) => listener.ownerName) ? 'Owner' : 'Subscribed at';
  }

  get listLabel(): string {
    const entry = this.selected;
    return entry ? `Subscribers of ${entry.name}` : '';
  }

  get listenerRows(): ListenerRow[] {
    const signal = this.isSignal;
    return (this.listeners?.rows ?? []).map((listener, index) => {
      const { label, site } = this.namesOf(listener);
      const owner = listener.ownerName ? listener.ownerName : site;
      const kind = listener.kind ? SIGNAL_KINDS[listener.kind] : listener.once ? 'once' : '';
      const primary = signal ? !!listener.ownerId : true;
      const opens = signal ? listener.ownerId && 'Select in Components' : !listener.sourceless && 'Open in Sources';
      return {
        index,
        domId: `messaging-listener-${index}`,
        label,
        title: opens ? label + opensWith(opens) : label,
        ariaLabel: [label, listener.bound ? 'bound' : '', kind, owner].filter(Boolean).join(', '),
        kind,
        owner,
        keyshortcuts: primary ? 'Alt+Enter' : null,
        listener,
      };
    });
  }

  get noListeners(): boolean {
    return !!this.listeners && !this.listeners.opaque && this.listeners.rows.length === 0;
  }

  get selectedRow(): ListenerRow | null {
    return this.rowIndex === null ? null : this.listenerRows[this.rowIndex] ?? null;
  }

  get tabStopIndex(): number {
    return this.rowIndex ?? 0;
  }

  get canOpenSource(): boolean {
    return !!this.selectedRow && !this.isSignal && !this.isOpaque && !this.selectedRow.listener.sourceless;
  }

  get canSelectComponent(): boolean {
    return !!this.selectedRow?.listener.ownerId;
  }

  get canLog(): boolean {
    return !!this.selectedRow && !this.isOpaque;
  }

  get rowReason(): string | null {
    if (this.selectedRow) return null;
    return NO_ROW;
  }

  get openTitle(): string {
    return this.rowReason ?? this.selectedRow?.listener.sourceless ?? 'Open in Sources (Alt+O)';
  }

  get selectedSubject(): string {
    return this.selectedRow?.label ?? '';
  }

  get canOpenInEditor(): boolean {
    return this.canOpenSource;
  }

  get noEditorReason(): string | null {
    return this.rowReason ?? this.selectedRow?.listener.sourceless ?? null;
  }

  get selectTitle(): string {
    if (this.rowReason) return this.rowReason;
    return this.canSelectComponent ? selectTitle(this.selectedRow?.listener.ownerName) : 'This subscriber has no component';
  }

  get selectLabel(): string {
    const name = this.selectedRow?.listener.ownerName;
    return name ? `Select in Components: ${name}` : 'Select in Components';
  }

  get logTitle(): string {
    return this.rowReason ?? '';
  }

  get logLabel(): string {
    return this.selectedRow ? `Log to console: ${this.selectedRow.label}` : 'Log to console';
  }

  get dispatchLabel(): string {
    return `Dispatch signal ${this.selected?.name ?? ''}`;
  }

  // Snapshot pulls

  async refresh(): Promise<void> {
    this.clearTimers();
    this.busy = true;
    if (!this.snapshot && !this.loadingTimer) this.loadingTimer = setTimeout(() => (this.loadingShown = true), LOADING_DELAY_MS);
    const result = await this.debugHost.getMessagingSnapshot();
    this.busy = false;
    if (this.loadingTimer) clearTimeout(this.loadingTimer);
    this.loadingTimer = null;
    this.loadingShown = false;
    if (this.refreshAgain) {
      this.refreshAgain = false;
      return this.refresh();
    }
    const answered = !isHookCallError(result) && result.apps.length > 0;
    if (!answered && this.retriesLeft > 0) {
      this.retriesLeft--;
      this.retryTimer = setTimeout(() => void this.refresh(), NAVIGATION_RETRY_MS);
      return;
    }
    this.retriesLeft = 0;
    if (answered && this.logMissed && this.readsLog) void this.pollMessages();
    if (isHookCallError(result)) {
      this.snapshotError = result.error;
      return;
    }
    this.snapshotError = null;
    this.applySnapshot(result);
    if (this.selected) await this.loadListeners();
    else this.listeners = null;
  }

  private applySnapshot(snapshot: MessagingSnapshot): void {
    const counts = new Map<string, number>();
    const growth: Record<string, number> = {};
    this.snapshot = snapshot;
    for (const entry of this.entries.values()) {
      counts.set(entry.id, entry.count);
      const before = this.counts.get(entry.id);
      if (before !== undefined && entry.count > before) growth[entry.id] = entry.count - before;
    }
    this.counts = counts;
    this.growth = growth;
  }

  // Selection

  async select(id: string): Promise<void> {
    const entry = this.entries.get(id);
    if (!entry) return;
    this.selectedId = id;
    this.selectedKey = { appIndex: entry.appIndex, group: entry.group, name: entry.name, containerId: entry.containerId };
    this.rowIndex = null;
    this.listeners = null;
    this.closePublish();
    await this.loadListeners();
  }

  async loadListeners(): Promise<void> {
    const key = this.selectedKey;
    if (!key) return;
    const result = await this.debugHost.getMessagingListeners(key.appIndex, key.group, key.name, key.containerId);
    if (this.selectedKey !== key) return;
    if (isHookCallError(result)) {
      this.listenerError = result.error;
      this.listeners = null;
      return;
    }
    this.listenerError = null;
    this.listeners = result;
    this.subscriberColumns.columns.find((column) => column.id === 'owner')!.label = this.ownerHeader;
    if (this.rowIndex !== null && this.rowIndex >= result.rows.length) this.rowIndex = null;
    if (this.rowIndex === null && result.rows.length) this.rowIndex = 0;
  }

  get kindsHidden(): boolean {
    return !this.listenerRows.some((row) => row.kind || row.listener.bound);
  }

  selectRow(index: number): void {
    this.rowIndex = index;
  }

  private focusFirstListener(): void {
    if (!this.listenerRows.length) return;
    this.rowIndex ??= 0;
    focusRow(this.list, this.rowIndex);
  }

  runPrimary(index: number): void {
    this.rowIndex = index;
    if (this.isSignal) {
      if (this.canSelectComponent) void this.selectOwner();
    } else if (this.canOpenSource) void this.openSource();
  }

  onListKeydown(event: KeyboardEvent): boolean {
    return listKeydown(event, {
      count: this.listenerRows.length,
      at: this.tabStopIndex,
      select: (index) => {
        this.rowIndex = index;
        focusRow(this.list, index);
      },
      open: (index) => this.runPrimary(index),
    });
  }

  onTreeKeydown(event: KeyboardEvent): boolean {
    return treeKeydown(event, this.selectedId, this.subscriberDetail);
  }

  onDetailKeydown(event: KeyboardEvent): boolean {
    return detailKeydown(event, () => (this.messagesShown ? this.focusMessage() : this.treeView?.focusSelected()));
  }

  // Actions

  async openSource(): Promise<void> {
    const key = this.selectedKey;
    const row = this.selectedRow;
    if (!key || !row || !this.canOpenSource) return;
    const result = await this.debugHost.openMessagingSource(key.appIndex, key.group, key.name, row.index, key.containerId);
    if (result === true) return;
    if (isHookCallError(result) && result.error === 'DevTools not available') this.announcer.announce('Open in Sources needs DevTools');
    else {
      this.announcer.announce(couldNotOpen(row.label, result));
      void this.loadListeners();
    }
  }

  async openInEditor(): Promise<void> {
    const key = this.selectedKey;
    const row = this.selectedRow;
    if (!key || !row || !this.canOpenInEditor) return;
    await this.editor.open({ kind: 'messaging', appIndex: key.appIndex, group: key.group, name: key.name, index: row.index, containerId: key.containerId });
  }

  async selectOwner(): Promise<void> {
    const ownerId = this.selectedRow?.listener.ownerId;
    if (!ownerId) return;
    await this.loadListeners();
    if (!this.listeners?.rows.some((row) => row.ownerId === ownerId)) {
      this.announcer.announce(COMPONENT_GONE);
      return;
    }
    this.selectComponent(ownerId);
  }

  async log(): Promise<void> {
    const key = this.selectedKey;
    const row = this.selectedRow;
    if (!key || !row || !this.canLog) return;
    const target: ConsoleLogTarget = { kind: 'listener', appIndex: key.appIndex, group: key.group, name: key.name, index: row.index, containerId: key.containerId };
    const result = await this.debugHost.logToConsole(target, [], `${key.name} ${row.label}`);
    if (isHookCallError(result)) this.announcer.announce(couldNot(`log ${row.label}`, result.error));
    else if (!result.found) {
      this.announcer.announce(`${row.label} is no longer subscribed`);
      void this.loadListeners();
    } else this.announcer.announce(`Logged ${row.label} to console`);
  }

  async dispatch(): Promise<void> {
    const key = this.selectedKey;
    if (!key || key.group !== 'signal') return;
    const result = await this.debugHost.dispatchSignal(key.appIndex, key.name);
    this.announcer.announce(isHookCallError(result) ? couldNot(`dispatch ${key.name}`, result.error) : `Dispatched ${key.name}`);
  }

  get canPublish(): boolean {
    return this.selected?.group === 'channel';
  }

  get publishLabel(): string {
    return `Publish a message on ${this.selected?.name ?? ''}`;
  }

  get publishFramework(): boolean {
    return !!this.selected?.name.startsWith('au:');
  }

  /** Root first, then every event aggregator a component container of the app holds; none when there are no such */
  get publishTargets(): PublishTarget[] {
    const children = this.apps.find((app) => app.appIndex === this.selected?.appIndex)?.aggregators ?? [];
    if (!children.length) return [];
    return [{ value: '', label: ROOT_AGGREGATOR }, ...children.map((child) => ({ value: child.containerId, label: aggregatorLabel(child.owner) }))];
  }

  get publishInvalid(): boolean {
    return !!this.publishError;
  }

  openPublish(): void {
    this.publishOpen = true;
    this.publishText = '{}';
    this.publishOn = '';
    this.publishError = null;
    queueTask(() => this.publishInput?.focus());
  }

  closePublish(): void {
    this.publishOpen = false;
    this.publishError = null;
  }

  async publish(): Promise<void> {
    const key = this.selectedKey;
    if (!key || key.group !== 'channel') return;
    try {
      JSON.parse(this.publishText);
    } catch (error) {
      this.publishError = `Invalid JSON: ${error instanceof Error ? error.message : String(error)}`;
      return;
    }
    // A chosen aggregator a refresh no longer lists still goes to the page, which answers that it is gone, instead of falling back to the root
    const containerId = this.publishOn || undefined;
    const on = this.publishTargets.find((target) => target.value === containerId);
    const result = await this.debugHost.publishMessage(key.appIndex, key.name, this.publishText, containerId);
    if (isHookCallError(result)) {
      this.publishError = result.error;
      return;
    }
    this.closePublish();
    this.announcer.announce(on ? `Published on ${key.name} (${on.label})` : `Published on ${key.name}`);
    void this.refresh();
  }

  onPublishKeydown(event: KeyboardEvent): boolean {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void this.publish();
    else if (event.key === 'Escape') this.closePublish();
    else return true;
    event.preventDefault();
    event.stopPropagation();
    return false;
  }

  // Toolbar

  toggleFramework(): void {
    this.showFramework = !this.showFramework;
    writePref(PREF_MESSAGING_FRAMEWORK, String(this.showFramework));
  }

  toggleRegex(): void {
    this.regex = !this.regex;
    writePref(regexPrefKey('messaging'), String(this.regex));
    this.applyFilter();
  }

  filterTextChanged(): void {
    this.applyFilter();
  }

  applyFilter(): void {
    this.filter = this.filterText.trim();
    if (this.noMatches) this.announcer.announce(this.noMatchText);
  }

  clearFilter(): void {
    this.filterText = '';
    this.applyFilter();
    this.filterInput?.focus();
  }

  /** Cross-tab entry point from the Timeline: filter to one channel, select and focus it. */
  async showChannel(name: string): Promise<void> {
    this.subTab = 'subscribers';
    this.filterText = name;
    this.applyFilter();
    if (!this.snapshot) await this.refresh();
    const entry = [...this.entries.values()].find((e) => e.name === name || e.label === name);
    if (!entry) {
      this.applyFilter();
      return;
    }
    if (this.isFrameworkEntry(entry) && !this.showFramework) this.toggleFramework();
    await this.select(entry.id);
    this.treeView?.reveal(entry.id);
    this.treeView?.focusLater(entry.id);
  }
}
