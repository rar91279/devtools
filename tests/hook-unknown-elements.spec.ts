import { afterAll, beforeAll, describe, it, expect } from 'bun:test';
import './setup';
import { createFixture } from '@aurelia/testing';
import { CustomElement, IPlatform, PLATFORM, Registration } from 'aurelia';
import { install } from '@/hook/install';
import { unknownElements } from '@/hook/unknown-elements';

// happy-dom has no :defined; Chrome matches a hyphenated HTML tag without a customElements definition with :not(:defined)
const restores: Array<() => void> = [];
beforeAll(() => {
  for (const node of [document, document.createElement('p'), document.createDocumentFragment()]) {
    let proto: any = node;
    while (!Object.hasOwn(proto, 'querySelectorAll')) proto = Object.getPrototypeOf(proto);
    const orig = proto.querySelectorAll;
    proto.querySelectorAll = function (selector: string) {
      if (selector !== ':not(:defined)') return orig.call(this, selector);
      return [...orig.call(this, '*')].filter((el: Element) => el.localName.includes('-') && !customElements.get(el.localName));
    };
    restores.push(() => (proto.querySelectorAll = orig));
  }
  if (!customElements.get('real-widget')) customElements.define('real-widget', class extends HTMLElement {});
});
afterAll(() => restores.forEach((restore) => restore()));

const define = (name: string, template: string | null, more: object = {}, Type: any = class {}) => CustomElement.define({ name, template, ...more }, Type);

async function read(template: string, deps: any[] = [], App: any = class {}, prepare?: (host: HTMLElement) => void) {
  const { hooks } = install({}) as any;
  const fixture = createFixture(template, App, [...deps, Registration.instance(IPlatform, PLATFORM)]);
  await fixture.startPromise;
  const host = fixture.appHost as any;
  host.$aurelia = { root: { controller: host.$au['au:resource:custom-element'] } };
  prepare?.(host);
  const result = hooks.getUnknownElements();
  const names = Object.fromEntries(result.map((entry: any) => [entry.tag, hooks.getComponentType(entry.componentId)?.name]));
  await fixture.stop(true);
  host.remove();
  return { result, names };
}
const brief = (result: any[]) => result.map((entry) => [entry.tag, entry.componentName, entry.count]);

describe('unknown elements, Aurelia 2', () => {
  it('Missing import: one entry per tag and component with a count and the id of the component', async () => {
    const { result } = await read('<user-crad></user-crad><div><user-crad title.bind="1"></user-crad></div>');
    expect(brief(result)).toEqual([['user-crad', 'app', 2]]);
    expect(result[0].componentId).toMatch(/^aui-\d+$/);
  });

  it('finds a tag with a character that means something in a RegExp, and tells it from a longer tag', async () => {
    const { result } = await read('<x-(y></x-(y><user-crad-list></user-crad-list>');
    expect(brief(result)).toEqual([['x-(y', 'app', 1], ['user-crad-list', 'app', 1]]);
  });

  it('finds tags inside if and repeat, and leaves out a branch that is not rendered', async () => {
    const { result } = await read('<p if.bind="on"><in-if></in-if></p><in-list repeat.for="i of 3"></in-list><not-shown if.bind="!on"></not-shown>', [], class { on = true; });
    expect(brief(result)).toEqual([['in-if', 'app', 1], ['in-list', 'app', 3]]);
  });

  it('Known elements: registered, defined, containerless, slotted and framework elements are not listed', async () => {
    const Child = define('child-card', '<b>x</b><au-slot></au-slot>');
    const Bare = define('bare-note', 'text', { containerless: true });
    const { result } = await read(
      '<child-card><i>projected</i></child-card><bare-note></bare-note><real-widget></real-widget><au-compose component.bind="Child"></au-compose><div innerhtml.bind="html"></div>',
      [Child, Bare],
      class { Child = Child; html = '<from-html></from-html>'; }
    );
    expect(result).toEqual([]);
  });

  it('leaves out an element that another script added next to the template', async () => {
    const { result } = await read('<div class="map"></div>', [], class {}, (host) => host.querySelector('.map')!.append(document.createElement('third-party')));
    expect(result).toEqual([]);
  });

  it('names the component whose template wrote a projected tag, and looks into shadow roots and containerless components', async () => {
    const Slot = define('slot-card', '<div><au-slot></au-slot></div>');
    const Shadow = define('shadow-box', '<p><in-shadow></in-shadow></p>', { shadowOptions: { mode: 'closed' } });
    const Bare = define('bare-box', '<p><in-bare></in-bare></p>', { containerless: true });
    const { result } = await read('<slot-card><in-slot></in-slot></slot-card><shadow-box></shadow-box><section><bare-box></bare-box></section>', [Slot, Shadow, Bare]);
    expect(brief(result).sort()).toEqual([['in-bare', 'bare-box', 1], ['in-shadow', 'shadow-box', 1], ['in-slot', 'app', 1]]);
  });

  it('reads a template given as an element', async () => {
    const template = document.createElement('template');
    template.innerHTML = '<p if.bind="true"><user-crad></user-crad></p>';
    const Card = define('node-card', template as any);
    expect(brief((await read('<node-card></node-card>', [Card])).result)).toEqual([['user-crad', 'node-card', 1]]);
  });

  it('does not list registered elements when the app hides $au', async () => {
    const Child = define('child-card', '<b>x</b>');
    const { result } = await read('<child-card></child-card><user-crad></user-crad>', [Child], class {}, (host) => {
      for (const el of host.querySelectorAll('child-card') as any) Object.defineProperty(el, '$au', { value: undefined });
    });
    expect(brief(result)).toEqual([['user-crad', 'app', 1]]);
  });

  it('counts per component name over many instances and returns at most 50 entries', async () => {
    const Item = define('list-item', '<user-crad></user-crad>');
    expect(brief((await read('<list-item repeat.for="i of 4"></list-item>', [Item])).result)).toEqual([['user-crad', 'list-item', 4]]);
    const tags = Array.from({ length: 60 }, (_, i) => `<x-tag${i}></x-tag${i}>`).join('');
    expect((await read(tags)).result).toHaveLength(50);
  });

  it('does not list a component that is leaving the page', () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = '<user-card></user-card>';
    (host.firstChild as any).$au = { 'au:resource:custom-element': { isActive: false } };
    const root = { vmKind: 'customElement', isActive: true, viewModel: {}, children: [], host, definition: { name: 'app', template: '<user-card></user-card>' } };
    expect(unknownElements([root], [], () => 'aui-1')).toEqual([]);
    host.remove();
  });

  it('leaves an enhanced element out, whose template is the live page', () => {
    const host = document.body.appendChild(document.createElement('div'));
    host.innerHTML = '<user-crad></user-crad>';
    const root = (enhance: boolean) => ({ vmKind: 'customElement', isActive: true, viewModel: {}, children: [], host, definition: { name: 'page', enhance, template: host } });
    expect(unknownElements([root(true)], [], () => 'aui-1')).toEqual([]);
    expect(unknownElements([root(false)], [], () => 'aui-1')).toHaveLength(1);
    host.remove();
  });

  it('returns nothing without an app', () => {
    expect((install({}) as any).hooks.getUnknownElements()).toEqual([]);
  });
});

