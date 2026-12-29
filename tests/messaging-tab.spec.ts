import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { MessagingTab, LOADING_DELAY_MS, NAVIGATION_COALESCE_MS, PREF_MESSAGING_FRAMEWORK } from '@/panel/tabs/messaging-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { TYPING_PAUSE_MS } from '@/sidebar/typing-pause';
import { HighlightSource } from '@/sidebar/components/highlight-source';
import { IHighlightService } from '@/sidebar/highlight-service';
import { SplitPane } from '@/sidebar/components/split-pane';
import { splitPrefKey } from '@/sidebar/preferences';
import { TreeView } from '@/sidebar/components/tree-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { TabBar } from '@/sidebar/components/tab-bar';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { HookEvent, MessageLogEntry, MessagingApp, MessagingListeners, MessagingSnapshot, RouterNavigationEvent } from '@/shared/types';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import type { Located } from '@/sidebar/source-locator';
import { original, stubSites, checkColumns, controlNames, defineElement, typeAndPress, enterAndLeave, useButtonKeys } from './helpers';
import { StackTrace } from '@/sidebar/components/stack-trace';
import { PropertyList } from '@/sidebar/components/property-list';
import { IEditorOpener } from '@/sidebar/editor-opener';

useButtonKeys();

const app = (extra: Partial<MessagingApp> = {}, appIndex = 0): MessagingApp => ({
  appIndex,
  version: 2,
  channels: [
    { name: 'au:router:navigation-end', count: 6, framework: true, opaque: true },
    { name: 'user:saved', count: 2, framework: false, opaque: false },
    { name: 'wizard:step', count: 0, framework: false, opaque: false },
  ],
  types: [{ name: 'Qx', count: 1 }],
  signals: [{ name: 'refresh', count: 3 }],
  ...extra,
});
const snap = (...apps: MessagingApp[]): MessagingSnapshot => ({ apps: apps.length ? apps : [app()] });

const LISTENERS: Record<string, MessagingListeners> = {
  'user:saved': { opaque: false, rows: [{ label: 'onUserSaved' }, { label: 'handleSave', bound: true }] },
  refresh: {
    opaque: false,
    rows: [
      { label: "tick() & signal:'refresh'", kind: 'text', ownerId: 'aui-7', ownerName: 'home-page' },
      { label: 'debounce/throttle flush', kind: 'flush' },
    ],
  },
  Qx: { opaque: false, rows: [{ label: 'onChanged' }] },
  'au:router:navigation-end': { opaque: true, rows: [] },
};

function makeHost(snapshot: unknown = snap()) {
  return {
    sites: stubSites(),
    getMessagingSnapshot: mock(async (): Promise<unknown> => snapshot),
    getMessagingListeners: mock(async (_app: number, _group: string, name: string, _containerId?: string): Promise<unknown> => LISTENERS[name] ?? { error: 'gone' }),
    dispatchSignal: mock(async (_app: number, _name: string): Promise<unknown> => ({ ok: true })),
    publishMessage: mock(async (_app: number, _channel: string, _json: string, _containerId?: string): Promise<unknown> => ({ ok: true })),
    openMessagingSource: mock(async (_app: number, _group: string, _name: string, _index: number, _containerId?: string): Promise<unknown> => true),
    logToConsole: mock(async (_target: unknown, _path: unknown[], _label: string): Promise<unknown> => ({ ok: true, found: true })),
    highlight: mock(async () => true),
    configureMessageLog: mock(async (config: { recording: boolean }): Promise<unknown> => config),
    getMessageLog: mock(async (_since?: number): Promise<unknown> => ({ entries: [] as MessageLogEntry[], recording: true, dropped: 0 })),
    clearMessageLog: mock(async (): Promise<unknown> => true),
    getMessageJson: mock(async (_seq: number): Promise<unknown> => '{\n  "id": 1\n}'),
  };
}

function makeShell() {
  const navigation = new Set<(events: HookEvent<RouterNavigationEvent>[]) => void>();
  const pages = new Set<() => void>();
  const logged = new Set<() => void>();
  return {
    status: { version: 2 as number | null },
    activeTab: 'messaging',
    messagingTab: null as MessagingTab | null,
    onNavigationEvents: mock((fn: (events: HookEvent<RouterNavigationEvent>[]) => void) => {
      navigation.add(fn);
      return () => navigation.delete(fn);
    }),
    onPageNavigated: mock((fn: () => void) => {
      pages.add(fn);
      return () => pages.delete(fn);
    }),
    navigate: (channel = 'au:router:navigation-end') =>
      navigation.forEach((fn) => fn([{ kind: 'navigation', seq: 1, t: 0, payload: { channel, id: 1, instructions: '', trigger: null } }])),
    pageNavigated: () => pages.forEach((fn) => fn()),
    onMessagesLogged: mock((fn: () => void) => {
      logged.add(fn);
      return () => logged.delete(fn);
    }),
    messagesLogged: () => logged.forEach((fn) => fn()),
    selectComponent: mock((_id: string) => undefined),
  };
}

const TabElement = await defineElement('messaging-tab', MessagingTab, 'src/panel/tabs/messaging-tab.html');
const elements = await Promise.all([
  defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
  defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
  defineElement('stack-trace', StackTrace, 'src/sidebar/components/stack-trace.html'),
]);

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost(), shell = makeShell()) {
  const highlight = { enter: mock(), leave: mock(), focus: mock(), blur: mock(), register: mock(), unregister: mock(), release: mock() };
  const announcer = new Announcer();
  const fixture = createFixture(
    '<div hidden.bind="hidden"><au-compose component.bind="tab" model.bind="shell"></au-compose></div><footer aria-label="Status"><refresh-button if.bind="shell.messagingTab.statusRefresh" things.bind="shell.messagingTab.statusRefresh.things" refresh.bind="shell.messagingTab.statusRefresh.run"></refresh-button></footer>',
    class {
      tab = TabElement;
      shell = shell;
      hidden = false;
    },
    [TabElement, ...elements, HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer), Registration.instance(IHighlightService, highlight)]
  );
  await fixture.startPromise;
  fixture.container.get(IEditorOpener).setOrigin('http://localhost:4173');
  fixture.container.get(IEditorOpener).claimOldRoot();
  await settle();
  await settle();
  const root = fixture.appHost;
  const row = (name: string) => [...root.querySelectorAll<HTMLElement>('[role="treeitem"]')].find((r) => r.getAttribute('aria-label')?.split(', ')[0] === name)!;
  const nav: Record<string, string> = { 'Open in Sources': '.nav-sources', 'Open in editor': '.nav-editor' };
  const button = (text: string) => (nav[text] ? root.querySelector<HTMLButtonElement>(`.detail-actions ${nav[text]}`) : [...root.querySelectorAll<HTMLButtonElement>('.detail-actions button')].find((b) => b.textContent?.trim() === text))!;
  const options = () => [...root.querySelectorAll<HTMLElement>('.messaging-listeners [role="option"]')];
  const menu = async () => {
    await click(root.querySelector('.messaging-subscriber-detail .detail-actions button[title="More actions"]')!);
    return button('Log to console');
  };
  const messages = () => [...root.querySelectorAll<HTMLElement>('.messaging-log [role="option"]')];
  const subTab = (name: string) => root.querySelector<HTMLElement>(`#tab-${name}`)!;
  const click = async (el: Element) => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
  };
  const dblclick = async (el: Element) => {
    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
  };
  const vm = shell.messagingTab!;
  return Object.assign(fixture, { host, shell, root, row, button, menu, options, messages, subTab, click, dblclick, announcer, vm });
}

const typingPause = async () => {
  await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS + 20));
  await settle();
};

