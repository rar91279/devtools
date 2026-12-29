import { describe, it, expect, beforeEach, afterEach, mock, jest, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { StoreTab, LOADING_DELAY_MS } from '@/panel/tabs/store-tab';
import { TYPING_PAUSE_MS } from '@/sidebar/typing-pause';
import { flattenProperties } from '@/sidebar/format';
import { NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { PropertyList } from '@/sidebar/components/property-list';
import { SplitPane } from '@/sidebar/components/split-pane';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { StackTrace } from '@/sidebar/components/stack-trace';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { HookEvent, StoreActionRecord, StoreSnapshot } from '@/shared/types';
import { stubSites, checkColumns, controlNames, defineElement, typeAndPress, enterAndLeave, useButtonKeys } from './helpers';

useButtonKeys();

const rec = (index: number, type: string, state: unknown, extra: Partial<StoreActionRecord> = {}): StoreActionRecord => ({
  store: 'default',
  index,
  t: Date.UTC(2026, 0, 1, 12, 0, index),
  action: { type, ...(type.startsWith('@') ? {} : { value: index }) },
  ...(state === undefined ? {} : { state }),
  ...extra,
});

function snapshot(extra: Partial<StoreSnapshot> = {}): StoreSnapshot {
  return {
    status: 'ok',
    stores: [{ name: 'default', source: 'state' }],
    store: 'default',
    state: { count: 2, todos: [{ id: 1 }] },
    actions: [rec(0, '@init', { count: 0, todos: [] }), rec(1, 'increment', { count: 1, todos: [{ id: 1 }] }), rec(2, 'increment', { count: 2, todos: [{ id: 1 }] })],
    currentIndex: 2,
    timeTravel: true,
    ...extra,
  };
}

const none = (): StoreSnapshot => ({ status: 'none', stores: [], state: null, actions: [], currentIndex: 0, timeTravel: false });

function makeHost() {
  return {
    sites: stubSites(),
    getStoreSnapshot: mock(async (_name?: string): Promise<unknown> => snapshot()),
    getStoreState: mock(async (_name: string, _index: number): Promise<unknown> => ({ big: true })),
    storeJumpTo: mock(async (_name: string, _index: number): Promise<unknown> => ({ ok: true })),
    storeReset: mock(async (_name: string): Promise<unknown> => ({ ok: true })),
    storeDispatch: mock(async (_name: string, _json: string, _action?: string): Promise<unknown> => ({ ok: true })),
    storeImport: mock(async (_name: string, _json: string): Promise<unknown> => ({ ok: true })),
    configureStoreLog: mock(async (_config: { recording: boolean }): Promise<unknown> => ({ ok: true })),
    storeEditState: mock(async (_name: string, _path: unknown[], _value: unknown): Promise<unknown> => ({ ok: true })),
    storePin: mock(async (_name: string, _path: unknown[] | null): Promise<unknown> => ({ ok: true })),
    getPageUrl: mock(async (): Promise<string> => 'http://localhost:4175/todos'),
  };
}

function makeShell(version: number | null = 2) {
  let listener: ((events: HookEvent<StoreActionRecord>[], dropped: number) => void) | null = null;
  let navigated: (() => void) | null = null;
  return {
    status: { version, hasPreHook: true },
    timelineBufferSize: 500,
    reloadPage: mock(),
    selectComponent: mock((_id: string) => undefined),
    onStoreActions: mock((fn: (events: HookEvent<StoreActionRecord>[], dropped: number) => void) => {
      listener = fn;
      return mock();
    }),
    onPageNavigated: mock((fn: () => void) => {
      navigated = fn;
      return mock();
    }),
    navigate: () => navigated?.(),
    push: (records: StoreActionRecord[], dropped = 0) => listener?.(records.map((payload, i) => ({ kind: 'store-action', seq: i, t: payload.t, payload })), dropped),
  };
}

async function flush() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

const setVisible = (visible: boolean) => window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible } }));
const key = (k: string, init: KeyboardEventInit = {}) => new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });

