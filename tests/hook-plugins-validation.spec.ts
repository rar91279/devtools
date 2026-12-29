import { describe, it, expect, mock } from 'bun:test';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { computed, DI, IObserverLocator, IPlatform, observable, PLATFORM, Registration } from 'aurelia';
import { DirtyChecker } from '@aurelia/runtime';
import { validationTools, MAX_CONTROLLERS, MAX_FIELDS } from '@/hook-plugins/validation';
import { findValidationController } from '@/hook/plugins/validation';
import type { AppRecord } from '@/hook/apps';
import { KIT_HELPERS } from './plugin-kit';

const V1_BINDING = path.join(import.meta.dir, '..', 'e2e', 'fixtures', 'aurelia1-app', 'node_modules', 'aurelia-binding', 'dist', 'commonjs', 'aurelia-binding.js');
const RULES_KEY = 'au:annotation:validation-rules:__default';
const metadata: symbol = (Symbol as any).metadata ?? Symbol.for('Symbol.metadata');

class Rule {
  tag: string | undefined = undefined;
  constructor(public messageKey: string) {}
  canExecute() { return true; }
}

const input = (className: string) => {
  const el = document.createElement('input');
  el.className = className;
  return el;
};
const access = (name: string) => ({ $kind: 'AccessScope', name, ancestor: 0 });
const behavior = (name: string, expression: object) => ({ $kind: 'BindingBehavior', name, args: [], expression });

function v2Controller(bindings: Map<object, object>, subscribers: object[], results: object[] = []) {
  return { bindings, subscribers: new Set(subscribers), results, objects: new Map(), validate: mock(async () => {}), reset: mock(() => {}), addObject() {} };
}

function v2Page() {
  const el = input('forms-name');
  const binding = { ast: behavior('validate', access('name')), target: el, isBound: true };
  const vm: any = { name: '' };
  const when = new Rule('email');
  (when as any).canExecute = () => false;
  when.tag = 'strict';
  vm[metadata] = { [RULES_KEY]: [{ property: { name: 'name' }, $rules: [[new Rule('required')], [when]] }] };
  const connector = { propertyBinding: binding, trigger: 'focusout', defaultTrigger: 'focusout', validatedOnce: false };
  const container = { $controller: { definition: { name: 'validation-container' } } };
  vm.validation = v2Controller(new Map([[binding, { target: el, scope: { bindingContext: vm }, rules: undefined, propertyInfo: undefined }]]), [connector, container], [
    { valid: false, propertyName: 'name', message: 'Name is required.', rule: new Rule('required') },
    { valid: true, propertyName: 'name', message: '', rule: new Rule('email') },
  ]);
  const forms = { vmKind: 'customElement', definition: { name: 'forms-page' }, viewModel: vm, bindings: [binding], children: [] as object[] };
  const root = { vmKind: 'customElement', definition: { name: 'app' }, viewModel: {}, bindings: [], children: [forms] as object[] };
  return { el, vm, forms, root, binding };
}

function kitFor(records: AppRecord[]) {
  const ids = new Map<object, string>();
  return { ...KIT_HELPERS, appRecords: () => records, getInstanceId: (c: object) => ids.get(c) ?? (ids.set(c, `aui-${ids.size + 1}`), ids.get(c)!) };
}
const v2Record = (root: object) => ({ version: 2, aurelia: { root: { controller: root } } } as any as AppRecord);

