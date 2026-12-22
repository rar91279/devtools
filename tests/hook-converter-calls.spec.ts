import { describe, it, expect, mock } from 'bun:test';
import { createTimeline, TimelineDeps } from '@/hook/timeline';
import { protoOf } from '@/hook/di';
import type { ConverterCalls } from '@/shared/types';

// Fresh classes per test: the recorder patches prototypes for good
function v2Classes() {
  class PropertyBinding {
    constructor(public target: any, public targetProperty: string | undefined, public ast: any) {}
    useConverter(name: string, mode: string, value: unknown, args: unknown[]) {
      return `${name}:${mode}:${value}:${args.join(',')}`;
    }
  }
  class InterpolationPartBinding {
    constructor(public owner: any, public target: any, public targetProperty: string, public ast: any) {}
    useConverter(_name: string, _mode: string, value: unknown) {
      return value;
    }
  }
  class Controller {
    bindings: any[] = [];
    definition: { name: string };
    viewModel: any = {};
    constructor(public vmKind: string, name: string, public parent: Controller | null = null) {
      this.definition = { name };
    }
  }
  return { PropertyBinding, InterpolationPartBinding, Controller };
}

function setupV2() {
  const { PropertyBinding, InterpolationPartBinding, Controller } = v2Classes();
  const root = new Controller('customElement', 'app');
  const card = new Controller('customElement', 'user-card', root);
  const span = document.createElement('span');
  const binding = new PropertyBinding(span.appendChild(document.createTextNode('')), undefined, { text: 'born | dateFormat' });
  card.bindings = [binding];
  const controllers: any[] = [root, card];
  const ids = new Map<unknown, string>([[root, 'aui-1'], [card, 'aui-2']]);
  const records: any[] = [{ aurelia: { root: { controller: root } }, container: {}, host: null, version: 2 }];
  let clock = 1000;
  let walks = 0;
  const deps: TimelineDeps = {
    getAppRecords: () => records,
    walkControllers: function* () {
      walks++;
      for (const controller of controllers) yield { controller, parent: null, appIndex: 0 };
    },
    getInstanceId: (c: unknown) => ids.get(c) ?? 'aui-?',
    sanitize: (v: unknown) => v,
    unparse: (ast: any) => ast.text,
    emit: mock(),
    protoOf,
    getByName: () => undefined,
    now: () => clock,
    setTimeout: mock(),
  };
  const timeline = createTimeline(deps);
  return {
    timeline, root, card, binding, controllers, ids, PropertyBinding, InterpolationPartBinding, Controller,
    tick: (ms: number) => (clock += ms),
    walks: () => walks,
    record: () => timeline.configure({ recording: true }),
    stop: () => timeline.configure({ recording: false }),
    calls: (name: string) => timeline.converters.read(name) as ConverterCalls,
  };
}

