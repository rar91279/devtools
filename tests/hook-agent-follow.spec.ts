import { afterAll, beforeAll, beforeEach, describe, it, expect, mock, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, DI, IEventAggregator, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { endEarlierHooks } from './helpers';
import { installAgents } from '@/hook-agents/index';
import { installPlugins } from '@/hook-plugins/index';
import { methodOwner } from '@/hook/patch';

// One installed hook for the file: only the first one patches the listeners of the framework, so they are put back for the files after it
describe('an agent recording on the installed hook', () => {
  let hooks: any;
  let fixture: any;
  let group: any;
  let id: string;
  let restoreListeners: () => void;
  let log: ReturnType<typeof spyOn>;
  let post: ReturnType<typeof spyOn>;
  const timeline = (action: string, args: object = {}) => group.tools.find((t: any) => t.name === 'aurelia_timeline').execute({ action, ...args });
  const updates = () => group.tools.find((t: any) => t.name === 'aurelia_read').execute({ area: 'updates', id });
  const click = async (selector = 'button') => {
    fixture.appHost.querySelector(selector).click();
    await tasksSettled();
  };
  const settled = () => new Promise((resolve) => setTimeout(resolve, 50));
  const sentCounts = () => post.mock.calls.flatMap(([batch]: any[]) => batch?.events ?? []).filter((event: any) => event.kind === 'update-counts').length;
  const watched = async () => (await timeline('rows')).rows.filter((row: any) => row.detail?.change);
  const closeDevtools = () => window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));

  beforeAll(async () => {
    document.body.innerHTML = '';
    log = spyOn(console, 'log').mockImplementation(() => {});
    endEarlierHooks();
    hooks = install({}).hooks;
    (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = hooks;
    installPlugins(window);
    fixture = createFixture(
      '<button click.trigger="add()">${count}</button><a click.trigger="renew()">${order.status}</a>${shipping()}<i click.trigger="tax()">${total}</i><tax-line sum.bind="total"></tax-line>',
      class {
        count = 0;
        order = { status: 'open' };
        rate = 2;
        shipping() { return this.rate * 10; }
        net = 10;
        get total() { return this.net * 2; }
        tax() { this.net++; }
        add() { this.count++; }
        renew() { this.order = { status: 'sent' }; }
      },
      [Registration.instance(IPlatform, PLATFORM), CustomElement.define({ name: 'tax-line', template: '${sum}', bindables: ['sum'] }, class { sum = 0; fix() { this.sum = 1; } })],
    );
    await fixture.startPromise;
    fixture.appHost.$aurelia = { root: { controller: fixture.appHost.$au['au:resource:custom-element'] }, container: fixture.container };
    const bus = methodOwner(fixture.container.get(IEventAggregator), 'publish');
    const { publish } = bus;
    const listener = methodOwner(fixture.appHost.$au['au:resource:custom-element'].bindings.find((binding: any) => 'targetEvent' in binding), 'handleEvent');
    const { handleEvent } = listener;
    restoreListeners = () => {
      listener.handleEvent = handleEvent;
      bus.publish = publish;
      bus[Symbol.for('au-devtools:timeline')]?.delete('publish');
      listener[Symbol.for('au-devtools:timeline')]?.delete('handleEvent');
    };
    const respondWith = mock((_group: any) => {});
    window.dispatchEvent(Object.assign(new Event('devtoolstooldiscovery'), { respondWith }));
    group = respondWith.mock.calls.at(-1)![0];
    id = hooks.getComponentTreeV2().apps[0].componentId;
    post = spyOn(window, 'postMessage').mockImplementation(() => {});
    hooks.setStreaming(true);
  });

  beforeEach(async () => {
    await timeline('stop');
    hooks.clearTimeline();
    hooks.configureTimeline({ layers: ['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins'] });
    hooks.enableUpdateHighlight(false);
    hooks.setExcludeRules([]);
    log.mockClear();
    post.mockClear();
  });

  afterAll(async () => {
    closeDevtools();
    post.mockRestore();
    log.mockRestore();
    restoreListeners();
    delete (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
    await fixture.stop(true);
  });

  it('says why the view does not follow a property that only a method of the template reads', async () => {
    installAgents({ __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hooks });
    const { properties, others } = await group.tools.find((t: any) => t.name === 'aurelia_read').execute({ area: 'reactivity', id });
    expect(properties.find((p: any) => p.property === 'count')).toEqual({ property: 'count', kind: 'property', comesFrom: [], leadsTo: [{ text: '<button> text' }] });
    expect(others).toEqual([{ names: ['rate'], reason: 'Not observed: changing it does not update the view.', fix: expect.stringContaining('Bind it directly') }]);
  });

  it('records the changes of a watched property with values and cause, and writes nothing to the Console', async () => {
    const before = fixture.component.count;
    expect(await timeline('start', { watch: `${id}.count` })).toMatchObject({ recording: true, watch: `${id}.count` });
    await click();
    const clicked = (await timeline('rows')).rows.find((row: any) => row.title === 'click');
    expect(await watched()).toEqual([expect.objectContaining({ componentId: id, detail: { change: 'watched', from: String(before), to: String(before + 1) }, payload: { oldValue: before, newValue: before + 1 }, cause: { rowId: clicked.id, label: 'click button' } })]);
    expect(log).not.toHaveBeenCalled();
    await timeline('stop');
    await click();
    expect(await watched()).toHaveLength(1);
  });

  it('finds the writer on the stack, because Aurelia 2 reports a change at once', async () => {
    let stack = '';
    const subscriber = { handleChange: () => (stack = new Error().stack ?? '') };
    fixture.component.$observers.count.subscribe(subscriber);
    await click();
    fixture.component.$observers.count.unsubscribe(subscriber);
    expect(stack).toMatch(/at add /);
  });

  // the frames of a test file have no URL, so its rows hold no stack: the note tells whether the writer counts as known
  it('says that the writer is not known for a getter and a property bound to one, not for what the getter reads', async () => {
    const child = hooks.getComponentTreeV2().apps[0].children[0].componentId;
    const notes = [];
    for (const watch of [`${id}.total`, `${child}.sum`, `${id}.net`]) {
      hooks.clearTimeline();
      await timeline('start', { watch });
      await click('i');
      expect((await watched()).map((row: any) => row.cause.label)).toEqual(['click i']);
      notes.push(!!(await timeline('rows')).note?.includes('the writer is not known'));
      await timeline('stop');
    }
    expect(notes).toEqual([true, true, false]);
  });

  it('knows the writer when a component overwrites its own property that is bound to a getter', async () => {
    await timeline('start', { watch: `${hooks.getComponentTreeV2().apps[0].children[0].componentId}.sum` });
    fixture.appHost.querySelector('tax-line').$au['au:resource:custom-element'].viewModel.fix();
    expect(await watched()).toHaveLength(1);
    expect((await timeline('rows')).note ?? '').not.toContain('writer');
  });

  it('records a watched property and its cause also when the panel leaves the events out', async () => {
    hooks.configureTimeline({ layers: ['errors'] });
    await timeline('start', { watch: `${id}.count` });
    await click();
    const { rows, note } = await timeline('rows');
    expect(rows.map((row: any) => [row.detail.change, row.cause.label])).toEqual([['watched', 'click button']]);
    expect(note).toContain('off in the panel: events');
  });

  it('records the new object when the object on the path is replaced, and says that the watch is over', async () => {
    await timeline('start', { watch: `${id}.order.status` });
    await click('a');
    expect((await watched()).map((row: any) => [row.title.split('.').slice(1).join('.'), row.payload.newValue])).toEqual([['order', { status: 'sent' }]]);
    expect((await timeline('rows')).note).toContain(`${id}.order.status is no longer watched`);
  });

  it('leaves a watch of the user alone', async () => {
    expect(hooks.setPropertyWatch(id, 'count', { log: true, break: false })).toEqual({ log: true, break: false });
    await timeline('start', { watch: `${id}.count` });
    await timeline('stop');
    await click();
    expect(log).toHaveBeenCalledTimes(1);
    hooks.setPropertyWatch(id, 'count', { log: false, break: false });
  });

  it('refuses a property the user excluded from the Timeline, and one that nothing observes while an agent may not change the app', async () => {
    hooks.setExcludeRules([{ on: 'component', name: hooks.getComponentTreeV2().apps[0].name }]);
    expect((await timeline('start', { watch: `${id}.count` })).error).toContain('excluded count');
    hooks.setExcludeRules([]);
    Object.assign(fixture.component, { plain: 1, limits: Object.freeze({ max: 9 }) });
    expect((await timeline('start', { watch: `${id}.plain` })).error).toBe('plain is not observed, so a watch would change the app. Not allowed. The user can turn on “Let AI agents change the app” in the Aurelia DevTools settings.');
    expect('value' in Object.getOwnPropertyDescriptor(fixture.component, 'plain')!).toBe(true);
    expect((await timeline('start', { watch: `${id}.limits.max` })).error).toBe('limits.max is not observed, so its changes cannot be watched. Read the area reactivity.');
    expect((await timeline('status')).recording).toBe(false);
  });

  it('watches a property that nothing observes while an agent may change the app', async () => {
    Object.assign(fixture.component, { plain: 1, limits: Object.freeze({ max: 9 }) });
    hooks.allowAgentActions(true);
    expect((await timeline('start', { watch: `${id}.plain` })).error).toBeUndefined();
    fixture.component.plain = 2;
    expect((await watched()).map((row: any) => row.payload)).toMatchObject([{ oldValue: 1, newValue: 2 }]);
    await timeline('stop');
    expect((await timeline('start', { watch: `${id}.limits.max` })).error).toBe('limits.max is not observed, so its changes cannot be watched. Read the area reactivity.');
    hooks.allowAgentActions(false);
    expect(fixture.component.$observers.plain.subs.count).toBe(0);
  });

  it('Track updates off: causes are recorded without outline and counts, also when a surface opens, until the stop', async () => {
    await timeline('start');
    hooks.enableUpdateHighlight(false, true);
    await click();
    await settled();
    expect((await updates()).trackUpdates).toBe(true);
    expect((await updates()).updates[0].cause.label).toBe('click button');
    expect(hooks.getUpdateFlashes()).toEqual([]);
    expect(document.querySelectorAll('au-devtools-updates').length).toBe(0);
    expect(sentCounts()).toBe(0);
    await timeline('stop');
    expect(await updates()).toEqual({ trackUpdates: false, updates: [] });
  });

  it('Track updates on: it stays on after the agent, and its counts start when the user turns it on', async () => {
    await timeline('start');
    await click();
    expect(hooks.enableUpdateHighlight(true, false).enabled).toBe(true);
    expect(hooks.getUpdateCounts()).toEqual({});
    await click();
    await timeline('stop');
    expect((await updates()).trackUpdates).toBe(true);
    expect(hooks.getUpdateCounts()).toEqual({ [id]: 1 });
    expect(hooks.enableUpdateHighlight(false)).toEqual({ enabled: false, status: 'ok' });
    expect((await updates()).trackUpdates).toBe(false);
  });

  it('records messages with receivers and cause, and leaves a paused Messaging log alone', async () => {
    installAgents({ __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hooks });
    const read = () => group.tools.find((t: any) => t.name === 'aurelia_read').execute({ area: 'messages', id: 'counted' });
    const ea = fixture.container.get(IEventAggregator);
    const subscription = ea.subscribe('counted', function onCounted() {});
    const { add } = fixture.component;
    fixture.component.add = () => ea.publish('counted', { count: 1 });
    hooks.configureMessageLog({ recording: false });
    await timeline('start');
    await click();
    await timeline('stop');
    ea.publish('counted', { count: 2 });
    fixture.component.add = add;
    subscription.dispose();
    const { recording, messages, note } = await read();
    expect(messages).toMatchObject([{ name: 'counted', payload: { count: 1 }, receivers: [{ callback: 'onCounted' }], cause: { label: 'click button' } }]);
    expect(recording).toBe(false);
    expect(note).toBe('Messages are not recorded now. Start it with aurelia_timeline.');
    expect(hooks.getMessageLog(0)).toMatchObject({ entries: [], recording: false });
  });

  it('reads what a store action changed from the installed hook', async () => {
    installAgents({ __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hooks });
    const middlewares: Array<(state: any, action: unknown) => unknown> = [];
    let state = { count: 0 };
    const store = { getState: () => state, dispatch: () => {}, registerMiddleware: (fn: any, placement: string) => placement === 'after' && middlewares.push(fn), connectDevTools: () => {} };
    fixture.container.register(Registration.instance(DI.createInterface('IStoreRegistry'), { storesByName: new Map([['default', store]]), getStore: () => store }));
    await timeline('start');
    state = { count: 1 };
    middlewares.forEach((fn) => fn(state, { type: 'add' }));
    await timeline('stop');
    const read = (area: string, id?: string) => group.tools.find((t: any) => t.name === 'aurelia_read').execute({ area, id });
    const last = (await read('store')).actions.at(-1);
    expect(last).toMatchObject({ action: { type: 'add' }, changes: 1 });
    expect(await read('store', `default#${last.index}`)).toMatchObject({ changed: [{ path: 'count', before: 0, after: 1 }] });
  });

  it('stays the agent\'s when the panel takes it over a reload, with what it collects, and never takes one of the user', async () => {
    const { layers } = await timeline('status');
    hooks.configureTimeline({ recording: true, agent: true, layers });
    expect(await timeline('status')).toMatchObject({ recording: true, agent: true });
    expect([(await updates()).trackUpdates, hooks.getMessageLog(0, true).recording]).toEqual([true, true]);
    expect((await timeline('stop')).recording).toBe(false);
    expect([(await updates()).trackUpdates, hooks.getMessageLog(0, true).recording, (await timeline('status')).agent]).toEqual([false, false, undefined]);

    hooks.configureTimeline({ recording: true });
    hooks.configureTimeline({ recording: true, agent: true });
    expect((await timeline('stop')).error).toContain('An agent did not start this recording');
    expect((await timeline('status')).recording).toBe(true);
    hooks.configureTimeline({ recording: false });
  });

  it('reads what the template of a real component binds and what its names mean', async () => {
    installAgents({ __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hooks });
    const read = (area: string) => group.tools.find((t: any) => t.name === 'aurelia_read').execute({ area, id });
    const written = (await read('template')).bindings.map(({ binding }: any) => binding);
    expect(written).toEqual(expect.arrayContaining(['click.trigger="add()"', '${count}', '${shipping()}', 'sum.bind="total"']));
    const { frames } = await read('scope');
    expect(frames[0]).toMatchObject({ kind: 'component', componentId: id, names: { rate: 2 } });
  });

  it('ends with DevTools, for the agent and the user', async () => {
    hooks.enableUpdateHighlight(true);
    await timeline('start', { watch: `${id}.count` });
    closeDevtools();
    expect([(await timeline('status')).recording, (await timeline('status')).watch, (await updates()).trackUpdates, hooks.getMessageLog(0, true).recording]).toEqual([false, undefined, false, false]);
    await click();
    expect(await watched()).toEqual([]);
    hooks.setStreaming(true);
  });
});
