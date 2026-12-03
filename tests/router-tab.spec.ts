import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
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
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { HookEvent, RouteNodeInfo, RouterNavigationEvent, RouterSnapshot } from '@/shared/types';
import { defineElement } from './helpers';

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
  };
}

function makeShell() {
  let listener: ((events: HookEvent<RouterNavigationEvent>[]) => void) | null = null;
  return {
    timelineBufferSize: 500,
    aureliaVersion: 2,
    onNavigationEvents: mock((fn: (events: HookEvent<RouterNavigationEvent>[]) => void) => {
      listener = fn;
      return mock();
    }),
    push: (...events: HookEvent<RouterNavigationEvent>[]) => listener?.(events),
    selectComponent: mock(),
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
    expect(tab.noticeTitle).toBe('Not supported in this version');
  });

  it('shows "Loading routes..." only after 300 ms of a pending first load', () => {
    host.getRouterSnapshot.mockReturnValue(new Promise(() => {}));
    tab.attaching();
    jest.advanceTimersByTime(LOADING_DELAY_MS - 1);
    expect(tab.loadingShown).toBe(false);
    jest.advanceTimersByTime(1);
    expect(tab.loadingShown).toBe(true);
  });

  it('selects the deepest active route and maps the tree', async () => {
    await start();
    expect(tab.selectedId).toBe('//users/:id');
    expect(tab.items[0].label).toBe('(root)');
    const users = tab.items[0].children[0];
    expect(users).toMatchObject({ label: 'users/:id', current: 'location', describedBy: 'route-active-desc', highlightId: 'aui-17' });
    expect(users.badges).toEqual([{ text: 'user-detail', word: 'user-detail' }]);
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

  it('builds history rows with kinds, duration by id, error message and count', async () => {
    await start();
    expect(tab.historyEmpty).toBe(true);
    expect(tab.subTabs[1].label).toBe('History 0');
    shell.push(nav('start', 7, 1000), nav('end', 7, 1070), nav('cancel', 8, 1100, { instructions: 'admin' }), nav('error', 9, 1200, { instructions: 'nope', error: 'no route' }));
    expect(tab.history.map((h) => h.kind)).toEqual(['start', 'end', 'cancel', 'error']);
    expect(tab.history[0].extra).toBe('api');
    expect(tab.history[1].extra).toBe('70 ms');
    expect(tab.history[3]).toMatchObject({ isError: true, extra: 'no route', instructions: 'nope' });
    expect(tab.history[2].isCancel).toBe(true);
    expect(tab.history[0].channel).toBe('au:router:navigation-start');
    expect(tab.subTabs[1].label).toBe('History 4');
    tab.clearHistory();
    expect(tab.history).toEqual([]);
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
    await tab.go();
    expect(host.routerLoad).not.toHaveBeenCalled();
    tab.navigateValue = '  /users/2 ';
    expect(tab.canGo).toBe(true);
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

  it('reports a navigation that did not start within 5 s', async () => {
    await start();
    tab.navigateValue = '/slow';
    await tab.go();
    jest.advanceTimersByTime(LOAD_START_TIMEOUT_MS);
    expect(tab.result).toEqual({ kind: 'error', text: 'Navigation to /slow did not start' });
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

  it('selects the active route matching a history row', async () => {
    await start();
    tab.select('//about');
    shell.push(nav('end', 1, 0, { instructions: 'users/2' }));
    tab.selectHistory(tab.history[0]);
    expect(tab.selectedId).toBe('//users/:id');
  });
});

const TabElement = await defineElement('router-tab', RouterTab, 'src/panel/tabs/router-tab.html');
const elements = await Promise.all([
  defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  defineElement('tab-bar', TabBar, 'src/sidebar/components/tab-bar.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
]);

async function settle() {
  for (let i = 0; i < 4; i++) await Promise.resolve();
  await tasksSettled();
}

async function render(host = makeHost()) {
  const shell = makeShell();
  const highlight = { enter: mock(), leave: mock(), focus: mock(), blur: mock(), register: mock(), unregister: mock(), release: mock() };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class {
      tab = TabElement;
      shell = shell;
    },
    [TabElement, ...elements, HighlightSource, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, new Announcer()), Registration.instance(IHighlightService, highlight)]
  );
  await fixture.startPromise;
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

  it('renders the tree with roles, one tab stop and aria-current on the deepest active route only', async () => {
    const { root, stop } = await render();
    const tree = root.querySelector('[role="tree"]')!;
    expect(tree.getAttribute('aria-label')).toBe('Routes');
    const items = [...root.querySelectorAll('[role="treeitem"]')];
    expect(items.map((i) => i.getAttribute('aria-current'))).toEqual([null, 'location', null, null]);
    expect(items.map((i) => i.getAttribute('aria-describedby'))).toEqual(['route-active-desc', 'route-active-desc', null, null]);
    expect(root.querySelector('#route-active-desc')!.textContent).toBe('active');
    expect(root.querySelectorAll('[role="treeitem"][tabindex="0"]')).toHaveLength(1);
    expect(root.querySelector('.router-header')!.textContent).toContain('/users/2');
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
    const { root, stop } = await render();
    const region = (name: string) => root.querySelector(`[role="region"][aria-label="${name}"]`)!;
    expect(region('Route').textContent).toContain('users/2');
    expect(region('Route').textContent).toContain('user-detail');
    expect(region('Params').textContent).toContain('id');
    expect(region('Query params').textContent).toContain('posts');
    expect(region('Data').textContent).toContain('section');
    expect(root.querySelectorAll('.property-value.editable')).toHaveLength(0);
    await stop(true);
  });

  it('Shift+Enter in the tree prefills the input and Alt+C selects in Components', async () => {
    const { root, shell, stop } = await render();
    const current = root.querySelector('[role="treeitem"][aria-current="location"]') as HTMLElement;
    key(current, 'Enter', { shiftKey: true });
    await settle();
    expect((root.querySelector('input[aria-label="Navigate to path"]') as HTMLInputElement).value).toBe('/users/2');
    key(current, 'c', { altKey: true });
    expect(shell.selectComponent.mock.calls).toEqual([['aui-17']]);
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
