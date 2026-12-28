import { describe, it, expect, mock, jest, afterEach, spyOn } from 'bun:test';
import './setup';
import { readFileSync } from 'node:fs';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { TreeView, type TreeItem, type TreeSearch } from '@/sidebar/components/tree-view';
import { nextMatch } from '@/sidebar/components/tree-search';
import { parseTreeQuery, rowFilterOf, toTreeItems } from '@/panel/tabs/components-tab';
import { defineElement } from './helpers';

const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');

const leaf = (id: string, label = id, badges?: TreeItem['badges']): TreeItem => ({ id, label, badges, children: [] });

function fixtureTree(extraUsers: TreeItem[] = []): TreeItem[] {
  return [{
    id: 'app', label: 'app', children: [
      leaf('c1', 'counter'),
      leaf('c2', 'counter'),
      { id: 'if', label: 'if', badges: [{ text: 'template', word: 'template controller' }], children: [leaf('panel', 'toggled-panel')] },
      { id: 'repeat', label: 'repeat', badges: [{ text: 'template', word: 'template controller' }], children: [leaf('u1', 'user-card'), leaf('u2', 'user-card'), ...extraUsers] },
      leaf('note', 'plain-note', [{ text: 'no host element', word: 'no host element', alias: 'containerless' }]),
      { id: 'card', label: 'shadow-card', children: [leaf('child', 'shadow-child', [{ text: 'shadow', word: 'shadow' }])] },
    ],
  }];
}

async function render(nodes = fixtureTree()) {
  const select = mock();
  const open = mock();
  const App = class {
    nodes = nodes;
    selectedId: string | null = null;
    filter = '';
    search: TreeSearch | null = null;
    hints: Record<string, string> = {};
    hintDescriptions: Record<string, string> = {};
    hoverId: string | null = null;
    tree!: TreeView;
    open = open;
    select = (id: string) => {
      select(id);
      this.selectedId = id;
    };
  };
  const fixture = createFixture(
    '<tree-view component.ref="tree" nodes.bind="nodes" selected-id.bind="selectedId" filter.bind="filter" search.bind="search" hints.bind="hints" hint-descriptions.bind="hintDescriptions" hover-id.bind="hoverId" on-select.bind="select" on-open.bind="open"></tree-view>',
    App,
    [TreeViewElement, Registration.instance(IPlatform, PLATFORM)],
  );
  await fixture.startPromise;
  document.body.appendChild(fixture.appHost);
  const { appHost } = fixture;
  return { appHost, stop: fixture.stop, select, open, app: fixture.component as InstanceType<typeof App> };
}

const rows = (root: Element) => [...root.querySelectorAll('[role="treeitem"]')] as HTMLElement[];
const row = (root: Element, id: string) => root.querySelector<HTMLElement>(`#tree-${id}`)!;
const tabbable = (root: Element) => rows(root).filter((r) => r.getAttribute('tabindex') === '0');
const activeId = () => (document.activeElement as HTMLElement | null)?.id;

async function press(key: string, init: KeyboardEventInit = {}) {
  (document.activeElement as HTMLElement).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
  await tasksSettled();
}

