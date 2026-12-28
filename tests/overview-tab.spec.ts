import { describe, it, expect, jest, mock } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { NO_VERSION_PROOF, OverviewTab, TREE_COALESCE_MS, appCards, firstRunHint, pageStatus } from '@/panel/tabs/overview-tab';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { PackageVersions } from '@/shared/package-versions';
import type { Problem } from '@/shared/problems';
import type { AppSummary, ComponentNode, InspectedFrame, PluginInfo } from '@/shared/types';
import { defineElement } from './helpers';

const TabElement = await defineElement('overview-tab', OverviewTab, 'src/panel/tabs/overview-tab.html');
const deps = [
  await defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  await defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
];

const node = (componentId: string, name: string, kind: ComponentNode['kind'] = 'custom-element', children: ComponentNode[] = []): ComponentNode =>
  ({ componentId, name, kind, children, containerless: false, inShadowRoot: false, appIndex: 0 });

const APPS: AppSummary[] = [
  { version: 2, host: 'app', startedAt: 1, rootId: 'aui-1', router: true, stores: ['default'], plugins: ['i18n', 'Dialogs'] },
  { version: 2, host: 'second-app', startedAt: 2, rootId: 'aui-9', router: false, stores: [], plugins: [] },
];
const ROOTS = [
  node('aui-1', 'app', 'custom-element', [node('aui-2', 'nav-bar', 'custom-element', [node('aui-3', 'tooltip', 'custom-attribute'), node('aui-4', 'if', 'template-controller', [node('aui-5', 'card')])])]),
  node('aui-9', 'second-app'),
];
const route = (id: string, children: any[] = []) => ({ id, children });

const plugin = (id: string, label: string, builtIn = false, hasPanel = true): PluginInfo => ({ id, label, order: 0, builtIn, hasPanel, hasInspector: false, hasTimeline: false });
const I18N = plugin('au:i18n', 'i18n', true, false);
const DIALOGS = plugin('au:dialog', 'Dialogs', true);

function makeHost(apps: unknown = APPS, plugins: PluginInfo[] | { error: string } = [I18N, DIALOGS]) {
  return {
    getPlugins: mock(async () => plugins),
    getPluginPanels: mock(async () => []),
    frameURL: null,
    getApps: mock(async () => apps),
    getComponentTreeV2: mock(async () => ({ version: 2, apps: ROOTS, generatedAt: 0 })),
    getPackageVersions: mock(async (_apps: unknown): Promise<PackageVersions> => ({})),
    getRouterSnapshot: mock(async () => ({ status: 'ok', current: { path: 'users', url: 'users', title: null }, isNavigating: false, tree: route('root', [route('a'), route('b', [route('c')])]) })),
  };
}

async function render(host = makeHost(), active = true) {
  let treeListener: () => void = () => {};
  let pluginListener: () => void = () => {};
  const shell = {
    activeTab: active ? 'overview' : 'components',
    overviewTab: null as OverviewTab | null,
    tabs: [{ id: 'timeline', label: 'Timeline', recording: false }, { id: 'memory', label: 'Memory', recording: false }],
    barTabs: [{ id: 'plugins' }] as { id: string }[],
    frames: [] as InspectedFrame[],
    selectedFrame: null,
    problems: { rows: [] as Problem[], page: 1 },
    onTreeChanged: (fn: () => void) => ((treeListener = fn), () => {}),
    onActivations: () => () => {},
    selectComponent: mock((_id: string) => {}),
    showTab: mock((_id: string) => {}),
    showPlugin: mock((_id: string) => {}),
    onPluginsChanged: (fn: () => void) => ((pluginListener = fn), () => {}),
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
  return Object.assign(fixture, { host, shell, fire: () => treeListener(), pluginsChanged: () => pluginListener() });
}

async function settle() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
  await tasksSettled();
}

