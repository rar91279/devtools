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
    expect(byName.money.rendered).toBe(0);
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

  it('decides framework by registered kind and name or class name, never by class name length', () => {
    const named = (className: string, kind: string, name: string): any => {
      const Type: any = class {};
      Object.defineProperty(Type, 'name', { value: className });
      Type.$au = { type: kind, name };
      return [`au:resource:${kind}:${name}`, new Resolver(1, Type)];
    };
    const root = container([
      named('e', 'custom-element', 'my-card'),
      named('t', 'custom-attribute', 'if'),
      named('Portal', 'custom-attribute', 'teleport'),
      named('nl', 'value-converter', 'sanitize'),
    ]);
    const record = { aurelia: { root: { controller: null } }, container: root, host: null, version: 2 } as AppRecord;
    const list = setup([record]).listResources();
    if ('error' in list) throw new Error(list.error);
    expect(list.rows.map((r) => [r.name, r.framework])).toEqual([['my-card', false], ['if', true], ['teleport', true], ['sanitize', true]]);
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

  it('names an aliased attribute by its attribute name and counts uses through the alias', () => {
    class HighlightBehavior {
      aliases() {
        throw new Error('prototype method');
      }
    }
    const highlight = Object.assign(new HighlightBehavior(), { target: Highlight1, attributeName: 'highlight', aliases: ['hl'] });
    const plain = Object.assign(new HighlightBehavior(), { target: class Plain {}, attributeName: 'plain' });
    const global = { elements: {}, attributes: { hl: highlight, highlight, plain }, valueConverters: {}, bindingBehaviors: {} };
    const own = { parent: global, elements: {}, attributes: {}, valueConverters: {}, bindingBehaviors: {} };
    const viaAlias = { behavior: highlight, view: { resources: own, controllers: [] } };
    const app = { behavior: behavior(class App {}, { elementName: 'app' }), view: { resources: own, controllers: [viaAlias, { ...viaAlias }] } };
    const record = { aurelia: { root: app, resources: global }, container: {}, host: null, version: 1 } as AppRecord;
    const resources = setup([record]);
    const list = resources.listResources();
    if ('error' in list) throw new Error(list.error);
    const attributes = list.rows.filter((r) => r.kind === 'attribute');
    expect(attributes.map((r) => [r.name, r.aliases, r.key])).toEqual([['highlight', ['hl'], 'attribute:highlight@global'], ['plain', [], 'attribute:plain@global']]);
    const usage = resources.getResourceUsage('attribute:highlight@global');
    if ('error' in usage) throw new Error(usage.error);
    expect(usage.total).toBe(2);
  });
});

describe('resource usage on Aurelia 2', () => {
  const scope = (name: string) => ({ $kind: 'AccessScope', name, ancestor: 0 });
  const vc = (name: string, expression: unknown, args: unknown[] = []) => ({ $kind: 'ValueConverter', name, expression, args });
  const bb = (name: string, expression: unknown, args: unknown[] = []) => ({ $kind: 'BindingBehavior', name, expression, args });
  const literal = (value: unknown) => ({ $kind: 'PrimitiveLiteral', value });
  const synthetic = (bindings: any[], children: any[] = []) => ({ vmKind: 'synthetic', bindings, children, isActive: true });

  function usageFixture(cardCount = 2) {
    const root = container([
      singleton('custom-element', UserCard),
      singleton('custom-attribute', Highlight),
      singleton('custom-attribute', If),
      ['au:resource:value-converter:money', new Resolver(5, Money)],
      ['au:resource:binding-behavior:debounce', new Resolver(5, Debounce)],
    ]);
    const cards = Array.from({ length: cardCount }, () => controller(UserCard, root));
    (cards[0] as any).bindings = [{ ast: { $kind: 'Interpolation', parts: ['', ''], expressions: [vc('money', scope('price'))] } }];
    const inner = controller(UserCard, root);
    const ifController: any = controller(If, root, [], 'customAttribute');
    ifController.viewModel = { view: synthetic([{ ast: vc('money', scope('total')) }], [inner]) };
    const app: any = controller(resource('custom-element', 'app'), root, [...cards, ifController]);
    // ${date | money:'short' & debounce:100}
    app.bindings = [{ ast: bb('debounce', vc('money', scope('date'), [literal('short')]), [literal(100)]) }];
    const record = { aurelia: { root: { controller: app } }, container: root, host: null, version: 2 } as AppRecord;
    const resources = setup([record]);
    const list = resources.listResources();
    if ('error' in list) throw new Error(list.error);
    const keyOf = (name: string) => list.rows.find((r) => r.name === name)!.key;
    return { resources, list, keyOf };
  }

  it('counts converter and behavior uses, nested ones included, on their rows', () => {
    const { list } = usageFixture();
    const byName = Object.fromEntries(list.rows.map((r) => [r.name, r]));
    expect(byName.money.rendered).toBe(3);
    expect(byName.debounce.rendered).toBe(1);
  });

  it('lists the components whose templates use a converter, with a count each', () => {
    const { resources, keyOf } = usageFixture();
    const usage = resources.getResourceUsage(keyOf('money'));
    if ('error' in usage) throw new Error(usage.error);
    expect(usage.components.map((c) => `${c.name} · ${c.count}`)).toEqual(['app · 2', 'user-card · 1']);
    expect(usage.total).toBe(3);
    expect(usage.more).toBe(0);
    expect(usage.components[0].componentId).toMatch(/^aui-/);
  });

  it('lists where an element and an attribute are used, through template controller views', () => {
    const { resources, keyOf } = usageFixture();
    const cards = resources.getResourceUsage(keyOf('user-card'));
    if ('error' in cards) throw new Error(cards.error);
    expect(cards.components.map((c) => `${c.name} · ${c.count}`)).toEqual(['app · 3']);
    const highlight = resources.getResourceUsage(keyOf('highlight'));
    if ('error' in highlight) throw new Error(highlight.error);
    expect(highlight.components).toEqual([]);
    expect(highlight.total).toBe(0);
  });

  it('gives one row per name with its instances and the id of the first, at most 200 names', () => {
    const { resources, keyOf } = usageFixture(250);
    const app = resources.getResourceUsage(keyOf('user-card'));
    if ('error' in app) throw new Error(app.error);
    expect(app.components).toHaveLength(1);
    const root = container([singleton('custom-element', UserCard), ['au:resource:value-converter:money', new Resolver(5, Money)]]);
    const uses = { bindings: [{ ast: vc('money', scope('x')) }] };
    const cards = [
      ...Array.from({ length: 250 }, () => Object.assign(controller(UserCard, root), uses)),
      ...Array.from({ length: 249 }, (_, n) => Object.assign(controller(resource('custom-element', `part-${n}`), root), uses)),
    ];
    const record = { aurelia: { root: { controller: controller(resource('custom-element', 'app'), root, cards) } }, container: root, host: null, version: 2 } as AppRecord;
    const many = setup([record]);
    const list = many.listResources();
    if ('error' in list) throw new Error(list.error);
    const usage = many.getResourceUsage(list.rows.find((r) => r.name === 'money')!.key);
    if ('error' in usage) throw new Error(usage.error);
    expect(usage.components).toHaveLength(200);
    expect(usage.components[0]).toEqual({ componentId: expect.stringMatching(/^aui-/), name: 'user-card', count: 250, instances: 250 });
    expect(usage.components[1]).toMatchObject({ name: 'part-0', instances: 1 });
    expect(usage).toMatchObject({ more: 50, instances: 499, total: 499 });
  });

  it('refuses an unknown key', () => {
    const { resources } = usageFixture();
    expect(resources.getResourceUsage('value-converter:nope@root:0')).toEqual({ error: 'unknown-resource' });
  });
});

