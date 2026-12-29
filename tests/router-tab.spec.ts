import { describe, it, expect, beforeEach, afterEach, mock, jest, spyOn } from 'bun:test';
import { readFileSync } from 'node:fs';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { RouterTab, LOADING_DELAY_MS, REFRESH_COALESCE_MS, LOAD_START_TIMEOUT_MS } from '@/panel/tabs/router-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { HighlightSource } from '@/sidebar/components/highlight-source';
import { IHighlightService } from '@/sidebar/highlight-service';
import { PropertyList } from '@/sidebar/components/property-list';
import { SplitPane } from '@/sidebar/components/split-pane';
import { TabBar } from '@/sidebar/components/tab-bar';
import { TreeView } from '@/sidebar/components/tree-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { HookEvent, RouteHookInfo, RouteNodeInfo, RouterNavigationEvent, RouterSnapshot } from '@/shared/types';
import { TYPING_PAUSE_MS } from '@/sidebar/typing-pause';
import { InspectorView } from '@/sidebar/components/inspector-view';
import { checkColumns, controlNames, defineElement, stubDebugHost, typeAndPress, enterAndLeave, useButtonKeys } from './helpers';
import { IEditorOpener, type EditorOpener } from '@/sidebar/editor-opener';

useButtonKeys();

const DEFAULT_CONFIG = { viewport: 'default', transitionPlan: 'replace', caseSensitive: false, nav: true };

const node = (path: string, extra: Partial<RouteNodeInfo> = {}): RouteNodeInfo => ({
  id: `//${path}`,
  path,
  finalPath: '',
  component: null,
  params: {},
  queryParams: {},
  data: {},
  title: null,
  active: false,
  children: [],
  config: { ...DEFAULT_CONFIG },
  lazy: false,
  hooks: [],
  ...extra,
});

function snapshot(on: 'users' | 'about' | 'none' = 'users', extra: Partial<RouterSnapshot> = {}): RouterSnapshot {
  const users = node('users/:id', { component: 'user-detail', title: 'User', data: { section: 'users' } });
  const about = node('about', { component: 'about-page', title: 'About' });
  const home = node('', { id: '//', component: 'home-page', title: 'Home' });
  if (on === 'users') Object.assign(users, { active: true, componentId: 'aui-17', finalPath: 'users/2', params: { id: '2' }, queryParams: { tab: 'posts' } });
  if (on === 'about') Object.assign(about, { active: true, componentId: 'aui-18', finalPath: 'about' });
  const children = on === 'users' ? [users, home, about] : on === 'about' ? [about, home, users] : [home, about, users];
  const path = on === 'users' ? 'users/2' : on === 'about' ? 'about' : '';
  return {
    status: 'ok',
    current: { path, url: `/${path}`, title: 'Fixture' },
    tree: { id: '/', path: '', finalPath: '', component: 'app', componentId: 'aui-1', params: {}, queryParams: {}, data: {}, title: null, active: true, children, config: { ...DEFAULT_CONFIG }, lazy: false, hooks: [] },
    isNavigating: false,
    ...extra,
  };
}

const status = (value: 'no-router' | 'unsupported'): RouterSnapshot => ({ status: value, current: null, tree: null, isNavigating: false });

let seq = 0;
const nav = (kind: string, id: number | null, t: number, extra: Partial<RouterNavigationEvent> = {}): HookEvent<RouterNavigationEvent> => ({
  kind: 'navigation',
  seq: ++seq,
  t,
  payload: { channel: `au:router:navigation-${kind}`, id, instructions: 'users/2', trigger: kind === 'start' ? 'api' : null, ...extra },
});

function makeHost() {
  return {
    getRouterSnapshot: mock(async (): Promise<unknown> => snapshot()),
    routerLoad: mock(async (_path: string): Promise<unknown> => true),
    highlight: mock(async () => true),
    getPageUrl: mock(async () => 'http://localhost:4193/'),
    testRoute: async (_path: string): Promise<unknown> => ({ route: null, params: {}, query: {} }),
    listsEveryGuard: mock(async (_routeIds: string[]) => true),
  };
}

function makeShell() {
  let listener: ((events: HookEvent<RouterNavigationEvent>[]) => void) | null = null;
  return {
    timelineBufferSize: 500,
    status: { version: 2 },
    onNavigationEvents: mock((fn: (events: HookEvent<RouterNavigationEvent>[]) => void) => {
      listener = fn;
      return mock();
    }),
    push: (...events: HookEvent<RouterNavigationEvent>[]) => listener?.(events),
    selectComponent: mock(),
    pageListener: null as (() => void) | null,
    onPageNavigated(fn: () => void) {
      this.pageListener = fn;
      return mock();
    },
  };
}

async function flush() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
}

const setVisible = (visible: boolean) => window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible } }));

