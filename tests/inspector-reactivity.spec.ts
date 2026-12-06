import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, INode, IPlatform, PLATFORM, Registration } from 'aurelia';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import type { IControllerInfo, ReactivityNode, ReactivitySnapshot } from '@/shared/types';
import { InspectorView, REACTIVITY_DEBOUNCE_MS } from '@/sidebar/components/inspector-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { PropertyList } from '@/sidebar/components/property-list';
import { TreeView } from '@/sidebar/components/tree-view';
import { ReactivityGraphView } from '@/sidebar/components/reactivity-graph-view';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { SidebarApp } from '@/sidebar/sidebar-app';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { defineElement } from './helpers';

const userCard = (): ReactivitySnapshot => ({
  nodes: [
    { key: 'initials', label: 'initials', isGetter: true, reads: [{ kind: 'this', label: 'name', key: 'name' }], usedBy: [{ kind: 'property', label: 'initials', bindingId: 'binding-1' }] },
    { key: 'isAdmin', label: 'isAdmin', isGetter: true, reads: [{ kind: 'this', label: 'role', key: 'role' }], usedBy: [{ kind: 'interpolation', label: "user-card ${(isAdmin?'admin':'')}", bindingId: 'binding-0' }] },
    { key: 'name', label: 'name', isGetter: false, reads: [], usedBy: [{ kind: 'get', label: 'initials', key: 'initials' }, { kind: 'property', label: 'name', bindingId: 'binding-2' }] },
    { key: 'role', label: 'role', isGetter: false, reads: [], usedBy: [{ kind: 'get', label: 'isAdmin', key: 'isAdmin' }] },
  ],
});

const template = () => ({
  componentKey: 'user-card',
  componentName: 'user-card',
  bindings: [
    { id: 'binding-0', type: 'interpolation', expression: "user-card ${(isAdmin?'admin':'')}", target: 'class', value: 'user-card', valueType: 'string', isBound: true },
    { id: 'binding-1', type: 'property', expression: 'initials', target: 'textContent', value: 'AB', valueType: 'string', isBound: true },
    { id: 'binding-2', type: 'property', expression: 'name', target: 'textContent', value: 'Ab', valueType: 'string', isBound: true },
  ],
  controllers: [],
  instructions: [],
  hasSlots: false,
  shadowMode: 'none',
  isContainerless: false,
});

function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    updateValues: mock(),
    revealInElements: mock(),
    highlight: mock().mockResolvedValue(true),
    openInSources: mock().mockResolvedValue(true),
    getExpandedValue: mock().mockResolvedValue(null),
    getLifecycleHooks: mock().mockResolvedValue(null),
    getComputedProperties: mock().mockResolvedValue([{ name: 'initials', hasGetter: true, hasSetter: false }]),
    getEnhancedDISnapshot: mock().mockResolvedValue({ version: 2, dependencies: [{ name: 'A' }], availableServices: [] }),
    getRouteInfo: mock().mockResolvedValue(null),
    getSlotInfo: mock().mockResolvedValue(null),
    getDefinition: mock().mockResolvedValue(null),
    getTemplateSnapshot: mock().mockResolvedValue(template()),
    getErrors: mock().mockResolvedValue([]),
    getPendingActivation: mock().mockResolvedValue(false),
    getPlugins: mock().mockResolvedValue([]),
    getPluginSections: mock().mockResolvedValue([]),
    runPluginAction: mock().mockResolvedValue({ ok: true }),
    getReactivity: mock().mockResolvedValue(userCard()),
    evaluateExpression: mock().mockResolvedValue({ success: true, value: 1, type: 'number' }),
    logToConsole: mock().mockResolvedValue({ ok: true, found: true }),
    ...overrides,
  };
}

const card = (id = 'aui-4'): IControllerInfo => ({ name: 'user-card', key: 'user-card', instanceId: id, aliases: [], bindables: [], properties: [] });