// Aurelia 1 shapes: the compiled template of a lifted node (if, repeat) sits in a factory of its own
describe('unknown elements, Aurelia 1', () => {
  const fragment = (html: string) => document.createRange().createContextualFragment(html);
  const view = (html: string, place: Element, controllers: any[] = []) => {
    const template = fragment(html);
    const nodes = template.cloneNode(true) as DocumentFragment;
    const [firstChild, lastChild] = [nodes.firstChild, nodes.lastChild];
    place.append(nodes);
    return { firstChild, lastChild, controllers, bindings: [], viewFactory: { template }, controller: null as any };
  };
  const element = (elementName: string, host: Element, html: string, controllers: any[] = []) => {
    const controller: any = { behavior: { elementName }, viewModel: {}, container: { element: host } };
    (host as any).au = { controller };
    controller.view = view(html, host, controllers);
    controller.view.controller = controller;
    return controller;
  };
  const lifted = (views: any[]) => ({ behavior: { attributeName: 'if', liftsContent: true }, viewModel: {}, container: { viewSlot: { children: views } } });
  const run = (root: any) => brief(unknownElements([], [root], (c) => c.behavior.elementName));

  it('Missing import: also inside an if', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = element('app', host, '<user-crad></user-crad><p></p>');
    const inIf = view('<user-crad class="au-target"></user-crad>', host.querySelector('p')!);
    root.view.controllers.push(lifted([inIf]));
    expect(run(root)).toEqual([['user-crad', 'app', 2]]);
    host.remove();
  });

  it('Known elements: registered, containerless, leftover au record, innerHTML', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = element('app', host, '<child-card class="au-target"></child-card><real-widget></real-widget><section></section><div class="html"></div><old-one></old-one>');
    const child = element('child-card', host.querySelector('child-card')!, '<b>x</b>');
    const bare: any = { behavior: { elementName: 'bare-note' }, viewModel: {}, container: { element: document.createComment('anchor') } };
    bare.view = view('<i>text</i>', host.querySelector('section')!);
    bare.view.controller = bare;
    root.view.controllers.push(child, bare);
    host.querySelector('.html')!.innerHTML = '<from-html></from-html>';
    (host.querySelector('old-one') as any).au = { controller: {} };
    expect(run(root)).toEqual([]);
    host.remove();
  });

  it('names a containerless component by its own template', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = element('app', host, '<section></section>');
    const bare: any = { behavior: { elementName: 'bare-note' }, viewModel: {}, container: { element: document.createComment('anchor') } };
    bare.view = view('<in-bare></in-bare>', host.querySelector('section')!);
    bare.view.controller = bare;
    root.view.controllers.push(bare);
    expect(run(root)).toEqual([['in-bare', 'bare-note', 1]]);
    host.remove();
  });
});

const median = (runs: number[]) => [...runs].sort((a, b) => a - b)[Math.floor(runs.length / 2)];

describe.skipIf(!process.env.UNKNOWN_BENCH)('unknown elements bench (UNKNOWN_BENCH=1)', () => {
  it('reads 2000 components', async () => {
    const Item = define('many-item', '<span if.bind="true">${index}</span><user-crad></user-crad>', { bindables: ['index'] });
    await read('<many-item repeat.for="i of 2000" index.bind="i"></many-item>', [Item], class {}, () => {
      const { hooks } = install({}) as any;
      for (const [name, call] of [['unknown elements', hooks.getUnknownElements], ['tree', hooks.getComponentTreeV2]] as const) {
        const runs = Array.from({ length: 9 }, () => {
          const start = performance.now();
          call();
          return performance.now() - start;
        });
        console.log(`UNKNOWN_BENCH ${name}, 2000 components: median ${median(runs).toFixed(1)} ms`);
      }
    });
  }, 60000);
});
