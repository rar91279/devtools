import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { OverviewTab, TREE_COALESCE_MS, appCards } from '@/panel/tabs/overview-tab';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { AppSummary, ComponentNode } from '@/shared/types';
import { defineElement } from './helpers';

const TabElement = await defineElement('overview-tab', OverviewTab, 'src/panel/tabs/overview-tab.html');
const deps = [
  await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
];

const node = (componentId: string, name: string, kind: ComponentNode['kind'] = 'custom-element', children: ComponentNode[] = []): ComponentNode =>
  ({ componentId, name, kind, children, containerless: false, inShadowRoot: false, appIndex: 0 });

const APPS: AppSummary[] = [
  { version: 2, host: 'app', startedAt: 1, rootId: 'aui-1', router: true, stores: ['default'], plugins: ['i18n'] },
  { version: 2, host: 'second-app', startedAt: 2, rootId: 'aui-9', router: false, stores: [], plugins: [] },
];
const ROOTS = [
  node('aui-1', 'app', 'custom-element', [node('aui-2', 'nav-bar', 'custom-element', [node('aui-3', 'tooltip', 'custom-attribute'), node('aui-4', 'if', 'template-controller', [node('aui-5', 'card')])])]),
  node('aui-9', 'second-app'),
];
const route = (id: string, children: any[] = []) => ({ id, children });

function makeHost(apps: unknown = APPS) {
  return {
    frameURL: null,
    getApps: mock(async () => apps),
    getComponentTreeV2: mock(async () => ({ version: 2, apps: ROOTS, generatedAt: 0 })),
    getRouterSnapshot: mock(async () => ({ status: 'ok', current: null, isNavigating: false, tree: route('root', [route('a'), route('b', [route('c')])]) })),
  };
}

async function render(host = makeHost(), active = true) {
  let treeListener: () => void = () => {};
  const shell = {
    activeTab: active ? 'overview' : 'components',
    overviewTab: null as OverviewTab | null,
    onTreeChanged: (fn: () => void) => ((treeListener = fn), () => {}),
    selectComponent: mock((_id: string) => {}),
    showTab: mock((_id: string) => {}),
  };
  const fixture = createFixture(
    '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
    class { tab = TabElement; shell = shell; },
    [TabElement, ...deps, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host)]
  );
  await fixture.startPromise;
  await settle();
  return Object.assign(fixture, { host, shell, fire: () => treeListener() });
}

async function settle() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
  await tasksSettled();
}

const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();
const cards = (root: Element) => [...root.querySelectorAll('.overview-card')] as HTMLElement[];
const button = (root: Element, label: string) => [...root.querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;

describe('appCards', () => {
  it('counts custom elements and custom attributes, not template controllers', () => {
    expect(appCards(APPS, ROOTS, 3)[0].counts).toBe('3 custom elements, 1 custom attribute');
  });

  it('puts the route count on the app with the router and plain words on the rest', () => {
    const [first, second] = appCards(APPS, ROOTS, 3);
    expect([first.router, first.stores, first.plugins, first.root]).toEqual(['Router, 3 routes', 'default', 'i18n', 'app']);
    expect([second.router, second.stores, second.plugins, second.counts]).toEqual(['No router', 'No store', 'None', '1 custom element, 0 custom attributes']);
  });

  it('pairs each app with its own root, not the root at the same index', () => {
    const [pending, started] = appCards([{ ...APPS[0], rootId: undefined }, { ...APPS[1], rootId: 'aui-1' }], [ROOTS[0]], null);
    expect([pending.root, pending.rootId, started.root, started.rootId]).toEqual(['<app>', null, 'app <second-app>', 'aui-1']);
  });

  it('names the host tag when it differs from the root', () => {
    expect(appCards([{ ...APPS[0], host: 'div' }], ROOTS, null)[0].root).toBe('app <div>');
  });
});

describe('OverviewTab', () => {
  it('shows one card per app', async () => {
    const { appHost, stop } = await render();
    expect(cards(appHost).map((card) => card.getAttribute('aria-label'))).toEqual(['App 1', 'App 2']);
    expect(text(cards(appHost)[0])).toContain('Router, 3 routes');
    expect(text(cards(appHost)[1])).toContain('No router');
    expect(text(cards(appHost)[1])).toContain('No store');
    await stop(true);
  });

  it('keeps the newest read when an older one answers last', async () => {
    const host = makeHost();
    const { appHost, component, stop } = await render(host);
    let answerOld!: (apps: unknown) => void;
    host.getApps.mockImplementationOnce(() => new Promise((resolve) => (answerOld = resolve)));
    const older = component.shell.overviewTab!.load();
    host.getApps.mockImplementationOnce(async () => [APPS[1]]);
    await component.shell.overviewTab!.load();
    answerOld(APPS);
    await older;
    await settle();
    expect(cards(appHost)).toHaveLength(1);
    await stop(true);
  });

  it('selects the root in Components from Show root', async () => {
    const { appHost, shell, stop } = await render();
    button(cards(appHost)[1], 'Show root').click();
    expect(shell.selectComponent).toHaveBeenCalledWith('aui-9');
    await stop(true);
  });

  it('links the router and the store to their tabs', async () => {
    const { appHost, shell, stop } = await render();
    button(cards(appHost)[0], 'Router, 3 routes').click();
    button(cards(appHost)[0], 'default').click();
    expect(shell.showTab.mock.calls.map(([id]) => id)).toEqual(['router', 'store']);
    expect(button(cards(appHost)[1], 'No router')).toBeUndefined();
    await stop(true);
  });

  it('shows the empty state without an app', async () => {
    const { appHost, stop } = await render(makeHost([]));
    expect(text(appHost.querySelector('.empty')!)).toBe('No Aurelia app on this page');
    await stop(true);
  });

  it('reads again when the tree changes', async () => {
    const host = makeHost();
    const { fire, stop } = await render(host);
    fire();
    await new Promise((done) => setTimeout(done, TREE_COALESCE_MS + 50));
    await settle();
    expect(host.getApps).toHaveBeenCalledTimes(2);
    await stop(true);
  });

  it('reads only while shown', async () => {
    const host = makeHost();
    const { shell, stop } = await render(host, false);
    expect(host.getApps).not.toHaveBeenCalled();
    shell.activeTab = 'overview';
    shell.overviewTab!.onTabActive();
    await settle();
    expect(host.getApps).toHaveBeenCalledTimes(1);
    await stop(true);
  });
});
