import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { SplitPane } from '@/sidebar/components/split-pane';
import { TreeView } from '@/sidebar/components/tree-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { RefreshButton } from '@/sidebar/components/refresh-button';
import { NavAction } from '@/sidebar/components/nav-action';
import { checkColumns, defineElement, readSharedStyles, typeAndPress } from './helpers';
import { readFileSync } from 'node:fs';
import { resolve as resolvePath } from 'node:path';
import { ResourcesTab, PREF_RESOURCES_FRAMEWORK, PREF_RESOURCES_NOT_IN_USE, TREE_COALESCE_MS } from '@/panel/tabs/resources-tab';
import { TYPING_PAUSE_MS } from '@/sidebar/typing-pause';
import { PANEL_TABS } from '@/panel/panel-app';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { IEditorOpener } from '@/sidebar/editor-opener';
import { PANEL_VISIBILITY_EVENT } from '@/shared/types';
import type { ResourceRow } from '@/shared/types';

const row = (kind: ResourceRow['kind'], name: string, extra: Partial<ResourceRow> = {}): ResourceRow => ({
  key: `${kind}:${name}@root:0`,
  kind,
  name,
  aliases: [],
  framework: false,
  className: name,
  containerId: 'root:0',
  containerLabel: 'Root container',
  ...extra,
});
// The hook sorts by kind, then name
const ROWS: ResourceRow[] = [
  row('element', 'au-compose', { rendered: 0, framework: true }),
  row('element', 'local-badge', { rendered: 0, containerId: 'aui-4', containerLabel: 'user-detail', localTo: { componentId: 'aui-4', name: 'user-detail' }, key: 'element:local-badge@aui-4' }),
  row('element', 'user-card', { rendered: 2, className: 'UserCard', aliases: ['person-card'] }),
  row('attribute', 'highlight', { rendered: 1 }),
  row('attribute', 'if', { rendered: 3, framework: true, templateController: true }),
  row('attribute', 'repeat', { rendered: 1, framework: true, templateController: true }),
  row('value-converter', 'money', { rendered: 3 }),
  row('value-converter', 'once', { rendered: 1 }),
  row('value-converter', 'spare', { rendered: 0 }),
  row('binding-behavior', 'debounce', { framework: true, rendered: 1 }),
];

function makeHost() {
  return {
    listResources: mock(async (): Promise<unknown> => ({ rows: ROWS, version: 2 })),
    openResourceSource: mock(async (_key: string): Promise<unknown> => true),
    getResourceUsage: mock(async (key: string): Promise<unknown> => ({ key, components: [{ componentId: 'aui-1', name: 'app', count: 2, instances: 1 }, { componentId: 'aui-7', name: 'user-card', count: 2, instances: 2 }], total: 4, instances: 3, more: 0 })),
    getConverterCalls: mock(async (_name: string): Promise<unknown> => ({ recording: false, calls: [], more: 0 })),
  };
}

function makeShell() {
  let listener: (() => void) | null = null;
  return {
    activeTab: 'resources',
    settingsOpen: false,
    resourcesTab: null as ResourcesTab | null,
    onTreeChanged: mock((fn: () => void) => {
      listener = fn;
      return mock();
    }),
    treeChanged: () => listener?.(),
    showRegistration: mock(async (_componentId: string, _name: string, _key: string) => {}),
    showRegistrationLookup: mock((_lookup: unknown, _key: string) => {}),
    selectComponent: mock((_componentId: string) => {}),
  };
}

async function flush() {
  for (let i = 0; i < 8; i++) await Promise.resolve();
}

const labels = (tab: ResourcesTab) => tab.treeItems.map((group) => [group.label, ...group.children.map((c) => [c.label, ...(c.badges ?? []).map((b) => b.word)].join(', '))]);