describe('resource usage on Aurelia 1', () => {
  class AccessScope { constructor(public name: string) {} }
  class ValueConverter { constructor(public expression: unknown, public name: string, public args: unknown[], public allArgs: unknown[] = [expression, ...args]) {} }
  class BindingBehavior { constructor(public expression: unknown, public name: string, public args: unknown[]) {} }
  class UpperValueConverter {}
  class Card {}

  it('reads sourceExpression, interpolation parts and bound properties, by owning view', () => {
    const upper = new UpperValueConverter();
    const card = { target: Card, elementName: 'card' };
    const global = { elements: { card }, attributes: {}, valueConverters: { upper }, bindingBehaviors: {} };
    const plain = { parent: global, elements: {}, attributes: {}, valueConverters: {}, bindingBehaviors: {} };
    const cardCtrl = {
      behavior: card,
      view: { resources: plain, controllers: [], bindings: [{ sourceExpression: new ValueConverter(new AccessScope('name'), 'upper', []) }] },
      boundProperties: [{ binding: { sourceExpression: new BindingBehavior(new ValueConverter(new AccessScope('n'), 'upper', []), 'signal', []) } }],
    };
    const app = {
      behavior: { target: class App {}, elementName: 'app' },
      view: { resources: plain, controllers: [cardCtrl], bindings: [{ parts: ['', new ValueConverter(new AccessScope('a'), 'upper', []), ''] }] },
    };
    const record = { aurelia: { root: app, resources: global }, container: {}, host: null, version: 1 } as AppRecord;
    const resources = setup([record]);
    const list = resources.listResources();
    if ('error' in list) throw new Error(list.error);
    const row = list.rows.find((r) => r.name === 'upper')!;
    expect(row.rendered).toBe(3);
    const usage = resources.getResourceUsage(row.key);
    if ('error' in usage) throw new Error(usage.error);
    expect(usage.components.map((c) => `${c.name} · ${c.count}`)).toEqual(['app · 2', 'card · 1']);
    const cards = resources.getResourceUsage(list.rows.find((r) => r.name === 'card')!.key);
    if ('error' in cards) throw new Error(cards.error);
    expect(cards.components.map((c) => `${c.name} · ${c.count}`)).toEqual(['app · 1']);
  });

  it('counts uses when a production bundle renames the expression classes', () => {
    class s { constructor(public name: string, public ancestor = 0) {} }
    class t { constructor(public expression: unknown, public name: string, public args: unknown[], public allArgs: unknown[] = [expression, ...args]) {} }
    class u {
      constructor(public expression: unknown, public name: string, public args: unknown[]) {}
      bind() {}
    }
    class v { constructor(public condition: unknown, public yes: unknown, public no: unknown) {} }
    const upper = new UpperValueConverter();
    const global = { elements: {}, attributes: {}, valueConverters: { upper }, bindingBehaviors: { signal: {} } };
    const app = {
      behavior: { target: class App {}, elementName: 'app' },
      view: {
        resources: global,
        controllers: [],
        bindings: [
          { sourceExpression: new u(new t(new s('a'), 'upper', [new s('b')]), 'signal', []) },
          { sourceExpression: new v(new s('c'), new t(new s('d'), 'upper', []), new s('e')) },
          { parts: ['', new t(new s('f'), 'upper', []), ''] },
        ],
      },
    };
    const record = { aurelia: { root: app, resources: global }, container: {}, host: null, version: 1 } as AppRecord;
    const list = setup([record]).listResources();
    if ('error' in list) throw new Error(list.error);
    expect(list.rows.find((r) => r.name === 'upper')!.rendered).toBe(3);
    expect(list.rows.find((r) => r.name === 'signal')!.rendered).toBe(1);
  });
});