describe('StoreTab view model', () => {
  let tab: StoreTab;
  let host: ReturnType<typeof makeHost>;
  let shell: ReturnType<typeof makeShell>;
  let announcer: Announcer;

  function create(version: number | null = 2) {
    host = makeHost();
    shell = makeShell(version);
    announcer = new Announcer();
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer))
      .get(StoreTab);
    tab.activate(shell);
  }

  beforeEach(() => {
    jest.useFakeTimers();
    create();
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  const start = async () => {
    tab.attaching();
    await flush();
  };

  const options = () => tab.rows.filter((row) => row.isOption);

  describe('picker and rows', () => {
    it('shows a single store as text and three labelled rows with times', async () => {
      await start();
      expect(host.getStoreSnapshot.mock.calls).toEqual([[undefined]]);
      expect(tab.multipleStores).toBe(false);
      expect(tab.storeName).toBe('default');
      expect(tab.logLabel).toBe('Actions for store default');
      expect(options().map((row) => [row.index, row.label])).toEqual([[2, 'increment'], [1, 'increment'], [0, '@init']]);
      expect(options()[1].time).toMatch(/^\d\d:\d\d:\d\d\.\d{3}$/);
    });

    it('shows each action time with milliseconds, like the other tabs', async () => {
      const t = new Date(2026, 0, 1, 23, 59, 52, 734).getTime();
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}, { t })], currentIndex: 0 }));
      await start();
      expect(options()[0].time).toBe('23:59:52.734');
    });

    it('switches stores and relabels the log', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ stores: [{ name: 'default', source: 'state' }, { name: 'cart', source: 'state' }] }));
      await start();
      expect(tab.multipleStores).toBe(true);
      host.getStoreSnapshot.mockResolvedValue(snapshot({ store: 'cart', actions: [rec(0, '@init', {}, { store: 'cart' })], currentIndex: 0 }));
      await tab.selectStore('cart');
      expect(host.getStoreSnapshot.mock.calls.at(-1)).toEqual(['cart']);
      expect(tab.logLabel).toBe('Actions for store cart');
      expect(options()).toHaveLength(1);
    });

    it('announces the number of actions after each snapshot load', async () => {
      await start();
      expect(announcer.message).toBe('2 actions');
    });

    it('announces a store switch while the Store tab is selected', async () => {
      await start();
      host.getStoreSnapshot.mockResolvedValue(snapshot({ store: 'cart', actions: [rec(0, '@init', {}, { store: 'cart' }), rec(1, 'a', {}), rec(2, 'b', {}), rec(3, 'c', {})], currentIndex: 3 }));
      await tab.selectStore('cart');
      expect(announcer.message).toBe('3 actions');
    });

    it('announces nothing when it mounts while another tab is selected', async () => {
      tab.detaching();
      host = makeHost();
      shell = Object.assign(makeShell(), { activeTab: 'components' });
      tab = DI.createContainer().register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)).get(StoreTab);
      tab.activate(shell);
      announcer.announce('Aurelia performance track on');
      await start();
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(1);
      expect(announcer.message).toBe('Aurelia performance track on');
    });

    it('announces nothing when it mounts behind the open Settings page', async () => {
      tab.detaching();
      host = makeHost();
      shell = Object.assign(makeShell(), { activeTab: 'store', settingsOpen: true });
      tab = DI.createContainer().register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)).get(StoreTab);
      tab.activate(shell);
      announcer.announce('Aurelia performance track on');
      await start();
      expect(announcer.message).toBe('Aurelia performance track on');
    });

    it('reads one snapshot and announces nothing when the panel is shown with another tab selected', async () => {
      await start();
      announcer.announce('Track updates off');
      tab.onTabActive(false);
      host.getStoreSnapshot.mockClear();
      setVisible(false);
      setVisible(true);
      await flush();
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(1);
      expect(announcer.message).toBe('Track updates off');
    });
  });

  describe('live rows', () => {
    it('follows the head when the current row is selected', async () => {
      await start();
      shell.push([rec(3, 'add', { count: 3 })]);
      expect(options().map((row) => row.index)).toEqual([3, 2, 1, 0]);
      expect(tab.selectedIndex).toBe(3);
      expect(tab.currentIndex).toBe(3);
      expect(announcer.message).toBe('2 actions');
    });

    it('keeps the selection when looking at history', async () => {
      await start();
      tab.select(1);
      shell.push([rec(3, 'add', { count: 3 })]);
      expect(tab.selectedIndex).toBe(1);
    });

    it('ignores events of another store', async () => {
      await start();
      shell.push([rec(3, 'add', {}, { store: 'cart' })]);
      expect(options()).toHaveLength(3);
    });

    it('shows a gap row only for an index gap, not for dropped events of other kinds', async () => {
      await start();
      shell.push([rec(5, 'add', {})]);
      expect(tab.rows.filter((row) => !row.isOption).map((row) => row.label)).toEqual(['2 actions not recorded']);
      shell.push([rec(6, 'add', {})], 3);
      expect(tab.rows.filter((row) => !row.isOption).map((row) => row.label)).toEqual(['2 actions not recorded']);
    });

    it('drops the notes of trimmed records', async () => {
      shell.timelineBufferSize = 4;
      await start();
      shell.push([rec(5, 'add', {}), rec(9, 'add', {})]);
      expect(tab.notes.map((note) => note.text)).toEqual(['2 actions not recorded', '3 actions not recorded']);
      shell.push([rec(10, 'add', {}), rec(11, 'add', {})]);
      expect(tab.records.map((record) => record.index)).toEqual([0, 9, 10, 11]);
      expect(tab.notes.map((note) => note.before)).toEqual([9]);
    });

    it('keeps the state of the newest 50 actions and reads an older one once when selected', async () => {
      await start();
      host.getStoreState.mockImplementation(async (_name: string, index: number) => ({ count: index }));
      shell.push(Array.from({ length: 500 }, (_, i) => rec(i + 3, 'add', { count: i + 3 }, { prev: i + 2, changes: 1 })));
      expect(tab.records.filter((r) => 'state' in r).map((r) => r.index)).toEqual([0, ...Array.from({ length: 50 }, (_, i) => i + 453)]);
      tab.select(103);
      await flush();
      expect(host.getStoreState.mock.calls).toEqual([['default', 103], ['default', 102]]);
      expect(tab.stateProperties.map((p) => `${p.name}=${p.value}`)).toEqual(['count=103']);
      expect(tab.changeRows.map((row) => `${row.path} ${row.text}`)).toEqual(['count 102 → 103']);
      shell.push([rec(503, 'add', { count: 503 }, { prev: 502 })]);
      tab.select(103);
      await flush();
      expect(host.getStoreState).toHaveBeenCalledTimes(2);
      expect(tab.stateProperties.map((p) => `${p.name}=${p.value}`)).toEqual(['count=103']);
    });

    it('shows a branch divider when a new action arrives after a jump back', async () => {
      await start();
      tab.select(1);
      host.getStoreSnapshot.mockResolvedValue(snapshot({ currentIndex: 1 }));
      await tab.jump();
      shell.push([rec(3, 'add', {})]);
      const labels = tab.rows.map((row) => row.label);
      expect(labels).toEqual(['add', 'Earlier branch: you jumped back and dispatched again, so these actions are no longer on the current path.', 'increment', 'increment', '@init']);
      expect(tab.currentIndex).toBe(3);
    });
  });

  describe('page navigation', () => {
    const reloaded = () => snapshot({ actions: [rec(0, '@init', { count: 0 })], currentIndex: 0, state: { count: 0 } });

    it('drops the previous page log and asks the new page, which attaches its store', async () => {
      await start();
      host.getStoreSnapshot.mockResolvedValue(reloaded());
      shell.navigate();
      await flush();
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(2);
      expect(options().map((row) => row.label)).toEqual(['@init']);
      shell.push([rec(1, 'addItem', { count: 0 })]);
      expect(options().map((row) => row.label)).toEqual(['addItem', '@init']);
      expect(tab.rows.some((row) => !row.isOption)).toBe(false);
    });

    it('keeps asking while the new page has no hook or no app yet', async () => {
      await start();
      host.getStoreSnapshot.mockResolvedValueOnce({ error: 'The page did not answer. Reload the page.' }).mockResolvedValueOnce(none()).mockResolvedValue(reloaded());
      shell.navigate();
      await flush();
      expect(tab.error).toBeNull();
      expect(tab.records).toEqual([]);
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
      expect(tab.isReady).toBe(true);
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS * 5);
      await flush();
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(4);
    });

    it('settles on No store found when the new page never shows a store', async () => {
      await start();
      host.getStoreSnapshot.mockResolvedValue(none());
      shell.navigate();
      for (let i = 0; i < 60; i++) {
        jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
        await flush();
      }
      expect(tab.noStore).toBe(true);
      const calls = host.getStoreSnapshot.mock.calls.length;
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS * 10);
      await flush();
      expect(host.getStoreSnapshot.mock.calls.length).toBe(calls);
    });
  });

  describe('keep on reload', () => {
    const KEEP = 'au-devtools.store-keep-on-reload';
    const DIVIDER = /^Page reloaded at \d\d:\d\d:\d\d$/;
    const page2 = (count = 0) =>
      snapshot({ actions: Array.from({ length: count + 1 }, (_, i) => rec(i, i ? 'addItem' : '@init', { page: 2, n: i }, i ? { prev: i - 1 } : {})), currentIndex: count, state: { page: 2 } });
    const reload = async (next: StoreSnapshot) => {
      host.getStoreSnapshot.mockResolvedValue(next);
      shell.navigate();
      await flush();
    };
    const labels = () => tab.rows.map((row) => (row.divider ? 'divider' : row.label));

    beforeEach(() => localStorage.removeItem(KEEP));
    afterEach(() => localStorage.removeItem(KEEP));

    it('is off by default and remembers the choice, not the log', async () => {
      expect(tab.keepOnReload).toBe(false);
      tab.setKeepOnReload(true);
      expect(localStorage.getItem(KEEP)).toBe('true');
      create();
      expect(tab.keepOnReload).toBe(true);
      expect(tab.rows).toEqual([]);
    });

    it('Kept under a divider: the two earlier actions, a divider, then the new action', async () => {
      tab.setKeepOnReload(true);
      await start();
      await reload(page2());
      shell.push([rec(1, 'addItem', { page: 2 }, { prev: 0 })]);
      expect(labels()).toEqual(['addItem', '@init', 'divider', 'increment', 'increment', '@init']);
      expect(tab.rows.find((row) => row.divider)!.label).toMatch(DIVIDER);
      expect(tab.selectedIndex).toBe(1);
      expect(tab.selectedIsEarlier).toBe(false);
      expect(new Set(tab.rows.map((row) => row.key)).size).toBe(tab.rows.length);
    });

    const TWO = [{ name: 'default', source: 'state' as const }, { name: 'cart', source: 'state' as const }];
    const byName = (stores: StoreSnapshot['stores'], actions: (store: string) => StoreActionRecord[]) => async (name?: string) => {
      if (name !== undefined && !stores.some((s) => s.name === name)) return { error: `No store named "${name}"` };
      const store = name ?? stores[0].name;
      return snapshot({ stores, store, actions: actions(store), currentIndex: actions(store).length - 1 });
    };

    it('Second store kept: the first snapshot after a reload asks for the watched store', async () => {
      tab.setKeepOnReload(true);
      host.getStoreSnapshot.mockImplementation(byName(TWO, (store) => [rec(0, '@init', {}, { store }), rec(1, `${store}-add`, {}, { store })]));
      await start();
      await tab.selectStore('cart');
      host.getStoreSnapshot.mockImplementation(byName(TWO, (store) => [rec(0, '@init', {}, { store })]));
      shell.navigate();
      await flush();
      expect(host.getStoreSnapshot.mock.calls.at(-1)).toEqual(['cart']);
      expect(tab.storeName).toBe('cart');
      expect(labels()).toEqual(['@init', 'divider', 'cart-add', '@init']);
    });

    it('Store gone after reload: the picker shows the page default store', async () => {
      host.getStoreSnapshot.mockImplementation(byName(TWO, (store) => [rec(0, '@init', {}, { store })]));
      await start();
      await tab.selectStore('cart');
      host.getStoreSnapshot.mockImplementation(byName([{ name: 'default', source: 'state' }], (store) => [rec(0, '@init', {}, { store })]));
      shell.navigate();
      await flush();
      expect(tab.storeName).toBe('default');
      for (let i = 0; i < 60; i++) {
        jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
        await flush();
      }
      expect(tab.storeName).toBe('default');
      host.getStoreSnapshot.mockClear();
      await tab.refresh();
      expect(host.getStoreSnapshot.mock.calls).toEqual([['default']]);
    });

    it('Read lost to the reload: a failed read of the watched store asks again at once when the page lists it', async () => {
      tab.setKeepOnReload(true);
      host.getStoreSnapshot.mockImplementation(byName(TWO, (store) => [rec(0, '@init', {}, { store }), rec(1, `${store}-add`, {}, { store })]));
      await start();
      await tab.selectStore('cart');
      host.getStoreSnapshot.mockImplementation(byName(TWO, (store) => [rec(0, '@init', {}, { store })]));
      host.getStoreSnapshot.mockImplementationOnce(async () => ({ error: 'Operation failed: http://localhost:4173/ has no execution context' }));
      shell.navigate();
      await flush();
      await flush();
      expect(tab.storeName).toBe('cart');
      expect(labels()).toEqual(['@init', 'divider', 'cart-add', '@init']);
    });

    it('Chosen store registered late: the default store shows until the page registers the watched store', async () => {
      tab.setKeepOnReload(true);
      host.getStoreSnapshot.mockImplementation(byName(TWO, (store) => [rec(0, '@init', {}, { store }), rec(1, `${store}-add`, {}, { store })]));
      await start();
      await tab.selectStore('cart');
      host.getStoreSnapshot.mockImplementation(byName([{ name: 'default', source: 'state' }], (store) => [rec(0, '@init', {}, { store })]));
      shell.navigate();
      await flush();
      expect(tab.storeName).toBe('default');
      host.getStoreSnapshot.mockImplementation(byName(TWO, (store) => [rec(0, '@init', {}, { store })]));
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
      expect(tab.storeName).toBe('cart');
      expect(labels()).toEqual(['@init', 'divider', 'cart-add', '@init']);
    });

    it('Option off: a reload empties the log, the kept rows included', async () => {
      tab.setKeepOnReload(true);
      await start();
      await reload(page2(1));
      tab.setKeepOnReload(false);
      await reload(page2());
      expect(labels()).toEqual(['@init']);
      expect(tab.statusItems).toEqual(['0 actions']);
    });

    it('Earlier row: index 3 before and after the reload keep their own states, the earlier one read only', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { page: 1, n: 0 }), rec(1, 'a', undefined, { prev: 0, stateOmitted: true }), rec(2, 'b', { page: 1, n: 2 }, { prev: 1 }), rec(3, 'c', { page: 1, n: 3 }, { prev: 2 })], currentIndex: 3 }));
      tab.setKeepOnReload(true);
      await start();
      await reload(page2(3));
      const earlier = tab.rows.filter((row) => row.isOption && row.page !== tab.rows[0].page);
      expect(earlier.map((row) => row.index)).toEqual([3, 2, 1, 0]);
      expect(tab.statusItems).toEqual(['3 actions', '3 actions before reload']);
      const value = (name: string) => tab.stateProperties.find((p) => p.name === name)?.value;

      tab.select(3, earlier[0].page);
      expect([tab.selectedIsEarlier, value('page'), value('n')]).toEqual([true, 1, 3]);
      expect([tab.showJump, tab.jumpDisabled, tab.jumpTitle, tab.stateEditable, tab.showTimelineButton]).toEqual([true, true, 'From before the reload', false, false]);
      expect(tab.paneTitle).toBe('State after #3 c, before the reload');
      await tab.jump();
      expect(host.storeJumpTo).not.toHaveBeenCalled();

      tab.select(3);
      expect([tab.selectedIsEarlier, value('page'), value('n')]).toEqual([false, 2, 3]);

      tab.select(1, earlier[0].page);
      await flush();
      expect(host.getStoreState).not.toHaveBeenCalled();
      expect([tab.stateNotKept, tab.stateNotKeptText]).toEqual([true, 'State not kept (page reloaded)']);
    });

    it('a new action does not move the selection off an earlier row', async () => {
      tab.setKeepOnReload(true);
      await start();
      await reload(page2());
      const page = tab.rows.find((row) => row.label === 'increment')!.page;
      tab.select(1, page);
      shell.push([rec(1, 'addItem', { page: 2 }, { prev: 0 })]);
      expect([tab.selectedIndex, tab.selectedIsEarlier]).toEqual([1, true]);
      expect(tab.marks[tab.rows.find((row) => row.label === 'increment' && row.index === 1)!.key].selected).toBe(true);
      expect(tab.marks[tab.rows[0].key].selected).toBe(false);
    });

    it('Cap and Clear: the oldest earlier rows go first, then their divider, and Clear empties everything', async () => {
      shell.timelineBufferSize = 6;
      tab.setKeepOnReload(true);
      await start();
      await reload(page2());
      shell.push([rec(1, 'addItem', {}), rec(2, 'addItem', {}), rec(3, 'addItem', {})]);
      expect(labels()).toEqual(['addItem', 'addItem', 'addItem', '@init', 'divider', 'increment']);
      shell.push([rec(4, 'addItem', {})]);
      expect(labels()).toEqual(['addItem', 'addItem', 'addItem', 'addItem', '@init']);
      await reload(page2());
      tab.clear();
      expect(labels()).toEqual(['@cleared']);
    });

    it('keeps at most the last 50 states across the kept pages', async () => {
      shell.timelineBufferSize = 5000;
      tab.setKeepOnReload(true);
      await start();
      await reload(page2(59));
      await reload(page2(59));
      await reload(page2());
      const kept = tab.earlier.flatMap((page) => page.records).filter((record) => 'state' in record);
      expect(kept.length).toBeLessThanOrEqual(50);
      expect(tab.earlier.at(-1)!.records.at(-1)!.state).toEqual({ page: 2, n: 59 });
    });

    it('a trimmed earlier selection moves to the head of the current page', async () => {
      shell.timelineBufferSize = 4;
      tab.setKeepOnReload(true);
      await start();
      await reload(page2());
      const oldest = tab.earlier[0];
      tab.select(oldest.records[0].index, oldest.page);
      expect(tab.selectedIsEarlier).toBe(true);
      shell.push([rec(1, 'addItem', { page: 2, n: 1 }, { prev: 0 }), rec(2, 'addItem', { page: 2, n: 2 }, { prev: 1 })]);
      expect([tab.selectedIsEarlier, tab.selectedIndex]).toEqual([false, 2]);
      expect(tab.paneTitle).not.toContain('before the reload');
      expect(tab.stateProperties.find((p) => p.name === 'n')?.value).toBe(2);
    });

    it('a new snapshot does not pick a current row by the index of a trimmed earlier selection', async () => {
      shell.timelineBufferSize = 5;
      tab.setKeepOnReload(true);
      await start();
      await reload(page2(1));
      const oldest = tab.earlier[0];
      tab.select(oldest.records[0].index, oldest.page);
      oldest.records.splice(0);
      tab.earlier.shift();
      host.getStoreSnapshot.mockResolvedValue(page2(3));
      await tab.refresh();
      expect([tab.selectedIsEarlier, tab.selectedIndex]).toEqual([false, 3]);
    });
  });

  describe('state pane', () => {
    it('shows the selected state read only and keeps expansion across selection', async () => {
      await start();
      const todos = tab.stateProperties.find((p) => p.name === 'todos')!;
      expect(todos.canExpand).toBe(true);
      todos.isExpanded = true;
      tab.select(1);
      expect(tab.stateProperties.find((p) => p.name === 'todos')!.isExpanded).toBe(true);
      expect(tab.stateProperties.find((p) => p.name === 'count')!.value).toBe(1);
    });

    it('builds an opened path again on a new selection and nothing closed below it', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { todos: [{ id: 1, tags: ['a'] }] }), rec(1, 'add', { todos: [{ id: 1, tags: ['a'] }, { id: 2, tags: [] }] })], currentIndex: 1 }));
      await start();
      const todos = tab.stateProperties[0];
      todos.expandedValue = { key: 'todos', properties: todos.expandedValue!.build!() };
      todos.isExpanded = true;
      tab.select(0);
      const again = tab.stateProperties[0];
      expect([again.isExpanded, again.expandedValue!.properties.length]).toEqual([true, 1]);
      expect(again.expandedValue!.properties[0].expandedValue!.properties).toHaveLength(0);
    });

    it('hides the payload for @init and offers it open otherwise', async () => {
      await start();
      expect(tab.showPayload).toBe(true);
      expect(tab.payloadOpen).toBe(true);
      expect(tab.payloadProperties.map((p) => p.name)).toEqual(['value']);
      tab.select(0);
      expect(tab.showPayload).toBe(false);
    });

    it('leaves out the type or name the row label already shows and hides a payload with nothing else', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), { ...rec(1, 'x', {}), action: { type: 'increment' } }, { ...rec(2, 'x', {}), action: { name: 'add', params: [1] } }, { ...rec(3, 'x', {}), action: { type: 'set', name: 'count' } }, { ...rec(4, 'x', {}), action: { name: 'add', params: [1], pipedActions: [{ name: 'add', params: [1] }], type: undefined } }, { ...rec(5, 'x', {}), action: { name: 'add->sort', params: [1], pipedActions: [{ name: 'add', params: [1] }, { name: 'sort', params: [] }] } }], currentIndex: 5 }));
      await start();
      tab.select(1);
      expect(tab.showPayload).toBe(false);
      tab.select(2);
      expect(tab.payloadProperties.map((p) => p.name)).toEqual(['params']);
      tab.select(3);
      expect(tab.payloadProperties.map((p) => p.name)).toEqual(['name']);
      tab.select(4);
      expect(tab.payloadProperties.map((p) => p.name)).toEqual(['params']);
      tab.select(5);
      expect(tab.payloadProperties.map((p) => p.name)).toEqual(['params', 'pipedActions']);
      expect(tab.showOrigin).toBe(true);
    });

    it('fetches an omitted state exactly once', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), rec(1, 'big', undefined, { stateOmitted: true }), rec(2, 'x', {})] }));
      await start();
      tab.select(1);
      await flush();
      tab.select(2);
      tab.select(1);
      await flush();
      expect(host.getStoreState.mock.calls).toEqual([['default', 1]]);
      expect(tab.stateProperties.map((p) => p.name)).toEqual(['big']);
    });

    it('says the state was not kept and disables Jump', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), rec(1, 'big', undefined, { stateOmitted: true }), rec(2, 'x', {})] }));
      host.getStoreState.mockResolvedValue({ error: 'not-kept' });
      await start();
      tab.select(1);
      await flush();
      expect(tab.stateNotKept).toBe(true);
      expect(tab.jumpDisabled).toBe(true);
      expect(tab.jumpTitle).toBe('The state after this action was not kept');
    });

    it('lists the paths the selected action changed and counts them on its row', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({
        actions: [
          rec(0, '@init', { count: 0, todos: [], token: 'x' }),
          rec(1, 'increment', { count: 1, todos: [{ id: 1 }] }, { prev: 0, changes: 3 }),
          rec(2, 'noop', { count: 1, todos: [{ id: 1 }] }, { prev: 1, changes: 0 }),
        ],
      }));
      await start();
      expect(options().map((row) => [row.index, row.changes, row.changesTitle])).toEqual([[2, '', ''], [1, '3', '3 state paths changed'], [0, '', '']]);
      expect(tab.marks[options()[1].key].name).toContain('3 changes');
      tab.select(1);
      expect(tab.showChanges).toBe(true);
      expect(tab.changeRows.map((row) => [row.sign, row.kind, row.path, row.text])).toEqual([
        ['~', 'changed', 'count', '0 → 1'],
        ['+', 'added', 'todos[0]', '{id: 1}'],
        ['−', 'removed', 'token', '"x"'],
      ]);
      expect(tab.changesNote).toBe('');
      tab.select(2);
      expect(tab.changesNote).toBe('No state change');
      tab.select(0);
      expect(tab.showChanges).toBe(false);
    });

    it('fetches an omitted previous state and says when it was not kept', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({
        actions: [rec(0, '@init', {}), rec(1, 'big', undefined, { stateOmitted: true, prev: 0 }), rec(2, 'x', { count: 2 }, { prev: 1 })],
      }));
      host.getStoreState.mockResolvedValue({ count: 1 });
      await start();
      await flush();
      expect(host.getStoreState.mock.calls).toEqual([['default', 1]]);
      expect(tab.changeRows.map((row) => row.text)).toEqual(['1 → 2']);
      host.getStoreSnapshot.mockResolvedValue(snapshot({
        actions: [rec(0, '@init', {}), rec(1, 'big', undefined, { stateOmitted: true, prev: 0 }), rec(2, 'x', { count: 2 }, { prev: 1 })],
      }));
      host.getStoreState.mockResolvedValue({ error: 'not-kept' });
      await tab.refresh();
      await flush();
      expect(tab.changesNote).toBe('Changes unavailable: the previous state was not kept.');
    });

    it('says a state dropped for the size budget was not kept and disables Jump', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), rec(1, 'big', undefined, { stateDropped: true, prev: 0 }), rec(2, 'x', {}, { prev: 1 })] }));
      await start();
      tab.select(1);
      expect(tab.stateNotKept).toBe(true);
      expect(tab.stateNotKeptText).toBe('State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first.');
      expect(tab.jumpDisabled).toBe(true);
      expect(tab.jumpTitle).toBe('The state after this action was not kept');
      expect(host.getStoreState).not.toHaveBeenCalled();
    });

    it('says an omitted state that the page dropped since was not kept for the budget', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), rec(1, 'big', undefined, { stateOmitted: true }), rec(2, 'x', {})] }));
      host.getStoreState.mockResolvedValue({ error: 'not-kept' });
      await start();
      tab.select(1);
      await flush();
      expect(tab.stateNotKeptText).toBe('State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first.');
    });

    it('says a state over 1 MB was too large to compare and shows no change count', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 1 }), rec(1, 'big', { a: 2 }, { prev: 0, tooLarge: true })], currentIndex: 1 }));
      await start();
      tab.select(1);
      expect(options().map((row) => row.changes)).toEqual(['', '']);
      expect(tab.showChanges).toBe(true);
      expect(tab.changeRows).toEqual([]);
      expect(tab.changesNote).toBe('Too large to compare (over 1 MB).');
    });

    it('titles the pane by the selected row', async () => {
      await start();
      expect(tab.paneTitle).toBe('Current state');
      tab.select(1);
      expect(tab.paneTitle).toBe('State after #1 increment');
    });
  });

  describe('find in state', () => {
    const users = { users: [{ name: 'Ada' }, { name: 'Bob' }], todos: [{ id: 1 }], count: 3 };
    const names = () => flattenProperties(tab.stateProperties).map((r) => r.property.name);
    const type = (text: string) => {
      tab.findText = text;
      jest.advanceTimersByTime(TYPING_PAUSE_MS);
    };

    beforeEach(() => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', users)], currentIndex: 0 }));
    });

    it('shows only matches and their ancestors after the debounce, and counts them', async () => {
      await start();
      tab.findText = 'ada';
      expect(names()).toEqual(['users', 'todos', 'count']);
      jest.advanceTimersByTime(TYPING_PAUSE_MS);
      expect(names()).toEqual(['users', '0', 'name']);
      expect(tab.findCount).toBe('1 match');
      type('o');
      expect(tab.findCount).toBe('3 matches');
      type('zzz');
      expect(names()).toEqual([]);
      expect(tab.findNote).toBe('No keys or values match "zzz".');
      expect(tab.findCount).toBe('No matches');
    });

    it('keeps a key match and says when it stopped at 200', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { count: 3, items: Array.from({ length: 250 }, () => 'hit') })], currentIndex: 0 }));
      await start();
      type('count');
      expect(names()).toEqual(['count']);
      type('hit');
      expect(tab.findNote).toBe('Showing the first 200 matches.');
    });

    it('Escape clears the field and restores the expansion from before', async () => {
      await start();
      tab.stateProperties.find((p) => p.name === 'todos')!.isExpanded = true;
      type('ada');
      tab.findText = '';
      expect(tab.findNote).toBe('');
      expect(names()).toEqual(['users', 'todos', '0', 'count']);
      expect(tab.stateProperties.find((p) => p.name === 'users')!.isExpanded).toBe(false);
    });

    it('follows the selected row', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot());
      await start();
      type('count');
      tab.select(0);
      expect(names()).toEqual(['count']);
      expect(tab.stateProperties[0].value).toBe(0);
    });
  });

  describe('state size', () => {
    it('gives the status bar the action count, the match count while filtering and the state size from 100 KB', async () => {
      const big = { list: 'x'.repeat(100_000) };
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 1 }), rec(1, 'addItem', big, { prev: 0 }), rec(2, 'removeItem', { a: 1 }, { prev: 1 })], currentIndex: 2 }));
      await start();
      tab.select(0);
      expect([tab.statusItems, tab.matchText]).toEqual([['2 actions'], '']);
      tab.select(1);
      expect(tab.statusItems).toEqual(['2 actions', { text: 'State 100 KB', title: 'Largest: list 100 KB' }]);
      tab.filterText = 'add';
      expect(tab.matchText).toBe('1 match');
    });

    it('describes the selected state and hides while the state is not kept', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 1 }), rec(1, 'gone', undefined, { prev: 0, stateDropped: true })], currentIndex: 1 }));
      await start();
      expect(tab.stateSize).toBeNull();
      expect(tab.showFind).toBe(false);
      tab.select(0);
      expect(tab.stateSize).toEqual({ bytes: 7, largest: 'a 1 B' });
      expect(tab.showFind).toBe(true);
    });

    it('serialises a record for its size line only once, also when selected again', async () => {
      const big = { list: [1, 2, 3] };
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', big), rec(1, 'other', { a: 1 }, { prev: 0 })], currentIndex: 1 }));
      await start();
      const stringify = spyOn(JSON, 'stringify');
      try {
        tab.select(0);
        tab.select(1);
        tab.select(0);
        expect(stringify.mock.calls.filter(([value]) => value === big.list)).toHaveLength(1);
        expect(tab.stateSize).toEqual({ bytes: 16, largest: 'list 7 B' });
      } finally {
        stringify.mockRestore();
      }
    });
  });

  describe('time travel', () => {
    it('marks current and later rows', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ currentIndex: 1 }));
      await start();
      const mark = (index: number) => tab.marks[tab.rows.find((row) => row.index === index)!.key];
      const [one, two] = [mark(1), mark(2)];
      expect(one.current).toBe(true);
      expect(one.marker).toBe(true);
      expect(one.name).toContain('current state');
      expect(two.className).toContain('after');
      expect(two.name).toContain('after current state');
    });

    it('hides Jump on the current row', async () => {
      await start();
      expect(tab.showJump).toBe(false);
      tab.select(1);
      expect(tab.showJump).toBe(true);
    });

    it('jumps with the displayed index, re-reads the snapshot and announces', async () => {
      await start();
      tab.select(1);
      host.getStoreSnapshot.mockResolvedValue(snapshot({ currentIndex: 1 }));
      await tab.jump();
      await flush();
      expect(host.storeJumpTo.mock.calls).toEqual([['default', 1]]);
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(2);
      expect(tab.currentIndex).toBe(1);
      expect(announcer.message).toBe('Page state set to #1 increment');
    });

    it('disables Jump and marks busy while a jump is in flight', async () => {
      await start();
      tab.select(1);
      let finish: (value: unknown) => void = () => {};
      host.storeJumpTo.mockImplementation(() => new Promise((r) => (finish = r)));
      const pending = tab.jump();
      expect(tab.busy).toBe(true);
      expect(tab.jumpDisabled).toBe(true);
      finish({ ok: true });
      await pending;
      await flush();
      expect(tab.busy).toBe(false);
    });

    it('shows a jump error in the state pane and keeps the marker', async () => {
      await start();
      tab.select(1);
      host.storeJumpTo.mockResolvedValue({ error: 'x' });
      await tab.jump();
      expect(tab.commandError).toBe('Could not jump to #1');
      expect(tab.currentIndex).toBe(2);
      host.storeJumpTo.mockResolvedValue({ ok: true });
      await tab.retryCommand();
      expect(host.storeJumpTo.mock.calls).toEqual([['default', 1], ['default', 1]]);
      expect(tab.commandError).toBeNull();
    });

    it('clears the log without calling the page', async () => {
      await start();
      const calls = host.getStoreSnapshot.mock.calls.length;
      tab.clear();
      expect(options().map((row) => row.label)).toEqual(['@cleared']);
      expect(tab.stateProperties.find((p) => p.name === 'count')!.value).toBe(2);
      expect(host.getStoreSnapshot.mock.calls.length).toBe(calls);
      expect(host.storeJumpTo).not.toHaveBeenCalled();
      expect(host.storeReset).not.toHaveBeenCalled();
    });

    it('disables time travel with a note', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ timeTravel: false, actions: [rec(0, '@attached', {}), rec(1, 'a', {})], currentIndex: 1 }));
      await start();
      tab.select(0);
      expect(tab.jumpDisabled).toBe(true);
      expect(tab.showTimeTravelNote).toBe(true);
      await tab.jump();
      expect(host.storeJumpTo).not.toHaveBeenCalled();
    });

    it('asks for a reload when the page loaded before the extension', async () => {
      shell.status.hasPreHook = false;
      host.getStoreSnapshot.mockResolvedValue(snapshot({ timeTravel: false }));
      await start();
      expect(tab.needsReload).toBe(true);
      expect(tab.showTimeTravelNote).toBe(false);
      tab.reloadPage();
      expect(shell.reloadPage).toHaveBeenCalledTimes(1);
      shell.status.hasPreHook = true;
      expect(tab.needsReload).toBe(false);
      expect(tab.showTimeTravelNote).toBe(true);
    });
  });

  describe('pause', () => {
    it('pauses and resumes recording in the page and announces it', async () => {
      await start();
      expect(tab.pauseText).toBe('Pause');
      expect(tab.pauseTitle).toBe('Pause recording actions (Ctrl+E)');
      tab.togglePause();
      expect(host.configureStoreLog.mock.calls.at(-1)).toEqual([{ recording: false }]);
      expect(tab.paused).toBe(true);
      expect(tab.pauseText).toBe('Resume');
      expect(tab.pauseTitle).toBe('Resume recording actions (Ctrl+E)');
      expect(announcer.message).toBe('Action recording paused');
      expect(options()).toHaveLength(3);
      tab.togglePause();
      expect(host.configureStoreLog.mock.calls.at(-1)).toEqual([{ recording: true }]);
      expect(announcer.message).toBe('Action recording resumed');
    });

    it('turns recording back on after a snapshot read, and keeps it off while paused', async () => {
      await start();
      expect(host.configureStoreLog.mock.calls).toEqual([[{ recording: true }]]);
      tab.togglePause();
      host.configureStoreLog.mockClear();
      await tab.refresh(false);
      expect(host.configureStoreLog.mock.calls).toEqual([[{ recording: false }]]);
    });

    it('shows Pause again after a page load', async () => {
      await start();
      tab.togglePause();
      shell.navigate();
      expect(tab.paused).toBe(false);
    });
  });

  describe('dispatch', () => {
    it('sends a JSON action on @aurelia/state and closes the editor', async () => {
      await start();
      tab.openDispatch();
      expect(tab.dispatchOpen).toBe(true);
      expect(tab.isV1Store).toBe(false);
      expect(tab.dispatchText).toBe('{ "type": "" }');
      tab.dispatchText = '{ "type": "increment" }';
      await tab.dispatch();
      expect(host.storeDispatch.mock.calls).toEqual([['default', '{ "type": "increment" }', undefined]]);
      expect(tab.dispatchOpen).toBe(false);
      expect(announcer.message).toBe('Dispatched increment');
    });

    it('shows invalid JSON under the field and sends nothing', async () => {
      await start();
      tab.openDispatch();
      tab.dispatchText = '{ type';
      await tab.dispatch();
      expect(tab.dispatchError).toMatch(/^Invalid JSON: /);
      expect(host.storeDispatch).not.toHaveBeenCalled();
      expect(tab.dispatchOpen).toBe(true);
    });

    it('shows a failed dispatch', async () => {
      host.storeDispatch.mockResolvedValue({ error: 'boom' });
      await start();
      tab.openDispatch();
      tab.dispatchText = '{ "type": "x" }';
      await tab.dispatch();
      expect(tab.dispatchError).toBe('Could not dispatch the action: boom');
    });

    it('picks a registered aurelia-store action and sends its arguments', async () => {
      tab.detaching();
      create(1);
      host.getStoreSnapshot.mockResolvedValue(snapshot({ stores: [{ name: 'default', source: 'store-v1' }], actionNames: ['addTodo', 'toggleFilter'] }));
      await start();
      tab.openDispatch();
      expect(tab.isV1Store).toBe(true);
      expect(tab.dispatchText).toBe('[]');
      expect(tab.dispatchActionName).toBe('addTodo');
      tab.dispatchText = '["Todo X"]';
      await tab.dispatch();
      expect(host.storeDispatch.mock.calls).toEqual([['default', '["Todo X"]', 'addTodo']]);
    });

    it('dispatches on Ctrl+Enter and closes on Escape', async () => {
      await start();
      tab.openDispatch();
      tab.dispatchText = '{ "type": "increment" }';
      expect(tab.onDispatchKeydown(key('Enter', { ctrlKey: true }))).toBe(false);
      await flush();
      expect(host.storeDispatch).toHaveBeenCalledTimes(1);
      tab.openDispatch();
      tab.onDispatchKeydown(key('Escape'));
      expect(tab.dispatchOpen).toBe(false);
      expect(tab.onDispatchKeydown(key('a'))).toBe(true);
    });
  });

  describe('filter', () => {
    const labels = () => options().map((row) => `${row.index} ${row.label}`);
    const filtered = () =>
      snapshot({ actions: [rec(0, '@init', {}), rec(1, 'increment', {}), rec(2, 'addItem', {}), rec(3, 'increment', {})], currentIndex: 3 });

    beforeEach(() => localStorage.removeItem('au-devtools.filter-regex.store'));

    it('shows only matching rows, the first one too only when it matches', async () => {
      host.getStoreSnapshot.mockResolvedValue(filtered());
      await start();
      tab.filterText = 'incr';
      expect(labels()).toEqual(['3 increment', '1 increment']);
      expect(tab.matchText).toBe('2 matches');
      tab.filterText = 'init';
      expect(labels()).toEqual(['0 @init']);
      expect([tab.matchText, tab.noActionMatches]).toEqual(['1 match', false]);
    });

    it('matches a regular expression and hides nothing for an invalid one', async () => {
      host.getStoreSnapshot.mockResolvedValue(filtered());
      await start();
      tab.toggleRegex();
      expect(localStorage.getItem('au-devtools.filter-regex.store')).toBe('true');
      tab.filterText = '^add';
      expect(labels()).toEqual(['2 addItem']);
      tab.filterText = '(';
      expect(tab.matcher.invalid).toBe(true);
      expect(tab.filterTitle).toBe('Invalid regular expression');
      expect(labels()).toHaveLength(4);
    });

    it('moves the keyboard selection over the shown rows only', async () => {
      host.getStoreSnapshot.mockResolvedValue(filtered());
      await start();
      tab.filterText = 'increment';
      tab.onLogKeydown(key('ArrowDown'));
      expect(tab.selectedIndex).toBe(1);
      tab.onLogKeydown(key('ArrowDown'));
      expect(tab.selectedIndex).toBe(1);
    });
  });

  describe('export and import', () => {
    it('exports the shown state as <store>-state.json', async () => {
      await start();
      tab.select(1);
      const click = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe('default-state.json');
      });
      const blobs: Blob[] = [];
      const create = spyOn(URL, 'createObjectURL').mockImplementation((blob) => (blobs.push(blob as Blob), 'blob:x'));
      const revoke = spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      tab.exportState();
      expect(click).toHaveBeenCalledTimes(1);
      expect(JSON.parse(await blobs[0].text())).toEqual({ count: 1, todos: [{ id: 1 }] });
      jest.runAllTimers();
      expect(revoke).toHaveBeenCalledWith('blob:x');
      [click, create, revoke].forEach((s) => s.mockRestore());
    });

    const SECRET_STATE = { auth: { token: 'fixture-token' }, count: 1 };

    it('hides secret keys in the exported file, and keeps them with the field empty', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ state: SECRET_STATE, actions: [rec(0, '@init', SECRET_STATE)], currentIndex: 0 }));
      await start();
      const click = spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
      const blobs: Blob[] = [];
      const create = spyOn(URL, 'createObjectURL').mockImplementation((blob) => (blobs.push(blob as Blob), 'blob:x'));
      const revoke = spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
      tab.exportState();
      localStorage.setItem('au-devtools.hideKeys', '');
      tab.exportState();
      localStorage.removeItem('au-devtools.hideKeys');
      expect(JSON.parse(await blobs[0].text())).toEqual({ auth: { token: '[hidden]' }, count: 1 });
      expect(JSON.parse(await blobs[1].text())).toEqual({ auth: { token: 'fixture-token' }, count: 1 });
      jest.runAllTimers();
      [click, create, revoke].forEach((s) => s.mockRestore());
    });

    it('opens Import prefilled with the shown state and applies parsed JSON', async () => {
      await start();
      tab.openImport();
      expect(JSON.parse(tab.importText)).toEqual({ count: 2, todos: [{ id: 1 }] });
      tab.importText = '{ "count": 5 }';
      await tab.applyImport();
      expect(host.storeImport.mock.calls).toEqual([['default', '{ "count": 5 }']]);
      expect(tab.importOpen).toBe(false);
      expect(announcer.message).toBe('Store state replaced');
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(2);
    });

    it('sends nothing for invalid JSON and shows a failed import', async () => {
      await start();
      tab.openImport();
      tab.importText = '{ count';
      await tab.applyImport();
      expect(tab.importError).toMatch(/^Invalid JSON: /);
      expect(host.storeImport).not.toHaveBeenCalled();
      host.storeImport.mockResolvedValue({ error: 'x' });
      tab.importText = '{}';
      await tab.applyImport();
      expect(tab.importError).toBe('Could not import the state: x');
    });

    it('disables Import with the time travel reason', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ timeTravel: false }));
      await start();
      expect(tab.importDisabled).toBe(true);
      expect(tab.importTitle).toBe('Time travel is off: this store does not keep past states.');
      tab.openImport();
      expect(tab.importOpen).toBe(false);
    });
  });

  describe('copy as test', () => {
    const NOT_KEPT = 'The state before or after this action was not kept';
    let writeText: ReturnType<typeof mock>;
    beforeEach(() => {
      writeText = mock(async (_text: string) => undefined);
      Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    });
    const withPrev = (extra: Partial<StoreSnapshot> = {}) =>
      snapshot({ actions: [rec(0, '@init', { count: 0 }), rec(1, 'increment', { count: 1 }, { prev: 0 }), rec(2, 'increment', { count: 2 }, { prev: 1 })], ...extra });

    it('copies the state before, the action and the state after, then announces', async () => {
      host.getStoreSnapshot.mockResolvedValue(withPrev());
      await start();
      tab.select(2);
      expect([tab.showCopyAsTest, tab.copyAsTestDisabled, tab.copyAsTestTitle]).toEqual([true, false, 'Copy the state before, the action and the state after as a test']);
      await tab.copyAsTest();
      const text = writeText.mock.calls[0][0] as string;
      expect(text).toStartWith('// default action #2: increment\nconst before = {\n  "count": 1\n};');
      expect(text).toContain('const after = {\n  "count": 2\n};');
      expect(text).toEndWith('expect(handler(before, action)).toEqual(after);');
      expect(announcer.message).toBe('Copied as test');
    });

    it('writes the aurelia-store assertion for a v1 store', async () => {
      host.getStoreSnapshot.mockResolvedValue(withPrev({
        stores: [{ name: 'default', source: 'store-v1' }],
        actions: [rec(0, '@init', { count: 0 }), { ...rec(1, 'x', { count: 2 }, { prev: 0 }), action: { name: 'increment', params: [2] } }],
        currentIndex: 1,
      }));
      await start();
      tab.select(1);
      await tab.copyAsTest();
      expect(writeText.mock.calls[0][0] as string).toEndWith('expect(await increment(before, 2)).toEqual(after);');
    });

    it('fetches states the panel does not hold yet', async () => {
      host.getStoreSnapshot.mockResolvedValue(withPrev({ actions: [rec(0, '@init', { count: 0 }), rec(1, 'a', undefined, { prev: 0, stateOmitted: true }), rec(2, 'b', { count: 2 }, { prev: 1 })] }));
      host.getStoreState.mockResolvedValue({ count: 1 });
      await start();
      tab.select(2);
      await tab.copyAsTest();
      expect(writeText.mock.calls[0][0] as string).toContain('const before = {\n  "count": 1\n};');
    });

    it('Dropped state: disabled with the title when the state before was dropped', async () => {
      host.getStoreSnapshot.mockResolvedValue(withPrev({ actions: [rec(0, '@init', {}), rec(1, 'big', undefined, { prev: 0, stateDropped: true }), rec(2, 'x', {}, { prev: 1 })] }));
      await start();
      tab.select(2);
      expect([tab.copyAsTestDisabled, tab.copyAsTestTitle]).toEqual([true, NOT_KEPT]);
      tab.select(1);
      expect(tab.copyAsTestDisabled).toBe(true);
      await tab.copyAsTest();
      expect(writeText).not.toHaveBeenCalled();
    });

    it('is disabled when the state before is no longer in the log, and hidden for @init', async () => {
      host.getStoreSnapshot.mockResolvedValue(withPrev({ actions: [rec(0, '@init', {}), rec(5, 'x', {})], currentIndex: 5 }));
      await start();
      tab.select(5);
      expect(tab.copyAsTestDisabled).toBe(true);
      tab.select(0);
      expect(tab.showCopyAsTest).toBe(false);
    });

    it('is disabled for a row from before a reload', async () => {
      localStorage.removeItem('au-devtools.store-keep-on-reload');
      host.getStoreSnapshot.mockResolvedValue(withPrev());
      tab.setKeepOnReload(true);
      await start();
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {})], currentIndex: 0 }));
      shell.navigate();
      await flush();
      const earlier = tab.rows.find((row) => row.isOption && row.index === 2)!;
      tab.select(2, earlier.page);
      expect([tab.copyAsTestDisabled, tab.copyAsTestTitle]).toEqual([true, NOT_KEPT]);
      localStorage.removeItem('au-devtools.store-keep-on-reload');
    });

    it('announces when the clipboard refuses the write', async () => {
      writeText.mockRejectedValue(new Error('denied'));
      host.getStoreSnapshot.mockResolvedValue(withPrev());
      await start();
      tab.select(2);
      await tab.copyAsTest();
      expect(announcer.message).toBe('Could not copy the test: denied');
    });
  });

  describe('states', () => {
    it('shows No store found', async () => {
      host.getStoreSnapshot.mockResolvedValue(none());
      await start();
      expect(tab.noStore).toBe(true);
      expect(tab.isReady).toBe(false);
    });

    it('shows the aurelia-store store on Aurelia v1', async () => {
      tab.detaching();
      create(1);
      host.getStoreSnapshot.mockResolvedValue(snapshot({ stores: [{ name: 'default', source: 'store-v1' }] }));
      await start();
      expect(host.getStoreSnapshot).toHaveBeenCalled();
      expect(tab.isReady).toBe(true);
    });

    it('names aurelia-store in the empty state on Aurelia v1', async () => {
      tab.detaching();
      create(1);
      host.getStoreSnapshot.mockResolvedValue(none());
      await start();
      expect(tab.noStore).toBe(true);
      expect(tab.noStoreHint).toContain('aurelia-store');
    });

    it('says only the initial state is there with only row 0', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {})], currentIndex: 0 }));
      await start();
      expect(tab.noActions).toBe(true);
      expect(announcer.message).toBe('0 actions');
    });

    it('shows Loading store only after 300 ms', async () => {
      let finish: (value: unknown) => void = () => {};
      host.getStoreSnapshot.mockImplementation(() => new Promise((r) => (finish = r)));
      tab.attaching();
      jest.advanceTimersByTime(LOADING_DELAY_MS - 1);
      expect(tab.loadingShown).toBe(false);
      jest.advanceTimersByTime(1);
      expect(tab.loadingShown).toBe(true);
      finish(snapshot());
      await flush();
      expect(tab.loadingShown).toBe(false);
    });

    it('shows a snapshot error with Retry', async () => {
      host.getStoreSnapshot.mockResolvedValue({ error: 'boom' });
      await start();
      expect(tab.error).toBe('boom');
      host.getStoreSnapshot.mockResolvedValue(snapshot());
      await tab.refresh();
      expect(tab.error).toBeNull();
      expect(tab.isReady).toBe(true);
    });

    it('requests nothing while hidden and exactly one snapshot on show', async () => {
      await start();
      setVisible(false);
      const timers = spyOn(globalThis, 'setTimeout');
      await tab.refresh();
      shell.push([rec(3, 'add', {})]);
      expect(timers).not.toHaveBeenCalled();
      timers.mockRestore();
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(1);
      setVisible(true);
      await flush();
      expect(host.getStoreSnapshot).toHaveBeenCalledTimes(2);
    });
  });

  describe('keyboard', () => {
    it('moves the selection with arrows, Home, End and pages', async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: Array.from({ length: 30 }, (_, i) => rec(i, i ? 'a' : '@init', { i })), currentIndex: 29 }));
      await start();
      tab.select(29);
      tab.onLogKeydown(key('ArrowDown'));
      expect(tab.selectedIndex).toBe(28);
      tab.onLogKeydown(key('End'));
      expect(tab.selectedIndex).toBe(0);
      tab.onLogKeydown(key('ArrowUp'));
      expect(tab.selectedIndex).toBe(1);
      tab.onLogKeydown(key('PageUp'));
      expect(tab.selectedIndex).toBe(11);
      tab.onLogKeydown(key('PageDown'));
      expect(tab.selectedIndex).toBe(1);
      tab.onLogKeydown(key('Home'));
      expect(tab.selectedIndex).toBe(29);
    });

    it('keeps the row and the page state on Enter', async () => {
      await start();
      tab.select(1);
      expect(tab.onLogKeydown(key('Enter'))).toBe(false);
      await flush();
      expect([tab.selectedIndex, host.storeJumpTo.mock.calls.length]).toEqual([1, 0]);
    });
  });
});