const press = (target: EventTarget, init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

describe('MessagingTab rendered: tree and states', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('keeps Pause and Clear in the toolbar and gives each list one search row with the Framework chip, and Refresh in the bar on Subscribers only', async () => {
    const { root, subTab, click, stop } = await render();
    const barRefresh = () => [...root.querySelectorAll('footer refresh-button button')].map((b) => b.getAttribute('aria-label'));
    expect(barRefresh()).toEqual([]);
    expect(controlNames(root, '.messaging-log-toolbar')).toEqual([
      'Pause', 'Clear the message log', 'Preserve log',
    ]);
    expect(controlNames(root, '#panel-messages > search-row')).toEqual(['Filter messages', 'Use regular expression', 'Framework']);
    expect(controlNames(root, '#panel-subscribers > search-row')).toEqual(['Filter channels and signals', 'Use regular expression', 'Collapse all', 'Framework']);
    expect(root.querySelector('#panel-subscribers > .pane-toolbar')).toBeNull();
    const own = [...root.querySelectorAll('.messaging-tab .layer-chip')];
    expect(own.map((b) => [b.className, b.textContent!.trim(), b.getAttribute('title')])).toEqual(Array(2).fill(['layer-chip', 'Framework', "Show Aurelia's own messages (router, i18n)"]));
    expect(own.filter((b) => !b.closest('[hidden]'))).toHaveLength(1);
    const clear = root.querySelector('button[aria-label="Clear the message log"]')!;
    expect([clear.textContent!.trim(), clear.className, clear.getAttribute('data-icon')]).toEqual(['Clear', 'text-btn', 'clear']);
    expect([...root.querySelectorAll('.filter-regex')].map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['.*', '.*']);
    await click(subTab('subscribers'));
    expect(barRefresh()).toEqual(['Refresh channels and signals']);
    await click(subTab('messages'));
    expect(barRefresh()).toEqual([]);
    await stop(true);
  });

  it('shows the four groups with Framework channels collapsed and the Channels title', async () => {
    localStorage.setItem(PREF_MESSAGING_FRAMEWORK, 'true');
    const { root, row, stop } = await render();
    expect(root.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe('Channels and signals');
    const groups = [...root.querySelectorAll('[role="treeitem"][aria-level="1"]')].map((r) => r.getAttribute('aria-label'));
    expect(groups).toEqual(['Channels in Root container', 'Message types', 'Framework channels', 'Signals']);
    expect(row('Channels in Root container').getAttribute('aria-expanded')).toBe('true');
    expect(row('Channels in Root container').getAttribute('title')).toBe('Root container only');
    expect(row('Message types').getAttribute('title')).toBe('Messages published and subscribed by class');
    expect(row('Framework channels').getAttribute('aria-expanded')).toBe('false');
    expect(row('Signals').getAttribute('aria-expanded')).toBe('true');
    expect(root.textContent).toContain('Select a channel or signal to see who is listening.');
    await stop(true);
  });

  it('adds one top level per app when there are two apps, named as in the app switcher once that is known', async () => {
    const shell = Object.assign(makeShell(), { appNames: [] as string[] });
    const { root, stop } = await render(makeHost(snap(app(), app({}, 1))), shell);
    const top = [...root.querySelectorAll('[role="treeitem"][aria-level="1"]')].map((r) => r.getAttribute('aria-label'));
    expect(top).toEqual(['App 1', 'App 2']);
    shell.appNames = ['app', 'second-app'];
    await settle();
    expect([...root.querySelectorAll('[role="treeitem"][aria-level="1"]')].map((r) => r.getAttribute('aria-label'))).toEqual(['app', 'second-app']);
    expect(root.querySelectorAll('[role="treeitem"][aria-level="2"][aria-label="Channels in Root container"]')).toHaveLength(2);
    await stop(true);
  });

  it('names rows with counts, labels types as classes and mutes disposed channels', async () => {
    const { row, stop } = await render();
    expect(row('user:saved').getAttribute('aria-label')).toBe('user:saved, 2 subscribers');
    expect(row('Qx').getAttribute('title')).toBe('Class names are minified in production builds');
    expect(row('refresh').getAttribute('aria-label')).toBe('refresh, 3 subscribers');
    expect(row('wizard:step').getAttribute('aria-label')).toBe('wizard:step, 0 subscribers, disposed');
    expect(row('wizard:step').classList.contains('messaging-muted')).toBe(true);
    expect(row('user:saved').classList.contains('messaging-muted')).toBe(false);
    await stop(true);
  });

  it('shows a +N growth badge only when a count grew since the previous snapshot', async () => {
    const host = makeHost();
    const { vm, row, stop } = await render(host);
    host.getMessagingSnapshot.mockResolvedValue(snap(app({ channels: [{ name: 'user:saved', count: 3, framework: false, opaque: false }] })));
    await vm.refresh();
    await settle();
    expect(row('user:saved').getAttribute('aria-label')).toBe('user:saved, 3 subscribers, 1 more than the previous snapshot');
    expect(row('user:saved').textContent).toContain('+1');
    await vm.refresh();
    await settle();
    expect(row('user:saved').getAttribute('aria-label')).toBe('user:saved, 3 subscribers');
    host.getMessagingSnapshot.mockResolvedValue(snap(app({ channels: [{ name: 'user:saved', count: 1, framework: false, opaque: false }] })));
    await vm.refresh();
    await settle();
    expect(row('user:saved').getAttribute('aria-label')).toBe('user:saved, 1 subscriber');
    expect(row('user:saved').querySelector('.messaging-count')!.textContent!.trim()).toBe('1 subscriber');
    await stop(true);
  });

  it('hides the framework group by default, shows it with the chip and remembers it', async () => {
    const first = await render();
    const chip = first.root.querySelector<HTMLButtonElement>('search-row .layer-chip')!;
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    expect(first.row('Framework channels')).toBeUndefined();
    expect(first.row('au:router:navigation-end')).toBeUndefined();
    chip.click();
    await settle();
    expect(first.row('Framework channels')).toBeDefined();
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem(PREF_MESSAGING_FRAMEWORK)).toBe('true');
    await first.stop(true);
    const second = await render();
    expect(second.row('Framework channels')).toBeDefined();
    await second.stop(true);
  });

  it('narrows by the filter and shows the no-match line', async () => {
    const { root, vm, row, stop } = await render();
    vm.filterText = 'refresh';
    vm.applyFilter();
    await settle();
    expect(row('refresh').hidden).toBe(false);
    expect(row('user:saved').hidden).toBe(true);
    vm.subTab = 'subscribers';
    expect(vm.matchText).toBe('1 match');
    expect(vm.statusItems).toEqual(['2 channels', '1 message type', '1 signal']);
    vm.filterText = 'zzz';
    vm.applyFilter();
    await settle();
    expect(root.textContent).toContain('No channels or signals match "zzz".');
    expect(vm.matchText).toBe('No matches');
    await stop(true);
  });

  it('narrows channels by a regular expression with the .* toggle and keeps all rows for an invalid one', async () => {
    const { root, vm, row, click, stop } = await render();
    vm.subTab = 'subscribers';
    await settle();
    const toggle = root.querySelector<HTMLElement>('#panel-subscribers button[aria-label="Use regular expression"]')!;
    await click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('au-devtools.filter-regex.messaging')).toBe('true');
    vm.filterText = 'refresh|user:saved';
    vm.applyFilter();
    await settle();
    expect(row('refresh').hidden).toBe(false);
    expect(row('user:saved').hidden).toBe(false);
    vm.filterText = 'user(';
    vm.applyFilter();
    await settle();
    expect(root.querySelector('#panel-subscribers input')!.getAttribute('title')).toBe('Invalid regular expression');
    expect(root.textContent).not.toContain('No channels or signals match');
    expect(row('refresh').hidden).toBe(false);
    await stop(true);
  });

  it('shows each empty group line, and no signaler is not an error', async () => {
    const { root, vm, stop } = await render(makeHost(snap(app({ channels: [], types: [], signals: null }))));
    expect(root.textContent).toContain('No channels yet. They appear when the app subscribes to a message.');
    expect(root.textContent).toContain('No signals yet. They appear after the first binding that uses & signal.');
    expect(root.querySelector('state-notice .notice-error')).toBeNull();
    vm.subTab = 'subscribers';
    expect(vm.statusItems).toEqual(['0 channels']);
    await stop(true);
  });

  it('says no event aggregator, and unavailable parts are not errors', async () => {
    const { root, stop } = await render(makeHost(snap(app({ channels: null, types: null, signals: 'unavailable' }))));
    expect(root.textContent).toContain('No event aggregator yet. Aurelia creates it the first time the app injects IEventAggregator.');
    expect(root.textContent).toContain('Not available in this Aurelia version.');
    await stop(true);
    const v1 = await render(makeHost(snap({ ...app({ channels: null, types: null }), version: 1 })));
    expect(v1.root.textContent).toContain('the first time the app injects EventAggregator.');
    await v1.stop(true);
  });

  it('shows a snapshot error with Retry and keeps the tree on a later failure', async () => {
    const host = makeHost({ error: 'boom' });
    const { root, vm, row, stop } = await render(host);
    expect(root.querySelector('.notice-error')!.textContent).toContain('boom');
    host.getMessagingSnapshot.mockResolvedValue(snap());
    await (root.querySelector('button[aria-label="Retry channels and signals"]') as HTMLButtonElement).click();
    await settle();
    expect(row('user:saved')).toBeDefined();
    host.getMessagingSnapshot.mockResolvedValue({ error: 'later' });
    await vm.refresh();
    await settle();
    expect(row('user:saved')).toBeDefined();
    expect(root.querySelector('.notice-error')!.textContent).toContain('later');
    await stop(true);
  });

  it('shows an unsupported answer as the error state with Retry, not a version notice', async () => {
    const { root, stop } = await render(makeHost({ error: 'unsupported' }));
    expect(root.querySelector('.notice-error')!.textContent).toContain('It is not available on this page.');
    expect(root.querySelector('button[aria-label="Retry channels and signals"]')).not.toBeNull();
    expect(root.textContent).not.toContain('Not supported in this version');
    expect(root.textContent).not.toContain('supports Aurelia 2');
    await stop(true);
  });

  it('shows a listener error with its own Retry and keeps the tree', async () => {
    const host = makeHost();
    host.getMessagingListeners.mockResolvedValue({ error: 'nope' });
    const { root, row, click, stop } = await render(host);
    await click(row('refresh'));
    expect(root.querySelector('.messaging-detail .notice-error')!.textContent).toContain('nope');
    expect(root.querySelector('button[aria-label="Retry subscribers"]')).not.toBeNull();
    expect(row('user:saved')).toBeDefined();
    await stop(true);
  });

  it('reads messaging on Aurelia 1 too', async () => {
    const shell = makeShell();
    shell.status.version = 1;
    const host = makeHost();
    const { root, stop } = await render(host, shell);
    expect(root.textContent).not.toContain('Not supported in this version');
    expect(host.getMessagingSnapshot).toHaveBeenCalled();
    await stop(true);
  });

  it('shows the loading text after 300 ms', async () => {
    let resolveSnapshot: (value: unknown) => void = () => undefined;
    const host = makeHost();
    host.getMessagingSnapshot.mockImplementation(() => new Promise((r) => (resolveSnapshot = r)));
    jest.useFakeTimers();
    const { root, stop } = await render(host);
    expect(root.textContent).not.toContain('Loading subscribers…');
    jest.advanceTimersByTime(LOADING_DELAY_MS);
    await settle();
    expect(root.textContent).toContain('Loading subscribers…');
    resolveSnapshot(snap());
    await settle();
    expect(root.textContent).not.toContain('Loading subscribers…');
    jest.useRealTimers();
    await stop(true);
  });
});