describe('RouterTab view model', () => {
  let tab: RouterTab;
  let host: ReturnType<typeof makeHost>;
  let shell: ReturnType<typeof makeShell>;
  let announcer: Announcer;

  beforeEach(() => {
    jest.useFakeTimers();
    seq = 0;
    host = makeHost();
    shell = makeShell();
    announcer = new Announcer();
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer))
      .get(RouterTab);
    tab.activate(shell);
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

  it('reports the no-router and unsupported states', async () => {
    host.getRouterSnapshot.mockResolvedValue(status('no-router'));
    await start();
    expect(tab.noticeTitle).toBe('No router registered');
    expect(tab.isReady).toBe(false);
    host.getRouterSnapshot.mockResolvedValue(status('unsupported'));
    await tab.refresh();
    expect(tab.noticeTitle).toBe('This router is not supported');
    expect(tab.noticeText).toBe('The Router tab reads @aurelia/router. Components, Timeline and the other tabs work as usual.');
  });

  it('shows "Loading routes…" only after 300 ms of a pending first load', () => {
    host.getRouterSnapshot.mockReturnValue(new Promise(() => {}));
    tab.attaching();
    jest.advanceTimersByTime(LOADING_DELAY_MS - 1);
    expect(tab.loadingShown).toBe(false);
    jest.advanceTimersByTime(1);
    expect(tab.loadingShown).toBe(true);
  });

  it('leaves out a path, finalPath and title that repeat the header', async () => {
    const about = node('about', { component: 'about-page', title: 'about', active: true, finalPath: 'about' });
    host.getRouterSnapshot.mockResolvedValue({ ...snapshot('none'), tree: { ...snapshot('none').tree!, children: [about] } });
    await start();
    tab.select('//about');
    expect(tab.routeFacts.map((f) => f.term)).toEqual(['Component']);
    tab.select('//users/:id');
    host.getRouterSnapshot.mockResolvedValue(snapshot('users'));
    await tab.refresh();
    tab.select('//users/:id');
    expect(tab.routeFacts.map((f) => f.term)).toEqual(['Final path', 'Component', 'Title']);
  });

  it('selects the deepest active route and maps the tree', async () => {
    await start();
    expect(tab.selectedId).toBe('//users/:id');
    expect(tab.items[0].label).toBe('(root)');
    const users = tab.items[0].children[0];
    expect(users).toMatchObject({ label: 'users/:id', current: 'location', describedBy: 'route-active-desc', highlightId: 'aui-17' });
    expect(users.badges).toEqual([{ text: 'user-detail', word: 'user-detail', className: 'route-component' }]);
    expect(tab.items[0].current).toBeUndefined();
    const home = tab.items[0].children[1];
    expect(home).toMatchObject({ label: '(default)', current: undefined, describedBy: undefined, highlightId: null });
  });

  it('follows the active route on navigation until the user picks one', async () => {
    await start();
    host.getRouterSnapshot.mockResolvedValue(snapshot('about'));
    shell.push(nav('end', 2, 10));
    jest.advanceTimersByTime(REFRESH_COALESCE_MS);
    await flush();
    expect(tab.selectedId).toBe('//about');
    expect(tab.isStale).toBe(false);
  });

  it('keeps a manual selection that is no longer active as stale', async () => {
    await start();
    tab.select('//users/:id');
    host.getRouterSnapshot.mockResolvedValue(snapshot('about'));
    await tab.refresh();
    expect(tab.selectedId).toBe('//users/:id');
    expect(tab.isStale).toBe(true);
    expect(tab.selected!.params).toEqual({ id: '2' });
    tab.selectCurrentRoute();
    expect(tab.selectedId).toBe('//about');
    expect(tab.isStale).toBe(false);
  });

  /** Types a text into Navigate and waits for the answer of the check */
  const type = async (text: string) => {
    tab.navigateValue = text;
    tab.onNavigateInput();
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    await flush();
  };

  it('releases each start time when its navigation ends or fails', async () => {
    await start();
    for (let id = 1; id <= 50; id++) shell.push(nav('start', id, id * 100), nav(id % 10 ? 'end' : 'error', id, id * 100 + 20));
    expect((tab as unknown as { starts: Map<number, number> }).starts.size).toBe(0);
    expect(tab.history).toHaveLength(50);
    expect(tab.history.filter((h) => h.kind === 'end').every((h) => h.extra === '20 ms · by link or code')).toBe(true);
  });

  it('keeps one history row per navigation, updated in place when it ends', async () => {
    await start();
    expect(tab.historyEmpty).toBe(true);
    expect(tab.subTabs[1].label).toBe('History');
    shell.push(nav('start', 7, 1000), nav('end', 7, 1070));
    shell.push(nav('start', 8, 1100, { instructions: 'admin' }), nav('cancel', 8, 1110, { instructions: 'admin' }));
    shell.push(nav('start', 9, 1200, { instructions: 'nope' }), nav('error', 9, 1210, { instructions: 'nope', error: 'no route' }));
    expect(tab.history.map((h) => [h.kind, h.instructions, h.extra])).toEqual([
      ['error', 'nope', 'failed: no route'],
      ['cancel', 'admin', 'cancelled'],
      ['end', 'users/2', '70 ms · by link or code'],
    ]);
    expect([tab.history[1].isCancel, tab.history[0].isError]).toEqual([true, true]);
    expect(tab.subTabs[1].label).toBe('History');
    tab.clearHistory();
    expect(tab.history).toEqual([]);
  });

  it('says in Details why a navigation was cancelled', async () => {
    await start();
    shell.push(nav('start', 1, 0), nav('cancel', 1, 1, { reason: 'guardsResult is false' }));
    shell.push(nav('start', 2, 2), nav('cancel', 2, 3, { reason: "guardsResult is [VPI(c:'about')]" }));
    shell.push(nav('start', 3, 4), nav('cancel', 3, 5, { reason: 'guardsResult is true' }));
    expect(tab.history.map((h) => h.extra)).toEqual(['cancelled: no route matches', 'redirected to about by a guard', 'cancelled: canLoad or canUnload returned false']);
  });

  it('keeps the rows of two pages apart, whose events and navigations both count again from 1', async () => {
    await start();
    shell.push(nav('start', 1, 0), nav('end', 1, 5), nav('start', 2, 10));
    void tab.selectHistory(tab.history[1]);
    shell.pageListener!();
    seq = 0;
    shell.push(nav('end', 2, 900), nav('start', 1, 1000), nav('end', 1, 1005));
    expect(new Set(tab.history.map((h) => h.key)).size).toBe(4);
    expect(tab.history.map((h) => [h.kind, h.extra])).toEqual([['end', '5 ms · by link or code'], ['end', ''], ['start', 'Navigating…'], ['end', '5 ms · by link or code']]);
    expect(tab.history.findIndex((h) => h.key === tab.historyKey)).toBe(3);
  });

  it('keeps one row for a failure when the old route comes back, and forgets the error when the id starts again after a reload', async () => {
    await start();
    shell.push(nav('start', 4, 0), nav('error', 4, 1, { error: 'boom' }), nav('cancel', 4, 2, { reason: 'guardsResult is true' }));
    expect(tab.history.map((h) => h.extra)).toEqual(['failed: boom']);
    tab.clearHistory();
    shell.push(nav('start', 4, 3), nav('cancel', 4, 4, { reason: 'guardsResult is true' }));
    expect(tab.history.map((h) => h.extra)).toEqual(['cancelled: no route matches']);
  });

  it('reads Navigating… while a navigation runs and keeps its row key when it ends', async () => {
    await start();
    shell.push(nav('start', 4, 1000));
    expect(tab.history.map((h) => h.extra)).toEqual(['Navigating…']);
    const key = tab.history[0].key;
    shell.push(nav('end', 4, 1008));
    expect(tab.history.map((h) => [h.key, h.extra])).toEqual([[key, '8 ms · by link or code']]);
  });

  it('adds an end without its start as its own row', async () => {
    await start();
    shell.push(nav('end', 4, 1008, { trigger: 'popstate' }));
    expect(tab.history.map((h) => h.extra)).toEqual(['by back or forward']);
  });

  it('forgets the selection, the Navigate field and the history when the page moves to another origin', async () => {
    await start();
    tab.select('//users/:id');
    tab.navigateValue = '/users/2';
    shell.push(nav('start', 7, 1000), nav('end', 7, 1070));
    shell.pageListener!();
    await flush();
    expect([tab.selectedId, tab.navigateValue, tab.history.length]).toEqual(['//users/:id', '/users/2', 1]);
    host.getPageUrl.mockResolvedValueOnce('');
    host.getPageUrl.mockResolvedValue('http://localhost:4178/');
    host.getRouterSnapshot.mockResolvedValue(snapshot('about'));
    shell.pageListener!();
    await flush();
    expect(tab.navigateValue).toBe('/users/2');
    jest.advanceTimersByTime(200);
    await flush();
    expect([tab.selectedId, tab.navigateValue, tab.history.length, tab.result]).toEqual(['//about', '', 0, null]);
  });

  it('keeps the newest snapshot when an older read answers last', async () => {
    await start();
    let answerOld: (value: unknown) => void = () => {};
    host.getRouterSnapshot.mockImplementationOnce(() => new Promise((resolve) => (answerOld = resolve)));
    const old = tab.refresh();
    host.getRouterSnapshot.mockResolvedValueOnce(snapshot('about'));
    await tab.refresh();
    answerOld(status('no-router'));
    await old;
    expect([tab.isReady, tab.selectedId]).toEqual([true, '//about']);
  });

  it('announces Routes reloaded once, for the read that overtook an older one', async () => {
    await start();
    const announce = spyOn(Announcer.prototype, 'announce');
    let answerOld: (value: unknown) => void = () => {};
    host.getRouterSnapshot.mockImplementationOnce(() => new Promise((resolve) => (answerOld = resolve)));
    const old = tab.refreshRoutes();
    host.getRouterSnapshot.mockResolvedValueOnce(snapshot('about'));
    await tab.refreshRoutes();
    expect(announce.mock.calls).toEqual([['Routes reloaded']]);
    answerOld(snapshot('users'));
    await old;
    expect(announce.mock.calls).toEqual([['Routes reloaded']]);
    announce.mockRestore();
  });

  it('announces nothing when Refresh routes runs on a hidden tab', async () => {
    await start();
    const announce = spyOn(Announcer.prototype, 'announce');
    setVisible(false);
    await tab.refreshRoutes();
    expect(announce).not.toHaveBeenCalled();
    announce.mockRestore();
  });

  it('shows a page load with its redirect and no navigation id', async () => {
    await start();
    shell.push({ kind: 'navigation', seq: ++seq, t: 500, payload: { channel: 'page-load', id: null, instructions: '/users/1', trigger: 'page load', redirectedFrom: '/old-users' } });
    shell.push({ kind: 'navigation', seq: ++seq, t: 600, payload: { channel: 'page-load', id: null, instructions: '/about', trigger: 'page load' } });
    expect(tab.history.map(({ kind, instructions, extra }) => ({ kind, instructions, extra }))).toEqual([
      { kind: 'page load', instructions: '/about', extra: 'Page loaded' },
      { kind: 'page load', instructions: '/users/1', extra: 'Page loaded · redirected from /old-users' },
    ]);
  });

  it('adds the redirect to an in-app navigation end', async () => {
    await start();
    shell.push(nav('start', 7, 1000, { instructions: 'old-users' }), nav('end', 7, 1040, { instructions: 'users/1', redirectedFrom: '/old-users' }));
    expect(tab.history).toHaveLength(1);
    expect(tab.history[0]).toMatchObject({ instructions: 'users/1', extra: '40 ms · redirected from /old-users · by link or code' });
  });

  it('re-pulls once per 100 ms on end, cancel and error, not on start', async () => {
    await start();
    expect(host.getRouterSnapshot).toHaveBeenCalledTimes(1);
    shell.push(nav('start', 2, 0));
    jest.advanceTimersByTime(REFRESH_COALESCE_MS);
    expect(host.getRouterSnapshot).toHaveBeenCalledTimes(1);
    shell.push(nav('end', 2, 1), nav('cancel', 3, 2));
    shell.push(nav('error', 4, 3));
    jest.advanceTimersByTime(REFRESH_COALESCE_MS - 1);
    expect(host.getRouterSnapshot).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(host.getRouterSnapshot).toHaveBeenCalledTimes(2);
  });

  it('does not pull while the panel is hidden and pulls again when shown', async () => {
    await start();
    setVisible(false);
    shell.push(nav('end', 2, 1));
    jest.advanceTimersByTime(REFRESH_COALESCE_MS);
    await tab.refresh();
    expect(host.getRouterSnapshot).toHaveBeenCalledTimes(1);
    setVisible(true);
    await flush();
    expect(host.getRouterSnapshot).toHaveBeenCalledTimes(2);
  });

  it('shows the error with Retry and keeps the last good header', async () => {
    await start();
    host.getRouterSnapshot.mockResolvedValueOnce({ error: 'boom' });
    await tab.refresh();
    expect(tab.error).toBe('boom');
    expect(tab.current!.path).toBe('users/2');
    await tab.refresh();
    expect(tab.error).toBeNull();
  });

  it('navigates with the trimmed value and disables Go when empty', async () => {
    await start();
    tab.navigateValue = '   ';
    expect(tab.canGo).toBe(false);
    expect(tab.goTitle).toBe('Type a path to navigate to');
    await tab.go();
    expect(host.routerLoad).not.toHaveBeenCalled();
    tab.navigateValue = '  /users/2 ';
    expect(tab.canGo).toBe(true);
    expect(tab.goTitle).toBe('Navigate the app to this path (Enter)');
    await tab.go();
    expect(host.routerLoad.mock.calls).toEqual([['/users/2']]);
    expect(tab.navigateValue).toBe('  /users/2 ');
  });

  it('correlates cancel and error results through the next start id', async () => {
    await start();
    tab.navigateValue = '/admin';
    await tab.go();
    shell.push(nav('start', 5, 0, { instructions: 'admin' }), nav('cancel', 5, 1, { instructions: 'admin' }));
    expect(tab.result).toEqual({ kind: 'cancel', text: 'Navigation to /admin was cancelled' });
    expect(announcer.message).toBe('Navigation cancelled');
    tab.onNavigateInput();
    expect(tab.result).toBeNull();

    tab.navigateValue = '/users/fail';
    await tab.go();
    shell.push(nav('start', 6, 0), nav('error', 6, 1, { error: 'could not load' }));
    expect(tab.result).toEqual({ kind: 'error', text: 'Navigation to /users/fail failed: could not load' });

    tab.navigateValue = '/about';
    await tab.go();
    shell.push(nav('start', 7, 0), nav('end', 7, 1));
    expect(tab.result).toBeNull();
    expect(announcer.message).toBe('Navigated to /about');
  });

  it.each([
    ['guardsResult is false', 'cancelled: canLoad or canUnload returned false'],
    ['guardsResult is true', 'cancelled: no route matches'],
    ["guardsResult is [VPI(c:'about')]", 'redirected to about by a guard'],
  ])('says under Navigate and to screen readers what %p means', async (reason, words) => {
    await start();
    tab.navigateValue = '/admin';
    await tab.go();
    shell.push(nav('start', 5, 0), nav('cancel', 5, 1, { reason }));
    expect(tab.result).toEqual({ kind: 'cancel', text: `Navigation to /admin was ${words}` });
    expect(announcer.message).toBe(`Navigation ${words}`);
  });

  it('reports a navigation that did not start within 5 s', async () => {
    await start();
    tab.navigateValue = '/slow';
    await tab.go();
    jest.advanceTimersByTime(LOAD_START_TIMEOUT_MS);
    expect(tab.result).toEqual({ kind: 'error', text: 'Navigation to /slow did not start' });
  });

  describe('on Aurelia 1, whose router starts nothing for the open path', () => {
    const v1 = (path: Parameters<typeof snapshot>[0], extra: Partial<RouterSnapshot> = {}) => ({ ...snapshot(path), version: 1 as const, ...extra });
    const go = async (path: string) => {
      tab.navigateValue = path;
      await tab.go();
      await flush();
    };

    it.each(['/about', 'about', '#/about'])('ends at once without an error for %p', async (path) => {
      host.getRouterSnapshot.mockResolvedValue(v1('about'));
      await start();
      await go(path);
      expect(tab.busy).toBe(false);
      expect(announcer.message).toBe(`Navigated to ${path}`);
      jest.advanceTimersByTime(LOAD_START_TIMEOUT_MS);
      expect(tab.result).toBeNull();
    });

    it('ends a second quick click when the navigation of the first one arrived', async () => {
      host.getRouterSnapshot.mockResolvedValue(v1('none'));
      await start();
      await go('/about');
      shell.push(nav('start', 5, 0, { instructions: '/about' }));
      host.getRouterSnapshot.mockResolvedValue(v1('about', { isNavigating: true }));
      await go('/about');
      expect(tab.loadPending).toBe(true);
      host.getRouterSnapshot.mockResolvedValue(v1('about'));
      shell.push(nav('end', 5, 1, { instructions: '/about' }));
      jest.advanceTimersByTime(REFRESH_COALESCE_MS);
      await flush();
      expect(tab.loadPending).toBe(false);
      jest.advanceTimersByTime(LOAD_START_TIMEOUT_MS);
      expect(tab.result).toBeNull();
    });

    it('still reports another path that did not start', async () => {
      host.getRouterSnapshot.mockResolvedValue(v1('about'));
      await start();
      await go('/slow');
      expect(tab.loadPending).toBe(true);
      jest.advanceTimersByTime(LOAD_START_TIMEOUT_MS);
      expect(tab.result).toEqual({ kind: 'error', text: 'Navigation to /slow did not start' });
    });
  });

  it('describes a test result: params and query, a redirect, no match with a fallback, and a hook error', async () => {
    const results: unknown[] = [
      { route: 'users/:id', params: { id: '2' }, query: { tab: 'info' } },
      { route: 'old-users', params: {}, query: {}, redirectTo: 'users/1' },
      { route: null, params: {}, query: {}, fallback: 'not-found' },
      { error: 'No router found' },
    ];
    const testRoute = mock(async (_path: string) => results.shift());
    Object.assign(host, { testRoute });
    await start();
    const texts: Array<string | undefined> = [];
    for (const path of ['/users/2?tab=info', '/old-users', '/foo', '/x']) {
      await type(path);
      texts.push(tab.result?.text);
    }
    expect(texts).toEqual([
      'Matches users/:id · id = 2 · query tab = info',
      'Redirects to /users/1',
      'No route matches /foo · Falls back to not-found',
      'Could not check /x: No router found',
    ]);
    expect(tab.result?.kind).toBe('error');
    expect(host.routerLoad).not.toHaveBeenCalled();
  });

  it('describes nested matches, an unchecked rest, a child without a match and a child redirect', async () => {
    const cases: Array<[string, unknown]> = [
      ['/users/2/posts/5', { route: 'users/:id', params: { id: '2' }, query: {}, child: { route: 'posts/:pid', params: { pid: '5' }, query: {} } }],
      ['/about/x', { route: 'about', params: {}, query: {}, rest: 'x' }],
      ['/users/2/x', { route: 'users/:id', params: { id: '2' }, query: {}, rest: 'x' }],
      ['/users/2/zz', { route: 'users/:id', params: { id: '2' }, query: {}, child: { route: null, params: {}, query: {} } }],
      ['/users/2/old', { route: 'users/:id', params: { id: '2' }, query: {}, child: { route: 'old', params: {}, query: {}, redirectTo: 'q4' } }],
      ['/reports/missing', { route: 'reports/:quarter?', params: {}, query: {}, rest: 'missing', child: { route: null, params: {}, query: {} } }],
      ['/reports/old', { route: 'reports/:quarter?', params: {}, query: {}, rest: 'old', child: { route: 'old', params: {}, query: {}, redirectTo: 'summary' } }],
      ['/reports/q2', { route: 'reports', params: {}, query: {}, rest: 'q2', child: { route: null, params: {}, query: {}, error: 'boom' } }],
    ];
    const testRoute = mock(async (path: string) => cases.find(([p]) => p === path)![1]);
    Object.assign(host, { testRoute });
    await start();
    const texts: Array<string | undefined> = [];
    for (const [path] of cases) {
      await type(path);
      texts.push(tab.result?.text);
    }
    expect(texts).toEqual([
      'Matches users/:id/posts/:pid · id = 2 · pid = 5',
      'Matches about · open about to check x',
      'Matches users/:id · id = 2 · x is ignored: users/:id has no child routes',
      'Matches users/:id · id = 2 · no route in users/:id matches zz',
      'Redirects to /users/2/q4',
      'Matches reports/:quarter? · no route in reports/:quarter? matches missing',
      'Redirects to /reports/summary',
      'Matches reports · reports could not check q2: boom',
    ]);
  });

  it('leaves the selection of the tree alone and does not navigate while typing', async () => {
    Object.assign(host, { testRoute: mock(async () => ({ route: 'about', params: {}, query: {} })) });
    await start();
    await type('/about');
    expect([tab.result?.text, tab.selectedId, tab.subTab]).toEqual(['Matches about', '//users/:id', 'routes']);
    expect(host.routerLoad).not.toHaveBeenCalled();
  });

  it('checks once typing rests, keeps the line until the next answer, and shows nothing for an empty field', async () => {
    const testRoute = mock(async (path: string) => ({ route: path.slice(1), params: {}, query: {} }));
    Object.assign(host, { testRoute });
    await start();
    for (const text of ['/a', '/ab', ' /abc ']) {
      tab.navigateValue = text;
      tab.onNavigateInput();
      jest.advanceTimersByTime(TYPING_PAUSE_MS - 1);
    }
    expect([testRoute.mock.calls.length, tab.result]).toEqual([0, null]);
    jest.advanceTimersByTime(1);
    await flush();
    expect(testRoute.mock.calls).toEqual([['/abc']]);
    expect(tab.result?.text).toBe('Matches abc');
    tab.navigateValue = '/abcd';
    tab.onNavigateInput();
    expect(tab.result?.text).toBe('Matches abc');
    tab.navigateValue = '';
    tab.onNavigateInput();
    expect(tab.result).toBeNull();
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(testRoute).toHaveBeenCalledTimes(1);
  });

  it('drops an answer to an older text, and one that comes after Go', async () => {
    const answers: Record<string, (value: unknown) => void> = {};
    Object.assign(host, { testRoute: mock((path: string) => new Promise((resolve) => (answers[path] = resolve))) });
    await start();
    await type('/us');
    await type('/users/2');
    answers['/users/2']({ route: 'users/:id', params: { id: '2' }, query: {} });
    await flush();
    answers['/us']({ route: null, params: {}, query: {} });
    await flush();
    expect(tab.result?.text).toBe('Matches users/:id · id = 2');
    await type('/about');
    await tab.go();
    answers['/about']({ route: 'about', params: {}, query: {} });
    await flush();
    expect(tab.result).toBeNull();
  });

  it('finds a leading-slash Aurelia 1 row for a route test without the slash', async () => {
    const tree = snapshot('none');
    tree.tree!.children.push(node('/reports', { id: '//reports', active: true }));
    host.getRouterSnapshot.mockResolvedValue(tree);
    Object.assign(host, { testRoute: mock(async () => ({ route: 'reports', params: {}, query: {}, rest: 'q1' })) });
    await start();
    await type('/reports/q1');
    expect(tab.result?.text).toBe('Matches reports · q1 is ignored: reports has no child routes');
  });

  it('says the page has no router instead of cancelled', async () => {
    await start();
    host.routerLoad.mockResolvedValue({ error: 'no-router' });
    tab.navigateValue = '/users';
    await tab.go();
    expect(tab.result).toEqual({ kind: 'error', text: 'This page has no router.' });
  });

  it('shows a hook error from routerLoad as a failed line', async () => {
    await start();
    host.routerLoad.mockResolvedValue({ error: 'Path must be a non-empty string' });
    tab.navigateValue = 'x';
    await tab.go();
    expect(tab.result).toEqual({ kind: 'error', text: 'Navigation to x failed: Path must be a non-empty string' });
  });

  it('selects the active route component in Components', async () => {
    await start();
    expect(tab.canSelectInComponents).toBe(true);
    tab.selectInComponents();
    expect(shell.selectComponent.mock.calls).toEqual([['aui-17']]);
    tab.select('//about');
    expect(tab.canSelectInComponents).toBe(false);
    tab.selectInComponents();
    expect(shell.selectComponent).toHaveBeenCalledTimes(1);
  });

  it('prefills the navigate input with the selected finalPath', async () => {
    await start();
    tab.prefill();
    expect(tab.navigateValue).toBe('/users/2');
  });

  it('prefills a child route with its parents in front', async () => {
    const forecast = node('budget-forecast', { id: '//home/budget-forecast' });
    const dashboard = node('dashboard', { id: '//home/dashboard', active: true, finalPath: 'dashboard' });
    const home = node('home', { active: true, finalPath: 'home', children: [dashboard, forecast] });
    const base = snapshot('none');
    host.getRouterSnapshot.mockResolvedValue({ ...base, tree: { ...base.tree!, children: [home] } });
    await start();
    tab.select('//home/budget-forecast');
    tab.prefill();
    expect(tab.navigateValue).toBe('/home/budget-forecast');
  });

  it('prefills an Aurelia 1 child once, though its parent holds the whole fragment', async () => {
    const quarter = node(':quarter', { id: '//reports/:quarter', active: true, finalPath: 'q1' });
    const summary = node('', { id: '//reports/' });
    const reports = node('reports', { active: true, finalPath: 'reports/q1', children: [quarter, summary] });
    const base = snapshot('none');
    host.getRouterSnapshot.mockResolvedValue({ ...base, tree: { ...base.tree!, children: [reports] } });
    await start();
    tab.select('//reports/:quarter');
    tab.prefill();
    expect(tab.navigateValue).toBe('/reports/q1');
    tab.select('//reports/');
    tab.prefill();
    expect(tab.navigateValue).toBe('/reports');
    tab.select('//reports');
    tab.prefill();
    expect(tab.navigateValue).toBe('/reports');
  });

  it('selects the active route matching a history row', async () => {
    await start();
    tab.select('//about');
    shell.push(nav('end', 1, 0, { instructions: 'users/2' }));
    tab.selectHistory(tab.history[0]);
    expect(tab.selectedId).toBe('//users/:id');
  });

  it('selects the route an older history row matches now, without query or hash', async () => {
    const testRoute = mock(async (_path: string): Promise<unknown> => ({ route: 'about', params: {}, query: {} }));
    Object.assign(host, { testRoute });
    await start();
    shell.push(nav('end', 1, 0, { instructions: 'about?x=1' }), nav('end', 2, 1, { instructions: 'users/2' }));
    await tab.selectHistory(tab.history.find((item) => item.instructions === 'about?x=1')!);
    expect(testRoute.mock.calls).toEqual([['about']]);
    expect(tab.selectedId).toBe('//about');
  });

  it('selects the home route for an older "/" page-load row', async () => {
    const testRoute = mock(async (path: string): Promise<unknown> => (path.trim() ? { route: 'about', params: {}, query: {} } : { error: 'Path must be a non-empty string' }));
    Object.assign(host, { testRoute });
    await start();
    shell.push(nav('end', 1, 0, { instructions: '/' }), nav('end', 2, 1, { instructions: 'users/2' }));
    await tab.selectHistory(tab.history.find((item) => item.instructions === '/')!);
    expect(testRoute.mock.calls).toEqual([['/']]);
    expect(tab.selectedId).toBe('//about');
    expect(announcer.message).not.toBe('No route matches this navigation now.');
  });

  it('keeps the detail and says so when an older history row matches no route', async () => {
    Object.assign(host, { testRoute: mock(async () => ({ route: null, params: {}, query: {} })) });
    await start();
    tab.select('//about');
    shell.push(nav('end', 1, 0, { instructions: 'gone' }));
    await tab.selectHistory(tab.history[0]);
    expect(tab.selectedId).toBe('//about');
    expect(announcer.message).toBe('No route matches this navigation now.');
  });

  it('ignores a late match after another history row was selected', async () => {
    let answer!: (value: unknown) => void;
    Object.assign(host, { testRoute: mock(() => new Promise((resolve) => (answer = resolve))) });
    await start();
    shell.push(nav('end', 1, 0, { instructions: 'about' }), nav('end', 2, 1, { instructions: 'users/2' }));
    const older = tab.selectHistory(tab.history.find((item) => item.instructions === 'about')!);
    await tab.selectHistory(tab.history.find((item) => item.instructions === 'users/2')!);
    answer({ route: 'about', params: {}, query: {} });
    await older;
    expect(tab.selectedId).toBe('//users/:id');
  });

  describe('the selected navigation explains itself', () => {
    const terms = () => [...tab.routeFacts.map((fact) => fact.term), ...tab.detailSections.map((part) => part.key)];
    const VALUES = ['Final path', 'Component', 'Title', 'params', 'query', 'data'];
    const at = (path: string) => tab.history.find((item) => item.instructions === path)!;
    const route = (value: string | null) => Object.assign(host, { testRoute: mock(async () => ({ route: value, params: {}, query: {} })) });

    it('says what became of a failed navigation and hides the values of the open page', async () => {
      route('users/:id');
      await start();
      shell.push(nav('end', 1, 0), nav('start', 2, 1, { instructions: 'users/fail' }));
      shell.push(nav('error', 2, 2, { instructions: 'users/fail', error: 'User fail could not be loaded' }), nav('cancel', 2, 3, { instructions: 'users/fail', reason: 'guardsResult is true' }));
      shell.push(nav('start', 3, 4), nav('end', 3, 5));
      expect(tab.history.map((item) => item.instructions)).toEqual(['users/2', 'users/fail', 'users/2']);
      await tab.selectHistory(at('users/fail'));
      expect(tab.outcome).toBe('/users/fail failed: User fail could not be loaded');
      expect(terms()).toEqual(['Component', 'Title']);
      expect(tab.openSourceDisabled).toBe(false);
      await tab.selectHistory(tab.history[0]);
      expect(tab.outcome).toBeNull();
      expect(terms()).toEqual(VALUES);
      await tab.selectHistory(tab.history[2]);
      expect(terms()).toEqual(['Component', 'Title']);
    });

    it.each([
      [{ reason: "guardsResult is [VPI(c:'about')]" }, '/admin redirected to about by a guard'],
      [{ reason: 'guardsResult is false' }, '/admin cancelled: canLoad or canUnload returned false'],
      [{}, '/admin cancelled'],
    ])('gives the line for a cancel event with %p', async (extra, line) => {
      route(null);
      await start();
      shell.push(nav('start', 1, 0, { instructions: 'admin' }), nav('cancel', 1, 1, { instructions: 'admin', ...extra }));
      await tab.selectHistory(tab.history[0]);
      expect(tab.outcome).toBe(line);
    });

    it('shows all values again for a route picked in the tree, and after Select current route', async () => {
      route('users/:id');
      await start();
      shell.push(nav('error', 1, 0, { instructions: 'users/fail', error: 'x' }));
      for (const leave of [() => tab.select('//users/:id'), () => tab.selectCurrentRoute(), () => tab.clearHistory()]) {
        shell.push(nav('error', 1, 0, { instructions: 'users/fail', error: 'x' }));
        await tab.selectHistory(tab.history[0]);
        expect(terms()).toEqual(['Component', 'Title']);
        leave();
        expect([tab.historyKey, tab.outcome]).toEqual([null, null]);
        expect(terms()).toEqual(VALUES);
      }
    });

    it.each([
      ['/users/2?tab=posts', true],
      ['/#/users/2', true],
      ['/base/users/2#top', true],
      ['/users/1', false],
    ])('takes the page load row %p for the open page: %p', async (path, open) => {
      route('users/:id');
      await start();
      shell.push(nav('', null, 0, { channel: 'page-load', instructions: path }));
      await tab.selectHistory(tab.history[0]);
      expect(tab.valuesShown).toBe(open);
    });

    it('hides the values once the page navigates on', async () => {
      await start();
      shell.push(nav('end', 1, 0));
      await tab.selectHistory(tab.history[0]);
      expect(tab.valuesShown).toBe(true);
      shell.push(nav('start', 2, 1, { instructions: 'about' }));
      expect(tab.valuesShown).toBe(true);
      shell.push(nav('end', 2, 2, { instructions: 'about' }));
      expect(tab.valuesShown).toBe(false);
    });

    it('drops the result line of another navigation', async () => {
      await start();
      shell.push(nav('end', 1, 0));
      tab.result = { kind: 'cancel', text: 'Navigation to /nope was cancelled: no route matches' };
      await tab.selectHistory(tab.history[0]);
      expect(tab.result).toBeNull();
    });
  });

  describe('Routes says how the last navigation ended', () => {
    const line = () => tab.lastTrouble?.sentence ?? null;
    const redirect = (id = 1, path = 'invoices') => [
      nav('start', id, 0, { instructions: path }), nav('cancel', id, 1, { instructions: path, reason: "guardsResult is [VPI(c:'orders')]" }),
      nav('start', id + 1, 2, { instructions: 'orders' }), nav('end', id + 1, 3, { instructions: 'orders' }),
    ];
    const canLoad = (owner: string, source: RouteHookInfo['source'] = 'component'): RouteHookInfo => ({ name: 'canLoad', owner, source });
    const invoices = (extra: Partial<RouteNodeInfo> = {}) => node('invoices', { component: 'invoice-list', hooks: [{ name: 'loading', owner: 'invoice-list', source: 'component' }, canLoad('invoice-list')], ...extra });
    /** The tree and the answer of the route check after the redirect */
    const on = (children: RouteNodeInfo[], result: unknown = { route: 'invoices', params: {}, query: {} }, extra: Partial<RouterSnapshot> = {}) => {
      const shot = snapshot('none', extra);
      shot.tree!.children = [node('orders', { active: true }), ...children];
      host.getRouterSnapshot.mockResolvedValue(shot);
      Object.assign(host, { testRoute: mock(async () => result) });
    };
    const read = async () => {
      jest.advanceTimersByTime(REFRESH_COALESCE_MS);
      await flush();
      await flush();
    };

    it('names the only canLoad on the way, on Routes and in History', async () => {
      on([invoices()]);
      await start();
      shell.push(...redirect());
      expect(line()).toBe('/invoices redirected to orders by a guard');
      await read();
      expect(line()).toBe('/invoices redirected to orders by canLoad of invoice-list');
      expect(host.listsEveryGuard.mock.calls).toEqual([[['//invoices']]]);
      const item = tab.lastTrouble!;
      expect(item.extra).toBe('redirected to orders by canLoad of invoice-list');
      tab.showHistoryItem(item);
      jest.advanceTimersByTime(1);
      await flush();
      expect([tab.subTab, tab.historyKey, tab.outcome, line()]).toEqual(['history', item.key, '/invoices redirected to orders by canLoad of invoice-list', null]);
    });

    it('names the guard in the result of Go too', async () => {
      on([invoices()]);
      await start();
      tab.navigateValue = '/invoices';
      await tab.go();
      shell.push(...redirect());
      await read();
      expect([tab.result?.text, line()]).toEqual(['Navigation to /invoices was redirected to orders by canLoad of invoice-list', null]);
    });

    const parent = (hooks: RouteHookInfo[], extra: Partial<RouteNodeInfo> = {}) => node('admin', { active: true, hooks, children: [node('admin/secret', { path: 'secret', hooks: [canLoad('secret-page')] })], ...extra });
    const nested = { route: 'admin', params: {}, query: {}, rest: 'secret', child: { route: 'secret', params: {}, query: {} } };
    it.each<[string, () => void]>([
      ['two hooks of one route', () => on([invoices({ hooks: [canLoad('invoice-list'), canLoad('AuthHook', 'lifecycle')] })])],
      ['no hook', () => on([invoices({ hooks: [] })])],
      ['hooks that are not known', () => on([invoices({ hooks: null })])],
      ['hooks that could not be read', () => on([invoices({ hooks: [], hooksError: 'boom' })])],
      ['a route and its parent', () => on([], nested)],
      ['a rest that was not checked', () => on([invoices()], { route: 'invoices', params: {}, query: {}, rest: 'x' })],
      ['a second viewport', () => on([invoices(), node('side', { active: true })])],
      ['a hook the tree does not list', () => (on([invoices()]), void host.listsEveryGuard.mockResolvedValue(false))],
      ['no matching route', () => on([invoices()], { route: null, params: {}, query: {} })],
    ])('says "by a guard" for %s', async (what, setUp) => {
      setUp();
      if (what === 'a route and its parent') {
        const shot = snapshot('none');
        shot.tree!.children = [parent([canLoad('admin-page')])];
        host.getRouterSnapshot.mockResolvedValue(shot);
      }
      await start();
      shell.push(...redirect(1, what === 'a route and its parent' ? 'admin/secret' : 'invoices'));
      await read();
      expect(line()).toEndWith(' redirected to orders by a guard');
    });

    it('names one hook class that stands on the route and its parent', async () => {
      on([], nested);
      const shot = snapshot('none');
      shot.tree!.children = [parent([canLoad('AuthHook', 'lifecycle')])];
      shot.tree!.children[0].children[0].hooks = [canLoad('AuthHook', 'lifecycle')];
      host.getRouterSnapshot.mockResolvedValue(shot);
      await start();
      shell.push(...redirect(1, 'admin/secret'));
      await read();
      expect(line()).toBe('/admin/secret redirected to orders by canLoad of AuthHook');
      expect(host.listsEveryGuard.mock.calls).toEqual([[['//admin', '//admin/secret']]]);
    });

    it('says that a hook returned false without naming one, and what an error said', async () => {
      on([invoices()]);
      await start();
      shell.push(nav('cancel', 1, 0, { instructions: 'invoices', reason: 'guardsResult is false' }));
      await read();
      expect(line()).toBe('/invoices cancelled: canLoad or canUnload returned false');
      shell.push(nav('error', 2, 1, { instructions: 'users/fail', error: 'no user' }));
      expect(line()).toBe('/users/fail failed: no user');
    });

    it('goes with the next normal navigation, and while the field shows its own line', async () => {
      on([invoices()]);
      await start();
      shell.push(...redirect());
      await read();
      await type('/invoices');
      expect([tab.result?.text, line()]).toEqual(['Matches invoices', null]);
      await type('');
      expect(line()).toBe('/invoices redirected to orders by canLoad of invoice-list');
      shell.push(nav('end', 3, 4, { instructions: 'about' }));
      expect(line()).toBeNull();
    });

    const failure = (id: number, path = 'users/fail') => [
      nav('start', id, 10, { instructions: path }), nav('error', id, 11, { instructions: path, error: 'no user' }), nav('cancel', id, 12, { instructions: path, reason: 'guardsResult is true' }),
    ];
    const unknown = (id: number) => [nav('start', id, 10, { instructions: 'nope' }), nav('cancel', id, 11, { instructions: 'nope', reason: 'guardsResult is true' })];
    const arrival = (id: number, path = 'users/2') => [nav('start', id, 20, { instructions: path }), nav('end', id, 21, { instructions: path })];

    it.each([
      ['an error', failure(2), '/users/fail failed: no user'],
      ['an unknown route', unknown(2), '/nope cancelled: no route matches'],
    ])('stays while the router goes back to the old route after %s, and goes with the next navigation there', async (_what, events, words) => {
      await start();
      shell.push(...arrival(1), ...events);
      expect(line()).toBe(words);
      const [back, end] = arrival(3);
      shell.push(back);
      expect(line()).toBe(words);
      shell.push(end);
      await read();
      expect(line()).toBe(words);
      tab.subTab = 'history';
      expect(tab.outcome).toBe(words);
      tab.subTab = 'routes';
      shell.push(...arrival(4));
      expect(line()).toBeNull();
    });

    it('stays when the router goes back after the history was cleared', async () => {
      await start();
      shell.push(...arrival(1));
      tab.clearHistory();
      shell.push(...failure(2), ...arrival(3));
      expect(line()).toBe('/users/fail failed: no user');
    });

    it('stays when the way back is refused in its turn', async () => {
      await start();
      shell.push(...arrival(1), nav('cancel', 2, 5, { instructions: 'admin', reason: 'guardsResult is false' }), ...unknown(3));
      shell.push(nav('start', 4, 20, { instructions: 'admin' }), nav('cancel', 4, 21, { instructions: 'admin', reason: 'guardsResult is false' }));
      expect(line()).toBe('/nope cancelled: no route matches');
    });

    it('goes with the next navigation when the router does not go back', async () => {
      await start();
      const [begin, error] = failure(2);
      shell.push(...arrival(1), begin, error, ...arrival(3));
      expect(line()).toBeNull();
    });

    it.each([['an error', failure(1)], ['an unknown route', unknown(1)]])('goes with the next navigation after %s on the first one, which has no old route', async (_what, events) => {
      await start();
      shell.pageListener!();
      shell.push(...events);
      expect(line()).not.toBeNull();
      shell.push(...arrival(2));
      expect(line()).toBeNull();
    });

    it('tells how the target of a redirect ended when it did not arrive either', async () => {
      await start();
      const refused = () => redirect(2).slice(0, 2);
      shell.push(...arrival(1), ...refused(), ...failure(3, 'orders'));
      expect(line()).toBe('/orders failed: no user');
      shell.push(...arrival(4));
      expect(line()).toBe('/orders failed: no user');
      shell.push(...refused(), nav('cancel', 6, 30, { instructions: 'orders', reason: 'guardsResult is false' }));
      expect(line()).toBe('/orders cancelled: canLoad or canUnload returned false');
    });

    it('asks nothing about redirects that left the history while the panel was hidden', async () => {
      on([invoices()]);
      const testRoute = mock(async () => ({ route: 'invoices', params: {}, query: {} }));
      Object.assign(host, { testRoute });
      await start();
      shell.timelineBufferSize = 4;
      setVisible(false);
      for (let id = 1; id < 20; id += 2) shell.push(...redirect(id));
      setVisible(true);
      await read();
      expect(testRoute).toHaveBeenCalledTimes(2);
      setVisible(false);
      shell.push(...redirect(21));
      tab.clearHistory();
      setVisible(true);
      await read();
      expect(testRoute).toHaveBeenCalledTimes(2);
    });

    it('is empty after a reload', async () => {
      on([invoices()]);
      await start();
      shell.push(...redirect());
      shell.pageListener!();
      shell.push(nav('', null, 5, { channel: 'page-load', instructions: '/orders' }));
      await read();
      expect(line()).toBeNull();
    });

    it('says on Aurelia 1 that a guard redirected, and nothing for a redirect route', async () => {
      on([], { route: 'invoices', params: {}, query: {} }, { version: 1 });
      await start();
      shell.push(nav('start', 1, 0, { instructions: 'invoices' }), nav('end', 1, 9, { instructions: 'orders', redirectedFrom: '/invoices' }));
      await read();
      expect(line()).toBe('/invoices redirected to orders by a guard');
      expect(tab.history[0].extra).toBe('9 ms · redirected from /invoices · by link or code');
      expect(host.listsEveryGuard).not.toHaveBeenCalled();
      Object.assign(host, { testRoute: mock(async () => ({ route: 'old', params: {}, query: {}, redirectTo: 'orders' })) });
      shell.push(nav('end', 2, 10, { instructions: 'orders', redirectedFrom: '/old' }));
      await read();
      expect(line()).toBeNull();
    });

    it('names the guard of an Aurelia 1 redirect, without a look at the routes', async () => {
      on([], { route: 'invoices', params: {}, query: {} }, { version: 1 });
      await start();
      shell.push(nav('start', 1, 0, { instructions: 'invoices' }), nav('end', 1, 9, { instructions: 'orders', redirectedFrom: '/invoices', guard: 'canActivate of InvoiceList' }));
      await read();
      expect(line()).toBe('/invoices redirected to orders by canActivate of InvoiceList');
      expect(host.testRoute).not.toHaveBeenCalled();
    });

    it('names the guard that cancelled on Aurelia 1, also in the line under Navigate', async () => {
      on([], { route: 'users/:id', params: {}, query: {} }, { version: 1 });
      await start();
      tab.navigateValue = 'users/2';
      await tab.go();
      shell.push(nav('start', 1, 0, { instructions: 'users/2' }), nav('cancel', 1, 9, { instructions: 'users/2', guard: 'canActivate of UserDetail' }));
      await read();
      expect(tab.history[0].extra).toBe('cancelled by canActivate of UserDetail');
      expect(tab.result!.text).toBe('Navigation to users/2 was cancelled by canActivate of UserDetail');
    });

    it.each([
      ['/invoices?a=1', '/orders?a=1', '/invoices redirected to orders'],
      ['/?a=1#/invoices', '/?a=1#/orders', '/invoices redirected to orders'],
      ['/orders/', '/orders', null],
      ['/orders?a=1', '/orders', null],
    ])('names nobody for a page load from %p to %p', async (redirectedFrom, instructions, words) => {
      on([invoices()]);
      await start();
      shell.push(nav('', null, 0, { channel: 'page-load', instructions, redirectedFrom }));
      await read();
      expect(line()).toBe(words);
    });

    it('leaves a redirect route of Aurelia 2 alone', async () => {
      on([invoices()]);
      await start();
      shell.push(nav('end', 1, 0, { instructions: 'orders', redirectedFrom: '/invoices' }));
      await read();
      expect(line()).toBeNull();
    });
  });

  describe('History opens on what happened last', () => {
    const chosen = () => tab.selectedNavigation?.instructions ?? null;
    const guard = () => [
      nav('start', 1, 0, { instructions: 'admin' }), nav('cancel', 1, 1, { instructions: 'admin', reason: "guardsResult is [VPI(c:'orders')]" }),
      nav('start', 2, 2, { instructions: 'orders' }), nav('end', 2, 3, { instructions: 'orders' }),
    ];

    it('selects the newest navigation, and gives the focus to its row', async () => {
      await start();
      shell.push(nav('end', 1, 0, { instructions: 'about' }), nav('end', 2, 1));
      tab.subTab = 'history';
      expect(chosen()).toBe('users/2');
      expect(tab.historyTabKey).toBe(tab.history[0].key);
    });

    it('selects the redirected navigation when the newest is only its target', async () => {
      await start();
      shell.push(...guard());
      tab.subTab = 'history';
      expect(chosen()).toBe('admin');
      expect(tab.outcome).toBe('/admin redirected to orders by a guard');
    });

    it('selects the newest once a redirect lies further back, and for a cancel without a redirect', async () => {
      await start();
      shell.push(...guard(), nav('end', 3, 4, { instructions: 'about' }));
      tab.subTab = 'history';
      expect(chosen()).toBe('about');
      tab.clearHistory();
      tab.subTab = 'routes';
      shell.push(nav('cancel', 4, 5, { instructions: 'admin', reason: 'guardsResult is false' }), nav('end', 5, 6, { instructions: 'orders' }));
      tab.subTab = 'history';
      expect(chosen()).toBe('orders');
    });

    it('keeps the selection when a navigation arrives and when History opens again', async () => {
      await start();
      shell.push(nav('end', 1, 0, { instructions: 'about' }), nav('end', 2, 1));
      tab.subTab = 'history';
      await tab.selectHistory(tab.history[1]);
      shell.push(nav('end', 3, 2, { instructions: 'orders' }));
      expect(chosen()).toBe('about');
      tab.subTab = 'routes';
      tab.subTab = 'history';
      expect(chosen()).toBe('about');
    });

    it('gives Routes its own selection back when the user chose no row', async () => {
      Object.assign(host, { testRoute: mock(async () => ({ route: 'about', params: {}, query: {} })) });
      await start();
      shell.push(nav('end', 1, 0, { instructions: 'about?x=1' }));
      tab.subTab = 'history';
      await flush();
      expect(tab.selectedId).toBe('//about');
      tab.subTab = 'routes';
      expect([tab.selectedId, tab.historyKey]).toEqual(['//users/:id', null]);
      host.getRouterSnapshot.mockResolvedValue(snapshot('about'));
      await tab.refresh();
      expect(tab.selectedId).toBe('//about');
      tab.select('//users/:id');
      tab.subTab = 'history';
      await flush();
      expect(tab.selectedId).toBe('//about');
      tab.subTab = 'routes';
      expect(tab.selectedId).toBe('//users/:id');
    });

    it('selects the navigation another tab asks for, not the newest', async () => {
      await start();
      shell.push(nav('end', 1, 0, { instructions: 'about' }), nav('end', 2, 1));
      await tab.showNavigation({ id: 1 });
      jest.advanceTimersByTime(1);
      expect([tab.subTab, chosen()]).toEqual(['history', 'about']);
      tab.subTab = 'routes';
      expect(chosen()).toBe('about');
    });

    it('selects nothing in an empty History', async () => {
      await start();
      tab.subTab = 'history';
      expect(tab.historyKey).toBeNull();
    });
  });

  it('drops the oldest navigations over the limit', async () => {
    shell.timelineBufferSize = 2;
    await start();
    shell.push(nav('end', 1, 0), nav('end', 2, 1), nav('end', 3, 2));
    expect([tab.history.map((item) => item.id), tab.dropped]).toEqual([[3, 2], 1]);
    expect(tab.droppedText).toBe('1 navigation dropped');
    tab.dropped = 2025;
    expect(tab.droppedText).toBe('2,025 navigations dropped');
  });

  it('titles the current path button with the url and the title without quotes', async () => {
    host.getRouterSnapshot.mockResolvedValue({ ...snapshot(), current: { path: 'users/2', url: '/users/2?tab=posts', title: 'User 2' } });
    await start();
    expect(tab.currentPathTitle).toBe('Select the current route\nURL /users/2?tab=posts\nTitle User 2');
  });
});