const TabElement = await defineElement('store-tab', StoreTab, 'src/panel/tabs/store-tab.html');
const elements = await Promise.all([
  defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
  defineElement('stack-trace', StackTrace, 'src/sidebar/components/stack-trace.html'),
]);

async function settle() {
  for (let i = 0; i < 4; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost(), shell = makeShell()) {
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class {
      tab = TabElement;
      shell = shell;
    },
    [TabElement, ...elements, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, new Announcer())]
  );
  await fixture.startPromise;
  await settle();
  await settle();
  return Object.assign(fixture, { host, shell, root: fixture.appHost });
}

describe('StoreTab rendered', () => {
  it('clears on Ctrl+L and Cmd+L with the focus anywhere, not in a text field, on Ctrl+K or while hidden', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), rec(1, 'increment', {})], currentIndex: 1 }));
    const { root, stop } = await render(host);
    document.body.appendChild(root);
    const labels = () => [...root.querySelectorAll('.store-log [role="option"] .store-label')].map((l) => l.textContent);
    const press = async (init: KeyboardEventInit, target: Element = document.body) => {
      target.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
      await settle();
    };
    await press({ key: 'k', ctrlKey: true });
    await press({ key: 'l', ctrlKey: true, shiftKey: true });
    await press({ key: 'l', ctrlKey: true }, root.querySelector('input[aria-label="Filter actions"]')!);
    root.hidden = true;
    await press({ key: 'l', ctrlKey: true });
    root.hidden = false;
    expect(labels()).toHaveLength(2);
    await press({ key: 'L', metaKey: true });
    expect(labels()).toEqual(['@cleared']);
    await stop(true);
  });

  it('shows a no-match line for the action filter and clears it with focus', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), rec(1, 'increment', {})], currentIndex: 1 }));
    const { root, stop } = await render(host);
    document.body.appendChild(root);
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter actions"]')!;
    const line = () => root.querySelector('.store-no-match');
    expect(line()).toBeNull();
    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect([...root.querySelectorAll('.store-log [role="option"] .store-label')].map((l) => l.textContent)).toEqual([]);
    expect(line()!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No actions match "zzz". Clear filter');
    line()!.querySelector<HTMLButtonElement>('button')!.click();
    await settle();
    expect([input.value, root.querySelectorAll('.store-log [role="option"]').length, line(), document.activeElement === input]).toEqual(['', 2, null, true]);
    await stop(true);
  });

  it('Second store kept: the picker shows the watched store after a reload', async () => {
    const host = makeHost();
    const stores = [{ name: 'default', source: 'state' as const }, { name: 'cart', source: 'state' as const }];
    host.getStoreSnapshot.mockImplementation(async (name?: string) => snapshot({ stores, store: name ?? 'default', actions: [rec(0, '@init', {}, { store: name ?? 'default' })], currentIndex: 0 }));
    const { root, stop, shell } = await render(host);
    const picker = () => root.querySelector<HTMLSelectElement>('.store-picker select')!;
    picker().value = 'cart';
    picker().dispatchEvent(new Event('change'));
    await settle();
    expect(picker().value).toBe('cart');
    shell.navigate();
    await settle();
    await settle();
    expect(picker().value).toBe('cart');
    await stop(true);
  });

  it('Enter before the typing pause ends goes to the first row of the filtered state', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { count: 3, users: [{ name: 'Ada' }] })], currentIndex: 0 }));
    const { root, stop } = await render(host);
    expect(await typeAndPress(root, 'Filter state', 'ada', 'Enter')).toContain('users');
    await stop(true);
    root.remove();
  });

  it('filters the state with a labelled field, marks the match and shows no size line', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { users: [{ name: 'Ada' }], count: 3 })], currentIndex: 0 }));
    const { root, stop } = await render(host);
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter state"]')!;
    expect([input.placeholder, input.title]).toEqual(['Filter state', 'Find keys and values in this state']);
    expect(root.querySelector('.store-size')).toBeNull();
    input.value = 'ada';
    input.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 200));
    await settle();
    expect([...root.querySelectorAll('.property-name')].map((n) => n.textContent)).toEqual(['users', '0', 'name']);
    expect([...root.querySelectorAll('.property-row mark')].map((m) => m.textContent)).toEqual(['Ada']);
    expect(root.querySelector('.store-find .search-count')!.textContent).toBe('1 match');
    expect(input.getAttribute('aria-describedby')).toBe(root.querySelector('.store-find .search-count')!.id);
    expect(root.querySelector('.store-find-note')).toBeNull();
    input.value = 'zzz';
    input.dispatchEvent(new Event('input'));
    await new Promise((r) => setTimeout(r, 200));
    await settle();
    const note = root.querySelector('.store-find-note')!;
    expect(note.textContent!.trim()).toBe('No keys or values match "zzz". Clear filter');
    note.querySelector('button')!.click();
    expect([input.value, document.activeElement === input]).toEqual(['', true]);
    await stop(true);
  });

  it('shows Filter state once an omitted selected state arrives', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 1 }), rec(1, 'big', undefined, { prev: 0, stateOmitted: true })], currentIndex: 1 }));
    const { root, stop } = await render(host);
    await settle();
    expect([...root.querySelectorAll('.property-name')].map((n) => n.textContent)).toEqual(['value', 'big']);

    expect(root.querySelectorAll('input[aria-label="Filter state"]')).toHaveLength(1);
    await stop(true);
  });

  it('renders the listbox with roles, one tab stop and the word current', async () => {
    const { root, stop } = await render();
    const listbox = root.querySelector('[role="listbox"]')!;
    expect(listbox.getAttribute('aria-label')).toBe('Actions for store default');
    const opts = [...root.querySelectorAll('[role="option"]')];
    expect(opts).toHaveLength(3);
    expect(root.querySelectorAll('[role="option"][tabindex="0"]')).toHaveLength(1);
    expect(opts.map((o) => o.getAttribute('aria-current'))).toEqual(['true', null, null]);
    expect(opts[0].getAttribute('aria-selected')).toBe('true');
    expect(opts.map((o) => o.querySelector('.store-marker')?.textContent?.trim() ?? '')).toEqual(['', '', '']);
    expect(root.textContent).not.toContain('Store: default');
    expect(root.querySelector('.store-picker')).toBeNull();
    expect(root.querySelector('select')).toBeNull();
    await stop(true);
  });

  it('orders the toolbar as picker, Dispatch, Pause, Clear, Preserve log, with the search row under it', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ stores: [{ name: 'default', source: 'state' }, { name: 'cart', source: 'state' }] }));
    const { root, stop } = await render(host);
    expect(root.querySelectorAll('.store-pane')[0].querySelectorAll(':scope > .store-head > .pane-toolbar')).toHaveLength(1);
    expect(controlNames(root, '.store-head')).toEqual([
      'select', 'Dispatch an action', 'Pause', 'Clear action log', 'Preserve log', 'Filter actions', 'Use regular expression',
    ]);
    const clear = root.querySelector<HTMLButtonElement>('button[aria-label="Clear action log"]')!;
    expect(clear.querySelector('.btn-text')!.textContent).toBe('Clear');
    expect([...root.querySelectorAll('.filter-regex')].map((b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['.*']);
    expect(clear.getAttribute('aria-keyshortcuts')).toBe('Control+L');
    expect([clear.disabled, clear.title]).toEqual([false, 'Clear action log (Ctrl+L)']);
    const pause = root.querySelector<HTMLButtonElement>('.store-pause')!;
    expect([pause.textContent!.trim(), pause.title, pause.getAttribute('aria-pressed')]).toEqual(['Pause', 'Pause recording actions (Ctrl+E)', 'false']);
    expect(pause.getAttribute('aria-keyshortcuts')).toBe('Control+E');
    pause.click();
    await settle();
    expect([pause.textContent!.trim(), pause.title, pause.getAttribute('aria-pressed')]).toEqual(['Resume', 'Resume recording actions (Ctrl+E)', 'true']);
    await stop(true);
  });

  it('keeps the log under a divider on reload; an earlier row is read only', async () => {
    localStorage.removeItem('au-devtools.store-keep-on-reload');
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 0 }), rec(1, 'gone', undefined, { prev: 0, stateOmitted: true }), rec(2, 'kept', { a: 2 })], currentIndex: 2 }));
    const { root, stop, shell } = await render(host);
    const keep = root.querySelector<HTMLInputElement>('input[aria-label="Preserve log"]')!;
    expect([keep.checked, keep.type, keep.closest('label')!.textContent!.trim()]).toEqual([false, 'checkbox', 'Preserve log']);
    keep.click();
    await settle();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { b: 0 })], currentIndex: 0 }));
    shell.navigate();
    await settle();
    await settle();
    const divider = root.querySelector('.store-divider')!;
    expect(divider.textContent!.trim()).toMatch(/^Page reloaded at \d\d:\d\d:\d\d$/);
    const opts = () => [...root.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(opts().map((o) => [o.querySelector('.store-label')!.textContent, o.title])).toEqual([
      ['@init', ''],
      ['kept', 'From before the reload'],
      ['gone', 'From before the reload'],
      ['@init', 'From before the reload'],
    ]);
    opts()[2].click();
    await settle();
    expect(root.querySelector('.store-state-not-kept')!.textContent).toBe('State not kept (page reloaded)');
    const jump = root.querySelector<HTMLButtonElement>('.store-jump')!;
    expect([jump.disabled, jump.getAttribute('aria-disabled'), jump.title]).toEqual([false, 'true', 'From before the reload']);
    expect(opts()[2].getAttribute('aria-label')).toContain('from before the reload');
    localStorage.removeItem('au-devtools.store-keep-on-reload');
    await stop(true);
  });

  it('Dropped state: More actions holds Export, Copy as test (disabled, with the title) and Import…', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 1 }), rec(1, 'gone', undefined, { prev: 0, stateDropped: true }), rec(2, 'next', { a: 2 }, { prev: 1 })], currentIndex: 2 }));
    const { root, stop } = await render(host);
    const toolbar = () => root.querySelector('.detail-bar')!;
    const more = () => toolbar().querySelector<HTMLElement>('more-menu button[aria-haspopup="menu"]')!;
    expect([...toolbar().querySelectorAll('.detail-actions > button')].map((b) => b.textContent!.trim())).toEqual([]);
    more().click();
    await settle();
    expect([...toolbar().querySelectorAll('[role="menuitem"]')].map((b) => b.textContent!.trim())).toEqual(['Export', 'Copy as test', 'Import…']);
    const button = () => root.querySelector<HTMLButtonElement>('.store-copy-test');
    expect([button()!.getAttribute('aria-disabled'), button()!.title]).toEqual(['true', 'The state before or after this action was not kept']);
    more().click();
    root.querySelectorAll<HTMLElement>('[role="option"]')[2].click();
    await settle();
    more().click();
    await settle();
    expect(button()).toBeNull();
    await stop(true);
  });

  it('writes a change as path, colon and value', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { n: 1, items: [] }), rec(1, 'add', { n: 2, items: ['item'] }, { prev: 0 })], currentIndex: 1 }));
    const { root, stop } = await render(host);
    const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();
    expect([...root.querySelectorAll('.store-change')].map(text)).toEqual(['~ n: 1 → 2', '+ items[0]: "item"']);
    await stop(true);
  });

  it('shows the budget text for a dropped state and the too-large note', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 1 }), rec(1, 'gone', undefined, { prev: 0, stateDropped: true }), rec(2, 'big', { a: 2 }, { prev: 1, tooLarge: true })], currentIndex: 2 }));
    const { root, stop } = await render(host);
    expect(root.querySelector('.store-changes-note')!.textContent).toBe('Too large to compare (over 1 MB).');
    root.querySelectorAll<HTMLElement>('[role="option"]')[1].click();
    await settle();
    expect(root.querySelector('.store-state-not-kept')!.textContent).toBe('State not kept: the Store tab keeps at most 8 MB of states and drops the oldest first.');
    await stop(true);
  });

  it('Refresh store state pulls the snapshot once and announces the action count', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [...snapshot().actions, rec(3, 'increment', { count: 3, todos: [] })], currentIndex: 3 }));
    const announce = spyOn(Announcer.prototype, 'announce');
    const { shell, stop } = await render(host);
    host.getStoreSnapshot.mockClear();
    announce.mockClear();
    const refresh = (shell as any).storeTab.statusRefresh;
    expect(refresh.things).toBe('store state');
    refresh.run();
    await settle();
    expect(host.getStoreSnapshot).toHaveBeenCalledTimes(1);
    expect(announce.mock.calls).toEqual([['3 actions']]);
    announce.mockRestore();
    await stop(true);
  });

  it('jumps from the button and keeps rows read only', async () => {
    const { root, host, stop } = await render();
    (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await settle();
    expect(root.querySelector('.property-editor, .property-value.editable')).toBeNull();
    const jump = [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Jump to state') as HTMLButtonElement;
    expect([jump.title, jump.hasAttribute('aria-disabled')]).toEqual(['Jump to state (Alt+Enter in the list)', false]);
    jump.click();
    await settle();
    expect(host.storeJumpTo.mock.calls).toEqual([['default', 1]]);
    await stop(true);
  });

  it('keeps Jump to state reachable without time travel, says why, and sends nothing', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ timeTravel: false }));
    const { root, stop } = await render(host);
    root.querySelectorAll<HTMLElement>('[role="option"]')[1].click();
    await settle();
    const jump = root.querySelector<HTMLButtonElement>('.store-jump')!;
    expect([jump.disabled, jump.getAttribute('aria-disabled'), jump.title]).toEqual([false, 'true', 'Time travel is off: this store does not keep past states.']);
    jump.click();
    await settle();
    expect(host.storeJumpTo.mock.calls).toEqual([]);
    await stop(true);
  });

  it('selects a row on click, double-click and Enter without changing the page', async () => {
    const { root, host, stop } = await render();
    const row = root.querySelectorAll<HTMLElement>('[role="option"]')[1];
    row.click();
    row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    row.dispatchEvent(key('Enter'));
    await settle();
    expect([row.getAttribute('aria-selected'), row.title, row.querySelector<HTMLElement>('.store-label')!.title]).toEqual(['true', '', 'increment']);
    expect(host.storeJumpTo.mock.calls.length).toBe(0);
    await stop(true);
  });

  const pressAltEnter = async (row: HTMLElement, init: KeyboardEventInit = {}) => {
    const event = key('Enter', { altKey: true, ...init });
    row.dispatchEvent(event);
    await settle();
    await settle();
    return event.defaultPrevented;
  };

  it('jumps to the state of the selected row with Alt+Enter, once while the key is held down', async () => {
    const { root, host, stop } = await render();
    document.body.appendChild(root);
    const row = root.querySelectorAll<HTMLElement>('[role="option"]')[1];
    row.focus();
    row.click();
    await settle();
    const used = await pressAltEnter(row);
    for (let i = 0; i < 3; i++) await pressAltEnter(row, { repeat: true });
    expect([used, host.storeJumpTo.mock.calls]).toEqual([true, [['default', 1]]]);
    expect([row.isConnected, document.activeElement === row, row.getAttribute('aria-selected')]).toEqual([true, true, 'true']);
    await stop(true);
  });

  it('does nothing with Alt+Enter on the current row, without time travel and on a row from before a reload', async () => {
    const { root, host, stop } = await render();
    await pressAltEnter(root.querySelectorAll<HTMLElement>('[role="option"]')[0]);
    expect(host.storeJumpTo.mock.calls.length).toBe(0);
    await stop(true);

    const off = makeHost();
    off.getStoreSnapshot.mockResolvedValue(snapshot({ timeTravel: false }));
    const without = await render(off);
    const row = without.root.querySelectorAll<HTMLElement>('[role="option"]')[1];
    row.click();
    await settle();
    await pressAltEnter(row);
    expect(off.storeJumpTo.mock.calls.length).toBe(0);
    await without.stop(true);

    localStorage.setItem('au-devtools.store-keep-on-reload', 'true');
    const kept = await render();
    kept.shell.navigate();
    await settle();
    await settle();
    const rows = kept.root.querySelectorAll<HTMLElement>('[role="option"]');
    rows[rows.length - 2].click();
    await settle();
    expect(kept.root.querySelector<HTMLElement>('.store-jump')!.title).toBe('From before the reload');
    await pressAltEnter(rows[rows.length - 2]);
    expect(kept.host.storeJumpTo.mock.calls.length).toBe(0);
    localStorage.removeItem('au-devtools.store-keep-on-reload');
    await kept.stop(true);
  });

  describe('Open file… in the import editor', () => {
    const HIDDEN_NOTE = 'Some values were hidden when this was saved. Replace [hidden] first.';
    const openImport = async (root: HTMLElement) => {
      root.querySelector<HTMLButtonElement>('.store-pane button[aria-label="More actions"]')?.click();
      await settle();
      [...root.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((item) => item.textContent!.trim() === 'Import…')!.click();
      await settle();
    };
    const box = (root: HTMLElement) => {
      const button = (name: string) => [...root.querySelectorAll<HTMLButtonElement>('#store-import button')].find((b) => b.textContent!.trim() === name)!;
      return { button, field: root.querySelector<HTMLTextAreaElement>('#store-import-input')!, text: () => root.querySelector('#store-import')!.textContent! };
    };
    const choose = async (root: HTMLElement, text: string, size?: number) => {
      const input = root.querySelector<HTMLInputElement>('#store-import input[type="file"]')!;
      const file = new File([text], 'default-state.json', { type: 'application/json' });
      if (size) Object.defineProperty(file, 'size', { value: size });
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change', { bubbles: true }));
      await file.text();
      await settle();
      await settle();
    };
    const type = async (field: HTMLTextAreaElement, text: string) => {
      field.value = text;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      await settle();
    };

    it('puts the text of the file into the field and sends nothing before Apply', async () => {
      const { root, host, stop } = await render();
      document.body.appendChild(root);
      await openImport(root);
      const { button, field } = box(root);
      const picker = root.querySelector<HTMLInputElement>('#store-import input[type="file"]')!;
      const opened = spyOn(picker, 'click').mockImplementation(() => undefined);
      button('Open file…').click();
      expect(opened).toHaveBeenCalledTimes(1);
      await choose(root, '{ "count": 5 }');
      expect([field.value, document.activeElement === field, host.storeImport.mock.calls.length]).toEqual(['{ "count": 5 }', true, 0]);
      button('Apply').click();
      await settle();
      expect(host.storeImport.mock.calls).toEqual([['default', '{ "count": 5 }']]);
      await stop(true);
    });

    it('turns Apply and Ctrl+Enter off while a value is [hidden], and says so', async () => {
      const { root, host, stop } = await render();
      await openImport(root);
      const { button, field, text } = box(root);
      expect([text().includes(HIDDEN_NOTE), button('Apply').hasAttribute('aria-disabled')]).toEqual([false, false]);
      await choose(root, '{ "auth": [{ "token": "[hidden]" }] }');
      expect([text().includes(HIDDEN_NOTE), button('Apply').getAttribute('aria-disabled'), button('Apply').title]).toEqual([true, 'true', HIDDEN_NOTE]);
      button('Apply').click();
      field.dispatchEvent(key('Enter', { ctrlKey: true }));
      await settle();
      expect([host.storeImport.mock.calls.length, !!root.querySelector('#store-import')]).toEqual([0, true]);
      await type(field, '{ "auth": [{ "token": "abc" }] }');
      expect([text().includes(HIDDEN_NOTE), button('Apply').hasAttribute('aria-disabled'), button('Apply').title]).toEqual([false, false, 'Apply (Ctrl+Enter)']);
      field.dispatchEvent(key('Enter', { ctrlKey: true }));
      await settle();
      expect(host.storeImport.mock.calls).toEqual([['default', '{ "auth": [{ "token": "abc" }] }']]);
      await stop(true);
    });

    it('takes only a whole value as hidden, not a key or a part of a text', async () => {
      const { root, stop } = await render();
      await openImport(root);
      const { button } = box(root);
      await choose(root, '{ "[hidden]": 1, "note": "was [hidden] once" }');
      expect(button('Apply').hasAttribute('aria-disabled')).toBe(false);
      await stop(true);
    });

    it('says at Apply that a file is no JSON, and at once that it is too large, keeping the text', async () => {
      const { root, host, stop } = await render();
      await openImport(root);
      const { button, field, text } = box(root);
      await choose(root, 'no json "[hidden]"');
      expect(root.querySelector('#store-import [role="alert"]') === null).toBe(true);
      button('Apply').click();
      await settle();
      expect(text()).toContain('Invalid JSON: ');
      await choose(root, '{}', 20_000_001);
      expect([field.value, text().includes('This file is larger than 20 MB.')]).toEqual(['no json "[hidden]"', true]);
      await choose(root, '{}');
      expect([field.value, root.querySelector('#store-import [role="alert"]') === null, host.storeImport.mock.calls.length]).toEqual(['{}', true, 0]);
      await stop(true);
    });
  });

  it('goes to the state of the focused action with Enter and back with Esc', async () => {
    const { root, stop } = await render();
    const row = root.querySelectorAll<HTMLElement>('[role="option"]')[1];
    row.click();
    await settle();
    expect(await enterAndLeave(row, root.querySelectorAll('.store-pane')[1])).toEqual([true, true]);
    await stop(true);
  });

  it('logs current and past state rows by store and record index, and a payload row as the copy it shows', async () => {
    const host = Object.assign(makeHost(), { logToConsole: mock(async (..._args: unknown[]): Promise<unknown> => ({ ok: true, found: true })), logCopy: mock(async (..._args: unknown[]): Promise<unknown> => ({ ok: true, found: true })) });
    const { root, stop } = await render(host);
    const logCount = async (name = 'count') => {
      root.querySelector<HTMLButtonElement>(`button[aria-label="More actions for ${name}"]`)!.click();
      await settle();
      [...root.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((item) => item.textContent!.trim() === 'Log to console')!.click();
      await settle();
    };
    await logCount();
    expect(host.logToConsole.mock.calls.at(-1)).toEqual([{ kind: 'store', name: 'default' }, ['count'], 'Store default › count']);

    (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await settle();
    await logCount();
    expect(host.logToConsole.mock.calls.at(-1)).toEqual([{ kind: 'store', name: 'default', index: 1 }, ['count'], 'Store default › count']);
    expect(host.logCopy).not.toHaveBeenCalled();
    await logCount('value');
    expect(host.logCopy.mock.calls).toEqual([[1, 'increment payload.value']]);
    expect(root.querySelector('button[aria-label="More actions for type"]')).toBeNull();
    await stop(true);
  });

  it('shows No store found without a split pane', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(none());
    const { root, stop } = await render(host);
    expect(root.textContent).toContain('No store found');
    expect(root.querySelector('split-pane')).toBeNull();
    await stop(true);
  });

  it('says only the initial state is there and disables Clear with only @init', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {})], currentIndex: 0 }));
    const { root, stop } = await render(host);
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(root.textContent).toContain('Only the initial state so far. Actions the app dispatches appear here.');
    expect(root.textContent).not.toContain('No actions yet');
    const clear = root.querySelector<HTMLButtonElement>('button[aria-label="Clear action log"]')!;
    expect([clear.disabled, clear.title]).toEqual([true, 'Nothing to clear (Ctrl+L)']);
    await stop(true);
  });

  it('labels the picker Store with two stores', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ stores: [{ name: 'default', source: 'state' }, { name: 'cart', source: 'state' }] }));
    const { root, stop } = await render(host);
    expect(root.querySelector('.store-picker')!.textContent!.trim().startsWith('Store')).toBe(true);
    expect(root.querySelector('.store-picker select')).not.toBeNull();
    await stop(true);
  });

  it('ignores Shift+R everywhere', async () => {
    const { host, stop } = await render();
    document.body.dispatchEvent(key('R', { shiftKey: true }));
    await settle();
    expect(host.storeReset).not.toHaveBeenCalled();
    await stop(true);
  });

  it('shows the time travel note and an alert for jump errors', async () => {
    const host = makeHost();
    host.storeJumpTo.mockResolvedValue({ error: 'x' });
    const { root, stop } = await render(host);
    (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await settle();
    root.querySelector<HTMLButtonElement>('.store-jump')!.click();
    await settle();
    await settle();
    const alert = root.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain('Could not jump to #1');
    expect(alert.querySelector('button')!.textContent).toContain('Retry');
    await stop(true);
  });
  it('switches stores from the picker and loads the chosen store', async () => {
    const host = makeHost();
    const stores = [{ name: 'default', source: 'state' as const }, { name: 'cart', source: 'state' as const }];
    host.getStoreSnapshot.mockImplementation(async (name?: string) =>
      name === 'cart' ? snapshot({ stores, store: 'cart', actions: [rec(0, '@init', { lines: 0 }, { store: 'cart' })], currentIndex: 0 }) : snapshot({ stores })
    );
    const { root, stop } = await render(host);
    const picker = root.querySelector('select')!;
    expect(picker.value).toBe('default');
    picker.value = 'cart';
    picker.dispatchEvent(new Event('change', { bubbles: true }));
    await settle();
    await settle();
    expect(host.getStoreSnapshot.mock.calls.at(-1)).toEqual(['cart']);
    expect(root.querySelector('[role="listbox"]')!.getAttribute('aria-label')).toBe('Actions for store cart');
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(1);
    expect(picker.value).toBe('cart');
    await stop(true);
  });

  it('opens the Dispatch editor, keeps tab shortcuts out of the field and dispatches', async () => {
    const { root, host, stop } = await render();
    const open = root.querySelector<HTMLButtonElement>('button[aria-label="Dispatch an action"]')!;
    expect(open.getAttribute('title')).toBe('Dispatch an action to the selected store');
    open.click();
    await settle();
    const field = root.querySelector<HTMLTextAreaElement>('#store-dispatch-input')!;
    expect(root.querySelector('label[for="store-dispatch-input"]')!.textContent).toBe('Action (JSON)');
    expect(field.value).toBe('{ "type": "" }');
    field.dispatchEvent(key('R', { shiftKey: true }));
    field.dispatchEvent(key('k', { ctrlKey: true }));
    await settle();
    expect(host.storeReset).not.toHaveBeenCalled();
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(3);
    field.value = '{ "type": "increment" }';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    field.dispatchEvent(key('Enter', { ctrlKey: true }));
    await settle();
    await settle();
    expect(host.storeDispatch.mock.calls).toEqual([['default', '{ "type": "increment" }', undefined]]);
    expect(root.querySelector('#store-dispatch')).toBeNull();
    await stop(true);
  });

  it('keeps focus on a clicked row, and Enter goes to its state', async () => {
    const { root, stop } = await render();
    const row = root.querySelectorAll<HTMLElement>('[role="option"]')[1];
    row.focus();
    row.click();
    await settle();
    expect(document.activeElement).toBe(row);
    expect(row.isConnected).toBe(true);
    expect(row.getAttribute('aria-selected')).toBe('true');
    row.dispatchEvent(key('Enter'));
    await settle();
    await settle();
    expect(document.activeElement === root.querySelectorAll('.store-pane')[1]).toBe(true);
    await stop(true);
  });
});

