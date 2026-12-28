import { describe, it, expect, beforeEach, afterEach, mock, jest } from 'bun:test';
import './setup';
import { DI, INode, IPlatform, PLATFORM, Registration } from 'aurelia';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import type { DataFlowChain, DataFlowSnapshot, IControllerInfo } from '@/shared/types';
import { InspectorView, REACTIVITY_DEBOUNCE_MS } from '@/sidebar/components/inspector-view';
import { StateNotice } from '@/sidebar/components/state-notice';
import { PropertyList } from '@/sidebar/components/property-list';
import { TreeView } from '@/sidebar/components/tree-view';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import { SidebarApp } from '@/sidebar/sidebar-app';
import { Announcer, IAnnouncer } from '@/sidebar/announcer';
import { defineElement, readSharedStyles } from './helpers';

const counterFlow = (): DataFlowSnapshot => ({
  chains: [
    {
      property: 'value',
      bindable: true,
      mode: 'twoWay',
      expression: 'counter',
      from: [{ componentId: 'aui-1', componentName: 'app', property: 'counter', expression: 'counter', mode: 'twoWay', binding: 'value.two-way="counter"', listeners: [] }],
      reacts: [
        { kind: 'changed', label: 'valueChanged()', member: 'valueChanged' },
        { kind: 'watch', label: '@watch logValue()', member: 'logValue' },
        { kind: 'getter', label: 'get doubled', member: 'doubled' },
      ],
      to: [
        { componentId: 'aui-9', componentName: 'counter-badge', property: 'count', expression: 'value', mode: 'toView', listeners: ['countChanged()'] },
        { componentId: null, componentName: 'input', property: 'value', expression: 'value', mode: 'twoWay', listeners: [] },
      ],
    },
    { property: 'label', bindable: true, mode: null, expression: null, from: [], reacts: [], to: [{ componentId: null, componentName: 'span', property: 'text', expression: 'label', mode: 'toView', listeners: [] }] },
    { property: 'note', bindable: false, mode: null, expression: null, from: [], reacts: [], to: [] },
  ],
});

const appFlow = (): DataFlowSnapshot => ({
  chains: Array.from({ length: 9 }, (_, i): DataFlowChain => ({ property: i === 4 ? 'counter' : `p${i}`, bindable: false, mode: null, expression: null, from: [], reacts: [], to: [] })),
});

function stubDebugHost(overrides: Partial<Record<string, any>> = {}) {
  return {
    revealInElements: mock(),
    highlight: mock().mockResolvedValue(true),
    openInSources: mock().mockResolvedValue(true),
    viteBase: mock().mockResolvedValue(null),
    openMemberSource: mock().mockResolvedValue(true),
    getExpandedValue: mock().mockResolvedValue(null),
    getLifecycleHooks: mock().mockResolvedValue(null),
    getComputedProperties: mock().mockResolvedValue([{ name: 'doubled', hasGetter: true, hasSetter: false }]),
    getEnhancedDISnapshot: mock().mockResolvedValue({ version: 2, dependencies: [{ name: 'A' }], availableServices: [] }),
    getRouteInfo: mock().mockResolvedValue(null),
    getSlotInfo: mock().mockResolvedValue(null),
    getScopeChain: mock().mockResolvedValue(null),
    getDefinition: mock().mockResolvedValue(null),
    getTemplateSnapshot: mock().mockResolvedValue(null),
    getErrors: mock().mockResolvedValue([]),
    getPendingActivation: mock().mockResolvedValue(false),
    getPlugins: mock().mockResolvedValue([]),
    getPluginSections: mock().mockResolvedValue([]),
    runPluginAction: mock().mockResolvedValue({ ok: true }),
    getDataFlow: mock((id: string) => Promise.resolve(id === 'aui-1' ? appFlow() : counterFlow())),
    evaluateExpression: mock().mockResolvedValue({ success: true, value: 1, type: 'number' }),
    logToConsole: mock().mockResolvedValue({ ok: true, found: true }),
    ...overrides,
  };
}

const card = (id = 'aui-4', name = 'counter'): IControllerInfo => ({ name, key: name, instanceId: id, aliases: [], bindables: [], properties: [] });

const elements = Promise.all([
  defineElement('inspector-view', InspectorView, 'src/sidebar/components/inspector-view.html'),
  defineElement('state-notice', StateNotice, 'src/sidebar/components/state-notice.html'),
  defineElement('property-list', PropertyList, 'src/sidebar/components/property-list.html'),
  defineElement('tree-view', TreeView, 'src/sidebar/components/tree-view.html'),
]);
const settle = async () => {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await tasksSettled();
  }
};

