import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { ComponentsTab, COUNTS_FLUSH_MS, RECENT_MS, toTreeItems } from '@/panel/tabs/components-tab';
import { NAVIGATION_RETRY_MS } from '@/panel/tabs/navigation-retry';
import { TreeView, type TreeItem } from '@/sidebar/components/tree-view';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { PANEL_VISIBILITY_EVENT, type ComponentNode } from '@/shared/types';
import { defineElement } from './helpers';

const node = (componentId: string, name: string, children: ComponentNode[] = [], extra: Partial<ComponentNode> = {}): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children, ...extra });
const tree = () => ({ version: 2 as const, apps: [node('a1', 'app', [node('a2', 'counter', [], { containerless: true })])], generatedAt: 0 });
const flush = async () => {
  for (let i = 0; i < 4; i++) await Promise.resolve();
};
const find = (items: TreeItem[], id: string): TreeItem | undefined => {
  for (const item of items) {
    if (item.id === id) return item;
    const hit = find(item.children, id);
    if (hit) return hit;
  }
  return undefined;
};

describe('toTreeItems with update counts', () => {
  it('appends the count badge last, with recent modifier, word and exact title', () => {
    const items = toTreeItems(tree().apps, { counts: { a2: 2 }, recent: { a2: true } });
    const badges = find(items, 'a2')!.badges!;
    expect(badges.map((b) => b.text)).toEqual(['no host element', '2 updates']);
    expect(badges[1]).toMatchObject({ word: 'updated 2 times', count: true, className: 'count recent', title: 'Updated 2 times.' });
    expect(find(items, 'a1')!.badges).toEqual([]);
  });

  it('caps the text above 9,999 and keeps the exact number in the title', () => {
    const badge = find(toTreeItems(tree().apps, { counts: { a2: 12345 }, recent: {} }), 'a2')!.badges!.at(-1)!;
    expect(badge.text).toBe('9,999+ updates');
    expect(badge.title).toBe('Updated 12,345 times.');
    expect(badge.className).toBe('count');
  });

  it('names the last update in the title, with singular time', () => {
    const last = { a2: { target: 'text', expression: 'value' } };
    expect(find(toTreeItems(tree().apps, { counts: { a2: 4 }, recent: {}, last }), 'a2')!.badges!.at(-1)!.title).toBe('Updated 4 times. Last: value in text');
    expect(find(toTreeItems(tree().apps, { counts: { a2: 1 }, recent: {} }), 'a2')!.badges!.at(-1)!.title).toBe('Updated 1 time.');
  });

  it('names the values of the last update in the title', () => {
    const title = (last: Record<string, object>) => find(toTreeItems(tree().apps, { counts: { a2: 4 }, recent: {}, last } as any), 'a2')!.badges!.at(-1)!.title;
    expect(title({ a2: { target: 'text', expression: 'value', value: '4', previous: '3' } })).toBe('Updated 4 times. Last: value in text: 3 → 4');
    expect(title({ a2: { target: 'span.title', expression: 'No. ${value}', value: '"No. 4"' } })).toBe('Updated 4 times. Last: value in span.title: "No. 4"');
  });

  it('names the cause of the last update in the title', () => {
    const last = { a2: { target: 'text', expression: 'value', cause: { rowId: 'tl-4', label: 'click button.save' } } };
    expect(find(toTreeItems(tree().apps, { counts: { a2: 2 }, recent: {}, last }), 'a2')!.badges!.at(-1)!.title).toBe('Updated 2 times. Last: value in text after click button.save');
  });

});