const TabElement = await defineElement('router-tab', RouterTab, 'src/panel/tabs/router-tab.html');
const elements = await Promise.all([
  defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
]);

async function settle() {
  for (let i = 0; i < 4; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost()) {
  const shell = makeShell();
  const highlight = { enter: mock(), leave: mock(), focus: mock(), blur: mock(), register: mock(), unregister: mock(), release: mock() };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose><footer aria-label="Status"><refresh-button if.bind="shell.routerTab.statusRefresh" things.bind="shell.routerTab.statusRefresh.things" refresh.bind="shell.routerTab.statusRefresh.run"></refresh-button></footer>',
    class {
      tab = TabElement;
      shell = shell;
    },
    [TabElement, ...elements, HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, new Announcer()), Registration.instance(IHighlightService, highlight)]
  );
  await fixture.startPromise;
  fixture.container.get(IEditorOpener).setOrigin('http://localhost:4173');
  fixture.container.get(IEditorOpener).claimOldRoot();
  await settle();
  await settle();
  return Object.assign(fixture, { host, shell, highlight, root: fixture.appHost });
}

const key = (target: Element, k: string, init: KeyboardEventInit = {}) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));

describe('RouterTab rendered', () => {
  afterEach(() => {
    mock.restore();
  });
  const barRefresh = (root: Element) => root.querySelector('footer refresh-button button')?.getAttribute('aria-label') ?? null;

  it('gives the status bar Refresh routes on Routes only and ends the History row with Clear history', async () => {
    const { root, shell, stop } = await render();
    expect(controlNames(root, '.router-subtabs')).toEqual(['Routes', 'History']);
    expect(barRefresh(root)).toBe('Refresh routes');
    (root.querySelector('#tab-history') as HTMLElement).click();
    await settle();
    expect(barRefresh(root)).toBeNull();
    const clear = () => root.querySelector<HTMLButtonElement>('button[aria-label="Clear history"]')!;
    expect([clear().disabled, clear().title]).toEqual([true, 'Nothing to clear (Ctrl+L)']);
    expect(clear().querySelector('.btn-text')!.textContent).toBe('Clear');
    shell.push(nav('end', 1, 0));
    await settle();
    expect(controlNames(root, '.router-subtabs')).toEqual(['Routes', 'History', 'Clear history']);
    expect((shell as any).routerTab.statusItems).toEqual(['1 navigation']);
    expect([clear().disabled, clear().title]).toEqual([false, 'Clear the navigation history (Ctrl+L)']);
    document.body.appendChild(root);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', ctrlKey: true, bubbles: true, cancelable: true }));
    await settle();
    expect((shell as any).routerTab.history).toHaveLength(0);
    await stop(true);
  });

  it('Enter before the typing pause ends steps to the first match, ArrowDown focuses it', async () => {
    const { root, shell, stop } = await render();
    await typeAndPress(root, 'Find route', 'about', 'Enter');
    expect((shell as any).routerTab.selectedId).toBe('//about');
    expect(await typeAndPress(root, 'Find route', 'home', 'ArrowDown')).toContain('home');
    await stop(true);
    root.remove();
  });

  it('keeps the focus on its navigation while new rows arrive and it ends, and arrows go on from there', async () => {
    const { root, shell, stop } = await render();
    document.body.appendChild(root);
    (root.querySelector('#tab-history') as HTMLElement).click();
    shell.push(nav('end', 1, 0), nav('start', 2, 1, { instructions: 'slow' }));
    await settle();
    const rows = () => [...root.querySelectorAll<HTMLElement>('.router-history-row')];
    const focused = () => document.activeElement?.querySelector('.router-path')?.textContent;
    rows()[0].focus();
    shell.push(nav('end', 2, 5, { instructions: 'slow' }), nav('start', 3, 6, { instructions: 'about' }));
    await settle();
    expect(rows().map((row) => row.querySelector('.router-path')!.textContent)).toEqual(['/about', '/slow', '/users/2']);
    expect(focused()).toBe('/slow');
    expect(rows().map((row) => row.tabIndex)).toEqual([-1, 0, -1]);
    expect(rows()[1].textContent).toContain('4 ms');
    key(rows()[1], 'ArrowDown');
    await settle();
    expect(focused()).toBe('/users/2');
    key(rows()[2], 'Home');
    await settle();
    expect(focused()).toBe('/about');
    await stop(true);
  });

  it('selects in History with the arrows and goes into the detail with Enter and back with Esc, as in Routes', async () => {
    const { root, shell, stop } = await render();
    document.body.appendChild(root);
    (root.querySelector('#tab-history') as HTMLElement).click();
    shell.push(nav('end', 1, 0), nav('end', 2, 1, { instructions: 'about' }));
    await settle();
    const rows = () => [...root.querySelectorAll<HTMLElement>('.router-history-row')];
    rows()[0].focus();
    key(rows()[0], 'ArrowDown');
    await settle();
    expect(rows().map((row) => row.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    expect(root.querySelector('.router-detail .detail-name')!.textContent).toContain('users');
    expect(await enterAndLeave(rows()[1], root.querySelector('.router-detail')!)).toEqual([true, true]);
    (root.querySelector('#tab-routes') as HTMLElement).click();
    await settle();
    expect(await enterAndLeave(root.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')!, root.querySelector('.router-detail')!)).toEqual([true, true]);
    await stop(true);
    root.remove();
  });

  it('puts the cursor into Find route on Clear search', async () => {
    const { root, shell, stop } = await render();
    document.body.appendChild(root);
    (shell as any).routerTab.searchText = 'zzz';
    (shell as any).routerTab.applyFilter('zzz');
    await settle();
    ([...root.querySelectorAll('button')].find((b) => b.textContent!.trim() === 'Clear search') as HTMLElement).click();
    await settle();
    expect(document.activeElement!.getAttribute('placeholder')).toBe('Find route');
    await stop(true);
    root.remove();
  });

  it('puts the line of a failed navigation first in the detail, whole', async () => {
    const { root, shell, stop } = await render(Object.assign(makeHost(), { testRoute: mock(async () => ({ route: 'users/:id', params: {}, query: {} })) }));
    (root.querySelector('#tab-history') as HTMLElement).click();
    shell.push(nav('error', 1, 0, { instructions: 'users/fail', error: 'User fail could not be loaded' }));
    await settle();
    (root.querySelector('.router-history-row') as HTMLElement).click();
    await settle();
    const line = root.querySelector('.router-detail detail-head')!.nextElementSibling!;
    expect(root.querySelector('.router-history-row')!.classList.contains('failed')).toBe(true);
    expect(line.textContent).toBe('/users/fail failed: User fail could not be loaded');
    expect(root.querySelector('.router-detail')!.textContent).not.toContain('users/2');
    expect([...root.querySelectorAll('.router-detail [role="region"]')].map((el) => el.getAttribute('aria-label'))).toEqual(['Route']);
    await stop(true);
  });

  it('starts every path with a slash and marks only the failed row', async () => {
    const { root, shell, stop } = await render();
    shell.push(
      nav('', null, 0, { channel: 'page-load', instructions: '/users/1?tab=a' }),
      nav('end', 1, 1, { instructions: '' }),
      nav('cancel', 2, 2, { instructions: 'admin', reason: "guardsResult is [VPI(c:'orders')]" }),
      nav('error', 3, 3, { instructions: 'users/fail', error: 'x' }),
    );
    (root.querySelector('#tab-history') as HTMLElement).click();
    await settle();
    const rows = [...root.querySelectorAll('.router-history-row')];
    expect(rows.map((row) => [row.querySelector('.router-path')!.textContent, row.classList.contains('failed')])).toEqual([
      ['/users/fail', true], ['/admin', false], ['/', false], ['/users/1?tab=a', false],
    ]);
    await stop(true);
  });

  it('gives Details the free width unless its width is set or it is hidden', async () => {
    localStorage.clear();
    const { root, shell, stop } = await render();
    const tab = (shell as any).routerTab as RouterTab;
    shell.push(nav('end', 1, 1, { instructions: '' }));
    expect(tab.historyStyle).toBe('--path: 6ch');
    shell.push(nav('end', 2, 1, { instructions: 'users/fail' }));
    expect(tab.historyStyle).toBe('--path: 11ch');
    expect(tab.historyClass).toBe('');
    tab.historyColumns.resize('extra', 200, false);
    expect(tab.historyStyle).toBe('--path: 11ch; --col-extra: 200px');
    expect(tab.historyClass).toBe('col-sized-extra');
    await settle();
    expect(root.querySelector('#panel-history')!.classList.contains('col-sized-extra')).toBe(true);
    tab.historyColumns.reset();
    expect(tab.historyClass).toBe('');
    localStorage.clear();
    await stop(true);
    const css = readFileSync('src/panel/tabs/router-tab.css', 'utf8').replaceAll('\r\n', '\n');
    expect(css).toContain('#panel-history .timeline-title { flex: 0 1 min(var(--path) + 1px, 50%); font-family: var(--font-code); font-size: var(--size-code); }');
    expect(css).toContain('#panel-history:is(.col-sized-extra, .col-hidden-extra) .timeline-title { flex: 1 1 0; }');
  });

  it('selects the newest navigation when History opens by a click', async () => {
    const { root, shell, stop } = await render();
    shell.push(nav('end', 1, 1, { instructions: 'about' }), nav('end', 2, 2));
    (root.querySelector('#tab-history') as HTMLElement).click();
    await settle();
    expect([...root.querySelectorAll('.router-history-row')].map((row) => row.getAttribute('aria-selected'))).toEqual(['true', 'false']);
    await stop(true);
  });

  it.each([
    ['users/:id', ':id'],
    ['users/:id?/posts', ':id?'],
    ['orders/:nr{{\\d+}}/:line', ':nr{{\\d+}}'],
  ])('Use in Navigate selects the first parameter of %p', async (path, param) => {
    const host = makeHost();
    const base = snapshot('about');
    host.getRouterSnapshot.mockResolvedValue({ ...base, tree: { ...base.tree!, children: [...base.tree!.children.slice(0, 2), node(path, { id: '//param' })] } });
    const { root, stop } = await render(host);
    document.body.appendChild(root);
    (root.querySelector('[id="tree-//param"]') as HTMLElement).click();
    await settle();
    (root.querySelector('.use-in-navigate') as HTMLElement).click();
    await settle();
    const input = root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement;
    expect(input.value).toBe(`/${path}`);
    expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe(param);
    await stop(true);
  });

  const useButton = (root: Element) => root.querySelector('.use-in-navigate') as HTMLButtonElement;
  const navigateField = (root: Element) => root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement;
  const choose = async (root: Element, id: string) => {
    ([...root.querySelectorAll('[role="treeitem"]')].find((row) => row.id === `tree-${id}`) as HTMLElement).click();
    await settle();
  };
  const hostWith = (...children: RouteNodeInfo[]) => {
    const host = makeHost();
    const base = snapshot('about');
    host.getRouterSnapshot.mockResolvedValue({ ...base, tree: { ...base.tree!, children: [...base.tree!.children, ...children] } });
    return host;
  };

  it('a route without a parameter has Navigate, which goes there once and shows the path in the field', async () => {
    const { root, host, stop } = await render();
    await choose(root, '//about');
    expect(useButton(root).textContent!.trim()).toBe('Navigate');
    expect(useButton(root).title).toBe('Go to /about in the page');
    expect(host.routerLoad).not.toHaveBeenCalled();
    useButton(root).click();
    await settle();
    expect(host.routerLoad.mock.calls).toEqual([['/about']]);
    expect(navigateField(root).value).toBe('/about');
    await stop(true);
  });

  it.each([
    ['the home route', node('', { id: '//home' }), '//home', '/'],
    ['a redirect', node('old-users', { config: { ...DEFAULT_CONFIG, redirectTo: 'users/1' } }), '//old-users', '/old-users'],
    ['a child', node('reports', { children: [node('summary', { id: '//reports/summary' })] }), '//reports/summary', '/reports/summary'],
    ['a pattern with a leading slash', node('/shop'), '///shop', '/shop'],
    ['a colon inside a segment', node('at-12:30'), '//at-12:30', '/at-12:30'],
  ])('Navigate goes to %s', async (_name, route, id, path) => {
    const host = hostWith(route);
    const { root, stop } = await render(host);
    await choose(root, id);
    expect(useButton(root).textContent!.trim()).toBe('Navigate');
    useButton(root).click();
    await settle();
    expect(host.routerLoad.mock.calls).toEqual([[path]]);
    await stop(true);
  });

  it.each([
    ['its own parameter', node('users/:id/posts'), '//users/:id/posts'],
    ['a parameter in a parent', node('teams/:id', { children: [node('posts', { id: '//team/posts' })] }), '//team/posts'],
    ['a parameter in an active parent', node('teams/:id', { active: true, finalPath: 'teams/2', children: [node('posts', { id: '//team/posts' })] }), '//team/posts'],
    ['an optional parameter', node('users/:id?'), '//users/:id?'],
    ['a constrained parameter', node('orders/:nr{{\\d+}}'), '//orders/:nr{{\\d+}}'],
    ['a wildcard', node('files/*rest'), '//files/*rest'],
    ['an active route with a parameter', node('users/:id/edit', { active: true, finalPath: 'users/2/edit' }), '//users/:id/edit'],
    ['a lazy route whose path is not known yet', node('(lazy)', { lazy: true, hooks: null }), '//(lazy)'],
  ])('%s keeps Use in Navigate, which only fills the field', async (_name, route, id) => {
    const host = hostWith(route);
    const { root, stop } = await render(host);
    await choose(root, id);
    expect(useButton(root).textContent!.trim()).toBe('Use in Navigate');
    expect(useButton(root).title).toBe('Put this route in Navigate, then press Enter');
    useButton(root).click();
    await settle();
    expect(host.routerLoad).not.toHaveBeenCalled();
    expect(navigateField(root).value).not.toBe('');
    await stop(true);
  });

  it('the root row keeps Use in Navigate', async () => {
    const { root, host, stop } = await render();
    await choose(root, '/');
    expect(useButton(root).textContent!.trim()).toBe('Use in Navigate');
    useButton(root).click();
    await settle();
    expect(host.routerLoad).not.toHaveBeenCalled();
    await stop(true);
  });

  it('a failed Navigate shows the result line of Go', async () => {
    const host = makeHost();
    host.routerLoad.mockResolvedValue({ error: 'boom' });
    const { root, stop } = await render(host);
    await choose(root, '//about');
    useButton(root).click();
    await settle();
    expect(root.querySelector('#router-navigate-result')!.textContent).toBe('Navigation to /about failed: boom');
    await stop(true);
  });

  it('gives a History row its full Details text as the cell title', async () => {
    const { root, shell, stop } = await render();
    shell.push(nav('start', 7, 1000, { instructions: 'old-users' }), nav('end', 7, 1008, { instructions: 'users/1', redirectedFrom: '/old-users' }));
    (root.querySelector('#tab-history') as HTMLElement).click();
    await settle();
    expect(root.querySelector('.router-history-row .history-extra')!.getAttribute('title')).toBe('8 ms · redirected from /old-users · by link or code');
    await stop(true);
  });

  it('Refresh routes pulls the snapshot once, announces and keeps History', async () => {
    const announce = spyOn(Announcer.prototype, 'announce');
    const { root, host, shell, stop } = await render();
    shell.push(nav('end', 1, 0));
    await settle();
    host.getRouterSnapshot.mockClear();
    announce.mockClear();
    root.querySelector<HTMLButtonElement>('footer button[aria-label="Refresh routes"]')!.click();
    await settle();
    expect(host.getRouterSnapshot).toHaveBeenCalledTimes(1);
    expect(announce.mock.calls).toEqual([['Routes reloaded']]);
    (root.querySelector('#tab-history') as HTMLElement).click();
    await settle();
    expect(root.querySelectorAll('.router-history-row')).toHaveLength(1);
    announce.mockRestore();
    await stop(true);
  });


  it('renders the tree with roles, one tab stop and aria-current on the deepest active route only', async () => {
    const { root, stop } = await render();
    const tree = root.querySelector('[role="tree"]')!;
    expect(tree.getAttribute('aria-label')).toBe('Routes');
    const items = [...root.querySelectorAll('[role="treeitem"]')];
    expect(items.map((i) => i.getAttribute('aria-current'))).toEqual([null, 'location', null, null]);
    expect(items.map((i) => i.getAttribute('aria-describedby'))).toEqual(['route-active-desc', 'route-active-desc', null, null]);
    expect(root.querySelector('#route-active-desc')!.textContent).toBe('active');
    expect(root.querySelectorAll('[role="treeitem"][tabindex="0"]')).toHaveLength(1);
    const bar = root.querySelector('.navigate-bar')!;
    expect(bar.firstElementChild!.className).toContain('router-current');
    expect(bar.firstElementChild!.textContent).toBe('/users/2');
    expect(root.querySelector('.router-header')).toBeNull();
    await stop(true);
  });

  it('requests highlight for active rows only', async () => {
    const { root, highlight, stop } = await render();
    const items = [...root.querySelectorAll('[role="treeitem"]')];
    items[1].dispatchEvent(new MouseEvent('mouseenter'));
    items[2].dispatchEvent(new MouseEvent('mouseenter'));
    expect(highlight.enter.mock.calls).toEqual([['aui-17']]);
    await stop(true);
  });

  it('labels the navigate input, disables Go when empty and navigates on Enter', async () => {
    const { root, host, stop } = await render();
    const input = root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement;
    const go = root.querySelector('.navigate-go') as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    input.value = '/about';
    input.dispatchEvent(new Event('input'));
    await settle();
    expect(go.disabled).toBe(false);
    key(input, 'Enter');
    await settle();
    expect(host.routerLoad.mock.calls).toEqual([['/about']]);
    key(input, 'Escape');
    await settle();
    expect(input.value).toBe('');
    await stop(true);
  });

  it('Esc in the Navigate field empties it, then leaves it for the tree, and never reaches DevTools', async () => {
    const { root, stop } = await render();
    const input = root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement;
    const forwarded: string[] = [];
    const forwarder = (event: KeyboardEvent) => forwarded.push(event.key);
    document.addEventListener('keydown', forwarder);
    try {
      input.focus();
      input.value = '/about';
      input.dispatchEvent(new Event('input'));
      await settle();
      expect(key(input, 'Escape')).toBe(false);
      await settle();
      expect([input.value, document.activeElement?.getAttribute('aria-label')]).toEqual(['', 'Navigate to path']);
      expect(key(input, 'Escape')).toBe(false);
      expect(document.activeElement?.getAttribute('role')).toBe('treeitem');
      expect(key(input, 'x')).toBe(true);
      expect(forwarded).toEqual(['x']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await stop(true);
    }
  });

  it('checks a path while it is typed, without a button or a key', async () => {
    const host = Object.assign(makeHost(), { testRoute: mock(async (_path: string): Promise<unknown> => ({ route: 'about', params: {}, query: {} })) });
    const { root, stop } = await render(host);
    const input = root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement;
    expect([...root.querySelectorAll('.navigate-bar button')].map((button) => button.textContent!.trim())).toEqual(['/users/2', 'Go']);
    input.value = '/about';
    input.dispatchEvent(new Event('input'));
    await new Promise((resolve) => setTimeout(resolve, TYPING_PAUSE_MS + 20));
    await settle();
    expect(host.testRoute.mock.calls).toEqual([['/about']]);
    expect(host.routerLoad).not.toHaveBeenCalled();
    expect(root.querySelector('#router-navigate-result')!.textContent).toBe('Matches about');
    expect(root.querySelector('[role="treeitem"][aria-selected="true"]')!.textContent).toContain('users/:id');
    await stop(true);
  });

  it('leads from the line of a redirect to its History row', async () => {
    const { root, shell, stop } = await render();
    expect(root.querySelector('.last-navigation')).toBeNull();
    shell.push(nav('start', 1, 0, { instructions: 'admin' }), nav('cancel', 1, 1, { instructions: 'admin', reason: "guardsResult is [VPI(c:'about')]" }), nav('end', 2, 2, { instructions: 'about' }));
    await settle();
    const link = root.querySelector('.last-navigation button') as HTMLButtonElement;
    expect([link.textContent, link.getAttribute('title')]).toEqual(['/admin redirected to about by a guard', 'Show this navigation in History']);
    link.click();
    await settle();
    await settle();
    expect(root.querySelector('.last-navigation')).toBeNull();
    expect(root.querySelector('.router-history-row[aria-selected="true"] .router-path')!.textContent).toBe('/admin');
    await stop(true);
  });

  it('leads the route actions with Select in Components, which names the component', async () => {
    const { root, stop } = await render();
    const button = root.querySelector('.detail-bar button')!;
    expect([button.textContent!.trim(), button.getAttribute('title')]).toEqual(['Select in Components', 'Select user-detail in Components (Alt+C)']);
    await stop(true);
  });

  it('marks Select in Components aria-disabled with a reason for an inactive route', async () => {
    const { root, stop } = await render();
    const items = [...root.querySelectorAll('[role="treeitem"]')] as HTMLElement[];
    items[3].click();
    await settle();
    const button = [...root.querySelectorAll('button')].find((b) => b.textContent?.includes('Select in Components'))!;
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.getAttribute('title')).toBe('Route is not active');
    await stop(true);
  });

  it('shows Route, Params, Query params and Data regions read-only', async () => {
    const { root, shell, stop } = await render();
    const region = (name: string) => root.querySelector(`[role="region"][aria-label="${name}"]`)!;
    expect(region('Route').textContent).toContain('users/2');
    expect(region('Route').textContent).toContain('user-detail');
    expect(region('Route').textContent).not.toContain('aui-17');
    expect(region('Params').textContent).toContain('id');
    expect(region('Query params').textContent).toContain('posts');
    expect(region('Data').textContent).toContain('section');
    expect([...region('Params').querySelectorAll('dl.facts dt, dl.facts dd')].map((el) => el.textContent)).toEqual(['id', '2']);
    expect(root.querySelectorAll('.property-value.editable')).toHaveLength(0);
    (shell as any).routerTab.select('//about');
    await settle();
    expect(['Params', 'Query params', 'Data'].map((name) => !!root.querySelector(`[role="region"][aria-label="${name}"]`))).toEqual([false, false, false]);
    expect(root.textContent).not.toContain('No params');
    await stop(true);
  });

  it('Use in Navigate after Select in Components fills and focuses Navigate; Shift+Enter in the tree does nothing; Alt+C selects in Components', async () => {
    const { root, shell, stop } = await render();
    document.body.appendChild(root);
    const current = root.querySelector('[role="treeitem"][aria-current="location"]') as HTMLElement;
    const input = () => root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement;
    key(current, 'Enter', { shiftKey: true });
    await settle();
    expect(input().value).toBe('');
    const use = root.querySelector('.select-in-components')!.nextElementSibling as HTMLButtonElement;
    expect(use.textContent!.trim()).toBe('Use in Navigate');
    expect(use.getAttribute('title')).toBe('Put this route in Navigate, then press Enter');
    use.click();
    await settle();
    expect(input().value).toBe('/users/2');
    expect(document.activeElement).toBe(input());
    key(current, 'ç', { code: 'KeyC', altKey: true });
    expect(shell.selectComponent.mock.calls).toEqual([['aui-17']]);
    await stop(true);
  });

  it('Alt+Enter and a double-click on a route select it and only fill Navigate; a double-click beside the rows does nothing', async () => {
    const { root, host, stop } = await render();
    document.body.appendChild(root);
    const row = (id: string) => root.querySelector(`[id="tree-${id}"]`) as HTMLElement;
    const input = () => root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement;
    row('//about').focus();
    key(row('//about'), 'Enter', { altKey: true });
    await settle();
    expect(row('//about').getAttribute('aria-selected')).toBe('true');
    expect(input().value).toBe('/about');
    expect(row('//about').getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Navigate to path');
    input().value = '';
    input().dispatchEvent(new Event('input'));
    row('//').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    row('//').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
    expect(input().value).toBe('/');
    input().value = '';
    input().dispatchEvent(new Event('input'));
    root.querySelector('.tree-body')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    await settle();
    expect(input().value).toBe('');
    expect(host.routerLoad).not.toHaveBeenCalled();
    await stop(true);
  });

  it('shows the no-router notice without tree, alert or navigate bar', async () => {
    const host = makeHost();
    host.getRouterSnapshot.mockResolvedValue(status('no-router'));
    const { root, stop } = await render(host);
    expect(root.textContent).toContain('No router registered');
    expect(root.querySelector('[role="tree"]')).toBeNull();
    expect(root.querySelector('[role="alert"]')).toBeNull();
    expect(root.querySelector('input[aria-label="Navigate to path"]')).toBeNull();
    await stop(true);
  });

  it('shows an alert with Retry that renders the tree on success', async () => {
    const host = makeHost();
    host.getRouterSnapshot.mockResolvedValueOnce({ error: 'boom' });
    const { root, stop } = await render(host);
    const alert = root.querySelector('[role="alert"]')!;
    expect(alert.textContent).toContain('boom');
    (alert.querySelector('button') as HTMLButtonElement).click();
    await settle();
    await settle();
    expect(root.querySelector('[role="tree"]')).not.toBeNull();
    await stop(true);
  });

  it('shows the empty history text', async () => {
    const { root, stop } = await render();
    expect(root.textContent).toContain('No navigations yet. Navigate in the page or use the Navigate field.');
    await stop(true);
  });
});

const InspectorElement = await defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html');

const hook = (name: RouteHookInfo['name'], owner: string, source: RouteHookInfo['source'] = 'component'): RouteHookInfo => ({ name, owner, source });

function detailSnapshot(options: { reportsLoaded?: boolean } = {}): RouterSnapshot {
  const base = snapshot();
  const users = base.tree!.children[0];
  Object.assign(users, {
    hooks: [hook('canLoad', 'user-detail'), hook('loading', 'AuditHooks', 'lifecycle')],
    children: [node('posts', { id: '//users/:id/posts', component: 'post-list' }), node('', { id: '//users/:id/', component: 'summary-page' })],
  });
  const reports = options.reportsLoaded
    ? node('reports', { component: 'report-page', lazy: true, hooks: [] })
    : node('reports', { lazy: true, hooks: null });
  const oldUsers = node('old-users', { config: { ...DEFAULT_CONFIG, redirectTo: 'users/1' } });
  base.tree!.children.push(reports, oldUsers);
  return base;
}

function routeHost(overrides: Record<string, any> = {}) {
  return {
    ...stubDebugHost(),
    ...makeHost(),
    getRouterSnapshot: mock(async (): Promise<unknown> => detailSnapshot()),
    openRouteSource: mock(async (..._args: unknown[]): Promise<unknown> => true),
    viteBase: mock(async () => null),
    ...overrides,
  };
}

async function renderDetail(host = routeHost(), options: { withInspector?: boolean } = {}) {
  const shell = makeShell();
  const announcer = new Announcer();
  const highlight = { enter: mock(), leave: mock(), focus: mock(), blur: mock(), register: mock(), unregister: mock(), release: mock() };
  const inspector = options.withInspector
    ? '<div class="components-panel" hidden.bind="!componentsShown"><inspector-view component.bind="component" aurelia-version.bind="2"></inspector-view></div>'
    : '';
  const fixture = createFixture(
    `<button class="outside-tab" type="button">Router</button>${inspector}<div class="router-panel-host" hidden.bind="componentsShown"><au-compose component.bind="tab" model.bind="shell"></au-compose></div>`,
    class {
      tab = TabElement;
      shell = shell;
      componentsShown = false;
      component = { name: 'counter', key: 'aui-4', instanceId: 'aui-4', bindables: [], properties: [] };
    },
    [TabElement, InspectorElement, ...elements, HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer), Registration.instance(IHighlightService, highlight)]
  );
  await fixture.startPromise;
  fixture.container.get(IEditorOpener).setOrigin('http://localhost:4173');
  fixture.container.get(IEditorOpener).claimOldRoot();
  await settle();
  await settle();
  const root = fixture.appHost;
  const search = () => root.querySelector('input[aria-label="Find route"]') as HTMLInputElement;
  const item = (label: string) => [...root.querySelectorAll<HTMLElement>('[role="treeitem"]')].find((i) => i.querySelector('.node-name')!.textContent === label)!;
  const selected = () => root.querySelector('[role="treeitem"][aria-selected="true"] .node-name')?.textContent;
  const region = (name: string) => root.querySelector(`[role="region"][aria-label="${name}"]`) as HTMLElement;
  const button = (label: string) => root.querySelector(`button[aria-label="${label}"]`) as HTMLButtonElement;
  const count = () => (shell as any).routerTab.matchText as string;
  const app = fixture.component as { componentsShown: boolean };
  return Object.assign(fixture, { host, shell, announcer, root, search, item, selected, region, button, count, app });
}

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function typeInto(input: HTMLInputElement, text: string) {
  input.focus();
  input.value = text;
  input.dispatchEvent(new Event('input'));
  await wait(170);
  await settle();
}

const windowKey = (init: KeyboardEventInit) => {
  const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
};

const propertyNames = (region: Element) => [...region.querySelectorAll('.property-name')].map((n) => n.textContent);
const factTerms = (region: Element) => [...region.querySelectorAll('dt')].map((n) => n.textContent);

describe('RouterTab route search', () => {
  afterEach(() => {
    mock.restore();
    localStorage.clear();
  });

  it('filters by path, component and badge words with a total count', async () => {
    const { search, item, root, count, shell, stop } = await renderDetail();
    expect((shell as any).routerTab.statusItems).toEqual([`${root.querySelectorAll('[role="treeitem"]').length - 1} routes`]);
    expect(search().getAttribute('placeholder')).toBe('Find route');
    expect(search().getAttribute('type')).toBe('search');
    await typeInto(search(), 'user');
    expect(item('users/:id').hidden).toBe(false);
    expect(item('about').hidden).toBe(true);
    expect(item('old-users').hidden).toBe(false);
    expect(item('users/:id/posts').hidden).toBe(false);
    expect(count()).toBe('4 matches');
    await typeInto(search(), 'not loaded');
    expect(item('reports').hidden).toBe(false);
    expect(root.querySelectorAll('[role="treeitem"]:not([hidden])').length).toBeGreaterThan(0);
    await stop(true);
  });

  it('cycles matches with Enter and Shift+Enter, wraps, selects without navigating and keeps focus', async () => {
    const { search, selected, count, host, stop } = await renderDetail();
    await typeInto(search(), 'user');
    key(search(), 'Enter');
    await settle();
    expect(selected()).toBe('users/:id');
    expect(count()).toBe('1 of 4');
    key(search(), 'Enter', { shiftKey: true });
    await settle();
    expect(selected()).toBe('old-users');
    expect(count()).toBe('4 of 4');
    key(search(), 'Enter');
    await settle();
    expect(selected()).toBe('users/:id');
    key(search(), 'Enter', { shiftKey: true });
    await settle();
    expect(selected()).toBe('old-users');
    expect(document.activeElement).toBe(search());
    expect(host.routerLoad).not.toHaveBeenCalled();
    expect(host.openRouteSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('shows the count and the previous and next buttons only while searching', async () => {
    const { search, button, root, stop } = await renderDetail();
    expect(button('Previous match')).toBeNull();
    expect(button('Next match')).toBeNull();
    expect(root.querySelector('.search-count')).toBeNull();
    await typeInto(search(), 'user');
    expect(button('Next match')).not.toBeNull();
    expect(root.querySelector('.search-count')!.textContent).toMatch(/match/);
    await typeInto(search(), '');
    expect(button('Next match')).toBeNull();
    await stop(true);
  });

  it('moves with the previous and next buttons', async () => {
    const { search, selected, button, stop } = await renderDetail();
    await typeInto(search(), 'user');
    button('Next match').click();
    await settle();
    expect(selected()).toBe('users/:id');
    button('Previous match').click();
    await settle();
    expect(selected()).toBe('old-users');
    await stop(true);
  });

  it('clears on the first Escape and focuses the tree on the second', async () => {
    const { search, root, stop } = await renderDetail();
    await typeInto(search(), 'user');
    key(search(), 'Escape');
    await settle();
    expect(search().value).toBe('');
    expect(document.activeElement).toBe(search());
    key(search(), 'Escape');
    await settle();
    expect(document.activeElement).toBe(root.querySelector('[role="treeitem"][tabindex="0"]'));
    await stop(true);
  });

  it('shows the no-match notice with Clear search, disables previous and next and keeps the detail', async () => {
    const { search, root, button, region, announcer, stop } = await renderDetail();
    await typeInto(search(), 'xyz');
    expect(root.textContent).toContain('No routes match "xyz".');
    expect(button('Previous match').getAttribute('aria-disabled')).toBe('true');
    expect(button('Next match').getAttribute('aria-disabled')).toBe('true');
    expect(region('Route').textContent).toContain('users/2');
    expect(announcer.message).toBe('No routes match "xyz".');
    [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === 'Clear search')!.click();
    await settle();
    expect(search().value).toBe('');
    expect(root.textContent).not.toContain('No routes match');
    await stop(true);
  });

  it('keeps the filter across a snapshot refresh and updates the count', async () => {
    const { search, shell, host, count, item, stop } = await renderDetail();
    await typeInto(search(), 'user');
    expect(count()).toBe('4 matches');
    const next = detailSnapshot();
    next.tree!.children = next.tree!.children.filter((c) => c.path !== 'old-users');
    host.getRouterSnapshot.mockResolvedValue(next);
    shell.push(nav('end', 1, 10));
    await wait(130);
    await settle();
    await settle();
    expect(search().value).toBe('user');
    expect(count()).toBe('3 matches');
    expect(item('about').hidden).toBe(true);
    await stop(true);
  });

  it('announces only on a move or on zero matches', async () => {
    const { search, announcer, stop } = await renderDetail();
    await typeInto(search(), 'us');
    expect(announcer.message).toBe('');
    key(search(), 'Enter');
    await settle();
    expect(announcer.message).toMatch(/^Match 1 of \d+: users\/:id$/);
    await stop(true);
  });
});

describe('RouterTab showComponentRoute', () => {
  afterEach(() => {
    mock.restore();
    localStorage.clear();
  });

  it('selects and focuses the route of the component in the Routes view, clearing the search', async () => {
    const { search, selected, item, shell, host, stop } = await renderDetail();
    await typeInto(search(), 'about');
    item('about').click();
    (shell as any).routerTab.subTab = 'history';
    await settle();
    await (shell as any).routerTab.showComponentRoute('aui-17');
    await settle();
    await settle();
    expect((shell as any).routerTab.subTab).toBe('routes');
    expect(search().value).toBe('');
    expect(selected()).toBe('users/:id');
    expect(document.activeElement?.querySelector('.node-name')?.textContent).toBe('users/:id');
    expect(host.getRouterSnapshot.mock.calls.length).toBeGreaterThan(1);
    await stop(true);
  });

  it('falls back to the current route and says so', async () => {
    const { selected, item, shell, announcer, stop } = await renderDetail();
    item('about').click();
    await settle();
    await (shell as any).routerTab.showComponentRoute('aui-99');
    await settle();
    expect(selected()).toBe('users/:id');
    expect(announcer.message).toBe('This component has no route of its own. Showing the current route.');
    await stop(true);
  });
});

describe('RouterTab full path and badges', () => {
  afterEach(() => {
    mock.restore();
    localStorage.clear();
  });

  it('hides the url when it equals the path and selects the current route from the Current path', async () => {
    const { root, item, selected, stop } = await renderDetail();
    expect(root.querySelector('button.router-current')!.getAttribute('title')).toBe('Select the current route\nTitle Fixture');
    item('about').click();
    await settle();
    expect(selected()).toBe('about');
    (root.querySelector('button.router-current') as HTMLButtonElement).click();
    await settle();
    expect(selected()).toBe('users/:id');
    await stop(true);

    const withQuery = detailSnapshot();
    withQuery.current = { ...withQuery.current!, url: '/users/2?tab=posts' };
    const query = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => withQuery) }));
    expect(query.root.querySelector('button.router-current')!.getAttribute('title')).toBe('Select the current route\nURL /users/2?tab=posts\nTitle Fixture');
    await query.stop(true);
  });

  it('always shows full path labels and has no Show full paths control', async () => {
    const { item, root, stop } = await renderDetail();
    expect(item('users/:id/posts')).toBeDefined();
    expect(item('users/:id (default)')).toBeDefined();
    expect(item('(root)')).toBeDefined();
    expect(item('about')).toBeDefined();
    expect(root.textContent).not.toContain('Show full paths');
    expect(root.querySelector('.full-path-toggle')).toBeNull();
    await stop(true);
  });

  it('leaves the right column of an Aurelia 1 root empty', async () => {
    const v1 = { ...detailSnapshot(), version: 1 as const };
    v1.tree = { ...v1.tree!, component: null, componentId: null, hooks: [] } as any;
    const { item, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => v1) }));
    expect(item('(root)').getAttribute('aria-label')).toBe('(root)');
    await stop(true);
  });

  it('marks lazy, not loaded and redirect rows with text in the accessible name', async () => {
    const { item, stop } = await renderDetail();
    expect(item('reports').getAttribute('aria-label')).toBe('reports, lazy, not loaded');
    expect(item('old-users').getAttribute('aria-label')).toBe('old-users, redirects to users/1');
    expect(item('old-users').textContent).toContain('→ users/1');
    expect(item('reports').querySelector('.route-lazy')!.textContent).toBe('lazy');
    await stop(true);
  });

  it('keeps lazy before the component name once the route has loaded', async () => {
    const { item, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => detailSnapshot({ reportsLoaded: true })) }));
    expect(item('reports').getAttribute('aria-label')).toBe('reports, lazy, report-page');
    await stop(true);
  });
});