describe('StoreTab Show in Timeline', () => {
  const showButton = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.trim() === 'Show in Timeline') ?? null;

  it('opens the Timeline at the row of the selected action, with its moment for when there is none', async () => {
    const shell = Object.assign(makeShell(), { showTimelineRow: mock((_rowId: string, _t: number) => undefined), timelineTab: { hasRowNear: () => true } });
    const { root, stop } = await render(makeHost(), shell);
    (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await settle();
    const button = showButton(root)!;
    expect(button.getAttribute('aria-label')).toBe('Show in Timeline: increment');
    expect([button.disabled, button.title]).toEqual([false, 'Show this action in the Timeline, or the event nearest to it']);
    button.click();
    expect(shell.showTimelineRow.mock.calls as unknown[][]).toEqual([[`store:default:1:${rec(1, 'increment', undefined).t}`, rec(1, 'increment', undefined).t]]);
    await stop(true);
  });

  it('is not shown while the Timeline has no row near the action', async () => {
    const shell = Object.assign(makeShell(), { timelineTab: { hasRowNear: (t: number) => t === rec(1, 'increment', undefined).t } });
    const { root, stop } = await render(makeHost(), shell);
    expect(!!showButton(root)).toBe(false);
    (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await settle();
    expect(showButton(root)?.title).toBe('Show this action in the Timeline, or the event nearest to it');
    await stop(true);
    const without = await render();
    expect(!!showButton(without.root)).toBe(false);
    await without.stop(true);
  });

  it('is not shown for the initial state', async () => {
    const { root, stop } = await render(makeHost(), Object.assign(makeShell(), { timelineTab: { hasRowNear: () => true } }));
    (root.querySelectorAll('[role="option"]')[2] as HTMLElement).click();
    await settle();
    expect(showButton(root)).toBeNull();
    await stop(true);
  });
});

describe('StoreTab an action from the Timeline', () => {
  async function open() {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', {}), rec(1, 'increment', {}), rec(2, 'add', {})], currentIndex: 2 }));
    const rendered = await render(host);
    document.body.appendChild(rendered.root);
    const tab = (rendered.shell as unknown as { storeTab: StoreTab }).storeTab;
    return { ...rendered, tab, stop: rendered.stop };
  }

  it('selects the action, focuses its row and clears a filter that hides it', async () => {
    const { root, tab, stop } = await open();
    tab.filterText = 'zzz';
    await tab.showAction('default', 1, rec(1, 'increment', {}).t);
    await new Promise((resolve) => setTimeout(resolve));
    await settle();
    expect([tab.selectedIndex, tab.filterText]).toEqual([1, '']);
    expect(document.activeElement?.getAttribute('aria-selected')).toBe('true');
    expect(root.querySelector('[role="option"][aria-selected="true"] .store-label')!.textContent!.trim()).toBe('increment');
    await stop(true);
  });

  it('shows the store of the action first', async () => {
    const { tab, host, stop } = await open();
    host.getStoreSnapshot.mockClear();
    await tab.showAction('cart', 1, 0);
    expect((host.getStoreSnapshot.mock.calls as unknown[][])[0]).toEqual(['cart']);
    await stop(true);
  });

  it('says so when the log no longer has the action, and keeps the selection', async () => {
    const { tab, stop } = await open();
    const announcer = (tab as unknown as { announcer: Announcer }).announcer;
    const before = tab.selectedIndex;
    await tab.showAction('default', 99, 0);
    expect([announcer.message, tab.selectedIndex]).toEqual(['The Store log no longer has this action.', before]);
    announcer.announce('');
    // the app started again without a reload and counts from 1 again
    await tab.showAction('default', 1, rec(1, 'increment', {}).t - 1);
    expect([announcer.message, tab.selectedIndex]).toEqual(['The Store log no longer has this action.', before]);
    await stop(true);
  });
});

describe('StoreTab Dispatched from', () => {
  const APP = 'at StorePanel.addFromCode (http://localhost:4173/src/components/store-panel.ts:9:16)';
  const FRAMEWORK = 'at dispatch (http://localhost:4173/node_modules/.vite/deps/@aurelia_state.js:1:1)';
  const region = (root: Element) => root.querySelector('[role="region"][aria-label="Dispatched from"]');
  const note = (root: Element) => region(root)?.querySelector('.origin-note')?.textContent?.replace(/\s+/g, ' ').trim();

  async function renderWith(extra: Partial<StoreActionRecord>, recordOrigins = false) {
    const host = Object.assign(makeHost(), { openSourceSite: mock(async (_site: unknown) => ({ ok: true, message: 'Opened store-panel.ts:9 in Sources' })) });
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { count: 0 }), rec(1, 'increment', { count: 1 }, extra)], currentIndex: 1 }));
    const shell: any = Object.assign(makeShell(), { recordOrigins, openSettings: mock((_id: string) => undefined), timelineTab: { hasRowNear: () => false } });
    shell.applySetting = mock((key: string, value: unknown) => { if (key === 'recordOrigins') shell.recordOrigins = value; });
    const rendered = await render(host, shell);
    return Object.assign(rendered, { host, shell });
  }

  it('lists the stack after Payload with the app frame first, opening Sources on click', async () => {
    const { root, host, stop } = await renderWith({ stack: `${FRAMEWORK}\n${APP}` }, true);
    const sections = [...root.querySelectorAll('.store-detail [role="region"], [role="region"]')].map((s) => s.getAttribute('aria-label'));
    expect(sections.indexOf('Dispatched from')).toBe(sections.indexOf('Payload') + 1);
    const frames = [...region(root)!.querySelectorAll('ol.stack-trace li .stack-fn')].map((el) => el.textContent);
    expect(frames).toEqual(['StorePanel.addFromCode', 'dispatch']);
    region(root)!.querySelector<HTMLButtonElement>('ol.stack-trace button')!.click();
    await settle();
    expect(host.openSourceSite.mock.calls[0]).toEqual([{ url: 'http://localhost:4173/src/components/store-panel.ts', line: 9, column: 16 }]);
    await stop(true);
  });

  it('names a template binding or framework code when the stack has no app frame', async () => {
    const { root, stop } = await renderWith({ stack: `${FRAMEWORK}\n${FRAMEWORK}` }, true);
    const fold = region(root)!.querySelector<HTMLButtonElement>('ol.stack-trace button')!;
    expect([fold.textContent!.trim(), fold.title, region(root)!.querySelectorAll('ol.stack-trace .stack-fn').length]).toEqual(['a template binding or other framework code', '', 0]);
    fold.click();
    await settle();
    expect(region(root)!.querySelectorAll('ol.stack-trace .stack-fn').length).toBe(2);
    await stop(true);
  });

  it('Origin before the state tree: the origin section precedes Filter state', async () => {
    const { root, stop } = await renderWith({});
    const find = root.querySelector('.store-find')!;
    expect(region(root)!.compareDocumentPosition(find) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    await stop(true);
  });

  it('says the Store tab dispatched its own actions', async () => {
    const { root, stop } = await renderWith({ origin: 'store-tab' });
    expect(note(root)).toBe('Dispatched from the Store tab');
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
    expect(note(root)).toBe('Origin not recorded · Dispatch again to record it');
    await stop(true);
  });

  it('gives no reason for a missing stack while the setting is on', async () => {
    const { root, stop } = await renderWith({}, true);
    expect(note(root)).toBe('Origin not recorded');
    expect([region(root)!.querySelector('.section-header')!.getAttribute('aria-expanded'), region(root)!.querySelectorAll('.section-body').length]).toEqual(['false', 0]);
    await stop(true);
  });

  it('has no section for @init', async () => {
    const { root, stop } = await renderWith({});
    (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await settle();
    expect(region(root)).toBeNull();
    await stop(true);
  });
});