const problem = (key: string, severity: Problem['severity'], componentId: string | null = null) => ({ key, severity, componentId }) as Problem;
const tiles = (root: Element) => [...root.querySelectorAll('.overview-tile')].map((el) => el.getAttribute('aria-label'));
const tileOf = (root: Element, id: string) => [...root.querySelectorAll<HTMLButtonElement>('.overview-tile')].find((el) => el.getAttribute('aria-label')!.startsWith(id))!;
const heading = (root: Element) => ((h1) => [text(h1), h1.getAttribute('title') ?? ''])(root.querySelector('h1')!);
const text = (el: Element) => el.textContent!.replace(/\s+/g, ' ').trim();
const cards = (root: Element) => [...root.querySelectorAll('.overview-app')] as HTMLElement[];
const button = (root: Element, label: string) => [...root.querySelectorAll('button')].find((b) => text(b) === label) as HTMLButtonElement;

describe('appCards', () => {
  const ROUTER = { path: 'users', routes: 3 };

  const names = (card: ReturnType<typeof appCards>[number]) => card.tiles.map((tile) => tile.name);

  it('counts the way the Components toolbar does', () => {
    expect(appCards(APPS, ROOTS).map((card) => card.counts)).toEqual(['3 components · 1 attribute', '1 component']);
    // the router's link attributes, which the tree does not list either
    const linked = [{ ...ROOTS[0], children: [...ROOTS[0].children, node('aui-20', APPS[0].version === 1 ? 'route-href' : 'load', 'custom-attribute')] }, ROOTS[1]];
    expect(appCards(APPS, linked)[0].counts).toBe('3 components · 1 attribute');
  });

  it('names each section by its root and leaves out tiles that would show 0', () => {
    const [first, second] = appCards(APPS, ROOTS, ROUTER, undefined, [I18N, DIALOGS]);
    expect([first.name, first.hostTag, first.label, first.plugins.map(({ label }) => label), names(first)]).toEqual(['app', null, 'app app', ['Dialogs'], ['Components, 3', 'Routes, 3, at /users', 'Stores, 1']]);
    expect([second.name, second.plugins, names(second)]).toEqual(['second-app', [], ['Components, 1']]);
  });

  it('counts and names the stores', () => {
    const [card] = appCards([{ ...APPS[0], stores: ['default', 'cart'] }], ROOTS);
    expect([card.stores, names(card).at(-1)]).toEqual(['2 stores · default, cart', 'Stores, 2, default, cart']);
  });

  it('keeps what a tile leaves out in its title: a single store and the home route', () => {
    const titles = (path: string | null) => appCards([APPS[0]], ROOTS, { path, routes: 3 })[0].tiles.map(({ detail, title }) => [detail, title]);
    expect(titles('users/1')).toEqual([['', 'Show the tree in the Components tab'], ['at /users/1', 'Show the routes in the Router tab, now at /users/1'], ['', 'Show the state in the Store tab: default']]);
    for (const home of ['', '/']) expect(titles(home)[1]).toEqual(['', 'Show the routes in the Router tab, now at /']);
    expect(titles(null)[1]).toEqual(['', 'Show the routes in the Router tab']);
  });

  it('shows the routes only on the app the router snapshot belongs to', () => {
    const cards = appCards([APPS[0], { ...APPS[1], router: true }], ROOTS, ROUTER);
    expect(cards.map((card) => card.tiles.some((tile) => tile.id === 'router'))).toEqual([true, false]);
  });

  it('counts the components that are still activating, from the earliest known start', () => {
    const pending = (id: string, more: Partial<ComponentNode>) => ({ ...node(id, 'slow-panel'), ...more });
    const activating = (children: ComponentNode[]) => appCards([APPS[0]], [node('aui-1', 'app', 'custom-element', children)])[0].activating;
    expect(activating([pending('p1', { pendingSince: 900 }), pending('p2', { pendingSince: 500 }), pending('p3', { pending: true })])).toEqual({ count: 3, since: 500 });
    expect(activating([pending('p1', { pending: true })])).toEqual({ count: 1, since: null });
    expect(activating([])).toBeNull();
  });

  it('knows the app of every component', () => {
    const owners = new Map<string, number>();
    appCards(APPS, ROOTS, null, owners);
    expect([owners.get('aui-5'), owners.get('aui-9'), owners.get('aui-77')]).toEqual([0, 1, undefined]);
  });

  it('pairs each app with its own root, not the root at the same index', () => {
    const [pending, started] = appCards([{ ...APPS[0], rootId: undefined }, { ...APPS[1], rootId: 'aui-1' }], [ROOTS[0]]);
    expect([pending.name, pending.notStarted, pending.rootId, started.name, started.hostTag, started.rootId]).toEqual(['<app>', true, null, 'app', '<second-app>', 'aui-1']);
  });
});

