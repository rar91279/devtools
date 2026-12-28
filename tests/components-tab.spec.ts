import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { DI, IPlatform, PLATFORM, Registration } from 'aurelia';
import { tasksSettled } from '@aurelia/runtime';
import { ComponentsTab, badgesOf, hiddenRowIds, parseTreeQuery, rowFilterOf, toTreeItems, withoutRows } from '@/panel/tabs/components-tab';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import type { ComponentNode, TreeChangedPayload } from '@/shared/types';
import { PROPERTY_WRITTEN_EVENT } from '@/sidebar/components/property-list';
import { TreeView } from '@/sidebar/components/tree-view';
import { defineElement } from './helpers';

const node = (componentId: string, name: string, children: ComponentNode[] = [], extra: Partial<ComponentNode> = {}): ComponentNode =>
  ({ componentId, name, kind: 'custom-element', containerless: false, inShadowRoot: false, appIndex: 0, children, ...extra });

const snapshot = (...apps: ComponentNode[]) => ({ version: 2 as const, apps, generatedAt: 0 });

function fixtureTree(withPanel = true) {
  return snapshot(node('app', 'app', [
    node('if', 'if', withPanel ? [node('panel', 'toggled-panel')] : [], { kind: 'template-controller' }),
    node('repeat', 'repeat', [node('u1', 'user-card'), node('u2', 'user-card')], { kind: 'template-controller' }),
  ]));
}

const flush = async () => {
  for (let i = 0; i < 3; i++) await Promise.resolve();
};

describe('toTreeItems', () => {
  it('Colours: template controllers and au-slot are quiet, components and attributes are not', () => {
    const items = toTreeItems([
      node('a', 'if', [node('b', 'counter')], { kind: 'template-controller' }),
      node('c', 'au-slot'),
      node('d', 'tooltip', [], { kind: 'custom-attribute' }),
      node('e', 'repeat', [], { kind: 'template-controller', inactive: true }),
    ]);
    expect([...items, items[0].children[0]].map((item) => [item.label, item.className ?? ''])).toEqual([['if', 'quiet'], ['au-slot', 'quiet'], ['tooltip', ''], ['repeat', 'inactive'], ['counter', '']]);
  });

  it('maps nodes to rows with badge words', () => {
    const items = toTreeItems([
      node('a', 'repeat', [node('b', 'x'), node('c', 'x')], { kind: 'template-controller' }),
      node('d', 'plain-note', [], { containerless: true }),
      node('e', 'shadow-child', [], { inShadowRoot: true }),
      node('f', 'tooltip', [], { kind: 'custom-attribute' }),
    ]);
    expect(items.map((i) => i.badges!.map((b) => b.text))).toEqual([['2 items'], ['no host element'], ['shadow DOM'], ['attribute']]);
    expect(items[0].badges!.map((b) => b.word)).toEqual(['2 items']);
    expect(items[0].children.map((c) => c.id)).toEqual(['b', 'c']);
    expect(badgesOf(node('r', 'repeat', [node('s', 'x')], { kind: 'template-controller' })).map((b) => [b.text, b.word])).toEqual([['1 item', '1 item']]);
  });

  it('explains each word badge in its title', () => {
    const badges = badgesOf(node('t', 'tooltip', [], { kind: 'custom-attribute', inShadowRoot: true }));
    expect(badges.map((b) => [b.text, b.title])).toEqual([
      ['attribute', 'Custom attribute'],
      ['shadow DOM', 'Rendered inside a shadow root'],
    ]);
    expect(badgesOf(node('i', 'if', [], { kind: 'template-controller' }))).toEqual([]);
    expect(badgesOf(node('i', 'if', [], { kind: 'template-controller', forced: true })).map((b) => [b.text, b.title])).toEqual([['forced', 'Branch forced by Aurelia DevTools; Restore in the inspector']]);
    expect(badgesOf(node('n', 'plain-note', [], { containerless: true }))[0]).toMatchObject({ text: 'no host element', word: 'no host element', title: 'Renders without a host element' });
  });

  it('keeps the old badge words searchable', () => {
    const [containerless] = badgesOf(node('n', 'plain-note', [], { containerless: true }));
    const [activating] = badgesOf(node('s', 'slow-panel'), null, {}, { starts: { s: null }, now: 0 });
    expect(containerless.alias).toBe('containerless');
    expect(activating.alias).toBe('pending');
  });
});

describe('written tag', () => {
  it('Label parts: the row shows the written tag with the registered name after it', () => {
    const [item] = toTreeItems([node('p', 'user-card', [], { tag: 'person-card' })]);
    expect(item.label).toBe('person-card');
    expect(item.badges!.map((b) => [b.text, b.word, b.className])).toEqual([['as user-card', 'registered as user-card', 'registered-name']]);
    expect(toTreeItems([node('q', 'user-card')])[0].badges).toEqual([]);
    expect(toTreeItems([node('q', 'user-card'), { ...node('r', 'user-card'), inactive: true }]).map((item) => item.opens)).toEqual(['Reveal in Elements', undefined]);
  });

  it('Exclusion folds too: -UserCard and -PersonCard hide the row', () => {
    const [item] = toTreeItems([node('p', 'user-card', [], { tag: 'person-card' })]);
    expect([rowFilterOf(parseTreeQuery('-UserCard'))!(item), rowFilterOf(parseTreeQuery('-PersonCard'))!(item), rowFilterOf(parseTreeQuery('-CounterBadge'))!(item)]).toEqual([false, false, true]);
  });

  it('Either name: -word hides the row by its tag or its registered name', () => {
    const [item] = toTreeItems([node('p', 'user-card', [], { tag: 'person-card' })]);
    expect([rowFilterOf(parseTreeQuery('-person-card'))!(item), rowFilterOf(parseTreeQuery('-user-card'))!(item), rowFilterOf(parseTreeQuery('-counter'))!(item)]).toEqual([false, false, true]);
  });
});

describe('host tag of an attribute', () => {
  const [load, bare, branch] = toTreeItems([
    node('l', 'load', [], { kind: 'custom-attribute', hostTag: 'a' }),
    node('b', 'load', [], { kind: 'custom-attribute' }),
    node('i', 'if', [], { kind: 'template-controller' }),
  ]);

  it('reads as in the template, and an attribute without a known tag or a template controller keeps its name', () => {
    expect([load.label, bare.label, branch.label]).toEqual(['a[load]', 'load', 'if']);
  });

  it('hides the attribute badge in a narrow tree only where the brackets say it', () => {
    expect([load, bare].map((item) => item.badges!.map((b) => [b.text, b.className]))).toEqual([[['attribute', 'attribute-word']], [['attribute', undefined]]]);
  });

  it('keeps the attribute name for file:, -word and the star', () => {
    expect(rowFilterOf(parseTreeQuery('file:load'), new Set(['load']))!(load)).toBe(true);
    expect([rowFilterOf(parseTreeQuery('-load'))!(load), rowFilterOf(parseTreeQuery('-a[load]'))!(load)]).toEqual([false, false]);
    expect(badgesOf(node('l', 'load', [], { kind: 'custom-attribute', hostTag: 'a' }), null, {}, null, new Set(['load'])).map((b) => b.word)).toContain('starred');
  });
});