describe('StoreTab state editing', () => {
  const editableNames = (root: Element) =>
    [...root.querySelectorAll('.property-row')].filter((row) => row.querySelector('.property-value.editable')).map((row) => row.querySelector('.property-name')!.textContent);
  const menuItems = async (root: Element, name: string) => {
    root.querySelector<HTMLButtonElement>(`button[aria-label="More actions for ${name}"]`)!.click();
    await settle();
    const items = [...root.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent!.trim());
    root.querySelector<HTMLButtonElement>(`button[aria-label="More actions for ${name}"]`)!.click();
    await settle();
    return items;
  };
  const edited = () =>
    snapshot({
      actions: [...snapshot().actions, rec(3, '@edit', { count: 5, todos: [{ id: 1 }] }, { action: { type: '@edit', path: 'count', value: 5 }, prev: 2, changes: 1 })],
      currentIndex: 3,
    });

  it('offers edit on primitive values of the current row only, without add or delete', async () => {
    const { root, stop } = await render();
    expect(editableNames(root)).toEqual(['count']);
    expect(await menuItems(root, 'count')).toEqual(['Log to console', 'Edit value', 'Pin in log']);
    expect(await menuItems(root, 'todos')).toEqual(['Log to console', 'Pin in log']);
    root.querySelector<HTMLButtonElement>('button[aria-label="Toggle todos"]')!.click();
    await settle();
    root.querySelector<HTMLButtonElement>('button[aria-label="Toggle 0"]')!.click();
    await settle();
    expect(editableNames(root)).toEqual(['count', 'id']);
    expect(await menuItems(root, '0')).toEqual(['Log to console', 'Pin in log']);
    await stop(true);
  });

  it('keeps a past row read only and says to jump first', async () => {
    const { root, stop } = await render();
    (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    await settle();
    expect(editableNames(root)).toEqual([]);
    const titleOf = (name: string) =>
      [...root.querySelectorAll('.property-row')].find((row) => row.querySelector('.property-name')!.textContent === name)!.querySelector('.property-value')!.getAttribute('title');
    expect(titleOf('count')).toBe('1\nJump to this row to edit its state.');
    expect(titleOf('todos')).not.toContain('Jump to this row');
    await stop(true);
  });

  it('keeps every row read only without time travel or with a too large state', async () => {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ timeTravel: false }));
    const off = await render(host);
    expect(editableNames(off.root)).toEqual([]);
    expect(off.root.querySelector('.property-value')!.getAttribute('title')).not.toBe('Jump to this row to edit its state.');
    await off.stop(true);
    const big = makeHost();
    big.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { a: 1 }), rec(1, 'big', { count: 1 }, { prev: 0, tooLarge: true })], currentIndex: 1 }));
    const large = await render(big);
    expect(editableNames(large.root)).toEqual([]);
    await large.stop(true);
  });

  it('commits through storeEditState, selects the new @edit row and announces', async () => {
    const host = makeHost();
    const announce = spyOn(Announcer.prototype, 'announce');
    const { root, stop } = await render(host);
    host.getStoreSnapshot.mockResolvedValue(edited());
    root.querySelector<HTMLElement>('.property-value.editable')!.click();
    await settle();
    const input = root.querySelector<HTMLInputElement>('.property-editor')!;
    input.value = '5';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle();
    await settle();
    expect(host.storeEditState.mock.calls).toEqual([['default', ['count'], 5]]);
    const selected = root.querySelector('[role="option"][aria-selected="true"]')!;
    expect(selected.getAttribute('aria-current')).toBe('true');
    expect(selected.querySelector('.store-label')!.textContent).toBe('@edit count');
    expect(announce.mock.calls).toContainEqual(['Page state changed: count']);
    expect(root.querySelector('[aria-label="Payload"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Dispatched from"]')).toBeNull();
    const order = [...root.querySelectorAll('[aria-label="Changes"], [aria-label="Payload"], .store-pane property-list, .store-state-not-kept')].map((el) => el.getAttribute('aria-label') ?? 'state');
    expect(order.indexOf('Payload')).toBeLessThan(order.indexOf('state'));
    announce.mockRestore();
    await stop(true);
  });

  it('shows the hook error under the value', async () => {
    const host = makeHost();
    host.storeEditState.mockResolvedValue({ error: 'The value at count is no longer there' });
    const { root, stop } = await render(host);
    root.querySelector<HTMLElement>('.property-value.editable')!.click();
    await settle();
    const input = root.querySelector<HTMLInputElement>('.property-editor')!;
    input.value = '7';
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle();
    await settle();
    expect(root.querySelector('.property-error')!.textContent!.trim()).toBe('Could not set value: The value at count is no longer there');
    expect(host.getStoreSnapshot).toHaveBeenCalledTimes(1);
    await stop(true);
  });
});