describe('validationSnapshot on Aurelia 2', () => {
  it('lists the controller with its trigger, renderers, fields, rules and errors', () => {
    const { root, forms } = v2Page();
    const kit = kitFor([v2Record(root)]);
    const snapshot = validationTools(kit).validationSnapshot();
    expect(snapshot.version).toBe(2);
    expect(snapshot.orphans).toEqual([]);
    expect(snapshot.controllers).toEqual([{
      id: `${kit.getInstanceId(forms)}:validation`,
      componentId: kit.getInstanceId(forms),
      component: 'forms-page',
      property: 'validation',
      trigger: 'focusout',
      renderers: ['validation-container'],
      fieldCount: 1,
      fields: [{ n: 0, property: 'name', element: 'input.forms-name', trigger: 'focusout', rules: 'required, email' }],
      objects: [],
      rules: [
        { property: 'name', rule: 'required', sequence: 1, tag: '', when: false },
        { property: 'name', rule: 'email', sequence: 2, tag: 'strict', when: true },
      ],
      errors: [{ property: 'name', message: 'Name is required.', rule: 'required' }],
      validated: true,
    }]);
  });

  it('names a & validate field no controller has registered and its component', () => {
    const { root } = v2Page();
    const el = input('signup-email');
    const binding = { ast: behavior('debounce', behavior('validate', access('email'))), target: el, isBound: true };
    const unscoped = { vmKind: 'customElement', definition: { name: 'sign-up' }, viewModel: { validation: v2Controller(new Map(), []) }, bindings: [binding], children: [] };
    root.children.push(unscoped);
    const tools = validationTools(kitFor([v2Record(root)]));
    const snapshot = tools.validationSnapshot();
    expect(snapshot.orphans).toEqual([{ n: 1, element: 'input.signup-email', component: 'sign-up' }]);
    expect(tools.validationElement(1)?.className).toBe('signup-email');
  });

  it('runs validate and reset on the controller with that id', () => {
    const { root, vm, forms } = v2Page();
    const kit = kitFor([v2Record(root)]);
    const tools = validationTools(kit);
    const id = `${kit.getInstanceId(forms)}:validation`;
    expect(tools.validationRun(id, 'validate')).toBe(true);
    expect(vm.validation.validate).toHaveBeenCalledTimes(1);
    expect(tools.validationRun(id, 'reset')).toBe(true);
    expect(vm.validation.reset).toHaveBeenCalledTimes(1);
    expect(tools.validationRun('aui-99:validation', 'validate')).toEqual({ error: 'This controller is no longer on the page.' });
  });

  it('reveals the field elements it listed', () => {
    const { root } = v2Page();
    const tools = validationTools(kitFor([v2Record(root)]));
    tools.validationSnapshot();
    expect(tools.validationElement(0)?.className).toBe('forms-name');
    expect(tools.validationElement(5)).toBeNull();
  });

  it('keeps the elements the tab listed when an agent reads', () => {
    const { root, forms } = v2Page();
    const tools = validationTools(kitFor([v2Record(root)]));
    tools.validationSnapshot();
    root.children.splice(0, 1);
    expect(tools.validationSnapshot(true).controllers).toEqual([]);
    expect(tools.validationElement(0)?.className).toBe('forms-name');
    root.children.push(forms);
  });

  it('says that the errors differ from those the tab last read, and only then', () => {
    const { root, vm } = v2Page();
    const tools = validationTools(kitFor([v2Record(root)]));
    expect(tools.validationChanged()).toBe(false);
    vm.validation.results = [];
    tools.validationSnapshot();
    expect(tools.validationChanged()).toBe(false);
    const failed = (message: string) => ({ valid: false, propertyName: 'name', message, rule: new Rule('required') });
    vm.validation.results.push({ valid: true, propertyName: 'name', message: '', rule: new Rule('email') });
    expect(tools.validationChanged()).toBe(true);
    expect(tools.validationSnapshot().controllers[0]).toMatchObject({ errors: [], validated: true });
    vm.validation.results.push({ valid: true, propertyName: 'name', message: '', rule: new Rule('required') });
    expect(tools.validationChanged()).toBe(false);
    vm.validation.results = [];
    expect(tools.validationChanged()).toBe(true);
    expect(tools.validationSnapshot().controllers[0]).toMatchObject({ errors: [], validated: false });
    vm.validation.results.push(failed('Name is required.'));
    expect(tools.validationChanged()).toBe(true);
    tools.validationSnapshot(true);
    expect(tools.validationChanged()).toBe(true);
    tools.validationSnapshot();
    vm.validation.results[0] = failed('Name is required.');
    expect(tools.validationChanged()).toBe(false);
    vm.validation.results[0] = failed('Name is too short.');
    expect(tools.validationChanged()).toBe(true);
  });

  it('caps a read at 200 controllers and 500 fields', () => {
    const children = Array.from({ length: MAX_CONTROLLERS + 3 }, (_, i) => {
      const bindings = new Map<object, object>();
      for (let f = 0; f < 3; f++) bindings.set({ ast: access('x') }, { target: input(`f${f}`), scope: {}, propertyInfo: { propertyName: `p${f}` } });
      return { vmKind: 'customElement', definition: { name: `c${i}` }, viewModel: { ctl: v2Controller(bindings, []) }, bindings: [], children: [] };
    });
    const snapshot = validationTools(kitFor([v2Record({ vmKind: 'customElement', viewModel: {}, children })])).validationSnapshot();
    expect(snapshot.controllers.length).toBe(MAX_CONTROLLERS);
    expect(snapshot.more).toBe(3);
    expect(snapshot.controllers.reduce((sum, c) => sum + c.fields.length, 0)).toBe(MAX_FIELDS);
    expect(snapshot.controllers.at(-1)!.fieldCount).toBe(3);
  });

  it('answers no controller when no app is on the page', () => {
    expect(validationTools(kitFor([])).validationSnapshot()).toEqual({ version: 2, controllers: [], more: 0, orphans: [] });
  });
});

