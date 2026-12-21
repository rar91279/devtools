import { describe, it, expect } from 'bun:test';
import { bindingsOn } from '@/hook/reactivity';

const scope = (name: string) => ({ $kind: 'AccessScope', name, ancestor: 0 });
const call = (name: string) => ({ $kind: 'CallScope', name, args: [], ancestor: 0 });
const interpolation = (...expressions: any[]) => ({ $kind: 'Interpolation', parts: ['Doubled: ', ''], expressions });

function v2Component(bindings: any[] = []) {
  return { vmKind: 'customElement', definition: { name: 'counter', bindables: {} }, viewModel: {}, bindings };
}

function v2Attribute(name: string, host: Element, templateController = false) {
  const vm: any = {};
  const controller = { vmKind: 'customAttribute', definition: { name, isTemplateController: templateController }, viewModel: vm, host };
  Object.defineProperty(vm, '$controller', { value: controller, enumerable: false });
  return controller;
}

describe('bindingsOn (Aurelia 2)', () => {
  it('finds property, attribute, event, style, text and attribute interpolation bindings on the element with their row ids', () => {
    const button = document.createElement('button');
    const text = document.createTextNode('');
    button.append(text);
    const other = document.createElement('span');
    const bindings = [
      { ast: scope('label'), target: other, targetProperty: 'textContent', mode: 2 },
      { ast: scope('disabled'), target: button, targetProperty: 'disabled', mode: 2 },
      { ast: scope('active'), target: button, targetAttribute: 'class', targetProperty: 'active', mode: 2 },
      { ast: call('increment'), target: button, targetEvent: 'click' },
      { ast: scope('color'), target: button.style, targetProperty: 'color', mode: 2 },
      { ast: scope('label'), target: text },
      { ast: interpolation(scope('doubled')), target: button, targetProperty: 'title', mode: 2 },
    ];
    expect(bindingsOn(button, v2Component(bindings))).toEqual([
      { id: 'binding-1', type: 'property', expression: 'disabled', target: 'disabled', mode: 'toView' },
      { id: 'binding-2', type: 'attribute', expression: 'active', target: 'class.active', mode: 'toView' },
      { id: 'binding-3', type: 'listener', expression: 'increment()', target: 'click' },
      { id: 'binding-4', type: 'property', expression: 'color', target: 'color', mode: 'toView' },
      { id: 'binding-5', type: 'interpolation', expression: 'label', target: 'text' },
      { id: 'binding-6', type: 'interpolation', expression: 'Doubled: ${doubled}', target: 'title', mode: 'toView' },
    ]);
  });

  it('names a custom attribute hosted on the element', () => {
    const div = document.createElement('div');
    const highlight = v2Attribute('highlight', div);
    const bindings = [{ ast: scope('tone'), target: highlight.viewModel, targetProperty: 'color', mode: 2 }];
    expect(bindingsOn(div, v2Component(bindings))).toEqual([{ id: 'binding-0', type: 'property', expression: 'tone', target: 'color', mode: 'toView', attr: 'highlight' }]);
  });

  it('finds a binding inside a rendered if view, without a row id', () => {
    const button = document.createElement('button');
    const anchor = document.createComment('au-end');
    const tc = v2Attribute('if', anchor as any, true);
    const view = { vmKind: 'synthetic', isActive: true, bindings: [{ ast: call('increment'), target: button, targetEvent: 'click' }] };
    tc.viewModel.view = view;
    const component = v2Component([{ ast: scope('shown'), target: tc.viewModel, targetProperty: 'value', mode: 2 }]);
    expect(bindingsOn(button, component)).toEqual([{ type: 'listener', expression: 'increment()', target: 'click' }]);
  });

  it('returns nothing for an element without bindings and never evaluates', () => {
    const div = document.createElement('div');
    const target = { get value() { throw new Error('read'); } };
    expect(bindingsOn(div, v2Component([{ ast: scope('a'), target, targetProperty: 'value', mode: 2 }]))).toEqual([]);
  });
});

describe('bindingsOn (Aurelia 1)', () => {
  function v1Component(bindings: any[], controllers: any[] = []) {
    return { behavior: { elementName: 'counter', properties: [] }, viewModel: {}, view: { bindings, controllers } };
  }

  it('finds listener and text bindings and custom attribute bindables on the element', () => {
    const button = document.createElement('button');
    const text = document.createTextNode('');
    button.append(text);
    const vm = {};
    const attribute = { behavior: { attributeName: 'tooltip' }, viewModel: vm, boundProperties: [{ binding: { sourceExpression: scope('hint'), target: vm, targetProperty: 'value', mode: 1 } }] };
    (button as any).au = { tooltip: attribute };
    const component = v1Component([
      { sourceExpression: call('increment'), target: button, targetEvent: 'click' },
      { sourceExpression: scope('label'), target: text, targetProperty: 'textContent', mode: 1 },
    ], [attribute]);
    expect(bindingsOn(button, component)).toEqual([
      { id: 'binding-0', type: 'listener', expression: 'increment()', target: 'click' },
      { id: 'binding-1', type: 'interpolation', expression: 'label', target: 'textContent', mode: 'toView' },
      { type: 'property', expression: 'hint', target: 'value', mode: 'toView', attr: 'tooltip' },
    ]);
  });

  it('finds a binding inside a shown if view', () => {
    const button = document.createElement('button');
    const ifController = { behavior: { attributeName: 'if', liftsContent: true }, viewModel: { showing: true, view: { bindings: [{ sourceExpression: call('save'), target: button, targetEvent: 'click' }], controllers: [] } } };
    expect(bindingsOn(button, v1Component([], [ifController]))).toEqual([{ type: 'listener', expression: 'save()', target: 'click' }]);
  });
});