describe('ResourcesTab', () => {
  let tab: ResourcesTab;
  let host: ReturnType<typeof makeHost>;
  let shell: ReturnType<typeof makeShell>;
  let announcer: Announcer;

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    host = makeHost();
    announcer = new Announcer();
    shell = makeShell();
    tab = DI.createContainer().register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)).get(ResourcesTab);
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

  it('is the tab after Services', () => {
    const ids = PANEL_TABS.map((t) => t.id);
    expect(ids.indexOf('resources')).toBe(ids.indexOf('services') + 1);
    expect(PANEL_TABS.find((t) => t.id === 'resources')!.label).toBe('Resources');
  });

  it('groups the app resources with counts, rendered words, tc marks and local owners', async () => {
    await start();
    expect(shell.resourcesTab).toBe(tab);
    expect(labels(tab)).toEqual([
      ['Custom elements (2)', 'local-badge, local to user-detail, not rendered', 'user-card, 2 rendered'],
      ['Custom attributes (1)', 'highlight, 1 rendered'],
      ['Value converters (3)', 'money, used 3 times', 'once, used 1 time', 'spare, not used'],
    ]);
    const local = tab.treeItems[0].children[0].badges![0];
    expect([local.text, local.word, local.title]).toEqual(['local', 'local to user-detail', 'local to user-detail: registered only for user-detail and its view']);
  });

  it('groups the digits of a count from 1,000 on in the list', async () => {
    host.listResources.mockResolvedValue({ rows: [row('element', 'user-card', { rendered: 2025 }), row('value-converter', 'money', { rendered: 2025 })], version: 2 });
    await start();
    expect(labels(tab)).toEqual([['Custom elements (1)', 'user-card, 2,025 rendered'], ['Value converters (1)', 'money, used 2,025 times']]);
    expect(tab.treeItems.map((group) => group.children[0].badges![0].text)).toEqual(['2,025', '2,025']);
  });

  it('shows the framework resources when Framework is pressed and keeps the choice', async () => {
    await start();
    expect(tab.framework).toBe(false);
    tab.toggleFramework();
    expect(localStorage.getItem(PREF_RESOURCES_FRAMEWORK)).toBe('true');
    const attributes = labels(tab)[1];
    expect(attributes).toEqual(['Custom attributes (3)', 'highlight, 1 rendered', 'if, template controller, 3 rendered', 'repeat, template controller, 1 rendered']);
    tab.detaching();
    const again = DI.createContainer().register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)).get(ResourcesTab);
    expect(again.framework).toBe(true);
  });

  it('gives the status bar the listed resources, the Framework chip what it hides, and the search row the match count', async () => {
    await start();
    const listed = tab.statusItems;
    const total = tab.rows.length;
    const shown = tab.rows.filter((r) => !r.framework).length;
    expect(shown).toBeLessThan(total);
    expect(listed).toEqual([`${shown} resources`]);
    const title = "Show Aurelia's own resources (if, repeat, au-compose, ...)";
    expect(tab.frameworkTitle).toBe(`${title} (${total - shown} hidden)`);
    expect(tab.matchText).toBe('');
    tab.filterText = 'card';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect([tab.statusItems, tab.matchText, tab.frameworkTitle]).toEqual([listed, '1 match', `${title} (${total - shown} hidden)`]);
    tab.toggleFramework();
    expect([tab.statusItems, tab.frameworkTitle]).toEqual([[`${total} resources`], title]);
  });

  it('Not in use leaves only the rows without a use, with and without Framework, and keeps the choice', async () => {
    host.listResources.mockResolvedValue({ rows: [...ROWS, row('binding-behavior', 'unknown')], version: 2 });
    await start();
    tab.toggleNotInUse();
    expect(labels(tab)).toEqual([
      ['Custom elements (1)', 'local-badge, local to user-detail, not rendered'],
      ['Value converters (1)', 'spare, not used'],
    ]);
    const framework = ROWS.filter((r) => r.framework).length;
    expect(tab.statusItems).toEqual(['2 resources']);
    expect(tab.frameworkTitle).toEndWith(` (${framework} hidden)`);
    tab.toggleFramework();
    expect(labels(tab)[0]).toEqual(['Custom elements (2)', 'au-compose, not rendered', 'local-badge, local to user-detail, not rendered']);
    expect(tab.statusItems).toEqual(['3 resources']);
    expect(localStorage.getItem(PREF_RESOURCES_NOT_IN_USE)).toBe('true');
    const again = DI.createContainer().register(Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)).get(ResourcesTab);
    expect(again.notInUse).toBe(true);
  });

  it('Not in use says when every resource is in use and shows all again', async () => {
    host.listResources.mockResolvedValue({ rows: ROWS.filter((r) => r.rendered), version: 2 });
    await start();
    tab.toggleNotInUse();
    expect([tab.emptyMessage, tab.notInUseHidesAll, tab.showFrameworkButton]).toEqual(['Every resource shown here is in use.', true, false]);
    tab.toggleNotInUse();
    expect([tab.emptyMessage, tab.notInUseHidesAll]).toEqual([null, false]);
  });

  it('Not in use names the filter text when only used resources match it, and leaves the other empty texts alone', async () => {
    await start();
    tab.toggleNotInUse();
    tab.filterText = 'card';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect([tab.emptyMessage, tab.notInUseHidesAll]).toEqual(['No resources that are not in use match "card".', true]);
    tab.filterText = 'zzz';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect([tab.emptyMessage, tab.notInUseHidesAll]).toEqual(['No resources match "zzz".', false]);
    tab.filterText = 'repeat';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect([tab.emptyMessage, tab.showFrameworkButton, tab.notInUseHidesAll]).toEqual(['No app resources match "repeat". Aurelia has 1.', true, false]);
  });

  it('filters by name and says when nothing matches', async () => {
    await start();
    tab.filterText = 'card';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(labels(tab)).toEqual([['Custom elements (1)', 'user-card, 2 rendered']]);
    expect(tab.emptyMessage).toBeNull();
    tab.filterText = 'zzz';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.treeItems).toEqual([]);
    expect(tab.emptyMessage).toBe('No resources match "zzz".');
  });

  it('matches a regular expression with the toggle', async () => {
    await start();
    tab.toggleRegex();
    tab.filterText = '^user-';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(labels(tab)).toEqual([['Custom elements (1)', 'user-card, 2 rendered']]);
    expect(tab.matchText).toBe('1 match');
    tab.filterText = '[';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.filterTitle).toBe('Invalid regular expression');
  });

  it('names the Aurelia resources a filter matches while Framework is off and shows them on request', async () => {
    await start();
    tab.filterText = 'repeat';
    jest.advanceTimersByTime(TYPING_PAUSE_MS);
    expect(tab.emptyMessage).toBe('No app resources match "repeat". Aurelia has 1.');
    expect(tab.showFrameworkButton).toBe(true);
    tab.toggleFramework();
    expect(labels(tab)).toEqual([['Custom attributes (1)', 'repeat, template controller, 1 rendered']]);
    expect(tab.showFrameworkButton).toBe(false);
  });

  it('offers Show framework resources when the app has none of its own', async () => {
    host.listResources.mockResolvedValue({ rows: ROWS.filter((r) => r.framework), version: 2 });
    await start();
    expect([tab.emptyMessage, tab.showFrameworkButton]).toEqual(['No app resources.', true]);
  });

  it('shows Class, Registered in and Aliases and opens the class in Sources', async () => {
    await start();
    tab.select('element:user-card@root:0');
    expect([tab.selected?.className, tab.selected?.containerLabel, tab.showServicesLink, tab.aliasesText]).toEqual(['UserCard', 'Root container', true, 'person-card']);
    await tab.openSource();
    expect(host.openResourceSource.mock.calls).toEqual([['element:user-card@root:0']]);
    tab.select('group:element');
    expect(tab.selectedKey).toBe('element:user-card@root:0');
  });

  it('sums up the kind and the rendered count in the detail header', async () => {
    await start();
    tab.select('element:user-card@root:0');
    expect(tab.summary).toBe('custom element · 2 rendered');
    tab.select('attribute:highlight@root:0');
    expect(tab.summary).toBe('custom attribute · 1 rendered');
    tab.select('value-converter:money@root:0');
    expect(tab.summary).toBe('value converter · used 3 times');
    tab.select('value-converter:once@root:0');
    expect(tab.summary).toBe('value converter · used 1 time');
    tab.select('value-converter:spare@root:0');
    expect(tab.summary).toBe('value converter · not used');
  });

  it('says why Open in Sources failed', async () => {
    host.openResourceSource.mockResolvedValue({ error: 'no-class' });
    await start();
    tab.select('value-converter:money@root:0');
    await tab.openSource();
    expect(announcer.message).toBe('Could not open the money class in Sources: It has no class in the page.');
  });

  it('Show in Services selects the resource registration in the root container or the owning component', async () => {
    await start();
    tab.select('element:user-card@root:0');
    tab.showInServices();
    expect(shell.showRegistrationLookup.mock.calls).toEqual([[{ containerId: 'root:0', own: true }, 'au:resource:custom-element:user-card']]);
    tab.select('element:local-badge@aui-4');
    tab.showInServices();
    expect(shell.showRegistration.mock.calls).toEqual([['aui-4', 'user-detail', 'au:resource:custom-element:local-badge']]);
    tab.select('value-converter:money@root:0');
    tab.showInServices();
    expect(shell.showRegistrationLookup.mock.calls[1]).toEqual([{ containerId: 'root:0', own: true }, 'au:resource:value-converter:money']);
  });

  it('has no Show in Services link on Aurelia 1', async () => {
    host.listResources.mockResolvedValue({ rows: [row('element', 'counter', { containerId: undefined, containerLabel: 'Global resources', rendered: 1 })], version: 1 });
    await start();
    tab.select('element:counter@root:0');
    expect(tab.showServicesLink).toBe(false);
  });

  it('reads once when shown after tree changes while hidden, never on a timer', async () => {
    shell.activeTab = 'components';
    await start();
    expect(host.listResources).toHaveBeenCalledTimes(0);
    shell.treeChanged();
    shell.treeChanged();
    shell.treeChanged();
    jest.advanceTimersByTime(10 * TREE_COALESCE_MS);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(0);
    shell.activeTab = 'resources';
    tab.onTabActive();
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(60_000);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
    tab.onTabActive();
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
  });

  it('reads again on a tree change while shown, once per burst', async () => {
    await start();
    shell.treeChanged();
    shell.treeChanged();
    jest.advanceTimersByTime(TREE_COALESCE_MS);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(2);
  });

  it('stops reading while the panel is hidden', async () => {
    await start();
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    shell.treeChanged();
    jest.advanceTimersByTime(TREE_COALESCE_MS);
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    await flush();
    expect(host.listResources).toHaveBeenCalledTimes(2);
  });

  it('lists where the selected resource is used and selects a component in Components', async () => {
    await start();
    tab.select('value-converter:money@root:0');
    await flush();
    expect(host.getResourceUsage.mock.calls).toEqual([['value-converter:money@root:0']]);
    expect(tab.usage!.components.map((c) => `${c.name} · ${c.count}`)).toEqual(['app · 2', 'user-card · 2']);
    expect(tab.usageItems.map((use) => use.countText)).toEqual(['used 2 times', 'used 2 times']);
    expect(tab.usageEmpty).toBe(false);
    expect(tab.usedInCount).toBe('3');
    tab.showComponent('aui-7');
    expect(shell.selectComponent.mock.calls).toEqual([['aui-7']]);
  });

  it('closes Used by components with none when nothing rendered uses the resource, and never says unused', async () => {
    host.getResourceUsage.mockResolvedValue({ key: 'value-converter:spare@root:0', components: [], total: 0, instances: 0, more: 0 });
    await start();
    tab.select('value-converter:spare@root:0');
    await flush();
    expect(tab.usageEmpty).toBe(true);
    expect(tab.usedInCount).toBe('none');
    expect(tab.usedInOpen).toBe(false);
    const html = readFileSync('src/panel/tabs/resources-tab.html', 'utf8');
    expect(html).not.toContain('Not used in what is rendered now.');
    expect(html).toContain('class="section resources-used-in"');
    expect(html).toContain('title.bind="usedInTitle"');
    expect(tab.usedInTitle).toBe('Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted. Record the Timeline to see which bindings call it.');
    tab.select('element:user-card@root:0');
    expect(tab.usedInTitle).toBe('Counts cover what is rendered now. Hidden branches (if false, other routes) are not counted.');
    expect(html).not.toContain('resources-used-note');
    expect(JSON.stringify(labels(tab)) + html).not.toMatch(/unused/i);
  });

  it('keeps only the answer for the resource still selected and reads it again after a tree change', async () => {
    let answer: (value: unknown) => void = () => {};
    host.getResourceUsage.mockImplementationOnce((key: string) => new Promise((resolve) => (answer = () => resolve({ key, components: [], total: 0, instances: 0, more: 0 }))));
    await start();
    tab.select('value-converter:money@root:0');
    tab.select('element:user-card@root:0');
    await flush();
    answer(null);
    await flush();
    expect(tab.usage!.key).toBe('element:user-card@root:0');
    shell.treeChanged();
    jest.advanceTimersByTime(TREE_COALESCE_MS);
    await flush();
    expect(host.getResourceUsage.mock.calls.at(-1)).toEqual(['element:user-card@root:0']);
    expect(host.getResourceUsage).toHaveBeenCalledTimes(3);
  });

  it('has no Called by section when the converter has no counted calls', async () => {
    await start();
    tab.select('value-converter:money@root:0');
    await flush();
    expect(host.getConverterCalls.mock.calls).toEqual([['money']]);
    expect(tab.callsShown).toBe(false);
    tab.select('element:user-card@root:0');
    await flush();
    expect(host.getConverterCalls).toHaveBeenCalledTimes(1);
  });

  it('lists the bindings that called a converter while recording, with the target, fromView and the count in words', async () => {
    host.getConverterCalls.mockResolvedValue({
      recording: false,
      calls: [
        { componentId: 'aui-7', componentName: 'user-card', expression: 'born | money', target: 'text', mode: 'toView', count: 4 },
        { componentId: 'aui-1', componentName: 'app', expression: 'price | money', target: 'value', mode: 'fromView', count: 1 },
      ],
      more: 2,
    });
    await start();
    tab.select('value-converter:money@root:0');
    await flush();
    expect(tab.callsShown).toBe(true);
    expect(tab.callsCount).toBe('4');
    expect(tab.callItems.map((c) => [c.componentId, c.componentName, c.text])).toEqual([
      ['aui-7', 'user-card', '· born | money in text · 4 calls'],
      ['aui-1', 'app', '· price | money in value · fromView · 1 call'],
    ]);
    expect(tab.callsTitle).toBe('Bindings that called money while the Timeline recorded.');
  });

  it('says on Aurelia 1 that the target is not known', async () => {
    host.listResources.mockResolvedValue({ rows: ROWS, version: 1 });
    host.getConverterCalls.mockResolvedValue({ recording: false, calls: [{ componentId: 'aui-2', componentName: 'home-page', expression: 'msg | money', mode: 'toView', count: 1 }], more: 0 });
    await start();
    tab.select('value-converter:money@root:0');
    await flush();
    expect(tab.callItems[0].text).toBe('· msg | money · 1 call');
    expect(tab.callsTitle).toEndWith('so the target is not known.');
    expect(tab.callsTitle).toBe('Bindings that called money while the Timeline recorded. Aurelia 1 does not pass the binding to a converter, so the target is not known.');
  });

  it('reads the converter calls again when the tab is shown', async () => {
    await start();
    tab.select('value-converter:money@root:0');
    await flush();
    tab.onTabActive();
    await flush();
    expect(host.getConverterCalls).toHaveBeenCalledTimes(2);
  });

  it('says when the hook could not read where a resource is used', async () => {
    host.getResourceUsage.mockResolvedValue({ error: 'boom' });
    await start();
    tab.select('value-converter:money@root:0');
    await flush();
    expect(tab.usage).toBeNull();
    expect(tab.usageError).toBe('Could not read where money is used: boom');
  });

  it('shows a hook error', async () => {
    host.listResources.mockResolvedValue({ error: 'boom' });
    await start();
    expect(tab.error).toBe('boom');
  });
});

