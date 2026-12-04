import { describe, it, expect, mock, jest, afterEach } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { TreeView, type TreeItem } from '@/sidebar/components/tree-view';
import { nextMatch } from '@/sidebar/components/tree-search';
import { defineElement } from './helpers';

const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');

const leaf = (id: string, label = id, badges?: TreeItem['badges']): TreeItem => ({ id, label, badges, children: [] });

function fixtureTree(extraUsers: TreeItem[] = []): TreeItem[] {
  return [{
    id: 'app', label: 'app', children: [
      leaf('c1', 'counter'),
      leaf('c2', 'counter'),
      { id: 'if', label: 'if', badges: [{ text: 'tc', word: 'template controller' }], children: [leaf('panel', 'toggled-panel')] },
      { id: 'repeat', label: 'repeat', badges: [{ text: 'tc', word: 'template controller' }], children: [leaf('u1', 'user-card'), leaf('u2', 'user-card'), ...extraUsers] },
      leaf('note', 'plain-note', [{ text: 'containerless', word: 'containerless' }]),
      { id: 'card', label: 'shadow-card', children: [leaf('child', 'shadow-child', [{ text: '#shadow', word: 'shadow' }])] },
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
    '<tree-view component.ref="tree" nodes.bind="nodes" selected-id.bind="selectedId" filter.bind="filter" hints.bind="hints" hint-descriptions.bind="hintDescriptions" hover-id.bind="hoverId" on-select.bind="select" on-open.bind="open"></tree-view>',
    App,
    [TreeViewElement, Registration.instance(IPlatform, PLATFORM)],
  );
  await fixture.startPromise;
  document.body.appendChild(fixture.appHost);
  const { appHost } = fixture;
  return { appHost, tearDown: () => fixture.tearDown(), select, open, app: fixture.component as InstanceType<typeof App> };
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
    const { appHost, app, tearDown } = await render();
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
    await tearDown();
  });

  it('renders ARIA tree attributes and badge words in the accessible name', async () => {
    const { appHost, tearDown } = await render();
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
    expect(row(appHost, 'note').getAttribute('aria-label')).toContain('containerless');
    expect(row(appHost, 'if').getAttribute('aria-label')).toContain('template controller');
    await tearDown();
  });

  it('keeps exactly one tabbable row through updates, removal, filter and clear', async () => {
    const { appHost, app, tearDown } = await render();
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
    await tearDown();
  });

  it('moves focus off a removed row to its next sibling, previous sibling or parent', async () => {
    const { appHost, app, tearDown } = await render();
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
    await tearDown();
  });

  it('navigates with arrows, Home and End without selecting', async () => {
    const { appHost, select, tearDown } = await render();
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
    await tearDown();
  });

  it('selects with Enter and Space only', async () => {
    const { appHost, select, tearDown } = await render();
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
    await tearDown();
  });

  it('opens with Alt+Enter, like a double click, without selecting', async () => {
    const { appHost, select, open, tearDown } = await render();
    row(appHost, 'app').focus();
    await press('ArrowDown');
    await press('Enter', { altKey: true });
    expect(open.mock.calls).toEqual([['c1']]);
    expect(select).not.toHaveBeenCalled();
    row(appHost, 'c2').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    expect(open.mock.calls.at(-1)).toEqual(['c2']);
    await tearDown();
  });

  it('selects on plain Enter without opening', async () => {
    const { appHost, select, open, tearDown } = await render();
    row(appHost, 'app').focus();
    await press('Enter');
    expect(select.mock.calls).toEqual([['app']]);
    expect(open).not.toHaveBeenCalled();
    await tearDown();
  });

  it('ignores Alt+Enter when focus is outside the tree', async () => {
    const { open, select, tearDown } = await render();
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    await press('Enter', { altKey: true });
    expect(open).not.toHaveBeenCalled();
    expect(select).not.toHaveBeenCalled();
    input.remove();
    await tearDown();
  });

  it('renders optional keyshortcuts and title on the row', async () => {
    const { appHost, tearDown } = await render([{ id: 'x', label: 'x', keyshortcuts: 'Alt+Enter', title: 'Open x', children: [] }, leaf('y')]);
    expect(row(appHost, 'x').getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
    expect(row(appHost, 'x').getAttribute('title')).toBe('Open x');
    expect(row(appHost, 'y').hasAttribute('aria-keyshortcuts')).toBe(false);
    expect(row(appHost, 'y').hasAttribute('title')).toBe(false);
    await tearDown();
  });

  it('starts a row collapsed when its item asks for it, and keeps the user state for known rows', async () => {
    const collapsedApp = () => fixtureTree().map((item) => ({ ...item, collapsed: true }));
    const { appHost, app, tearDown } = await render(collapsedApp());
    expect(row(appHost, 'app').getAttribute('aria-expanded')).toBe('false');
    app.tree.toggle('app');
    await tasksSettled();
    app.nodes = collapsedApp();
    await tasksSettled();
    expect(row(appHost, 'app').getAttribute('aria-expanded')).toBe('true');
    await tearDown();
  });

  it('expands all siblings with *', async () => {
    const { appHost, tearDown } = await render();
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
    await tearDown();
  });

  it('type-ahead cycles matching rows, resets after 500 ms and ignores modifiers', async () => {
    jest.useFakeTimers();
    const { appHost, tearDown } = await render();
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
    await tearDown();
  });

  it('shows console hints and descriptions from keyed maps without new items', async () => {
    const { appHost, app, tearDown } = await render();
    const nodes = app.nodes;
    expect(appHost.querySelectorAll('.console-hint')).toHaveLength(0);
    expect(row(appHost, 'c1').hasAttribute('aria-description')).toBe(false);

    app.hints = { c1: '$au0' };
    app.hintDescriptions = { c1: 'Console: $au0' };
    await tasksSettled();
    const hint = row(appHost, 'c1').querySelector('.console-hint')!;
    expect(hint.textContent!.trim()).toBe('== $au0');
    expect(hint.getAttribute('aria-hidden')).toBe('true');
    expect(row(appHost, 'c1').getAttribute('aria-description')).toBe('Console: $au0');
    expect(row(appHost, 'c2').querySelector('.console-hint')).toBeNull();
    expect(row(appHost, 'c2').hasAttribute('aria-description')).toBe(false);

    app.hints = { c2: '$au0', c1: '$au1' };
    await tasksSettled();
    expect(row(appHost, 'c1').querySelector('.console-hint')!.textContent!.trim()).toBe('== $au1');
    expect(row(appHost, 'c2').querySelector('.console-hint')!.textContent!.trim()).toBe('== $au0');
    expect(app.nodes).toBe(nodes);

    app.filter = 'au0';
    await tasksSettled();
    expect((app.tree as TreeView).matchCount).toBe(0);
    await tearDown();
  });

  it('filters in place with marks and visible ancestors, and restores collapse on clear', async () => {
    const { appHost, app, tearDown } = await render();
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
    expect((app.tree as TreeView).totalCount).toBe(11);

    app.filter = 'shadow';
    await tasksSettled();
    expect(row(appHost, 'child').hidden).toBe(false);

    app.filter = '';
    await tasksSettled();
    expect(row(appHost, 'repeat').getAttribute('aria-expanded')).toBe('false');
    expect(row(appHost, 'u1')).toBeNull();
    await tearDown();
  });

  it('reveal expands the ancestors of a row', async () => {
    const { appHost, app, tearDown } = await render();
    row(appHost, 'app').focus();
    await press('ArrowLeft');
    (app.tree as TreeView).reveal('u2');
    await tasksSettled();
    expect(row(appHost, 'u2')).not.toBeNull();
    await tearDown();
  });
  it('lists visible matches in display order, including badge-word matches', async () => {
    const { app, tearDown } = await render();
    const tree = app.tree as TreeView;
    app.filter = 'user';
    await tasksSettled();
    expect(tree.matchIds).toEqual(['u1', 'u2']);
    app.filter = 'template';
    await tasksSettled();
    expect(tree.matchIds).toEqual(['if', 'repeat']);
    app.filter = 'c';
    await tasksSettled();
    expect(tree.matchCount).toBe(tree.matchIds.length);
    app.filter = '';
    await tasksSettled();
    expect(tree.matchIds).toEqual([]);
    await tearDown();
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
