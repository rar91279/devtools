import { describe, it, expect, beforeEach, afterEach, jest, spyOn } from 'bun:test';
import { install } from '@/hook/install';
import { endEarlierHooks } from './helpers';

type Hooks = ReturnType<typeof install>['hooks'];

function makeV2Component(name: string, vmProps: Record<string, unknown>) {
  const el = document.createElement(name);
  const viewModel: any = { ...vmProps };
  const controller: any = {
    definition: { name, key: `au:resource:custom-element:${name}`, bindables: {} },
    viewModel,
    host: el,
  };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return { el, controller, viewModel };
}

describe('hook instance registry', () => {
  let hooks: Hooks;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('stamps a stable instanceId on extracted component info', () => {
    const { el } = makeV2Component('my-item', { label: 'one' });

    const first = hooks.getCustomElementInfo(el, false);
    const second = hooks.getCustomElementInfo(el, false);

    expect(first.customElementInfo.instanceId).toMatch(/^aui-\d+$/);
    expect(second.customElementInfo.instanceId).toBe(first.customElementInfo.instanceId);
  });

  it('does not list the custom element among its custom attributes', () => {
    const { el, controller } = makeV2Component('user-card', { name: 'Ann' });
    controller.vmKind = 'customElement';
    const highlight: any = {
      vmKind: 'customAttribute',
      definition: { name: 'highlight', key: 'au:resource:custom-attribute:highlight', bindables: {} },
      viewModel: { color: 'red' },
      host: el,
    };
    Object.assign((el as any).$au, {
      'au:resource:custom-element:user-card': controller,
      'au:resource:custom-attribute:highlight': highlight,
    });

    const info = hooks.getCustomElementInfo(el, false);

    expect(info.customAttributesInfo.map((a: any) => a.name)).toEqual(['highlight']);
  });

  it('lists the v1 template controller that hangs on a comment', () => {
    const anchor = document.createComment('anchor');
    document.body.appendChild(anchor);
    (anchor as any).au = { if: { behavior: { attributeName: 'if' }, viewModel: { condition: true } } };

    const info = hooks.getCustomElementInfo(anchor as any, false);

    expect(info?.customAttributesInfo.map((a: any) => a.name)).toEqual(['if']);
  });

  it('gives repeated components distinct instanceIds', () => {
    const a = makeV2Component('my-item', { label: 'one' });
    const b = makeV2Component('my-item', { label: 'two' });

    const infoA = hooks.getCustomElementInfo(a.el, false);
    const infoB = hooks.getCustomElementInfo(b.el, false);

    expect(infoA.customElementInfo.instanceId).not.toBe(infoB.customElementInfo.instanceId);
  });

  it('resolves the exact instance by instanceId, not the first match', () => {
    const a = makeV2Component('my-item', { label: 'one' });
    const b = makeV2Component('my-item', { label: 'two' });

    hooks.getCustomElementInfo(a.el, false);
    const infoB = hooks.getCustomElementInfo(b.el, false);
    const idB = infoB.customElementInfo.instanceId;

    const resolved = hooks.getComponentByKey(idB);
    const label = resolved.properties.find((p: any) => p.name === 'label');
    expect(label.value).toBe('two');
  });

  it('falls back to the first instance for definition keys', () => {
    makeV2Component('my-item', { label: 'one' });
    makeV2Component('my-item', { label: 'two' });

    const resolved = hooks.getComponentByKey('au:resource:custom-element:my-item');
    const label = resolved.properties.find((p: any) => p.name === 'label');
    expect(label.value).toBe('one');
  });

  it('does not resolve instanceIds of disconnected components', () => {
    const a = makeV2Component('my-item', { label: 'one' });
    makeV2Component('my-item', { label: 'two' });

    const infoA = hooks.getCustomElementInfo(a.el, false);
    const idA = infoA.customElementInfo.instanceId;
    a.el.remove();

    expect(hooks.getComponentByKey(idA)).toBeNull();
  });

  it('does not resolve instanceIds of deactivated controllers', () => {
    const a = makeV2Component('my-item', { label: 'one' });
    a.controller.isActive = true;
    const id = hooks.getCustomElementInfo(a.el, false).customElementInfo.instanceId;
    a.controller.isActive = false;

    expect(hooks.getComponentByKey(id)).toBeNull();
  });

  it('resolves an active containerless controller whose host is not connected', () => {
    const a = makeV2Component('my-note', { label: 'note' });
    a.controller.isActive = true;
    a.controller.definition.containerless = true;
    const id = hooks.getCustomElementInfo(a.el, false).customElementInfo.instanceId;
    a.el.remove();

    const resolved = hooks.getComponentByKey(id);
    expect(resolved.properties.find((p: any) => p.name === 'label').value).toBe('note');
  });

  it('evaluates expressions against the exact instance', () => {
    makeV2Component('my-item', { label: 'one' });
    const b = makeV2Component('my-item', { label: 'two' });

    const infoB = hooks.getCustomElementInfo(b.el, false);
    const result = hooks.evaluateInComponentContext(infoB.customElementInfo.instanceId, 'this.label');

    expect(result).toEqual({ success: true, value: 'two', type: 'string' });
  });

  it('returns csp when the page blocks new Function and keeps other errors', () => {
    const a = makeV2Component('my-item', { label: 'one' });
    const id = hooks.getCustomElementInfo(a.el, false).customElementInfo.instanceId;
    const original = globalThis.Function;
    globalThis.Function = function () { throw new EvalError('Refused to evaluate a string as JavaScript'); } as any;
    try {
      expect(hooks.evaluateInComponentContext(id, 'this.label')).toEqual({ success: false, error: 'csp' });
    } finally {
      globalThis.Function = original;
    }
    const syntax = hooks.evaluateInComponentContext(id, 'this.(');
    expect(syntax.success).toBe(false);
    expect(syntax.error).not.toBe('csp');
  });

  it('uses instanceIds as component tree keys', () => {
    makeV2Component('my-item', { label: 'one' });
    makeV2Component('my-item', { label: 'two' });

    const keys = hooks.getComponentTree().map((node: any) => node.customElementInfo.instanceId);

    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(2);
    keys.forEach((key: string) => expect(key).toMatch(/^aui-\d+$/));
  });

  it('puts a v1 app hosted on body at the root of the component tree', () => {
    (document.body as any).aurelia = { root: { behavior: { elementName: 'app', properties: [] }, viewModel: {}, view: {} } };
    const card = document.createElement('v1-card');
    (card as any).au = { controller: { behavior: { elementName: 'v1-card', properties: [] }, viewModel: {}, view: {} } };
    document.body.appendChild(card);

    try {
      const tree = hooks.getComponentTree();
      expect(tree.map((node: any) => node.customElementInfo?.name)).toEqual(['app']);
      expect(tree[0].children.map((node: any) => node.customElementInfo?.name)).toEqual(['v1-card']);
    } finally {
      delete (document.body as any).aurelia;
    }
  });
});