describe('value converter callers: Aurelia 2', () => {
  it('counts calls per binding with its component, expression, target and direction', () => {
    const s = setupV2();
    s.record();
    s.binding.useConverter('dateFormat', 'toView', 1, []);
    s.tick(5);
    s.binding.useConverter('dateFormat', 'toView', 2, []);
    expect(s.calls('dateFormat')).toEqual({
      recording: true,
      calls: [{ componentId: 'aui-2', componentName: 'user-card', expression: 'born | dateFormat', target: 'text', mode: 'toView', count: 2 }],
      more: 0,
    });
  });

  it('merges the bindings a repeat makes from one expression in one component', () => {
    const s = setupV2();
    const ast = { text: 'u.born | dateFormat' };
    const rows = [0, 1, 2].map(() => new s.PropertyBinding(document.createElement('td'), 'title', ast));
    s.card.bindings = rows;
    s.record();
    for (const row of rows) expect(row.useConverter('dateFormat', 'toView', 1, [])).toBe('dateFormat:toView:1:');
    expect(s.calls('dateFormat')).toEqual({
      recording: true,
      calls: [{ componentId: 'aui-2', componentName: 'user-card', expression: 'u.born | dateFormat', target: 'title', mode: 'toView', count: 3 }],
      more: 0,
    });
  });

  it('keeps one expression apart per component instance', () => {
    const s = setupV2();
    const ast = { text: 'born | dateFormat' };
    const other = new s.Controller('customElement', 'user-card', s.root);
    s.ids.set(other, 'aui-3');
    s.controllers.push(other);
    const a = new s.PropertyBinding(document.createElement('td'), 'title', ast);
    const b = new s.PropertyBinding(document.createElement('td'), 'title', ast);
    s.card.bindings = [a];
    other.bindings = [b];
    s.record();
    a.useConverter('dateFormat', 'toView', 1, []);
    b.useConverter('dateFormat', 'toView', 1, []);
    expect(s.calls('dateFormat').calls.map((c) => c.componentId).sort()).toEqual(['aui-2', 'aui-3']);
  });

  it('keeps toView and fromView of one binding apart', () => {
    const s = setupV2();
    const input = new s.PropertyBinding(document.createElement('input'), 'value', { text: 'born | dateFormat' });
    s.card.bindings.push(input);
    s.record();
    input.useConverter('dateFormat', 'toView', 1, []);
    input.useConverter('dateFormat', 'fromView', 1, []);
    expect(s.calls('dateFormat').calls.map((c) => [c.target, c.mode, c.count])).toEqual([['value', 'toView', 1], ['value', 'fromView', 1]]);
  });

  it('finds the component of an interpolation part through its owner', () => {
    const s = setupV2();
    const owner = { partBindings: [] as any[] };
    const part = new s.InterpolationPartBinding(owner, document.createElement('a'), 'title', { text: 'msg | probeLocale' });
    owner.partBindings.push(part);
    s.card.bindings.push(owner);
    s.record();
    part.useConverter('probeLocale', 'toView', 'hi');
    expect(s.calls('probeLocale').calls[0]).toMatchObject({ componentName: 'user-card', expression: 'msg | probeLocale', target: 'title' });
  });

  it('calls the original with the same this, arguments and result while not recording, and counts nothing', () => {
    const s = setupV2();
    s.record();
    s.stop();
    for (let i = 0; i < 1000; i++) expect(s.binding.useConverter('dateFormat', 'toView', i, ['a', 'b'])).toBe(`dateFormat:toView:${i}:a,b`);
    expect(s.calls('dateFormat')).toEqual({ recording: false, calls: [], more: 0 });
  });

  it('returns the original result while recording', () => {
    const s = setupV2();
    s.record();
    expect(s.binding.useConverter('dateFormat', 'toView', 3, ['x'])).toBe('dateFormat:toView:3:x');
  });

  it('keeps the counts after stop and clears them when a recording starts', () => {
    const s = setupV2();
    s.record();
    s.binding.useConverter('dateFormat', 'toView', 1, []);
    s.stop();
    expect(s.calls('dateFormat')).toMatchObject({ recording: false, calls: [{ count: 1 }] });
    s.record();
    expect(s.calls('dateFormat').calls).toEqual([]);
  });

  it('caps the callers of one converter at 50 and counts the rest', () => {
    const s = setupV2();
    const bindings = Array.from({ length: 60 }, (_, i) => new s.PropertyBinding(document.createElement('b'), 'title', { text: `v${i} | x` }));
    s.card.bindings = bindings;
    s.record();
    for (const b of bindings) b.useConverter('x', 'toView', 1, []);
    for (const b of bindings) b.useConverter('x', 'toView', 1, []);
    const calls = s.calls('x');
    expect(calls.calls).toHaveLength(50);
    expect(calls.more).toBe(10);
  });

  it('caps the converters at 100', () => {
    const s = setupV2();
    s.record();
    for (let i = 0; i < 101; i++) s.binding.useConverter(`c${i}`, 'toView', 1, []);
    expect(s.calls('c99').calls).toHaveLength(1);
    expect(s.calls('c100').calls).toEqual([]);
  });

  it('sorts callers by count and answers JSON-safe copies', () => {
    const s = setupV2();
    const other = new s.PropertyBinding(document.createElement('i'), 'title', { text: 'born | dateFormat' });
    s.card.bindings.push(other);
    s.record();
    s.binding.useConverter('dateFormat', 'toView', 1, []);
    other.useConverter('dateFormat', 'toView', 1, []);
    other.useConverter('dateFormat', 'toView', 1, []);
    const read = s.calls('dateFormat');
    expect(read.calls.map((c) => c.target)).toEqual(['title', 'text']);
    expect(JSON.parse(JSON.stringify(read))).toEqual(read);
  });

  it('names a routed component the tree walk does not reach through the binding controller', () => {
    const s = setupV2();
    const viewport = new s.Controller('customElement', 'au-viewport', s.root);
    const home = new s.Controller('customElement', 'home-page', viewport);
    const view = new s.Controller('synthetic', 'if', home);
    s.ids.set(home, 'aui-7');
    const routed: any = new s.PropertyBinding(document.createTextNode(''), undefined, { text: 'msg | probeLocale' });
    routed.$c = view;
    s.record();
    routed.useConverter('probeLocale', 'toView', 'hi', []);
    const walks = s.walks();
    routed.useConverter('probeLocale', 'toView', 'hi', []);
    expect(s.walks()).toBe(walks);
    expect(s.calls('probeLocale').calls).toEqual([
      { componentId: 'aui-7', componentName: 'home-page', expression: 'msg | probeLocale', target: 'text', mode: 'toView', count: 2 },
    ]);
  });

  it('patches a binding class that first appears in an added controller while recording', () => {
    const s = setupV2();
    s.record();
    class LetBinding {
      ast = { text: 'n | x' };
      targetProperty = 'n';
      useConverter(_n: string, _m: string, v: unknown) {
        return v;
      }
    }
    const added = new s.Controller('customElement', 'late', s.root);
    s.ids.set(added, 'aui-9');
    const late = new LetBinding();
    added.bindings = [late];
    s.controllers.push(added);
    s.timeline.onTreeChanged([added]);
    late.useConverter('x', 'toView', 1);
    expect(s.calls('x').calls[0]).toMatchObject({ componentId: 'aui-9', target: 'n' });
  });

  it('names the call the page is paused in, and nothing outside one', () => {
    const s = setupV2();
    let inside: unknown;
    const proto = s.PropertyBinding.prototype as any;
    const orig = proto.useConverter;
    proto.useConverter = function (this: unknown, ...args: unknown[]) {
      inside = s.timeline.converters.paused();
      return orig.apply(this, args);
    };
    s.record();
    s.binding.useConverter('dateFormat', 'toView', 1, []);
    expect(inside).toMatchObject({ name: 'dateFormat', componentId: 'aui-2', componentName: 'user-card', expression: 'born | dateFormat', target: 'text' });
    expect(s.timeline.converters.paused()).toBeNull();
  });
});