describe('tree-view', () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it('marks the picker-hovered row and scrolls it into view without taking focus', async () => {
    const { appHost, app, stop } = await render();
    const scroll = mock();
    row(appHost, 'note').scrollIntoView = scroll;
    const before = document.activeElement;
    app.hoverId = 'note';
    await tasksSettled();
    expect(row(appHost, 'note').classList.contains('picker-hover')).toBe(true);
    expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
    expect(document.activeElement).toBe(before);
    app.hoverId = null;
    await tasksSettled();
    expect(appHost.querySelectorAll('.picker-hover')).toHaveLength(0);
    await stop(true);
  });

  it('renders ARIA tree attributes and badge words in the accessible name', async () => {
    const { appHost, stop } = await render();
    const tree = appHost.querySelector('[role="tree"]')!;
    expect(tree.getAttribute('aria-label')).toBe('Components');
    const app = row(appHost, 'app');
    const repeat = row(appHost, 'repeat');
    expect(app.getAttribute('aria-level')).toBe('1');
    expect(repeat.getAttribute('aria-level')).toBe('2');
    expect(repeat.getAttribute('aria-setsize')).toBe('6');
    expect(repeat.getAttribute('aria-posinset')).toBe('4');
    expect(repeat.getAttribute('aria-expanded')).toBe('true');
    expect(row(appHost, 'c1').hasAttribute('aria-expanded')).toBe(false);
    expect(rows(appHost).every((r) => r.getAttribute('aria-selected') === 'false')).toBe(true);
    expect(row(appHost, 'child').getAttribute('aria-label')).toContain('shadow');
    expect(row(appHost, 'note').getAttribute('aria-label')).toContain('no host element');
    expect(row(appHost, 'if').getAttribute('aria-label')).toContain('template controller');
    await stop(true);
  });

  it('keeps exactly one tabbable row through updates, removal, filter and clear', async () => {
    const { appHost, app, stop } = await render();
    expect(tabbable(appHost).map((r) => r.id)).toEqual(['tree-app']);

    app.nodes = fixtureTree([leaf('u3', 'user-card')]);
    await tasksSettled();
    expect(tabbable(appHost)).toHaveLength(1);

    row(appHost, 'panel').focus();
    await tasksSettled();
    app.nodes = fixtureTree().map((n) => ({ ...n, children: n.children.map((c) => (c.id === 'if' ? { ...c, children: [] } : c)) }));
    await tasksSettled();
    expect(tabbable(appHost)).toHaveLength(1);
    expect(activeId()).toBe('tree-if');

    app.filter = 'user';
    await tasksSettled();
    expect(tabbable(appHost)).toHaveLength(1);
    app.filter = '';
    await tasksSettled();
    expect(tabbable(appHost)).toHaveLength(1);
    await stop(true);
  });

  it('moves focus off a removed row to its next sibling, previous sibling or parent', async () => {
    const { appHost, app, stop } = await render();
    row(appHost, 'u1').focus();
    await tasksSettled();
    const without = (ids: string[]) => {
      const strip = (items: TreeItem[]): TreeItem[] => items.filter((i) => !ids.includes(i.id)).map((i) => ({ ...i, children: strip(i.children) }));
      return strip(fixtureTree());
    };
    app.nodes = without(['u1']);
    await tasksSettled();
    expect(activeId()).toBe('tree-u2');
    app.nodes = without(['u1', 'u2']);
    await tasksSettled();
    expect(activeId()).toBe('tree-repeat');
    await stop(true);
  });

  it('navigates with arrows, Home and End without selecting', async () => {
    const { appHost, select, stop } = await render();
    row(appHost, 'app').focus();
    await press('ArrowDown');
    expect(activeId()).toBe('tree-c1');
    await press('ArrowUp');
    await press('ArrowLeft');
    expect(row(appHost, 'app').getAttribute('aria-expanded')).toBe('false');
    expect(rows(appHost)).toHaveLength(1);
    await press('ArrowRight');
    expect(row(appHost, 'app').getAttribute('aria-expanded')).toBe('true');
    await press('ArrowRight');
    expect(activeId()).toBe('tree-c1');
    await press('ArrowLeft');
    expect(activeId()).toBe('tree-app');
    await press('End');
    expect(activeId()).toBe('tree-child');
    await press('Home');
    expect(activeId()).toBe('tree-app');
    expect(select).not.toHaveBeenCalled();
    await stop(true);
  });

  it('moves by a page with PgDn and PgUp', async () => {
    const { appHost, select, stop } = await render();
    row(appHost, 'app').focus();
    await press('PageDown');
    expect(activeId()).toBe('tree-child');
    await press('PageUp');
    expect(activeId()).toBe('tree-app');
    expect(select).not.toHaveBeenCalled();
    await stop(true);
  });

  it('selects with Enter and Space only', async () => {
    const { appHost, select, stop } = await render();
    row(appHost, 'app').focus();
    await press('ArrowDown');
    await press('ArrowDown');
    expect(select).not.toHaveBeenCalled();
    await press('Enter');
    expect(select.mock.calls).toEqual([['c2']]);
    expect(row(appHost, 'c2').getAttribute('aria-selected')).toBe('true');
    await press('ArrowDown');
    await press(' ');
    expect(select.mock.calls.at(-1)).toEqual(['if']);
    await stop(true);
  });

  it('opens with Alt+Enter, like a double click, without selecting', async () => {
    const { appHost, select, open, stop } = await render();
    row(appHost, 'app').focus();
    await press('ArrowDown');
    await press('Enter', { altKey: true });
    expect(open.mock.calls).toEqual([['c1']]);
    expect(select).not.toHaveBeenCalled();
    row(appHost, 'c2').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(open.mock.calls.at(-1)).toEqual(['c2']);
    await stop(true);
  });

  it('selects on plain Enter without opening', async () => {
    const { appHost, select, open, stop } = await render();
    row(appHost, 'app').focus();
    await press('Enter');
    expect(select.mock.calls).toEqual([['app']]);
    expect(open).not.toHaveBeenCalled();
    await stop(true);
  });

  it('says in the tooltip of the name where a double-click leads, not in the name read out', async () => {
    const { appHost, stop } = await render([{ id: 'x', label: 'x', opens: 'Use in Navigate', children: [] }, leaf('y')]);
    const name = (id: string) => row(appHost, id).querySelector<HTMLElement>('.node-name')!.title;
    expect([name('x'), name('y')]).toEqual(['x\nDouble-click or Alt+Enter: Use in Navigate', 'y']);
    expect(row(appHost, 'x').getAttribute('aria-label')).toBe('x');
    await stop(true);
  });

  it('ignores Alt+Enter when focus is outside the tree', async () => {
    const { open, select, stop } = await render();
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    await press('Enter', { altKey: true });
    expect(open).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
    input.remove();
    await stop(true);
  });

  it('renders optional keyshortcuts and title on the row', async () => {
    const { appHost, stop } = await render([{ id: 'x', label: 'x', keyshortcuts: 'Alt+Enter', title: 'Open x', children: [] }, leaf('y')]);
    expect(row(appHost, 'x').getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
    expect(row(appHost, 'x').getAttribute('title')).toBe('Open x');
    expect(row(appHost, 'y').hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(row(appHost, 'y').hasAttribute('title')).toBe(false);
    await stop(true);
  });

  it('starts a row collapsed when its item asks for it, and keeps the user state for known rows', async () => {
    const collapsedApp = () => fixtureTree().map((item) => ({ ...item, collapsed: true }));
    const { appHost, app, stop } = await render(collapsedApp());
    expect(row(appHost, 'app').getAttribute('aria-expanded')).toBe('false');
    app.tree.toggle('app');
    await tasksSettled();
    app.nodes = collapsedApp();
    await tasksSettled();
    expect(row(appHost, 'app').getAttribute('aria-expanded')).toBe('true');
    await stop(true);
  });

  it('shows a lazy row as expandable before its children load and reports each toggle', async () => {
    const lazy = (children: TreeItem[] = []): TreeItem[] => [...fixtureTree(), { id: 'frame@http://x/', label: 'iframe x/', children, lazy: children.length === 0, collapsed: true }];
    const { appHost, app, stop } = await render(lazy());
    const row = (root: Element, id: string) => root.querySelector<HTMLElement>(`[id="tree-${id}"]`)!;
    const toggled = mock();
    app.tree.onToggle = toggled;
    expect(row(appHost, 'frame@http://x/').getAttribute('aria-expanded')).toBe('false');
    app.tree.toggle('frame@http://x/');
    await tasksSettled();
    expect(toggled.mock.calls).toEqual([['frame@http://x/', true]]);
    expect(row(appHost, 'frame@http://x/').getAttribute('aria-expanded')).toBe('true');
    app.nodes = lazy([leaf('aui-1@http://x/', 'app')]);
    await tasksSettled();
    expect(row(appHost, 'aui-1@http://x/').getAttribute('aria-level')).toBe('2');
    app.tree.toggle('frame@http://x/');
    expect(toggled.mock.calls.at(-1)).toEqual(['frame@http://x/', false]);
    app.tree.expandAll();
    expect(toggled.mock.calls.at(-1)).toEqual(['frame@http://x/', true]);
    await stop(true);
  });

  it('expands all siblings with *', async () => {
    const { appHost, stop } = await render();
    row(appHost, 'if').focus();
    await press('ArrowLeft');
    await press('ArrowDown');
    await press('ArrowLeft');
    expect(row(appHost, 'if').getAttribute('aria-expanded')).toBe('false');
    expect(row(appHost, 'repeat').getAttribute('aria-expanded')).toBe('false');
    await press('*');
    expect(row(appHost, 'if').getAttribute('aria-expanded')).toBe('true');
    expect(row(appHost, 'repeat').getAttribute('aria-expanded')).toBe('true');
    expect(row(appHost, 'card').getAttribute('aria-expanded')).toBe('true');
    await stop(true);
  });

  it('type-ahead cycles matching rows, resets after 500 ms and ignores modifiers', async () => {
    jest.useFakeTimers();
    const { appHost, stop } = await render();
    row(appHost, 'app').focus();
    await press('u');
    expect(activeId()).toBe('tree-u1');
    await press('u');
    expect(activeId()).toBe('tree-u2');
    await press('s', { ctrlKey: true });
    expect(activeId()).toBe('tree-u2');
    jest.advanceTimersByTime(500);
    await press('c');
    expect(activeId()).toBe('tree-c1');
    await stop(true);
  });

  it('shows console hints and descriptions from keyed maps without new items', async () => {
    const { appHost, app, stop } = await render();
    const nodes = app.nodes;
    expect(appHost.querySelectorAll('.console-hint')).toHaveLength(0);
    expect(row(appHost, 'c1').hasAttribute('aria-description')).toBe(false);

    app.hints = { c1: '$au0' };
    app.hintDescriptions = { c1: 'Console: $au0' };
    await tasksSettled();
    const hint = row(appHost, 'c1').querySelector('.console-hint')!;
    expect(hint.textContent!.trim()).toBe('$au0');
    expect(hint.getAttribute('aria-hidden')).toBe('true');
    expect(row(appHost, 'c1').getAttribute('aria-description')).toBe('Console: $au0');
    expect(row(appHost, 'c2').querySelector('.console-hint')).toBeNull();
    expect(row(appHost, 'c2').hasAttribute('aria-description')).toBe(false);

    app.hints = { c2: '$au0', c1: '$au1' };
    await tasksSettled();
    expect(row(appHost, 'c1').querySelector('.console-hint')!.textContent!.trim()).toBe('$au1');
    expect(row(appHost, 'c2').querySelector('.console-hint')!.textContent!.trim()).toBe('$au0');
    expect(app.nodes).toBe(nodes);

    app.filter = 'au0';
    await tasksSettled();
    expect((app.tree as TreeView).matchCount).toBe(0);
    await stop(true);
  });

  it('filters in place with marks and visible ancestors, and restores collapse on clear', async () => {
    const { appHost, app, stop } = await render();
    row(appHost, 'repeat').focus();
    await press('ArrowLeft');
    expect(row(appHost, 'u1')).toBeNull();

    app.filter = 'user';
    await tasksSettled();
    expect(row(appHost, 'u1').querySelector('mark')!.textContent).toBe('user');
    expect(row(appHost, 'repeat').hidden).toBe(false);
    expect(row(appHost, 'app').hidden).toBe(false);
    expect(row(appHost, 'c1').hidden).toBe(true);
    expect((app.tree as TreeView).matchCount).toBe(2);

    app.filter = 'shadow';
    await tasksSettled();
    expect(row(appHost, 'child').hidden).toBe(false);

    app.filter = 'controller';
    await tasksSettled();
    expect(row(appHost, 'if').hidden).toBe(false);

    app.filter = '';
    await tasksSettled();
    expect(row(appHost, 'repeat').getAttribute('aria-expanded')).toBe('false');
    expect(row(appHost, 'u1')).toBeNull();
    await stop(true);
  });

  it('Exclusion keeps matching children: -repeat user leaves repeat visible as an ancestor, not as a match', async () => {
    const { appHost, app, stop } = await render();
    const query = parseTreeQuery('-repeat user');
    app.search = { text: query.text, test: rowFilterOf(query) };
    await tasksSettled();
    const tree = app.tree as TreeView;
    expect(tree.matchIds).toEqual(['u1', 'u2']);
    expect(row(appHost, 'repeat').hidden).toBe(false);
    expect(row(appHost, 'c1').hidden).toBe(true);
    await stop(true);
  });

  it('Class name finds the element: UserCard matches user-card and marks all of it', async () => {
    const { appHost, app, stop } = await render();
    app.search = { text: 'UserCard', test: null };
    await tasksSettled();
    expect(app.tree.matchIds).toEqual(['u1', 'u2']);
    expect(row(appHost, 'u1').querySelector('mark')!.textContent).toBe('user-card');
    await stop(true);
  });

  it('Regex unchanged and the plain filter is not folded', async () => {
    const { app, stop } = await render();
    app.tree.regex = true;
    app.search = { text: 'UserCard', test: null };
    await tasksSettled();
    expect(app.tree.matchIds).toEqual([]);
    app.tree.regex = false;
    app.search = null;
    app.filter = 'UserCard';
    await tasksSettled();
    expect(app.tree.matchIds).toEqual([]);
    await stop(true);
  });

  it('A search with text and a row test walks the tree once', async () => {
    const { app, stop } = await render();
    const refresh = spyOn(app.tree as any, 'refresh');
    app.search = { text: 'user', test: rowFilterOf(parseTreeQuery('-repeat')) };
    await tasksSettled();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(app.tree.matchIds).toEqual(['u1', 'u2']);
    await stop(true);
  });

  it('Errors and updates: has:errors and is:updated match only rows with those badges, in place', async () => {
    const errors = { text: '1 error', word: '1 error', count: true, className: 'count errors' };
    const updated = { text: '3 updates', word: 'updated 3 times', count: true, className: 'count' };
    const nodes = fixtureTree([leaf('u3', 'user-card', [errors])]);
    nodes[0].children[0] = leaf('c1', 'counter', [updated]);
    const { appHost, app, stop } = await render(nodes);
    const tree = app.tree as TreeView;
    app.search = { text: '', test: rowFilterOf(parseTreeQuery('has:errors')) };
    await tasksSettled();
    expect(tree.matchIds).toEqual(['u3']);
    expect(row(appHost, 'repeat').hidden).toBe(false);
    expect(row(appHost, 'c1').hidden).toBe(true);
    app.search = { text: '', test: rowFilterOf(parseTreeQuery('is:updated')) };
    await tasksSettled();
    expect(tree.matchIds).toEqual(['c1']);
    app.search = null;
    await tasksSettled();
    expect(tree.matchIds).toEqual([]);
    expect(row(appHost, 'c1').hidden).toBe(false);
    await stop(true);
  });

  it('collapses every row below the roots and expands every row again', async () => {
    const { appHost, app, stop } = await render();
    const tree = app.tree as TreeView;
    expect(tree.anyCollapsed).toBe(false);
    tree.collapseAll();
    await tasksSettled();
    expect(tree.anyCollapsed).toBe(true);
    expect(row(appHost, 'app').getAttribute('aria-expanded')).toBe('true');
    expect(rows(appHost).map((r) => r.id)).toEqual(['tree-app', 'tree-c1', 'tree-c2', 'tree-if', 'tree-repeat', 'tree-note', 'tree-card']);
    expect(['if', 'repeat', 'card'].map((id) => row(appHost, id).getAttribute('aria-expanded'))).toEqual(['false', 'false', 'false']);
    expect(tree.isShown('u1')).toBe(false);
    expect(tree.isShown('repeat')).toBe(true);
    expect(tree.rootOf('u1')).toBe('app');
    tree.expandAll();
    await tasksSettled();
    expect(rows(appHost).filter((r) => r.hasAttribute('aria-expanded')).map((r) => r.getAttribute('aria-expanded'))).toEqual(['true', 'true', 'true', 'true']);
    expect(tree.isShown('u1')).toBe(true);
    expect(tree.anyCollapsed).toBe(false);
    await stop(true);
  });

  it('While a filter is on, Collapse all closes the matching rows too, keeps every match counted and leaves the own expansion alone', async () => {
    const { appHost, app, stop } = await render();
    const tree = app.tree as TreeView;
    app.filter = 'user';
    await tasksSettled();
    const visible = () => rows(appHost).filter((r) => !r.hidden).map((r) => r.id);
    const open = visible();
    expect(tree.anyCollapsed).toBe(false);
    tree.collapseAll();
    await tasksSettled();
    expect(visible()).toEqual(['tree-app', 'tree-repeat']);
    expect([tree.anyCollapsed, tree.matchIds.length, tree.isShown('u1')]).toEqual([true, 2, false]);
    tree.reveal('u1');
    await tasksSettled();
    expect(visible()).toEqual(open);
    tree.toggle('repeat');
    await tasksSettled();
    expect(row(appHost, 'u1').hidden).toBe(true);
    app.filter = 'user-';
    await tasksSettled();
    expect(row(appHost, 'u1').hidden).toBe(false);
    tree.collapseAll();
    app.filter = '';
    await tasksSettled();
    expect(rows(appHost).filter((r) => r.hasAttribute('aria-expanded')).map((r) => r.getAttribute('aria-expanded'))).toEqual(['true', 'true', 'true', 'true']);
    await stop(true);
  });

  it('A frame whose rows are not loaded is shown closed under a filter, and opening it loads it', async () => {
    const { appHost, app, stop } = await render([{ id: 'frame', label: 'frame shop', lazy: true, collapsed: true, children: [] }]);
    const tree = app.tree as TreeView;
    const toggles: unknown[] = [];
    tree.onToggle = (...args) => void toggles.push(args);
    app.filter = 'shop';
    await tasksSettled();
    expect(row(appHost, 'frame').getAttribute('aria-expanded')).toBe('false');
    tree.toggle('frame');
    expect(toggles).toEqual([['frame', true]]);
    await stop(true);
  });

  it('A heading row is never a match', async () => {
    const { appHost, app, stop } = await render([{ id: 'g', label: 'Elements (1)', heading: true, children: [leaf('e', 'element-list')] }]);
    app.filter = 'element';
    await tasksSettled();
    expect(app.tree.matchIds).toEqual(['e']);
    expect(row(appHost, 'g').querySelector('mark')).toBeNull();
    await stop(true);
  });

  it('collapses the roots too when nothing below them can collapse', async () => {
    const { appHost, app, stop } = await render();
    const tree = app.tree as TreeView;
    app.nodes = [{ id: 'a', label: 'a', children: [{ id: 'a1', label: 'a1', children: [] }] }, { id: 'b', label: 'b', children: [] }];
    await tasksSettled();
    expect(tree.anyExpandable).toBe(true);
    tree.collapseAll();
    await tasksSettled();
    expect(row(appHost, 'a').getAttribute('aria-expanded')).toBe('false');
    app.nodes = [{ id: 'b', label: 'b', children: [] }];
    await tasksSettled();
    expect(tree.anyExpandable).toBe(false);
    await stop(true);
  });

  it('Tree indent: a row indents 12 px per level', async () => {
    const { appHost, stop } = await render();
    expect([row(appHost, 'app').style.paddingLeft, row(appHost, 'u1').style.paddingLeft]).toEqual(['4px', '28px']);
    await stop(true);
  });

  it('reveal expands the ancestors of a row', async () => {
    const { appHost, app, stop } = await render();
    row(appHost, 'app').focus();
    await press('ArrowLeft');
    (app.tree as TreeView).reveal('u2');
    await tasksSettled();
    expect(row(appHost, 'u2')).not.toBeNull();
    await stop(true);
  });
  it('Label parts and Either name: a written tag row reads both names and matches a search for either', async () => {
    const card = { componentId: 'pc', name: 'user-card', tag: 'person-card', kind: 'custom-element' as const, containerless: false, inShadowRoot: false, appIndex: 0, children: [] };
    const { app, appHost, stop } = await render(toTreeItems([card]));
    const el = row(appHost, 'pc');
    expect([el.querySelector('.node-name')!.textContent!.trim(), el.querySelector('.registered-name')!.textContent!.trim()]).toEqual(['person-card', 'as user-card']);
    expect(el.getAttribute('aria-label')).toBe('person-card, registered as user-card');
    const tree = app.tree as TreeView;
    for (const filter of ['person-card', 'user-card']) {
      app.filter = filter;
      await tasksSettled();
      expect(tree.matchIds).toEqual(['pc']);
    }
    await stop(true);
  });

  it('Match only on the registered name: the registered-name part marks the match, the label none', async () => {
    const card = { componentId: 'pc', name: 'user-card', tag: 'person-card', kind: 'custom-element' as const, containerless: false, inShadowRoot: false, appIndex: 0, children: [] };
    const { app, appHost, stop } = await render(toTreeItems([card]));
    app.filter = 'USER-card';
    await tasksSettled();
    const el = row(appHost, 'pc');
    expect((app.tree as TreeView).matchIds).toEqual(['pc']);
    expect(el.querySelectorAll('.node-name mark').length).toBe(0);
    expect([...el.querySelectorAll('.registered-name mark')].map((m) => m.textContent)).toEqual(['user-card']);
    expect(el.querySelector('.registered-name')!.textContent).toBe('as user-card');
    app.filter = 'person';
    await tasksSettled();
    expect(el.querySelectorAll('.registered-name mark').length).toBe(0);
    expect([...el.querySelectorAll('.node-name mark')].map((m) => m.textContent)).toEqual(['person']);
    await stop(true);
  });

  it('lists visible matches in display order, including badge-word matches', async () => {
    const { app, stop } = await render();
    const tree = app.tree as TreeView;
    app.filter = 'user';
    await tasksSettled();
    expect(tree.matchIds).toEqual(['u1', 'u2']);
    app.filter = 'template';
    await tasksSettled();
    expect(tree.matchIds).toEqual(['if', 'repeat']);
    app.filter = 'containerless';
    await tasksSettled();
    expect(tree.matchIds).toEqual(['note']);
    app.filter = 'c';
    await tasksSettled();
    expect(tree.matchCount).toBe(tree.matchIds.length);
    app.filter = '';
    await tasksSettled();
    expect(tree.matchIds).toEqual([]);
    await stop(true);
  });
});

const many = (n: number, prefix = 'item'): TreeItem[] => [{ id: 'root', label: 'root', children: Array.from({ length: n }, (_, i) => leaf(`${prefix}-${i}`)) }];
const body = (root: Element) => root.querySelector<HTMLElement>('.tree-body')!;
const spacers = (root: Element) => [...root.querySelectorAll<HTMLElement>('.tree-spacer')];
const windowTop = (root: Element) => root.querySelector<HTMLElement>('.tree-window')!.style.top;
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

async function scrollTo(root: Element, top: number) {
  body(root).scrollTop = top;
  body(root).dispatchEvent(new Event('scroll'));
  await frame();
  await tasksSettled();
}

async function viewport(root: Element, height: number) {
  Object.defineProperty(body(root), 'clientHeight', { configurable: true, value: height });
  await scrollTo(root, 0);
}

describe('condition of if and switch', () => {
  const nodes = () => [{ ...leaf('i', 'if', [{ text: 'forced', word: 'forced' }]), condition: 'show&&items.length' }, leaf('j', 'if')];

  it('stands between the name and the badges, whole in the title and the accessible name', async () => {
    const { appHost, stop } = await render(nodes());
    const el = row(appHost, 'i');
    expect([...el.querySelectorAll('span[class]')].map((s) => [s.classList[0], s.textContent!.trim()])).toEqual([
      ['disclosure-spacer', ''],
      ['node-name', 'if'],
      ['node-condition', 'show&&items.length'],
      ['node-kind', 'forced'],
    ]);
    expect(el.getAttribute('aria-label')).toBe('if, show&&items.length, forced');
    expect([el.title, el.querySelector<HTMLElement>('.node-name')!.title, el.querySelector('.node-condition')!.getAttribute('title')]).toEqual(['if, show&&items.length', 'if, show&&items.length', null]);
    expect(row(appHost, 'j').querySelectorAll('.node-condition').length).toBe(0);
    expect([row(appHost, 'j').getAttribute('aria-label'), row(appHost, 'j').title, row(appHost, 'j').querySelector<HTMLElement>('.node-name')!.title]).toEqual(['if', '', 'if']);
    await stop(true);
  });

  it('is not found by the search', async () => {
    const { appHost, app, stop } = await render(nodes());
    app.filter = 'items';
    await tasksSettled();
    expect(rows(appHost).filter((r) => !r.hidden).length).toBe(0);
    await stop(true);
  });

  it('gives way before the name and the badges', () => {
    const css = readFileSync('src/sidebar/styles/component-tree.css', 'utf8').replace(/\s+/g, ' ');
    expect(css).toContain('.node-name:has(+ .node-condition) { flex-grow: 0; }');
    expect(css).toMatch(/\.node-condition \{ flex: 1 1 0; min-width: 0; overflow: hidden; text-overflow: ellipsis;/);
  });
});

describe('item text of a repeated component', () => {
  const nodes = () => [{ ...leaf('a', 'user-card', [{ text: 'forced', word: 'forced' }]), itemText: 'John Doe' }, { ...leaf('b', 'user-card'), itemText: 'Jane Smith' }];

  it('stands between the name and the badges, in the title and the accessible name', async () => {
    const { appHost, stop } = await render(nodes());
    const el = row(appHost, 'a');
    expect([...el.querySelectorAll('span[class]')].map((s) => [s.className, s.textContent!.trim()]).slice(1)).toEqual([['node-name', 'user-card'], ['node-condition node-item', 'John Doe'], ['node-kind', 'forced']].map(([c, t]) => [expect.stringContaining(c), t]));
    expect([el.getAttribute('aria-label'), el.title]).toEqual(['user-card, John Doe, forced', 'user-card, John Doe']);
    await stop(true);
  });

  it('is found by the filter and by the Components search', async () => {
    const { appHost, app, stop } = await render(nodes());
    const shown = () => rows(appHost).filter((r) => !r.hidden).map((r) => r.id);
    app.filter = 'john';
    await tasksSettled();
    expect(shown()).toEqual(['tree-a']);
    app.search = { text: 'jane', test: null };
    await tasksSettled();
    expect(shown()).toEqual(['tree-b']);
    await stop(true);
  });
});

describe('attribute rows with their host tag', () => {
  it('are found and reached by the attribute name alone and by the shown text', async () => {
    const nodes = [...toTreeItems([
      { componentId: 'l', name: 'load', kind: 'custom-attribute', hostTag: 'a', containerless: false, inShadowRoot: false, appIndex: 0, children: [] },
    ]), leaf('c', 'counter')];
    const { appHost, app, stop } = await render(nodes);
    const found = async (text: string, regex = false) => {
      app.tree.regex = regex;
      app.filter = text;
      await tasksSettled();
      return rows(appHost).filter((r) => !r.hidden).map((r) => r.id);
    };
    expect(await found('load')).toEqual(['tree-l']);
    expect(row(appHost, 'l').querySelector('mark')!.textContent).toBe('load');
    expect(await found('a[load]')).toEqual(['tree-l']);
    expect(await found('^load$', true)).toEqual(['tree-l']);
    expect(row(appHost, 'l').querySelector('.node-name')!.textContent).toBe('a[load]');
    await found('');
    row(appHost, 'c').focus();
    row(appHost, 'c').dispatchEvent(new KeyboardEvent('keydown', { key: 'l', bubbles: true }));
    await tasksSettled();
    expect(activeId()).toBe('tree-l');
    await stop(true);
  });
});

describe('tree-view virtualisation', () => {
  it('renders a tree of 300 rows plainly, without spacers', async () => {
    const { appHost, stop } = await render(many(299));
    expect(rows(appHost)).toHaveLength(300);
    expect(spacers(appHost)).toHaveLength(0);
    await stop(true);
  });

  it('renders only the viewport plus 20 rows above and below, over a spacer keeping the height', async () => {
    const { appHost, stop } = await render(many(1999));
    await viewport(appHost, 200);
    expect(rows(appHost)[0].id).toBe('tree-root');
    expect(rows(appHost)).toHaveLength(30);
    const [spacer] = spacers(appHost);
    expect(spacers(appHost)).toHaveLength(1);
    expect(spacer.getAttribute('aria-hidden')).toBe('true');
    expect(spacer.style.height).toBe(`${2000 * 20}px`);
    expect(windowTop(appHost)).toBe('0px');

    await scrollTo(appHost, 1000 * 20);
    expect(rows(appHost)[0].id).toBe('tree-item-979');
    expect(rows(appHost)).toHaveLength(50);
    expect(windowTop(appHost)).toBe(`${980 * 20}px`);
    expect(spacers(appHost)[0].style.height).toBe(`${2000 * 20}px`);
    await stop(true);
  });

  it('measures the row height instead of assuming it', async () => {
    const { appHost, stop } = await render(many(1999));
    for (const el of rows(appHost)) Object.defineProperty(el, 'offsetHeight', { configurable: true, value: 25 });
    await viewport(appHost, 250);
    await scrollTo(appHost, 100 * 25);
    expect(rows(appHost)[0].id).toBe('tree-item-79');
    expect(windowTop(appHost)).toBe(`${80 * 25}px`);
    await stop(true);
  });

  it('re-measures the rows when the rendered rows change size', async () => {
    const observers: Array<{ cb: () => void; watched: Element[] }> = [];
    const original = globalThis.ResizeObserver;
    globalThis.ResizeObserver = class {
      watched: Element[] = [];
      constructor(readonly cb: () => void) {
        observers.push(this);
      }
      observe(el: Element) {
        this.watched.push(el);
      }
      disconnect() {}
      unobserve() {}
    } as unknown as typeof ResizeObserver;
    try {
      const { appHost, stop } = await render(many(1999));
      await viewport(appHost, 200);
      const rowsWindow = appHost.querySelector('.tree-window')!;
      const watcher = observers.find((o) => o.watched.includes(rowsWindow))!;
      expect(watcher).toBeDefined();
      for (const el of rows(appHost)) Object.defineProperty(el, 'offsetHeight', { configurable: true, value: 24 });
      watcher.cb();
      await frame();
      await tasksSettled();
      expect(spacers(appHost)[0].style.height).toBe(`${2000 * 24}px`);
      await stop(true);
    } finally {
      globalThis.ResizeObserver = original;
    }
  });

  it('does not rebuild the rows while scrolling', async () => {
    const { appHost, app, stop } = await render(many(1999));
    await viewport(appHost, 200);
    const tree = app.tree as TreeView;
    const before = tree.rows;
    for (let i = 1; i <= 10; i++) await scrollTo(appHost, i * 1000);
    expect(tree.rows).toBe(before);
    expect(rows(appHost)[0].id).toBe('tree-item-479');
    await stop(true);
  });

  it('switches to plain mode when the filter leaves 300 rows or fewer', async () => {
    const other = { id: 'other-root', label: 'other-root', children: Array.from({ length: 10 }, (_, i) => leaf(`other-${i}`)) };
    const { appHost, app, stop } = await render([...many(1999), other]);
    await viewport(appHost, 200);
    await scrollTo(appHost, 30000);
    app.filter = 'other';
    await tasksSettled();
    expect(spacers(appHost)).toHaveLength(0);
    expect(rows(appHost).filter((r) => !r.hidden).map((r) => r.id)).toEqual(['tree-other-root', ...Array.from({ length: 10 }, (_, i) => `tree-other-${i}`)]);
    await stop(true);
  });

  it('never renders filter-hidden rows in virtual mode', async () => {
    const { appHost, app, stop } = await render(many(1999));
    await viewport(appHost, 200);
    app.filter = 'item-1';
    await tasksSettled();
    expect(spacers(appHost)).toHaveLength(1);
    expect(rows(appHost).length).toBeGreaterThan(0);
    expect(rows(appHost).every((r) => !r.hidden)).toBe(true);
    await stop(true);
  });

  it('renders only the shown rows of a large tree, search after search', async () => {
    const { appHost, app, stop } = await render(many(1999));
    await viewport(appHost, 200);
    for (let i = 0; i < 20; i++) {
      app.filter = 'item-123';
      await tasksSettled();
      app.filter = '';
      await tasksSettled();
    }
    app.filter = 'item-123';
    await tasksSettled();
    expect(rows(appHost).map((r) => r.id)).toEqual(['tree-root', 'tree-item-123', 'tree-item-1230', ...Array.from({ length: 9 }, (_, i) => `tree-item-123${i + 1}`)]);
    expect((app.tree as TreeView).matchIds).toHaveLength(11);
    await stop(true);
  });

  it('gives a matched row scrolled in after the search its mark and full name', async () => {
    const { appHost, app, stop } = await render([{ id: 'root', label: 'root', children: Array.from({ length: 1999 }, (_, i) => leaf(`item-${i}`, `item-${i}`, [{ text: 'shadow', word: 'shadow' }])) }]);
    await viewport(appHost, 200);
    app.filter = 'item-1';
    await tasksSettled();
    expect(row(appHost, 'item-1500')).toBeNull();
    await scrollTo(appHost, 600 * 20);
    expect(row(appHost, 'item-1500').querySelector('mark')!.textContent).toBe('item-1');
    expect(row(appHost, 'item-1500').getAttribute('aria-label')).toBe('item-1500, shadow');
    await stop(true);
  });

  it('scrolls a far row into view and renders it', async () => {
    const { appHost, app, stop } = await render(many(1999));
    await viewport(appHost, 200);
    (app.tree as TreeView).scrollToRow('item-1500');
    await tasksSettled();
    expect(body(appHost).scrollTop).toBe(1501 * 20 + 20 - 200);
    expect(row(appHost, 'item-1500')).not.toBeNull();
    await stop(true);
  });

  it('reaches the last row with End and a far row with type-ahead', async () => {
    const { appHost, stop } = await render([{ id: 'root', label: 'root', children: [...many(1999)[0].children, leaf('zeta')] }]);
    await viewport(appHost, 200);
    row(appHost, 'root').focus();
    await press('End');
    expect(activeId()).toBe('tree-zeta');
    expect(row(appHost, 'zeta').getAttribute('tabindex')).toBe('0');
    await press('Home');
    expect(activeId()).toBe('tree-root');
    await press('z');
    expect(activeId()).toBe('tree-zeta');
    await stop(true);
  });

  it('scrolls a far picker-hovered row into view', async () => {
    const { appHost, app, stop } = await render(many(1999));
    await viewport(appHost, 200);
    app.hoverId = 'item-1800';
    await tasksSettled();
    expect(row(appHost, 'item-1800').classList.contains('picker-hover')).toBe(true);
    await stop(true);
  });

  it('keeps one tab stop: the body hands focus to a far tabbable row', async () => {
    const { appHost, app, stop } = await render(many(1999));
    await viewport(appHost, 200);
    expect(body(appHost).hasAttribute('tabindex')).toBe(false);
    app.selectedId = 'item-1500';
    await tasksSettled();
    expect(body(appHost).getAttribute('tabindex')).toBe('0');
    expect(tabbable(appHost)).toHaveLength(0);
    body(appHost).focus();
    await tasksSettled();
    expect(activeId()).toBe('tree-item-1500');
    expect(body(appHost).hasAttribute('tabindex')).toBe(false);
    expect(tabbable(appHost).map((r) => r.id)).toEqual(['tree-item-1500']);
    await stop(true);
  });

  it('rebuilds the rows when a row is expanded from outside', async () => {
    const { appHost, app, stop } = await render([{ ...fixtureTree()[0], collapsed: true }]);
    expect(row(appHost, 'c1')).toBeNull();
    (app.tree as TreeView).setCollapsed('app', false);
    await tasksSettled();
    expect(row(appHost, 'c1')).not.toBeNull();
    await stop(true);
  });
});

describe('nextMatch', () => {
  const ids = ['a', 'b', 'c'];

  it('steps forward and wraps after the last match', () => {
    expect(nextMatch(ids, 'a', 1)).toBe('b');
    expect(nextMatch(ids, 'c', 1)).toBe('a');
  });

  it('steps back and wraps before the first match', () => {
    expect(nextMatch(ids, 'b', -1)).toBe('a');
    expect(nextMatch(ids, 'a', -1)).toBe('c');
  });

  it('starts at the first match when the current id is not a match', () => {
    expect(nextMatch(ids, 'gone', 1)).toBe('a');
    expect(nextMatch(ids, null, -1)).toBe('a');
  });

  it('returns null without matches', () => {
    expect(nextMatch([], 'a', 1)).toBeNull();
  });
});