describe('MessagingTab rendered: selection and actions', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('loads listeners only for the clicked name and runs no action', async () => {
    const { host, root, row, options, click, stop } = await render();
    expect(host.getMessagingListeners).not.toHaveBeenCalled();
    await click(row('user:saved'));
    expect(host.getMessagingListeners.mock.calls).toEqual([[0, 'channel', 'user:saved']]);
    expect(root.querySelector('.messaging-listeners')!.getAttribute('aria-label')).toBe('Subscribers of user:saved');
    expect(options().map((o) => o.getAttribute('aria-label'))).toEqual(['onUserSaved', 'handleSave, bound']);
    expect(root.querySelector('.detail-state')!.textContent).toBe('channel · 2 subscribers');
    expect(host.dispatchSignal).not.toHaveBeenCalled();
    expect(host.openMessagingSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('moves focus to the first listener on Alt+Enter on a name and does nothing on a group', async () => {
    const { host, row, options, stop } = await render();
    press(row('Channels in Root container'), { key: 'Enter', altKey: true });
    await settle();
    expect(host.getMessagingListeners).not.toHaveBeenCalled();
    row('refresh').focus();
    press(row('refresh'), { key: 'Enter', altKey: true });
    await settle();
    await settle();
    expect(document.activeElement).toBe(options()[0]);
    await stop(true);
  });

  it('explains opaque router channels and offers no actions', async () => {
    localStorage.setItem(PREF_MESSAGING_FRAMEWORK, 'true');
    const { root, row, click, stop } = await render();
    await click(row('Framework channels').querySelector('.disclosure')!);
    await click(row('au:router:navigation-end'));
    expect(root.textContent).toContain("6 subscribers through the router's event wrapper. They cannot be named, and Open in Sources would show router code.");
    expect(root.querySelectorAll('.messaging-subscriber-detail .detail-actions button')).toHaveLength(0);
    await stop(true);
  });

  it('disables actions without a selected subscriber and labels them with their target', async () => {
    const { row, button, options, click, stop } = await render();
    await click(row('user:saved'));
    expect([...button('Open in Sources').closest('.detail-actions')!.querySelectorAll('button')].map((b) => b.textContent!.trim() || b.title)).toEqual(['Publish…', 'Sources', 'Editor', 'More actions']);
    expect(button('Open in editor').parentElement!.className).toBe('open-actions');
    expect(options()[0].getAttribute('aria-selected')).toBe('true');
    expect(button('Open in Sources').getAttribute('aria-disabled')).toBeNull();
    expect(button('Open in Sources').getAttribute('aria-label')).toBe('Open onUserSaved in Sources');
    expect(button('Open in Sources').getAttribute('aria-keyshortcuts')).toBe('Alt+O');
    await stop(true);
  });

  it('Subscribers: a name without subscribers keeps Log to console off with its reason, also for Alt+L', async () => {
    const host = makeHost();
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [] });
    const { row, click, menu, subTab, stop } = await render(host);
    await click(subTab('subscribers'));
    await click(row('user:saved'));
    const log = await menu();
    expect([log.getAttribute('aria-disabled'), log.title]).toEqual(['true', 'Select a subscriber']);
    press(window, { key: 'l', code: 'KeyL', altKey: true });
    await settle();
    expect(host.logToConsole).not.toHaveBeenCalled();
    await stop(true);
  });

  it('says in the tooltips where a double-click leads', async () => {
    const { row, options, click, stop } = await render();
    const name = (label: string) => row(label).querySelector<HTMLElement>('.node-name')!.title;
    expect(name('refresh')).toBe('refresh\nDouble-click or Alt+Enter: Go to its subscribers');
    expect(name('Channels in Root container')).toBe('Channels in Root container');
    await click(row('refresh'));
    expect(options()[0].title).toEndWith('\nDouble-click or Alt+Enter: Select in Components');
    expect(options()[1].title).not.toContain('Double-click');
    await click(row('user:saved'));
    expect(options()[0].title).toBe('onUserSaved\nDouble-click or Alt+Enter: Open in Sources');
    await stop(true);
  });

  it('disables Select in Components on a flush row, which has no shortcut', async () => {
    const { row, button, options, click, stop } = await render();
    await click(row('refresh'));
    expect(options()[0].getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
    expect(options()[1].getAttribute('aria-keyshortcuts')).toBeNull();
    await click(options()[1]);
    expect(button('Select in Components').getAttribute('aria-disabled')).toBe('true');
    await stop(true);
  });

  it('selects the owner on double click of an owned signal listener', async () => {
    const { host, shell, row, options, click, dblclick, stop } = await render();
    await click(row('refresh'));
    await dblclick(options()[0]);
    expect(shell.selectComponent.mock.calls).toEqual([['aui-7']]);
    expect(host.openMessagingSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('starts the toolbar Select in Components name with its visible text', async () => {
    const { row, options, click, button, stop } = await render();
    await click(row('refresh'));
    await click(options()[0]);
    expect(button('Select in Components').getAttribute('aria-label')).toStartWith('Select in Components: ');
    expect(button('Select in Components').title).toMatch(/^Select [\w-]+ in Components \(Alt\+C\)$/);
    await stop(true);
  });

  it('names what listens to a signal in words', async () => {
    const host = makeHost();
    const { row, options, click, stop } = await render(host);
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [{ label: 'msg | probeLocale', kind: 'vc' }, { label: 'now', kind: 'text' }, { label: 'n', kind: 'interp' }, { label: 'debounce/throttle flush', kind: 'flush' }] });
    await click(row('refresh'));
    expect(options().map((o) => o.querySelector('.messaging-kind')?.textContent ?? null)).toEqual(['value converter', 'binding', 'binding', null]);
    await stop(true);
  });

  it('announces a detached owner and stays', async () => {
    const host = makeHost();
    const { shell, row, options, click, button, announcer, stop } = await render(host);
    await click(row('refresh'));
    await click(options()[0]);
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [{ label: 'debounce/throttle flush', kind: 'flush' }] });
    await click(button('Select in Components'));
    expect(shell.selectComponent).not.toHaveBeenCalled();
    expect(announcer.message).toBe('This component is no longer on the page.');
    await stop(true);
  });

  it('opens the selected subscriber in the editor and announces the result', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'jetbrains', template: '' }));
    const host = Object.assign(makeHost(), { openInEditor: mock(async () => ({ ok: true, message: 'Opened src/a.ts:3 in JetBrains IDEs' })) });
    const { row, options, click, button, announcer, stop } = await render(host);
    await click(row('user:saved'));
    await click(options()[1]);
    const open = button('Open in editor');
    expect(open.getAttribute('aria-label')).toBe('Open handleSave in editor');
    await click(open);
    expect((host.openInEditor.mock.calls[0] as unknown[])[0]).toEqual({ kind: 'messaging', appIndex: 0, group: 'channel', name: 'user:saved', index: 1 });
    expect(announcer.message).toBe('Opened src/a.ts:3 in JetBrains IDEs');
    await stop(true);
  });

  it('opens a subscriber on double click and explains Open outside DevTools', async () => {
    const host = makeHost();
    host.openMessagingSource.mockResolvedValue({ error: 'DevTools not available' });
    const { row, options, click, dblclick, announcer, stop } = await render(host);
    await click(row('user:saved'));
    await dblclick(options()[1]);
    expect(host.openMessagingSource.mock.calls).toEqual([[0, 'channel', 'user:saved', 1]]);
    expect(announcer.message).toBe('Open in Sources needs DevTools');
    await stop(true);
  });

  it('dispatches the selected signal and logs the selected listener', async () => {
    const { host, row, options, click, button, menu, announcer, stop } = await render();
    await click(row('refresh'));
    const dispatch = button('Dispatch');
    expect(dispatch.getAttribute('aria-label')).toBe('Dispatch signal refresh');
    await click(dispatch);
    expect(host.dispatchSignal.mock.calls).toEqual([[0, 'refresh']]);
    expect(announcer.message).toBe('Dispatched refresh');
    await click(options()[0]);
    const log = await menu();
    expect(log.getAttribute('aria-label')).toStartWith('Log to console: ');
    await click(log);
    expect(host.logToConsole.mock.calls[0][0]).toEqual({ kind: 'listener', appIndex: 0, group: 'signal', name: 'refresh', index: 0 });
    await stop(true);
  });

  it('publishes a JSON payload on the selected channel', async () => {
    const { host, root, row, click, button, announcer, stop } = await render();
    await click(row('user:saved'));
    const open = button('Publish…');
    expect(open.getAttribute('aria-label')).toBe('Publish a message on user:saved');
    await click(open);
    const field = root.querySelector<HTMLTextAreaElement>('.messaging-publish textarea')!;
    expect(root.querySelector(`label[for="${field.id}"]`)?.textContent?.trim()).toBe('Payload (JSON)');
    expect(field.value).toBe('{}');
    expect(root.querySelector('.messaging-publish-note')).toBeNull();

    field.value = '{value';
    field.dispatchEvent(new Event('input'));
    await click(root.querySelector<HTMLButtonElement>('.messaging-publish-send')!);
    expect(root.querySelector('.messaging-publish-error')?.textContent).toMatch(/^Invalid JSON: /);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(host.publishMessage).not.toHaveBeenCalled();

    field.value = '{"value": 42}';
    field.dispatchEvent(new Event('input'));
    press(field, { key: 'Enter', ctrlKey: true });
    await settle();
    expect(host.publishMessage.mock.calls).toEqual([[0, 'user:saved', '{"value": 42}']]);
    expect(announcer.message).toBe('Published on user:saved');
    expect(root.querySelector('.messaging-publish')).toBeNull();
    await stop(true);
  });

  it('closes the publish editor on Cancel and keeps Enter for new lines', async () => {
    const { host, root, row, click, button, stop } = await render();
    await click(row('user:saved'));
    await click(button('Publish…'));
    const field = root.querySelector<HTMLTextAreaElement>('.messaging-publish textarea')!;
    expect(press(field, { key: 'Enter' }).defaultPrevented).toBe(false);
    await click([...root.querySelectorAll<HTMLButtonElement>('.messaging-publish button')].find((b) => b.textContent?.trim() === 'Cancel')!);
    expect(root.querySelector('.messaging-publish')).toBeNull();
    expect(host.publishMessage).not.toHaveBeenCalled();
    await stop(true);
  });

  it('offers Publish only on channels and warns on Aurelia channels', async () => {
    const host = makeHost(snap(app({ channels: [{ name: 'au:dialog:open', count: 1, framework: true, opaque: false }] })));
    const { root, vm, row, click, button, stop } = await render(host);
    await click(row('refresh'));
    expect(button('Publish…')).toBeUndefined();
    await click(row('Qx'));
    expect(button('Publish…')).toBeUndefined();
    await vm.select('0:channel:au:dialog:open');
    await settle();
    await click(button('Publish…'));
    expect(root.querySelector('.messaging-publish-note')?.textContent?.trim()).toBe('This channel belongs to Aurelia. Publishing can change app state.');
    await stop(true);
  });

  it('says a selected name is no longer subscribed after it vanished', async () => {
    const host = makeHost();
    const { root, vm, row, click, stop } = await render(host);
    await click(row('refresh'));
    host.getMessagingSnapshot.mockResolvedValue(snap(app({ signals: [] })));
    await vm.refresh();
    await settle();
    expect(root.textContent).toContain('refresh is no longer subscribed.');
    await stop(true);
  });
});

describe('MessagingTab keyboard', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('runs Ctrl+F, Alt+O, Alt+C and Alt+L with focus outside the tab body', async () => {
    const { host, shell, root, row, options, click, subTab, stop } = await render();
    await click(subTab('subscribers'));
    press(window, { key: 'f', code: 'KeyF', ctrlKey: true });
    await settle();
    expect(document.activeElement).toBe(root.querySelector('input[aria-label="Filter channels and signals"]'));

    press(window, { key: 'l', code: 'KeyL', altKey: true });
    await settle();
    expect(host.logToConsole).not.toHaveBeenCalled();
    await click(row('user:saved'));
    await click(options()[0]);
    (document.activeElement as HTMLElement | null)?.blur();
    const open = press(window, { key: 'ø', code: 'KeyO', altKey: true });
    await settle();
    expect(open.defaultPrevented).toBe(true);
    expect(host.openMessagingSource.mock.calls).toEqual([[0, 'channel', 'user:saved', 0]]);
    press(window, { key: 'l', code: 'KeyL', altKey: true });
    await settle();
    expect(host.logToConsole).toHaveBeenCalledTimes(1);

    await click(row('refresh'));
    await click(options()[0]);
    press(window, { key: 'c', code: 'KeyC', altKey: true });
    await settle();
    await settle();
    expect(shell.selectComponent.mock.calls).toEqual([['aui-7']]);
    await stop(true);
  });

  it('does nothing and prevents nothing without a target or while hidden', async () => {
    const fixture = await render();
    const { host, row, options, click, stop } = fixture;
    await click(fixture.subTab('subscribers'));
    const none = press(window, { key: 'o', code: 'KeyO', altKey: true });
    expect(none.defaultPrevented).toBe(false);
    await click(row('user:saved'));
    await click(options()[0]);
    (fixture.component as any).hidden = true;
    fixture.shell.activeTab = 'timeline';
    await settle();
    const hidden = press(window, { key: 'o', code: 'KeyO', altKey: true });
    const find = press(window, { key: 'f', code: 'KeyF', ctrlKey: true });
    expect(hidden.defaultPrevented).toBe(false);
    expect(find.defaultPrevented).toBe(false);
    expect(host.openMessagingSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('keeps shortcuts it runs away from the DevTools keyboard forwarder on document', async () => {
    const forwarded: string[] = [];
    const forwarder = (event: KeyboardEvent) => forwarded.push(event.code);
    document.addEventListener('keydown', forwarder);
    const fixture = await render();
    const { host, row, options, click, stop } = fixture;
    await click(fixture.subTab('subscribers'));
    try {
      press(document.body, { key: 'f', code: 'KeyF', ctrlKey: true });
      await click(row('user:saved'));
      await click(options()[0]);
      press(document.body, { key: 'ø', code: 'KeyO', altKey: true });
      press(document.body, { key: 'l', code: 'KeyL', altKey: true });
      press(options()[0], { key: 'Enter', code: 'Enter', altKey: true });
      press(row('user:saved'), { key: 'Enter', code: 'Enter', altKey: true });
      await settle();
      expect(host.openMessagingSource).toHaveBeenCalledTimes(2);
      expect(forwarded).toEqual([]);

      (fixture.component as any).hidden = true;
      fixture.shell.activeTab = 'timeline';
      await settle();
      press(document.body, { key: 'f', code: 'KeyF', ctrlKey: true });
      expect(forwarded).toEqual(['KeyF']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await stop(true);
    }
  });
});

describe('MessagingTab freshness', () => {
  let tab: MessagingTab;
  let host: ReturnType<typeof makeHost>;
  let shell: ReturnType<typeof makeShell>;

  const flush = async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };

  beforeEach(async () => {
    localStorage.clear();
    jest.useFakeTimers();
    host = makeHost();
    shell = makeShell();
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, new Announcer()))
      .get(MessagingTab);
    tab.activate(shell);
    tab.attaching();
    await flush();
    host.getMessagingSnapshot.mockClear();
  });

  afterEach(() => {
    tab.detaching();
    jest.useRealTimers();
  });

  it('coalesces navigation-end events into one read 250 ms after the first', async () => {
    shell.navigate();
    jest.advanceTimersByTime(50);
    shell.navigate();
    shell.navigate('au:router:navigation-start');
    jest.advanceTimersByTime(50);
    shell.navigate();
    jest.advanceTimersByTime(NAVIGATION_COALESCE_MS - 101);
    expect(host.getMessagingSnapshot).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(1);
  });

  it('does not read while hidden', async () => {
    shell.activeTab = 'timeline';
    tab.onTabActive();
    shell.navigate();
    jest.advanceTimersByTime(1000);
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    shell.activeTab = 'messaging';
    shell.pageNavigated();
    await flush();
    expect(host.getMessagingSnapshot).not.toHaveBeenCalled();
  });

  it('reads once on page navigation and once when shown again', async () => {
    shell.pageNavigated();
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(2);
  });

  it('retries after a page navigation until the new page answers, without showing the error', async () => {
    host.getMessagingSnapshot
      .mockImplementationOnce(async () => ({ error: 'Operation failed: Inspected target navigated or closed' }))
      .mockImplementationOnce(async () => ({ apps: [] }));
    shell.pageNavigated();
    await flush();
    expect(tab.snapshotError).toBeNull();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
    expect(tab.snapshotError).toBeNull();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(3);
    expect(tab.apps).toHaveLength(1);
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS * 5);
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(3);
  });

  it('reads again when the app of the new page has started, because the first answer can list it before its subscriptions', async () => {
    const started: any = await host.getMessagingSnapshot();
    host.getMessagingSnapshot.mockClear();
    host.getMessagingSnapshot.mockImplementationOnce(async () => ({ apps: started.apps.map((app: any) => ({ ...app, channels: [] })) }));
    shell.pageNavigated();
    await flush();
    expect(tab.apps[0].channels).toEqual([]);
    shell.navigate('page-load');
    jest.advanceTimersByTime(NAVIGATION_COALESCE_MS);
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(2);
    expect(tab.apps[0].channels).toEqual(started.apps[0].channels);
    expect(started.apps[0].channels.length).toBeGreaterThan(0);
  });

  it('shows the error once the retries after a page navigation run out', async () => {
    host.getMessagingSnapshot.mockImplementation(async () => ({ error: 'gone' }));
    shell.pageNavigated();
    for (let i = 0; i <= NAVIGATION_RETRIES; i++) {
      await flush();
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    }
    await flush();
    expect(tab.snapshotError).toBe('gone');
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(NAVIGATION_RETRIES + 1);
  });

  it('does not retry a plain read that fails', async () => {
    host.getMessagingSnapshot.mockImplementation(async () => ({ error: 'gone' }));
    await tab.refresh();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS * 3);
    await flush();
    expect(tab.snapshotError).toBe('gone');
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(1);
  });

  it('makes no message log read while idle, one per notice, and none while hidden', async () => {
    host.getMessageLog.mockClear();
    await tab.refresh();
    jest.advanceTimersByTime(5000);
    await flush();
    expect(host.getMessageLog).not.toHaveBeenCalled();
    shell.messagesLogged();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(1);
    shell.activeTab = 'timeline';
    tab.onTabActive();
    host.getMessageLog.mockClear();
    shell.messagesLogged();
    jest.advanceTimersByTime(5000);
    await flush();
    expect(host.getMessageLog).not.toHaveBeenCalled();
    shell.activeTab = 'messaging';
    tab.onTabActive();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(1);
  });

  it('reads once more after a read when a notice arrives during it', async () => {
    let release = () => {};
    host.getMessageLog.mockClear();
    host.getMessageLog.mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve({ entries: [], recording: true, dropped: 0 }))));
    shell.messagesLogged();
    shell.messagesLogged();
    shell.messagesLogged();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(1);
    release();
    await flush();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(5000);
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(2);
  });

  it('reads the log once on page navigation, Clear and Resume', async () => {
    host.getMessageLog.mockClear();
    shell.pageNavigated();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(1);
    await tab.clearMessages();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(2);
    tab.togglePause();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(2);
    tab.togglePause();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(3);
  });

  it('reads the log again once the new page answers when the navigation read found no hook', async () => {
    host.getMessageLog.mockImplementationOnce(async () => ({ error: 'unavailable' }));
    host.getMessagingSnapshot.mockImplementationOnce(async () => ({ error: 'Operation failed: Inspected target navigated or closed' }));
    host.getMessageLog.mockClear();
    shell.pageNavigated();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
    await flush();
    await flush();
    expect(host.getMessageLog).toHaveBeenCalledTimes(2);
    expect(host.configureMessageLog).toHaveBeenLastCalledWith({ recording: true });
  });

  it('reads the snapshot again when new messages arrive during a snapshot read', async () => {
    tab.subTab = 'subscribers';
    await flush();
    let release = () => {};
    host.getMessagingSnapshot.mockClear();
    host.getMessagingSnapshot.mockImplementationOnce(() => new Promise((resolve) => (release = () => resolve(snap()))));
    void tab.refresh();
    host.getMessageLog.mockImplementation(async (since?: number) => ({ entries: (since ?? 0) < 1 ? [entry(1, 'counter:changed')] : [], recording: true, dropped: 0 }));
    shell.messagesLogged();
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(1);
    release();
    await flush();
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(2);
  });

  it('reads the snapshot once per read with new messages while Subscribers is shown and recording', async () => {
    tab.subTab = 'subscribers';
    await flush();
    let seq = 0;
    host.getMessageLog.mockImplementation(async (since?: number) => ({ entries: seq > (since ?? 0) ? [entry(seq, 'counter:changed')] : [], recording: true, dropped: 0 }));
    host.getMessagingSnapshot.mockClear();
    shell.messagesLogged();
    await flush();
    expect(host.getMessagingSnapshot).not.toHaveBeenCalled();
    seq = 1;
    shell.messagesLogged();
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(1);
    shell.messagesLogged();
    await flush();
    expect(host.getMessagingSnapshot).toHaveBeenCalledTimes(1);

    tab.togglePause();
    host.getMessageLog.mockClear();
    shell.messagesLogged();
    await flush();
    expect(host.getMessageLog).not.toHaveBeenCalled();

    tab.togglePause();
    shell.activeTab = 'timeline';
    tab.onTabActive();
    host.getMessageLog.mockClear();
    shell.messagesLogged();
    await flush();
    expect(host.getMessageLog).not.toHaveBeenCalled();
  });

  it('adds each message once when two reads overlap', async () => {
    host.getMessageLog.mockImplementation(async () => ({ entries: [entry(1, 'a')], recording: true, dropped: 0 }));
    await Promise.all([tab.pollMessages(), tab.pollMessages()]);
    expect(tab.messages.map((m) => m.seq)).toEqual([1]);
  });

  it('keeps the selection by name and reloads its listeners', async () => {
    tab.onSelect('0:signal:refresh');
    await flush();
    expect(host.getMessagingListeners).toHaveBeenCalledTimes(1);
    shell.pageNavigated();
    await flush();
    expect(tab.selectedId).toBe('0:signal:refresh');
    expect(host.getMessagingListeners).toHaveBeenCalledTimes(2);
  });
});

