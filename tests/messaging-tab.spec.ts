import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { MessagingTab, LOADING_DELAY_MS, NAVIGATION_COALESCE_MS, PREF_MESSAGING_FRAMEWORK } from '@/panel/tabs/messaging-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { HighlightSource } from '@/sidebar/components/highlight-source';
import { IHighlightService } from '@/sidebar/highlight-service';
import { SplitPane } from '@/sidebar/components/split-pane';
import { TreeView } from '@/sidebar/components/tree-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { HookEvent, MessagingApp, MessagingListeners, MessagingSnapshot, RouterNavigationEvent } from '@/shared/types';
import { NAVIGATION_RETRIES, NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { defineElement } from './helpers';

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
    getMessagingSnapshot: mock(async (): Promise<unknown> => snapshot),
    getMessagingListeners: mock(async (_app: number, _group: string, name: string): Promise<unknown> => LISTENERS[name] ?? { error: 'gone' }),
    dispatchSignal: mock(async (_app: number, _name: string): Promise<unknown> => ({ ok: true })),
    openMessagingSource: mock(async (_app: number, _group: string, _name: string, _index: number): Promise<unknown> => true),
    logToConsole: mock(async (_target: unknown, _path: unknown[], _label: string): Promise<unknown> => ({ ok: true, found: true })),
    highlight: mock(async () => true),
  };
}

function makeShell() {
  const navigation = new Set<(events: HookEvent<RouterNavigationEvent>[]) => void>();
  const pages = new Set<() => void>();
  return {
    aureliaVersion: 2 as number | null,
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
    selectComponent: mock((_id: string) => undefined),
  };
}

const TabElement = await defineElement('messaging-tab', MessagingTab, 'src/panel/tabs/messaging-tab.html');
const elements = await Promise.all([
  defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
]);

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost(), shell = makeShell()) {
  const highlight = { enter: mock(), leave: mock(), focus: mock(), blur: mock(), register: mock(), unregister: mock(), release: mock() };
  const announcer = new Announcer();
  const fixture = createFixture(
    '<div hidden.bind="hidden"><au-compose component.bind="tab" model.bind="shell"></au-compose></div>',
    class {
      tab = TabElement;
      shell = shell;
      hidden = false;
    },
    [TabElement, ...elements, HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer), Registration.instance(IHighlightService, highlight)]
  );
  await fixture.startPromise;
  await settle();
  await settle();
  const root = fixture.appHost;
  const row = (name: string) => [...root.querySelectorAll<HTMLElement>('[role="treeitem"]')].find((r) => r.getAttribute('aria-label')?.split(', ')[0] === name)!;
  const button = (text: string) => [...root.querySelectorAll<HTMLButtonElement>('.messaging-actions button')].find((b) => b.textContent?.trim() === text)!;
  const options = () => [...root.querySelectorAll<HTMLElement>('[role="option"]')];
  const click = async (el: Element) => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
  };
  const dblclick = async (el: Element) => {
    el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
  };
  const vm = shell.messagingTab!;
  return Object.assign(fixture, { host, shell, root, row, button, options, click, dblclick, announcer, vm });
}

const press = (target: EventTarget, init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
};