const elements = Promise.all([
  defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
  defineElement('reactivity-graph-view', ReactivityGraphView, 'src/sidebar/components/reactivity-graph-view.html'),
]);
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  }
};

async function render(options: { host?: ReturnType<typeof stubDebugHost>; expanded?: boolean; version?: number; readonly?: boolean; view?: string } = {}) {
  localStorage.clear();
  if (options.view) localStorage.setItem('au-devtools.reactivity.view', options.view);
  localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: true, computed: true, reactivity: options.expanded ?? false }));
  const host = options.host ?? stubDebugHost();
  const announcer = new Announcer();
  const App = class {
    component: IControllerInfo | null = card();
    version = options.version ?? 2;
    readonly = options.readonly ?? false;
    inspector!: InspectorView;
  };
  const fixture = createFixture(
    '<inspector-view component.ref="inspector" component.bind="component" aurelia-version.bind="version" readonly.bind="readonly"></inspector-view>',
    App,
    [...(await elements), Registration.instance(IPlatform, PLATFORM), Registration.instance(SidebarDebugHost, host), Registration.instance(IAnnouncer, announcer)],
  );
  await fixture.startPromise;
  document.body.appendChild(fixture.appHost);
  await settle();
  return Object.assign(fixture, { host, announcer, app: fixture.component as InstanceType<typeof App> });
}

const header = (root: Element) => root.querySelector<HTMLButtonElement>('[data-section="reactivity"]')!;
const section = (root: Element) => header(root).closest('section')!;
const treeRow = (root: Element, id: string) => section(root).querySelector<HTMLElement>(`[id="tree-${id}"]`)!;
const rowLabels = (root: Element, level: number) =>
  [...section(root).querySelectorAll(`[role="treeitem"][aria-level="${level}"]`)].map((r) => r.querySelector('.node-name')!.textContent);
const badges = (row: Element) => [...row.querySelectorAll('.node-kind')].map((b) => b.textContent);
const press = async (row: HTMLElement, key: string, init: KeyboardEventInit = {}) => {
  row.focus();
  row.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
  await settle();
};