describe('MessagingTab showChannel', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('filters to the exact channel, selects it and focuses its row', async () => {
    const { vm, row, host, stop } = await render();
    await vm.showChannel('user:saved');
    await settle();
    await settle();
    expect(vm.filterText).toBe('user:saved');
    expect(vm.selectedId).toBe('0:channel:user:saved');
    expect(vm.subTab).toBe('subscribers');
    expect(new Set(host.getMessagingListeners.mock.calls.map((call) => call.slice(0, 3).join()))).toEqual(new Set(['0,channel,user:saved']));
    expect(document.activeElement).toBe(row('user:saved'));
    await stop(true);
  });

  it('keeps the filter and shows the no-match line for an unknown channel', async () => {
    const { vm, root, stop } = await render();
    await vm.showChannel('nope:never');
    await settle();
    expect(vm.filterText).toBe('nope:never');
    expect(root.textContent).toContain('No channels or signals match "nope:never".');
    await stop(true);
  });
});

const entry = (seq: number, name: string, extra: Partial<MessageLogEntry> = {}): MessageLogEntry => ({
  seq,
  t: Date.UTC(2026, 0, 1, 12, 1, 2, seq),
  appIndex: 0,
  name,
  group: 'channel',
  framework: name.startsWith('au:'),
  preview: '{id: 1}',
  payload: { id: 1 },
  delivered: [],
  ...extra,
});

function withLog(entries: MessageLogEntry[], host = makeHost()) {
  host.getMessageLog.mockImplementation(async (since = 0) => ({ entries: entries.filter((e) => e.seq > since), recording: true, dropped: 0 }));
  return host;
}

const nameOf = (row: HTMLElement) => row.querySelector('.messaging-message-name')!.textContent;