describe('StoreTab cached lists', () => {
  const texts = (root: Element) => [...root.querySelectorAll('.store-label, .store-note')].map((n) => n.textContent!.trim());
  const marked = (root: Element) =>
    [...root.querySelectorAll('[role="option"]')].map((o) => `${o.querySelector('.store-index')!.textContent}${o.getAttribute('aria-selected') === 'true' ? 's' : ''}${o.getAttribute('aria-current') ? 'c' : ''}`);

  it('builds the log rows without watching the fields only the rows read', async () => {
    const { root, shell, stop } = await render();
    shell.push([rec(3, 'decrement', { count: 1 })]);
    await settle();
    expect(texts(root)[0]).toBe('decrement');
    const vm = (root.querySelector('.store-row') as HTMLElement & { $au?: unknown }) && (await import('aurelia')).CustomElement.for(root.querySelector('store-tab')!).viewModel as StoreTab;
    const watched = (r: object) => Object.keys((r as { $observers?: object }).$observers ?? {}).filter((key) => ['index', 't', 'changes'].includes(key));
    expect(vm.records.map(watched)).toEqual([[], [], [], []]);
    await stop(true);
  });

  it('updates the rows and marks for each input: pushed records, notes, a new list, filter, regex, current and selected', async () => {
    const { root, shell, stop } = await render();
    const vm = (await import('aurelia')).CustomElement.for(root.querySelector('store-tab')!).viewModel as StoreTab;
    expect(texts(root)).toEqual(['increment', 'increment', '@init']);
    expect(marked(root)).toEqual(['2sc', '1', '0']);
    shell.push([rec(3, 'decrement', { count: 1 })]);
    await settle();
    expect(texts(root)).toEqual(['decrement', 'increment', 'increment', '@init']);
    vm.notes.push({ before: 3, text: 'a note' });
    await settle();
    expect(texts(root)).toEqual(['decrement', 'a note', 'increment', 'increment', '@init']);
    vm.notes = [{ before: 3, text: 'other note' }];
    await settle();
    expect(texts(root)).toEqual(['decrement', 'other note', 'increment', 'increment', '@init']);
    vm.notes = [];
    await settle();
    expect(texts(root)).toEqual(['decrement', 'increment', 'increment', '@init']);
    vm.records = vm.records.slice(0, 3);
    await settle();
    expect(texts(root)).toEqual(['increment', 'increment', '@init']);
    vm.records = [vm.records[0], rec(1, 'reset', {}), rec(2, 'increment', {})];
    await settle();
    expect(texts(root)).toEqual(['increment', 'reset', '@init']);
    vm.filterText = 're.et';
    await settle();
    expect(texts(root)).toEqual([]);
    vm.regex = true;
    await settle();
    expect(texts(root)).toEqual(['reset']);
    vm.filterText = '';
    await settle();
    vm.currentIndex = 1;
    await settle();
    expect(marked(root)).toEqual(['2', '1c', '0']);
    vm.selectedIndex = 0;
    await settle();
    expect(marked(root)).toEqual(['2', '1c', '0s']);
    vm.records = [...vm.records, rec(5, 'later', {})];
    await settle();
    expect(root.querySelector('[role="option"]')!.getAttribute('aria-label')).toStartWith('#5 later, ');
    await stop(true);
  });

  it('updates the selected action for each input: selection, pushed records and a new list', async () => {
    const { root, stop } = await render();
    const vm = (await import('aurelia')).CustomElement.for(root.querySelector('store-tab')!).viewModel as StoreTab;
    const title = () => root.querySelector('.detail-name')!.textContent;
    vm.selectedIndex = 1;
    await settle();
    expect(title()).toBe('State after #1 increment');
    vm.selectedIndex = 7;
    await settle();
    expect(title()).toBe('Current state');
    vm.records.push(rec(7, 'seventh', {}));
    await settle();
    expect(title()).toBe('State after #7 seventh');
    vm.records = [...vm.records.slice(0, -1), rec(7, 'renamed', {})];
    await settle();
    expect(title()).toBe('State after #7 renamed');
    await stop(true);
  });
});