describe('hook timeline surface', () => {
  it('exposes the timeline methods and none of the old interaction recorder', () => {
    const addEventListener = EventTarget.prototype.addEventListener;
    const hooks = install(undefined as any).hooks as any;
    for (const name of ['configureTimeline', 'getTimeline', 'clearTimeline']) expect(typeof hooks[name]).toBe('function');
    for (const name of ['startInteractionRecording', 'stopInteractionRecording', 'getInteractionLog', 'replayInteraction', 'applyInteractionSnapshot', 'clearInteractionLog']) {
      expect(hooks[name]).toBeUndefined();
    }
    expect(EventTarget.prototype.addEventListener).toBe(addEventListener);
    expect((EventTarget.prototype as any).__auDevtoolsPatched).toBeUndefined();
    expect(hooks.configureTimeline()).toEqual({ recording: false, layers: ['events', 'event-bus', 'navigation', 'errors', 'warnings', 'plugins'], bufferSize: 500 });
  });

  it('installs the v1 router patch when an Aurelia 1 app composes after the track was turned on', () => {
    endEarlierHooks();
    const hooks = install(undefined as any).hooks as any;
    const measure = spyOn(performance, 'measure').mockImplementation(() => undefined as any);
    try {
      expect(hooks.configurePerformanceTrack({ enabled: true })).toEqual({ enabled: true, version: null });
      const ea = new (class EventAggregator {
        eventLookup = {};
        messageHandlers = [];
        publish(_channel: string, _data: unknown) {}
        subscribe() {}
      })();
      (document.body as any).aurelia = { root: {}, container: { _resolvers: new Map([['ea', { strategy: 0, state: ea }]]) } };
      document.dispatchEvent(new CustomEvent('aurelia-composed', { bubbles: true }));
      const instruction = { fragment: 'v1-composed', queryString: '' };
      ea.publish('router:navigation:processing', { instruction });
      ea.publish('router:navigation:success', { instruction, result: { completed: true } });
      const tracks = measure.mock.calls.map((call: any[]) => call[1]?.detail?.devtools?.track);
      expect(tracks).toContain('Router');
    } finally {
      hooks.configurePerformanceTrack({ enabled: false });
      measure.mockRestore();
      delete (document.body as any).aurelia;
    }
  });
});