describe('condition of if and switch', () => {
  const [branch, plain] = toTreeItems([
    node('i', 'if', [], { kind: 'template-controller', condition: 'show&&items.length' }),
    node('j', 'if', [], { kind: 'template-controller' }),
  ]);

  it('stands beside the label, which stays the name', () => {
    expect([branch.label, branch.condition, branch.badges]).toEqual(['if', 'show&&items.length', []]);
    expect('condition' in plain).toBe(false);
  });

  it('is not hidden by an excluded word it contains', () => {
    expect(rowFilterOf(parseTreeQuery('-items'))!(branch)).toBe(true);
  });
});

describe('dialog rows', () => {
  it('have the word "dialog" beside the name and in the accessible name, their children do not', async () => {
    const items = toTreeItems([node('d', 'fixture-dialog', [node('c', 'user-card')], { dialog: true })]);
    expect(items[0].badges).toEqual([{ text: 'dialog', word: 'dialog' }]);
    expect(items[0].children[0].badges).toEqual([]);
    const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');
    const { appHost, stop, startPromise } = createFixture('<tree-view nodes.bind="items"></tree-view>', class { items = items; }, [TreeViewElement, Registration.instance(IPlatform, PLATFORM)]);
    await startPromise;
    const row = appHost.querySelector('[role=treeitem]')!;
    expect([row.getAttribute('aria-label'), row.querySelector('.node-kind')!.textContent]).toEqual(['fixture-dialog, dialog', 'dialog']);
    await stop(true);
  });
});

describe('cached rows', () => {
  it('Muted row: a cached node is a muted row with the cached badge last, so its name ends ", cached", and no hover overlay', () => {
    const [item] = toTreeItems([node('p', 'toggled-panel', [], { inactive: true, containerless: true })]);
    expect(item.className).toBe('inactive');
    expect(item.highlightId).toBeNull();
    expect(item.badges!.map((b) => b.word)).toEqual(['no host element', 'cached']);
    expect(item.badges!.at(-1)!.title).toBe('Kept by its template controller while hidden');
    const [plain] = toTreeItems([node('q', 'toggled-panel')]);
    expect([plain.className, plain.highlightId]).toEqual([undefined, undefined]);
  });

  it('Only cached rows: is:cached matches only rows with the cached badge', () => {
    const row = (n: ComponentNode) => toTreeItems([n])[0];
    const filter = rowFilterOf(parseTreeQuery('is:cached'))!;
    expect(filter(row(node('p', 'toggled-panel', [], { inactive: true })))).toBe(true);
    expect(filter(row(node('q', 'toggled-panel')))).toBe(false);
    expect(parseTreeQuery('is:cached user')).toEqual({ text: 'user', include: ['is:cached'], exclude: [], unknown: [] });
  });
});

describe('search qualifiers', () => {
  it('Warnings: has:warnings matches only rows with the warnings badge', () => {
    expect(parseTreeQuery('has:warnings').include).toEqual(['has:warnings']);
    const [warned, plain] = toTreeItems([node('w', 'user-card'), node('p', 'counter')], null, {}, null, undefined, { w: 2 });
    const test = rowFilterOf(parseTreeQuery('has:warnings'))!;
    expect([test(warned), test(plain)]).toEqual([true, false]);
  });

  it('Parser: reads qualifiers, exclusions and text as separate words', () => {
    expect(parseTreeQuery('is:starred -compose user')).toEqual({ text: 'user', include: ['is:starred'], exclude: ['compose'], unknown: [] });
    expect(parseTreeQuery('HAS:Errors is:activating is:updated user card')).toEqual({ text: 'user card', include: ['has:errors', 'is:activating', 'is:updated'], exclude: [], unknown: [] });
    expect(parseTreeQuery('is:foo has:bar -')).toEqual({ text: '-', include: [], exclude: [], unknown: ['is:foo', 'has:bar'] });
    expect(parseTreeQuery('-user', true)).toEqual({ text: '-user', include: [], exclude: [], unknown: [] });
  });

  it('Parser: reads sort:updates as an order, not a filter, and other sort words as unknown', () => {
    expect(parseTreeQuery('Sort:Updates is:updated user')).toEqual({ text: 'user', include: ['is:updated'], exclude: [], unknown: [], sort: 'updates' });
    expect(parseTreeQuery('sort:name')).toEqual({ text: '', include: [], exclude: [], unknown: ['sort:name'] });
  });

  it('Parser: keeps words that only look like object keys as text', () => {
    expect(parseTreeQuery('constructor __proto__ toString')).toEqual({ text: 'constructor __proto__ toString', include: [], exclude: [], unknown: [] });
  });

  it('Parser: reads file:<path> words and drops an empty file:', () => {
    expect(parseTreeQuery('file:users/ FILE:Src\\Pages user file:')).toEqual({ text: 'user', include: [], exclude: [], unknown: [], files: ['users/', 'Src\\Pages'] });
  });

  it('Folder and Pascal file name: file: keeps rows named by a matching file, by tag or registered name', () => {
    const [card, app, written] = toTreeItems([node('u', 'user-card'), node('a', 'app'), node('p', 'user-card', [], { tag: 'person-card' })]);
    const filter = rowFilterOf(parseTreeQuery('file:users/'), new Set(['usercard']))!;
    expect([filter(card), filter(app), filter(written)]).toEqual([true, false, true]);
  });

  it('No maps: file: matches nothing; while the maps load it filters nothing', () => {
    const [card] = toTreeItems([node('u', 'user-card')]);
    expect(rowFilterOf(parseTreeQuery('file:users'), null)!(card)).toBe(false);
    expect(rowFilterOf(parseTreeQuery('file:users'))).toBeNull();
    expect(rowFilterOf(parseTreeQuery('file:users is:starred'))!(card)).toBe(false);
  });

  it('builds no row filter for a plain text search', () => {
    expect(rowFilterOf(parseTreeQuery('user'))).toBeNull();
  });

  it('Star on a written tag and Stored plain star: the star key is "tag (name)" for a written tag, the name otherwise', () => {
    const written = node('p', 'user-card', [], { tag: 'person-card' });
    const plain = node('u', 'user-card');
    const starredOf = (n: ComponentNode, stars: string[]) => badgesOf(n, null, {}, null, new Set(stars)).some((b) => b.word === 'starred');
    expect([starredOf(written, ['person-card (user-card)']), starredOf(plain, ['person-card (user-card)'])]).toEqual([true, false]);
    expect([starredOf(written, ['user-card']), starredOf(plain, ['user-card'])]).toEqual([false, true]);
  });

  it('tests the badges each qualifier names and leaves out excluded words', () => {
    const row = (label: string, badges: ReturnType<typeof badgesOf>) => ({ id: label, label, badges, children: [] });
    const starred = row('user-card', badgesOf(node('u', 'user-card'), null, {}, null, new Set(['user-card'])));
    const pending = row('slow-panel', badgesOf(node('s', 'slow-panel'), null, {}, { starts: { s: null }, now: 0 }));
    const plain = row('au-compose', badgesOf(node('c', 'au-compose')));
    expect(rowFilterOf(parseTreeQuery('is:starred'))!(starred)).toBe(true);
    expect(rowFilterOf(parseTreeQuery('is:starred'))!(plain)).toBe(false);
    expect(rowFilterOf(parseTreeQuery('is:activating'))!(pending)).toBe(true);
    expect(rowFilterOf(parseTreeQuery('-compose'))!(plain)).toBe(false);
    expect(rowFilterOf(parseTreeQuery('-compose'))!(starred)).toBe(true);
    expect(rowFilterOf(parseTreeQuery('-starred'))!(starred)).toBe(false);
  });

  it('Toggle and badge: a starred name carries the star badge first', () => {
    const [star] = badgesOf(node('u', 'user-card', [], { containerless: true }), null, {}, null, new Set(['user-card']));
    expect(star).toMatchObject({ text: '★', word: 'starred', className: 'starred', title: 'Starred' });
    expect(badgesOf(node('u', 'user-list'), null, {}, null, new Set(['user-card']))).toEqual([]);
  });
});

