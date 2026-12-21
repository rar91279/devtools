import { describe, it, expect } from 'bun:test';
import { Aurelia, CustomElement, customElement, StandardConfiguration, IPlatform } from '@aurelia/runtime-html';
import { BrowserPlatform } from '@aurelia/platform-browser';
import { Registration } from '@aurelia/kernel';
import { definitionInfo } from '@/hook/definition';

describe('definitionInfo', () => {
  it('reads the public fields of an Aurelia 2 element definition', () => {
    class UserAvatar {}
    (UserAvatar as any).$au = { type: 'custom-element', name: 'user-avatar' };
    const controller = {
      vmKind: 'customElement',
      definition: {
        name: 'user-card',
        aliases: ['person-card'],
        containerless: false,
        shadowOptions: { mode: 'closed' },
        hasSlots: true,
        capture: () => true,
        dependencies: [UserAvatar, class Helper {}],
        watches: [{ expression: 'value', callback: function logValue() {} }, { expression: () => 1, callback: 'onTotal' }, { expression: Symbol('key'), callback: Object.defineProperty(() => {}, 'name', { value: '' }) }],
      },
    };
    expect(definitionInfo(controller)).toEqual({
      name: 'user-card',
      aliases: ['person-card'],
      containerless: false,
      shadow: 'closed',
      hasSlots: true,
      capture: true,
      dependencies: ['user-avatar', 'Helper'],
      watches: [
        { expression: 'value', callback: 'logValue', callbackIsMember: false },
        { expression: 'function', callback: 'onTotal', callbackIsMember: true },
        { expression: 'Symbol(key)', callback: null, callbackIsMember: false },
      ],
      hasType: false,
      className: null,
    });
  });

  it('says whether the definition reports the component class and names it', () => {
    class UserCard {}
    expect(definitionInfo({ vmKind: 'customElement', definition: { name: 'user-card', Type: UserCard } })).toMatchObject({ hasType: true, className: 'UserCard' });
    expect(definitionInfo({ vmKind: 'customElement', definition: { name: 'user-card' } })).toMatchObject({ hasType: false, className: null });
  });

  it('names the Aurelia 1 view-model class', () => {
    class Counter {}
    expect(definitionInfo({ behavior: { elementName: 'counter', target: Counter } })).toMatchObject({ hasType: true, className: 'Counter' });
    expect(definitionInfo({ behavior: { elementName: 'counter' }, viewModel: new Counter() })?.className).toBe('Counter');
  });

  it('reports no shadow root as none and leaves element-only fields out for attributes', () => {
    expect(definitionInfo({ vmKind: 'customElement', definition: { name: 'plain-note', aliases: [], containerless: true, shadowOptions: null, hasSlots: false, capture: false, dependencies: [], watches: [] } }))
      .toMatchObject({ containerless: true, shadow: 'none', capture: false, dependencies: [], watches: [] });
    expect(definitionInfo({ vmKind: 'customAttribute', definition: { name: 'highlight', aliases: ['hl'], dependencies: [], watches: [] } })).toEqual({
      name: 'highlight',
      aliases: ['hl'],
      containerless: null,
      shadow: null,
      hasSlots: null,
      capture: null,
      dependencies: [],
      watches: [],
      hasType: false,
      className: null,
    });
  });

  it('reads name, containerless and shadow DOM from an Aurelia 1 behavior', () => {
    expect(definitionInfo({ behavior: { elementName: 'counter', containerless: false, usesShadowDOM: true, shadowDOMOptions: { mode: 'open' } } })).toEqual({
      name: 'counter',
      aliases: null,
      containerless: false,
      shadow: 'open',
      hasSlots: null,
      capture: null,
      dependencies: null,
      watches: null,
      hasType: false,
      className: null,
    });
    expect(definitionInfo({ behavior: { elementName: 'plain-note', containerless: true, usesShadowDOM: false } })).toMatchObject({ containerless: true, shadow: 'none' });
    expect(definitionInfo({ behavior: { attributeName: 'highlight' } })).toMatchObject({ name: 'highlight', containerless: null, shadow: null });
  });

  it('reads Aurelia 1 dependencies from the view own resources and native slots from the compiled template', () => {
    const global = { parent: null, elements: { 'plain-note': {} }, attributes: {}, valueConverters: { date: {} }, bindingBehaviors: {} };
    const behavior = { elementName: 'service-scope' };
    const own = { parent: global, elements: { 'service-scope': behavior, 'local-tag': {} }, attributes: {}, valueConverters: { upper: {} }, bindingBehaviors: {} };
    const template = (html: string) => { const t = document.createElement('template'); t.innerHTML = html; return { viewFactory: { template: t.content } }; };
    expect(definitionInfo({ behavior, view: { resources: own, ...template('<div></div>') } })).toMatchObject({ dependencies: ['local-tag', 'upper'], hasSlots: false });
    expect(definitionInfo({ behavior, view: { resources: { ...own, elements: {}, valueConverters: {} }, ...template('<div><slot></slot></div>') } }))
      .toMatchObject({ dependencies: [], hasSlots: true });
    expect(definitionInfo({ behavior, view: { resources: own, slots: { '__au-default-slot-key__': {} }, ...template('<au-shadow-slot></au-shadow-slot>') } })).toMatchObject({ hasSlots: false });
    expect(definitionInfo({ behavior, view: { resources: global } })).toMatchObject({ dependencies: [] });
    expect(definitionInfo({ behavior: { attributeName: 'highlight' }, view: { resources: own, slots: { a: {} } } })).toMatchObject({ dependencies: null, hasSlots: null });
  });

  it('lists Aurelia 1 attribute aliases and counts an aliased require once', () => {
    class Behavior {
      aliases() {
        throw new Error('prototype method');
      }
    }
    expect(definitionInfo({ behavior: Object.assign(new Behavior(), { attributeName: 'highlight', aliases: ['hl'] }) })?.aliases).toEqual(['hl']);
    expect(definitionInfo({ behavior: Object.assign(new Behavior(), { attributeName: 'plain' }) })?.aliases).toEqual([]);
    expect(definitionInfo({ behavior: { elementName: 'counter' } })?.aliases).toBeNull();
    const highlight = { attributeName: 'highlight', aliases: ['hl'] };
    const own = { parent: {}, elements: {}, attributes: { hl: highlight, highlight }, valueConverters: {}, bindingBehaviors: {} };
    expect(definitionInfo({ behavior: { elementName: 'card' }, view: { resources: own } })?.dependencies).toEqual(['highlight']);
  });

  it('Dependencies by used name: lists a require as by the name the view uses', () => {
    const highlight = { attributeName: 'highlight', aliases: ['hl'] };
    const own = { parent: {}, elements: { 'person-card': { elementName: 'user-card' } }, attributes: { hl: highlight, highlight }, valueConverters: {}, bindingBehaviors: {} };
    expect(definitionInfo({ behavior: { elementName: 'about-page' }, view: { resources: own } })?.dependencies).toEqual(['person-card (user-card)', 'highlight']);
  });

  it('reports the Aurelia 1 class from behavior.target or the view-model', () => {
    class Counter {}
    expect(definitionInfo({ behavior: { elementName: 'counter', target: Counter } })?.hasType).toBe(true);
    expect(definitionInfo({ behavior: { attributeName: 'highlight' }, viewModel: new Counter() })?.hasType).toBe(true);
    expect(definitionInfo({ behavior: { elementName: 'counter' }, viewModel: {} })?.hasType).toBe(false);
  });

  it('returns null without a definition', () => {
    expect(definitionInfo(null)).toBeNull();
    expect(definitionInfo({})).toBeNull();
  });
});

