import { describe, it, expect, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { NO_VERSION_PROOF, OverviewTab, TREE_COALESCE_MS, appCards, firstRunHint, pageStatus } from '@/panel/tabs/overview-tab';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { AppSummary, ComponentNode, InspectedFrame } from '@/shared/types';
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
    getErrorCounts: mock(async (): Promise<Record<string, number>> => ({})),
    getPackageVersions: mock(async (): Promise<Record<string, { version: string; url: string; installed?: true }>> => ({})),
    getUnknownElements: mock(async (): Promise<unknown> => []),
    getRouterSnapshot: mock(async () => ({ status: 'ok', current: { path: 'users', url: 'users', title: null }, isNavigating: false, tree: route('root', [route('a'), route('b', [route('c')])]) })),
  };
}

async function render(host = makeHost(), active = true) {
  let treeListener: () => void = () => {};
  const shell = {
    activeTab: active ? 'overview' : 'components',
    overviewTab: null as OverviewTab | null,
    tabs: [{ id: 'timeline', recording: false }, { id: 'profiler', recording: false }],
    barTabs: [{ id: 'plugins' }] as { id: string }[],
    frames: [] as InspectedFrame[],
    selectedFrame: null,
    onTreeChanged: (fn: () => void) => ((treeListener = fn), () => {}),
    selectComponent: mock((_id: string) => {}),
    showTab: mock((_id: string) => {}),
    searchComponents: mock((_text: string) => {}),
    firstRunHint: false,
    hideFirstRunHint: mock(() => {}),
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
const cards = (root: Element) => [...root.querySelectorAll('.overview-app')] as HTMLElement[];
const button = (root: Element, label: string) => [...root.querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;

describe('appCards', () => {
  const ROUTER = { path: 'users', routes: 3 };

  it('counts the way the Components toolbar does', () => {
    expect(appCards(APPS, ROOTS, null, {})[0].counts).toBe('3 components · 1 attribute');
    expect(appCards(APPS, ROOTS, null, {})[1].counts).toBe('1 component');
  });

  it('names each section by its root and leaves out facts that do not exist', () => {
    const [first, second] = appCards(APPS, ROOTS, ROUTER, {});
    expect([first.name, first.hostTag, first.version, first.path, first.routes, first.stores, first.plugins, first.label]).toEqual(['app', null, 'Aurelia 2', '/users', '3 routes', '1 store · default', ['i18n'], 'app app']);
    expect([second.name, second.path, second.router, second.stores, second.plugins]).toEqual(['second-app', null, false, '', []]);
    expect(second).not.toHaveProperty('bare');
  });

  it('counts and names the stores', () => {
    expect(appCards([{ ...APPS[0], stores: ['default', 'cart'] }], ROOTS, null, {})[0].stores).toBe('2 stores · default, cart');
  });

  it('always shows the major, and says why the exact version is unknown', () => {
    expect(appCards([APPS[0], { ...APPS[1], version: 1 }], ROOTS, null, {}).map((card) => card.version)).toEqual(['Aurelia 2', 'Aurelia 1']);
    expect(appCards([APPS[0]], ROOTS, null, {}).map((card) => [card.version, card.versionTitle, card.libraries])).toEqual([['Aurelia 2', NO_VERSION_PROOF, null]]);
    expect(appCards(APPS, ROOTS, null, {})[1].versionTitle).toBe('This page has more than one Aurelia 2 app, so the exact version of each is not certain.');
  });

  it('shows the exact version a script URL proves for apps of that major, with the source in the title', () => {
    const url = 'https://ga.jspm.io/npm:aurelia-framework@1.4.1/dist/native-modules/aurelia-framework.js';
    const versions = { 'aurelia-framework': { version: '1.4.1', url } };
    const [v2, v1] = appCards([APPS[0], { ...APPS[1], version: 1 }], ROOTS, null, {}, versions);
    expect([v1.version, v1.versionTitle]).toEqual(['Aurelia 1.4.1', `From aurelia-framework in ${url}`]);
    expect([v2.version, v2.versionTitle]).toEqual(['Aurelia 2', NO_VERSION_PROOF]);
    expect(appCards([APPS[0]], ROOTS, null, {}, versions)[0].version).toBe('Aurelia 2');
  });

  it('shows a proven version on a single-app page', () => {
    const url = 'https://cdn.jsdelivr.net/npm/@aurelia/runtime-html@2.0.0-rc.2/dist/esm/index.mjs';
    const versions = { '@aurelia/runtime-html': { version: '2.0.0-rc.2', url } };
    const [card] = appCards([APPS[0]], ROOTS, null, {}, versions);
    expect([card.version, card.versionTitle]).toEqual(['Aurelia 2.0.0-rc.2', `From @aurelia/runtime-html in ${url}`]);
  });

  it('shows the route only on the app the router snapshot belongs to', () => {
    const apps = [{ ...APPS[0] }, { ...APPS[1], router: true }];
    const [first, second] = appCards(apps, ROOTS, ROUTER, {});
    expect([first.path, second.path, second.router]).toEqual(['/users', null, true]);
  });

  it('sums lifecycle errors over the app tree', () => {
    const [first, second] = appCards(APPS, ROOTS, null, { 'aui-2': 2, 'aui-5': 1, 'aui-77': 4 });
    expect([first.errors, second.errors]).toEqual(['3 errors', null]);
  });

  it('pairs each app with its own root, not the root at the same index', () => {
    const [pending, started] = appCards([{ ...APPS[0], rootId: undefined }, { ...APPS[1], rootId: 'aui-1' }], [ROOTS[0]], null, {});
    expect([pending.name, pending.notStarted, pending.rootId, started.name, started.hostTag, started.rootId]).toEqual(['<app>', true, null, 'app', '<second-app>', 'aui-1']);
  });
});

describe('pageStatus', () => {
  it('says a quiet page is quiet', () => {
    expect(pageStatus([], [])).toEqual([]);
  });

  it('links recording tabs', () => {
    const items = pageStatus([{ id: 'timeline', recording: true }, { id: 'profiler', recording: true }], []);
    expect(items.map((item) => [item.text, item.tab])).toEqual([['Timeline is recording', 'timeline'], ['Profiler is recording', 'profiler']]);
  });

  it('names the iframe apps', () => {
    const frames: InspectedFrame[] = [
      { url: null, label: 'Top frame (no Aurelia)', title: '', apps: 0, version: null, inspectable: true },
      { url: 'http://x/child.html', label: 'child.html', title: '', apps: 1, version: 2, inspectable: true },
      { url: 'http://y/', label: 'y (cannot inspect)', title: '', apps: 0, version: null, inspectable: false },
    ];
    expect(pageStatus([], frames).map((item) => item.text)).toEqual(['1 app in child.html']);
  });
});

describe('OverviewTab', () => {
  it('shows one section per app, named by its root', async () => {
    const { appHost, stop } = await render();
    expect(cards(appHost).map((card) => text(card.querySelector('.overview-header')!))).toEqual(['app Aurelia 2', 'second-app Aurelia 2']);
    expect(text(appHost)).not.toContain('Libraries');
    expect(cards(appHost).map((card) => card.getAttribute('aria-label'))).toEqual(['app app', 'second-app app']);
    expect(text(cards(appHost)[0])).toContain('Route /users 3 routes');
    expect(text(cards(appHost)[1])).not.toContain('No router');
    expect(text(appHost)).not.toMatch(/App 1|None|Version/);
    await stop(true);
  });

  it('reads the proven Aurelia version into the app headers', async () => {
    const host = makeHost();
    const url = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs';
    host.getPackageVersions.mockImplementation(async () => ({ aurelia: { version: '2.0.0-rc.2', url } }));
    const { appHost, stop } = await render(host);
    const versions = cards(appHost).map((card) => card.querySelector('.overview-header .overview-muted'));
    expect(versions.map((span) => [span?.textContent, span?.getAttribute('title')])).toEqual([['Aurelia 2.0.0-rc.2', `From aurelia in ${url}`], ['Aurelia 2.0.0-rc.2', `From aurelia in ${url}`]]);
    expect(host.getApps).toHaveBeenCalledTimes(1);
    expect(host.getPackageVersions).toHaveBeenCalledWith(host.getApps.mock.results[0].value);
    await stop(true);
  });

  it('lists the installed libraries and sets a differing version apart in words', async () => {
    const host = makeHost([APPS[0]]);
    const installed = (version: string) => ({ version, url: 'http://localhost:5199/x/package.json', installed: true as const });
    host.getPackageVersions.mockImplementation(async () => ({ aurelia: installed('2.0.0'), '@aurelia/state': installed('2.0.0'), '@aurelia/router': installed('2.0.0-rc.2') }));
    const { appHost, stop } = await render(host);
    const card = cards(appHost)[0];
    expect(card.querySelector('.overview-header .overview-muted')!.getAttribute('title')).toBe('Installed: aurelia 2.0.0');
    expect(text(card)).toContain('Libraries state 2.0.0 router 2.0.0-rc.2 differs');
    expect([...card.querySelectorAll('.overview-mixed')].map((el) => el.getAttribute('title'))).toEqual(['@aurelia/router is 2.0.0-rc.2, but Aurelia is 2.0.0. Mixed versions can cause errors.']);
    await stop(true);
  });

  it.each([
    ['Aurelia 2 apps', APPS, 'https://docs.aurelia.io'],
    ['only Aurelia 1 apps', [{ ...APPS[0], version: 1 }], 'https://aurelia.io/docs'],
    ['both', [APPS[0], { ...APPS[1], version: 1 }], 'https://docs.aurelia.io'],
    ['no app yet', [], 'https://docs.aurelia.io'],
  ])('ends with the Aurelia links for %s', async (_label, apps, docs) => {
    const { appHost, stop } = await render(makeHost(apps));
    const last = appHost.querySelector('.overview-tab')!.lastElementChild!;
    expect([...last.querySelectorAll('a')].map((a) => [text(a), a.getAttribute('href'), a.target, a.rel])).toEqual([
      ['Aurelia home page', 'https://aurelia.io', '_blank', 'noopener noreferrer'],
      ['Aurelia docs', docs, '_blank', 'noopener noreferrer'],
    ]);
    await stop(true);
  });

  it('reads Hydrated in the header of a hydrated app only', async () => {
    const { appHost, stop } = await render(makeHost([{ ...APPS[0], hydrated: true }, APPS[1]]));
    const headers = cards(appHost).map((card) => text(card.querySelector('.overview-header')!));
    expect(headers).toEqual(['app Hydrated Aurelia 2', 'second-app Aurelia 2']);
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

  it('selects the root in Components from the counts text', async () => {
    const { appHost, shell, stop } = await render();
    expect(text(appHost)).not.toContain('Show root');
    button(cards(appHost)[1], '1 component').click();
    expect(shell.selectComponent).toHaveBeenCalledWith('aui-9');
    await stop(true);
  });

  it('links the routes, the store and the errors to their tabs', async () => {
    const host = makeHost();
    host.getErrorCounts.mockImplementation(async () => ({ 'aui-2': 2 }));
    const { appHost, shell, stop } = await render(host);
    button(cards(appHost)[0], '3 routes').click();
    button(cards(appHost)[0], '1 store · default').click();
    button(cards(appHost)[0], 'i18n').click();
    button(cards(appHost)[0], '2 errors').click();
    expect(shell.showTab.mock.calls.map(([id]) => id)).toEqual(['router', 'store', 'plugins']);
    expect(shell.searchComponents).toHaveBeenCalledWith('has:errors');
    expect(text(cards(appHost)[1])).not.toContain('error');
    await stop(true);
  });

  it('links i18n and Validation to their own tabs when shown, other plugins to Plugins', async () => {
    const host = makeHost([{ ...APPS[0], plugins: ['i18n', 'Validation', 'Cart'] }]);
    const { appHost, shell, stop } = await render(host);
    const card = cards(appHost)[0];
    expect(button(card, 'i18n').title).toBe('Show i18n in the Plugins tab');
    shell.barTabs = [{ id: 'plugins' }, { id: 'i18n' }, { id: 'validation' }];
    await settle();
    expect(['i18n', 'Validation', 'Cart'].map((name) => button(card, name).title)).toEqual(['Show i18n in the i18n tab', 'Show Validation in the Validation tab', 'Show Cart in the Plugins tab']);
    for (const name of ['i18n', 'Validation', 'Cart']) button(card, name).click();
    expect(shell.showTab.mock.calls.map(([id]) => id)).toEqual(['i18n', 'validation', 'plugins']);
    await stop(true);
  });

  it('shows lifecycle errors only on the app section, not under This page', async () => {
    const host = makeHost();
    host.getErrorCounts.mockImplementation(async () => ({ 'aui-2': 2 }));
    const { appHost, shell, stop } = await render(host);
    expect(appHost.querySelector('[aria-label="This page"]')).toBeNull();
    expect(text(appHost)).not.toContain('lifecycle error');
    button(cards(appHost)[0], '2 errors').click();
    expect(shell.searchComponents).toHaveBeenCalledWith('has:errors');
    await stop(true);
  });

  it('hides the page status while idle and follows the Timeline recording flag', async () => {
    const { appHost, shell, stop } = await render();
    const page = () => text(appHost.querySelector('[aria-label="This page"]')!);
    expect(appHost.querySelector('[aria-label="This page"]')).toBeNull();
    expect(text(appHost)).not.toContain('nothing recording');
    shell.tabs[0].recording = true;
    await settle();
    expect(page()).toBe('This page Timeline is recording Timeline');
    button(appHost.querySelector('[aria-label="This page"]')!, 'Timeline').click();
    expect(shell.showTab).toHaveBeenCalledWith('timeline');
    await stop(true);
  });

  it('Unregistered element: names the tag and the component, whose link selects it', async () => {
    const host = makeHost();
    host.getUnknownElements.mockImplementation(async () => [{ tag: 'user-crad', componentId: 'aui-1', componentName: 'app', count: 2 }, { tag: 'nav-baar', componentId: 'aui-5', componentName: 'card', count: 1 }]);
    const { appHost, shell, stop } = await render(host);
    const items = [...appHost.querySelectorAll('[aria-label="This page"] li')];
    expect(items.map(text)).toEqual(['<user-crad> in app is not registered app', '<nav-baar> in card is not registered card']);
    expect(items.map((item) => item.querySelector('[title]')!.getAttribute('title'))).toEqual([
      'No component of this name is registered, so it renders nothing (2 on the page). Import or register it, or check the spelling.',
      'No component of this name is registered, so it renders nothing (1 on the page). Import or register it, or check the spelling.',
    ]);
    const link = items[0].querySelector('button')!;
    expect(link.title).toBe('Select app in Components');
    link.click();
    expect(shell.selectComponent).toHaveBeenCalledWith('aui-1');
    expect(shell.showTab).not.toHaveBeenCalled();
    await stop(true);
  });

  it('shows no page status when the page runs a hook without the unregistered elements read', async () => {
    const host = makeHost();
    host.getUnknownElements.mockImplementation(async () => ({ error: 'unavailable' }));
    const { appHost, stop } = await render(host);
    expect(cards(appHost)).toHaveLength(2);
    expect(appHost.querySelector('[aria-label="This page"]')).toBeNull();
    await stop(true);
  });

  it('First open: shows the first-run hint above the apps with Dismiss', async () => {
    const { appHost, shell, stop } = await render();
    expect(appHost.querySelector('.overview-hint')).toBeNull();
    shell.firstRunHint = true;
    await settle();
    const hint = appHost.querySelector('.overview-hint')!;
    expect(hint.getAttribute('role')).toBe('note');
    expect(hint.nextElementSibling!.classList.contains('overview-app')).toBe(true);
    expect(text(hint)).toBe('Alt+P picks a component. Ctrl+K finds any tab or component. Dismiss');
    const dismiss = hint.querySelector('button')!;
    expect(dismiss.getAttribute('aria-label')).toBe('Dismiss the hint');
    dismiss.click();
    expect(shell.hideFirstRunHint).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('shows no first-run hint without an app', async () => {
    const { appHost, shell, stop } = await render(makeHost([]));
    shell.firstRunHint = true;
    await settle();
    expect(appHost.querySelector('.overview-hint')).toBeNull();
    await stop(true);
  });

  it('names Cmd+K in the first-run hint on macOS', () => {
    expect(firstRunHint(true)).toBe('Alt+P picks a component. Cmd+K finds any tab or component.');
    expect(firstRunHint(false)).toBe('Alt+P picks a component. Ctrl+K finds any tab or component.');
  });

  it('shows the empty state without an app', async () => {
    const { appHost, stop } = await render(makeHost([]));
    expect(text(appHost.querySelector('.empty')!)).toBe('No Aurelia app has started yet. Apps appear here when they start.');
    await stop(true);
  });

  it('has no toolbar and gives the status bar the app count and its Refresh', async () => {
    const host = makeHost();
    const { appHost, shell, stop } = await render(host);
    const tab = shell.overviewTab!;
    expect(appHost.querySelector('.pane-toolbar')).toBeNull();
    expect(tab.statusItems).toEqual(['2 apps']);
    shell.frames = [{ url: 'http://x/child.html', label: 'child.html', title: '', apps: 1, version: 2, inspectable: true }];
    expect(tab.statusItems).toEqual(['2 apps', '1 in iframes']);
    shell.frames = [{ url: null, label: 'top', title: '', apps: 3, version: 2, inspectable: true }, ...shell.frames];
    shell.selectedFrame = 'http://x/child.html';
    expect(tab.statusItems).toEqual(['2 apps', '3 in other frames']);
    shell.selectedFrame = null;
    expect(tab.statusRefresh.things).toBe('apps');
    await tab.statusRefresh.run();
    expect(host.getApps).toHaveBeenCalledTimes(2);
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

  it('reads the error counts again on every visit', async () => {
    const host = makeHost();
    const { appHost, shell, stop } = await render(host);
    shell.activeTab = 'components';
    shell.overviewTab!.onTabActive();
    host.getErrorCounts.mockImplementation(async () => ({ 'aui-2': 2 }));
    shell.activeTab = 'overview';
    shell.overviewTab!.onTabActive();
    await settle();
    expect(text(cards(appHost)[0])).toContain('2 errors');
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