describe('hiding rows by tree setting', () => {
  const tree = [node('app', 'app', [
    node('if', 'if', [node('vp', 'au-viewport', [node('page', 'home-page', [node('hl', 'highlight', [], { kind: 'custom-attribute' })])])], { kind: 'template-controller' }),
    node('rv', 'router-view', [node('slot', 'au-slot')]),
    node('c', 'compose'),
  ])];
  const none = { templateControllers: false, attributes: false, framework: false, names: '', namesOn: false };
  const shape = (items: ReturnType<typeof toTreeItems>): unknown[] => items.map((i) => (i.children.length ? [i.id, shape(i.children)] : i.id));

  it('hides nothing by default', () => {
    expect(hiddenRowIds(tree, none).size).toBe(0);
  });

  it('collects template controllers, custom attributes and framework elements of both versions', () => {
    expect([...hiddenRowIds(tree, { ...none, templateControllers: true })]).toEqual(['if']);
    expect([...hiddenRowIds(tree, { ...none, attributes: true })]).toEqual(['hl']);
    expect([...hiddenRowIds(tree, { ...none, framework: true })].sort()).toEqual(['c', 'rv', 'slot', 'vp']);
  });

  it('moves the children of hidden rows up to the nearest shown ancestor', () => {
    const items = toTreeItems(tree);
    expect(shape(withoutRows(items, hiddenRowIds(tree, { ...none, templateControllers: true, attributes: true, framework: true })))).toEqual([['app', ['page']]]);
    expect(shape(withoutRows(items, hiddenRowIds(tree, { ...none, templateControllers: true })))).toEqual([['app', [['vp', [['page', ['hl']]]], ['rv', ['slot']], 'c']]]);
  });

  describe('name rule', () => {
    const named = [node('app', 'app', [node('ux', 'ux-card', [node('u', 'user-card')]), node('w', 'user-card', [], { tag: 'ux-person' })])];

    it('Rule hides and moves children up: a matching row is hidden and its child shows under its parent', () => {
      const hidden = hiddenRowIds(named, { ...none, names: '^UX-', namesOn: true });
      expect([...hidden]).toEqual(['ux', 'w']);
      expect(shape(withoutRows(toTreeItems(named), hidden))).toEqual([['app', ['u']]]);
    });

    it('Rule off or invalid: no row is hidden by it', () => {
      expect(hiddenRowIds(named, { ...none, names: '^ux-', namesOn: false }).size).toBe(0);
      expect(hiddenRowIds(named, { ...none, names: 'ux-(', namesOn: true }).size).toBe(0);
      expect(hiddenRowIds(named, { ...none, names: '', namesOn: true }).size).toBe(0);
    });

    it('matches the written tag as well as the registered name', () => {
      expect([...hiddenRowIds(named, { ...none, names: 'person', namesOn: true })]).toEqual(['w']);
    });
  });
});