describe('Reactivity section (rendered)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('sits after Computed and before the DI header, with a title about the last evaluation', async () => {
    const { appHost, tearDown } = await render();
    const order = [...appHost.querySelectorAll('[data-section]')].map((h) => h.getAttribute('data-section'));
    expect(order.indexOf('reactivity')).toBe(order.indexOf('computed') + 1);
    expect(order.indexOf('dependencies')).toBe(order.indexOf('reactivity') + 1);
    expect(header(appHost).querySelector('.section-title')!.textContent).toBe('Reactivity');
    expect(header(appHost).getAttribute('title')).toBe('Dependencies as of the last evaluation');
    expect(header(appHost).getAttribute('aria-expanded')).toBe('false');
    await tearDown();
  });

  it('does not call the hook while collapsed and calls it once on expand', async () => {
    const { appHost, host, tearDown } = await render();
    expect(host.getReactivity).not.toHaveBeenCalled();
    header(appHost).click();
    await settle();
    expect(host.getReactivity.mock.calls).toEqual([['aui-4']]);
    expect(header(appHost).querySelector('.section-count')!.textContent).toBe('4');
    await tearDown();
  });

  it('renders nodes, groups and entries with spoken badges and Template kind labels', async () => {
    const { appHost, tearDown } = await render({ expanded: true });
    expect(rowLabels(appHost, 1)).toEqual(['initials', 'isAdmin', 'name', 'role']);
    expect(section(appHost).querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe('Reactive dependencies');

    const initials = treeRow(appHost, 'initials');
    expect(badges(initials)).toContain('get');
    expect(badges(initials)).toContain('1 reads');
    expect(badges(initials)).toContain('1 used by');
    expect(initials.getAttribute('aria-label')).toBe('initials, getter, 1 read, 1 used by');

    const name = treeRow(appHost, 'name');
    expect(badges(name)).toContain('2 used by');
    expect(treeRow(appHost, 'name:reads')).toBeNull();
    expect(treeRow(appHost, 'name:usedBy').querySelector('.node-name')!.textContent).toBe('Used by');
    expect(badges(treeRow(appHost, 'name:usedBy:initials'))).toEqual(['get']);
    const binding = treeRow(appHost, 'name:usedBy:binding-2');
    expect(binding.querySelector('.node-name')!.textContent).toBe('name');
    expect(badges(binding)).toEqual(['prop']);
    expect(binding.getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
    expect(badges(treeRow(appHost, 'isAdmin:usedBy:binding-0'))).toEqual(['${}']);
    expect(badges(treeRow(appHost, 'initials:reads:name'))).toEqual(['this']);
    await tearDown();
  });

  it('shows a muted class hint on a foreign node', async () => {
    const foreign: ReactivityNode = { key: 'count', label: 'counter.count', isGetter: false, foreign: { path: 'counter.count', classHint: 'Gr' }, reads: [], usedBy: [{ kind: 'interpolation', label: '${counter.count}', bindingId: 'binding-0' }] };
    const { appHost, tearDown } = await render({ expanded: true, host: stubDebugHost({ getReactivity: mock().mockResolvedValue({ nodes: [foreign] }) }) });
    const row = section(appHost).querySelector('[aria-level="1"]')!;
    expect(row.querySelector('.node-name')!.textContent).toBe('counter.count');
    const hint = [...row.querySelectorAll('.node-kind')].find((b) => b.textContent === 'Gr')!;
    expect(hint.classList.contains('muted')).toBe(true);
    expect(hint.getAttribute('title')).toBe('Class name in this build (may be minified)');
    await tearDown();
  });

  it('starts large components collapsed and small ones expanded', async () => {
    const many = { nodes: Array.from({ length: 9 }, (_, i) => ({ key: `k${i}`, label: `k${i}`, isGetter: false, reads: [], usedBy: [{ kind: 'property' as const, label: `k${i}`, bindingId: `binding-${i}` }] })) };
    const large = await render({ expanded: true, host: stubDebugHost({ getReactivity: mock().mockResolvedValue(many) }) });
    expect(treeRow(large.appHost, 'k0').getAttribute('aria-expanded')).toBe('false');
    await large.tearDown();

    const small = await render({ expanded: true });
    expect(treeRow(small.appHost, 'name').getAttribute('aria-expanded')).toBe('true');
    await small.tearDown();
  });

  it('keeps a collapsed row collapsed when the section reloads with the same nodes', async () => {
    const { appHost, app, host, tearDown } = await render({ expanded: true });
    treeRow(appHost, 'name').querySelector<HTMLButtonElement>('.disclosure')!.click();
    await settle();
    expect(treeRow(appHost, 'name').getAttribute('aria-expanded')).toBe('false');
    await app.inspector.retry('reactivity');
    await settle();
    expect(host.getReactivity).toHaveBeenCalledTimes(2);
    expect(treeRow(appHost, 'name').getAttribute('aria-expanded')).toBe('false');
    await tearDown();
  });

  it('shows the empty text with count 0 and keeps the section', async () => {
    const { appHost, tearDown } = await render({ expanded: true, host: stubDebugHost({ getReactivity: mock().mockResolvedValue({ nodes: [] }) }) });
    expect(section(appHost).querySelector('.empty.small')!.textContent).toBe('This component has no getters that depend on observed values.');
    expect(header(appHost).querySelector('.section-count')!.textContent).toBe('0');
    await tearDown();
  });

  it('shows an error notice whose Retry reloads only this section', async () => {
    const host = stubDebugHost({ getReactivity: mock().mockResolvedValue({ error: 'boom' }) });
    const { appHost, tearDown } = await render({ expanded: true, host });
    const notice = section(appHost).querySelector('.notice')!;
    expect(notice.getAttribute('role')).toBe('alert');
    const otherCalls = host.getTemplateSnapshot.mock.calls.length;
    host.getReactivity.mockResolvedValue(userCard());
    notice.querySelector<HTMLButtonElement>('button[aria-label="Retry Reactivity"]')!.click();
    await settle();
    expect(host.getReactivity).toHaveBeenCalledTimes(2);
    expect(host.getTemplateSnapshot.mock.calls.length).toBe(otherCalls);
    expect(rowLabels(appHost, 1)).toContain('name');
    await tearDown();
  });

  it('says it is not available for Aurelia 1 without calling the hook', async () => {
    const { appHost, host, tearDown } = await render({ expanded: true, version: 1 });
    expect(section(appHost).querySelector('.empty.small')!.textContent).toBe('Not available for Aurelia 1.');
    expect(host.getReactivity).not.toHaveBeenCalled();
    await tearDown();
  });

  it('does not load for a stale component', async () => {
    const { appHost, host, tearDown } = await render({ readonly: true });
    header(appHost).click();
    await settle();
    expect(host.getReactivity).not.toHaveBeenCalled();
    await tearDown();
  });

  describe('open', () => {
    const templateHeader = (root: Element) => root.querySelector('[data-section="template"]')!;

    it('selects on a single click without touching the Template section', async () => {
      const { appHost, app, tearDown } = await render({ expanded: true });
      treeRow(appHost, 'initials:usedBy:binding-1').click();
      await settle();
      expect(treeRow(appHost, 'initials:usedBy:binding-1').getAttribute('aria-selected')).toBe('true');
      expect(app.inspector.expandedSections.template).toBe(false);
      expect(templateHeader(appHost).getAttribute('aria-expanded')).toBe('false');
      await tearDown();
    });

    for (const [how, open] of [
      ['double click', (row: HTMLElement) => { row.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return settle(); }],
      ['Alt+Enter', (row: HTMLElement) => press(row, 'Enter', { altKey: true })],
    ] as const) {
      it(`jumps to the Template binding on ${how}`, async () => {
        const { appHost, app, announcer, tearDown } = await render({ expanded: true });
        await open(treeRow(appHost, 'initials:usedBy:binding-1'));
        expect(app.inspector.expandedSections.template).toBe(true);
        expect(app.inspector.expandedBindingIds['binding-1']).toBe(true);
        const target = appHost.querySelector<HTMLElement>('[data-binding-id="binding-1"]')!;
        expect(target.getAttribute('tabindex')).toBe('-1');
        expect(document.activeElement).toBe(target);
        expect(announcer.message).toBe('Showing binding in Template');
        await tearDown();
      });
    }

    it('focuses and expands the node of a getter entry', async () => {
      const { appHost, tearDown } = await render({ expanded: true });
      treeRow(appHost, 'initials').querySelector<HTMLButtonElement>('.disclosure')!.click();
      await settle();
      await press(treeRow(appHost, 'name:usedBy:initials'), 'Enter', { altKey: true });
      expect(document.activeElement).toBe(treeRow(appHost, 'initials'));
      expect(treeRow(appHost, 'initials').getAttribute('aria-expanded')).toBe('true');
      await tearDown();
    });

    it('reloads the template once and announces when the binding is gone', async () => {
      const gone = { nodes: [{ key: 'x', label: 'x', isGetter: false, reads: [], usedBy: [{ kind: 'property' as const, label: 'x', bindingId: 'binding-9' }] }] };
      const host = stubDebugHost({ getReactivity: mock().mockResolvedValue(gone) });
      const { appHost, announcer, tearDown } = await render({ expanded: true, host });
      const calls = host.getTemplateSnapshot.mock.calls.length;
      const entry = treeRow(appHost, 'x:usedBy:binding-9');
      await press(entry, 'Enter', { altKey: true });
      expect(host.getTemplateSnapshot.mock.calls.length).toBe(calls + 1);
      expect(announcer.message).toBe('Binding is no longer in the template');
      expect(document.activeElement).toBe(entry);
      await tearDown();
    });

    it('does nothing for a stale component', async () => {
      const { appHost, app, announcer, tearDown } = await render({ expanded: true });
      app.readonly = true;
      await settle();
      await press(treeRow(appHost, 'initials:usedBy:binding-1'), 'Enter', { altKey: true });
      expect(app.inspector.expandedSections.template).toBe(false);
      expect(announcer.message).toBe('');
      await tearDown();
    });
  });
});