describe('MessagingTab messages', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('opens on Messages, starts recording and lists the newest message first', async () => {
    const host = withLog([
      entry(1, 'user:saved', { delivered: [{ label: 'onUserSaved' }, { label: 'app.ts:41', site: 'app.ts:41', src: { url: 'http://localhost/src/app.ts', line: 41, column: 3 }, once: true }] }),
      entry(2, 'counter:changed', { preview: '5', payload: 5 }),
    ]);
    const { root, messages, subTab, stop } = await render(host);
    expect(subTab('messages').getAttribute('aria-selected')).toBe('true');
    expect(host.configureMessageLog.mock.calls[0]).toEqual([{ recording: true }]);
    expect(messages().map(nameOf)).toEqual(['counter:changed', 'user:saved']);
    expect(messages()[0].getAttribute('aria-label')).toMatch(/, counter:changed, 5, no subscribers$/);
    expect(messages()[0].querySelector('.messaging-delivered')!.textContent!.trim()).toBe('0');
    expect(messages()[0].querySelector('.messaging-delivered')!.classList.contains('none')).toBe(true);
    expect(messages()[0].querySelector('.messaging-delivered')!.getAttribute('title')).toBe('Published with no subscribers');
    expect(messages()[1].querySelector('.messaging-delivered')!.textContent!.trim()).toBe('2');
    expect(root.querySelector('.messaging-message-count')).toBeNull();
    await stop(true);
  });

  it('gives the names the width of the longest one and titles each with its full text', async () => {
    const { root, messages, stop } = await render(withLog([entry(1, 'counter:changed'), entry(2, 'a')]));
    const log = root.querySelector<HTMLElement>('.messaging-log-scroller')!;
    expect(log.getAttribute('style')).toContain('--message-name: 16ch');
    expect(messages().map((row) => row.querySelector('.messaging-message-name')!.getAttribute('title'))).toEqual(['a', 'counter:changed']);
    await stop(true);
  });

  it('Messaging scoped: shows only the picked app group and its messages, with counts that follow', async () => {
    const host = withLog([entry(1, 'a'), entry(2, 'b', { appIndex: 1 }), entry(3, 'c')], makeHost(snap(app(), app({}, 1))));
    const shell = Object.assign(makeShell(), { appScope: null as number | null });
    const { vm, messages, stop } = await render(host, shell);
    expect(messages().map(nameOf)).toEqual(['c', 'b', 'a']);
    shell.appScope = 1;
    await settle();
    expect(messages().map(nameOf)).toEqual(['b']);
    expect(vm.treeItems.map((item) => item.label)).toEqual(['App 2']);
    expect(vm.statusItems).toEqual(['1 message']);
    shell.appScope = null;
    await settle();
    expect(messages().map(nameOf)).toEqual(['c', 'b', 'a']);
    expect(vm.treeItems.map((item) => item.label)).toEqual(['App 1', 'App 2']);
    await stop(true);
  });

  it('Messaging scoped: gives hints and filter matches for the picked app only', async () => {
    const shell = Object.assign(makeShell(), { appScope: 0 as number | null, appNames: ['app', 'second-app'] });
    const { root, vm, stop } = await render(makeHost(snap(app(), app({ types: [], signals: null, channels: [{ name: 'second:ping', count: 1, framework: false, opaque: false }] }, 1))), shell);
    expect(root.textContent).not.toContain('second-app');
    vm.filter = 'second:ping';
    await settle();
    expect(vm.noMatches).toBe(true);
    vm.filter = '';
    shell.appScope = 1;
    await settle();
    expect(root.textContent).toContain('second-app: No message types yet.');
    expect(root.textContent).toContain('second-app: No signals yet.');
    await stop(true);
  });

  it('says no subscribers received a message nobody was subscribed to', async () => {
    const { root, messages, click, stop } = await render(withLog([entry(1, 'user:saved')]));
    await click(messages()[0]);
    const detail = root.querySelector('.messaging-message-detail')!;
    expect(detail.textContent).toContain('Received by');
    expect(detail.textContent).toContain('No subscribers received it.');
    expect(detail.querySelector('[aria-label="Received by"] .section-count')).toBeNull();
    expect(detail.textContent).not.toContain('Delivered to');
    await stop(true);
  });

  it.each(['Enter', 'ArrowDown'])('%s before the typing pause ends selects the first matching message', async (keyName) => {
    const { root, vm, messages, stop } = await render(withLog([entry(1, 'wizard:step'), entry(2, 'user:saved')]));
    expect(await typeAndPress(root, 'Filter messages', 'wizard', keyName)).toContain('wizard:step');
    expect([messages().map(nameOf), vm.selectedMessageKey === vm.messageRows[0].key]).toEqual([['wizard:step'], true]);
    await stop(true);
  });

  it('filters messages by a regular expression when the toggle is on', async () => {
    localStorage.setItem('au-devtools.filter-regex.messaging', 'true');
    const host = withLog([entry(1, 'counter:changed'), entry(2, 'wizard:step'), entry(3, 'user:saved')]);
    const { root, vm, messages, stop } = await render(host);
    expect(root.querySelector('#panel-messages button[aria-label="Use regular expression"]')!.getAttribute('aria-pressed')).toBe('true');
    vm.messageFilterText = 'counter|wizard';
    await typingPause();
    expect([...root.querySelectorAll('.messaging-message mark')].map((m) => m.textContent)).toEqual(['wizard', 'counter']);
    expect(messages().map(nameOf)).toEqual(['wizard:step', 'counter:changed']);
    vm.messageFilterText = '[';
    await typingPause();
    expect(root.querySelector('#panel-messages input[type="search"]')!.getAttribute('aria-invalid')).toBe('true');
    expect(messages()).toHaveLength(3);
    await stop(true);
  });

  it('reads only newer messages and puts them on top', async () => {
    const log = [entry(1, 'a')];
    const host = withLog(log);
    const { vm, messages, stop } = await render(host);
    log.push(entry(2, 'b'));
    await vm.pollMessages();
    await settle();
    expect(host.getMessageLog.mock.calls.at(-1)).toEqual([1]);
    expect(messages().map(nameOf)).toEqual(['b', 'a']);
    await stop(true);
  });

  it('clears the Messages view with Ctrl+L outside text fields and names the key in the title', async () => {
    const host = withLog([entry(1, 'md', { group: 'type' })]);
    const { root, messages, stop } = await render(host);
    expect(root.querySelector('button[aria-label="Clear the message log"]')!.getAttribute('title')).toBe('Clear the message log (Ctrl+L)');
    const filter = root.querySelector<HTMLInputElement>('input[aria-label="Filter messages"]')!;
    const typed = press(filter, { key: 'l', code: 'KeyL', ctrlKey: true });
    await settle();
    expect(typed.defaultPrevented).toBe(false);
    expect(host.clearMessageLog).not.toHaveBeenCalled();
    host.getMessageLog.mockResolvedValue({ entries: [], recording: true, dropped: 0 });
    const cleared = press(window, { key: 'l', code: 'KeyL', ctrlKey: true });
    await settle();
    expect(cleared.defaultPrevented).toBe(true);
    expect(host.clearMessageLog).toHaveBeenCalledTimes(1);
    expect(messages()).toHaveLength(0);
    const clear = root.querySelector<HTMLButtonElement>('button[aria-label="Clear the message log"]')!;
    expect([clear.disabled, clear.title]).toEqual([true, 'Nothing to clear (Ctrl+L)']);
    await stop(true);
  });

  it('labels classes, shows framework messages only with the chip, and Clear shows the empty text', async () => {
    const host = withLog([entry(1, 'au:router:navigation-end'), entry(2, 'md', { group: 'type' })]);
    const { root, messages, click, stop } = await render(host);
    expect(messages().map(nameOf)).toEqual(['md']);
    expect(messages()[0].querySelector('.messaging-message-name')!.getAttribute('title')).toBe('md\nClass names are minified in production builds');
    await click(root.querySelector('search-row .layer-chip')!);
    expect(messages().map(nameOf)).toEqual(['md', 'au:router:navigation-end']);
    host.getMessageLog.mockResolvedValue({ entries: [], recording: true, dropped: 0 });
    await click(root.querySelector('button[aria-label="Clear the message log"]')!);
    expect(host.clearMessageLog).toHaveBeenCalledTimes(1);
    expect(messages()).toHaveLength(0);
    expect(root.textContent).toContain('No messages yet. Publish something in the page, or switch to Subscribers to see who is listening.');
    await stop(true);
  });

  it('Pause stops recording and is not undone by the next read', async () => {
    const { host, vm, root, click, announcer, stop } = await render();
    const pause = root.querySelector<HTMLButtonElement>('.messaging-log-toolbar button[aria-pressed]')!;
    expect([pause.textContent!.trim(), pause.title, pause.getAttribute('aria-keyshortcuts')]).toEqual(['Pause', 'Pause recording messages (Ctrl+E)', 'Control+E']);
    await click(pause);
    expect(host.configureMessageLog.mock.calls.at(-1)).toEqual([{ recording: false }]);
    expect(pause.getAttribute('aria-pressed')).toBe('true');
    expect(pause.textContent!.trim()).toBe('Resume');
    expect(announcer.message).toBe('Message recording paused');
    host.getMessageLog.mockResolvedValue({ entries: [], recording: false, dropped: 0 });
    const calls = host.configureMessageLog.mock.calls.length;
    await vm.pollMessages();
    expect(host.configureMessageLog.mock.calls.length).toBe(calls);
    await stop(true);
  });

  it('restarts recording when a read finds it off on a new page', async () => {
    const { host, vm, stop } = await render();
    host.getMessageLog.mockResolvedValue({ entries: [], recording: false, dropped: 0 });
    await vm.pollMessages();
    expect(host.configureMessageLog.mock.calls.at(-1)).toEqual([{ recording: true }]);
    await stop(true);
  });

  it('names an arrow function by the line of its original, with the file alone before that is known', async () => {
    let answer!: (located: Located) => void;
    const src = { url: 'http://localhost/src/app.ts', line: 41, column: 3 };
    const host = Object.assign(withLog([entry(1, 'user:saved', { delivered: [{ label: 'app.ts:41', site: 'app.ts:41', src }] })]), { sites: stubSites(() => new Promise((done) => { answer = done; })) });
    const { root, messages, click, stop } = await render(host);
    await click(messages()[0]);
    const label = () => root.querySelector('.messaging-delivered-row .messaging-label')!.textContent;
    expect(label()).toBe('app.ts');
    answer(original('src/app.ts', 12));
    await settle();
    expect(label()).toBe('app.ts:12');
    await stop(true);
  });

  it('shows payload and delivery in the detail, logs the payload and copies it as JSON', async () => {
    const writeText = mock(async (_text: string) => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const src = { url: 'http://localhost:4173/src/app.ts', line: 39, column: 5 };
    const host = withLog([entry(1, 'user:saved', { delivered: [{ label: 'onUserSaved', site: 'app.ts:39', src, ownerId: 'aui-1', ownerName: 'app' }, { label: 'app.ts:41', site: 'app.ts:41', src: { url: 'http://localhost/src/app.ts', line: 41, column: 3 }, once: true }] })]);
    const { root, messages, click, announcer, stop } = await render(host);
    await click(messages()[0]);
    const detail = root.querySelector('.messaging-message-detail')!;
    expect(detail.querySelector('.detail-name')!.textContent).toBe('user:saved');
    expect(detail.querySelector('.detail-state')!.textContent).toContain('2 subscribers');
    expect(detail.querySelector('[aria-label="Received by"] .section-count')!.textContent).toBe('2');
    expect(detail.textContent).not.toContain('No subscribers received it.');
    expect(detail.querySelector('property-list')).not.toBeNull();
    expect([...detail.querySelectorAll('.messaging-delivered-row')].map((r) => r.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['onUserSaved app', 'app.ts:41 subscribeOnce']);
    expect(detail.querySelector<HTMLButtonElement>('.messaging-delivered-row button.nav-sources')!.title).toBe('Open onUserSaved in Sources (app.ts:39)');
    expect([...detail.querySelectorAll('.messaging-delivered-row .open-actions button')].map((b) => b.getAttribute('aria-label'))).toEqual(['Open onUserSaved in Sources', 'Open onUserSaved in editor', 'Open app.ts:41 in Sources', 'Open app.ts:41 in editor']);
    const actions = () => [...detail.querySelectorAll<HTMLButtonElement>('.detail-actions button')];
    const action = (text: string) => actions().find((b) => (b.textContent!.trim() || b.title) === text)!;
    expect(actions().map((b) => [b.textContent!.trim(), b.title])).toEqual([['', 'More actions']]);
    document.body.appendChild(root);
    const altL = press(window, { key: 'l', code: 'KeyL', altKey: true });
    await settle();
    expect(altL.defaultPrevented).toBe(true);
    const logged: [unknown, unknown[], string] = [{ kind: 'message', seq: 1 }, [], 'user:saved payload'];
    expect(host.logToConsole.mock.calls).toEqual([logged]);
    await click(action('More actions'));
    expect(actions().slice(1).map((b) => [b.textContent!.trim(), b.title])).toEqual([['Log to console', 'Log the payload to console'], ['Copy as JSON', 'Copy the payload as JSON']]);
    expect(actions()[1].getAttribute('aria-keyshortcuts')).toBe('Alt+L');
    await click(action('Log to console'));
    expect(host.logToConsole.mock.calls).toEqual([logged, logged]);
    await click(action('More actions'));
    await click(action('Copy as JSON'));
    expect(host.getMessageJson.mock.calls[0]).toEqual([1]);
    expect(writeText.mock.calls[0]).toEqual(['{\n  "id": 1\n}']);
    expect(announcer.message).toBe('Copied the user:saved payload as JSON');
    await stop(true);
  });

  it('Payload row: logs the value of a payload row, and the shown copy of a message from before a reload', async () => {
    const host = Object.assign(withLog([entry(1, 'user:saved')]), { logCopy: mock(async (..._args: unknown[]): Promise<unknown> => ({ ok: true, found: true })) });
    const { root, vm, messages, click, stop } = await render(host);
    await click(messages()[0]);
    const detail = root.querySelector('.messaging-message-detail')!;
    const labels = () => [...detail.querySelectorAll('.property-row button')].map((b) => b.getAttribute('aria-label'));
    const log = async () => {
      await click(detail.querySelector('button[aria-label="More actions for id"]')!);
      const items = [...detail.querySelectorAll<HTMLElement>('[role="menuitem"]')];
      expect(items.map((item) => item.textContent!.trim())).toEqual(['Log to console']);
      await click(items[0]);
    };
    expect(labels()).toEqual(['Copy id', 'More actions for id']);
    await log();
    expect(host.logToConsole.mock.calls).toEqual([[{ kind: 'message', seq: 1 }, ['id'], 'user:saved payload.id']]);
    document.body.appendChild(root);
    detail.querySelector<HTMLElement>('.property-row')!.focus();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyL', key: 'l', altKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect(host.logToConsole.mock.calls.slice(1)).toEqual([[{ kind: 'message', seq: 1 }, ['id'], 'user:saved payload.id']]);
    vm.messages = vm.messages.map((m) => ({ ...m, page: -1 }));
    vm.selectedMessageKey = '-1-1';
    await settle();
    await log();
    expect(host.logCopy.mock.calls).toEqual([[1, 'user:saved payload.id']]);
    expect(host.logToConsole).toHaveBeenCalledTimes(2);
    await stop(true);
  });

  it('Payload: logs the shown copy when the page has let it go', async () => {
    const host = Object.assign(withLog([entry(1, 'user:saved')]), { logCopy: mock(async (..._args: unknown[]): Promise<unknown> => ({ ok: true, found: true })) });
    host.logToConsole.mockResolvedValue({ error: 'not-found' });
    const { vm, announcer, messages, click, stop } = await render(host);
    await click(messages()[0]);
    await vm.logPayload();
    expect(host.logCopy.mock.calls).toEqual([[{ id: 1 }, 'user:saved payload']]);
    expect(announcer.message).toBe('Logged the user:saved payload to console');
    await stop(true);
  });

  it('Payload row: logs the shown copy when the page has let the payload go', async () => {
    const host = Object.assign(withLog([entry(1, 'user:saved')]), { logCopy: mock(async (..._args: unknown[]): Promise<unknown> => ({ ok: true, found: true })) });
    host.logToConsole.mockResolvedValue({ error: 'not-found' });
    const { root, announcer, messages, click, stop } = await render(host);
    await click(messages()[0]);
    const detail = root.querySelector('.messaging-message-detail')!;
    await click(detail.querySelector('button[aria-label="More actions for id"]')!);
    await click(detail.querySelector('[role="menuitem"]')!);
    expect(host.logToConsole.mock.calls).toEqual([[{ kind: 'message', seq: 1 }, ['id'], 'user:saved payload.id']]);
    expect(host.logCopy.mock.calls).toEqual([[1, 'user:saved payload.id']]);
    expect(announcer.message).toBe('Logged id to console');
    await stop(true);
  });

  it('copies the payload with secret keys hidden', async () => {
    const writeText = mock(async (_text: string) => undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const host = withLog([entry(1, 'user:login')]);
    host.getMessageJson.mockResolvedValue('{\n  "user": "ann",\n  "token": "t"\n}');
    const { vm, messages, click, stop } = await render(host);
    await click(messages()[0]);
    await vm.copyPayload();
    expect(writeText.mock.calls[0]).toEqual(['{\n  "user": "ann",\n  "token": "[hidden]"\n}']);
    localStorage.setItem('au-devtools.hideKeys', 'login');
    host.getMessageJson.mockResolvedValue('"abc"');
    await vm.copyPayload();
    expect(writeText.mock.calls[1]).toEqual(['"[hidden]"']);
    localStorage.removeItem('au-devtools.hideKeys');
    await stop(true);
  });

  it('Preserve log: keeps the earlier messages under a divider, each row with its own id', async () => {
    localStorage.setItem('au-devtools.messaging.preserve-log', 'true');
    const host = withLog([entry(1, 'a'), entry(2, 'b')]);
    const { root, vm, shell, messages, click, stop } = await render(host);
    const preserve = root.querySelector<HTMLInputElement>('input[aria-label="Preserve log"]')!;
    expect([preserve.checked, preserve.closest('label')!.textContent!.trim()]).toEqual([true, 'Preserve log']);
    withLog([entry(1, 'c')], host);
    shell.pageNavigated();
    await settle();
    await vm.pollMessages();
    await settle();
    const log = root.querySelector('.messaging-log')!;
    const rows = [...log.querySelectorAll<HTMLElement>('[role="option"], .messaging-divider')].map((el) => (el.classList.contains('messaging-divider') ? el.textContent!.trim().replace(/\d\d:\d\d:\d\d/, 'T') : nameOf(el)));
    expect(rows).toEqual(['c', 'Page reloaded at T', 'b', 'a']);
    expect(new Set(messages().map((el) => el.id)).size).toBe(3);
    vm.regex = true;
    vm.messageFilter = '^[abc]$';
    expect(vm.matchText).toBe('3 matches');
    vm.regex = false;
    vm.messageFilter = '';
    await settle();
    await click(messages()[2]);
    host.logToConsole.mockClear();
    await vm.logPayload();
    expect(host.logToConsole).not.toHaveBeenCalled();
    expect(vm.selectedMessage?.name).toBe('a');
    await stop(true);
  });

  it('Preserve log off: remembers the choice and empties the log on a page load', async () => {
    const host = withLog([entry(1, 'a')]);
    const { root, shell, messages, stop } = await render(host);
    const preserve = root.querySelector<HTMLInputElement>('input[aria-label="Preserve log"]')!;
    expect(preserve.checked).toBe(false);
    preserve.checked = true;
    preserve.dispatchEvent(new Event('change', { bubbles: true }));
    expect(localStorage.getItem('au-devtools.messaging.preserve-log')).toBe('true');
    preserve.checked = false;
    preserve.dispatchEvent(new Event('change', { bubbles: true }));
    host.getMessageLog.mockResolvedValue({ entries: [], recording: true, dropped: 0 });
    shell.pageNavigated();
    await settle();
    expect(messages()).toHaveLength(0);
    await stop(true);
  });

  it('clears the log on a page load and reads the new page from the start', async () => {
    const host = withLog([entry(1, 'a')]);
    const { vm, shell, messages, stop } = await render(host);
    host.getMessageLog.mockResolvedValue({ entries: [], recording: true, dropped: 0 });
    shell.pageNavigated();
    await settle();
    expect(messages()).toHaveLength(0);
    await vm.pollMessages();
    expect(host.getMessageLog.mock.calls.at(-1)).toEqual([0]);
    await stop(true);
  });
});

describe('MessagingTab subscribers', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('shows publish counts and warns about a channel published with no subscribers', async () => {
    const t = Date.UTC(2026, 0, 1, 12, 1, 2, 3);
    const host = makeHost(snap(app({ channels: [
      { name: 'user:saved', count: 2, framework: false, opaque: false, published: 14, lastT: t },
      { name: 'counter:changed', count: 0, framework: false, opaque: false, published: 9, lastT: t },
    ] })));
    const { row, subTab, click, root, stop } = await render(host);
    await click(subTab('subscribers'));
    expect(root.querySelector('#panel-subscribers')!.hasAttribute('hidden')).toBe(false);
    expect(row('user:saved').getAttribute('aria-label')).toBe('user:saved, 2 subscribers, 14 published');
    expect(row('counter:changed').getAttribute('aria-label')).toBe('counter:changed, 0 subscribers, 9 published, published with no subscribers');
    expect(row('counter:changed').classList.contains('messaging-warn')).toBe(true);
    expect(row('user:saved').querySelector('.messaging-published')!.textContent!.trim()).toBe('· 14 published');
    await stop(true);
  });

  it('groups the digits of a published count from 1,000 on in the row and the detail', async () => {
    const host = makeHost(snap(app({ channels: [{ name: 'user:saved', count: 2, framework: false, opaque: false, published: 2025 }] })));
    const { vm, row, subTab, click, stop } = await render(host);
    await click(subTab('subscribers'));
    const badge = row('user:saved').querySelector('.messaging-published')!;
    expect(row('user:saved').getAttribute('aria-label')).toBe('user:saved, 2 subscribers, 2,025 published');
    expect(badge.textContent!.trim()).toBe('· 2,025 published');
    expect(badge.getAttribute('title')).toBe('2,025 published since the panel opened or the log was cleared');
    await click(row('user:saved'));
    expect(vm.selectedSummary).toBe('channel · 2 subscribers · 2,025 published');
    await stop(true);
  });

  it('disables Open in Sources with the reason for a subscriber without a source', async () => {
    const host = makeHost();
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [{ label: 'subscribeOnce (made before recording started)', sourceless: 'Source unknown: this subscribeOnce was made before AureliaDevTools could record it. Reload the page to record it from the start.' }, { label: 'onStep', once: true, site: 'wizard.ts:12', src: { url: 'http://localhost/src/wizard.ts', line: 12, column: 3 } }] });
    const { row, options, button, click, stop } = await render(host);
    await click(row('user:saved'));
    await click(options()[0]);
    expect(button('Open in Sources').getAttribute('aria-disabled')).toBe('true');
    expect(button('Open in Sources').title).toBe('Source unknown: this subscribeOnce was made before AureliaDevTools could record it. Reload the page to record it from the start.');
    expect(options()[1].textContent!.replace(/\s+/g, ' ').trim()).toBe('onStep once wizard.ts:12');
    await click(options()[1]);
    expect(button('Open in Sources').getAttribute('aria-disabled')).toBeNull();
    await stop(true);
  });

  it('has no More actions menu', async () => {
    const { root, row, click, stop } = await render();
    await click(row('user:saved'));
    expect([...root.querySelectorAll('button')].some((b) => b.textContent!.trim() === 'More actions')).toBe(false);
    await stop(true);
  });
});