function v1Classes() {
  class ValueConverter {
    allArgs: any[];
    constructor(public expression: any, public name: string, public args: any[] = []) {
      this.allArgs = [expression, ...args];
    }
    evaluate(scope: any, lookup: any) {
      return lookup.valueConverters(this.name).toView(scope.bindingContext[this.expression.name]);
    }
    assign(scope: any, value: unknown, lookup: any) {
      scope.bindingContext[this.expression.name] = lookup.valueConverters(this.name).fromView(value);
    }
    toString() {
      return `${this.expression.name} | ${this.name}`;
    }
  }
  class BindingBehavior {
    constructor(public expression: any, public name: string, public args: any[] = []) {}
    bind() {}
    evaluate(scope: any, lookup: any) {
      return this.expression.evaluate(scope, lookup);
    }
  }
  return { ValueConverter, BindingBehavior };
}

function setupV1() {
  const { ValueConverter, BindingBehavior } = v1Classes();
  const node = new ValueConverter({ name: 'msg' }, 'probeLocale');
  const binding = { sourceExpression: new BindingBehavior(node, 'signal', [{ value: 'locale' }]) };
  const homeVm: any = { msg: 'hi' };
  const home: any = { behavior: { elementName: 'home-page' }, viewModel: homeVm, view: { bindings: [binding], controllers: [] } };
  const root: any = { behavior: { elementName: 'app' }, viewModel: {}, view: { bindings: [], controllers: [home] } };
  const ids = new Map<unknown, string>([[root, 'aui-1'], [home, 'aui-2']]);
  const records: any[] = [{ aurelia: { root }, container: null, host: null, version: 1 }];
  const deps: TimelineDeps = {
    getAppRecords: () => records,
    walkControllers: function* () {},
    getInstanceId: (c: unknown) => ids.get(c) ?? 'aui-?',
    sanitize: (v: unknown) => v,
    emit: mock(),
    protoOf: () => undefined,
    getByName: () => undefined,
    now: () => 7,
    setTimeout: mock(),
  };
  const timeline = createTimeline(deps);
  const lookup = { valueConverters: () => ({ toView: (v: unknown) => `<${v}>`, fromView: (v: unknown) => `>${v}<` }) };
  return { timeline, node, binding, homeVm, home, lookup, calls: (name: string) => timeline.converters.read(name) as ConverterCalls };
}