describe('Reactivity graph view (rendered)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  const switchButton = (root: Element, name: string) =>
    [...section(root).querySelectorAll<HTMLButtonElement>('.reactivity-switch button')].find((b) => b.textContent!.trim() === name)!;
  const graph = (root: Element) => section(root).querySelector<SVGElement>('svg[role="group"]');
  const vertex = (root: Element, id: string) => section(root).querySelector<SVGSVGElement>(`[data-vertex="${id}"]`)!;
  const vertices = (root: Element) => [...section(root).querySelectorAll<SVGSVGElement>('[data-vertex]')];
  const edge = (root: Element, id: string) => section(root).querySelector(`[data-edge="${id}"]`)!;
  const key = async (target: Element, k: string, init: KeyboardEventInit = {}) => {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }));
    await settle();
  };

  it('shows List pressed by default and switches to the graph, storing the choice', async () => {
    const { appHost, tearDown } = await render({ expanded: true });
    expect(switchButton(appHost, 'List').getAttribute('aria-pressed')).toBe('true');
    expect(switchButton(appHost, 'Graph').getAttribute('aria-pressed')).toBe('false');
    expect(graph(appHost)).toBeNull();

    switchButton(appHost, 'Graph').click();
    await settle();
    expect(switchButton(appHost, 'Graph').getAttribute('aria-pressed')).toBe('true');
    expect(graph(appHost)!.getAttribute('aria-label')).toBe('Reactive dependencies graph');
    expect(section(appHost).querySelector('tree-view')!.classList.contains('behind-graph')).toBe(true);
    expect(localStorage.getItem('au-devtools.reactivity.view')).toBe('graph');
    await tearDown();
  });

  it('restores the stored view and has no switch on Aurelia 1', async () => {
    const stored = await render({ expanded: true, view: 'graph' });
    expect(graph(stored.appHost)).not.toBeNull();
    await stored.tearDown();
    const v1 = await render({ expanded: true, view: 'graph', version: 1 });
    expect(section(v1.appHost).querySelector('.reactivity-switch')).toBeNull();
    expect(graph(v1.appHost)).toBeNull();
    await v1.tearDown();
  });

  it('renders one button per vertex with the list words and a single tab stop', async () => {
    const { appHost, tearDown } = await render({ expanded: true, view: 'graph' });
    expect(vertices(appHost)).toHaveLength(7);
    expect(vertices(appHost).every((v) => v.getAttribute('role') === 'button')).toBe(true);
    expect(vertex(appHost, 'n:initials').getAttribute('aria-label')).toBe('initials, getter, 1 read, 1 used by');
    expect(vertex(appHost, 'b:binding-1').getAttribute('aria-label')).toBe('initials, property binding');
    expect(vertex(appHost, 'b:binding-1').getAttribute('aria-keyshortcuts')).toBe('Alt+Enter');
    expect(vertex(appHost, 'n:initials').querySelector('title')!.textContent).toBe('initials');
    expect(vertex(appHost, 'n:initials').querySelector('.graph-kind')!.textContent).toBe('get');
    expect(vertices(appHost).filter((v) => v.getAttribute('tabindex') === '0')).toHaveLength(1);
    await tearDown();
  });

  it('highlights the focused vertex, its neighbours and edges and dims the rest', async () => {
    const { appHost, tearDown } = await render({ expanded: true, view: 'graph' });
    vertex(appHost, 'n:initials').dispatchEvent(new FocusEvent('focus'));
    await settle();
    expect(vertex(appHost, 'n:initials').classList.contains('active')).toBe(true);
    expect(vertex(appHost, 'n:name').classList.contains('related')).toBe(true);
    expect(vertex(appHost, 'b:binding-1').classList.contains('related')).toBe(true);
    expect(vertex(appHost, 'n:role').classList.contains('dim')).toBe(true);
    expect(edge(appHost, 'n:name>n:initials').classList.contains('related')).toBe(true);
    expect(edge(appHost, 'n:role>n:isAdmin').classList.contains('dim')).toBe(true);
    await tearDown();
  });

  it('selects on click without opening', async () => {
    const { appHost, app, tearDown } = await render({ expanded: true, view: 'graph' });
    vertex(appHost, 'b:binding-1').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    await settle();
    expect(vertex(appHost, 'b:binding-1').getAttribute('aria-current')).toBe('true');
    expect(app.inspector.expandedSections.template).toBe(false);
    await tearDown();
  });

  for (const [how, open] of [
    ['double click', (el: Element) => { el.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); return settle(); }],
    ['Alt+Enter', (el: Element) => key(el, 'Enter', { altKey: true })],
  ] as const) {
    it(`opens a binding vertex in the Template section on ${how}`, async () => {
      const { appHost, app, tearDown } = await render({ expanded: true, view: 'graph' });
      await open(vertex(appHost, 'b:binding-1'));
      expect(app.inspector.expandedSections.template).toBe(true);
      expect(document.activeElement).toBe(appHost.querySelector('[data-binding-id="binding-1"]'));
      await tearDown();
    });
  }

  it('opens a key vertex by focusing its row in the list without storing the list view', async () => {
    const { appHost, tearDown } = await render({ expanded: true, view: 'graph' });
    await key(vertex(appHost, 'n:name'), 'Enter', { altKey: true });
    await settle();
    expect(graph(appHost)).toBeNull();
    expect(document.activeElement).toBe(treeRow(appHost, 'name'));
    expect(localStorage.getItem('au-devtools.reactivity.view')).toBe('graph');
    await tearDown();
  });

  it('moves focus along columns and edges with the arrow keys', async () => {
    const { appHost, tearDown } = await render({ expanded: true, view: 'graph' });
    const svg = graph(appHost)!;
    vertex(appHost, 'n:name').focus();
    await key(svg, 'ArrowRight');
    expect(document.activeElement).toBe(vertex(appHost, 'n:initials'));
    await key(svg, 'ArrowRight');
    expect(document.activeElement).toBe(vertex(appHost, 'b:binding-1'));
    await key(svg, 'ArrowLeft');
    expect(document.activeElement).toBe(vertex(appHost, 'n:initials'));
    await key(svg, 'ArrowDown');
    expect(document.activeElement).toBe(vertex(appHost, 'n:isAdmin'));
    await key(svg, 'ArrowUp');
    expect(document.activeElement).toBe(vertex(appHost, 'n:initials'));
    await key(svg, 'End');
    expect(document.activeElement).toBe(vertices(appHost).at(-1));
    await key(svg, 'Home');
    expect(document.activeElement).toBe(vertices(appHost)[0]);
    expect(vertices(appHost).filter((v) => v.getAttribute('tabindex') === '0')).toEqual([vertices(appHost)[0]]);
    await tearDown();
  });

  it('keeps focus on the same vertex after a refresh', async () => {
    const host = stubDebugHost({ getReactivity: mock(async () => userCard()) });
    const { appHost, app, tearDown } = await render({ expanded: true, view: 'graph', host });
    vertex(appHost, 'n:initials').focus();
    vertex(appHost, 'n:initials').dispatchEvent(new FocusEvent('focus'));
    app.inspector.notifyPropertyChanged('aui-4');
    await new Promise((resolve) => setTimeout(resolve, REACTIVITY_DEBOUNCE_MS + 10));
    await settle();
    expect(host.getReactivity).toHaveBeenCalledTimes(2);
    // ids, not elements: a failing toBe on DOM nodes makes bun print the whole app and run out of memory
    expect(document.activeElement?.getAttribute('data-vertex')).toBe('n:initials');
    expect(vertex(appHost, 'n:initials').getAttribute('tabindex')).toBe('0');
    await tearDown();
  });

  it('does not draw more than 120 vertices and offers the list', async () => {
    const nodes = Array.from({ length: 60 }, (_, i) => ({ key: `k${i}`, label: `k${i}`, isGetter: false, reads: [], usedBy: [{ kind: 'property' as const, label: `k${i}`, bindingId: `binding-${i}` }] }));
    nodes.push({ key: 'w', label: 'w', isGetter: false, reads: [], usedBy: [] });
    const host = stubDebugHost({ getReactivity: mock().mockResolvedValue({ nodes }) });
    const { appHost, tearDown } = await render({ expanded: true, view: 'graph', host });
    expect(graph(appHost)).toBeNull();
    expect(section(appHost).querySelector('.graph-cap')!.textContent).toBe('Too many dependencies to draw (121). Use the list.');
    [...section(appHost).querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent!.trim() === 'Show list')!.click();
    await settle();
    expect(switchButton(appHost, 'List').getAttribute('aria-pressed')).toBe('true');
    expect(localStorage.getItem('au-devtools.reactivity.view')).toBe('list');
    await tearDown();
  });
});