describe('ComponentsTab update counts', () => {
  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;
  let shell: any;
  let push: (counts: Record<string, number>, replace: boolean, last?: Record<string, { target: string; expression: string }>) => void;
  let treeChanged: () => void;
  let navigated: () => void;
  let pushErrors: (entries: any[]) => void;
  let pushRows: (rows: any[]) => void;

  const counter = () => find(tab.items, 'a2')!.badges!.find((b) => b.count);

  beforeEach(async () => {
    jest.useFakeTimers();
    debugHost = {
      getComponentTreeV2: mock().mockResolvedValue(tree()),
      getItemTexts: mock().mockResolvedValue({}),
      selectComponentByKey: mock(),
      unwatchComponent: mock().mockResolvedValue(true),
      getUpdateCounts: mock().mockResolvedValue({}),
      clearUpdateCounts: mock().mockResolvedValue(true),
      getErrorCounts: mock().mockResolvedValue({}),
      getWarningCounts: mock().mockResolvedValue({}),
    };
    announcer = new Announcer();
    announcer.announce = mock();
    shell = {
      selectedComponentKey: null,
      updateHighlight: true,
      updateHighlightError: null,
      refreshConsoleSlots: mock(),
      onTreeChanged: mock((fn: any) => ((treeChanged = fn), mock())),
      onUpdateCounts: mock((fn: any) => ((push = fn), mock())),
      onPageNavigated: mock((fn: any) => ((navigated = fn), mock())),
      onErrors: mock((fn: any) => ((pushErrors = fn), mock())),
      onTimelineRows: mock((fn: any) => ((pushRows = fn), mock())),
      onActivations: mock(() => mock()),
    };
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
    tab.activate(shell);
    tab.attaching();
    await flush();
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  it('pulls counts when attached and shows them', async () => {
    debugHost.getUpdateCounts.mockResolvedValue({ a2: 4 });
    tab.detaching();
    tab.attaching();
    await flush();
    expect(counter()?.text).toBe('4 updates');
  });

  it('applies 20 pushes within 200 ms once, with the last totals', () => {
    const before = tab.items;
    for (let i = 1; i <= 20; i++) {
      push({ a2: i }, false);
      jest.advanceTimersByTime(10);
    }
    expect(tab.items).toBe(before);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS - 200);
    expect(counter()?.text).toBe('20 updates');
    expect(tab.items).not.toBe(before);
  });

  it('marks a changed count recent for 600 ms', () => {
    push({ a2: 1 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    expect(counter()?.className).toBe('count recent');
    jest.advanceTimersByTime(RECENT_MS);
    expect(counter()?.className).toBe('count');
  });

  it('keeps the newest pushed last update for the badge title and forgets it on reset', () => {
    push({ a2: 1 }, false, { a2: { target: 'text', expression: 'count' } });
    push({ a2: 2 }, false, { a2: { target: 'text', expression: 'value' } });
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    expect(counter()?.title).toBe('Updated 2 times. Last: value in text');
    push({}, true);
    push({ a2: 1 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    expect(counter()?.title).toBe('Updated 1 time.');
  });

  it('keeps counts across a tree refresh', async () => {
    push({ a2: 2 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    treeChanged();
    jest.advanceTimersByTime(200);
    await flush();
    expect(debugHost.getComponentTreeV2).toHaveBeenCalledTimes(2);
    expect(counter()?.text).toBe('2 updates');
  });

  it('reloads the tree after a page navigation, retrying until the new page answers', async () => {
    debugHost.getComponentTreeV2.mockClear();
    debugHost.getComponentTreeV2.mockResolvedValueOnce({ error: 'hook not ready' }).mockResolvedValueOnce({ version: 1, apps: [], generatedAt: 0 });
    navigated();
    for (let i = 0; i < 3; i++) {
      jest.advanceTimersByTime(NAVIGATION_RETRY_MS);
      await flush();
    }
    expect(debugHost.getComponentTreeV2).toHaveBeenCalledTimes(3);
    expect(find(tab.items, 'a2')).toBeDefined();
    jest.advanceTimersByTime(NAVIGATION_RETRY_MS * 3);
    await flush();
    expect(debugHost.getComponentTreeV2).toHaveBeenCalledTimes(3);
  });

  it('Tracking off: no counts and no Clear counts with the setting off or in the error state', () => {
    expect(tab.clearCountsShown).toBe(true);
    push({ a2: 2 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    shell.updateHighlight = false;
    push({}, true);
    expect(counter()).toBeUndefined();
    expect(tab.clearCountsShown).toBe(false);
    shell.updateHighlight = true;
    shell.updateHighlightError = 'Could not attach to bindings: boom';
    push({ a2: 1 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    expect(counter()).toBeUndefined();
    expect(tab.clearCountsShown).toBe(false);
  });

  it('Clear counts clears the hook and the rows and announces it; disabled while all are 0', async () => {
    expect(tab.clearCountsTitle).toBe('No updates counted yet');
    expect(tab.clearCountsDisabled).toBe('true');
    push({ a2: 2 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    expect(tab.clearCountsDisabled).toBeNull();
    expect(tab.clearCountsTitle).toBe('Reset the update count badges on every component');
    shell.inspector = { dropUpdates: mock() };
    await tab.clearCounts();
    expect(debugHost.clearUpdateCounts).toHaveBeenCalledTimes(1);
    expect(shell.inspector.dropUpdates).toHaveBeenCalledTimes(1);
    expect(counter()).toBeUndefined();
    expect(tab.clearCountsDisabled).toBe('true');
    expect(announcer.announce).toHaveBeenCalledWith('Update counts cleared');
    await tab.clearCounts();
    expect(debugHost.clearUpdateCounts).toHaveBeenCalledTimes(1);
  });

  it('pulls counts when the panel is shown and drops pushes while hidden', async () => {
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: false } }));
    push({ a2: 1 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    expect(counter()).toBeUndefined();
    debugHost.getUpdateCounts.mockResolvedValue({ a2: 3 });
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    await flush();
    expect(counter()?.text).toBe('3 updates');
  });

  it('resets counts on navigation', () => {
    push({ a2: 2 }, false);
    jest.advanceTimersByTime(COUNTS_FLUSH_MS);
    navigated();
    expect(counter()).toBeUndefined();
  });

  const errorBadge = (id = 'a2') => find(tab.items, id)!.badges!.find((b) => b.className?.includes('errors'));

  it('pulls error counts when attached and shows a red !N badge, even with update counts off', async () => {
    shell.updateHighlight = false;
    debugHost.getErrorCounts.mockResolvedValue({ a2: 3 });
    tab.detaching();
    tab.attaching();
    await flush();
    expect(errorBadge()).toMatchObject({ text: '3 errors', word: '3 errors', title: '3 errors. Select to see them', className: 'count errors' });
  });

  it('counts pushed errors per component, and clears one component', () => {
    pushErrors([{ id: 1, t: 0, message: 'x', source: 'lifecycle', componentId: 'a2', componentName: 'counter' }, { id: 2, t: 0, message: 'y', source: 'error' }]);
    expect(errorBadge()).toMatchObject({ text: '1 error', word: '1 error', title: '1 error. Select to see it' });
    expect(errorBadge('a1')).toBeUndefined();
    shell.problems = { removeComponent: mock() };
    tab.onErrorsCleared('a2');
    expect(errorBadge()).toBeUndefined();
    expect(shell.problems.removeComponent).toHaveBeenCalledWith('a2');
  });

  it('Badges go too: an emptied error log leaves no badge', () => {
    pushErrors([{ id: 1, t: 0, message: 'x', source: 'lifecycle', componentId: 'a2', componentName: 'counter' }]);
    expect(errorBadge()?.text).toBe('1 error');
    tab.onAllErrorsCleared();
    expect(errorBadge()).toBeUndefined();
  });

  it('an emptied error log of one frame leaves the badges of the others', () => {
    const entry = { id: 1, t: 0, message: 'x', source: 'lifecycle', componentId: 'a2', componentName: 'counter' };
    const frame = 'http://localhost/child.html';
    pushErrors([entry]);
    shell.selectedFrame = frame;
    pushErrors([entry]);
    expect((tab as any).errorCounts).toEqual({ a2: 1, [`a2@${frame}`]: 1 });
    tab.onAllErrorsCleared();
    expect((tab as any).errorCounts).toEqual({ a2: 1 });
    pushErrors([entry]);
    shell.selectedFrame = null;
    tab.onAllErrorsCleared();
    expect((tab as any).errorCounts).toEqual({ [`a2@${frame}`]: 1 });
  });

  it('pulls error counts again when the panel is shown, for errors thrown before the page streamed', async () => {
    await flush();
    expect(errorBadge()).toBeUndefined();
    debugHost.getErrorCounts.mockResolvedValue({ a2: 1 });
    window.dispatchEvent(new CustomEvent(PANEL_VISIBILITY_EVENT, { detail: { visible: true } }));
    await flush();
    expect(errorBadge()?.text).toBe('1 error');
  });

  it('keeps an error pushed while the attach-time pull was in flight, without counting it twice', async () => {
    let answer: (counts: Record<string, number>) => void = () => {};
    debugHost.getErrorCounts.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    tab.detaching();
    tab.attaching();
    pushErrors([{ id: 1, t: 0, message: 'x', source: 'lifecycle', componentId: 'a2', componentName: 'counter' }]);
    answer({});
    await flush();
    expect(errorBadge()?.text).toBe('1 error');
    tab.detaching();
    tab.attaching();
    pushErrors([{ id: 2, t: 0, message: 'y', source: 'lifecycle', componentId: 'a2', componentName: 'counter' }]);
    answer({ a2: 2 });
    await flush();
    expect(errorBadge()?.text).toBe('2 errors');
  });

  const warningBadge = (id = 'a2') => find(tab.items, id)!.badges!.find((b) => b.className?.includes('warnings'));
  const warningRow = (count: number, id = 'w1') => ({ id, seq: count, t: 0, layer: 'warnings', title: 'x', count, componentId: 'a2', componentName: 'counter' });

  const pushWarnings = async (page: Record<string, number>, ...rows: object[]) => {
    debugHost.getWarningCounts.mockResolvedValue(page);
    pushRows(rows.length ? rows : [warningRow(1)]);
    await flush();
  };

  it('Two warnings: shows a warning badge after the error badge, in the row words', async () => {
    pushErrors([{ id: 1, t: 0, message: 'x', source: 'lifecycle', componentId: 'a2', componentName: 'counter' }]);
    await pushWarnings({ a2: 2 }, warningRow(2), { id: 'e1', seq: 3, t: 0, layer: 'events', title: 'click', componentId: 'a2' });
    expect(warningBadge()).toMatchObject({ text: '2 warnings', word: '2 warnings', count: true, title: '2 Aurelia warnings recorded by the Timeline' });
    const classes = find(tab.items, 'a2')!.badges!.map((b) => b.className);
    expect(classes.indexOf('count warnings')).toBe(classes.indexOf('count errors') + 1);
  });

  it('one warning reads singular', async () => {
    await pushWarnings({ a2: 1 });
    expect(warningBadge()).toMatchObject({ text: '1 warning', title: '1 Aurelia warning recorded by the Timeline' });
  });

  it('re-pulls the page counts on a pushed warning, so a new text after the pull adds up', async () => {
    debugHost.getWarningCounts.mockResolvedValue({ a2: 1 });
    tab.detaching();
    tab.attaching();
    await flush();
    expect(warningBadge()?.text).toBe('1 warning');
    await pushWarnings({ a2: 2 }, warningRow(1, 'w2'));
    expect(warningBadge()?.text).toBe('2 warnings');
  });

  it('does not pull for rows without warnings', async () => {
    debugHost.getWarningCounts.mockClear();
    pushRows([{ id: 'e1', seq: 1, t: 0, layer: 'events', title: 'click', componentId: 'a2' }]);
    await flush();
    expect(debugHost.getWarningCounts).not.toHaveBeenCalled();
  });

  it('Timeline Clear and navigation drop the warning badges', async () => {
    await pushWarnings({ a2: 2 });
    tab.onTimelineCleared();
    expect(warningBadge()).toBeUndefined();
    await pushWarnings({ a2: 2 });
    navigated();
    expect(warningBadge()).toBeUndefined();
  });

  it('drops error counts on navigation', () => {
    pushErrors([{ id: 1, t: 0, message: 'x', source: 'lifecycle', componentId: 'a2', componentName: 'counter' }]);
    navigated();
    expect(errorBadge()).toBeUndefined();
  });
});

describe('tree-view count badge', () => {
  async function render(filter = '') {
    const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');
    const select = mock();
    const open = mock();
    const App = class {
      nodes = toTreeItems(tree().apps, { counts: { a2: 2 }, recent: { a2: true } });
      selectedId: string | null = null;
      filter = filter;
      select = select;
      open = open;
    };
    const fixture = createFixture(
      '<tree-view nodes.bind="nodes" selected-id.bind="selectedId" filter.bind="filter" on-select.bind="select" on-open.bind="open"></tree-view>',
      App,
      [TreeViewElement, Registration.instance(IPlatform, PLATFORM)],
    );
    await fixture.startPromise;
    return Object.assign(fixture, { select, open });
  }

  it('renders the count last, aria-hidden, with modifier and title, and puts it in the row label', async () => {
    const { appHost, stop } = await render();
    const row = appHost.querySelector('#tree-a2')!;
    const badges = [...row.querySelectorAll('.node-kind')];
    const count = badges.at(-1)!;
    expect(count.textContent).toBe('2 updates');
    expect(count.className).toBe('node-kind count recent');
    expect(count.getAttribute('title')).toBe('Updated 2 times.');
    expect(count.getAttribute('aria-hidden')).toBe('true');
    expect(row.getAttribute('aria-label')).toContain('updated 2 times');
    await stop(true);
  });

  it('a click on the count only selects the row', async () => {
    const { appHost, select, open, stop } = await render();
    (appHost.querySelector('#tree-a2 .count') as HTMLElement).click();
    expect(select).toHaveBeenCalledWith('a2');
    expect(open).not.toHaveBeenCalled();
    await stop(true);
  });

  it.each(['2', '×', 'updated'])('search for %s does not match the count', async (query) => {
    const { appHost, stop } = await render(query);
    await tasksSettled();
    expect((appHost.querySelector('#tree-a2') as HTMLElement).hidden).toBe(true);
    await stop(true);
  });
});