describe('RouterTab Config and Hooks', () => {
  afterEach(() => {
    mock.restore();
    localStorage.clear();
  });

  it('hides Config when every setting is the Aurelia 2 default', async () => {
    const { region, stop } = await renderDetail();
    expect(region('Config') === null).toBe(true);
    await stop(true);
  });

  it('lists only an Aurelia 2 transition plan that differs, as plain text', async () => {
    const snap = detailSnapshot();
    snap.tree!.children[0].config = { ...DEFAULT_CONFIG, transitionPlan: 'invoke-lifecycles' };
    const { region, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => snap) }));
    expect(factTerms(region('Config'))).toEqual(['transitionPlan']);
    expect(region('Config').querySelector('dd')!.textContent).toBe('invoke-lifecycles');
    await stop(true);
  });

  it('leaves out a setting without a value', async () => {
    const empty = detailSnapshot();
    Object.assign(empty.tree!.children[0].config, { id: '', redirectTo: undefined, fallback: null });
    const { region, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => empty) }));
    expect(region('Config') === null).toBe(true);
    await stop(true);
  });

  it('lists only nav on an Aurelia 1 route with nav: true', async () => {
    const v1 = { ...detailSnapshot(), version: 1 as const };
    v1.tree!.children[0].config = { viewport: 'default', transitionPlan: 'no-change', caseSensitive: false, nav: true };
    const { region, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => v1) }));
    expect(factTerms(region('Config'))).toEqual(['nav']);
    expect(region('Config').querySelector('dd')!.textContent).toBe('true');
    await stop(true);
  });

  it('shows redirectTo and no component row for a redirect route', async () => {
    const { item, region, stop } = await renderDetail();
    item('old-users').click();
    await settle();
    expect(factTerms(region('Config'))).toEqual(['redirectTo']);
    expect(region('Config').textContent).toContain('users/1');
    expect(propertyNames(region('Route'))).not.toContain('Component');
    expect(region('Hooks').textContent).toContain('Redirect routes have no component');
    await stop(true);
  });

  it('lists hooks with owner and count, no section without hooks and the lazy text', async () => {
    const { item, region, stop } = await renderDetail();
    const hooks = region('Hooks');
    expect(hooks.querySelector('.section-count')!.textContent).toBe('2');
    expect(hooks.textContent).toContain('canLoad');
    expect(hooks.textContent).toContain('user-detail');
    expect(hooks.textContent).toContain('AuditHooks (lifecycle)');
    item('about').click();
    await settle();
    expect(region('Hooks') === null).toBe(true);
    item('reports').click();
    await settle();
    expect(region('Hooks').textContent).toContain('Hooks are known after the route loads.');
    expect(region('Route').textContent).toContain('(lazy, not loaded)');
    await stop(true);
  });

  describe('on Aurelia 1', () => {
    function v1Snapshot(): RouterSnapshot {
      const v1 = { ...detailSnapshot(), version: 1 as const };
      v1.tree!.hooks = [hook('authorize', 'AuthorizeStep', 'pipeline')];
      const [users, home, about] = v1.tree!.children;
      users.hooks = [hook('canActivate', 'UserDetail'), hook('activate', 'UserDetail')];
      for (const inactive of [home, about]) inactive.hooks = null;
      return v1;
    }

    it('shows the active route hooks and enables Open in Sources', async () => {
      const { region, root, item, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => v1Snapshot()) }));
      item('users/:id').click();
      await settle();
      const hooks = region('Hooks');
      expect([...hooks.querySelectorAll('.route-hook .property-name')].map((n) => n.textContent)).toEqual(['canActivate', 'activate']);
      expect(hooks.textContent).toContain('UserDetail');
      const open = root.querySelector('button.nav-sources') as HTMLButtonElement;
      expect(open.getAttribute('aria-disabled')).not.toBe('true');
      expect(root.textContent).not.toContain('Not supported in Aurelia 1');
      await stop(true);
    });

    it('marks a pipeline step owner', async () => {
      const { region, item, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => v1Snapshot()) }));
      item('(root)').click();
      await settle();
      const row = region('Hooks').querySelector('.route-hook')!;
      expect([row.querySelector('.property-name')!.textContent, row.querySelector('.route-hook-owner')!.textContent]).toEqual(['authorize', 'AuthorizeStep (pipeline)']);
      await stop(true);
    });

    it('sizes the History Time column in the row font, so the header and the rows start at the same width on every font', () => {
      const css = readFileSync('src/panel/tabs/router-tab.css', 'utf8');
      expect(css).toMatch(/#panel-history \.timeline-time \{[^}]*flex-basis: var\(--col-time, 12ch\);[^}]*font-family: var\(--font-code\);[^}]*font-size: var\(--size-code\);/);
      expect(css).toMatch(/\.router-history-row > \.timeline-time \{[^}]*min-width: 0;[^}]*overflow: hidden;/);
      expect(readFileSync('src/sidebar/styles/lists.css', 'utf8')).toMatch(/\.list-head > span > \[aria-hidden="true"\] \{[^}]*font-family: var\(--font-ui\);[^}]*font-size: var\(--size-ui\);/);
      expect(css).toMatch(/@container[^{]*\{\s*#panel-history \.timeline-time \{ flex-basis: var\(--col-time, 8ch\); \}/);
    });

    it('explains why the root route cannot open in Sources', async () => {
      const v1 = v1Snapshot();
      v1.tree = { ...v1.tree!, component: null, componentId: null };
      const { root, item, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => v1) }));
      item('(root)').click();
      await settle();
      const open = root.querySelector('button.nav-sources') as HTMLButtonElement;
      expect(open.getAttribute('aria-disabled')).toBe('true');
      expect(open.title).toBe('The root route has no component');
      await stop(true);
    });

    it('opens the app component of the root route in Sources', async () => {
      const v1 = v1Snapshot();
      v1.tree = { ...v1.tree!, component: 'app' };
      const { root, item, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => v1) }));
      item('(root)').click();
      await settle();
      const open = root.querySelector('button.nav-sources') as HTMLButtonElement;
      expect([open.getAttribute('aria-disabled'), open.getAttribute('aria-label')]).toEqual([null, 'Open app in Sources']);
      await stop(true);
    });

    it('explains an inactive route in Hooks and on Open in Sources', async () => {
      const { region, root, item, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => v1Snapshot()) }));
      item('about').click();
      await settle();
      expect(region('Hooks').textContent).toContain('Hooks are shown while this route is active.');
      const open = root.querySelector('button.nav-sources') as HTMLButtonElement;
      expect(open.getAttribute('aria-disabled')).toBe('true');
      expect(open.title).toBe("Open the route first: Aurelia 1 keeps only the active route's component");
      await stop(true);
    });
  });

  it('shows the Sources then Editor buttons, and the same pair on a fallback function and on each hook', async () => {
    const snap = detailSnapshot();
    snap.tree!.children[0].config = { ...DEFAULT_CONFIG, fallback: 'ƒ pickFallback()' };
    const { host, root, item, container, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => snap) }));
    item('users/:id').click();
    await settle();
    const toolbar = [...root.querySelectorAll('.detail-bar button.nav-action')].map((b) => b.textContent!.trim());
    expect(toolbar).toEqual(['Sources', 'Editor']);
    const fallback = root.querySelector('button[aria-label="Open fallback in Sources"]') as HTMLButtonElement;
    expect([fallback.className, fallback.textContent!.trim()]).toEqual(['icon-btn nav-action nav-sources compact', '']);
    fallback.click();
    await settle();
    expect(host.openRouteSource.mock.calls).toEqual([['//users/:id', 'fallback']]);
    const pair = [...fallback.closest('.open-actions')!.querySelectorAll('button')];
    expect(pair.map((b) => b.getAttribute('aria-label'))).toEqual(['Open fallback in Sources', 'Open fallback in editor']);
    const open = spyOn(container.get(IEditorOpener) as EditorOpener, 'open').mockResolvedValue({ ok: false, message: 'Not found.' });
    pair[1].click();
    await settle();
    expect(open.mock.calls).toEqual([[{ kind: 'route', routeId: '//users/:id', target: 'fallback' }]]);
    expect(root.querySelector('.route-open-error')!.textContent).toBe('Not found.');
    const hook = [...root.querySelectorAll('.route-hook')].at(-1)!.querySelectorAll('button');
    expect([...hook].map((b) => b.className)).toEqual(['icon-btn nav-action nav-sources compact', 'icon-btn nav-action nav-editor compact']);
    hook[1].click();
    await settle();
    expect(typeof (open.mock.calls[1][0] as { target?: unknown }).target).toBe('number');
    await stop(true);
  });

  it('opens the route component and each hook in Sources by id and index', async () => {
    const { host, button, stop } = await renderDetail();
    const open = button('Open user-detail in Sources');
    expect(open.getAttribute('aria-keyshortcuts')).toBe('Alt+O');
    open.click();
    await settle();
    button('Open loading of AuditHooks (lifecycle) in Sources').click();
    await settle();
    expect(host.openRouteSource.mock.calls).toEqual([['//users/:id'], ['//users/:id', 1]]);
    await stop(true);
  });

  it('opens the route component in the editor once a project root is set', async () => {
    const openInEditor = mock(async () => ({ ok: false, message: 'The file src/pages/user-detail.ts is outside the project folder C:/app. Check the project root in Settings.' }));
    const noRoot = await renderDetail(routeHost({ openInEditor }));
    expect(noRoot.button('Open user-detail in editor').getAttribute('aria-disabled')).toBeNull();
    expect(noRoot.button('Open user-detail in editor').title).toBe('Open in editor needs your project folder. Set it in Settings, or let your dev server publish it in com.chrome.devtools.json.');
    noRoot.button('Open user-detail in editor').click();
    await settle();
    expect(openInEditor).not.toHaveBeenCalled();
    await noRoot.stop(true);
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'vscode', template: '' }));
    const { button, container, root, stop } = await renderDetail(routeHost({ openInEditor }));
    const open = button('Open user-detail in editor');
    expect(open.getAttribute('aria-disabled')).toBeNull();
    open.click();
    await settle();
    expect(openInEditor.mock.calls as unknown[]).toEqual([[{ kind: 'route', routeId: '//users/:id', componentName: 'user-detail' }, { root: 'C:/app', preset: 'vscode', template: '' }]]);
    expect(root.querySelector('.route-open-error')!.textContent).toBe('The file src/pages/user-detail.ts is outside the project folder C:/app. Check the project root in Settings.');
    expect(container.get(IEditorOpener).note).toBeNull();
    localStorage.clear();
    await stop(true);
  });

  it('disables Open in Sources with a reason for lazy and redirect routes', async () => {
    const { host, item, root, stop } = await renderDetail();
    const toolbarOpen = () => root.querySelector('.detail-bar .nav-sources') as HTMLButtonElement;
    item('reports').click();
    await settle();
    expect(toolbarOpen().getAttribute('aria-disabled')).toBe('true');
    expect(toolbarOpen().title).toBe('Component is not loaded yet');
    toolbarOpen().click();
    item('old-users').click();
    await settle();
    expect(toolbarOpen().getAttribute('aria-disabled')).toBe('true');
    expect(toolbarOpen().title).toBe('Redirect routes have no component');
    toolbarOpen().click();
    await settle();
    expect(host.openRouteSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('shows the failure line and clears it on the next selection', async () => {
    const host = routeHost({ openRouteSource: mock(async () => ({ error: 'boom' })) });
    const { button, item, root, stop } = await renderDetail(host);
    button('Open user-detail in Sources').click();
    await settle();
    const alert = () => root.querySelector('.router-detail [role="alert"]');
    expect(alert()!.textContent).toContain('Could not open user-detail in Sources: boom');
    item('about').click();
    await settle();
    expect(alert()).toBeNull();
    await stop(true);
  });

  it('shows a hooks error with Retry while Config still renders', async () => {
    const broken = detailSnapshot();
    Object.assign(broken.tree!.children[0], { hooks: [], hooksError: 'bad getter', config: { ...DEFAULT_CONFIG, nav: false } });
    const host = routeHost({ getRouterSnapshot: mock(async () => broken) });
    const { region, stop } = await renderDetail(host);
    const hooks = region('Hooks');
    expect(hooks.querySelector('[role="alert"]')!.textContent).toContain('bad getter');
    expect(factTerms(region('Config'))).toEqual(['nav']);
    const calls = host.getRouterSnapshot.mock.calls.length;
    [...hooks.querySelectorAll('button')].find((b) => /retry/i.test(b.textContent ?? ''))!.click();
    await settle();
    expect(host.getRouterSnapshot.mock.calls.length).toBe(calls + 1);
    await stop(true);
  });

  it('hides Config and Hooks without an error for an old hook', async () => {
    const old = detailSnapshot();
    const users = old.tree!.children[0] as any;
    delete users.config;
    delete users.hooks;
    delete users.lazy;
    const { region, root, stop } = await renderDetail(routeHost({ getRouterSnapshot: mock(async () => old) }));
    expect(region('Config') === null).toBe(true);
    expect(region('Hooks') === null).toBe(true);
    expect(root.querySelector('.router-detail [role="alert"]')).toBeNull();
    await stop(true);
  });
});

describe('RouterTab window shortcuts', () => {
  afterEach(() => {
    mock.restore();
    localStorage.clear();
  });

  it('focuses Find route with Ctrl+F or Cmd+F from outside the tab and switches to Routes', async () => {
    const { root, search, stop } = await renderDetail();
    (root.querySelector('#tab-history') as HTMLElement).click();
    await settle();
    (root.querySelector('.outside-tab') as HTMLElement).focus();
    const event = windowKey({ key: 'f', ctrlKey: true });
    await settle();
    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(search());
    (root.querySelector('.outside-tab') as HTMLElement).focus();
    windowKey({ key: 'f', metaKey: true });
    await settle();
    expect(document.activeElement).toBe(search());
    await stop(true);
  });

  it('keeps the shortcuts it runs away from the DevTools keyboard forwarder on document', async () => {
    const forwarded: string[] = [];
    const forwarder = (event: KeyboardEvent) => forwarded.push(event.key);
    document.addEventListener('keydown', forwarder);
    const { root, search, stop } = await renderDetail();
    try {
      (root.querySelector('.outside-tab') as HTMLElement).focus();
      windowKey({ key: 'f', code: 'KeyF', ctrlKey: true });
      windowKey({ key: 'c', code: 'KeyC', altKey: true });
      windowKey({ key: 'g', code: 'KeyG', ctrlKey: true });
      await settle();
      expect(document.activeElement).toBe(search());
      expect(forwarded).toEqual(['g']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await stop(true);
    }
  });

  it('opens the selected route with Alt+O and leaves the hidden inspector alone', async () => {
    const { host, root, stop } = await renderDetail(routeHost(), { withInspector: true });
    (root.querySelector('.outside-tab') as HTMLElement).focus();
    windowKey({ key: 'o', code: 'KeyO', altKey: true });
    await settle();
    expect(host.openRouteSource.mock.calls).toEqual([['//users/:id']]);
    expect(host.openInSources).not.toHaveBeenCalled();
    await stop(true);
  });

  it('does nothing while the Router tab is hidden', async () => {
    const { host, app, root, search, stop } = await renderDetail();
    app.componentsShown = true;
    await settle();
    (root.querySelector('.outside-tab') as HTMLElement).focus();
    const find = windowKey({ key: 'f', ctrlKey: true });
    windowKey({ key: 'o', code: 'KeyO', altKey: true });
    await settle();
    expect(find.defaultPrevented).toBe(false);
    expect(document.activeElement).not.toBe(search());
    expect(host.openRouteSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('leaves Alt+F, Ctrl+Shift+F, F3 and Ctrl+G to Chrome', async () => {
    const { host, search, stop } = await renderDetail();
    const events = [
      windowKey({ key: 'f', code: 'KeyF', altKey: true }),
      windowKey({ key: 'F', code: 'KeyF', ctrlKey: true, shiftKey: true }),
      windowKey({ key: 'F3', code: 'F3' }),
      windowKey({ key: 'g', code: 'KeyG', ctrlKey: true }),
    ];
    await settle();
    expect(events.map((e) => e.defaultPrevented)).toEqual([false, false, false, false]);
    expect(document.activeElement).not.toBe(search());
    expect(host.openRouteSource).not.toHaveBeenCalled();
    await stop(true);
  });

  it('leaves Alt+C to the Navigate field while the user types there', async () => {
    const { shell, root, stop } = await renderDetail();
    const event = new KeyboardEvent('keydown', { key: 'ç', code: 'KeyC', altKey: true, bubbles: true, cancelable: true });
    root.querySelector('input[aria-label="Navigate to path"]')!.dispatchEvent(event);
    expect([event.defaultPrevented, shell.selectComponent.mock.calls.length]).toEqual([false, 0]);
    await stop(true);
  });

  it('selects in Components with Alt+C from outside the tab', async () => {
    const { shell, root, stop } = await renderDetail();
    (root.querySelector('.outside-tab') as HTMLElement).focus();
    windowKey({ key: 'c', code: 'KeyC', altKey: true });
    expect(shell.selectComponent.mock.calls).toEqual([['aui-17']]);
    await stop(true);
  });

  it('a single click on a route only selects it', async () => {
    const { host, item, selected, stop } = await renderDetail();
    item('about').click();
    await settle();
    expect(selected()).toBe('about');
    expect(host.routerLoad).not.toHaveBeenCalled();
    expect(host.openRouteSource).not.toHaveBeenCalled();
    await stop(true);
  });
});

describe('RouterTab showNavigation', () => {
  afterEach(() => {
    mock.restore();
    localStorage.clear();
  });

  const historyRows = (root: Element) => [...root.querySelectorAll<HTMLElement>('[role="listbox"][aria-label="Navigation history"] [role="option"]')];

  it('selects and focuses the History item with the navigation id', async () => {
    const { root, shell, stop } = await renderDetail();
    shell.push(nav('start', 3, 1), nav('end', 3, 2), nav('start', 4, 3), nav('end', 4, 4), nav('start', 5, 5));
    await settle();
    await (shell as any).routerTab.showNavigation({ id: 4, path: 'users' });
    await settle();
    await wait(0);
    expect((shell as any).routerTab.subTab).toBe('history');
    expect(historyRows(root).map((row) => row.getAttribute('aria-selected'))).toEqual(['false', 'true', 'false']);
    expect(document.activeElement?.getAttribute('aria-selected')).toBe('true');
    expect(historyRows(root).map((row) => row.tabIndex)).toEqual([-1, 0, -1]);
    await stop(true);
  });

  it('selects the navigation of the page the Timeline names when an id came twice', async () => {
    const { root, shell, stop } = await renderDetail();
    const selectedRows = () => historyRows(root).map((row) => row.getAttribute('aria-selected'));
    shell.push(nav('start', 1, 1), nav('end', 1, 2));
    shell.pageListener!();
    seq = 0;
    shell.push(nav('start', 1, 3), nav('end', 1, 4));
    await settle();
    await (shell as any).routerTab.showNavigation({ id: 1, path: 'users', pagesAgo: 1 });
    await settle();
    expect(selectedRows()).toEqual(['false', 'true']);
    await (shell as any).routerTab.showNavigation({ id: 1, path: 'users' });
    await settle();
    expect(selectedRows()).toEqual(['true', 'false']);
    await wait(0);
    await stop(true);
  });

  it('selects the route a path matches, without query or hash, when History has no such navigation', async () => {
    const testRoute = mock(async (_path: string): Promise<unknown> => ({ route: 'about', params: {}, query: {} }));
    const { selected, shell, stop } = await renderDetail(routeHost({ testRoute }));
    (shell as any).routerTab.subTab = 'history';
    await (shell as any).routerTab.showNavigation({ id: 9, path: 'about?page=2#top' });
    await settle();
    expect((shell as any).routerTab.subTab).toBe('routes');
    expect(testRoute.mock.calls).toEqual([['about']]);
    expect(selected()).toBe('about');
    await stop(true);
  });

  it('falls back to the current route and says so', async () => {
    const testRoute = mock(async (_path: string): Promise<unknown> => ({ route: null, params: {}, query: {} }));
    const { selected, item, shell, announcer, stop } = await renderDetail(routeHost({ testRoute }));
    item('about').click();
    await settle();
    await (shell as any).routerTab.showNavigation({ path: 'nowhere' });
    await settle();
    expect(selected()).toBe('users/:id');
    expect(announcer.message).toBe('This navigation is no longer in the Router history. Showing the current route.');
    await stop(true);
  });
});

describe('RouterTab history columns', () => {
  beforeEach(() => localStorage.clear());

  it('gives the history list a header with Path as the main column and hides Details', async () => {
    const { root, shell, stop } = await render();
    (root.querySelector('#tab-history') as HTMLElement).click();
    shell.push(nav('start', 1, 0));
    shell.push(nav('end', 1, 0));
    await settle();
    await checkColumns(root, {
      table: 'router-history', header: '.router-history-columns', container: '#panel-history', rows: '.router-history-row',
      labels: ['Time', 'Path', 'Details'], handles: ['Time', 'Details'], main: 'Path', hide: 'Details', hideId: 'extra',
    }, settle);
    expect(root.querySelectorAll('.router-history-row')).toHaveLength(1);
    await stop(true);
  });
});