describe('Reactivity refresh on property changes', () => {
  let view: any;
  let host: ReturnType<typeof stubDebugHost>;

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    host = stubDebugHost();
    view = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(INode, document.createElement('div')))
      .get(InspectorView);
    view.component = card();
    view.aureliaVersion = 2;
    view.expandedSections.reactivity = true;
    view.expandedSections.internals = true;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('reloads once, 150 ms after the last of a burst', () => {
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(50);
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(50);
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(149);
    expect(host.getReactivity).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(host.getReactivity.mock.calls).toEqual([['aui-4']]);
  });

  it('ignores another component, a collapsed section and a stale component', () => {
    view.notifyPropertyChanged('aui-5');
    view.expandedSections.reactivity = false;
    view.notifyPropertyChanged('aui-4');
    view.expandedSections.reactivity = true;
    view.readonly = true;
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(500);
    expect(host.getReactivity).not.toHaveBeenCalled();
  });

  it('drops a pending reload when the component changes', () => {
    view.notifyPropertyChanged('aui-4');
    view.component = card('aui-7');
    view.componentChanged();
    host.getReactivity.mockClear();
    jest.advanceTimersByTime(500);
    expect(host.getReactivity).not.toHaveBeenCalled();
  });
});

describe('DevtoolsShell forwards property changes to the inspector', () => {
  const pick = (app: any, id: string) => {
    app.selectedElement = { ...card(id) };
  };

  function shell() {
    const app = DI.createContainer().register(Registration.instance(SidebarDebugHost, stubDebugHost())).get(SidebarApp) as any;
    app.inspector = { notifyPropertyChanged: mock() };
    return app;
  }

  it('forwards a property-changed push for the selected component', () => {
    const app = shell();
    pick(app, 'aui-4');
    const push = (componentId: string) => ({ kind: 'property-changed', seq: 1, t: 0, payload: { componentId, propertyName: 'name', propertyType: 'bindable', oldValue: 'a', newValue: 'b', timestamp: 0 } });
    app.onHookEvents([push('aui-4')]);
    app.onHookEvents([push('aui-9')]);
    expect(app.inspector.notifyPropertyChanged.mock.calls).toEqual([['aui-4']]);
  });

  it('forwards a polled change for the selected component', () => {
    const app = shell();
    pick(app, 'aui-4');
    const change = { componentKey: 'aui-4', propertyName: 'name', propertyType: 'bindable', oldValue: 'a', newValue: 'b', timestamp: 1 };
    app.onPropertyChanges([change], { componentKey: 'aui-4', bindables: [], properties: [], timestamp: 1 });
    app.onPropertyChanges([{ ...change, componentKey: 'aui-9' }], { componentKey: 'aui-9', bindables: [], properties: [], timestamp: 1 });
    expect(app.inspector.notifyPropertyChanged.mock.calls).toEqual([['aui-4']]);
  });
});
