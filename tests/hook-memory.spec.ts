import { describe, it, expect } from 'bun:test';
import { DI, IEventAggregator, Registration } from '@aurelia/kernel';
import { ISignaler } from '@aurelia/runtime-html';
import { readdirSync, readFileSync } from 'fs';
import path from 'path';
import { createMemory } from '@/hook/memory';
import { listen } from '@/hook/listen';
import type { AppRecord } from '@/hook/apps';
import type { MemoryCounts, PageListener } from '@/shared/types';

const flush = () => new Promise((r) => setTimeout(r, 0));

const view = (children: any[] = [], bindings = 1) => ({ vmKind: 'synthetic', isActive: true, children, bindings: Array(bindings).fill({}) });
const element = (children: any[] = [], bindings = 2) => ({ vmKind: 'customElement', isActive: true, children, bindings: Array(bindings).fill({}) });
const repeat = (views: any[]) => {
  const controller: any = { vmKind: 'customAttribute', isActive: true, definition: { isTemplateController: true }, children: [], bindings: [] };
  controller.viewModel = { $controller: controller, views };
  return controller;
};

const container = (ea: object, signaler: object) => DI.createContainer().register(Registration.instance(IEventAggregator, ea), Registration.instance(ISignaler, signaler));

function app(cards: number, host: Element): AppRecord {
  const tree = element([repeat(Array.from({ length: cards }, () => view([element([], 3)])))], 4);
  const ea = { eventLookup: { 'user:added': [() => {}, () => {}] }, messageHandlers: [{ type: class {}, cb: () => {} }] };
  const signaler = { signals: { tick: new Set([{}, {}]) } };
  return { aurelia: { root: { controller: tree } }, container: container(ea, signaler), host, version: 2 };
}

function hostWith(nodes: number): Element {
  const host = document.createElement('my-app');
  for (let i = 0; i < nodes; i++) host.appendChild(document.createElement('span'));
  return host;
}

const page = (extra: Record<string, unknown> = {}) => ({ crossOriginIsolated: false, performance: {}, ...extra });
const counts = (result: unknown) => result as MemoryCounts;

describe('hook memory counts', () => {
  it('counts components, views, bindings, subscribers, signals and DOM nodes of an Aurelia 2 app', () => {
    const memory = createMemory({ records: () => [app(2, hostWith(5))], win: page() });
    expect(counts(memory.getMemoryCounts())).toMatchObject({
      components: 3,
      views: 2,
      bindings: 4 + 2 * (1 + 3),
      messageSubscribers: 3,
      signalSubscribers: 2,
      domNodes: 5,
      listeners: null,
    });
  });

  it('grows components by 1 with one more card', () => {
    let cards = 2;
    const host = hostWith(1);
    const memory = createMemory({ records: () => [app(cards, host)], win: page() });
    const before = counts(memory.getMemoryCounts());
    cards = 3;
    expect(counts(memory.getMemoryCounts()).components! - before.components!).toBe(1);
  });

  it('skips inactive controllers and counts shadow roots under the host', () => {
    const record = app(1, hostWith(2));
    record.aurelia.root.controller.children[0].viewModel.views[0].isActive = false;
    const shadowHost = record.host!.firstElementChild!;
    shadowHost.attachShadow({ mode: 'open' }).append(document.createElement('b'), document.createElement('i'));
    const result = counts(createMemory({ records: () => [record], win: page() }).getMemoryCounts());
    expect(result.views).toBe(0);
    expect(result.domNodes).toBe(4);
  });

  it('gives null component fields when no app root is found and still counts DOM nodes', () => {
    const v1: AppRecord = { aurelia: {}, container: null, host: hostWith(3), version: 1 };
    expect(counts(createMemory({ records: () => [v1], win: page() }).getMemoryCounts())).toMatchObject({
      components: null,
      views: null,
      bindings: null,
      messageSubscribers: null,
      signalSubscribers: null,
      domNodes: 3,
    });
  });

  it('counts components by name', () => {
    const record = app(2, hostWith(1));
    const root = record.aurelia.root.controller;
    root.definition = { name: 'my-app' };
    for (const card of root.children[0].viewModel.views) card.children[0].definition = { name: 'user-card' };
    expect(counts(createMemory({ records: () => [record], win: page() }).getMemoryCounts()).componentNames).toEqual({ 'my-app': 1, 'user-card': 2 });
  });

  it('returns { error } instead of throwing', () => {
    const memory = createMemory({ records: () => { throw new Error('boom'); }, win: page() });
    expect(memory.getMemoryCounts()).toEqual({ error: 'boom' });
  });
});