describe('hook instance ids released by FinalizationRegistry', () => {
  const realRegistry = (globalThis as any).FinalizationRegistry;
  const realWeakRef = (globalThis as any).WeakRef;
  let finalize: (id: string) => void;
  let registered: Array<[object, string]>;
  let alive: Set<object>;
  let derefs: number;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    registered = [];
    alive = new Set();
    derefs = 0;
    (globalThis as any).FinalizationRegistry = class {
      constructor(callback: (id: string) => void) { finalize = callback; }
      register(target: object, id: string) { registered.push([target, id]); }
    };
    (globalThis as any).WeakRef = class {
      constructor(private target: object) {}
      deref() { derefs++; return alive.has(this.target) ? this.target : undefined; }
    };
  });

  afterEach(() => {
    (globalThis as any).FinalizationRegistry = realRegistry;
    (globalThis as any).WeakRef = realWeakRef;
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('deletes the id of a collected controller and keeps a live one', () => {
    const hooks: Hooks = install(undefined as any).hooks;
    const gone = makeV2Component('gone-item', { a: 1 });
    const kept = makeV2Component('kept-item', { b: 2 });
    alive.add(gone.controller).add(kept.controller);
    const goneId = hooks.getCustomElementInfo(gone.el, false).customElementInfo.instanceId;
    const keptId = hooks.getCustomElementInfo(kept.el, false).customElementInfo.instanceId;
    expect(registered.map(([, id]) => id)).toEqual([goneId, keptId]);

    alive.delete(gone.controller);
    gone.el.remove();
    finalize(goneId);
    finalize(keptId);
    derefs = 0;
    hooks.getComponentByKey(goneId);
    expect(derefs).toBe(0);
    expect(hooks.getComponentByKey(keptId)?.instanceId).toBe(keptId);
  });
});

describe('cached component ids', () => {
  it('a cached id stays inspectable after a tree read without the option', () => {
    document.body.innerHTML = '';
    const hooks: Hooks = install(undefined as any).hooks;
    const panel: any = { vmKind: 'customElement', definition: { name: 'toggled-panel', bindables: {} }, viewModel: { open: true }, host: document.createElement('toggled-panel'), isActive: false, children: null };
    const ifView = { vmKind: 'synthetic', definition: null, viewModel: null, isActive: false, children: [panel] };
    const ifCtrl: any = { vmKind: 'customAttribute', definition: { name: 'if', isTemplateController: true, bindables: {} }, viewModel: { ifView }, host: null, isActive: true, children: null };
    const host = document.createElement('my-app');
    const root: any = { vmKind: 'customElement', definition: { name: 'my-app', bindables: {} }, viewModel: {}, host, isActive: true, children: [ifCtrl] };
    (host as any).$au = { 'au:resource:custom-element': root };
    (host as any).$aurelia = { root: { controller: root } };
    document.body.appendChild(host);

    const tree: any = hooks.getComponentTreeV2({ cached: true });
    const id = tree.apps[0].children[0].children[0].componentId;
    hooks.getComponentTreeV2();

    expect(hooks.getComponentByKey(id)?.instanceId).toBe(id);
  });
});

