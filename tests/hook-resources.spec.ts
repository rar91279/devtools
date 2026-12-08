import { describe, it, expect } from 'bun:test';
import { createResources } from '@/hook/resources';
import type { AppRecord } from '@/hook/apps';

const METADATA: symbol = (Symbol as { metadata?: symbol }).metadata ?? Symbol.for('Symbol.metadata');
const IContainer = Object.assign(function Interface() {}, { $isInterface: true, friendlyName: 'IContainer' });

class Resolver {
  constructor(public _strategy: number, public _state: unknown) {}
  get $isResolver() {
    return true;
  }
}

let gets = 0;
function container(entries: Array<[string, unknown]>, parent: any = null) {
  const c: any = { parent, get: () => (gets++, undefined) };
  c.u = new Map<unknown, unknown>([[IContainer, { $isResolver: true }], ...entries]);
  return c;
}

// A class with its Aurelia 2 definition in metadata, the way decorators and conventions define it
function resource(kind: string, name: string, extra: Record<string, unknown> = {}, className = name.replace(/(^|-)(\w)/g, (_, __, c: string) => c.toUpperCase())) {
  const Type: any = { [className]: class {} }[className];
  Type[METADATA] = { [`au:resource:${kind}`]: { name, aliases: [], Type, ...extra } };
  return Type;
}
const singleton = (kind: string, Type: any) => [`au:resource:${kind}:${Type[METADATA][`au:resource:${kind}`].name}`, new Resolver(1, Type)] as [string, unknown];

const UserCard = resource('custom-element', 'user-card', { aliases: ['person-card'] });
const LocalBadge = resource('custom-element', 'local-badge');
const Detail = resource('custom-element', 'user-detail');
const Highlight = resource('custom-attribute', 'highlight');
const If = resource('custom-attribute', 'if', { isTemplateController: true }, 'If');
const Money = resource('value-converter', 'money', {}, 'MoneyValueConverter');
const Debounce = resource('binding-behavior', 'debounce', {}, 'DebounceBindingBehavior');

function controller(Type: any, own: any, children: any[] = [], vmKind = 'customElement') {
  const definition = Object.values(Type[METADATA])[0] as any;
  return { vmKind, definition, container: own, children, isActive: true };
}

function setup(records: AppRecord[]) {
  const ids = new Map<any, string>();
  return createResources({
    getAppRecords: () => records,
    getInstanceId: (c: any) => ids.get(c) ?? (ids.set(c, `aui-${ids.size + 1}`), ids.get(c)!),
  });
}

function v2Fixture() {
  gets = 0;
  const root = container([
    singleton('custom-element', UserCard),
    ['au:resource:custom-element:person-card', new Resolver(5, 'au:resource:custom-element:user-card')],
    singleton('custom-element', Detail),
    singleton('custom-attribute', Highlight),
    singleton('custom-attribute', If),
    ['au:resource:value-converter:money', new Resolver(5, Money)],
    ['au:resource:binding-behavior:debounce', new Resolver(5, Debounce)],
  ]);
  const detailContainer = container([singleton('custom-element', LocalBadge), singleton('custom-element', Detail)], root);
  const cards = [controller(UserCard, container([], root)), controller(UserCard, container([], root))];
  const ifController = controller(If, root, [], 'customAttribute');
  const detail = controller(Detail, detailContainer, [controller(LocalBadge, container([], detailContainer))]);
  const app = controller(resource('custom-element', 'app'), root, [...cards, ifController, detail]);
  const record = { aurelia: { root: { controller: app } }, container: root, host: null, version: 2 } as AppRecord;
  return { resources: setup([record]), detail };
}