const TabElement = await defineElement('resources-tab', ResourcesTab, 'src/panel/tabs/resources-tab.html');
const elements = await Promise.all([
  defineElement('split-pane', SplitPane, 'src/sidebar/components/split-pane.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  defineElement('refresh-button', RefreshButton, 'src/sidebar/components/refresh-button.html'),
  defineElement('nav-action', NavAction, 'src/sidebar/components/nav-action.html'),
]);

async function settle() {
  for (let i = 0; i < 6; i++) await Promise.resolve();
  await tasksSettled();
}

describe('ResourcesTab rendering', () => {
  beforeEach(() => localStorage.clear());

  it('keeps the Registered in row and its button across a refresh with the same rows', async () => {
    const host = makeHost();
    const shell = makeShell();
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
    const root = fixture.appHost as HTMLElement;
    const view = shell.resourcesTab!;
    view.select('element:user-card@root:0');
    await settle();
    const registeredIn = () => [...root.querySelectorAll('.facts dt')].find((dt) => dt.textContent!.trim() === 'Registered in')!.nextElementSibling as HTMLElement;
    const before = registeredIn();
    const button = before.querySelector('.resources-services-link')!;
    before.dataset.mark = 'kept';
    button.setAttribute('data-mark', 'kept');
    expect(before.textContent).toContain('Root container');
    host.listResources.mockResolvedValue({ rows: ROWS.map((r) => ({ ...r })), version: 2 });
    await view.refresh();
    await settle();
    host.listResources.mockResolvedValue({ rows: ROWS.map((r) => ({ ...r })), version: 2 });
    await view.refresh();
    await settle();
    expect(registeredIn().dataset.mark).toBe('kept');
    expect(registeredIn().querySelector('.resources-services-link')!.getAttribute('data-mark')).toBe('kept');
    const terms = () => [...root.querySelectorAll('.facts dt')].map((dt) => dt.textContent!.trim());
    expect(terms()).toEqual(['Class', 'Registered in', 'Aliases']);
    view.select('attribute:highlight@root:0');
    await settle();
    expect(terms()).toEqual(['Class', 'Registered in']);
    await fixture.stop(true);
  });

  it('Sources and Editor as a pair: opens the class in either, and without a class disables both with the reason and hides the Class row', async () => {
    localStorage.setItem('au-devtools.editor', JSON.stringify({ root: 'C:/app', preset: 'vscode', template: '' }));
    const host = Object.assign(makeHost(), { openInEditor: mock(async (_target: unknown, _prefs: unknown): Promise<unknown> => ({ ok: true, message: 'Opened' })) });
    host.listResources.mockResolvedValue({ rows: [...ROWS, row('value-converter', 'nameless', { className: null })], version: 2 });
    const shell = makeShell();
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
    const root = fixture.appHost as HTMLElement;
    const view = shell.resourcesTab!;
    fixture.container.get(IEditorOpener).setOrigin('http://localhost:4173');
    fixture.container.get(IEditorOpener).claimOldRoot();
    view.select('element:user-card@root:0');
    await settle();
    const buttons = (name: string) => ['Sources', 'editor'].map((where) => root.querySelector<HTMLButtonElement>(`.detail-bar button[aria-label="Open ${name} in ${where}"]`)!);
    const [sources, editor] = buttons('user-card');
    expect([sources.title, editor.getAttribute('aria-disabled')]).toEqual(['Open the user-card class in Sources (Alt+O)', null]);
    editor.click();
    await settle();
    expect(host.openInEditor.mock.calls[0][0]).toEqual({ kind: 'resource', key: 'element:user-card@root:0', name: 'user-card' });
    view.select('value-converter:nameless@root:0');
    await settle();
    expect(buttons('nameless').map((b) => [b.getAttribute('aria-disabled'), b.title])).toEqual([
      ['true', 'The extension found no class for nameless, so there is nothing to open.'],
      ['true', 'The extension found no class for nameless, so there is nothing to open.'],
    ]);
    buttons('nameless').forEach((b) => b.click());
    await settle();
    expect([host.openResourceSource.mock.calls.length, host.openInEditor.mock.calls.length]).toEqual([0, 1]);
    expect([...root.querySelectorAll('.facts dt')].map((dt) => dt.textContent!.trim())).toEqual(['Registered in']);
    await fixture.stop(true);
  });

  async function renderTab(host = makeHost()) {
    const shell = makeShell();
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
    const root = fixture.appHost as HTMLElement;
    document.body.appendChild(root);
    return { fixture, root, view: shell.resourcesTab! };
  }

  it('shows Called by after Used by components, with links to the calling components and no separator without one', async () => {
    const host = makeHost();
    host.getConverterCalls.mockResolvedValue({
      recording: false,
      calls: [
        { componentId: 'aui-7', componentName: 'user-card', expression: 'born | money', target: 'text', mode: 'toView', count: 2 },
        { expression: 'value | money', mode: 'fromView', count: 1 },
      ],
      more: 0,
    });
    const { fixture, root, view } = await renderTab(host);
    view.select('value-converter:money@root:0');
    await settle();
    await settle();
    expect([...root.querySelectorAll('.resources-detail .section')].map((s) => s.getAttribute('aria-label'))).toEqual(['Used by components', 'Called by']);
    const header = root.querySelector<HTMLButtonElement>('.resources-calls .section-header')!;
    expect([header.textContent!.replace(/\s+/g, ' ').trim(), header.title]).toEqual(['Called by 2', 'Bindings that called money while the Timeline recorded.']);
    expect([...root.querySelectorAll('.resources-calls li')].map((li) => li.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['user-card · born | money in text · 2 calls', 'value | money · fromView · 1 call']);
    root.querySelector<HTMLButtonElement>('.resources-calls .resources-used-link')!.click();
    expect((view.shell as any).selectComponent.mock.calls).toEqual([['aui-7']]);
    host.getConverterCalls.mockResolvedValue({ recording: true, calls: [], more: 0 });
    view.select('value-converter:once@root:0');
    await settle();
    await settle();
    expect(root.querySelector('.resources-calls')).toBeNull();
    await fixture.stop(true);
  });

  it('puts Not in use before Framework in the search row, and Show all resources takes it back', async () => {
    const { fixture, root, view } = await renderTab();
    const chips = [...root.querySelectorAll<HTMLElement>('.search-actions .layer-chip')];
    expect(chips.map((chip) => [chip.textContent!.trim(), chip.getAttribute('aria-pressed')])).toEqual([['Not in use', 'false'], ['Framework', 'false']]);
    expect(chips[1].title).toMatch(/^Show Aurelia's own resources \(if, repeat, au-compose, \.\.\.\) \(\d+ hidden\)$/);
    expect(chips[0].title).toBe('Show only resources that nothing on the page uses right now');
    view.rows = view.rows.filter((r) => r.rendered);
    chips[0].click();
    await settle();
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    const line = root.querySelector('.resources-tree .empty')!;
    expect(line.textContent!.replace(/\s+/g, ' ').trim()).toBe('Every resource shown here is in use. Show all resources');
    line.querySelector<HTMLButtonElement>('button')!.click();
    await settle();
    expect([view.notInUse, root.querySelector('.resources-tree .empty')]).toEqual([false, null]);
    await fixture.stop(true);
    root.remove();
  });

  it('Enter before the typing pause ends goes to the first row of the filtered tree', async () => {
    const { fixture, root } = await renderTab();
    expect(await typeAndPress(root, 'Filter resources', 'money', 'Enter')).toContain('Value converters');
    await fixture.stop(true);
    root.remove();
  });

  it('says which query matches nothing and clears it with focus back in the filter', async () => {
    const { fixture, root, view } = await renderTab();
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter resources"]')!;
    view.filterText = 'zzz';
    await new Promise((r) => setTimeout(r, TYPING_PAUSE_MS + 20));
    await settle();
    const line = () => root.querySelector('.resources-tree .empty');
    expect(line()!.textContent!.replace(/\s+/g, ' ').trim()).toBe('No resources match "zzz". Clear filter');
    line()!.querySelector<HTMLButtonElement>('button')!.click();
    await settle();
    expect([input.value, view.query, line(), document.activeElement === input]).toEqual(['', '', null, true]);
    await fixture.stop(true);
  });

  it('clears the filter on Esc and moves to the list on a second Esc', async () => {
    const { fixture, root, view } = await renderTab();
    const input = root.querySelector<HTMLInputElement>('input[aria-label="Filter resources"]')!;
    input.focus();
    view.filterText = 'user';
    await settle();
    const esc = () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    esc();
    await settle();
    expect([input.value, document.activeElement === input]).toEqual(['', true]);
    esc();
    await settle();
    expect(document.activeElement!.getAttribute('role')).toBe('treeitem');
    expect(root.querySelector('.filter-regex')!.getAttribute('aria-pressed')).toBe('false');
    await fixture.stop(true);
  });

  it('Find stays in the tab: Ctrl+F never reaches the DevTools forwarder on document, Ctrl+G does', async () => {
    const { fixture, view } = await renderTab();
    view.treeView!.focusRow('element:user-card@root:0');
    await settle();
    const row = document.activeElement as HTMLElement;
    const forwarded: string[] = [];
    const forwarder = (e: KeyboardEvent) => forwarded.push(e.key);
    document.addEventListener('keydown', forwarder);
    try {
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', code: 'KeyF', ctrlKey: true, bubbles: true, cancelable: true }));
      await settle();
      expect(document.activeElement!.getAttribute('aria-label')).toBe('Filter resources');
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'g', code: 'KeyG', ctrlKey: true, bubbles: true, cancelable: true }));
      expect(forwarded).toEqual(['g']);
    } finally {
      document.removeEventListener('keydown', forwarder);
      await fixture.stop(true);
    }
  });

  it('moves focus into the detail on Enter and back to the row on Esc', async () => {
    const { fixture, root, view } = await renderTab();
    const key = 'element:user-card@root:0';
    view.treeView!.focusRow(key);
    await settle();
    const rowEl = () => document.activeElement as HTMLElement;
    const rowId = rowEl().id;
    rowEl().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await settle();
    expect([view.selectedKey, document.activeElement!.className]).toEqual([key, 'resources-detail']);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    expect([document.activeElement!.getAttribute('role'), document.activeElement!.id]).toEqual(['treeitem', rowId]);
    await fixture.stop(true);
  });

  it('shows the components that use a resource as plain links with a rendered count', async () => {
    const { fixture, root, view } = await renderTab();
    view.select('element:user-card@root:0');
    await settle();
    await settle();
    const links = [...root.querySelectorAll<HTMLButtonElement>('.resources-used-list button')];
    expect(links.map((b) => [b.className, b.hasAttribute('data-icon'), b.textContent!.trim(), b.title])).toEqual([
      ['link-btn resources-used-link', false, 'app', 'Select the first app in Components'],
      ['link-btn resources-used-link', false, 'user-card', 'Select the first user-card in Components'],
    ]);
    expect([...root.querySelectorAll('.resources-used-list li')].map((li) => li.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['app · 1 instance · 2 rendered', 'user-card · 2 instances · 2 rendered']);
    expect([...root.querySelectorAll('.detail-text > *')].map((e) => e.textContent!.trim())).toEqual(['user-card', 'custom element · 2 rendered']);
    const container = root.querySelector<HTMLButtonElement>('.facts .resources-services-link')!;
    expect([container.className, container.textContent!.trim(), container.title]).toEqual(['link-btn resources-services-link', 'Root container', 'Show Root container in Services']);
    expect([...root.querySelectorAll('.resources-detail button')].some((b) => b.textContent!.trim() === 'Show in Services')).toBe(false);
    await fixture.stop(true);
  });
});

describe('ResourcesTab columns', () => {
  beforeEach(() => localStorage.clear());

  it('puts Name and In use over the tree and hides the count column', async () => {
    const shell = makeShell();
    const fixture = createFixture(
      '<au-compose component.bind="tab" model.bind="shell"></au-compose>',
      class {
        tab = TabElement;
        shell = shell;
      },
      [TabElement, ...elements, Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, makeHost()), Registration.instance(IAnnouncer, new Announcer())]
    );
    await fixture.startPromise;
    await settle();
    const root = fixture.appHost as HTMLElement;
    const counts = [...root.querySelectorAll('.tree-node .node-kind.resources-count')].map((badge) => badge.textContent!.trim());
    expect(counts).toContain('2');
    expect(counts).not.toContain('2 rendered');
    const localBadge = root.querySelector('[role="treeitem"][aria-label^="local-badge,"]');
    expect(localBadge?.getAttribute('aria-label')).toContain('not rendered');
    expect(localBadge?.querySelector('.resources-count')?.textContent?.trim()).toBe('');
    expect(root.querySelector('.resources-columns > .resources-count')?.getAttribute('title')).toBe('How often each one is used right now: rendered instances of elements and attributes, bindings for converters and behaviors.');
    const treeId = root.querySelector('search-row input')?.getAttribute('aria-controls');
    expect(treeId).toBe('resource-tree');
    expect(root.querySelector('#resource-tree [role="tree"]')).not.toBeNull();
    expect(root.querySelectorAll('.tree-node .node-kind:not(.resources-count)').length).toBeGreaterThan(0);
    await checkColumns(root, {
      table: 'resources', header: '.resources-columns', container: '.resources-tree', rows: '[role="treeitem"]',
      labels: ['Name', 'In use'], handles: ['In use'], main: 'Name', hide: 'In use', hideId: 'count',
    }, settle);
    await fixture.stop(true);
  });

  it('styles the count column only inside the Resources tree, so the Components tree is unchanged', () => {
    const css = readFileSync(resolvePath('src/panel/tabs/resources-tab.css'), 'utf8');
    const shared = readSharedStyles();
    expect(css).toMatch(/\.resources-tree \.resources-count \{[^}]*var\(--col-count, /);
    expect(css).toMatch(/\.col-hidden-count \.resources-count \{ display: none; \}/);
    expect(shared).not.toContain('resources-count');
  });
});
