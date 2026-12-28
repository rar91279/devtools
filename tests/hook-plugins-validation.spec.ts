import { describe, it, expect, mock } from 'bun:test';
import { validationTools, MAX_CONTROLLERS, MAX_FIELDS } from '@/hook-plugins/validation';
import type { AppRecord } from '@/hook/apps';
import { KIT_HELPERS } from './plugin-kit';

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

describe('value of an error', () => {
  const errorsOf = (results: object[], kit: object = {}) => {
    const { root, vm } = v2Page();
    vm.validation.results = results;
    return validationTools({ ...kitFor([v2Record(root)]), ...kit }).validationSnapshot().controllers[0].errors;
  };
  const valueOf = (object: unknown, propertyName: string | undefined = 'name') => errorsOf([{ valid: false, propertyName, object, message: 'Wrong.', rule: new Rule('custom') }])[0].value;
  const accessor = (get: () => unknown, observer?: object) => Object.defineProperty({}, 'name', { get: observer ? Object.assign(get, { getObserver: () => observer }) : get, enumerable: true });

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
    expect([valueOf(accessor(get)), valueOf(accessor(get, { $get: get, getValue: get })), valueOf(new Order()), valueOf(v1)]).toEqual([undefined, undefined, undefined, undefined]);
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