async function render(options: { component?: Partial<IControllerInfo>; host?: ReturnType<typeof stubDebugHost>; expanded?: boolean; version?: number; readonly?: boolean; panel?: boolean; showGraph?: (property: string) => void } = {}) {
  localStorage.clear();
  localStorage.setItem('au-devtools.sections', JSON.stringify({ internals: false, reactivity: options.expanded ?? false }));
  const host = options.host ?? stubDebugHost();
  const announcer = new Announcer();
  const App = class {
    component: IControllerInfo | null = { ...card(), ...options.component };
    version = options.version ?? 2;
    readonly = options.readonly ?? false;
    inspector!: InspectorView;
    graphOpen = false;
    showGraph = options.showGraph ?? null;
    select = options.panel
      ? (id: string) => {
          this.component = card(id, id === 'aui-1' ? 'app' : 'counter-badge');
          return true;
        }
      : null;
  };
  const fixture = createFixture(
    '<inspector-view component.ref="inspector" component.bind="component" aurelia-version.bind="version" readonly.bind="readonly" select-component.bind="select" show-graph.bind="showGraph" graph-open.bind="graphOpen"></inspector-view>',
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
const row = (root: Element, property: string) => section(root).querySelector<HTMLElement>(`[data-flow-property="${property}"]`)!;
const head = (root: Element, property: string) => row(root, property).querySelector<HTMLButtonElement>('.flow-head')!;
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
const group = (root: Element, property: string, name: string) =>
  [...row(root, property).querySelectorAll('.flow-group')].find((g) => text(g.querySelector('dt')) === name) ?? null;
const lines = (g: Element | null) => [...(g?.querySelectorAll('.flow-hop, li.flow-more, dd.flow-none, dd.flow-reason') ?? [])].map(text);
/** The row's own reasons, above the groups */
const ownReasons = (root: Element, property: string) => [...row(root, property).querySelectorAll('.flow-groups > .flow-reason')].map(text);
/** The steps with one "> " per nesting level of the list structure */
const tree = (g: Element | null) =>
  [...(g?.querySelectorAll('.flow-hop, li.flow-more') ?? [])].map((el) => {
    let level = 0;
    for (let ul = el.closest('ul.flow-steps')?.parentElement?.closest('ul.flow-steps'); ul; ul = ul.parentElement?.closest('ul.flow-steps')) level++;
    return '> '.repeat(level) + text(el);
  });

describe('Reactivity section (rendered)', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('sits right after Updates with its title and loads only when expanded', async () => {
    const { appHost, host, stop } = await render();
    const order = [...appHost.querySelectorAll('[data-section]')].map((h) => h.getAttribute('data-section'));
    expect(order.indexOf('reactivity')).toBe(order.indexOf('updates') + 1);
    expect(header(appHost).getAttribute('title')).toBe('Where each value comes from and what it updates, as of the last change');
    expect(host.getDataFlow).not.toHaveBeenCalled();
    header(appHost).click();
    await settle();
    expect(host.getDataFlow.mock.calls).toEqual([['aui-4']]);
    expect(text(header(appHost).querySelector('.section-count'))).toBe('3');
    await stop(true);
  });

  it('one header button expands or collapses every row', async () => {
    const { appHost, stop } = await render({ expanded: true });
    const all = () => appHost.querySelector<HTMLButtonElement>('.reactivity .tree-expand')!;
    const open = () => [...appHost.querySelectorAll('.flow-head')].map((h) => h.getAttribute('aria-expanded'));
    if (all().title === 'Expand all') { all().click(); await settle(); }
    expect(all().title).toBe('Collapse all');
    all().click();
    await settle();
    expect(open()).toEqual(['false', 'false', 'false']);
    expect(all().getAttribute('aria-label')).toBe('Expand all Reactivity rows');
    all().click();
    await settle();
    expect(open()).toEqual(['true', 'true', 'true']);
    await stop(true);
  });

  describe('Show graph', () => {
    const buttons = (root: Element) => [...root.querySelectorAll<HTMLButtonElement>('[data-icon="branch"]')];

    it('stands in the open section header and on the line of each row, open or not, and only with the callback of the panel', async () => {
      const shown: string[] = [];
      const { appHost, stop } = await render({ expanded: true, showGraph: (property) => shown.push(property) });
      expect(buttons(appHost).map((button) => button.getAttribute('aria-label') ?? text(button))).toEqual(['Show graph', 'Show graph of value', 'Show graph of label', 'Show graph of note']);
      buttons(appHost).slice(0, 2).forEach((button) => button.click());
      expect(shown).toEqual(['', 'value']);
      head(appHost, 'value').click();
      await settle();
      expect(buttons(appHost)).toHaveLength(4);
      expect(buttons(appHost)[1].closest('.flow-line')!.contains(head(appHost, 'value'))).toBe(true);
      header(appHost).click();
      await settle();
      expect(buttons(appHost)).toHaveLength(0);
      await stop(true);

      const pane = await render({ expanded: true });
      expect(buttons(pane.appHost)).toHaveLength(0);
      await pane.stop(true);
    });

    it('loads and refreshes a collapsed section only while the graph is open, and opens it for Show row', async () => {
      const { appHost, app, host, stop } = await render({ showGraph: () => {} });
      expect(host.getDataFlow).not.toHaveBeenCalled();
      app.graphOpen = true;
      await settle();
      expect(host.getDataFlow).toHaveBeenCalledTimes(1);
      app.inspector.notifyPropertyChanged('aui-4');
      await new Promise((resolve) => setTimeout(resolve, REACTIVITY_DEBOUNCE_MS + 20));
      expect(host.getDataFlow).toHaveBeenCalledTimes(2);
      app.graphOpen = false;
      await settle();
      app.inspector.notifyPropertyChanged('aui-4');
      await new Promise((resolve) => setTimeout(resolve, REACTIVITY_DEBOUNCE_MS + 20));
      expect(host.getDataFlow).toHaveBeenCalledTimes(2);
      app.inspector.showFlowRow('label');
      await settle();
      expect(header(appHost).getAttribute('aria-expanded')).toBe('true');
      expect(document.activeElement?.closest('[data-flow-property]')?.getAttribute('data-flow-property')).toBe('label');
      await stop(true);
    });
  });

  it('shows one row per chain with its kind and the Aurelia mode name', async () => {
    const { appHost, stop } = await render({ expanded: true });
    expect([...section(appHost).querySelectorAll('.flow-name')].map(text)).toEqual(['value', 'label', 'note']);
    expect(section(appHost).querySelector('.flow-list')!.getAttribute('aria-label')).toBe('Data flow');
    const value = head(appHost, 'value');
    expect(text(value.querySelector('.flow-kind'))).toBe('bindable');
    const mode = value.querySelector('.binding-mode')!;
    expect(text(mode)).toBe('twoWay');
    expect(mode.getAttribute('title')).toBe('twoWay: parent ⇄ component');
    expect(text(head(appHost, 'note').querySelector('.flow-kind'))).toBe('property');
    expect(head(appHost, 'label').querySelector('.binding-mode')).toBeNull();
    await stop(true);
  });

  it('shows Comes from, Reacts here and Goes to in this order', async () => {
    const { appHost, stop } = await render({ expanded: true });
    expect([...row(appHost, 'value').querySelectorAll('dt')].map(text)).toEqual(['Comes from', 'Reacts here', 'Goes to']);
    expect(lines(group(appHost, 'value', 'Comes from'))).toEqual(['app.counter value.two-way="counter"', '<input> value']);
    expect([...group(appHost, 'value', 'Reacts here')!.querySelectorAll('button')].map(text)).toEqual(['valueChanged()', '@watch logValue()', 'get doubled']);
    expect(lines(group(appHost, 'value', 'Goes to'))).toEqual(['counter-badge.count toView reacts: countChanged()', '<input> value']);
    const element = group(appHost, 'value', 'Goes to')!.querySelectorAll('.flow-hop')[1];
    expect(element.querySelector('.binding-mode')).toBeNull();
    expect(element.getAttribute('title')).toBe('The value of this element follows the property, and a change there sets the property.\ntwoWay: parent ⇄ element');
    expect(lines(group(appHost, 'label', 'Comes from'))).toEqual(['not bound (default value or a plain attribute)']);
    expect(lines(group(appHost, 'label', 'Goes to'))).toEqual(['<span> text toView']);
    expect(group(appHost, 'note', 'Comes from')).toBeNull();
    expect(group(appHost, 'note', 'Reacts here')).toBeNull();
    expect(text(row(appHost, 'note'))).not.toContain('reacts: none');
    expect(group(appHost, 'note', 'Goes to')).toBeNull();
    await stop(true);
  });

  it('starts more than 8 rows collapsed with only name, kind and mode, and keeps a row state across refreshes', async () => {
    const many: DataFlowSnapshot = { chains: [...counterFlow().chains, ...appFlow().chains] };
    const { appHost, app, host, stop } = await render({ expanded: true, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue(many) }) });
    expect(head(appHost, 'value').getAttribute('aria-expanded')).toBe('false');
    expect(text(head(appHost, 'value'))).toBe('value bindable twoWay');
    head(appHost, 'value').click();
    await settle();
    expect(head(appHost, 'value').getAttribute('aria-expanded')).toBe('true');
    await app.inspector.retry('reactivity');
    await settle();
    expect(host.getDataFlow).toHaveBeenCalledTimes(2);
    expect(head(appHost, 'value').getAttribute('aria-expanded')).toBe('true');
    expect(head(appHost, 'label').getAttribute('aria-expanded')).toBe('false');
    await stop(true);
  });

  it('shows the empty text, an error notice with Retry, and does not load for a stale component', async () => {
    const empty = await render({ expanded: true, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue({ chains: [] }) }) });
    expect(text(section(empty.appHost).querySelector('.empty'))).toBe('This component has no bound or observed properties.');
    expect(header(empty.appHost).querySelector('.section-count')).toBeNull();
    await empty.stop(true);

    const host = stubDebugHost({ getDataFlow: mock().mockResolvedValue({ error: 'boom' }) });
    const failed = await render({ expanded: true, host });
    const notice = section(failed.appHost).querySelector('.notice')!;
    expect(notice.getAttribute('role')).toBe('alert');
    host.getDataFlow.mockResolvedValue(counterFlow());
    notice.querySelector<HTMLButtonElement>('button[aria-label="Retry Reactivity"]')!.click();
    await settle();
    expect(row(failed.appHost, 'value')).not.toBeNull();
    await failed.stop(true);

    const stale = await render({ readonly: true });
    header(stale.appHost).click();
    await settle();
    expect(stale.host.getDataFlow).not.toHaveBeenCalled();
    await stale.stop(true);
  });

  describe('unobserved state without rows', () => {
    const field = (name: string, extra: object = {}) => ({ name, value: 'standard', type: 'string', observe: 'none', ...extra }) as IControllerInfo['properties'][number];
    const renderFields = (properties: IControllerInfo['properties'], options: { version?: number; name?: string } = {}) =>
      render({
        expanded: true,
        version: options.version,
        component: { name: options.name ?? 'delivery-picker', properties },
        host: stubDebugHost({ getDataFlow: mock().mockResolvedValue({ chains: [] }) }),
      });
    const lines = (root: Element) => [...section(root).querySelectorAll('.unobserved li')].map((el) => text(el));
    const METHODS = 'Reads inside a method called from the template are not observed.';
    const EMPTY = 'This component has no bound or observed properties.';

    it('names a field only a method reads, with the fix, and shows no count', async () => {
      const { appHost, stop } = await renderFields([field('method')]);
      expect(lines(appHost)).toEqual(['method: not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it.']);
      expect([...section(appHost).querySelectorAll('.empty')].map((el) => text(el))).toEqual([METHODS]);
      expect(header(appHost).querySelector('.section-count') === null).toBe(true);
      await stop(true);
    });

    it('names the fix of Aurelia 1', async () => {
      const { appHost, stop } = await renderFields([field('method')], { version: 1 });
      expect(lines(appHost)).toEqual(['method: not observed. Changing it does not update the view. Bind it directly or make it @observable (or use BindingEngine.propertyObserver).']);
      await stop(true);
    });

    it('lists five names, then how many more', async () => {
      const { appHost, stop } = await renderFields(Array.from({ length: 8 }, (_, i) => field(`f${i}`)));
      expect(lines(appHost).map((line) => line.split(':')[0])).toEqual(['f0', 'f1', 'f2', 'f3', 'f4', 'and 3 more']);
      await stop(true);
    });

    it('leaves out services, functions, nodes, class instances and observed fields', async () => {
      const { appHost, app, stop } = await renderFields([
        field('config', { type: 'object', value: '{…}' }),
        field('save', { type: 'function' }),
        field('el', { type: 'node' }),
        field('cache', { type: 'object', value: 'LruCache {…}' }),
        field('step', { observe: 'unread' }),
        field('count', { observe: undefined }),
      ]);
      app.inspector.injectedServices = [{ field: 'config' }] as any;
      await settle();
      expect(lines(appHost)).toEqual([]);
      expect(text(section(appHost).querySelector('.empty'))).toBe(EMPTY);
      expect(header(appHost).querySelector('.section-count')).toBeNull();
      await stop(true);
    });

    it('gives no advice for the fields of a built-in template controller', async () => {
      const { appHost, stop } = await renderFields([field('elseFactory')], { name: 'else' });
      expect(lines(appHost)).toEqual([]);
      await stop(true);
    });
  });

  describe('the line of unobserved names below the rows', () => {
    const field = (name: string, extra: object = {}) => ({ name, value: 'x', type: 'string', observe: 'none', ...extra }) as IControllerInfo['properties'][number];
    const line = (root: Element) => section(root).querySelector('.unobserved-names');
    const names = (root: Element) => [...(line(root)?.querySelectorAll('button') ?? [])];
    const NONE = 'not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it.';

    it('lists every name, and a pressed one shows its sentence, which takes the focus', async () => {
      const properties = [field('value', { observe: undefined }), ...['memo', 'stressOn', 'c', 'd', 'e', 'f'].map((name) => field(name))];
      const { appHost, stop } = await render({ expanded: true, component: { properties } });
      expect(text(line(appHost))).toBe('Not observed: memo, stressOn, c, d, e, f');
      expect(names(appHost)[0].getAttribute('title')).toStartWith('Not observed: changing memo does not update the view. Bind it directly, make it @observable');
      expect(section(appHost).querySelectorAll('.unobserved li')).toHaveLength(0);
      expect(text(header(appHost).querySelector('.section-count'))).toBe('3');
      for (const [i, name] of ['memo', 'stressOn'].entries()) {
        names(appHost)[i].click();
        await settle();
        expect([...section(appHost).querySelectorAll('.unobserved li')].map(text)).toEqual([`${name}: ${NONE}`]);
        expect(document.activeElement?.getAttribute('data-explains')).toBe(name);
      }
      await stop(true);
    });

    it('goes to the row of a name that has one instead of saying it twice', async () => {
      const flow = counterFlow();
      flow.chains[2].observe = 'none';
      const { appHost, stop } = await render({ expanded: true, component: { properties: [field('note')] }, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue(flow) }) });
      names(appHost)[0].click();
      await settle();
      expect(section(appHost).querySelectorAll('.unobserved li')).toHaveLength(0);
      expect(document.activeElement === head(appHost, 'note')).toBe(true);
      await stop(true);
    });

    it('gives the advice of Aurelia 1', async () => {
      const { appHost, stop } = await render({ expanded: true, version: 1, component: { properties: [field('memo')] } });
      expect(names(appHost)[0].getAttribute('title')).toContain('BindingEngine.propertyObserver');
      await stop(true);
    });

    it('is not there without such fields: observed, unread, code, or written only by the view', async () => {
      const flow = counterFlow();
      flow.chains.push({ property: 'parity', bindable: false, observe: 'none', mode: null, expression: null, from: [], reacts: [], to: [{ componentId: 'aui-9', componentName: 'counter-badge', property: 'parity', expression: 'parity', mode: 'fromView', listeners: [] }] });
      const properties = [field('value', { observe: undefined }), field('step', { observe: 'unread' }), field('save', { type: 'function' }), field('el', { type: 'node' }), field('cache', { type: 'object', value: 'LruCache {…}' }), field('config', { type: 'object', value: '{…}' }), field('parity')];
      const { appHost, app, stop } = await render({ expanded: true, component: { properties }, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue(flow) }) });
      app.inspector.injectedServices = [{ field: 'config' }] as any;
      await settle();
      expect(section(appHost).querySelectorAll('.flow-row')).toHaveLength(4);
      expect(section(appHost).querySelectorAll('.unobserved-names')).toHaveLength(0);
      await stop(true);
    });

    it('is not there on a component without rows, which lists its sentences', async () => {
      const { appHost, stop } = await render({ expanded: true, component: { properties: [field('memo')] }, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue({ chains: [] }) }) });
      expect(section(appHost).querySelectorAll('.unobserved-names')).toHaveLength(0);
      expect(section(appHost).querySelectorAll('.unobserved li')).toHaveLength(1);
      await stop(true);
    });
  });

  describe('the way from a dotted name', () => {
    const field = (name: string, observe: string | null = 'none', extra: object = {}) => ({ name, value: 'x', type: 'string', observe: observe ?? undefined, ...extra }) as IControllerInfo['properties'][number];
    const dotted = (root: Element, name: string) => [...root.querySelectorAll<HTMLButtonElement>('button.property-name')].find((button) => text(button) === name)!;
    const NONE = 'not observed. Changing it does not update the view. Bind it directly, make it @observable, or @watch it.';
    const explained = (root: Element) => [...section(root).querySelectorAll('.unobserved li')].map(text);
    const empty = () => stubDebugHost({ getDataFlow: mock().mockResolvedValue({ chains: [] }) });
    const count = (root: Element) => section(root).querySelector('.section-count') && text(section(root).querySelector('.section-count'));

    it('opens the section below its rows at the sentence for the name, which takes the focus', async () => {
      const { appHost, app, announcer, stop } = await render({ component: { properties: [field('value', null), field('memo'), field('step', 'unread')] } });
      const said: string[] = [];
      announcer.announce = (message: string) => void said.push(message);
      expect(count(appHost)).toBeNull();
      dotted(appHost, 'memo').click();
      await settle();
      expect(header(appHost).getAttribute('aria-expanded')).toBe('true');
      expect(section(appHost).querySelectorAll('.flow-row')).toHaveLength(3);
      expect(explained(appHost)).toEqual([`memo: ${NONE}`]);
      expect(text(document.activeElement)).toBe(`memo: ${NONE}`);
      expect(said).toEqual(['Showing memo of counter']);
      expect(text(section(appHost).querySelector('.unobserved + .empty'))).toBe('Reads inside a method called from the template are not observed.');

      dotted(appHost, 'step').click();
      await settle();
      expect(explained(appHost)).toEqual(["step: not read by this component's view. Changing it runs its change callback, if it has one, but updates nothing here."]);
      expect(section(appHost).querySelectorAll('.unobserved + .empty')).toHaveLength(0);
      expect(document.activeElement?.getAttribute('data-explains')).toBe('step');

      app.component = card('aui-9', 'other');
      await settle();
      expect(explained(appHost)).toEqual([]);
      await stop(true);
    });

    it('goes to the row of the name when that row gives the reason', async () => {
      const flow = counterFlow();
      flow.chains[2].observe = 'dirty';
      const host = stubDebugHost({ getDataFlow: mock().mockResolvedValue(flow), getComputedProperties: mock().mockResolvedValue([{ name: 'note', type: 'number', value: 1, hasGetter: true, hasSetter: false, observe: 'dirty' }]) });
      const { appHost, stop } = await render({ host });
      dotted(appHost, 'note').click();
      await settle();
      expect(explained(appHost)).toEqual([]);
      expect(document.activeElement === head(appHost, 'note')).toBe(true);
      expect(ownReasons(appHost, 'note')[0]).toStartWith('Dirty-checked:');
      await stop(true);
    });

    it('shows the eighth of eight names as well, and counts the rest', async () => {
      const { appHost, stop } = await render({ host: empty(), component: { properties: Array.from({ length: 8 }, (_, i) => field(`f${i}`)) } });
      dotted(appHost, 'f7').click();
      await settle();
      expect(explained(appHost).map((line) => line.split(':')[0])).toEqual(['f0', 'f1', 'f2', 'f3', 'f4', 'f7', 'and 2 more']);
      expect(document.activeElement?.getAttribute('data-explains')).toBe('f7');
      await stop(true);
    });

    it('names the custom attribute of a name, not the row of the component with that name', async () => {
      const { appHost, app, stop } = await render();
      app.inspector.attributes = [{ ...card('aui-20', 'tooltip'), bindables: [field('value', 'unread')] }];
      await settle();
      dotted(appHost, 'value').click();
      await settle();
      expect(document.activeElement?.getAttribute('data-explains')).toBe('tooltip.value');
      expect(explained(appHost)[0]).toStartWith("tooltip.value: not read by this component's view.");
      await stop(true);
    });

    it('explains a name when the data flow cannot be read, when the component is gone and while a filter hides the section', async () => {
      const failed = await render({ host: stubDebugHost({ getDataFlow: mock().mockResolvedValue({ error: 'boom' }) }), component: { properties: [field('memo'), field('seen', null)] } });
      failed.app.inspector.propertyFilter = 'memo';
      await settle();
      dotted(failed.appHost, 'memo').click();
      await settle();
      expect(failed.app.inspector.propertyFilter).toBe('');
      expect(document.activeElement?.getAttribute('data-explains')).toBe('memo');
      await failed.stop(true);

      const gone = await render({ readonly: true, component: { properties: [field('memo')] } });
      dotted(gone.appHost, 'memo').click();
      await settle();
      expect(gone.host.getDataFlow).not.toHaveBeenCalled();
      expect(document.activeElement?.getAttribute('data-explains')).toBe('memo');
      await gone.stop(true);
    });

    it('marks the closed header only when nothing is observed, and shows no count once open', async () => {
      const picker = await render({ host: empty(), component: { name: 'delivery-picker', properties: [field('method'), field('label', 'none', { type: 'function' })] } });
      expect(header(picker.appHost).getAttribute('aria-expanded')).toBe('false');
      expect(count(picker.appHost)).toBe('1 not observed');
      header(picker.appHost).click();
      await settle();
      expect(count(picker.appHost)).toBeNull();
      await picker.stop(true);

      const healthy = await render({ host: empty(), component: { properties: [field('value', null), field('note'), field('memo')] } });
      expect(healthy.host.getDataFlow).not.toHaveBeenCalled();
      expect(count(healthy.appHost)).toBeNull();
      await healthy.stop(true);
    });

    it('leaves the mark out when the data flow knows a binding the rows do not show, and when it cannot be read', async () => {
      const flow: DataFlowSnapshot = { chains: [{ property: 'title', bindable: false, mode: null, expression: null, from: [], reacts: [], to: [], observe: 'none' }] };
      for (const answer of [flow, { error: 'boom' }]) {
        const { appHost, stop } = await render({ host: stubDebugHost({ getDataFlow: mock().mockResolvedValue(answer) }), component: { properties: [field('title')] } });
        expect(count(appHost)).toBeNull();
        expect(section(appHost).querySelectorAll('.notice')).toHaveLength(0);
        await stop(true);
      }
    });
  });

  it('marks a row whose property is not observed or polled, with the reason as title and description', async () => {
    const flow = counterFlow();
    flow.chains[2].observe = 'none';
    flow.chains[1].observe = 'dirty';
    flow.chains.push({ property: 'shown', bindable: false, getter: true, reads: [], observe: 'none', mode: null, expression: null, from: [], reacts: [], to: [] });
    flow.chains.push({ property: 'state', bindable: false, getter: true, reads: [], observe: 'dirty', mode: null, expression: null, from: [], reacts: [], to: [] });
    const host = stubDebugHost({ getDataFlow: mock().mockResolvedValue({ ...flow, v1Note: true }) });
    const { appHost, stop } = await render({ expanded: true, version: 1, host });
    const name = (property: string) => head(appHost, property).querySelector('.flow-name')!;
    expect(name('note').classList.contains('not-observed')).toBe(true);
    expect(name('note').getAttribute('title')).toBe('Not observed: changing note does not update the view. Bind it directly or make it @observable (or use BindingEngine.propertyObserver). Reads inside a method called from the template are not observed.');
    expect(name('shown').classList.contains('not-observed')).toBe(false);
    expect(head(appHost, 'shown').hasAttribute('aria-description')).toBe(false);
    expect(name('state').getAttribute('title')).toStartWith('Dirty-checked: Aurelia re-reads state every 120 ms.');
    expect(head(appHost, 'note').getAttribute('aria-description')).toBe(name('note').getAttribute('title'));
    expect(name('label').getAttribute('title')).toStartWith('Dirty-checked: Aurelia re-reads label every 120 ms.');
    expect(name('value').classList.contains('not-observed')).toBe(false);
    expect(name('value').hasAttribute('title')).toBe(false);
    expect(head(appHost, 'value').hasAttribute('aria-description')).toBe(false);
    await stop(true);
  });

  it('lists a fromView hop under Comes from and says the view writes a fromView-only property', async () => {
    const flow = counterFlow();
    flow.chains.push(
      {
        property: 'parity',
        bindable: false,
        observe: 'none',
        mode: null,
        expression: null,
        from: [],
        reacts: [],
        to: [{ componentId: 'aui-9', componentName: 'counter-badge', property: 'parity', expression: 'parity', mode: 'fromView', listeners: ['parityChanged()'] }],
      },
      {
        property: 'mixed',
        bindable: false,
        observe: 'none',
        mode: null,
        expression: null,
        from: [],
        reacts: [],
        to: [
          { componentId: 'aui-9', componentName: 'counter-badge', property: 'mixed', expression: 'mixed', mode: 'fromView', listeners: [] },
          { componentId: null, componentName: 'span', property: 'text', expression: 'mixed', mode: 'toView', listeners: [] },
        ],
      },
    );
    const host = stubDebugHost({ getDataFlow: mock((id: string) => Promise.resolve(id === 'aui-1' ? appFlow() : flow)) });
    const { appHost, app, stop } = await render({ expanded: true, host });
    expect([...row(appHost, 'parity').querySelectorAll('dt')].map(text)).toEqual(['Comes from']);
    expect(lines(group(appHost, 'parity', 'Comes from'))).toEqual(['counter-badge.parity fromView']);
    expect(ownReasons(appHost, 'parity')).toEqual(['Written by the view (fromView); changing it in code updates nothing.']);
    const hop = group(appHost, 'parity', 'Comes from')!.querySelector('.flow-hop')!;
    expect(hop.querySelector('.binding-mode')!.getAttribute('title')).toBe('fromView: component → parent');
    expect(hop.querySelector('.flow-link')).not.toBeNull();
    const name = head(appHost, 'parity').querySelector('.flow-name')!;
    expect(name.classList.contains('not-observed')).toBe(false);
    expect(name.getAttribute('title')).toBe('Written by the view (fromView); changing it in code updates nothing.');
    expect(lines(group(appHost, 'mixed', 'Comes from'))).toEqual(['counter-badge.mixed fromView']);
    expect(ownReasons(appHost, 'mixed')).toEqual(['Not observed: changing mixed does not update the view.']);
    expect(lines(group(appHost, 'mixed', 'Goes to'))).toEqual(['<span> text toView']);
    expect(head(appHost, 'mixed').querySelector('.flow-name')!.getAttribute('title')).toStartWith('Not observed: changing mixed');
    expect(head(appHost, 'mixed').querySelector('.flow-name')!.classList.contains('not-observed')).toBe(true);
    expect(app.inspector.fromViewFields).toEqual(['parity']);
    await stop(true);
  });

  it('keeps a fromView hop inside a template controller view under Goes to', async () => {
    const flow: DataFlowSnapshot = {
      chains: [
        {
          property: 'parity',
          bindable: false,
          mode: null,
          expression: null,
          from: [],
          reacts: [],
          to: [
            { componentId: null, componentName: 'if', property: '', expression: 'parity', mode: 'toView', listeners: [], controller: true },
            { componentId: 'aui-9', componentName: 'counter-badge', property: 'parity', expression: 'parity', mode: 'fromView', listeners: [], depth: 1 },
          ],
        },
      ],
    };
    const { appHost, stop } = await render({ expanded: true, host: stubDebugHost({ getDataFlow: mock((id: string) => Promise.resolve(id === 'aui-1' ? appFlow() : flow)) }) });
    expect(group(appHost, 'parity', 'Comes from')).toBeNull();
    expect(lines(group(appHost, 'parity', 'Goes to'))).toEqual(['if · parity toView', 'counter-badge.parity fromView']);
    await stop(true);
  });

  it('loads on Aurelia 1 and states what needs Aurelia 2', async () => {
    const host = stubDebugHost({ getDataFlow: mock().mockResolvedValue({ ...counterFlow(), v1Note: true }) });
    const { appHost, stop } = await render({ expanded: true, version: 1, host });
    expect(host.getDataFlow).toHaveBeenCalledTimes(1);
    expect(text(section(appHost).querySelector('.flow-note'))).toBe('@watch and getter dependencies need Aurelia 2.');
    await stop(true);
  });

  it('selects the component of a hop and focuses its row for the property', async () => {
    const { appHost, app, announcer, stop } = await render({ expanded: true, panel: true });
    const hop = group(appHost, 'value', 'Comes from')!.querySelector<HTMLButtonElement>('button.flow-link')!;
    expect(text(hop)).toBe('app.counter');
    hop.click();
    await settle();
    expect(app.component?.instanceId).toBe('aui-1');
    expect(head(appHost, 'counter').getAttribute('aria-expanded')).toBe('true');
    expect(head(appHost, 'p0').getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement === head(appHost, 'counter')).toBe(true);
    expect(announcer.message).toBe('Showing counter of app');
    await stop(true);
  });

  it('shows the item note after the mode, a literal repeat as plain text, and selects the owner of a repeat hop', async () => {
    const repeatFlow = (): DataFlowSnapshot => ({
      chains: [
        {
          property: 'value',
          bindable: true,
          mode: null,
          expression: 'user.name',
          from: [
            { componentId: 'aui-1', componentName: 'app', property: '', expression: 'user.name', mode: 'toView', binding: 'value.bind="user.name"', listeners: [] },
            { componentId: 'aui-1', componentName: 'app', property: 'counter', expression: 'counter', mode: 'toView', binding: 'repeat.for="user of counter"', note: 'item 2 of 4', listeners: [] },
            { componentId: null, componentName: 'repeat', property: '', expression: '5', mode: 'toView', binding: 'repeat.for="i of 5"', note: 'item 3 of 5', listeners: [] },
            { componentId: null, componentName: '', property: '', expression: 'row.label', mode: 'toView', binding: 'label.bind="row.label"', listeners: [] },
          ],
          reacts: [],
          to: [],
        },
      ],
    });
    const host = stubDebugHost({ getDataFlow: mock((id: string) => Promise.resolve(id === 'aui-1' ? appFlow() : repeatFlow())) });
    const { appHost, app, stop } = await render({ expanded: true, panel: true, host });
    const comesFrom = group(appHost, 'value', 'Comes from')!;
    expect(lines(comesFrom)).toEqual([
      'app.user.name value.bind="user.name" toView',
      'app.counter repeat.for="user of counter" toView item 2 of 4',
      'repeat · 5 repeat.for="i of 5" toView item 3 of 5',
      'row.label label.bind="row.label" toView',
    ]);
    const note = comesFrom.querySelectorAll('.flow-hop')[1].querySelector('.flow-note-item')!;
    expect(note.previousElementSibling!.classList.contains('binding-mode')).toBe(true);
    expect(comesFrom.querySelectorAll('.flow-hop')[2].querySelector('button')).toBeNull();
    comesFrom.querySelectorAll<HTMLButtonElement>('button.flow-link')[1].click();
    await settle();
    expect(app.component?.instanceId).toBe('aui-1');
    expect(document.activeElement === head(appHost, 'counter')).toBe(true);
    await stop(true);
  });

  it('shows a source read through a repeat as one button that names the repeat, and selects the owner with its list focused', async () => {
    const hop = { componentId: 'aui-1', componentName: 'app', mode: 'toView' as const, listeners: [] };
    const flow: DataFlowSnapshot = {
      chains: [
        {
          property: 'value', bindable: true, mode: 'toView', expression: 'user.email', reacts: [], to: [],
          from: [
            { ...hop, property: '', expression: 'user.email', binding: 'value.bind="user.email"' },
            { ...hop, property: 'counter', expression: 'counter', binding: 'repeat.for="user of counter"', note: 'item 1 of 2', index: 0 },
          ],
        },
      ],
    };
    const host = stubDebugHost({ getDataFlow: mock((id: string) => Promise.resolve(id === 'aui-1' ? appFlow() : flow)) });
    const { appHost, app, stop } = await render({ expanded: true, panel: true, host });
    const comesFrom = group(appHost, 'value', 'Comes from')!;
    expect(lines(comesFrom)).toEqual(['app.counter[0].email value.bind="user.email"']);
    expect(comesFrom.querySelector('.flow-hop')!.getAttribute('title')).toBe('repeat.for="user of counter", item 1 of 2\ntoView: parent → component');
    const link = comesFrom.querySelector<HTMLButtonElement>('button.flow-link')!;
    expect(link.getAttribute('aria-label')).toBe('app.counter[0].email, repeat.for="user of counter", item 1 of 2');
    link.click();
    await settle();
    expect(app.component?.instanceId).toBe('aui-1');
    expect(document.activeElement === head(appHost, 'counter')).toBe(true);
    await stop(true);
  });

  it('indents view hops one step per depth under a plain controller hop and counts only the leaves', async () => {
    const viewsFlow = (): DataFlowSnapshot => ({
      chains: [
        {
          property: 'value',
          bindable: false,
          mode: null,
          expression: null,
          from: [],
          reacts: [],
          to: [
            { componentId: null, componentName: 'repeat', property: '', expression: 'team of value', mode: 'toView', listeners: [], controller: true },
            { componentId: null, componentName: 'repeat', property: '', expression: 'u of team.members', mode: 'toView', listeners: [], controller: true, depth: 1, note: 'in each of 2 items' },
            { componentId: 'aui-9', componentName: 'user-card', property: 'name', expression: 'u.name', mode: 'toView', listeners: [], depth: 2, note: 'in each of 4 items' },
            { componentId: null, componentName: '', property: '', expression: '', mode: 'toView', listeners: [], depth: 1, more: 37 },
            { componentId: null, componentName: 'span', property: 'text', expression: 'value', mode: 'toView', listeners: [] },
          ],
        },
      ],
    });
    const host = stubDebugHost({ getDataFlow: mock((id: string) => Promise.resolve(id === 'aui-1' ? appFlow() : viewsFlow())) });
    const { appHost, stop } = await render({ expanded: true, host });
    const goesTo = group(appHost, 'value', 'Goes to')!;
    expect(tree(goesTo)).toEqual([
      'repeat · team of value toView',
      '> repeat · u of team.members toView in each of 2 items',
      '> > user-card.name toView in each of 4 items',
      '> and 37 more',
      '<span> text toView',
    ]);
    const hops = [...goesTo.querySelectorAll<HTMLElement>('.flow-hop')];
    expect(hops[0].querySelector('button')).toBeNull();
    expect(hops[1].querySelector('button')).toBeNull();
    expect(hops[2].querySelector('.flow-note-item')!.previousElementSibling!.classList.contains('binding-mode')).toBe(true);
    head(appHost, 'value').click();
    await settle();
    await stop(true);
  });

  it('Same mode: a toView row has no mode label on its toView hop and keeps the mode in the title', async () => {
    const flow = (): DataFlowSnapshot => ({
      chains: [{ property: 'value', bindable: true, mode: 'toView', expression: 'v', from: [{ componentId: 'aui-1', componentName: 'app', property: 'v', expression: 'v', mode: 'toView', listeners: [] }], reacts: [], to: [] }],
    });
    const { appHost, stop } = await render({ expanded: true, host: stubDebugHost({ getDataFlow: mock((id: string) => Promise.resolve(id === 'aui-1' ? appFlow() : flow())) }) });
    const hop = group(appHost, 'value', 'Comes from')!.querySelector('.flow-hop')!;
    expect(hop.querySelector('.binding-mode')).toBeNull();
    expect(hop.getAttribute('title')).toBe('toView: parent → component');
    expect(text(head(appHost, 'value').querySelector('.binding-mode'))).toBe('toView');
    await stop(true);
  });

  it('links only component hops and keeps element targets as plain text', async () => {
    const { appHost, stop } = await render({ expanded: true });
    expect(group(appHost, 'value', 'Goes to')!.querySelectorAll('button.flow-link')).toHaveLength(1);
    await stop(true);
  });

  it('shows a getter row with reads hops that walk to the property row and back from Reacts here', async () => {
    const flow = counterFlow();
    flow.chains.push({ property: 'doubled', bindable: false, getter: true, reads: ['value', 'gone'], mode: null, expression: null, from: [], reacts: [], to: [] });
    flow.chains.push({ property: 'state', bindable: false, getter: true, reads: [], mode: null, expression: null, from: [], reacts: [], to: [] });
    const host = stubDebugHost({ getDataFlow: mock().mockResolvedValue(flow) });
    const { appHost, announcer, stop } = await render({ expanded: true, host });
    expect(text(head(appHost, 'doubled').querySelector('.flow-kind'))).toBe('getter');
    expect(tree(group(appHost, 'doubled', 'Comes from'))).toEqual(['reads gone', 'reads value', '> app.counter value.two-way="counter" twoWay', '> <input> value twoWay']);
    expect(group(appHost, 'doubled', 'Comes from')!.querySelectorAll('button')).toHaveLength(2);
    expect(group(appHost, 'state', 'Comes from')).toBeNull();
    expect(text(head(appHost, 'state').querySelector('.flow-kind'))).toBe('getter');

    head(appHost, 'value').click();
    await settle();
    expect(head(appHost, 'value').getAttribute('aria-expanded')).toBe('false');
    head(appHost, 'value').click();
    await settle();
    const getter = [...group(appHost, 'value', 'Reacts here')!.querySelectorAll('button')][2];
    expect(getter.getAttribute('aria-label')).toBe('Show the doubled row');
    expect(getter.getAttribute('title')).toBe('Show the doubled row');
    head(appHost, 'doubled').click();
    await settle();
    expect(head(appHost, 'doubled').getAttribute('aria-expanded')).toBe('false');
    getter.click();
    await settle();
    expect(head(appHost, 'doubled').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement === head(appHost, 'doubled')).toBe(true);
    expect(announcer.message).toBe('Showing doubled');

    head(appHost, 'value').click();
    await settle();
    group(appHost, 'doubled', 'Comes from')!.querySelector('button')!.click();
    await settle();
    expect(head(appHost, 'value').getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement === head(appHost, 'value')).toBe(true);
    expect(announcer.message).toBe('Showing value');
    await stop(true);
  });

  const doubledFlow = (observe?: DataFlowChain['observe']): DataFlowSnapshot => {
    const flow = counterFlow();
    flow.chains.push(
      { property: 'doubled', bindable: false, getter: true, reads: ['value'], mode: null, expression: null, from: [], reacts: [], to: [{ componentId: null, componentName: 'span', property: 'title', expression: 'doubled', mode: 'toView', listeners: [] }], ...(observe ? { observe } : {}) },
      { property: 'text', bindable: false, getter: true, reads: ['doubled'], mode: null, expression: null, from: [], reacts: [], to: [] },
    );
    return flow;
  };

  it('nests what a getter leads to in its list item, and its sources down to the parent', async () => {
    const { appHost, stop } = await render({ expanded: true, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue(doubledFlow()) }) });
    const reacts = group(appHost, 'value', 'Reacts here')!;
    expect(tree(reacts)).toEqual(['valueChanged()', '@watch logValue()', 'get doubled', '> <span> title toView']);
    const item = [...reacts.querySelectorAll('li')].find((li) => text(li.querySelector('.flow-hop')) === 'get doubled')!;
    expect(text(item.querySelector('li'))).toBe('<span> title toView');
    expect(tree(group(appHost, 'text', 'Comes from'))).toEqual(['reads doubled', '> reads value', '> > app.counter value.two-way="counter" twoWay', '> > <input> value twoWay']);
    await stop(true);
  });

  it('says why in an open row only', async () => {
    const { appHost, stop } = await render({ expanded: true, version: 1, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue({ ...doubledFlow('dirty'), v1Note: true }) }) });
    const step = group(appHost, 'text', 'Comes from')!.querySelector('.flow-hop')!;
    expect(text(step.querySelector('.flow-reason'))).toBe('Dirty-checked: Aurelia re-reads doubled every 120 ms.');
    expect(step.querySelector('button')!.getAttribute('title')).toContain('Add @computedFrom');
    expect(step.querySelector('button')!.classList.contains('not-observed')).toBe(true);
    expect(ownReasons(appHost, 'doubled')).toEqual(['Dirty-checked: Aurelia re-reads doubled every 120 ms.']);
    const reason = row(appHost, 'doubled').querySelector('.flow-groups > .flow-reason')!;
    expect(reason.getAttribute('title')).toContain('Add @computedFrom');
    const label = row(appHost, 'doubled').querySelector('.flow-from dt')!;
    expect(!!(reason.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
    expect(group(appHost, 'doubled', 'Comes from')!.querySelector('dd.flow-reason')).toBeNull();
    for (const name of ['value', 'doubled', 'text']) head(appHost, name).click();
    await settle();
    expect(text(section(appHost))).not.toContain('Dirty-checked:');
    await stop(true);
  });

  it('keeps the steps and the focus when the same chains load again, and updates what changed', async () => {
    const flow = doubledFlow();
    const { appHost, app, stop } = await render({ expanded: true, host: stubDebugHost({ getDataFlow: mock(() => Promise.resolve(structuredClone(flow))) }) });
    const getter = [...group(appHost, 'value', 'Reacts here')!.querySelectorAll('button')].find((b) => text(b) === 'get doubled')!;
    getter.focus();
    getter.dataset.kept = 'yes';
    flow.chains.find((c) => c.property === 'doubled')!.to[0].mode = 'oneTime';
    await app.inspector.retry('reactivity');
    header(appHost).blur();
    getter.focus();
    await (app.inspector as any).loadReactivity();
    await settle();
    expect((document.activeElement as HTMLElement).dataset.kept).toBe('yes');
    expect(document.activeElement!.getAttribute('title')).toBe('Show the doubled row');
    expect(tree(group(appHost, 'value', 'Reacts here'))[3]).toBe('> <span> title oneTime One time: later changes in the parent do not arrive.');
    await stop(true);
  });

  it('says on the row that a one-time binding brings no later changes', async () => {
    const flow = counterFlow();
    flow.chains[0].mode = flow.chains[0].from[0].mode = 'oneTime';
    const { appHost, stop } = await render({ expanded: true, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue(flow) }) });
    expect(ownReasons(appHost, 'value')).toEqual(['One time: later changes in the parent do not arrive.']);
    expect(lines(group(appHost, 'value', 'Comes from'))[0]).toBe('app.counter value.two-way="counter"');
    head(appHost, 'value').click();
    await settle();
    expect(text(row(appHost, 'value'))).not.toContain('One time:');
    await stop(true);
  });

  it('shows the known value on a reads step, follows it, and asks the page for nothing more', async () => {
    const component = { bindables: [{ name: 'value', type: 'number', value: 3 }], properties: [] };
    const { appHost, app, host, stop } = await render({ expanded: true, component, host: stubDebugHost({ getDataFlow: mock().mockResolvedValue(doubledFlow()) }) });
    const calls = () => Object.values(host).reduce((sum, call) => sum + call.mock.calls.length, 0);
    const before = calls();
    const value = group(appHost, 'doubled', 'Comes from')!.querySelector('.flow-value')!;
    expect(text(value)).toBe('3');
    expect(value.classList.contains('type-number')).toBe(true);
    expect(group(appHost, 'text', 'Comes from')!.querySelectorAll('.flow-value')).toHaveLength(1);
    app.component!.bindables[0].value = 4;
    await settle();
    expect(text(group(appHost, 'doubled', 'Comes from')!.querySelector('.flow-value'))).toBe('4');
    app.component!.bindables[0].type = 'string';
    app.component!.bindables[0].value = 'four';
    await settle();
    expect(text(group(appHost, 'doubled', 'Comes from')!.querySelector('.flow-value'))).toBe('"four"');
    expect(calls()).toBe(before);
    await stop(true);
  });

  it('indents every level in a narrow pane', () => {
    const narrow = readSharedStyles().match(/@container reactivity \(max-width: 319\.98px\) \{([\s\S]*?)\n\}/)![1];
    expect(narrow.match(/li li li li li > flow-steps \{ padding-left: ([^;]+);/)![1]).toMatch(/^var\(--space-[1-3]\)$/);
  });

  it('loads with Internals collapsed when it was left open', async () => {
    const { appHost, host, stop } = await render({ expanded: true });
    expect(header(appHost).getAttribute('aria-expanded')).toBe('true');
    expect(appHost.querySelector('[data-section="internals"]')!.getAttribute('aria-expanded')).toBe('false');
    expect(host.getDataFlow).toHaveBeenCalledTimes(1);
    await stop(true);
  });

  it('opens a getter without a row in Sources from Reacts here', async () => {
    const { appHost, host, stop } = await render({ expanded: true });
    const getter = [...group(appHost, 'value', 'Reacts here')!.querySelectorAll('button')][2];
    expect(getter.getAttribute('aria-label')).toBe('Open doubled in Sources');
    getter.click();
    await settle();
    expect(host.openMemberSource.mock.calls).toEqual([['aui-4', 'doubled']]);
    await stop(true);
  });

  it('opens a callback, watcher or getter in Sources', async () => {
    const { appHost, host, announcer, stop } = await render({ expanded: true });
    const watch = [...group(appHost, 'value', 'Reacts here')!.querySelectorAll('button')][1];
    expect(watch.getAttribute('aria-label')).toBe('Open logValue in Sources');
    watch.click();
    await settle();
    expect(host.openMemberSource.mock.calls).toEqual([['aui-4', 'logValue']]);
    host.openMemberSource.mockResolvedValue({ error: 'gone' });
    watch.click();
    await settle();
    expect(announcer.message).toBe('Could not open logValue in Sources: It is no longer on the page.');
    await stop(true);
  });
});

