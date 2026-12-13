import { describe, it, expect } from 'bun:test';
import { createTemplateSnapshots } from '@/hook/template-snapshot';

const { extractTemplateSnapshot } = createTemplateSnapshots({ detectControllerVersion: (c: any) => (c.behavior ? 1 : 2), formatPreview: String }) as any;

describe('Template section tags', () => {
  it('reads containerless and shadow DOM of an Aurelia 1 element', () => {
    expect(extractTemplateSnapshot({ behavior: { elementName: 'plain-note', containerless: true }, view: { bindings: [], controllers: [], slots: {} } }))
      .toMatchObject({ isContainerless: true, shadowMode: 'none', hasSlots: false });
    expect(extractTemplateSnapshot({ behavior: { elementName: 'shadow-card', usesShadowDOM: true }, view: { bindings: [], controllers: [] } }))
      .toMatchObject({ isContainerless: false, shadowMode: 'open' });
  });

  it('keeps the Aurelia 2 tags', () => {
    expect(extractTemplateSnapshot({ vmKind: 'customElement', definition: { name: 'x', containerless: true, hasSlots: true, shadowOptions: { mode: 'closed' } }, bindings: [], children: [] }))
      .toMatchObject({ isContainerless: true, shadowMode: 'closed', hasSlots: true });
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