describe('hook memory counts on Aurelia 1', () => {
  const v1View = (bindings: number, controllers: any[] = []) => ({ isBound: true, bindings: Array.from({ length: bindings }, () => ({})), controllers, controller: null });
  const v1Element = (name: string, view: any) => ({ behavior: { elementName: name }, isBound: true, view, container: {} });
  const v1Repeat = (views: any[]) => ({ behavior: { attributeName: 'repeat', liftsContent: true }, isBound: true, view: null, container: { viewSlot: { children: views } } });
  const resolvers = (...entries: Array<[unknown, any]>) => ({ _resolvers: new Map(entries) });
  const ea = { publish() {}, subscribe() {}, eventLookup: { 'user:added': [() => {}, () => {}] }, messageHandlers: [{ messageType: class {}, callback: () => {} }] };

  function v1App(signaler: any): AppRecord {
    const card = v1Element('user-card', v1View(3));
    const root = v1Element('app', v1View(4, [v1Repeat([v1View(1), v1View(1), v1View(1)]), card]));
    const unbound = v1Element('gone', { ...v1View(5), isBound: false });
    unbound.isBound = false;
    root.view.controllers.push(unbound);
    return { aurelia: { root }, container: resolvers(['ea', { strategy: 0, state: ea }], ['signaler', signaler]), host: hostWith(2), version: 1 };
  }

  it('counts bound components, template views, bindings, subscribers and signal bindings', () => {
    const signaler = { strategy: 0, state: { signal() {}, signals: { refresh: [{}] } } };
    expect(counts(createMemory({ records: () => [v1App(signaler)], win: page() }).getMemoryCounts())).toMatchObject({
      components: 2,
      views: 3,
      bindings: 10,
      messageSubscribers: 3,
      signalSubscribers: 1,
      domNodes: 2,
      componentNames: { app: 1, 'user-card': 1 },
    });
  });

  it('counts what a routed page and the page of a layout hold', () => {
    const home = v1Element('home-page', v1View(2, [v1Element('user-card', v1View(3))]));
    home.view.controller = home;
    const layout = v1Element('shell-layout', { ...v1View(1), children: [home.view] });
    layout.view.controller = layout;
    const app = (routed: any): AppRecord => ({ aurelia: { root: v1Element('app', v1View(4, [{ ...v1Element('router-view', null), container: { viewSlot: { children: [routed.view] } } }])) }, container: resolvers(), host: hostWith(1), version: 1 }) as any;
    const read = (routed: any) => counts(createMemory({ records: () => [app(routed)], win: page() }).getMemoryCounts());
    expect(read(home)).toMatchObject({ components: 4, views: 0, bindings: 9 });
    expect(read(layout)).toMatchObject({ components: 5, views: 0, bindings: 10, componentNames: { 'home-page': 1, 'user-card': 1, 'shell-layout': 1 } });
  });

  it('counts 0 signal subscribers when no BindingSignaler was created and creates none', () => {
    const signaler = { strategy: 1, state: class BindingSignaler {} };
    expect(counts(createMemory({ records: () => [v1App(signaler)], win: page() }).getMemoryCounts()).signalSubscribers).toBe(0);
    expect(signaler.strategy).toBe(1);
  });
});

describe('hook memory listeners', () => {
  const entry = (listener: unknown, useCapture = false): PageListener => ({ listener, useCapture });

  it('leaves out the listeners the hook added through listen()', () => {
    const target = new EventTarget();
    const hookListeners = Array.from({ length: 9 }, () => () => {});
    for (const fn of hookListeners) listen(target, 'message', fn);
    const passed = { window: { message: [...hookListeners.map((fn) => entry(fn)), entry(() => {}), entry(() => {})] }, document: {} };
    expect(counts(createMemory({ records: () => [], win: page() }).getMemoryCounts(passed)).listeners).toBe(2);
  });

  it("leaves out the pre-hook's first capture listener of its event types on document", () => {
    const passed = {
      window: { 'au-started': [entry(() => {}, true)] },
      document: { 'au-started': [entry(() => {}), entry(() => {}, true), entry(() => {}, true)], click: [entry(() => {}, true)] },
    };
    const memory = createMemory({ records: () => [], win: page(), preHookTypes: ['au-started'] });
    expect(counts(memory.getMemoryCounts(passed)).listeners).toBe(1 + 2 + 1);
  });

  it('adds every hook listener through listen()', () => {
    const dir = path.join(__dirname, '..', 'src', 'hook');
    const files = readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.ts') && path.basename(file) !== 'listen.ts');
    const offenders = files.filter((file) => /\.addEventListener\(/.test(readFileSync(path.join(dir, file), 'utf8')));
    expect(offenders).toEqual([]);
  });
});

describe('hook page memory', () => {
  it('reports not-isolated and starts no measurement on a page that is not cross-origin isolated', () => {
    let calls = 0;
    const win = page({ performance: { measureUserAgentSpecificMemory: () => (calls++, Promise.resolve({ bytes: 1 })) } });
    const memory = createMemory({ records: () => [], win });
    expect(memory.measurePageMemory()).toEqual({ state: 'not-isolated' });
    expect(counts(memory.getMemoryCounts()).pageMemory).toEqual({ state: 'not-isolated' });
    expect(calls).toBe(0);
  });

  it('goes from measuring to measured on an isolated page and never reads performance.memory', async () => {
    let resolve!: (value: { bytes: number }) => void;
    const performance = {
      measureUserAgentSpecificMemory: () => new Promise<{ bytes: number }>((r) => (resolve = r)),
      get memory(): never {
        throw new Error('performance.memory was read');
      },
    };
    const memory = createMemory({ records: () => [], win: page({ crossOriginIsolated: true, performance }) });
    expect(memory.measurePageMemory()).toEqual({ state: 'measuring' });
    await flush();
    expect(counts(memory.getMemoryCounts()).pageMemory).toEqual({ state: 'measuring' });
    resolve({ bytes: 41_200_000 });
    await flush();
    expect(counts(memory.getMemoryCounts()).pageMemory).toEqual({ state: 'measured', bytes: 41_200_000 });
  });

  it('reports a failed measurement with its error', async () => {
    const performance = { measureUserAgentSpecificMemory: () => Promise.reject(new Error('SecurityError')) };
    const memory = createMemory({ records: () => [], win: page({ crossOriginIsolated: true, performance }) });
    memory.measurePageMemory();
    await flush();
    expect(counts(memory.getMemoryCounts()).pageMemory).toEqual({ state: 'failed', error: 'SecurityError' });
  });
});