describe('server HTML on hydrated apps', () => {
  const element = (ssrScope: unknown, parent: unknown) => ({ vmKind: 'customElement', definition: { name: 'ssr-child' }, ssrScope, parent });
  const hydratedRoot = { parent: null, ssrScope: { name: 'ssr-app', children: [] } };

  it('Adopted child: a hydrated app element that took over server HTML reads adopted', async () => {
    @customElement({ name: 'ssr-child', template: '<em class="ssr-label">${label}</em>' })
    class SsrChild { label = 'Server child'; }
    @customElement({ name: 'ssr-app', template: '<p class="ssr-count">Count: ${count}</p><button class="ssr-add" click.trigger="count++">Add</button><ssr-child></ssr-child>', dependencies: [SsrChild] })
    class SsrApp { count = 3; }
    document.body.innerHTML = '<ssr-app><p class="ssr-count">Count: <!--au-->3</p><!--au--><button class="ssr-add">Add</button><!--au--><ssr-child><em class="ssr-label"><!--au-->Server child</em></ssr-child></ssr-app>';
    const host = document.querySelector<HTMLElement>('ssr-app')!;
    const au = new Aurelia().register(StandardConfiguration, Registration.instance(IPlatform, new BrowserPlatform(window as unknown as Window & typeof globalThis)));
    await au.hydrate({ host, component: SsrApp, ssrScope: { name: 'ssr-app', children: [{ name: 'ssr-child', children: [] }] } as never });
    expect(definitionInfo(CustomElement.for(host.querySelector<HTMLElement>('ssr-child')!))?.ssr).toBe('adopted');
    expect(definitionInfo(CustomElement.for(host))?.ssr).toBe('adopted');
    await au.stop(true);
    document.body.innerHTML = '';
  });

  it('Client element: an element without its own manifest scope in a hydrated app reads client', () => {
    expect(definitionInfo(element(undefined, { parent: hydratedRoot }))?.ssr).toBe('client');
  });

  it('Not hydrated: an app started with start() has no ssr field, nor does an attribute', () => {
    expect(definitionInfo(element(undefined, { parent: null }))).not.toHaveProperty('ssr');
    expect(definitionInfo({ vmKind: 'customAttribute', definition: { name: 'if' }, parent: hydratedRoot })?.ssr).toBeUndefined();
  });
});
