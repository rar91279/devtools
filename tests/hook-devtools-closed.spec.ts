import { describe, it, expect, spyOn } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { CustomElement, EventAggregator, IContainer, IEventAggregator, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';

class AuthService {
  user = { name: 'Ada' };
  loggedIn = true;
}

class App {
  show = false;
  items = [{ name: 'a' }];
}

const closeDevtools = () =>
  window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));

async function setup() {
  document.body.innerHTML = '';
  document.querySelectorAll('au-devtools-overlay').forEach((n) => n.remove());
  const log = spyOn(console, 'log').mockImplementation(() => {});
  const lookup: Record<number, any> = {};
  const auth = new AuthService();
  const hooks: any = install(lookup).hooks;
  const fixture = createFixture('<p if.bind="show" class="guarded">shown</p><span repeat.for="item of items">${item.name}</span>', App, [
    Registration.instance(IPlatform, PLATFORM),
    Registration.instance(AuthService, auth),
  ]);
  await fixture.startPromise;
  const app = (fixture.appHost as any).$au['au:resource:custom-element'];
  (fixture.appHost as any).$aurelia = { root: { controller: app }, container: fixture.container };
  const appId = hooks.getComponentTreeV2().apps[0].componentId;
  const pageLogs = () => log.mock.calls.filter((call) => String(call[0]).includes('[Aurelia DevTools]')).length;
  const done = async () => {
    log.mockRestore();
    await fixture.stop(true);
  };
  return { hooks, lookup, auth, fixture, app, appId, vm: fixture.component as App, pageLogs, done };
}

describe('hook on DevTools close', () => {
  it('turns Timeline recording off', async () => {
    const s = await setup();
    s.hooks.configureTimeline({ recording: true, layers: ['events', 'warnings'], bufferSize: 500 });
    closeDevtools();
    expect(s.hooks.getTimeline().config.recording).toBe(false);
    await s.done();
  });

  it('ends plugin Timeline sessions on Clear (with a fresh record) and on close', async () => {
    const s = await setup();
    const calls: Array<((row: unknown) => void) | null> = [];
    window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-register', { detail: { id: 'tl-cart', label: 'Cart', api: 2, timeline: (record: (row: unknown) => void) => void calls.push(record) } }));
    s.hooks.configureTimeline({ recording: true, layers: ['plugins'], bufferSize: 500 });
    calls[0]!({ title: 'Item added' });
    expect(s.hooks.getTimeline().rows.map((r: { layer: string; title: string }) => `${r.layer} ${r.title}`)).toEqual(['plugins Item added']);
    s.hooks.clearTimeline();
    expect(calls.map((c) => typeof c)).toEqual(['function', 'object', 'function']);
    closeDevtools();
    expect(calls.at(-1)).toBeNull();
    calls[2]!({ title: 'late' });
    expect(s.hooks.getTimeline().rows).toEqual([]);
    window.dispatchEvent(new CustomEvent('aurelia-devtools-plugin-unregister', { detail: { id: 'tl-cart' } }));
    await s.done();
  });

  it('ends a live watch', async () => {
    const s = await setup();
    expect(s.hooks.watchComponent(s.appId)).toBe(true);
    closeDevtools();
    expect(s.hooks.unwatchComponent(s.appId)).toBe(false);
    await s.done();
  });

  it('ends Log and Break watches', async () => {
    const s = await setup();
    expect(s.hooks.setPropertyWatch(s.appId, 'show', { log: true, break: false })).toEqual({ log: true, break: false });
    s.vm.show = true;
    await tasksSettled();
    expect(s.pageLogs()).toBe(1);
    closeDevtools();
    s.vm.show = false;
    await tasksSettled();
    expect(s.pageLogs()).toBe(1);
    await s.done();
  });

  it('drops every stored debug value', async () => {
    const s = await setup();
    s.hooks.getCustomElementInfo(s.fixture.appHost, false);
    s.hooks.getComputedProperties(s.appId);
    expect(Object.keys(s.lookup).length).toBeGreaterThan(0);
    closeDevtools();
    expect(Object.keys(s.lookup)).toEqual([]);
    await s.done();
  });

  it('runs the later steps when one step throws', async () => {
    const s = await setup();
    s.hooks.setPropertyWatch(s.appId, 'show', { log: true, break: false });
    const observer = (s.vm as any).$observers.show;
    const unsubscribe = spyOn(observer, 'unsubscribe').mockImplementation(() => { throw new Error('boom'); });
    s.hooks.getCustomElementInfo(s.fixture.appHost, false);
    closeDevtools();
    expect(unsubscribe).toHaveBeenCalled();
    expect(Object.keys(s.lookup)).toEqual([]);
    unsubscribe.mockRestore();
    await s.done();
  });

  it('stops the picker and hides the highlight', async () => {
    const s = await setup();
    s.hooks.highlight({ componentId: s.appId });
    s.hooks.startPicker();
    const removed = spyOn(window, 'removeEventListener');
    closeDevtools();
    expect(removed.mock.calls.some(([type]) => type === 'keydown')).toBe(true);
    removed.mockRestore();
    expect(document.querySelector('au-devtools-overlay')?.getAttribute('style')).toContain('display:none');
    await s.done();
  });
});