describe('MessagingTab Published from', () => {
  const APP = 'at Counter.increment (http://localhost:4173/src/components/counter.ts:12:13)';
  const region = (root: Element) => root.querySelector('[role="region"][aria-label="Published from"]');
  const note = (root: Element) => region(root)?.querySelector('.origin-note')?.textContent?.replace(/\s+/g, ' ').trim();

  async function renderWith(extra: Partial<MessageLogEntry>, recordOrigins = false) {
    const host = Object.assign(withLog([entry(1, 'counter:changed', extra)]), { openSourceSite: mock(async (_site: unknown) => ({ ok: true, message: 'Opened' })) });
    const shell: any = Object.assign(makeShell(), { recordOrigins, openSettings: mock((_id: string) => undefined) });
    shell.applySetting = mock((key: string, value: unknown) => { if (key === 'recordOrigins') shell.recordOrigins = value; });
    const rendered = await render(host, shell);
    await rendered.click(rendered.messages()[0]);
    return Object.assign(rendered, { host, shell });
  }

  it('lists the publisher frames after Payload and opens Sources on click', async () => {
    const { root, host, stop } = await renderWith({ stack: APP }, true);
    const detail = root.querySelector('.messaging-message-detail')!;
    const titles = [...detail.querySelectorAll('.section .section-title')].map((el) => el.textContent!.trim());
    expect(titles).toEqual(['Payload', 'Published from', 'Received by']);
    expect([detail.querySelectorAll('.detail-bar').length, detail.querySelectorAll('.section h3').length]).toEqual([1, 0]);
    expect([...region(root)!.querySelectorAll('.stack-fn')].map((el) => el.textContent)).toEqual(['Counter.increment']);
    region(root)!.querySelector<HTMLButtonElement>('ol.stack-trace button')!.click();
    await settle();
    expect(host.openSourceSite.mock.calls[0]).toEqual([{ url: 'http://localhost:4173/src/components/counter.ts', line: 12, column: 13 }]);
    await stop(true);
  });

  it('shows only the line of the event when no frame is yours', async () => {
    const framework = 'at publish (http://localhost:4173/node_modules/@aurelia/kernel/dist/index.mjs:2:3)';
    const { root, stop } = await renderWith({ stack: framework, cause: { label: 'click button.add', event: 'click → add()', componentId: 'aui-3', componentName: 'counter' } }, true);
    expect([region(root)!.querySelectorAll('ol.stack-trace').length, region(root)!.querySelectorAll('.cause-line').length]).toEqual([0, 1]);
    await stop(true);
  });

  it('says the Messaging tab published its own messages', async () => {
    const { root, stop } = await renderWith({ origin: 'messaging-tab' });
    expect(note(root)).toBe('Published from the Messaging tab');
    await stop(true);
  });

  it('shows only Record where they come from while the setting is off', async () => {
    const { root, shell, stop } = await renderWith({});
    expect(note(root)).toBe('Record where they come from');
    expect([region(root)!.querySelectorAll('button').length, region(root)!.querySelectorAll('.section-body').length]).toEqual([1, 0]);
    const button = [...region(root)!.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Record where they come from')!;
    expect(button.getAttribute('title')).toBe('Record where actions and messages come from. Makes dispatch and publish slightly slower.');
    expect([...region(root)!.querySelectorAll('button')].some((b) => b.textContent?.trim() === 'Open Settings')).toBe(false);
    button.click();
    await settle();
    expect(shell.applySetting.mock.calls).toEqual([['recordOrigins', true]]);
    expect(shell.openSettings).not.toHaveBeenCalled();
    expect(note(root)).toBe('Origin not recorded · Publish again to record it');
    await stop(true);
  });

  it('gives no reason for a missing stack while the setting is on', async () => {
    const { root, stop } = await renderWith({}, true);
    expect(note(root)).toBe('Origin not recorded');
    expect([region(root)!.querySelector('.section-header')!.getAttribute('aria-expanded'), region(root)!.querySelectorAll('.section-body').length]).toEqual(['false', 0]);
    await stop(true);
  });
});

describe('MessagingTab cached lists', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  const names = (messages: () => HTMLElement[]) => messages().map(nameOf);
  const watched = (item: object) => Object.keys((item as { $observers?: object }).$observers ?? {});

  it('builds the message rows without watching each message', async () => {
    const { vm, messages, stop } = await render(withLog([entry(1, 'a'), entry(2, 'b')]));
    expect(messages()).toHaveLength(2);
    expect([vm.statusItems, vm.noMessageMatches, vm.messageTabStop]).toEqual([['2 messages'], false, '0-2']);
    expect(vm.messages.map(watched)).toEqual([[], []]);
    await stop(true);
  });

  it("says framework messages are hidden instead of quoting an empty filter", async () => {
    const { vm, root, stop } = await render(withLog([entry(1, 'au:router:navigation-end')]));
    expect(vm.noMessageMatches).toBe(true);
    expect(root.querySelector('.messaging-log-scroller .empty')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Only framework messages so far. Show framework messages');
    root.querySelector<HTMLButtonElement>('.messaging-log-scroller .empty button')!.click();
    await settle();
    expect(vm.showFramework).toBe(true);
    vm.toggleFramework();
    vm.messageFilter = 'user';
    await settle();
    expect(root.querySelector('.messaging-log-scroller .empty')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No messages match "user". Clear filter');
    await stop(true);
  });

  it('clears the message filter from the no-match line and focuses the filter', async () => {
    const { vm, root, stop } = await render(withLog([entry(1, 'user:saved')]));
    document.body.appendChild(root);
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter messages"]')!;
    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    await typingPause();
    expect(root.querySelector('.messaging-log-scroller .empty')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No messages match "zzz". Clear filter');
    root.querySelector<HTMLButtonElement>('.messaging-log-scroller .empty button')!.click();
    await settle();
    expect([input.value, vm.messageFilter, vm.messageRows.length, document.activeElement === input]).toEqual(['', '', 1, true]);
    await stop(true);
  });

  it('clears the subscriber filter from the no-match line and focuses the filter', async () => {
    const { vm, root, stop } = await render();
    document.body.appendChild(root);
    vm.subTab = 'subscribers';
    vm.filterText = 'zzz';
    vm.applyFilter();
    await settle();
    root.querySelector<HTMLButtonElement>('#panel-subscribers .empty button')!.click();
    await settle();
    expect([vm.filterText, document.activeElement!.getAttribute('aria-label')]).toEqual(['', 'Filter channels and signals']);
    await stop(true);
  });

  it('moves by a page and goes into the detail with Enter and back with Esc in both views', async () => {
    const { vm, root, messages, row, stop } = await render(withLog(Array.from({ length: 30 }, (_, i) => entry(i + 1, `m${i}`))));
    document.body.appendChild(root);
    messages()[0].focus();
    press(messages()[0], { key: 'PageDown' });
    await settle();
    expect(messages().findIndex((m) => m.getAttribute('aria-selected') === 'true')).toBe(10);
    expect(await enterAndLeave(messages()[10], root.querySelector('.messaging-message-detail')!)).toEqual([true, true]);
    vm.subTab = 'subscribers';
    await settle();
    expect(await enterAndLeave(row('refresh'), root.querySelector('.messaging-subscriber-detail')!)).toEqual([true, true]);
    await stop(true);
  });

  it('updates the message rows for each input: messages, filter, regex and framework', async () => {
    const { vm, messages, stop } = await render(withLog([entry(1, 'user:saved'), entry(2, 'au:router:navigation-end'), entry(3, 'user.x')]));
    expect(names(messages)).toEqual(['user.x', 'user:saved']);
    vm.messages = [{ ...entry(4, 'wizard:step'), page: 0 }, ...vm.messages];
    await settle();
    expect(names(messages)).toEqual(['wizard:step', 'user.x', 'user:saved']);
    vm.messageFilter = 'user.';
    await settle();
    expect(names(messages)).toEqual(['user.x']);
    vm.regex = true;
    await settle();
    expect(names(messages)).toEqual(['user.x', 'user:saved']);
    vm.messageFilter = '';
    vm.showFramework = true;
    await settle();
    expect(names(messages)).toEqual(['wizard:step', 'user.x', 'au:router:navigation-end', 'user:saved']);
    await stop(true);
  });

  it('updates the channel tree for each input: snapshot, growth and framework', async () => {
    const { vm, row, root, stop } = await render();
    const labels = () => [...root.querySelectorAll('[role="treeitem"]')].map((r) => r.getAttribute('aria-label')?.split(', ')[0]);
    expect(labels()).not.toContain('Framework channels');
    vm.snapshot = snap(app({ signals: [{ name: 'reload', count: 1 }] }));
    await settle();
    expect(labels()).toContain('reload');
    expect(vm.entries.has('0:signal:reload')).toBe(true);
    vm.growth = { '0:signal:reload': 2 };
    await settle();
    expect(row('reload').textContent).toContain('+2');
    vm.showFramework = true;
    await settle();
    expect(labels()).toContain('Framework channels');
    await stop(true);
  });

  it('updates the selected message for each input: messages and selection', async () => {
    const { vm, root, stop } = await render(withLog([entry(1, 'a'), entry(2, 'b')]));
    const title = () => root.querySelector('.detail-name')?.textContent ?? null;
    vm.selectedMessageKey = '0-1';
    await settle();
    expect(title()).toBe('a');
    vm.selectedMessageKey = '0-2';
    await settle();
    expect(title()).toBe('b');
    vm.messages = [{ ...entry(2, 'b2'), page: 0 }, { ...entry(1, 'a'), page: 0 }];
    await settle();
    expect(title()).toBe('b2');
    await stop(true);
  });

  it('updates the selected channel when a new snapshot drops it', async () => {
    const { vm, root, row, click, stop } = await render();
    await click(row('user:saved'));
    expect(vm.selectedGone).toBe(false);
    vm.snapshot = snap(app({ channels: [] }));
    await settle();
    expect(root.textContent).toContain('user:saved is no longer subscribed.');
    await stop(true);
  });

  it('tells framework channels apart from one set per snapshot', async () => {
    const { vm, stop } = await render();
    vm.filter = 'au:router';
    vm.showFramework = false;
    await settle();
    expect(vm.noMatches).toBe(true);
    vm.snapshot = snap(app({ channels: [{ name: 'au:router:navigation-end', count: 1, framework: false, opaque: false }] }));
    await settle();
    expect(vm.noMatches).toBe(false);
    await stop(true);
  });
});

describe('MessagingTab long message log', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  const keydown = (el: Element, key: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));

  async function longLog(count: number, height = 400) {
    const log = Array.from({ length: count }, (_, i) => entry(i + 1, `m${i + 1}`));
    const fixture = await render(withLog(log));
    const scroller = fixture.root.querySelector<HTMLElement>('#panel-messages .messaging-tree')!;
    const scroll = { top: 0 };
    Object.defineProperty(scroller, 'scrollTop', { get: () => scroll.top, set: (v: number) => { scroll.top = Math.max(0, v); }, configurable: true });
    Object.defineProperty(scroller, 'clientHeight', { value: height, configurable: true });
    const scrollTo = async (top: number) => {
      scroller.scrollTop = top;
      scroller.dispatchEvent(new Event('scroll'));
      await settle();
    };
    await scrollTo(0);
    return Object.assign(fixture, { log, scroller, scrollTo });
  }

  it('renders all of a 300-message log', async () => {
    const { messages, stop } = await longLog(300);
    expect(messages()).toHaveLength(300);
    await stop(true);
  });

  it('renders only the rows in view plus 20 above and below for 500 messages', async () => {
    const { root, messages, scrollTo, stop } = await longLog(500);
    expect(messages().length).toBeLessThanOrEqual(400 / 20 + 40);
    expect(nameOf(messages()[0])).toBe('m500');
    const spacer = root.querySelector<HTMLElement>('.messaging-spacer')!;
    expect([spacer.getAttribute('aria-hidden'), spacer.style.height]).toEqual(['true', `${500 * 20}px`]);
    await scrollTo(200 * 20);
    expect(nameOf(messages()[0])).toBe('m320');
    expect([messages()[0].getAttribute('aria-posinset'), messages()[0].getAttribute('aria-setsize')]).toEqual(['181', '500']);
    await stop(true);
  });

  it('renders, selects and focuses an unrendered message selected by its sequence number', async () => {
    const { vm, scroller, stop } = await longLog(500);
    vm.selectMessage('0-10');
    await settle();
    await settle();
    expect(scroller.scrollTop).toBeGreaterThan(0);
    const row = document.getElementById('messaging-message-0-10')!;
    expect(row.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement?.id).toBe('messaging-message-0-10');
    await stop(true);
  });

  it('reaches the oldest and newest messages with End and Home', async () => {
    const { root, messages, scroller, click, stop } = await longLog(500);
    await click(messages()[0]);
    const listbox = root.querySelector('.messaging-log')!;
    keydown(listbox, 'End');
    await settle();
    await settle();
    expect(document.activeElement?.id).toBe('messaging-message-0-1');
    expect(document.getElementById('messaging-message-0-1')!.getAttribute('aria-selected')).toBe('true');
    keydown(listbox, 'Home');
    await settle();
    await settle();
    expect(scroller.scrollTop).toBe(0);
    expect(document.activeElement?.id).toBe('messaging-message-0-500');
    await stop(true);
  });

  it('keeps the rows in view in place when newer messages arrive', async () => {
    const { vm, log, messages, scroller, scrollTo, stop } = await longLog(400);
    await scrollTo(100 * 20);
    const before = nameOf(messages()[25]);
    log.push(entry(401, 'm401'), entry(402, 'm402'));
    await vm.pollMessages();
    await settle();
    await settle();
    expect(scroller.scrollTop).toBe(102 * 20);
    scroller.dispatchEvent(new Event('scroll'));
    await settle();
    expect(nameOf(messages()[25])).toBe(before);
    await stop(true);
  });
});

describe('MessagingTab child event aggregators', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  const withChild = () =>
    snap(app({ aggregators: [{ containerId: 'aui-7', owner: 'service-scope', channels: [{ name: 'scope:ping', count: 1, framework: false, opaque: false }], types: [{ name: 'PingType', count: 1 }] }] }));
  const childHost = () => {
    const host = makeHost(withChild());
    host.getMessagingListeners.mockImplementation(async (_app: number, _group: string, name: string) => (name === 'scope:ping' ? { opaque: false, rows: [{ label: 'onScopePing' }] } : LISTENERS[name] ?? { error: 'gone' }));
    return host;
  };

  it('shows a group per child aggregator whose rows read, log and open that aggregator', async () => {
    const host = childHost();
    const { row, options, click, button, menu, stop } = await render(host);
    expect(row('Channels in service-scope')).toBeTruthy();
    expect(row('PingType')).toBeTruthy();
    await click(row('scope:ping'));
    expect(host.getMessagingListeners.mock.calls.at(-1)).toEqual([0, 'channel', 'scope:ping', 'aui-7']);
    await click(options()[0]);
    await click(await menu());
    expect(host.logToConsole.mock.calls[0][0]).toEqual({ kind: 'listener', appIndex: 0, group: 'channel', name: 'scope:ping', index: 0, containerId: 'aui-7' });
    await click(button('Open in Sources'));
    expect(host.openMessagingSource.mock.calls).toEqual([[0, 'channel', 'scope:ping', 0, 'aui-7']]);
    await stop(true);
  });

  it('names the aggregator of a child or unregistered message in the log row', async () => {
    const host = withLog([entry(1, 'scope:ping', { containerId: 'aui-7', owner: 'service-scope' }), entry(2, 'stray', { unregistered: true }), entry(3, 'user:saved')]);
    const { messages, stop } = await render(host);
    expect(messages().map(nameOf)).toEqual(['user:saved', 'stray on an unregistered event aggregator', 'scope:ping on service-scope']);
    await stop(true);
  });

  it('lists the root aggregator first and selected in Publish on, and publishes on the chosen one', async () => {
    const host = childHost();
    const { root, row, click, button, announcer, stop } = await render(host);
    await click(row('user:saved'));
    await click(button('Publish…'));
    const select = root.querySelector<HTMLSelectElement>('.messaging-publish select')!;
    expect(root.querySelector(`label[for="${select.id}"]`)?.textContent?.trim()).toBe('Publish on');
    expect([...select.options].map((o) => o.textContent?.trim())).toEqual(['Root event aggregator', 'service-scope event aggregator']);
    expect(select.selectedIndex).toBe(0);
    select.selectedIndex = 1;
    select.dispatchEvent(new Event('change'));
    await settle();
    await click(root.querySelector<HTMLButtonElement>('.messaging-publish-send')!);
    expect(host.publishMessage.mock.calls).toEqual([[0, 'user:saved', '{}', 'aui-7']]);
    expect(announcer.message).toBe('Published on user:saved (service-scope event aggregator)');
    await stop(true);
  });

  it('keeps the chosen child aggregator when a refresh no longer lists it, so the page answers that it is gone', async () => {
    const host = childHost();
    const { root, row, click, button, vm, stop } = await render(host);
    await click(row('user:saved'));
    await click(button('Publish…'));
    vm.publishOn = 'aui-7';
    vm.snapshot = snap();
    host.publishMessage.mockImplementation(async () => ({ error: 'This event aggregator is no longer there.' }));
    await settle();
    await click(root.querySelector<HTMLButtonElement>('.messaging-publish-send')!);
    expect(host.publishMessage.mock.calls).toEqual([[0, 'user:saved', '{}', 'aui-7']]);
    expect(root.querySelector('.messaging-publish-error')?.textContent).toBe('This event aggregator is no longer there.');
    await stop(true);
  });

  it('shows no Publish on select without child aggregators', async () => {
    const { root, row, click, button, stop } = await render();
    await click(row('user:saved'));
    await click(button('Publish…'));
    expect(root.querySelector('.messaging-publish select')).toBeNull();
    await stop(true);
  });
});