describe('pageStatus', () => {
  it('says a quiet page is quiet', () => {
    expect(pageStatus([], [])).toEqual([]);
  });

  it('links recording tabs', () => {
    const items = pageStatus([{ id: 'components', label: 'Components' }, { id: 'timeline', label: 'Timeline', recording: true }, { id: 'profiler', label: 'Profiler', recording: true }, { id: 'memory', label: 'Memory', recording: true }, { id: 'i18n', label: 'i18n', recording: true }], []);
    expect(items.map((item) => [item.text, item.tab, item.link])).toEqual([['Timeline is recording', 'timeline', 'Timeline'], ['Profiler is recording', 'profiler', 'Profiler'], ['Memory is recording', 'memory', 'Memory'], ['i18n is recording', 'i18n', 'i18n']]);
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
    expect(cards(appHost).map((card) => text(card.querySelector('.overview-header')!))).toEqual(['app', 'second-app']);
    expect(cards(appHost).map((card) => card.getAttribute('aria-label'))).toEqual(['app app', 'second-app app']);
    expect(cards(appHost).map(tiles)).toEqual([['Components, 3', 'Routes, 3, at /users', 'Stores, 1'], ['Components, 1']]);
    expect(text(appHost)).not.toMatch(/App 1|None|Version|No router|Libraries|activating|Vite|localhost/);
    await stop(true);
  });

  it('starts with the logo, the major and one sentence', async () => {
    const { appHost, stop } = await render();
    const hero = appHost.querySelector('.overview-tab')!.firstElementChild!;
    const logo = hero.querySelector('img')!;
    expect([hero.className, logo.getAttribute('src'), logo.getAttribute('alt')]).toEqual(['overview-hero', 'images/128.png', '']);
    expect(text(hero.querySelector('.overview-intro')!)).toStartWith('Aurelia 2 Simple. Powerful. Unobtrusive.');
    await stop(true);
  });

  const HOME = ['Home page', 'https://aurelia.io'];
  const GITHUB = ['GitHub', 'https://github.com/aurelia/aurelia'];
  const COMMUNITY = ['Community', 'https://discourse.aurelia.io'];
  const DOCS = ['Docs', 'https://docs.aurelia.io'];
  it.each([
    ['Aurelia 2 apps', APPS, 'Aurelia 2', [HOME, DOCS, GITHUB, COMMUNITY]],
    ['only Aurelia 1 apps', [{ ...APPS[0], version: 1 }], 'Aurelia 1', [HOME, ['Docs', 'https://aurelia.io/docs'], ['GitHub', 'https://github.com/aurelia/framework'], COMMUNITY]],
    ['both', [{ ...APPS[0], version: 1 }, APPS[1]], 'Aurelia', [HOME, ['Aurelia 2 docs', 'https://docs.aurelia.io'], ['Aurelia 1 docs', 'https://aurelia.io/docs'], GITHUB, COMMUNITY]],
    ['no app yet', [], 'Aurelia', [HOME, DOCS, GITHUB, COMMUNITY]],
  ])('heads the page and links to Aurelia for %s', async (_label, apps, heading, links) => {
    const { appHost, stop } = await render(makeHost(apps));
    const h1 = appHost.querySelector('h1')!;
    expect(text(h1)).toBe(heading);
    expect(h1.hasAttribute('title')).toBe(heading !== 'Aurelia');
    const anchors = [...appHost.querySelectorAll<HTMLAnchorElement>('.overview-links a')];
    expect(anchors.map((a) => [text(a), a.getAttribute('href')!])).toEqual(links);
    expect(anchors.every((a) => a.target === '_blank' && a.rel === 'noopener noreferrer')).toBe(true);
    await stop(true);
  });

  it('draws the tiles before the versions arrive, then fills in heading and libraries', async () => {
    const host = makeHost([APPS[0]]);
    const url = 'https://cdn.jsdelivr.net/npm/aurelia@2.0.0-rc.2/dist/native-modules/index.mjs';
    let answer!: (read: PackageVersions) => void;
    host.getPackageVersions.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const { appHost, stop } = await render(host);
    expect(tiles(appHost)).toHaveLength(3);
    expect(heading(appHost)).toEqual(['Aurelia 2', NO_VERSION_PROOF]);
    expect(appHost.querySelector('.overview-libraries')).toBeNull();
    const tile = tileOf(appHost, 'Routes');
    answer({ aurelia: { version: '2.0.0-rc.2', url }, '@aurelia/state': { version: '2.0.0-rc.2', url } });
    await settle();
    expect(heading(appHost)).toEqual(['Aurelia 2.0.0-rc.2', `From aurelia in ${url}`]);
    expect(text(appHost.querySelector('.overview-libraries')!)).toBe('Libraries (1), all 2.0.0-rc.2 state');
    expect(tileOf(appHost, 'Routes') === tile).toBe(true);
    expect(host.getApps).toHaveBeenCalledTimes(1);
    expect(host.getPackageVersions).toHaveBeenCalledWith(host.getApps.mock.results[0].value);
    await stop(true);
  });

  it('forgets the versions of the page before', async () => {
    const host = makeHost([APPS[0]]);
    host.getPackageVersions.mockImplementationOnce(async () => ({ aurelia: { version: '2.0.0', url: 'x' } }));
    const { appHost, shell, stop } = await render(host);
    expect(heading(appHost)[0]).toBe('Aurelia 2.0.0');
    host.getPackageVersions.mockImplementation(() => new Promise(() => {}));
    void shell.overviewTab!.load();
    await settle();
    expect(heading(appHost)[0]).toBe('Aurelia 2.0.0');
    shell.problems.page++;
    void shell.overviewTab!.load();
    await settle();
    expect(heading(appHost)[0]).toBe('Aurelia 2');
    await stop(true);
  });

  it('says why two apps of one major have no exact version', async () => {
    const { appHost, stop } = await render();
    expect(heading(appHost)[1]).toBe('This page has more than one Aurelia 2 app, so the exact version of each is not certain.');
    await stop(true);
  });

  it('shows the version on each app when the majors differ', async () => {
    const host = makeHost([APPS[0], { ...APPS[1], version: 1 }]);
    host.getPackageVersions.mockImplementation(async () => ({ 'aurelia-framework': { version: '1.4.1', url: 'x' } }));
    const { appHost, stop } = await render(host);
    expect(heading(appHost)).toEqual(['Aurelia', '']);
    const versions = cards(appHost).map((card) => card.querySelector('.overview-version')!);
    expect(versions.map((el) => [text(el), el.getAttribute('title')])).toEqual([['Aurelia 2', NO_VERSION_PROOF], ['Aurelia 1.4.1', 'From aurelia-framework in x']]);
    await stop(true);
  });

  it('lists the installed libraries and marks the one of another version', async () => {
    const host = makeHost([APPS[0]]);
    const installed = (version: string) => ({ version, url: 'http://localhost:5199/x/package.json', installed: true as const });
    host.getPackageVersions.mockImplementation(async () => ({ aurelia: installed('2.0.0'), '@aurelia/state': installed('2.0.0'), '@aurelia/router': installed('2.0.0-rc.2') }));
    const { appHost, stop } = await render(host);
    const card = cards(appHost)[0];
    expect(heading(appHost)).toEqual(['Aurelia 2.0.0', 'Installed: aurelia 2.0.0']);
    expect(text(card.querySelector('.overview-libraries')!)).toBe('Libraries (2) router 2.0.0-rc.2 state');
    expect([...card.querySelectorAll('.overview-mixed')].map((el) => el.parentElement!.getAttribute('title'))).toEqual(['@aurelia/router is 2.0.0-rc.2, but Aurelia is 2.0.0. Mixed versions can cause errors.']);
    await stop(true);
  });

  it('reads Hydrated in the header of a hydrated app only', async () => {
    const { appHost, stop } = await render(makeHost([{ ...APPS[0], hydrated: true }, APPS[1]]));
    expect(cards(appHost).map((card) => text(card.querySelector('.overview-header')!))).toEqual(['app Hydrated', 'second-app']);
    await stop(true);
  });

  it('counts on while components activate and finds them in Components', async () => {
    const host = makeHost([APPS[0]]);
    const since = Date.now() - 2300;
    const slow = [{ ...node('s1', 'slow-panel'), pendingSince: since }, { ...node('s2', 'slow-panel'), pendingSince: since + 1000 }];
    host.getComponentTreeV2.mockImplementation(async () => ({ version: 2, apps: [node('aui-1', 'app', 'custom-element', slow)], generatedAt: 0 }));
    const { appHost, shell, stop } = await render(host);
    const shown = () => shell.overviewTab!.activating[0];
    expect(shown()).toMatch(/^2 still activating, longest 2\.[3-9] s$/);
    button(appHost, shown()).click();
    expect(shell.searchComponents.mock.calls).toEqual([['is:activating']]);
    const first = shown();
    await new Promise((done) => setTimeout(done, 1100));
    expect(shown()).not.toBe(first);
    expect(host.getApps).toHaveBeenCalledTimes(1);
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

  it('selects the root in Components from the app name', async () => {
    const { appHost, shell, stop } = await render();
    button(cards(appHost)[1], 'second-app').click();
    expect(shell.selectComponent).toHaveBeenCalledWith('aui-9');
    await stop(true);
  });

  it('opens the tab of each tile', async () => {
    const { appHost, shell, stop } = await render();
    shell.problems.rows = [problem('a', 'error', 'aui-2'), problem('b', 'warning', 'aui-5')];
    await settle();
    expect(cards(appHost).map(tiles)).toEqual([['Components, 3', 'Routes, 3, at /users', 'Stores, 1', 'Problems, 2, 1 error, 1 warning'], ['Components, 1']]);
    for (const el of cards(appHost)[0].querySelectorAll<HTMLButtonElement>('.overview-tile')) el.click();
    expect(shell.showTab.mock.calls.map(([id]) => id)).toEqual(['components', 'router', 'store', 'problems']);
    await stop(true);
  });

  it('gives a single app every problem, also one of no component', async () => {
    const { appHost, shell, stop } = await render(makeHost([APPS[0]]));
    shell.problems.rows = [problem('a', 'warning'), problem('b', 'warning', 'gone')];
    await settle();
    expect(tiles(appHost).at(-1)).toBe('Problems, 2, 2 warnings');
    expect(appHost.querySelector('[aria-label="This page"]')).toBeNull();
    await stop(true);
  });

  it.each([['two apps', APPS], ['no app', []]])('lists a problem of no app under This page with %s', async (_label, apps) => {
    const { appHost, shell, stop } = await render(makeHost(apps));
    shell.problems.rows = [problem('a', 'error')];
    await settle();
    const page = appHost.querySelector('[aria-label="This page"]')!;
    expect(text(page)).toBe('This page 1 problem not tied to an app Problems');
    expect(tiles(appHost).some((name) => name!.startsWith('Problems'))).toBe(false);
    button(page, 'Problems').click();
    expect(shell.showTab).toHaveBeenCalledWith('problems');
    await stop(true);
  });

  const pluginNames = (card: Element) => {
    const term = [...card.querySelectorAll('dt')].find((dt) => text(dt) === 'Plugins');
    return term ? [...term.nextElementSibling!.children].map(text) : null;
  };

  it('lists the panels of the Plugins tab in its order, own ones included, and each link selects its plugin', async () => {
    const host = makeHost([{ ...APPS[0], plugins: ['i18n', 'Dialogs', 'Validation'] }], [plugin('cart', 'Cart'), plugin('rows', 'Rows only', false, false), I18N, DIALOGS]);
    const { appHost, shell, stop } = await render(host);
    const card = cards(appHost)[0];
    expect(pluginNames(card)).toEqual(['Cart', 'Dialogs']);
    // it would run the code of every plugin
    expect(host.getPluginPanels).not.toHaveBeenCalled();
    expect(button(card, 'Cart').title).toBe('Show Cart in the Plugins tab');
    button(card, 'Cart').click();
    expect(shell.showPlugin.mock.calls).toEqual([['cart']]);
    await stop(true);
  });

  it('lists an own plugin once, in the first app, and a built-in one in the app that has it', async () => {
    const apps = [{ ...APPS[0], plugins: [] }, { ...APPS[1], plugins: ['Dialogs'] }];
    const { appHost, stop } = await render(makeHost(apps, [plugin('cart', 'Cart'), DIALOGS]));
    expect(cards(appHost).map(pluginNames)).toEqual([['Cart'], ['Dialogs']]);
    await stop(true);
  });

  it('tells two plugins with one label apart', async () => {
    const { appHost, shell, stop } = await render(makeHost([APPS[0]], [plugin('a', 'Cart'), plugin('b', 'Cart')]));
    [...cards(appHost)[0].querySelectorAll<HTMLElement>('dd button')].forEach((el) => el.click());
    expect(shell.showPlugin.mock.calls).toEqual([['a'], ['b']]);
    await stop(true);
  });

  it('reads the names again when a plugin registers', async () => {
    const host = makeHost([APPS[0]], []);
    const { appHost, pluginsChanged, stop } = await render(host);
    expect(pluginNames(cards(appHost)[0])).toBeNull();
    host.getPlugins.mockResolvedValue([plugin('cart', 'Cart')]);
    jest.useFakeTimers();
    try {
      pluginsChanged();
      jest.advanceTimersByTime(TREE_COALESCE_MS);
      await settle();
      expect(pluginNames(cards(appHost)[0])).toEqual(['Cart']);
    } finally {
      jest.useRealTimers();
    }
    await stop(true);
  });

  it('shows the apps without a Plugins line when the plugins cannot be read', async () => {
    const { appHost, stop } = await render(makeHost([APPS[0]], { error: 'x' }));
    expect(pluginNames(cards(appHost)[0])).toBeNull();
    await stop(true);
  });

  it('names a plugin as plain text while the Plugins tab is left out', async () => {
    const { appHost, shell, stop } = await render(makeHost([APPS[0]], [plugin('cart', 'Cart')]));
    shell.barTabs = [{ id: 'overview' }];
    await settle();
    const card = cards(appHost)[0];
    expect(pluginNames(card)).toEqual(['Cart']);
    expect([...card.querySelectorAll('dd button')]).toHaveLength(0);
    await stop(true);
  });

  it('has no Plugins line when every plugin has a tab of its own', async () => {
    const { appHost, stop } = await render(makeHost([{ ...APPS[0], plugins: ['i18n', 'Validation'] }], [I18N, plugin('au:validation', 'Validation', true, false)]));
    expect(pluginNames(cards(appHost)[0])).toBeNull();
    await stop(true);
  });

  it('keeps a tile and its focus when the page is read again', async () => {
    const host = makeHost();
    const { appHost, shell, stop } = await render(host);
    const tile = tileOf(appHost, 'Components');
    host.getComponentTreeV2.mockImplementation(async () => ({ version: 2, apps: [node('aui-1', 'app'), ROOTS[1]], generatedAt: 0 }));
    await shell.overviewTab!.load();
    await settle();
    expect(tileOf(appHost, 'Components') === tile).toBe(true);
    expect(tile.getAttribute('aria-label')).toBe('Components, 1');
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
    shell.tabs[0].recording = false;
    shell.tabs[1].recording = true;
    await settle();
    expect(page()).toBe('This page Memory is recording Memory');
    button(appHost.querySelector('[aria-label="This page"]')!, 'Memory').click();
    expect(shell.showTab).toHaveBeenLastCalledWith('memory');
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

  it('has no toolbar and gives the status bar only the apps in other frames and its Refresh', async () => {
    const host = makeHost();
    const { appHost, shell, stop } = await render(host);
    const tab = shell.overviewTab!;
    expect(appHost.querySelector('.pane-toolbar')).toBeNull();
    expect(tab.statusItems).toEqual([]);
    shell.frames = [{ url: 'http://x/child.html', label: 'child.html', title: '', apps: 1, version: 2, inspectable: true }];
    expect(tab.statusItems).toEqual(['1 app in iframes']);
    shell.frames = [{ url: null, label: 'top', title: '', apps: 3, version: 2, inspectable: true }, ...shell.frames];
    shell.selectedFrame = 'http://x/child.html';
    expect(tab.statusItems).toEqual(['3 apps in other frames']);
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

  it('reads again on every visit', async () => {
    const host = makeHost();
    const { appHost, shell, stop } = await render(host);
    shell.activeTab = 'components';
    shell.overviewTab!.onTabActive();
    host.getApps.mockImplementation(async () => [{ ...APPS[0], stores: ['default', 'cart'] }]);
    shell.activeTab = 'overview';
    shell.overviewTab!.onTabActive();
    await settle();
    expect(tiles(appHost)).toContain('Stores, 2, default, cart');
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

describe('Overview look', () => {
  const sheets = readdirSync('src', { recursive: true }).map(String).filter((file) => file.endsWith('.css'))
    .map((file) => ({ file, css: readFileSync(join('src', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '') }));
  const own = sheets.find(({ file }) => file.endsWith('overview-tab.css'))!;

  it('stays on the Overview: no other stylesheet has its classes or a decorative gradient', () => {
    const leaks = sheets.filter((sheet) => sheet !== own && /overview-|(?<!repeating-)(?:linear|radial|conic)-gradient/.test(sheet.css));
    expect(leaks.map(({ file }) => file)).toEqual([]);
  });

  it('starts every selector of its stylesheet with an overview class', () => {
    const selectors = [...own.css.matchAll(/([^{}]+)\{/g)].flatMap(([, list]) => list.split(',')).map((selector) => selector.trim()).filter((selector) => !selector.startsWith('@') && !/^[^.:]*\)$/.test(selector));
    expect(selectors.length).toBeGreaterThan(20);
    expect(selectors.filter((selector) => !/^(?::root\.dark )?\.overview-/.test(selector))).toEqual([]);
  });

  it('keeps the library column free in a wide panel, so late versions move no tile', () => {
    expect(own.css).toMatch(/\.overview-body \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\) var\(--overview-side\);\s*align-items: start;/);
  });

  it('keeps room for a scrollbar, so a list that makes the page taller moves no tile', () => {
    expect(own.css).toMatch(/\.overview-tab \{[^}]*overflow: auto;\s*scrollbar-gutter: stable;/);
  });

  it('shows no gradient in forced colours', () => {
    expect(own.css).toMatch(/forced-colors: active\) \{\s*\.overview-hero \{\s*background: none/);
  });
});