describe('StoreTab long action log', () => {
  const many = (count: number) => [rec(0, '@init', { count: 0 }), ...Array.from({ length: count - 1 }, (_, i) => rec(i + 1, i % 2 ? 'add' : 'increment', { count: i + 1 }))];
  const optionIndexes = (root: Element) => [...root.querySelectorAll('[role="option"]')].map((o) => Number(o.querySelector('.store-index')!.textContent));

  async function longLog(count: number, height = 400) {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: many(count), currentIndex: count - 1 }));
    const shell = Object.assign(makeShell(), { timelineBufferSize: 5000 });
    const fixture = await render(host, shell);
    const list = fixture.root.querySelector<HTMLElement>('.store-log')!;
    const scroll = { top: 0 };
    Object.defineProperty(list, 'scrollTop', { get: () => scroll.top, set: (v: number) => { scroll.top = Math.max(0, v); }, configurable: true });
    Object.defineProperty(list, 'clientHeight', { value: height, configurable: true });
    const scrollTo = async (top: number) => {
      list.scrollTop = top;
      list.dispatchEvent(new Event('scroll'));
      await settle();
    };
    await scrollTo(0);
    return Object.assign(fixture, { list, scrollTo });
  }

  it('renders all 299 rows of a short log without a spacer', async () => {
    const { root, stop } = await longLog(299);
    expect(root.querySelectorAll('[role="option"]')).toHaveLength(299);
    expect(root.querySelector('.store-spacer-rows')).toBeNull();
    await stop(true);
  });

  it('renders only the rows in view plus 20 above and below over a full-height spacer', async () => {
    const { root, scrollTo, stop } = await longLog(5000);
    expect(root.querySelectorAll('[role="option"]').length).toBeLessThanOrEqual(400 / 20 + 40);
    expect(optionIndexes(root)[0]).toBe(4999);
    const spacer = root.querySelector<HTMLElement>('.store-spacer-rows')!;
    expect([spacer.getAttribute('aria-hidden'), spacer.style.height]).toEqual(['true', `${5000 * 20}px`]);
    await scrollTo(1000 * 20);
    expect(optionIndexes(root)[0]).toBe(4999 - 980);
    expect(root.querySelector<HTMLElement>('.store-window')!.style.top).toBe(`${980 * 20}px`);
    const first = root.querySelector('[role="option"]')!;
    expect([first.getAttribute('aria-posinset'), first.getAttribute('aria-setsize')]).toEqual(['981', '5000']);
    await stop(true);
  });

  it('reaches unrendered rows with End and Home, selected and focused', async () => {
    const { root, list, host, stop } = await longLog(5000);
    const listbox = root.querySelector('[role="listbox"]')!;
    root.querySelector<HTMLElement>('[role="option"]')!.focus();
    listbox.dispatchEvent(key('End'));
    await settle();
    await settle();
    expect(list.scrollTop).toBe(5000 * 20 - 400);
    const last = root.querySelector('[role="option"][aria-selected="true"]')!;
    expect(last.querySelector('.store-index')!.textContent).toBe('0');
    expect(document.activeElement?.getAttribute('aria-label')).toBe(last.getAttribute('aria-label'));
    listbox.dispatchEvent(key('Enter'));
    await settle();
    expect([host.storeJumpTo.mock.calls.length, document.activeElement?.querySelector('.detail-name')?.textContent]).toEqual([0, 'State after #0 @init']);
    listbox.dispatchEvent(key('Home'));
    await settle();
    await settle();
    expect(list.scrollTop).toBe(0);
    expect(document.activeElement?.querySelector('.store-index')?.textContent).toBe('4999');
    await stop(true);
  });

  it('pages by the rows the list shows', async () => {
    const { root, list, stop } = await longLog(5000, 300);
    list.style.overflowY = 'auto';
    Object.defineProperty(list, 'scrollHeight', { value: 5000 * 20 });
    Object.defineProperty(root.querySelector('[role="option"]')!, 'offsetHeight', { value: 20 });
    const listbox = root.querySelector('[role="listbox"]')!;
    listbox.dispatchEvent(key('PageDown'));
    await settle();
    await settle();
    expect(root.querySelector('[role="option"][aria-selected="true"] .store-index')!.textContent).toBe(String(4999 - 15));
    await stop(true);
  });

  it('keeps the rows in view in place when actions arrive above them', async () => {
    const { root, list, shell, scrollTo, stop } = await longLog(5000);
    await scrollTo(2000 * 20);
    const before = optionIndexes(root)[25];
    shell.push([rec(5000, 'late', { count: 5000 }), rec(5001, 'later', { count: 5001 })]);
    await settle();
    await settle();
    expect(list.scrollTop).toBe(2002 * 20);
    list.dispatchEvent(new Event('scroll'));
    await settle();
    expect(optionIndexes(root)[25]).toBe(before);
    await stop(true);
  });

  it('windows a filtered list the same way and gives notes the row height', async () => {
    const { root, scrollTo, stop } = await longLog(5000);
    const filter = root.querySelector<HTMLInputElement>('input[aria-label="Filter actions"]')!;
    filter.value = 'increment';
    filter.dispatchEvent(new Event('input'));
    await settle();
    expect(root.querySelector<HTMLElement>('.store-spacer-rows')!.style.height).toBe(`${2500 * 20}px`);
    await scrollTo(1000 * 20);
    expect(root.querySelectorAll('[role="option"]').length).toBeLessThanOrEqual(400 / 20 + 40);
    expect(root.querySelector('.store-log')!.classList.contains('virtual')).toBe(true);
    await stop(true);
  });
});