describe('listResources on Aurelia 2', () => {
  it('lists the four kinds with names, aliases, tc marks, local owners and rendered counts', () => {
    const { resources } = v2Fixture();
    const list = resources.listResources();
    if ('error' in list) throw new Error(list.error);
    expect(list.version).toBe(2);
    const byName = Object.fromEntries(list.rows.map((r) => [r.name, r]));
    expect(list.rows.map((r) => `${r.kind}:${r.name}`)).toEqual([
      'element:local-badge', 'element:user-card', 'element:user-detail',
      'attribute:highlight', 'attribute:if',
      'value-converter:money',
      'binding-behavior:debounce',
    ]);
    expect(byName['user-card']).toMatchObject({ aliases: ['person-card'], rendered: 2, containerLabel: 'Root container', containerId: 'root:0', className: 'UserCard', framework: false });
    expect(byName['user-card'].localTo).toBeUndefined();
    expect(byName['local-badge']).toMatchObject({ rendered: 1, localTo: { name: 'user-detail' }, containerLabel: 'user-detail' });
    expect(byName['local-badge'].containerId).toBe(byName['local-badge'].localTo!.componentId);
    expect(byName['user-detail'].localTo).toBeUndefined();
    expect(byName.highlight).toMatchObject({ rendered: 0 });
    expect(byName.if).toMatchObject({ templateController: true, framework: true, rendered: 1 });
    expect(byName.money).toMatchObject({ className: 'MoneyValueConverter', framework: false });
    expect(byName.money.rendered).toBeUndefined();
    expect(byName.debounce.framework).toBe(true);
    expect(new Set(list.rows.map((r) => r.key)).size).toBe(list.rows.length);
  });

  it('never resolves a resource key from a container', () => {
    const { resources } = v2Fixture();
    resources.listResources();
    expect(gets).toBe(0);
  });

  it('opens the class of a listed key and refuses an unknown one', () => {
    const { resources } = v2Fixture();
    const list = resources.listResources();
    if ('error' in list) throw new Error(list.error);
    expect(resources.getResourceSource(list.rows.find((r) => r.name === 'user-card')!.key)).toBe(UserCard);
    expect(resources.getResourceSource('element:nope@root:0')).toEqual({ error: 'no-class' });
  });

  it('marks a minified class as the framework and a readable app class as the app', () => {
    const fw: any = class {};
    Object.defineProperty(fw, 'name', { value: 'nl' });
    fw.$au = { type: 'custom-attribute', name: 'show' };
    const app: any = class {};
    Object.defineProperty(app, 'name', { value: 'MyThing' });
    app[METADATA] = { 'au:resource:custom-element': { name: 'my-thing', aliases: [], Type: app } };
    const root = container([['au:resource:custom-attribute:show', new Resolver(1, fw)], ['au:resource:custom-element:my-thing', new Resolver(1, app)]]);
    const record = { aurelia: { root: { controller: null } }, container: root, host: null, version: 2 } as AppRecord;
    const list = setup([record]).listResources();
    if ('error' in list) throw new Error(list.error);
    expect(list.rows.map((r) => [r.name, r.framework])).toEqual([['my-thing', false], ['show', true]]);
  });
});

describe('listResources on Aurelia 1', () => {
  class Counter {}
  class If1 {}
  class Local {}
  class UpperValueConverter {}
  class Highlight1 {}
  const behavior = (target: Function, fields: Record<string, unknown>) => ({ target, ...fields });

  function v1Fixture() {
    const counter = behavior(Counter, { elementName: 'counter' });
    const ifBehavior = behavior(If1, { attributeName: 'if', liftsContent: true });
    const local = behavior(Local, { elementName: 'local-thing' });
    const highlight = behavior(Highlight1, { attributeName: 'highlight' });
    const upper = new UpperValueConverter();
    const global = { elements: { counter }, attributes: { if: ifBehavior, highlight }, valueConverters: { upper }, bindingBehaviors: {} };
    const pageResources = { parent: global, elements: { 'local-thing': local, counter }, attributes: {}, valueConverters: {}, bindingBehaviors: {} };
    const plain = { parent: global, elements: {}, attributes: {}, valueConverters: {}, bindingBehaviors: {} };
    const v1 = (b: any, resources: any, controllers: any[] = []) => ({ behavior: b, view: { resources, controllers } });
    const localCtrl = v1(local, plain);
    const pageBehavior = behavior(class Page {}, { elementName: 'my-page' });
    (pageResources.elements as Record<string, unknown>)['my-page'] = pageBehavior;
    const page = v1(pageBehavior, pageResources, [localCtrl, v1(counter, plain), v1(ifBehavior, plain)]);
    const root = v1(behavior(class App {}, { elementName: 'app' }), plain, [page, v1(counter, plain)]);
    const record = { aurelia: { root, resources: global }, container: {}, host: null, version: 1 } as AppRecord;
    return setup([record]);
  }

  it('reads aurelia.resources and the view resources of rendered views, once per resource', () => {
    const list = v1Fixture().listResources();
    if ('error' in list) throw new Error(list.error);
    expect(list.version).toBe(1);
    expect(list.rows.map((r) => `${r.kind}:${r.name}`)).toEqual(['element:counter', 'element:local-thing', 'element:my-page', 'attribute:highlight', 'attribute:if', 'value-converter:upper']);
    const byName = Object.fromEntries(list.rows.map((r) => [r.name, r]));
    expect(byName.counter).toMatchObject({ rendered: 2, containerLabel: 'Global resources', className: 'Counter' });
    expect(byName.counter.containerId).toBeUndefined();
    expect(byName['local-thing']).toMatchObject({ rendered: 1, localTo: { name: 'my-page' }, containerLabel: 'my-page' });
    expect(byName['my-page']).toMatchObject({ rendered: 1, containerLabel: 'my-page' });
    expect(byName['my-page'].localTo).toBeUndefined();
    expect(byName.if).toMatchObject({ templateController: true, framework: true, rendered: 1 });
    expect(byName.highlight).toMatchObject({ framework: false, rendered: 0 });
    expect(byName.upper).toMatchObject({ className: 'UpperValueConverter', framework: false });
  });
});