describe('MessagingTab columns', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('gives the message log a header inside the scroller, above the list, and hides Preview', async () => {
    const { root, stop } = await render(withLog([entry(1, 'user:saved'), entry(2, 'counter:changed', { preview: '5', payload: 5 })]));
    await checkColumns(root, {
      table: 'messaging-messages', header: '.messaging-message-columns', container: '#panel-messages', rows: '.messaging-log [role="option"]',
      labels: ['Time', 'Message', 'Preview', 'Received by'], handles: ['Time', 'Preview', 'Received by'], main: 'Message', hide: 'Preview', hideId: 'preview',
    }, settle);
    expect(root.querySelector('.messaging-log-scroller')!.contains(root.querySelector('.messaging-message-columns'))).toBe(true);
    expect(root.querySelector('.messaging-log')!.contains(root.querySelector('.messaging-message-columns'))).toBe(false);
    await stop(true);
  });

  it('hides the Kind column when no subscriber has a kind', async () => {
    const host = makeHost();
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [{ label: 'onSaved' }, { label: 'onOther' }] });
    const { row, click, root, stop } = await render(host);
    await click(row('user:saved'));
    expect(root.querySelector('.messaging-subscriber-detail')!.classList.contains('col-hidden-kind')).toBe(true);
    await stop(true);
  });

  it('gives the subscriber list a header and hides Subscribed at when no owner is known', async () => {
    const host = makeHost();
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [{ label: 'onStep', once: true, site: 'wizard.ts:12', src: { url: 'http://localhost/src/wizard.ts', line: 12, column: 3 } }, { label: 'onSaved', bound: true }] });
    const { row, click, root, stop } = await render(host);
    await click(row('user:saved'));
    expect([...root.querySelectorAll('.messaging-listeners .messaging-owner')].map((c) => c.textContent)).toEqual(['wizard.ts:12', '']);
    await checkColumns(root, {
      table: 'messaging-subscribers', header: '.messaging-listener-columns', container: '.messaging-subscriber-detail', rows: '.messaging-listeners [role="option"]',
      labels: ['Subscriber', 'Kind', 'Subscribed at'], handles: ['Kind', 'Subscribed at'], main: 'Subscriber', hide: 'Subscribed at', hideId: 'owner',
    }, settle);
    await stop(true);
  });

  it('heads the column Owner when a subscriber has an owner', async () => {
    const host = makeHost();
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [{ label: 'onSaved', site: 'user-list.ts:20', ownerId: 'aui-4', ownerName: 'user-list' }, { label: 'onStep', site: 'wizard.ts:12', src: { url: 'http://localhost/src/wizard.ts', line: 12, column: 3 } }] });
    const { row, click, root, stop } = await render(host);
    await click(row('user:saved'));
    expect(root.querySelector('.messaging-listener-columns .messaging-owner [aria-hidden="true"]')!.textContent).toBe('Owner');
    expect([...root.querySelectorAll('.messaging-listeners .messaging-owner')].map((c) => c.textContent)).toEqual(['user-list', 'wizard.ts:12']);
    await stop(true);
  });
});