describe('leak check second trip', () => {
  const realWeakRef = (globalThis as any).WeakRef;
  let reads: object[];
  let postMessage: ReturnType<typeof spyOn>;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    reads = [];
    postMessage = spyOn(window, 'postMessage').mockImplementation(() => {});
    (globalThis as any).WeakRef = class {
      constructor(private target: object) {}
      deref() { reads.push(this.target); return this.target; }
    };
  });

  afterEach(() => {
    (globalThis as any).WeakRef = realWeakRef;
    delete (window as any).inspectAurelia;
    postMessage.mockRestore();
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  class Ctrl {
    vmKind = 'customElement';
    isActive = true;
    children: Ctrl[] = [];
    definition: any;
    viewModel: any = {};
    host: HTMLElement;
    constructor(name: string) {
      this.definition = { name, key: `au:resource:custom-element:${name}`, bindables: {} };
      this.host = document.createElement(name);
      (this.host as any).$au = { 'au:resource:custom-element': this };
      this.viewModel.$controller = this;
    }
    activate() { this.isActive = true; }
    deactivate() { this.isActive = false; }
    dispose() {}
  }

  function app() {
    const hooks: Hooks = install(undefined as any).hooks;
    const root = new Ctrl('my-app');
    const removed = new Ctrl('user-detail');
    const live = new Ctrl('user-list');
    root.children = [removed, live];
    root.host.append(removed.host, live.host);
    (root.host as any).$aurelia = { root: { controller: root } };
    document.body.appendChild(root.host);
    const idOf = (c: Ctrl) => hooks.getCustomElementInfo(c.host, false).customElementInfo.instanceId;
    const removedId = idOf(removed);
    const liveId = idOf(live);
    return { hooks, removed, live, removedId, liveId };
  }

  it('does not read a removed component and still resolves live ones', () => {
    const { hooks, removed, live, removedId, liveId } = app();
    hooks.startLeakCheck();
    removed.deactivate();
    hooks.nextLeakCheck();
    removed.activate();
    reads = [];
    expect(hooks.getComponentByKey(removedId)).toBeNull();
    expect(reads.includes(removed)).toBe(false);
    expect(hooks.getComponentByKey(liveId)?.instanceId).toBe(liveId);
    expect(reads.includes(live)).toBe(true);
    hooks.finishLeakCheck(false);
    expect(hooks.getComponentByKey(removedId)?.instanceId).toBe(removedId);
  });

  it('resolves a removed component again after Cancel', () => {
    const { hooks, removed, removedId } = app();
    hooks.startLeakCheck();
    removed.deactivate();
    hooks.nextLeakCheck();
    removed.activate();
    hooks.cancelLeakCheck();
    expect(hooks.getComponentByKey(removedId)?.instanceId).toBe(removedId);
  });

  it('inspectAurelia finds a listed view-model without walking the registry', () => {
    const { live } = app();
    delete live.viewModel.$controller;
    reads = [];
    expect((window as any).inspectAurelia(live.viewModel)).toContain('user-list');
    expect(reads.length).toBe(1);
    expect(reads[0] === live).toBe(true);
  });

  it('inspectAurelia finds a listed Aurelia 1 view-model', () => {
    const hooks: Hooks = install(undefined as any).hooks;
    const viewModel = {};
    const controller = { behavior: { elementName: 'v1-card', properties: [] }, viewModel, view: {} };
    (document.body as any).aurelia = { root: { behavior: { elementName: 'app', properties: [] }, viewModel: {}, view: {} } };
    const card = document.createElement('v1-card');
    (card as any).au = { controller };
    document.body.appendChild(card);
    try {
      hooks.getComponentTree();
      reads = [];
      expect((window as any).inspectAurelia(viewModel)).toContain('v1-card');
      expect(reads.length).toBe(1);
    } finally {
      delete (document.body as any).aurelia;
    }
  });

  it('inspectAurelia does not resolve a removed view-model during the second trip', () => {
    const { hooks, removed } = app();
    delete removed.viewModel.$controller;
    hooks.startLeakCheck();
    removed.deactivate();
    hooks.nextLeakCheck();
    removed.activate();
    reads = [];
    expect((window as any).inspectAurelia(removed.viewModel)).toContain('pass an element');
    expect(reads.includes(removed)).toBe(false);
    hooks.cancelLeakCheck();
  });

  it('formats a listed view-model in the Console and not a removed one during the second trip', () => {
    delete (window as any).devtoolsFormatters;
    const { hooks, removed, live } = app();
    const entry = (window as any).devtoolsFormatters.at(-1);
    expect(JSON.stringify(entry.header(live.viewModel))).toContain('<user-list>');
    hooks.startLeakCheck();
    removed.deactivate();
    hooks.nextLeakCheck();
    removed.activate();
    reads = [];
    expect(entry.header(removed.viewModel)).toBeNull();
    expect(reads.includes(removed)).toBe(false);
    hooks.cancelLeakCheck();
    delete (window as any).devtoolsFormatters;
  });

  it('inspectAurelia with a view-model does not read a removed component', () => {
    const { hooks, removed } = app();
    hooks.startLeakCheck();
    removed.deactivate();
    hooks.nextLeakCheck();
    reads = [];
    (window as any).inspectAurelia({ unknown: true });
    expect(reads.includes(removed)).toBe(false);
    hooks.cancelLeakCheck();
  });
});