describe('What the graph takes from the inspector', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('hands out the getter values read since the last change, also while Computed is collapsed, and runs no getter', async () => {
    const readComputed = mock();
    const { app, host, stop } = await render({ host: stubDebugHost({ readComputed, getComputedProperties: mock().mockResolvedValue([{ name: 'doubled', value: '4', type: 'number', hasGetter: true, hasSetter: false }]) }) });
    const names = () => app.inspector.currentComputed.map((row) => row.name);
    expect(names()).toEqual(['doubled']);
    app.inspector.notifyPropertyChanged('aui-9');
    expect(names()).toEqual(['doubled']);
    app.inspector.notifyPropertyChanged('aui-4');
    expect(names()).toEqual([]);
    expect(app.inspector.computedProperties.map((row) => row.name)).toEqual(['doubled']);
    await app.inspector.retry('computed');
    expect(names()).toEqual(['doubled']);
    expect([readComputed.mock.calls.length, host.getComputedProperties.mock.calls.length]).toEqual([0, 2]);
    await stop(true);
  });

  const doubled = { name: 'doubled', value: '4', type: 'number', hasGetter: true, hasSetter: false };
  const held = () => {
    let release!: (value: unknown) => void;
    return { pending: new Promise((resolve) => (release = resolve)), release: (value: unknown) => release(value) };
  };

  it('hands out no getter value when the component changed while the sections loaded', async () => {
    const lifecycle = held();
    const { app, stop } = await render({ host: stubDebugHost({ getComputedProperties: mock().mockResolvedValue([doubled]), getLifecycleHooks: mock(() => lifecycle.pending) }) });
    app.inspector.notifyPropertyChanged('aui-4');
    lifecycle.release(null);
    await new Promise((resolve) => setTimeout(resolve));
    expect(app.inspector.computedProperties.map((row) => row.name)).toEqual(['doubled']);
    expect(app.inspector.currentComputed.length).toBe(0);
    await stop(true);
  });

  it('hands out no getter value when the component changed while Computed or one getter was read', async () => {
    const section = held();
    const single = held();
    const getComputedProperties = mock().mockResolvedValue([doubled]);
    const { app, stop } = await render({ host: stubDebugHost({ getComputedProperties, readComputed: mock(() => single.pending) }) });
    getComputedProperties.mockReturnValueOnce(section.pending);
    const retried = app.inspector.retry('computed');
    app.inspector.notifyPropertyChanged('aui-4');
    section.release([doubled]);
    await retried;
    expect(app.inspector.currentComputed.length).toBe(0);
    const read = app.inspector.readComputed('doubled');
    app.inspector.notifyPropertyChanged('aui-4');
    single.release({ ...doubled, value: '6' });
    await read;
    expect(app.inspector.computedProperties.map((row) => row.value)).toEqual(['6']);
    expect(app.inspector.currentComputed.length).toBe(0);
    await stop(true);
  });

  it('answers what went wrong when a member does not open', async () => {
    const { app, host, stop } = await render();
    expect(await app.inspector.openMember('doubled', 'sources')).toBeNull();
    expect(host.openMemberSource.mock.calls).toEqual([['aui-4', 'doubled']]);
    host.openMemberSource.mockResolvedValue({ error: 'gone' });
    expect(await app.inspector.openMember('doubled', 'sources')).toBe('Could not open doubled in Sources: It is no longer on the page.');
    expect(await app.inspector.openMember('doubled', 'editor')).toStartWith('Could not open doubled in your editor: Open in editor needs your project folder.');
    await stop(true);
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
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('reloads once, 150 ms after the first change of a burst', () => {
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(50);
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(50);
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(49);
    expect(host.getDataFlow).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(host.getDataFlow.mock.calls).toEqual([['aui-4']]);
    jest.advanceTimersByTime(500);
    expect(host.getDataFlow).toHaveBeenCalledTimes(1);
  });

  it('keeps reloading while changes arrive every 100 ms', async () => {
    for (let i = 0; i < 10; i++) {
      view.notifyPropertyChanged('aui-4');
      jest.advanceTimersByTime(100);
      for (let j = 0; j < 10; j++) await Promise.resolve();
    }
    expect(host.getDataFlow.mock.calls.length).toBeGreaterThanOrEqual(5);
  });

  it('runs one trailing load after a slow load however many reloads were asked for during it', async () => {
    const flush = async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    };
    host.getDataFlow.mockImplementation(() => new Promise((resolve) => setTimeout(() => resolve(counterFlow()), 500)));
    for (let i = 0; i < 3; i++) {
      view.notifyPropertyChanged('aui-4');
      jest.advanceTimersByTime(150);
      await flush();
    }
    expect(host.getDataFlow).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(500);
    await flush();
    expect(host.getDataFlow).toHaveBeenCalledTimes(2);
    jest.advanceTimersByTime(500);
    await flush();
    jest.advanceTimersByTime(2000);
    await flush();
    expect(host.getDataFlow).toHaveBeenCalledTimes(2);
  });

  it('ignores another component, a collapsed section and a stale component', () => {
    view.notifyPropertyChanged('aui-5');
    view.expandedSections.reactivity = false;
    view.notifyPropertyChanged('aui-4');
    view.expandedSections.reactivity = true;
    view.readonly = true;
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(500);
    expect(host.getDataFlow).not.toHaveBeenCalled();
  });

  it('drops a pending reload when the component changes', () => {
    view.notifyPropertyChanged('aui-4');
    view.component = card('aui-7');
    view.componentChanged();
    host.getDataFlow.mockClear();
    jest.advanceTimersByTime(500);
    expect(host.getDataFlow).not.toHaveBeenCalled();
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

});

describe('Plugin sections refresh on property changes', () => {
  let view: any;
  let host: ReturnType<typeof stubDebugHost>;
  const plugin = (id: string) => ({ id, label: id, order: 0, builtIn: true, hasInspector: true });

  beforeEach(() => {
    jest.useFakeTimers();
    localStorage.clear();
    host = stubDebugHost();
    view = DI.createContainer()
      .register(Registration.instance(SidebarDebugHost, host), Registration.instance(INode, document.createElement('div')))
      .get(InspectorView);
    view.component = card();
    view.aureliaVersion = 2;
    view.pluginSections = [plugin('au:validation'), plugin('au:i18n')];
    view.expandedPlugins = { 'au:validation': true, 'au:i18n': false };
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('pulls the expanded sections once for two pushes within 500 ms', () => {
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(200);
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(299);
    expect(host.getPluginSections).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(host.getPluginSections.mock.calls).toEqual([['aui-4', ['au:validation']]]);
  });

  it('pulls nothing while every section is collapsed', () => {
    view.expandedPlugins['au:validation'] = false;
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(1000);
    expect(host.getPluginSections).not.toHaveBeenCalled();
  });

  it('pulls nothing for another component', () => {
    view.notifyPropertyChanged('aui-5');
    jest.advanceTimersByTime(1000);
    expect(host.getPluginSections).not.toHaveBeenCalled();
  });

  it('refreshes even while Reactivity is collapsed', () => {
    view.expandedSections.reactivity = false;
    view.notifyPropertyChanged('aui-4');
    jest.advanceTimersByTime(500);
    expect(host.getPluginSections).toHaveBeenCalledTimes(1);
  });

  it('pulls at most 10 times for 50 pushes in 5 s', () => {
    for (let i = 0; i < 50; i++) {
      view.notifyPropertyChanged('aui-4');
      jest.advanceTimersByTime(100);
    }
    jest.advanceTimersByTime(500);
    expect(host.getPluginSections.mock.calls.length).toBeLessThanOrEqual(10);
    expect(host.getPluginSections.mock.calls.length).toBeGreaterThan(0);
  });

  it('drops a pending refresh when the component changes or the view detaches', () => {
    view.notifyPropertyChanged('aui-4');
    view.component = card('aui-7');
    view.componentChanged();
    jest.advanceTimersByTime(1000);
    view.component = card('aui-7');
    view.notifyPropertyChanged('aui-7');
    view.detaching();
    jest.advanceTimersByTime(1000);
    expect(host.getPluginSections).not.toHaveBeenCalled();
  });
});