describe('finding the controller', () => {
  const read = (define: (vm: any) => void, kit: object = {}) => {
    const { root, vm } = v2Page();
    define(vm);
    return [validationTools({ ...kitFor([v2Record(root)]), ...kit }).validationSnapshot().controllers.map((row) => row.property), findValidationController(vm) === undefined];
  };

  it('runs no getter of the app that is an own property', () => {
    const get = mock(() => 1);
    expect(read((vm) => Object.defineProperty(vm, 'total', { get, enumerable: true }))).toEqual([['validation'], false]);
    expect(get).not.toHaveBeenCalled();
  });

  it('finds a controller whose property a template observes', () => {
    const observe = (vm: any) => {
      DI.createContainer().register(Registration.instance(IPlatform, PLATFORM), DirtyChecker).get(IObserverLocator).getObserver(vm, 'validation').subscribe({ handleChange() {} });
      expect(Object.getOwnPropertyDescriptor(vm, 'validation')!.get).toBeFunction();
    };
    expect(read(observe)).toEqual([['validation'], false]);
  });

  it('still finds it with the hook of an older build', () => {
    expect(read(() => {}, { resultOf: undefined })).toEqual([['validation'], false]);
  });
});

describe('value of an error', () => {
  const errorsOf = (results: object[], kit: object = {}) => {
    const { root, vm } = v2Page();
    vm.validation.results = results;
    return validationTools({ ...kitFor([v2Record(root)]), ...kit }).validationSnapshot().controllers[0].errors;
  };
  const valueOf = (object: unknown, propertyName: string | undefined = 'name') => errorsOf([{ valid: false, propertyName, object, message: 'Wrong.', rule: new Rule('custom') }])[0].value;
  const accessor = (get: () => unknown, observer?: object) => Object.defineProperty({ ...(observer && { $observers: { name: observer } }) }, 'name', { get: observer ? Object.assign(get, { getObserver: () => observer }) : get, enumerable: true });

  it('previews what an own property holds, an empty text too', () => {
    expect([valueOf({ name: '' }), valueOf({ name: 'Al' }), valueOf({ name: 3 }), valueOf({ name: null }), valueOf({ name: { id: 1 } })]).toEqual(['""', '"Al"', '3', 'null', '{id: 1}']);
  });

  it('cuts a long value', () => {
    expect(valueOf({ name: 'x'.repeat(500) })).toBe(`"${'x'.repeat(58)}…`);
  });

  it('reads an observed property and a bindable from the observer of Aurelia 2', () => {
    const get = mock(() => 'from the getter');
    expect(valueOf(accessor(get, { getValue: () => 'Al' }))).toBe('"Al"');
    expect(get).not.toHaveBeenCalled();
  });

  it('follows the path of a rule on a nested property', () => {
    expect([valueOf({ address: { city: '' } }, 'address.city'), valueOf({ address: null }, 'address.city')]).toEqual(['""', undefined]);
  });

  it('runs no getter of the app', () => {
    const get = mock(() => 'computed');
    class Order { get name() { return get(); } }
    const v1 = Object.defineProperty(accessor(get), '__observers__', { value: { name: { dirtyChecker: {}, oldValue: 'old', getValue: get } } });
    expect([valueOf(accessor(get)), valueOf(accessor(get, { $get: get, getValue: get, handleChange() {} })), valueOf(new Order()), valueOf(v1)]).toEqual([undefined, undefined, undefined, undefined]);
    expect(get).not.toHaveBeenCalled();
  });

  it('reads an observed property and a bindable from the observer of Aurelia 1', () => {
    const get = mock(() => 'from the getter');
    const observed = Object.defineProperty(accessor(get), '__observers__', { value: { name: { currentValue: '' } } });
    class Field { get name() { return get(); } }
    const bindable = Object.defineProperty(new Field(), '__observers__', { value: { name: { currentValue: 'Al' } } });
    expect([valueOf(observed), valueOf(bindable)]).toEqual(['""', '"Al"']);
    expect(get).not.toHaveBeenCalled();
  });

  it('has none for an error without an object or a property', () => {
    expect([valueOf(null), valueOf(undefined), valueOf({ name: 'Al' }, null as any)]).toEqual([undefined, undefined, undefined]);
  });

  it('has none with the hook of an older build', () => {
    expect(errorsOf([{ valid: false, propertyName: 'name', object: { name: 'Al' }, message: 'Wrong.', rule: new Rule('custom') }], { valueText: undefined })).toEqual([{ property: 'name', message: 'Wrong.', rule: 'custom', value: undefined }]);
  });

  describe('of an @observable property', () => {
    const onClass = () => {
      class Order { name: unknown; }
      delete (Order.prototype as any).name;
      (observable('name') as any)(Order, { kind: 'class', name: 'Order' });
      return Object.create(Order.prototype);
    };
    const onField = (initial: unknown) => {
      const initializers: Array<(this: unknown) => void> = [];
      const init = (observable as any)(undefined, { kind: 'field', name: 'name', addInitializer: (fn: () => void) => initializers.push(fn) });
      const order: any = {};
      init.call(order, initial);
      initializers.forEach((fn) => fn.call(order));
      return order;
    };

    it('reads what Aurelia 2 stores for the class and for the field', () => {
      const [first, second] = [onClass(), onField('Bo')];
      expect([valueOf(first), valueOf(second)]).toEqual([undefined, undefined]);
      expect(['$observers' in first, '$observers' in second]).toEqual([false, false]);
      first.name = '';
      void second.name;
      expect([valueOf(first), valueOf(second)]).toEqual(['""', '"Bo"']);
      second.name = 'Cy';
      expect([valueOf(second), valueOf({ customer: second }, 'customer.name')]).toEqual(['"Cy"', '"Cy"']);
    });

    it('runs no getter that @computed of Aurelia 2 made, observed or not', () => {
      const run = mock(() => 'computed');
      class Order { first = 'Bo'; }
      const get = (computed as any)('first')(run, { kind: 'getter', name: 'name' });
      Object.defineProperty(Order.prototype, 'name', { get, configurable: true });
      const order = new Order();
      expect(valueOf(order)).toBeUndefined();
      DI.createContainer().register(Registration.instance(IPlatform, PLATFORM), DirtyChecker).get(IObserverLocator).getObserver(order, 'name');
      expect(Object.keys((order as any).$observers)).toContain('name');
      run.mockClear();
      expect(valueOf(order)).toBeUndefined();
      expect(run).not.toHaveBeenCalled();
    });

    // the shape that the decorators of aurelia-binding leave, for a run without the packages of the fixture
    const v1Observable = (stored?: unknown) => {
      const run = mock(function (this: any) { return this._name; });
      const get = Object.assign(run, { dependencies: ['_name'] });
      const proto = Object.defineProperties({}, {
        _name: { value: stored, configurable: true, enumerable: false, writable: true },
        name: { get, set() {}, configurable: true, enumerable: true },
      });
      return { order: Object.create(proto), run };
    };

    it('reads the hidden field of Aurelia 1, also while a view observes it', () => {
      const { order, run } = v1Observable();
      expect(valueOf(order)).toBeUndefined();
      Object.defineProperty(order, '_name', { value: 'Bo', configurable: true, enumerable: false, writable: true });
      expect(valueOf(order)).toBe('"Bo"');
      Object.defineProperty(order, '_name', { get: run, configurable: true });
      Object.defineProperty(order, '__observers__', { value: { _name: { currentValue: 'Cy' } } });
      expect(valueOf(order)).toBe('"Cy"');
      expect(['', null].map((stored) => valueOf(v1Observable(stored).order))).toEqual(['""', 'null']);
      expect(run).not.toHaveBeenCalled();
    });

    it('runs no getter with @computedFrom of Aurelia 1', () => {
      const run = mock(() => 'computed');
      class Order { _name = 'Bo'; }
      Object.defineProperty(Order.prototype, 'name', { get: Object.assign(run, { dependencies: ['_name'] }) });
      expect(valueOf(new Order())).toBeUndefined();
      expect(run).not.toHaveBeenCalled();
    });

    it.skipIf(!existsSync(V1_BINDING))('reads what the decorators of aurelia-binding store', async () => {
      const { observable: v1, computedFrom } = await import(V1_BINDING);
      class Order {}
      v1('name')(Order);
      const order: any = new Order();
      expect(valueOf(order)).toBeUndefined();
      order.name = 'Bo';
      expect(valueOf(order)).toBe('"Bo"');
      class Field {}
      Object.defineProperty(Field.prototype, 'name', v1(Field.prototype, 'name', { configurable: true, enumerable: true, writable: true, initializer: () => '' }));
      expect(valueOf(new Field())).toBe('""');
      const run = mock(() => 'computed');
      class Getter {}
      Object.defineProperty(Getter.prototype, 'name', computedFrom('first')(Getter.prototype, 'name', { get: run, configurable: true }));
      expect(valueOf(new Getter())).toBeUndefined();
      expect(run).not.toHaveBeenCalled();
    });
  });

  it('tells the tab when the value of a listed error changes', () => {
    const { root, vm } = v2Page();
    vm.validation.results = [{ valid: false, propertyName: 'name', object: vm, message: 'Name is required.', rule: new Rule('required') }];
    const tools = validationTools(kitFor([v2Record(root)]));
    tools.validationSnapshot();
    expect(tools.validationChanged()).toBe(false);
    vm.name = 'A';
    expect(tools.validationChanged()).toBe(true);
    tools.validationSnapshot();
    expect(tools.validationChanged()).toBe(false);
  });
});