describe('StoreTab pinned path', () => {
  const PINS = 'au-devtools.store-pin.http://localhost:4175';
  beforeEach(() => localStorage.removeItem(PINS));
  afterEach(() => localStorage.removeItem(PINS));

  const pinned = (root: Element) => [...root.querySelectorAll('[role="option"]')].map((row) => row.querySelector('.store-pinned')?.textContent?.trim() ?? '');
  const chooseItem = async (root: Element, name: string, item: string) => {
    root.querySelector<HTMLButtonElement>(`button[aria-label="More actions for ${name}"]`)!.click();
    await settle();
    const entry = root.querySelector<HTMLButtonElement>(`[role="menuitem"][aria-label="${item}"]`)!;
    const { title } = entry;
    entry.click();
    await settle();
    return title;
  };

  it('Row action and chip: Pin in log pins the row path, stores it per site and store, and Unpin clears it', async () => {
    const host = makeHost();
    const { root, stop } = await render(host);
    expect(!!root.querySelector('.store-pin-chip')).toBe(false);
    host.getStoreSnapshot.mockResolvedValue(snapshot({ pin: ['count'] }));
    expect(await chooseItem(root, 'count', 'Pin in log: count')).toBe('Shows this value after each action, as a column in the log');
    expect(host.storePin.mock.calls.at(-1)).toEqual(['default', ['count']]);
    expect(JSON.parse(localStorage.getItem(PINS)!)).toEqual({ default: ['count'] });
    expect(root.querySelector('.store-pin-chip .store-pin-path')!.textContent!.trim()).toBe('count');
    const unpin = root.querySelector<HTMLButtonElement>('.store-pin-chip button')!;
    expect(unpin.getAttribute('aria-label')).toBe('Unpin count');
    expect([unpin.getAttribute('data-icon'), unpin.textContent]).toEqual(['close', '']);
    expect(root.querySelector('.store-pin-chip')!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Pinned count');
    host.getStoreSnapshot.mockResolvedValue(snapshot());
    unpin.click();
    await settle();
    await settle();
    expect(host.storePin.mock.calls.at(-1)).toEqual(['default', null]);
    expect(JSON.parse(localStorage.getItem(PINS)!)).toEqual({});
    expect(!!root.querySelector('.store-pin-chip')).toBe(false);
    await stop(true);
  });

  it('labels Pin in log with the nested path', async () => {
    const { root, host, stop } = await render();
    root.querySelector<HTMLButtonElement>('button[aria-label="Toggle todos"]')!.click();
    await settle();
    await chooseItem(root, '0', 'Pin in log: todos[0]');
    expect(host.storePin.mock.calls.at(-1)).toEqual(['default', ['todos', 0]]);
    await stop(true);
  });

  it('Row value: shows the pinned value, – and not kept on the log rows, with the value as tooltip', async () => {
    const host = makeHost();
    localStorage.setItem(PINS, JSON.stringify({ default: ['filter'] }));
    host.getStoreSnapshot.mockResolvedValue(
      snapshot({
        pin: ['filter'],
        actions: [rec(0, '@init', { filter: 'all' }, { pinned: '"all"' }), rec(1, 'drop', undefined, { stateDropped: true, pinned: null }), rec(2, 'clear', {}, { pinned: '–' })],
      })
    );
    const { root, stop } = await render(host);
    expect(pinned(root)).toEqual(['–', 'not kept', '"all"']);
    expect(root.querySelector('[role="option"] .store-pinned')!.getAttribute('title')).toBe('–');
    expect(root.querySelectorAll('[role="option"]')[2].getAttribute('aria-label')).toContain('filter "all"');
    expect(host.storePin).not.toHaveBeenCalled();
    await stop(true);
  });

  it('Column header: names the pinned path in the column header row, and has no such column without a pin', async () => {
    const host = makeHost();
    localStorage.setItem(PINS, JSON.stringify({ default: ['filter'] }));
    host.getStoreSnapshot.mockResolvedValue(snapshot({ pin: ['filter'], actions: [rec(0, '@init', { filter: 'all' }, { pinned: '"all"' })] }));
    const { root, stop } = await render(host);
    const header = root.querySelector('.store-columns .store-col-pinned')!;
    expect(header.textContent!.trim()).toBe('filter');
    expect(header.getAttribute('title')).toBe('Value of filter after each action');
    await stop(true);
    const plain = await render();
    expect(plain.root.querySelector('.store-columns')).not.toBeNull();
    expect(plain.root.querySelector('.store-col-pinned')).toBeNull();
    await plain.stop(true);
  });

  it('restores the stored pin of this site and store when the page has none', async () => {
    const host = makeHost();
    localStorage.setItem(PINS, JSON.stringify({ default: ['count'], other: ['x'] }));
    host.storePin.mockImplementation(async () => {
      host.getStoreSnapshot.mockResolvedValue(snapshot({ pin: ['count'] }));
      return { ok: true };
    });
    const { root, stop } = await render(host);
    await settle();
    expect(host.storePin.mock.calls).toEqual([['default', ['count']]]);
    expect(root.querySelector('.store-pin-chip .store-pin-path')!.textContent!.trim()).toBe('count');
    await stop(true);
  });

  it('leaves the page pin alone when the page address cannot be read', async () => {
    const host = makeHost();
    host.getPageUrl.mockResolvedValue('');
    host.getStoreSnapshot.mockResolvedValue(snapshot({ pin: ['count'] }));
    const { stop } = await render(host);
    await settle();
    expect(host.storePin).not.toHaveBeenCalled();
    await stop(true);
  });
});

describe('StoreTab columns', () => {
  beforeEach(() => localStorage.clear());

  it('has a header with #, Action, Changes and Time, resizes without re-rendering rows and hides Changes', async () => {
    const { root, stop } = await render();
    document.body.appendChild(root);
    await checkColumns(root, {
      table: 'store', header: '.store-columns', container: '.store-pane', rows: '.store-row[role="option"]',
      labels: ['#', 'Action', 'Changes', 'Time'], handles: ['#', 'Changes', 'Time'], main: 'Action', hide: 'Changes', hideId: 'changes',
    }, settle);
    expect(root.querySelector('.store-log')!.contains(root.querySelector('.store-columns'))).toBe(false);
    await stop(true);
  });

  it('keeps a Changes cell in every row so the columns line up', async () => {
    const { root, stop } = await render();
    const rows = [...root.querySelectorAll('.store-row[role="option"]')];
    expect(rows.map((row) => row.querySelectorAll('.store-changes').length)).toEqual(rows.map(() => 1));
    await stop(true);
  });
});

describe('StoreTab Caused by', () => {
  const causeLine = (root: Element) => root.querySelector('.cause-line');

  async function renderWith(extra: Partial<StoreActionRecord>) {
    const host = makeHost();
    host.getStoreSnapshot.mockResolvedValue(snapshot({ actions: [rec(0, '@init', { count: 0 }), rec(1, 'increment', { count: 1 }, extra)], currentIndex: 1 }));
    const shell = Object.assign(makeShell(), { showTimelineRow: mock((_rowId: string, _t: number) => undefined) });
    return Object.assign(await render(host, shell), { shell, host });
  }

  it('links the cause to its Timeline row', async () => {
    const { root, shell, stop } = await renderWith({ cause: { rowId: 'tl-7', label: 'click button.add', parent: 'click li' } });
    expect(causeLine(root)!.textContent!.replace(/\s+/g, ' ').trim()).toBe('Caused by click button.add ← click li');
    expect(causeLine(root)!.closest('section')!.getAttribute('aria-label')).toBe('Dispatched from');
    causeLine(root)!.querySelector<HTMLButtonElement>('button.link-btn')!.click();
    expect(shell.showTimelineRow.mock.calls as unknown[][]).toEqual([['tl-7', rec(1, 'increment', undefined).t, 0]]);
    await stop(true);
  });

  it('names the event, the action and the component without a recording, instead of both sentences', async () => {
    const framework = '    at dispatch (http://localhost:4173/node_modules/@aurelia/state/dist/index.mjs:2:3)';
    const cause = { label: 'click button.remove', event: "click → {'type':'removeLine'}", componentId: 'aui-9', componentName: 'basket' };
    const { root, shell, stop } = await renderWith({ stack: `${framework}\n${framework}`, cause });
    const line = causeLine(root)!;
    expect([line.textContent!.replace(/\s+/g, ' ').trim(), line.getAttribute('title')]).toEqual(['click → dispatch removeLine in basket', 'click button.remove']);
    const section = line.closest('section')!.textContent!;
    expect([section.includes('framework code'), section.includes('Record the Timeline'), line.closest('section')!.querySelectorAll('ol.stack-trace').length]).toEqual([false, false, 0]);
    const buttons = [...line.querySelectorAll('button')];
    expect(buttons.map((button) => [button.textContent, button.title])).toEqual([['basket', 'Select basket in Components']]);
    buttons[0].click();
    expect(shell.selectComponent.mock.calls as unknown[][]).toEqual([['aui-9']]);
    await stop(true);
  });

  it('keeps the frames next to the event when one of them is yours', async () => {
    const stack = 'at dispatch (http://localhost:4173/node_modules/@aurelia/state/dist/index.mjs:2:3)\nat StorePanel.add (http://localhost:4173/src/store-panel.ts:9:16)';
    const { root, stop } = await renderWith({ stack, cause: { label: 'click button.add', event: 'click → add()', componentId: 'aui-9', componentName: 'store-panel' } });
    await settle();
    expect([...causeLine(root)!.closest('section')!.querySelectorAll('.stack-fn')].map((el) => el.textContent)).toEqual(['StorePanel.add', 'dispatch']);
    await stop(true);
  });

  it('selects the component in the frame the panel reads', async () => {
    const { root, host, shell, stop } = await renderWith({ cause: { label: 'click button.go', event: 'click → apply()', componentId: 'aui-7', componentName: 'voucher-box' } });
    Object.assign(host, { frameURL: 'http://localhost:4174/' });
    causeLine(root)!.querySelector('button')!.click();
    expect(shell.selectComponent.mock.calls as unknown[][]).toEqual([['aui-7@http://localhost:4174/']]);
    await stop(true);
  });

  it('links nothing in the page before a reload', async () => {
    const { root, shell, stop } = await renderWith({ cause: { label: 'click button.go', event: 'click → apply()', componentId: 'aui-7', componentName: 'voucher-box', parent: 'publish saved' } });
    const names = () => [...causeLine(root)!.querySelectorAll('button')].map((button) => button.getAttribute('aria-label') ?? button.textContent);
    expect([causeLine(root)!.textContent!.replace(/\s+/g, ' ').trim(), names()]).toEqual(['click → voucher-box.apply() ← publish saved', ['voucher-box', 'Open apply() of voucher-box in Sources', 'Open apply() of voucher-box in editor']]);
    const tab = (shell as unknown as { storeTab: StoreTab }).storeTab;
    tab.keepOnReload = true;
    shell.navigate();
    tab.select(1, 0);
    await settle();
    expect(names()).toEqual([]);
    await stop(true);
  });

  it('names the page of an action kept from before a reload', async () => {
    const { shell, stop } = await renderWith({ cause: { rowId: 'tl-7', label: 'click button.add' } });
    const tab = (shell as unknown as { storeTab: StoreTab }).storeTab;
    tab.keepOnReload = true;
    shell.navigate();
    tab.select(1, 0);
    tab.showCause();
    expect(shell.showTimelineRow.mock.calls as unknown[][]).toEqual([['tl-7', rec(1, 'increment', undefined).t, 1]]);
    await stop(true);
  });

  it('has no line without a cause', async () => {
    const { root, stop } = await renderWith({});
    expect(causeLine(root)).toBeNull();
    await stop(true);
  });
});
