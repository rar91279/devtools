import { describe, it, expect } from 'bun:test';
import { createTemplateSnapshots } from '@/hook/template-snapshot';
import { previewValue } from '@/shared/value-preview';

const { extractTemplateSnapshot } = createTemplateSnapshots({ detectControllerVersion: (c: any) => (c.behavior ? 1 : 2), formatPreview: String }) as any;

describe('Template snapshot shape', () => {
  it('answers only bindings and controllers on Aurelia 1 and 2', () => {
    expect(extractTemplateSnapshot({ behavior: { elementName: 'shadow-card', usesShadowDOM: true }, view: { bindings: [], controllers: [] } }))
      .toEqual({ bindings: [], controllers: [] });
    expect(extractTemplateSnapshot({ vmKind: 'customElement', definition: { name: 'x', containerless: true, hasSlots: true }, bindings: [], children: [] }))
      .toEqual({ bindings: [], controllers: [] });
  });
});

describe('Template binding values', () => {
  it('writes what the DevTools answer cannot carry as text', () => {
    const viewModel: any = { big: 5n, none: NaN, done() {}, count: 3, name: 'a' };
    const scope = { bindingContext: viewModel, overrideContext: {} };
    const bindings = [...Object.keys(viewModel), 'late'].map((name) => ({ ast: { $kind: 'AccessScope', name, ancestor: 0 }, target: {}, targetProperty: 'value', _scope: scope }));
    const { extractTemplateSnapshot: extract } = createTemplateSnapshots({ detectControllerVersion: () => 2, formatPreview: previewValue }) as any;
    expect(extract({ vmKind: 'customElement', definition: { name: 'x' }, viewModel, bindings, children: [] }).bindings.map((b: any) => b.value)).toEqual(['5n', 'NaN', 'ƒ', 3, 'a', undefined]);
  });
});

describe('Template event bindings', () => {
  const call = (name: string) => ({ $kind: 'CallScope', name, args: [], ancestor: 0 });
  const assign = { $kind: 'Assign', target: { $kind: 'AccessScope', name: 'count', ancestor: 0 }, value: { $kind: 'PrimitiveLiteral', value: 1 } };
  const members = (snapshot: any) => snapshot.bindings.map((b: any) => b.member ?? null);

  it('names the view-model method an Aurelia 2 listener calls', () => {
    const viewModel = { save() {} };
    const bindings = [{ ast: call('save'), targetEvent: 'click' }, { ast: assign, targetEvent: 'click' }, { ast: call('missing'), targetEvent: 'click' }, { ast: { ...call('save'), ancestor: 1 }, targetEvent: 'click' }];
    expect(members(extractTemplateSnapshot({ vmKind: 'customElement', definition: { name: 'x' }, viewModel, bindings, children: [] }))).toEqual(['save', null, null, null]);
  });

  it('names the view-model method an Aurelia 1 listener calls', () => {
    class CallScope { name = 'save'; args = []; ancestor = 0; }
    const viewModel = { save() {} };
    const bindings = [{ sourceExpression: new CallScope(), targetEvent: 'click' }, { sourceExpression: assign, targetEvent: 'click' }];
    expect(members(extractTemplateSnapshot({ behavior: { elementName: 'x' }, viewModel, view: { bindings, controllers: [] } }))).toEqual(['save', null]);
  });
});

describe('Template expression hints', () => {
  const { extractInterpolationMap, getControllerBindings } = createTemplateSnapshots({ detectControllerVersion: (c: any) => (c.behavior ? 1 : 2), formatPreview: String }) as any;
  const firstName = { $kind: 'Interpolation', parts: ['', ''], expressions: [{ $kind: 'AccessScope', name: 'firstName', ancestor: 0 }] };

  it('reads an Aurelia 2 interpolation from controller.bindings', () => {
    expect(extractInterpolationMap({ vmKind: 'customElement', definition: { name: 'x' }, bindings: [{ ast: firstName }], children: [] })).toEqual({ firstName: ['${firstName}'] });
  });

  it('reads an Aurelia 1 interpolation from the view', () => {
    expect(extractInterpolationMap({ behavior: {}, view: { bindings: [{ sourceExpression: firstName }] } })).toEqual({ firstName: ['${firstName}'] });
  });

  it('does not read a view getter on the view-model', () => {
    let calls = 0;
    const viewModel = {
      get view() {
        calls++;
        return { bindings: [{ ast: firstName }] };
      },
      get $view() {
        calls++;
        return null;
      },
    };
    getControllerBindings({ definition: { name: 'x' }, viewModel });
    getControllerBindings({ behavior: {}, viewModel });
    expect(calls).toBe(0);
  });
});