describe('validationSnapshot on Aurelia 1', () => {
  it('reads __rules__, the behavior name as the field trigger and validateTrigger by name', () => {
    const el = input('name-input');
    const binding = { sourceExpression: { name: 'validateOnChange', args: [], expression: { name: 'name' } }, validatedOnce: false };
    class MyRenderer {}
    const vm: any = { name: '' };
    Object.defineProperty(vm, '__rules__', { value: [[{ property: { name: 'name' }, messageKey: 'required', when: null, sequence: 0, tag: undefined }]] });
    vm.controller = { bindings: new Map([[binding, { target: el, rules: undefined, propertyInfo: null }]]), renderers: [new MyRenderer()], results: [], objects: new Map([[{ constructor: class Person {} }, undefined]]), validateTrigger: 1, validate() {}, reset() {}, addObject() {} };
    const demo = { behavior: { elementName: 'plugin-demo' }, viewModel: vm, view: { controllers: [] } };
    const root = { behavior: { elementName: 'app' }, viewModel: {}, view: { controllers: [demo] } };
    const snapshot = validationTools(kitFor([{ version: 1, aurelia: { root } } as any])).validationSnapshot();
    expect(snapshot.version).toBe(1);
    expect(snapshot.orphans).toEqual([]);
    const [row] = snapshot.controllers;
    expect(row.component).toBe('plugin-demo');
    expect(row.property).toBe('controller');
    expect(row.trigger).toBe('blur');
    expect(row.renderers).toEqual(['MyRenderer']);
    expect(row.fields).toEqual([{ n: 0, property: 'name', element: 'input.name-input', trigger: 'change', rules: 'required' }]);
    expect(row.rules).toEqual([{ property: 'name', rule: 'required', sequence: 1, tag: '', when: false }]);
    expect(row.objects).toEqual([{ name: 'Person', rules: 0 }]);
  });
});