describe('MessagingTab rendered: tree and states', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => mock.restore());

  it('shows the four groups with Framework channels collapsed and the Channels title', async () => {
    const { root, row, stop } = await render();
    expect(root.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe('Channels and signals');
    const groups = [...root.querySelectorAll('[role="treeitem"][aria-level="1"]')].map((r) => r.getAttribute('aria-label'));
    expect(groups).toEqual(['Channels', 'Message types', 'Framework channels', 'Signals']);
    expect(row('Channels').getAttribute('aria-expanded')).toBe('true');
    expect(row('Channels').getAttribute('title')).toBe('Root container only');
    expect(row('Framework channels').getAttribute('aria-expanded')).toBe('false');
    expect(row('Signals').getAttribute('aria-expanded')).toBe('true');
    expect(root.textContent).toContain('Select a channel or signal to see who is listening.');
    await stop(true);
  });

  it('adds one top level per app when there are two apps', async () => {
    const { root, stop } = await render(makeHost(snap(app(), app({}, 1))));
    const top = [...root.querySelectorAll('[role="treeitem"][aria-level="1"]')].map((r) => r.getAttribute('aria-label'));
    expect(top).toEqual(['App 1', 'App 2']);
    expect(root.querySelectorAll('[role="treeitem"][aria-level="2"][aria-label="Channels"]')).toHaveLength(2);
    await stop(true);
  });

  it('names rows with counts, labels types as classes and mutes disposed channels', async () => {
    const { row, stop } = await render();
    expect(row('user:saved').getAttribute('aria-label')).toBe('user:saved, 2 subscribers');
    expect(row('class Qx').getAttribute('title')).toBe('Class name in this build (may be minified)');
    expect(row('refresh').getAttribute('aria-label')).toBe('refresh, 3 listeners');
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
    await stop(true);
  });

  it('hides the framework group with the chip and remembers it', async () => {
    const first = await render();
    const chip = first.root.querySelector<HTMLButtonElement>('button[aria-label="Show framework channels"]')!;
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    await first.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    expect(first.row('Framework channels')).toBeUndefined();
    expect(localStorage.getItem(PREF_MESSAGING_FRAMEWORK)).toBe('false');
    await first.stop(true);
    const second = await render();
    expect(second.row('Framework channels')).toBeUndefined();
    await second.stop(true);
  });

  it('narrows by the filter and shows the no-match line', async () => {
    const { root, vm, row, stop } = await render();
    vm.filterText = 'refresh';
    vm.applyFilter();
    await settle();
    expect(row('refresh').hidden).toBe(false);
    expect(row('user:saved').hidden).toBe(true);
    vm.filterText = 'zzz';
    vm.applyFilter();
    await settle();
    expect(root.textContent).toContain('No channels or signals match "zzz".');
    await stop(true);
  });

  it('shows each empty group line, and no signaler is not an error', async () => {
    const { root, stop } = await render(makeHost(snap(app({ channels: [], types: [], signals: null }))));
    expect(root.textContent).toContain('No channels. Nothing has called ea.subscribe yet.');
    expect(root.textContent).toContain('No signals. ISignaler is created by the first & signal binding.');
    expect(root.querySelector('state-notice .notice-error')).toBeNull();
    await stop(true);
  });

  it('says no event aggregator, and unavailable parts are not errors', async () => {
    const { root, stop } = await render(makeHost(snap(app({ channels: null, types: null, signals: 'unavailable' }))));
    expect(root.textContent).toContain('No event aggregator. Nothing in this app has resolved IEventAggregator.');
    expect(root.textContent).toContain('Not available in this Aurelia version.');
    await stop(true);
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

  it('shows a listener error with its own Retry and keeps the tree', async () => {
    const host = makeHost();
    host.getMessagingListeners.mockResolvedValue({ error: 'nope' });
    const { root, row, click, stop } = await render(host);
    await click(row('refresh'));
    expect(root.querySelector('.messaging-detail .notice-error')!.textContent).toContain('nope');
    expect(root.querySelector('button[aria-label="Retry listeners"]')).not.toBeNull();
    expect(row('user:saved')).toBeDefined();
    await stop(true);
  });

  it('shows the Aurelia 1 notice and makes no messaging call', async () => {
    const shell = makeShell();
    shell.aureliaVersion = 1;
    const host = makeHost();
    const { root, stop } = await render(host, shell);
    expect(root.textContent).toContain('Not supported in this version');
    expect(root.textContent).toContain('The Messaging tab supports Aurelia 2.');
    expect(host.getMessagingSnapshot).not.toHaveBeenCalled();
    await stop(true);
  });

  it('shows the loading text after 300 ms', async () => {
    let resolveSnapshot: (value: unknown) => void = () => undefined;
    const host = makeHost();
    host.getMessagingSnapshot.mockImplementation(() => new Promise((r) => (resolveSnapshot = r)));
    jest.useFakeTimers();
    const { root, stop } = await render(host);
    expect(root.textContent).not.toContain('Loading channels and signals...');
    jest.advanceTimersByTime(LOADING_DELAY_MS);
    await settle();
    expect(root.textContent).toContain('Loading channels and signals...');
    resolveSnapshot(snap());
    await settle();
    expect(root.textContent).not.toContain('Loading channels and signals...');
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
    expect(root.querySelector('[role="listbox"]')!.getAttribute('aria-label')).toBe('Subscribers of user:saved');
    expect(options().map((o) => o.getAttribute('aria-label'))).toEqual(['onUserSaved', 'handleSave, bound']);
    expect(root.querySelector('.messaging-summary')!.textContent).toBe('channel · 2 subscribers');
    expect(host.dispatchSignal).not.toHaveBeenCalled();
    expect(host.openMessagingSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('moves focus to the first listener on Alt+Enter on a name and does nothing on a group', async () => {
    const { host, row, options, stop } = await render();
    press(row('Channels'), { key: 'Enter', altKey: true });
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
    const { root, row, click, stop } = await render();
    await click(row('Framework channels').querySelector('.disclosure')!);
    await click(row('au:router:navigation-end'));
    expect(root.textContent).toContain("6 subscribers through the router's event wrapper. They cannot be named, and Open in Sources would show router code.");
    expect(root.querySelector('.messaging-actions')).toBeNull();
    await stop(true);
  });

  it('disables actions without a selected subscriber and labels them with their target', async () => {
    const { row, button, options, click, stop } = await render();
    await click(row('user:saved'));
    expect(button('Open in Sources').getAttribute('aria-disabled')).toBe('true');
    expect(button('Open in Sources').title).toBe('Select a subscriber');
    expect(button('Log to console').getAttribute('aria-disabled')).toBe('true');
    expect(button('Log to console').title).toBe('Select a subscriber');
    await click(options()[0]);
    expect(button('Open in Sources').getAttribute('aria-disabled')).toBe('false');
    expect(button('Open in Sources').getAttribute('aria-label')).toBe('Open onUserSaved in Sources');
    expect(button('Open in Sources').getAttribute('aria-keyshortcuts')).toBe('Alt+O');
    await stop(true);
  });

  it('disables Select component on a flush row, which has no shortcut', async () => {
    const { row, button, options, click, stop } = await render();
    await click(row('refresh'));
    expect(options()[0].getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
    expect(options()[1].getAttribute('aria-keyshortcuts')).toBeNull();
    await click(options()[1]);
    expect(button('Select component').getAttribute('aria-disabled')).toBe('true');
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

  it('announces a detached owner and stays', async () => {
    const host = makeHost();
    const { shell, row, options, click, button, announcer, stop } = await render(host);
    await click(row('refresh'));
    await click(options()[0]);
    host.getMessagingListeners.mockResolvedValue({ opaque: false, rows: [{ label: 'debounce/throttle flush', kind: 'flush' }] });
    await click(button('Select component'));
    expect(shell.selectComponent).not.toHaveBeenCalled();
    expect(announcer.message).toBe('Component was detached');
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
    const { host, row, options, click, button, announcer, stop } = await render();
    await click(row('refresh'));
    const dispatch = button('Dispatch');
    expect(dispatch.getAttribute('aria-label')).toBe('Dispatch signal refresh');
    await click(dispatch);
    expect(host.dispatchSignal.mock.calls).toEqual([[0, 'refresh']]);
    expect(announcer.message).toBe('Dispatched refresh');
    await click(options()[0]);
    await click(button('Log to console'));
    expect(host.logToConsole.mock.calls[0][0]).toEqual({ kind: 'listener', appIndex: 0, group: 'signal', name: 'refresh', index: 0 });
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
    const { host, shell, root, row, options, click, stop } = await render();
    press(window, { key: 'f', code: 'KeyF', ctrlKey: true });
    await settle();
    expect(document.activeElement).toBe(root.querySelector('input[aria-label="Filter channels and signals"]'));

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
    expect(host.getMessagingListeners.mock.calls).toEqual([[0, 'channel', 'user:saved']]);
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