describe('MessagingTab exclude rules', () => {
  async function renderRules(excludeRules: unknown[] = []) {
    const shell: any = Object.assign(makeShell(), { excludeRules });
    shell.addExcludeRule = mock((rule: any) => (shell.excludeRules = [...shell.excludeRules, rule]));
    shell.removeExcludeRule = mock((rule: any) => (shell.excludeRules = shell.excludeRules.filter((r: any) => r.name !== rule.name)));
    return Object.assign(await render(withLog([entry(1, 'tick')]), shell), { shell });
  }
  const chips = (root: Element) => [...root.querySelectorAll('[role="list"][aria-label="Not recorded"] [role="listitem"]')].map((c) => c.textContent!.replace('×', '').trim());

  it('Exclude this message: adds a message rule for the selected name and shows its chip', async () => {
    const { root, shell, click, messages, button, stop } = await renderRules();
    await click(messages()[0]);
    expect(button('Exclude this message')).toBeUndefined();
    await click(root.querySelector('.messaging-message-detail .detail-actions button[title="More actions"]')!);
    expect(button('Exclude this message').title).toBe('Stop recording tick messages');
    await click(button('Exclude this message'));
    expect(shell.addExcludeRule.mock.calls).toEqual([[{ on: 'message', name: 'tick' }]]);
    expect(chips(root)).toEqual(['tick']);
    await stop(true);
  });

  it('shows message rules only and removes one with its × button', async () => {
    const { root, shell, click, stop } = await renderRules([{ on: 'message', name: 'tick' }, { on: 'event', layer: 'events', title: 'input' }]);
    expect(chips(root)).toEqual(['tick']);
    await click(root.querySelector('[aria-label="Record tick again"]')!);
    expect(shell.removeExcludeRule.mock.calls).toEqual([[{ on: 'message', name: 'tick' }]]);
    expect(root.querySelector('[aria-label="Not recorded"]')).toBeNull();
    await stop(true);
  });
});

describe('MessagingTab Received by owner', () => {
  const SITE = { url: 'http://localhost:4173/src/components/counter.ts', line: 39, column: 5 };

  it('Owner link: selects the subscribing component, and Open in Sources opens the subscribe site', async () => {
    const shell = makeShell();
    const host = Object.assign(withLog([entry(1, 'counter:changed', { delivered: [{ label: 'onChanged', site: 'counter.ts:39', src: SITE, ownerId: 'aui-7', ownerName: 'counter' }, { label: 'stray' }] })]), { openSourceSite: mock(async (_site: unknown) => ({ ok: true, message: 'Opened' })) });
    const { root, messages, click, stop } = await render(host, shell);
    await click(messages()[0]);
    const [owned, stray] = [...root.querySelectorAll('.messaging-delivered-row')];
    const link = owned.querySelector<HTMLButtonElement>('button.link-btn')!;
    expect([link.textContent!.trim(), link.getAttribute('aria-label'), link.title]).toEqual(['counter', null, "Select counter in Components. Subscribed while counter's lifecycle ran."]);
    expect(owned.textContent!.replace(/\s+/g, ' ').trim()).toBe('onChanged counter');
    expect(owned.querySelector<HTMLButtonElement>('button.nav-sources')!.title).toBe('Open onChanged in Sources (counter.ts:39)');
    await click(link);
    expect(shell.selectComponent.mock.calls).toEqual([['aui-7']]);
    await click(owned.querySelector<HTMLButtonElement>('button.nav-sources')!);
    expect(host.openSourceSite.mock.calls).toEqual([[SITE]]);
    expect(stray.querySelector('button')).toBeNull();
    await stop(true);
  });
});

describe('MessagingTab Caused by', () => {
  const causeLine = (root: Element) => root.querySelector('.cause-line');

  async function renderWith(extra: Partial<MessageLogEntry>) {
    const shell = Object.assign(makeShell(), { showTimelineRow: mock((_rowId: string, _t: number) => undefined) });
    const rendered = await render(withLog([entry(1, 'counter:changed', extra)]), shell);
    await rendered.click(rendered.messages()[0]);
    return Object.assign(rendered, { shell });
  }

  it('links the cause to its Timeline row', async () => {
    const { root, shell, stop } = await renderWith({ cause: { rowId: 'tl-4', label: 'click button.save' } });
    expect(causeLine(root)!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Caused by click button.save');
    expect(causeLine(root)!.closest('section')!.getAttribute('aria-label')).toBe('Published from');
    causeLine(root)!.querySelector<HTMLButtonElement>('button.link-btn')!.click();
    expect(shell.showTimelineRow.mock.calls as unknown[][]).toEqual([['tl-4', entry(1, 'counter:changed').t, 0]]);
    await stop(true);
  });

  it('selects the component and the subscriber in the frame the panel reads', async () => {
    const shell = makeShell();
    const cause = { label: 'click button.increment', event: 'click → increment()', componentId: 'aui-3', componentName: 'counter' };
    const host = Object.assign(withLog([entry(1, 'counter:changed', { cause, delivered: [{ label: 'onChanged', ownerId: 'aui-7', ownerName: 'basket' }] })]), { frameURL: 'http://localhost:4174/' });
    const { root, messages, click, stop } = await render(host, shell);
    await click(messages()[0]);
    await click(causeLine(root)!.querySelector('button')!);
    await click(root.querySelector<HTMLButtonElement>('.messaging-delivered-row button.link-btn')!);
    expect(shell.selectComponent.mock.calls).toEqual([['aui-3@http://localhost:4174/'], ['aui-7@http://localhost:4174/']]);
    await stop(true);
  });

  it('names the event and the component without a recording, and links nothing once the page has reloaded', async () => {
    const { root, shell, stop } = await renderWith({ cause: { label: 'click button.increment', event: 'click → increment()', componentId: 'aui-3', componentName: 'counter' } });
    const names = () => [...causeLine(root)!.querySelectorAll('button')].map((button) => button.getAttribute('aria-label') ?? button.textContent);
    expect([causeLine(root)!.textContent!.replace(/\s+/g, ' ').trim(), causeLine(root)!.getAttribute('title')]).toEqual(['click → counter.increment()', 'click button.increment']);
    expect(names()).toEqual(['counter', 'Open increment() of counter in Sources', 'Open increment() of counter in editor']);
    causeLine(root)!.querySelector('button')!.click();
    expect(shell.selectComponent.mock.calls as unknown[][]).toEqual([['aui-3']]);
    (shell.messagingTab as unknown as MessagingTab).preserveLog = true;
    shell.pageNavigated();
    await settle();
    expect(names()).toEqual([]);
    await stop(true);
  });

  it('names the owner of a subscriber without a link once the page has reloaded', async () => {
    const shell = makeShell();
    const { root, messages, click, stop } = await render(withLog([entry(1, 'counter:changed', { delivered: [{ label: 'onChanged', ownerId: 'aui-7', ownerName: 'basket' }] })]), shell);
    await click(messages()[0]);
    const owner = () => root.querySelector('.messaging-delivered-row .link-btn, .messaging-delivered-row .messaging-owner')!;
    expect([owner().tagName, owner().textContent]).toEqual(['BUTTON', 'basket']);
    (shell.messagingTab as unknown as MessagingTab).preserveLog = true;
    shell.pageNavigated();
    await settle();
    expect([owner().tagName, owner().textContent]).toEqual(['SPAN', 'basket']);
    await stop(true);
  });

  it('names the page of a message kept from before a reload', async () => {
    const { shell, stop } = await renderWith({ cause: { rowId: 'tl-4', label: 'click button.save' } });
    const tab = shell.messagingTab as unknown as MessagingTab;
    tab.preserveLog = true;
    shell.pageNavigated();
    tab.showCause();
    expect(shell.showTimelineRow.mock.calls as unknown[][]).toEqual([['tl-4', entry(1, 'counter:changed').t, 1]]);
    await stop(true);
  });

  it('closes with its section when the origin has a header', async () => {
    const { root, click, stop } = await renderWith({ origin: 'messaging-tab', cause: { rowId: 'tl-4', label: 'click button.save' } });
    const header = root.querySelector('[aria-label="Published from"] .section-header')!;
    expect([header.getAttribute('aria-expanded'), causeLine(root) !== null]).toEqual(['true', true]);
    await click(header);
    expect([header.getAttribute('aria-expanded'), causeLine(root) !== null]).toEqual(['false', false]);
    await stop(true);
  });

  it('has no line without a cause', async () => {
    const { root, stop } = await renderWith({});
    expect(causeLine(root)).toBeNull();
    await stop(true);
  });
});

describe('Messaging split', () => {
  const separatorAt = async (stored?: string) => {
    localStorage.clear();
    if (stored) localStorage.setItem(splitPrefKey('messaging', 'v'), stored);
    const { root, stop } = await render();
    const split = CustomElement.for<SplitPane>(root.querySelector('split-pane')!).viewModel;
    const now = async () => {
      split.resize(1280, 600);
      await settle();
      return root.querySelector('.split-separator')!.getAttribute('aria-valuenow');
    };
    const before = await now();
    root.querySelector('.split-separator')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    const reset = await now();
    await stop(true);
    localStorage.clear();
    return [before, reset];
  };

  it('starts with 0.6 of the width for the list', async () => {
    expect(await separatorAt()).toEqual(['60', '60']);
  });

  it('keeps a width the user dragged, and Enter returns to 0.6', async () => {
    expect(await separatorAt('0.45')).toEqual(['45', '60']);
  });
});