describe('value converter callers: Aurelia 1', () => {
  it('counts the component and the converter expression, with no target', () => {
    const s = setupV1();
    s.timeline.configure({ recording: true });
    expect(s.binding.sourceExpression.evaluate({ bindingContext: s.homeVm, overrideContext: { bindingContext: s.homeVm } }, s.lookup)).toBe('<hi>');
    expect(s.calls('probeLocale')).toEqual({
      recording: true,
      calls: [{ componentId: 'aui-2', componentName: 'home-page', expression: 'msg | probeLocale', mode: 'toView', count: 1 }],
      more: 0,
    });
  });

  it('finds the component of a repeat item through the parent override context', () => {
    const s = setupV1();
    s.timeline.configure({ recording: true });
    const item = { msg: 'row' };
    s.node.evaluate({ bindingContext: item, overrideContext: { bindingContext: item, parentOverrideContext: { bindingContext: s.homeVm } } }, s.lookup);
    expect(s.calls('probeLocale').calls[0]).toMatchObject({ componentName: 'home-page', count: 1 });
  });

  it('counts fromView through assign', () => {
    const s = setupV1();
    s.timeline.configure({ recording: true });
    s.node.assign({ bindingContext: s.homeVm, overrideContext: { bindingContext: s.homeVm } }, 'x', s.lookup);
    expect(s.homeVm.msg).toBe('>x<');
    expect(s.calls('probeLocale').calls[0]).toMatchObject({ mode: 'fromView', componentName: 'home-page' });
  });

  it('still runs the converter when the component lookup throws', () => {
    const s = setupV1();
    s.timeline.configure({ recording: true });
    const scope = { bindingContext: s.homeVm, get overrideContext(): never { throw new Error('odd scope'); } };
    expect(s.node.evaluate(scope, s.lookup)).toBe('<hi>');
  });

  it('builds the owner index on the first miss after tree changes, not on every tree change', () => {
    const s = setupV1();
    s.timeline.configure({ recording: true, layers: ['errors'] });
    const view = s.home.view;
    let reads = 0;
    Object.defineProperty(s.home, 'view', { get: () => (reads++, view) });
    s.timeline.onTreeChanged();
    s.timeline.onTreeChanged();
    s.timeline.onTreeChanged();
    expect(reads).toBe(0);
    const lateVm = { msg: 'late' };
    view.controllers.push({ behavior: { elementName: 'late-page' }, viewModel: lateVm, view: { bindings: [{}], controllers: [] } });
    const scope = { bindingContext: lateVm, overrideContext: { bindingContext: lateVm } };
    s.node.evaluate(scope, s.lookup);
    const built = reads;
    expect(built).toBeGreaterThan(0);
    s.node.evaluate(scope, s.lookup);
    expect(reads).toBe(built);
    expect(s.calls('probeLocale').calls[0]).toMatchObject({ componentName: 'late-page', count: 2 });
  });

  it('counts nothing while not recording', () => {
    const s = setupV1();
    s.timeline.configure({ recording: true });
    s.timeline.configure({ recording: false });
    s.node.evaluate({ bindingContext: s.homeVm, overrideContext: { bindingContext: s.homeVm } }, s.lookup);
    expect(s.calls('probeLocale').calls).toEqual([]);
  });
});