describe('hook debug values of repeated reads', () => {
  it('roots the values of a service state poll and keeps the lookup size over ten polls', async () => {
    const s = await setup();
    expect(s.hooks.getServiceState('root:0', 'AuthService')).toEqual(expect.arrayContaining([expect.objectContaining({ name: 'loggedIn', value: true })]));
    const size = Object.keys(s.lookup).length;
    for (let i = 0; i < 10; i++) {
      s.auth.user = { name: `Ada ${i}` };
      s.hooks.getServiceState('root:0', 'AuthService');
    }
    expect(Object.keys(s.lookup).length).toBe(size);
    expect(Object.values(s.lookup).filter((entry) => !entry.root)).toHaveLength(0);
    await s.done();
  });

  it('keeps the lookup size over ten override context reads', async () => {
    const s = await setup();
    const span = s.fixture.appHost.querySelector('span')!;
    expect(s.hooks.getOverrideContextForNode(span).properties.map((row: any) => row.name)).toContain('item');
    const size = Object.keys(s.lookup).length;
    for (let i = 0; i < 10; i++) s.hooks.getOverrideContextForNode(span);
    expect(Object.keys(s.lookup).length).toBe(size);
    await s.done();
  });
});

describe('hook stream start', () => {
  it('announces one tree change when the stream starts, none when it was already on', async () => {
    const post = spyOn(window, 'postMessage');
    const hooks: any = install({}).hooks;
    const treeChanges = () =>
      post.mock.calls.flatMap(([data]: any[]) => (data?.source === 'aurelia-devtools-hook' ? (data.events ?? data.batch?.events ?? []) : [])).filter((e: any) => e.kind === 'tree-changed').length;
    hooks.setStreaming(true);
    hooks.setStreaming(true);
    await new Promise((resolve) => setTimeout(resolve, 250));
    expect(treeChanges()).toBe(1);
    hooks.setStreaming(false);
    post.mockRestore();
  });
});

describe('hook messaging after DevTools reopens', () => {
  it('lists an aggregator that a component added while streaming was off', async () => {
    document.body.innerHTML = '';
    const log = spyOn(console, 'log').mockImplementation(() => {});
    const hooks: any = install({}).hooks;
    const ScopeEl = CustomElement.define({ name: 'scope-el', template: 'scope' }, class {
      static inject = [IContainer];
      constructor(container: IContainer) {
        container.register(Registration.singleton(IEventAggregator, EventAggregator));
        container.get(IEventAggregator);
      }
    });
    const fixture = createFixture('<scope-el if.bind="show"></scope-el>', class { show = false; }, [Registration.instance(IPlatform, PLATFORM), ScopeEl]);
    await fixture.startPromise;
    (fixture.appHost as any).$aurelia = { root: { controller: (fixture.appHost as any).$au['au:resource:custom-element'] }, container: fixture.container };
    const owners = () => (hooks.getMessagingSnapshot().apps[0].aggregators ?? []).map((a: { owner: string }) => a.owner);
    hooks.setStreaming(true);
    expect(owners()).toEqual([]);
    hooks.setStreaming(false);
    fixture.component.show = true;
    await tasksSettled();
    hooks.setStreaming(true);
    expect(owners()).toEqual(['scope-el']);
    hooks.setStreaming(false);
    log.mockRestore();
    await fixture.stop(true);
  });
});
