import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test';
import { existsSync } from 'node:fs';
import { ChromeTest } from './setup';
import { install } from '@/hook/install';
import { SidebarDebugHost } from '@/sidebar/sidebar-debug-host';
import type { ComponentNode, ComponentTreeSnapshot, DataFlowSnapshot, ElementBinding, TemplateSnapshot } from '@/shared/types';
import { FIXTURE, startV1App, type Elements } from './v1-app';

class Panel {
  title = 'Info';
  hint = 'Help';
  open = true;
  steps = ['a', 'b'];
  close() {}
}
const IN_SLOT = '<i title.bind="hint">${hint}</i><button click.trigger="close()">x</button><help-text text.bind="hint"></help-text>';
const HELP: Elements = { 'help-text': ['<small>${text}</small>', class {}, ['text']] };

let host: HTMLElement | undefined;
afterEach(() => {
  host?.remove();
  host = undefined;
  delete (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
});

async function open(template: string, use = '<info-panel></info-panel>', elements: Elements = {}, options: { pages?: Elements; routes?: any[] } = {}) {
  const app = await startV1App({ root: use, elements: { ...HELP, ...elements, 'info-panel': [template, Panel] }, ...options });
  ({ host } = app);
  const hook = install({}).hooks as any;
  const names = (nodes: ComponentNode[]): ComponentNode[] => nodes.flatMap((node) => [node, ...names(node.children)]);
  const idOf = (name: string): string => names((hook.getComponentTreeV2() as ComponentTreeSnapshot).apps).find((node) => node.name === name)!.componentId;
  const element = (selector: string) => app.host.querySelector(selector)!;
  const rows = (name = 'info-panel') => (hook.getTemplateSnapshot(idOf(name)) as TemplateSnapshot).bindings.map(({ id, target, expression }) => `${id} ${target}=${expression}`);
  const goesTo = (property: string) =>
    ((hook.getDataFlow(idOf('info-panel')) as DataFlowSnapshot).chains.find((chain) => chain.property === property)?.to ?? []).map(({ depth = 0, componentName, property: into }) => `${'- '.repeat(depth)}${componentName}${into ? `.${into}` : ''}`);
  const on = (selector: string, panel = 'info-panel') => (hook.bindingsOn(element(selector), element(panel)) as ElementBinding[]).map(({ id, target, expression }) => `${id ?? 'no id'} ${target}=${expression}`);
  return { ...app, hook, element, idOf, rows, goesTo, on };
}

describe.skipIf(!existsSync(FIXTURE))('bindings in the default content of a real Aurelia 1 slot', () => {
  it('stand after the own ones in the template snapshot and under Goes to', async () => {
    const { rows, goesTo, shows } = await open(`<slot>${IN_SLOT}</slot><b title.bind="hint">\${title}</b>`);
    await shows('HelpxHelpInfo');
    expect(rows()).toEqual(['binding-0 title=hint', 'binding-1 textContent=title', 'binding-2 title=hint', 'binding-3 textContent=hint', 'binding-4 click=close()']);
    expect(goesTo('hint')).toEqual(['b.title', 'i.title', 'i.text', 'help-text.text']);
    expect(goesTo('title')).toEqual(['b.text']);
  });

  it('are named by the element they stand on, with the id of their row', async () => {
    const { on } = await open(`<b>\${title}</b><slot>${IN_SLOT}</slot>`);
    expect(on('button')).toEqual(['binding-3 click=close()']);
    expect(on('i')).toEqual(['binding-1 title=hint', 'binding-2 textContent=hint']);
    expect(on('b')).toEqual(['binding-0 textContent=title']);
  });

  it('are left out when the slot is filled', async () => {
    const { rows, goesTo, on } = await open(`<b>\${title}</b><slot>${IN_SLOT}</slot>`, '<info-panel><u>mine</u></info-panel>');
    expect(rows()).toEqual(['binding-0 textContent=title']);
    expect(goesTo('hint')).toEqual([]);
    expect(on('u')).toEqual([]);
  });

  it('are found again when what filled the slot is gone', async () => {
    const app = await open(`<slot>${IN_SLOT}</slot><b>\${title}</b>`, '<info-panel><u if.bind="show">mine</u></info-panel>');
    await app.shows('mineInfo');
    expect(app.rows()).toEqual(['binding-0 textContent=title']);
    app.vm.show = false;
    await app.shows('HelpxHelpInfo');
    expect(app.rows()).toHaveLength(4);
    expect(app.goesTo('hint')).toEqual(['i.title', 'i.text', 'help-text.text']);
    app.vm.show = true;
    await app.shows('mineInfo');
    expect(app.rows()).toEqual(['binding-0 textContent=title']);
    expect(app.goesTo('hint')).toEqual([]);
  });

  it('are left out when the slot hands its content on and Aurelia never shows its default', async () => {
    const { rows, goesTo, text } = await open(`<outer-box><slot>${IN_SLOT}</slot></outer-box>`, undefined, { 'outer-box': '<p><slot>box</slot></p>' });
    expect(text()).toBe('box');
    expect(rows()).toEqual([]);
    expect(goesTo('hint')).toEqual([]);
  });

  it('are found when a named slot shows its default in the slot of another component', async () => {
    const { rows, goesTo, on, text, idOf } = await open(`<outer-box><slot name="body" slot="body">${IN_SLOT}</slot></outer-box>`, undefined, { 'outer-box': '<p><slot name="body">box</slot></p>' });
    expect(text()).toBe('HelpxHelp');
    expect(rows()).toEqual(['binding-0 title=hint', 'binding-1 textContent=hint', 'binding-2 click=close()']);
    expect(goesTo('hint')).toEqual(['i.title', 'i.text', 'help-text.text']);
    expect(idOf('help-text')).toBeTruthy();
    expect(on('button')).toEqual(['binding-2 click=close()']);
  });

  it('are found in a slot inside an if and a repeat, below their row', async () => {
    const shown = await open(`<div if.bind="open"><slot>${IN_SLOT}</slot></div>`);
    expect(shown.rows()).toEqual([]);
    expect(shown.goesTo('hint')).toEqual(['if', '- i.title', '- i.text', '- help-text.text']);
    expect(shown.on('button')).toEqual(['no id click=close()']);
    shown.host.remove();
    const repeated = await open('<p repeat.for="step of steps"><slot name="a"><i>${step} ${hint}</i></slot></p>');
    expect(repeated.goesTo('steps')).toEqual(['repeat', '- i.text']);
    expect(repeated.goesTo('hint')).toEqual(['repeat', '- i.text']);
  });

  it('are found in an if and a repeat inside the default content', async () => {
    const { goesTo, on } = await open('<slot><div if.bind="open"><i>${hint}</i></div><u repeat.for="step of steps">${step}</u></slot>');
    expect(goesTo('open')).toEqual(['if']);
    expect(goesTo('hint')).toEqual(['if', '- i.text']);
    expect(goesTo('steps')).toEqual(['repeat', '- u.text']);
    expect(on('i')).toEqual(['no id textContent=hint']);
  });

  it('are found in a slot inside default content', async () => {
    const { rows } = await open('<slot name="outer"><b>${title}</b><slot name="inner"><i>${hint}</i></slot></slot>');
    expect(rows()).toEqual(['binding-0 textContent=title', 'binding-1 textContent=hint']);
  });

  it('belong to the layout or the page whose template has the slot', async () => {
    const { element, rows, shows } = await open('', '<router-view></router-view>', {}, {
      pages: { 'shell-layout': ['<div><slot name="side"><i>${hint}</i></slot><slot></slot></div>', Panel], 'home-page': ['<p><slot name="page"><b>${title}</b></slot></p>', Panel] },
      routes: [{ route: '', name: 'home', moduleId: 'home-page', layout: 'shell-layout' }],
    });
    await shows('HelpInfo');
    expect(['shell-layout', 'home-page', 'router-view'].map((name) => rows(name))).toEqual([['binding-0 textContent=hint'], ['binding-0 textContent=title'], []]);
    expect(element('i').textContent).toBe('Help');
  });

  describe('for an element selected in Elements', () => {
    let consumer: any;
    beforeEach(() => {
      ChromeTest.reset();
      consumer = { followChromeSelection: true, onElementPicked: mock() };
    });
    afterEach(() => {
      delete (globalThis as any).$0;
    });

    const select = async (app: Awaited<ReturnType<typeof open>>, selector: string) => {
      (window as any).__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = app.hook;
      (globalThis as any).$0 = app.element(selector);
      ChromeTest.setEvalImplementation((expression, callback) => callback((0, eval)(expression)));
      new SidebarDebugHost().attach(consumer);
      ChromeTest.triggerSelectionChanged();
      for (let i = 0; i < 4; i++) await Promise.resolve();
      const { customElementInfo, __isBindingContext, __ownBindings } = consumer.onElementPicked.mock.calls[0][0];
      return [customElementInfo?.name, __isBindingContext, __ownBindings?.map((own: ElementBinding) => `${own.id} ${own.target}=${own.expression}`)];
    };

    it.each([
      ['directly in the template', 'b', ['info-panel', true, ['binding-0 textContent=title']]],
      ['directly in the default content', 'button', ['info-panel', true, ['binding-3 click=close()']]],
      ['that hosts a component', 'help-text', ['help-text', false, undefined]],
      ['that is the host of the app', 'body > div', ['app', false, undefined]],
    ])('%s: its component and its bindings', async (_, selector, expected) => {
      const app = await open(`<b>\${title}</b><slot>${IN_SLOT}</slot>`);
      expect(await select(selector === 'body > div' ? { ...app, element: () => app.host } : app, selector)).toEqual(expected);
    });

    it('below other elements of the default content', async () => {
      expect(await select(await open(`<div><slot><p>${IN_SLOT}</p></slot></div>`), 'button')).toEqual(['info-panel', true, ['binding-2 click=close()']]);
    });
  });

  it('do not walk the view for child components more than once', async () => {
    const { hook, idOf } = await open(`<b>\${title}</b><slot>${IN_SLOT}</slot>`);
    const id = idOf('info-panel');
    const walk = spyOn(Element.prototype, 'querySelectorAll');
    hook.getDataFlow(id);
    const roots = walk.mock.contexts.map((root: any) => root.localName);
    walk.mockRestore();
    expect(roots.length).toBe(new Set(roots).size);
  });
});