describe('ComponentsTab', () => {
  let tab: ComponentsTab;
  let debugHost: any;
  let announcer: Announcer;
  let treeListener: (payload: TreeChangedPayload) => void;
  let shell: any;

  beforeEach(() => {
    jest.useFakeTimers();
    debugHost = {
      getComponentTreeV2: mock().mockResolvedValue(fixtureTree()),
      getItemTexts: mock().mockResolvedValue({}),
      selectComponentByKey: mock(),
      getErrorCounts: mock().mockResolvedValue({}),
      getWarningCounts: mock().mockResolvedValue({}),
      unwatchComponent: mock().mockResolvedValue(true),
    };
    announcer = new Announcer();
    shell = {
      selectedComponentKey: null,
      refreshConsoleSlots: mock(),
      onUpdateCounts: mock(() => mock()),
      onErrors: mock(() => mock()),
      onTimelineRows: mock(() => mock()),
      onActivations: mock(() => mock()),
      onPageNavigated: mock(() => mock()),
      onTreeChanged: mock((fn: any) => {
        treeListener = fn;
        return mock();
      }),
    };
    tab = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
    tab.activate(shell);
  });

  afterEach(() => {
    tab.detaching();
    announcer.dispose();
    jest.useRealTimers();
  });

  it('a single click selects without leaving the panel; a double click reveals in Elements', () => {
    debugHost.revealInElements = mock().mockResolvedValue(true);
    debugHost.highlight = mock();
    shell.followChromeSelection = true;
    tab.selectTreeNode('u1');
    expect(debugHost.revealInElements).not.toHaveBeenCalled();

    shell.followChromeSelection = false;
    tab.openTreeNode('u2');
    expect(tab.selectedId).toBe('u2');
    expect(debugHost.revealInElements.mock.calls).toEqual([['u2']]);
    expect(debugHost.highlight).not.toHaveBeenCalled();
  });

  it('loads the snapshot on attach and maps it to tree items', async () => {
    tab.attaching();
    await flush();
    expect(tab.items[0].id).toBe('app');
    expect(tab.componentTreeCount).toBe(4);
    expect(tab.statusItems).toEqual(['4 components']);
    expect(shell.componentsTab).toBe(tab);
  });

  it('One fact per status item: counts custom elements as components and custom attributes apart, without template controllers', async () => {
    const counted = async (tree: ReturnType<typeof snapshot>) => {
      debugHost.getComponentTreeV2.mockResolvedValue(tree);
      await tab.loadComponentTree();
      return tab.statusItems;
    };
    const mixed = snapshot(node('app', 'app', [
      node('t1', 'tooltip', [], { kind: 'custom-attribute' }),
      node('t2', 'highlight', [], { kind: 'custom-attribute' }),
      node('if', 'if', [node('a', 'user-card'), node('b', 'user-card')], { kind: 'template-controller' }),
    ]));
    expect(await counted(mixed)).toEqual(['3 components', '2 attributes']);
    expect(await counted(snapshot(node('app', 'app', [node('a', 'user-card'), node('b', 'user-card')])))).toEqual(['3 components']);
    expect(await counted(snapshot(node('app', 'app', [node('t', 'tooltip', [], { kind: 'custom-attribute' })])))).toEqual(['1 component', '1 attribute']);
    expect(announcer.message).toBe('Tree updated, 1 component.');
  });

  describe('router attributes', () => {
    const attr = (id: string, name: string, hostTag = 'a') => node(id, name, [], { kind: 'custom-attribute', hostTag });
    const nav = (...names: string[]) => [node('app', 'app', [node('nav', 'nav-bar', names.map((name, i) => attr(`n${i}`, name))), attr('tip', 'tooltip', 'div'), node('own', 'load')])];
    const load = async (version: 1 | 2, ...names: string[]) => {
      debugHost.getComponentTreeV2.mockResolvedValue({ version, apps: nav(...names), generatedAt: 0 });
      tab.attaching();
      await flush();
    };
    const ids = () => {
      const walk = (items: typeof tab.shownItems): string[] => items.flatMap((item) => [item.id, ...walk(item.children)]);
      return walk(tab.shownItems);
    };

    it('Own attribute: href and load leave the tree and the count; the app\'s attributes and an element named load stay', async () => {
      await load(2, 'href', 'load', 'route-href');
      expect(ids()).toEqual(['app', 'nav', 'n2', 'tip', 'own']);
      expect(tab.statusItems).toEqual(['3 components', '2 attributes']);
    });

    it('Aurelia 1: route-href leaves the tree; href and load are the app\'s own there', async () => {
      await load(1, 'route-href', 'load');
      expect(ids()).toEqual(['app', 'nav', 'n1', 'tip', 'own']);
    });

    it('Search: they are in the tree while a search or qualifier runs, and the status bar keeps its count', async () => {
      await load(2, 'href', 'load');
      for (const filter of ['href', 'is:starred', '-tooltip']) {
        tab.filter = filter;
        expect(ids()).toEqual(['app', 'nav', 'n0', 'n1', 'tip', 'own']);
        expect(tab.statusItems).toEqual(['3 components', '1 attribute']);
      }
      tab.filter = 'is:foo';
      expect(ids()).not.toContain('n0');
      tab.filter = '';
      expect(ids()).toEqual(['app', 'nav', 'tip', 'own']);
    });

    it('Selected on the page: its row is listed and counted without a note about a setting', async () => {
      await load(2, 'href', 'load');
      shell.selectedComponentKey = 'n1';
      expect(ids()).toEqual(['app', 'nav', 'n1', 'tip', 'own']);
      expect(tab.selectionHidden).toBe(false);
      expect(tab.statusItems).toEqual(['3 components', '2 attributes']);
      shell.selectedComponentKey = 'own';
      expect(ids()).not.toContain('n1');
    });

    it('with Hide custom attributes on, a selected one gets the note and Show it lists it', async () => {
      await load(2, 'href');
      shell.treeHide = { templateControllers: false, attributes: true, framework: false, names: '', namesOn: false };
      shell.applySetting = mock((_key: string, value: unknown) => (shell.treeHide = value));
      shell.selectedComponentKey = 'n0';
      expect([tab.selectionHidden, ids().includes('n0')]).toEqual([true, false]);
      tab.showSelection();
      expect([tab.selectionHidden, ids().includes('n0')]).toEqual([false, true]);
    });

    it('the command palette lists them only once something is typed', async () => {
      await load(2, 'href');
      expect(tab.paletteRows().filter((row) => row.whenTyped).map((row) => row.name)).toEqual(['a[href]']);
    });

    it('selecting other rows does not rebuild the tree, and a link to a router attribute opens its closed parent and focuses its row', async () => {
      await load(2, 'href');
      const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');
      const App = class { tab = tab; };
      const { appHost, stop, startPromise } = createFixture('<tree-view component.ref="tab.treeView" nodes.bind="tab.shownItems" selected-id.bind="tab.selectedKey" search.bind="tab.search"></tree-view>', App, [TreeViewElement, Registration.instance(IPlatform, PLATFORM)]);
      await startPromise;
      // Aurelia passes on the first change of a computed getter without comparing
      tab.selectTreeNode('nav');
      await tasksSettled();
      let changes = 0;
      const nodesChanged = tab.treeView!.nodesChanged;
      tab.treeView!.nodesChanged = function (nodes) {
        changes++;
        nodesChanged.call(this, nodes);
      };
      tab.selectTreeNode('own');
      await tasksSettled();
      expect(changes).toBe(0);
      tab.treeView!.toggle('nav');
      tab.selectComponent('n0');
      await tasksSettled();
      expect(appHost.querySelector('#tree-n0')?.getAttribute('aria-selected')).toBe('true');
      expect(document.activeElement?.id).toBe('tree-n0');
      await stop(true);
    });

    it('a hidden row that a setting lists later leaves the focus on the control the user is on', async () => {
      await load(2, 'href');
      const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');
      const App = class { tab = tab; };
      const { appHost, stop, startPromise } = createFixture('<button id="only"></button><tree-view component.ref="tab.treeView" nodes.bind="tab.shownItems" selected-id.bind="tab.selectedKey" search.bind="tab.search"></tree-view>', App, [TreeViewElement, Registration.instance(IPlatform, PLATFORM)]);
      await startPromise;
      const hide = { templateControllers: false, attributes: false, framework: false, names: 'nav-bar', namesOn: true };
      shell.treeHide = hide;
      tab.selectTreeNode('own');
      await tasksSettled();
      tab.selectComponent('nav');
      await tasksSettled();
      appHost.querySelector<HTMLElement>('#only')!.focus();
      expect([tab.selectionHidden, !!appHost.querySelector('#tree-nav')]).toEqual([true, false]);
      shell.treeHide = { ...hide, namesOn: false };
      await tasksSettled();
      expect(appHost.querySelector('#tree-nav')?.getAttribute('aria-selected')).toBe('true');
      expect(document.activeElement?.id).toBe('only');
      await stop(true);
    });
  });

  describe('the only match', () => {
    const renderTree = async () => {
      const TreeViewElement = await defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html');
      const App = class { tab = tab; };
      const fixture = createFixture('<input id="find"><tree-view component.ref="tab.treeView" nodes.bind="tab.shownItems" selected-id.bind="tab.selectedKey" search.bind="tab.search"></tree-view>', App, [TreeViewElement, Registration.instance(IPlatform, PLATFORM)]);
      await fixture.startPromise;
      fixture.appHost.querySelector<HTMLElement>('#find')!.focus();
      return fixture;
    };
    const find = async (text: string) => {
      tab.filter = text;
      await tasksSettled();
      await flush();
    };

    beforeEach(async () => {
      debugHost.getComponentTreeV2.mockResolvedValue(snapshot(node('app', 'app', [
        node('panel', 'toggled-panel', [node('l', 'href', [], { kind: 'custom-attribute', hostTag: 'a' })]),
        node('u1', 'user-card'),
        node('u2', 'user-card', [node('own', 'href-list')]),
      ])));
      await tab.loadComponentTree();
    });

    it('is selected when nothing is, and the focus stays in the field', async () => {
      const { stop } = await renderTree();
      await find('panel');
      expect([tab.selectedKey, tab.matchText, document.activeElement?.id]).toEqual(['panel', '1 of 1', 'find']);
      await stop(true);
    });

    it('leaves an existing selection and several matches alone', async () => {
      const { stop } = await renderTree();
      await find('user');
      expect([tab.selectedKey, tab.matchText]).toEqual([null, '2 matches']);
      tab.selectTreeNode('app');
      await find('panel');
      expect([tab.selectedKey, tab.matchText]).toEqual(['app', '1 match']);
      await stop(true);
    });

    it('counts the link attributes that join the tree with the search', async () => {
      const { stop } = await renderTree();
      await find('href');
      expect([tab.selectedKey, tab.matchText]).toEqual([null, '2 matches']);
      await stop(true);
    });

    it.each([
      ['has:dirty', 'getDirtyChecked', ['panel'], []],
      ['file:cart', 'sourcesMatching', new Set(['toggledpanel']), new Set(['cart'])],
    ] as const)('waits for the answer of %s', async (word, read, hit, miss) => {
      let answer!: (value: unknown) => void;
      debugHost[read] = mock(() => new Promise((resolve) => (answer = resolve)));
      const { stop } = await renderTree();
      const search = async (value: unknown) => {
        await find(`${word} panel`);
        const pending = tab.selectedKey;
        answer(value);
        await flush();
        await tasksSettled();
        await flush();
        return [pending, tab.selectedKey];
      };
      expect(await search(miss)).toEqual([null, null]);
      await find('');
      expect(await search(hit)).toEqual([null, 'panel']);
      await stop(true);
    });

    it('waits for the user when the match is in a frame the other tabs do not read', async () => {
      const { stop } = await renderTree();
      shell.selectedFrame = 'http://f/';
      await find('panel');
      expect(tab.selectedKey).toBeNull();
      await stop(true);
    });
  });

  it('counts only the rows the tree settings leave', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(snapshot(node('app', 'app', [node('vp', 'au-viewport', [node('u', 'user-card')]), node('t', 'tooltip', [], { kind: 'custom-attribute' })])));
    await tab.loadComponentTree();
    expect(tab.statusItems).toEqual(['3 components', '1 attribute']);
    shell.treeHide = { templateControllers: true, attributes: true, framework: true, names: '', namesOn: false };
    expect(tab.statusItems).toEqual(['2 components']);
  });

  it('shows the rows the tree settings leave and says when the selection is hidden', async () => {
    tab.attaching();
    await flush();
    shell.selectedComponentKey = 'u1';
    expect(tab.shownItems[0].children.map((i) => i.id)).toEqual(['if', 'repeat']);
    expect(tab.selectionHidden).toBe(false);
    shell.treeHide = { templateControllers: true, attributes: false, framework: false, names: '', namesOn: false };
    expect(tab.shownItems[0].children.map((i) => i.id)).toEqual(['panel', 'u1', 'u2']);
    expect(tab.selectionHidden).toBe(false);
    shell.selectedComponentKey = 'repeat';
    expect(tab.selectionHidden).toBe(true);
  });

  it('palette rows of a repeated name say where they are and which one, by the nearest shown parent', async () => {
    tab.attaching();
    await flush();
    const details = () => tab.paletteRows().map((row) => [row.id, row.detail ?? null]);
    expect(details()).toEqual([['app', null], ['if', null], ['panel', null], ['repeat', null], ['u1', 'in repeat · 1 of 2'], ['u2', 'in repeat · 2 of 2']]);
    shell.treeHide = { templateControllers: true, attributes: false, framework: false, names: '', namesOn: false };
    expect(details()).toEqual([['app', null], ['panel', null], ['u1', 'in app · 1 of 2'], ['u2', 'in app · 2 of 2']]);
  });

  it('Item texts: read after the tree, in the rows, the exclusions and the command palette', async () => {
    let answer!: (texts: unknown) => void;
    debugHost.getItemTexts.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    tab.attaching();
    await flush();
    const texts = () => { const out: unknown[] = []; const visit = (items: any[]) => items.forEach((i) => (i.itemText && out.push([i.id, i.itemText]), visit(i.children))); visit(tab.items); return out; };
    expect([tab.items.length > 0, texts()]).toEqual([true, []]);
    answer({ u1: 'John Doe', u2: 'Jane Smith' });
    await flush();
    expect(texts()).toEqual([['u1', 'John Doe'], ['u2', 'Jane Smith']]);
    expect(tab.paletteRows().slice(-2).map((row) => row.detail)).toEqual(['John Doe · in repeat · 1 of 2', 'Jane Smith · in repeat · 2 of 2']);
    tab.filter = '-john';
    const all = tab.items.flatMap(function flat(item): any[] { return [item, ...item.children.flatMap(flat)]; });
    expect(all.filter((item) => item.name !== 'x' && !tab.search.test!(item)).map((item) => item.id)).toEqual(['u1']);
    void tab.loadComponentTree();
    await flush();
    expect(texts().length).toBe(2);
    answer({ error: 'gone' });
    await flush();
    expect(texts()).toEqual([]);
  });

  it('Ordered flat: sort:updates lists the counted rows by count, highest first, at the first level', async () => {
    tab.attaching();
    await flush();
    shell.updateHighlight = true;
    (tab as any).applyCounts({ u1: 1, panel: 7, app: 3, u2: 3 }, []);
    tab.filter = 'sort:updates';
    expect(tab.shownItems.map((i) => [i.id, i.children.length])).toEqual([['panel', 0], ['app', 0], ['u2', 0], ['u1', 0]]);
    expect(tab.search.test!(tab.shownItems[0])).toBe(true);
  });

  it('Rows without updates left out: sort:updates drops rows with no count and lists nothing while tracking is off', async () => {
    tab.attaching();
    await flush();
    shell.updateHighlight = true;
    (tab as any).applyCounts({ u1: 2, if: 0 }, []);
    for (const filter of ['sort:updates', 'is:updated sort:updates']) {
      tab.filter = filter;
      expect(tab.shownItems.map((i) => i.id)).toEqual(['u1']);
    }
    shell.updateHighlight = false;
    (tab as any).rebuildItems();
    expect(tab.shownItems).toHaveLength(0);
    tab.filter = '';
    expect(tab.shownItems.map((i) => i.id)).toEqual(['app']);
  });

  it('Components scoped: the picked app root is the only top-level row, and counts and palette rows follow it', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(snapshot(...fixtureTree().apps, node('second', 'second-app', [node('s1', 'user-card')], { appIndex: 1 })));
    tab.attaching();
    await flush();
    expect(tab.shownItems.map((i) => i.id)).toEqual(['app', 'second']);
    expect(tab.rootOf('u1')).toBe('app');
    expect(tab.rootOf('s1')).toBe('second');
    expect(tab.rootOf('nope')).toBeNull();
    shell.scopeRootId = 'second';
    expect(tab.shownItems.map((i) => i.id)).toEqual(['second']);
    expect(tab.statusItems).toEqual(['2 components']);
    expect(tab.paletteRows().map((row) => row.id)).toEqual(['second', 's1']);
    shell.scopeRootId = null;
    expect(tab.statusItems).toEqual(['6 components']);
  });

  describe('in-place tree switches', () => {
    const all = { templateControllers: true, attributes: true, framework: true, names: '', namesOn: false };
    const none = { templateControllers: false, attributes: false, framework: false, names: '', namesOn: false };
    let tree: any;

    beforeEach(async () => {
      shell.treeHide = none;
      shell.applySetting = mock((key: string, value: unknown) => {
        if (key === 'treeHide') shell.treeHide = value;
      });
      tree = { expandAll: mock(), collapseAll: mock(), isShown: mock(() => true), rootOf: mock(() => 'app'), reveal: mock(), focusRow: mock(), focusLater: mock() };
      tab.treeView = tree;
      tab.attaching();
      await flush();
    });

    it('Components only is checked only when all three Hide settings are on and sets all three', () => {
      expect(tab.componentsOnly).toBe(false);
      shell.treeHide = { ...none, attributes: true };
      expect(tab.componentsOnly).toBe(false);
      tab.setComponentsOnly(true);
      expect(shell.applySetting.mock.calls).toEqual([['treeHide', all]]);
      expect(tab.componentsOnly).toBe(true);
      tab.setComponentsOnly(false);
      expect(shell.applySetting.mock.calls[1]).toEqual(['treeHide', none]);
    });

    it('Collapse all moves a selection inside a collapsed row to its app root', () => {
      tab.selectTreeNode('u1');
      tree.isShown = mock((id: string) => id !== 'u1');
      tab.collapseAll();
      expect(tree.rootOf).toHaveBeenCalledWith('u1');
      expect(tab.selectedId).toBe('app');
      expect(debugHost.selectComponentByKey.mock.calls.at(-1)).toEqual(['app']);
    });

    it('Show it turns off only the setting that hides the selection and focuses its row', async () => {
      shell.treeHide = all;
      shell.selectedComponentKey = 'repeat';
      expect(tab.selectionHidden).toBe(true);
      tab.showSelection();
      expect(shell.applySetting.mock.calls).toEqual([['treeHide', { ...all, templateControllers: false }]]);
      expect(tab.selectionHidden).toBe(false);
      await tasksSettled();
      expect(tree.reveal.mock.calls).toEqual([['repeat']]);
      expect(tree.focusRow.mock.calls).toEqual([['repeat']]);
    });

    it('Show it: a row hidden by the name rule turns the rule off and keeps its text', () => {
      shell.treeHide = { ...none, names: '^user-', namesOn: true };
      shell.selectedComponentKey = 'u1';
      expect(tab.selectionHidden).toBe(true);
      tab.showSelection();
      expect(shell.applySetting.mock.calls).toEqual([['treeHide', { ...none, names: '^user-', namesOn: false }]]);
      expect(tab.selectionHidden).toBe(false);
    });

    it('Show it: a row hidden by its kind and the name rule turns both off', () => {
      shell.treeHide = { ...all, names: '^rep', namesOn: true };
      shell.selectedComponentKey = 'repeat';
      tab.showSelection();
      expect(shell.applySetting.mock.calls).toEqual([['treeHide', { ...all, templateControllers: false, names: '^rep', namesOn: false }]]);
      expect(tab.selectionHidden).toBe(false);
    });

    it('Components only keeps the name rule', () => {
      shell.treeHide = { ...none, names: '^user-', namesOn: true };
      tab.setComponentsOnly(true);
      expect(shell.applySetting.mock.calls).toEqual([['treeHide', { ...all, names: '^user-', namesOn: true }]]);
    });
  });

  it('maps the shell console slots to row hints and descriptions', () => {
    shell.consoleSlots = { u1: 0, app: 2 };
    expect(tab.consoleHints).toEqual({ u1: '$au0', app: '$au2' });
    expect(tab.consoleHintDescriptions).toEqual({ u1: 'Console: $au0', app: 'Console: $au2' });
  });

  it('re-reads the console slots after each tree snapshot load', async () => {
    await tab.loadComponentTree();
    await tab.loadComponentTree();
    expect(shell.refreshConsoleSlots).toHaveBeenCalledTimes(2);
  });

  it('re-reads the tree once, 100 ms after tree-changed pushes', async () => {
    tab.attaching();
    await flush();
    treeListener({ added: ['x'], removed: [] });
    treeListener({ added: ['y'], removed: [] });
    jest.advanceTimersByTime(99);
    expect(debugHost.getComponentTreeV2).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1);
    expect(debugHost.getComponentTreeV2).toHaveBeenCalledTimes(2);
  });

  it('announces only when the component count changes', async () => {
    await tab.loadComponentTree();
    await tab.loadComponentTree();
    expect(announcer.message).toBe('');
    debugHost.getComponentTreeV2.mockResolvedValue(fixtureTree(false));
    await tab.loadComponentTree();
    expect(announcer.message).toBe('Tree updated, 3 components.');
  });

  it('announces no count change within 1 s of the panel own write, and a later one again', async () => {
    tab.attaching();
    await tab.loadComponentTree();
    window.dispatchEvent(new CustomEvent(PROPERTY_WRITTEN_EVENT));
    jest.advanceTimersByTime(300);
    debugHost.getComponentTreeV2.mockResolvedValue(fixtureTree(false));
    await tab.loadComponentTree();
    expect(announcer.message).toBe('');

    window.dispatchEvent(new CustomEvent(PROPERTY_WRITTEN_EVENT));
    jest.advanceTimersByTime(1500);
    debugHost.getComponentTreeV2.mockResolvedValue(fixtureTree());
    await tab.loadComponentTree();
    expect(announcer.message).toMatch(/^Tree updated, \d+ components\.$/);
  });

  it('shows "Looking for components…" when nothing arrived within 300 ms', async () => {
    debugHost.getComponentTreeV2.mockReturnValue(new Promise(() => {}));
    tab.attaching();
    jest.advanceTimersByTime(300);
    expect(tab.looking).toBe(true);
  });

  it('reports an empty app', async () => {
    debugHost.getComponentTreeV2.mockResolvedValue(snapshot());
    await tab.loadComponentTree();
    expect(tab.isEmpty).toBe(true);
  });

  it('keeps the last tree on error and retries', async () => {
    await tab.loadComponentTree();
    debugHost.getComponentTreeV2.mockResolvedValue({ error: 'TypeError: x\n  at y' });
    await tab.loadComponentTree();
    expect(tab.error).toBe('TypeError: x');
    expect(tab.items).toHaveLength(1);
    debugHost.getComponentTreeV2.mockResolvedValue(fixtureTree());
    await tab.loadComponentTree();
    expect(tab.error).toBeNull();
  });

  it('is busy while a refresh is in flight', async () => {
    let resolve!: (v: unknown) => void;
    debugHost.getComponentTreeV2.mockReturnValue(new Promise((r) => (resolve = r)));
    const loading = tab.loadComponentTree();
    expect(tab.busy).toBe(true);
    resolve(fixtureTree());
    await loading;
    expect(tab.busy).toBe(false);
  });

  it('reads the tree with the cached option set as the setting is', async () => {
    await tab.loadComponentTree();
    shell.treeCached = true;
    await tab.loadComponentTree();
    expect(debugHost.getComponentTreeV2.mock.calls).toEqual([[{ cached: false }, null], [{ cached: true }, null]]);
  });

  it('Read-only cached component: a note names what hides it, the inspector is read-only and a double click does not reveal', async () => {
    debugHost.revealInElements = mock().mockResolvedValue(true);
    const kept = (name: string, keeper: string) => snapshot(node('app', 'app', [node('k', keeper, [node('p', name, [node('inner', 'inner', [], { inactive: true })], { inactive: true })], { kind: 'template-controller' })]));
    debugHost.getComponentTreeV2.mockResolvedValue(kept('toggled-panel', 'if'));
    await tab.loadComponentTree();
    tab.openTreeNode('inner');
    expect(debugHost.revealInElements).not.toHaveBeenCalled();
    expect([tab.inspectorCached, tab.inspectorReadonly]).toEqual([true, true]);
    expect(tab.inspectorNote).toBe('Hidden by if: shows again when its condition is true.');
    for (const [keeper, note] of [['case', 'Hidden by case: shows again when its case matches.'], ['then', 'Hidden by then: shows again when the promise settles that way.']]) {
      debugHost.getComponentTreeV2.mockResolvedValue(kept('x', keeper));
      await tab.loadComponentTree();
      expect(tab.inspectorNote).toBe(note);
    }
    debugHost.getComponentTreeV2.mockResolvedValue(snapshot(node('app', 'app', [node('k', 'if', [node('inner', 'else-panel', [], { inactive: 'else' })], { kind: 'template-controller' })])));
    await tab.loadComponentTree();
    expect(tab.inspectorNote).toBe('Hidden by if: shows again when its condition is false.');
    tab.selectTreeNode('k');
    expect([tab.inspectorCached, tab.inspectorReadonly, tab.inspectorNote]).toEqual([false, false, null]);
  });

  it('marks a removed selected component stale, unwatches it and clears when it returns', async () => {
    await tab.loadComponentTree();
    tab.selectTreeNode('panel');
    debugHost.getComponentTreeV2.mockResolvedValue(fixtureTree(false));
    await tab.loadComponentTree();
    expect(tab.isStale).toBe(true);
    expect(debugHost.unwatchComponent.mock.calls).toEqual([['panel']]);
    expect(announcer.message).toBe('This component is no longer on the page.');

    debugHost.getComponentTreeV2.mockResolvedValue(fixtureTree());
    await tab.loadComponentTree();
    expect(tab.isStale).toBe(false);
    expect(debugHost.selectComponentByKey.mock.calls.at(-1)).toEqual(['panel']);
  });

  it('Elements pick after a tree choice: the tree, breadcrumb and Select parent follow the shell', async () => {
    await tab.loadComponentTree();
    tab.selectTreeNode('panel');
    shell.selectedComponentKey = 'panel';
    shell.selectedComponentKey = 'u2';
    expect(tab.selectedKey).toBe('u2');
    expect(tab.breadcrumb.map((step) => step.id)).toEqual(['app', 'repeat']);
    expect(tab.selectParent()).toBe(true);
    expect(tab.selectedKey).toBe('repeat');
  });

  it('Elements pick of the earlier element after a tree choice: the tree follows the shell back', async () => {
    await tab.loadComponentTree();
    shell.selectedComponentKey = 'u1';
    tab.selectTreeNode('panel');
    shell.selectedComponentKey = 'panel';
    tab.followShell();
    shell.selectedComponentKey = 'u1';
    tab.followShell();
    expect(tab.selectedKey).toBe('u1');
  });

  it('a tree choice made from an empty shell does not come back when the shell is empty again', async () => {
    await tab.loadComponentTree();
    tab.selectTreeNode('panel');
    shell.selectedComponentKey = 'panel';
    tab.followShell();
    shell.selectedComponentKey = null;
    tab.followShell();
    expect(tab.selectedKey).toBeNull();
  });

  it('custom-attribute row after a tree choice: the shell selection wins before the tree choice caught up', async () => {
    await tab.loadComponentTree();
    shell.selectedComponentKey = 'u1';
    tab.selectTreeNode('panel');
    expect(tab.selectedKey).toBe('panel');
    shell.selectedComponentKey = 'tooltip';
    expect(tab.selectedKey).toBe('tooltip');
  });

  it('selects the nearest present ancestor with Select parent', async () => {
    await tab.loadComponentTree();
    tab.selectTreeNode('panel');
    debugHost.getComponentTreeV2.mockResolvedValue(fixtureTree(false));
    await tab.loadComponentTree();
    expect(tab.selectParent()).toBe(true);
    expect(tab.selectedKey).toBe('if');
  });

  it('keeps known parents only for the current tree and the selected chain', async () => {
    const known = () => [...(tab as any).knownParents.keys()].sort();
    for (let i = 0; i < 50; i++) {
      debugHost.getComponentTreeV2.mockResolvedValue(snapshot(node(`a${i}`, 'app', [node(`c${i}`, 'child')])));
      await tab.loadComponentTree();
    }
    expect(known()).toEqual(['a49', 'c49']);

    debugHost.getComponentTreeV2.mockResolvedValue(snapshot(node('app', 'app', [node('outer', 'outer', [node('inner', 'inner')])])));
    await tab.loadComponentTree();
    tab.selectTreeNode('inner');
    debugHost.getComponentTreeV2.mockResolvedValue(snapshot(node('app', 'app')));
    await tab.loadComponentTree();
    debugHost.getComponentTreeV2.mockResolvedValue(snapshot(node('app', 'app', [node('other', 'other')])));
    await tab.loadComponentTree();
    expect(known()).toEqual(['app', 'inner', 'other', 'outer']);
    expect(tab.isStale).toBe(true);
    expect(tab.selectParent()).toBe(true);
    expect(tab.selectedKey).toBe('app');
  });

  it('forgets every known parent on navigation', async () => {
    let navigated = () => {};
    shell.onPageNavigated = mock((fn: () => void) => {
      navigated = fn;
      return mock();
    });
    tab.attaching();
    await tab.loadComponentTree();
    navigated();
    expect((tab as any).knownParents.size).toBe(0);
  });

  it('keeps the selection by id across a refresh with an inserted sibling', async () => {
    await tab.loadComponentTree();
    tab.selectTreeNode('u2');
    const grown = fixtureTree();
    grown.apps[0].children[1].children.unshift(node('u0', 'user-card'));
    debugHost.getComponentTreeV2.mockResolvedValue(grown);
    await tab.loadComponentTree();
    expect(tab.selectedKey).toBe('u2');
    expect(tab.isStale).toBe(false);
  });

  it('debounces the search by 150 ms and words the no-match state', () => {
    tab.searchText = 'zzz';
    tab.searchTextChanged();
    jest.advanceTimersByTime(149);
    expect(tab.filter).toBe('');
    jest.advanceTimersByTime(1);
    expect(tab.filter).toBe('zzz');
    expect(tab.noMatches).toBe(true);
    expect(tab.noMatchText).toBe('No components match "zzz". Try is:starred, is:activating, is:cached, has:errors, has:warnings, has:dirty, is:updated, sort:updates, file:<path> or -word.');
    tab.searchInput = document.body.appendChild(document.createElement('input'));
    tab.clearFilter();
    expect(document.activeElement === tab.searchInput).toBe(true);
    tab.searchInput.remove();
    expect(tab.filter).toBe('');
  });

  it('No warnings recorded: the has:warnings no-match line says warnings are counted only while the Timeline records', () => {
    tab.filter = 'has:warnings';
    expect(tab.noMatchText).toBe('No components match "has:warnings". Try is:starred, is:activating, is:cached, has:errors, has:warnings, has:dirty, is:updated, sort:updates, file:<path> or -word. Warnings are counted only while the Timeline records them.');
    tab.filter = 'zzz';
    expect(tab.noMatchText).not.toContain('Timeline');
  });

  it('One hint list: the search title lists the same words as the hint lines', () => {
    expect(tab.searchTitle).toBe('Find by name or badge. Also: is:starred, is:activating, is:cached, has:errors, has:warnings, has:dirty, is:updated, sort:updates, file:<path> or -word');
  });

  it('Sorted by updates: the search row has nothing to expand while sort:updates is on', () => {
    expect(tab.expander === tab).toBe(true);
    tab.setSearch('sort:updates');
    expect(tab.expander).toBeNull();
  });

  it('file: shows the busy state while the maps load, then filters by the files found', async () => {
    let answer!: (names: Set<string> | null) => void;
    debugHost.sourcesMatching = mock(() => new Promise((resolve) => (answer = resolve)));
    tab.setSearch('file:users/');
    expect([tab.treeBusy, tab.search.test]).toEqual([true, null]);
    answer(new Set(['usercard']));
    await flush();
    expect(tab.treeBusy).toBe(false);
    expect(debugHost.sourcesMatching).toHaveBeenCalledWith('users/');
    const [card, app] = toTreeItems([node('u', 'user-card'), node('a', 'app')]);
    expect([tab.search.test!(card), tab.search.test!(app)]).toEqual([true, false]);
  });

  it('file: words combine by AND and an outdated answer is dropped', async () => {
    debugHost.sourcesMatching = mock(async (text: string) => new Set(text === 'src' ? ['usercard', 'app'] : ['usercard']));
    tab.setSearch('file:src file:users');
    tab.setSearch('file:src');
    await flush();
    const [card, app] = toTreeItems([node('u', 'user-card'), node('a', 'app')]);
    expect([tab.search.test!(card), tab.search.test!(app)]).toEqual([true, true]);
  });

  it('No maps: file: says it needs source maps', async () => {
    debugHost.sourcesMatching = mock(async () => null);
    tab.setSearch('file:users');
    await flush();
    expect(tab.noMatchText).toBe('file: needs source maps; none were found on this page.');
  });

  describe('has:dirty', () => {
    const rowsMatched = () => toTreeItems([node('app', 'app'), node('u1', 'user-card'), node('u2', 'user-card')]).filter((item) => tab.search.test!(item)).map((item) => item.id);

    it('Polled getter: matches the rows the page names, and shows the busy state until it answers', async () => {
      let answer!: (ids: string[]) => void;
      debugHost.getDirtyChecked = mock(() => new Promise((resolve) => (answer = resolve)));
      tab.setSearch('has:dirty');
      expect([tab.treeBusy, tab.search.test]).toEqual([true, null]);
      answer(['u2']);
      await flush();
      expect(tab.treeBusy).toBe(false);
      expect(debugHost.getDirtyChecked.mock.calls).toEqual([[null]]);
      expect(rowsMatched()).toEqual(['u2']);
    });

    it('reads once while the word stays in the field, combines with the other words and forgets the answer with the word', async () => {
      debugHost.getDirtyChecked = mock(async () => ['app', 'u2']);
      tab.setSearch('has:dirty');
      await flush();
      tab.filter = 'HAS:Dirty -user';
      expect(rowsMatched()).toEqual(['app']);
      expect(debugHost.getDirtyChecked).toHaveBeenCalledTimes(1);
      tab.filter = 'user';
      tab.filter = 'has:dirty';
      expect(debugHost.getDirtyChecked).toHaveBeenCalledTimes(2);
    });

    it('Without the word: a tree change reads the page again only while the word is in the field', async () => {
      debugHost.getDirtyChecked = mock(async () => ['u1']);
      tab.filter = 'user';
      await tab.loadComponentTree();
      await flush();
      expect(debugHost.getDirtyChecked).not.toHaveBeenCalled();
      tab.filter = 'has:dirty';
      await flush();
      const { search } = tab;
      await tab.loadComponentTree();
      await flush();
      expect(debugHost.getDirtyChecked).toHaveBeenCalledTimes(2);
      expect(tab.search === search).toBe(true);
      debugHost.getDirtyChecked.mockImplementation(async () => ['u2']);
      await tab.loadComponentTree();
      await flush();
      expect(rowsMatched()).toEqual(['u2']);
    });

    it('drops an older answer that arrives last', async () => {
      const answers: Array<(ids: string[]) => void> = [];
      debugHost.getDirtyChecked = mock(() => new Promise((resolve) => answers.push(resolve)));
      tab.filter = 'has:dirty';
      tab.filter = '';
      tab.filter = 'has:dirty';
      answers[1](['u2']);
      await flush();
      answers[0](['u1']);
      await flush();
      expect(rowsMatched()).toEqual(['u2']);
    });

    it('words the no-match line: none on the page, none with the other words, page not readable', async () => {
      debugHost.getDirtyChecked = mock(async () => []);
      tab.filter = 'has:dirty';
      await flush();
      expect(tab.noMatchText).toBe('No component has a dirty-checked property.');
      debugHost.getDirtyChecked.mockImplementation(async () => ['u1']);
      await tab.loadComponentTree();
      await flush();
      expect(tab.noMatchText).toStartWith('No components match "has:dirty". Try ');
      debugHost.getDirtyChecked.mockImplementation(async () => ({ error: 'unavailable' }));
      await tab.loadComponentTree();
      await flush();
      expect(rowsMatched()).toEqual([]);
      expect(tab.noMatchText).toBe('Could not read which components have a dirty-checked property.');
    });
  });

  it('Errors filter: a search from another tab fills the box and filters at once', () => {
    tab.setSearch('has:errors');
    expect([tab.searchText, tab.filter, tab.query.include]).toEqual(['has:errors', 'has:errors', ['has:errors']]);
    jest.advanceTimersByTime(200);
    expect(tab.filter).toBe('has:errors');
    const next = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, debugHost), Registration.instance(IAnnouncer, announcer))
      .get(ComponentsTab);
    next.activate({ ...shell, pendingSearch: 'has:errors' });
    expect(next.filter).toBe('has:errors');
  });

  it('gives the status bar the component count, and the match count only while searching', async () => {
    await tab.loadComponentTree();
    expect([tab.statusItems, tab.matchText]).toEqual([['4 components'], '']);
    tab.filter = 'i';
    tab.treeView = { matchIds: ['if', 'panel', 'repeat'], matchCount: 3 } as any;
    expect([tab.statusItems, tab.matchText]).toEqual([['4 components'], '3 matches']);
  });

  it('Unknown qualifier: says so instead of no matches and passes only the known parts to the tree', () => {
    tab.filter = 'is:foo user';
    expect(tab.unknownFilterText).toBe('Unknown filter is:foo. Use is:starred, is:activating, is:cached, has:errors, has:warnings, has:dirty, is:updated, sort:updates, file:<path> or -word.');
    expect(tab.query.text).toBe('user');
    tab.treeView = { matchIds: [], matchCount: 0 } as any;
    expect(tab.noMatches).toBe(false);
    tab.filter = 'user';
    expect(tab.unknownFilterText).toBeNull();
    expect(tab.noMatches).toBe(true);
  });

  it('rebuilds the rows with the shell stars when they change', async () => {
    tab.attaching();
    await flush();
    shell.stars = ['user-card'];
    tab.onStarsChanged();
    const repeat = tab.items[0].children[1];
    expect(repeat.children.map((c) => c.badges!.map((b) => b.word))).toEqual([['starred'], ['starred']]);
  });

  describe('stepping through matches', () => {
    const rows = [{ id: 'm1', label: 'user-card' }, { id: 'm2', label: 'user-list' }, { id: 'm3', label: 'user-menu' }];
    let focusRow: ReturnType<typeof mock>;
    let reveal: ReturnType<typeof mock>;
    const enter = (back = false) => tab.step(back ? -1 : 1);

    beforeEach(() => {
      focusRow = mock();
      reveal = mock();
      tab.treeView = { matchIds: rows.map((r) => r.id), rows, focusRow, tabbableId: 'app', scrollToRow: () => {}, isShown: (id: string) => id !== 'm3', reveal } as any;
      tab.searchText = tab.filter = 'user';
    });

    it('Enter cycles forward and wraps, Shift+Enter goes back from the first', () => {
      const seen: string[] = [];
      for (let i = 0; i < 4; i++) {
        enter();
        seen.push(tab.matchText);
      }
      expect(seen).toEqual(['1 of 3', '2 of 3', '3 of 3', '1 of 3']);
      expect(debugHost.selectComponentByKey.mock.calls.map(([id]: [string]) => id)).toEqual(['m1', 'm2', 'm3', 'm1']);
      enter(true);
      expect(tab.selectedKey).toBe('m3');
      expect(announcer.message).toBe('Match 3 of 3: user-menu');
      expect(focusRow).not.toHaveBeenCalled();
      expect(reveal.mock.calls).toEqual([['m3'], ['m3']]);
    });

    it('shows n matches before stepping and No matches with disabled steppers when nothing matches', () => {
      expect(tab.matchText).toBe('3 matches');
      expect(tab.stepDisabled).toBe(false);
      (tab.treeView as any).matchIds = [];
      expect(tab.matchText).toBe('No matches');
      expect(tab.stepDisabled).toBe(true);
    });

    it('restarts at the first match when the search text changes', () => {
      enter();
      enter();
      tab.searchText = 'user-';
      tab.searchTextChanged();
      jest.advanceTimersByTime(150);
      expect(tab.matchText).toBe('3 matches');
      enter();
      expect(tab.selectedKey).toBe('m1');
    });

    it('ArrowDown and Escape move the focus to the current match', () => {
      enter();
      enter();
      tab.focusTree();
      expect(focusRow.mock.calls).toEqual([['m2']]);
    });
  });
});