describe('componentIdOf: the component a paused frame this belongs to', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('answers the id of an Aurelia 2 view-model through its $controller', () => {
    const hooks = install(undefined as any).hooks;
    const { el, controller, viewModel } = makeV2Component('user-card', {});
    viewModel.$controller = controller;
    const id = hooks.componentIdOf(viewModel);
    expect(id).toMatch(/^aui-\d+$/);
    expect(hooks.getCustomElementInfo(el, false).customElementInfo.instanceId).toBe(id);
  });

  it('does not walk the tree on a miss when the page has only Aurelia 2 apps', () => {
    const { el, controller } = makeV2Component('app-root', {});
    (el as any).$aurelia = { root: { controller, host: el }, container: {} };
    const hooks = install(undefined as any).hooks;
    const walk = spyOn(hooks, 'getComponentTreeV2');
    expect(hooks.componentIdOf({ plain: true })).toBeNull();
    expect(walk).not.toHaveBeenCalled();
  });

  it('answers an Aurelia 1 view-model after one tree walk, and null for DOM nodes, the window and plain objects', () => {
    const viewModel = {};
    const child = { behavior: { elementName: 'user-card', properties: [] }, viewModel, container: {}, view: null };
    const root: any = { behavior: { elementName: 'app', properties: [] }, viewModel: {}, container: {}, view: null };
    root.view = { controllers: [child], controller: root, firstChild: null, lastChild: null };
    const host: any = document.createElement('div');
    host.aurelia = { root };
    document.body.appendChild(host);
    const hooks = install(undefined as any).hooks;
    const id = hooks.componentIdOf(viewModel);
    expect(id).toMatch(/^aui-\d+$/);
    expect(hooks.componentIdOf(viewModel)).toBe(id);
    expect(hooks.componentIdOf(host)).toBeNull();
    expect(hooks.componentIdOf(window)).toBeNull();
    expect(hooks.componentIdOf({ plain: true })).toBeNull();
    expect(hooks.componentIdOf(undefined)).toBeNull();
  });
});
