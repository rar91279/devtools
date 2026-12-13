import { describe, it, expect, beforeEach, afterEach, jest, mock } from 'bun:test';
import { install } from '@/hook/install';

class Card {
  name = 'Ann Lee';
  address: object = { city: 'Bern' };
  get displayName() {
    return this.name;
  }
  set displayName(value: string) {
    if (value === 'boom') throw new Error('read only now');
    this.name = value;
  }
  get initials() {
    return this.name.slice(0, 1);
  }
  get home() {
    return this.address;
  }
  set home(value: object) {
    this.address = value;
  }
}

function v2Card(vm: any) {
  const el = document.createElement('user-card');
  const controller: any = { definition: { name: 'user-card', key: 'au:resource:custom-element:user-card', bindables: {} }, viewModel: vm, host: el, isActive: true };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return el;
}

function v1Card(vm: any) {
  const el = document.createElement('user-card');
  (el as any).au = { controller: { behavior: { elementName: 'user-card', properties: [] }, viewModel: vm, view: {} } };
  document.body.appendChild(el);
  return el;
}

describe('computed setter rows', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  const computed = (name: string) => hooks.getComputedProperties('user-card').find((row: any) => row.name === name);

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install({}).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('gives a setter accessor a typed, editable row and a getter-only accessor none', () => {
    v2Card(new Card());
    const row = computed('displayName').row;
    expect([row.name, row.type, row.value, row.canEdit]).toEqual(['displayName', 'string', 'Ann Lee', true]);
    expect(computed('initials').row).toBeUndefined();
  });

  it('makes a setter row holding an object not editable', () => {
    v2Card(new Card());
    const row = computed('home').row;
    expect([row.type, row.canEdit, row.canExpand]).toEqual(['object', false, true]);
  });

  it('writes an aurelia 2 accessor through its observer', () => {
    const vm: any = new Card();
    const setValue = mock((value: string) => { vm.displayName = value; });
    vm.$observers = { displayName: { setValue } };
    const el = v2Card(vm);
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    expect(hooks.setPropertyPath(id, ['displayName'], 'Ada')).toEqual({ ok: true });
    expect(setValue.mock.calls).toEqual([['Ada']]);
    expect(computed('displayName').row.value).toBe('Ada');
  });

  it('runs the setter of an aurelia 1 accessor', () => {
    const vm = new Card();
    const el = v1Card(vm);
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    expect(hooks.setPropertyPath(id, ['displayName'], 'Ada')).toEqual({ ok: true });
    expect(vm.name).toBe('Ada');
    expect(computed('displayName').row.value).toBe('Ada');
  });

  it('returns the message of a throwing setter and keeps the value', () => {
    const vm = new Card();
    const el = v2Card(vm);
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    expect(hooks.setPropertyPath(id, ['displayName'], 'boom')).toEqual({ error: 'read only now' });
    expect(computed('displayName').row.value).toBe('Ann Lee');
  });

it('lists no aurelia 1 bindable accessor, marked by get.getObserver or named in behavior.properties', () => {
    class V1Card extends Card {}
    const get = Object.assign(function (this: any) { return this._email; }, { getObserver: () => null });
    Object.defineProperty(V1Card.prototype, 'email', { get, set(this: any, v: string) { this._email = v; }, configurable: true });
    Object.defineProperty(V1Card.prototype, 'role', { get: () => 'user', set() {}, configurable: true });
    const el = document.createElement('user-card');
    (el as any).au = { controller: { behavior: { elementName: 'user-card', properties: [{ name: 'role' }] }, viewModel: new V1Card(), view: {} } };
    document.body.appendChild(el);
    expect(hooks.getComputedProperties('user-card').map((row: any) => row.name)).toEqual(['displayName', 'initials', 'home']);
  });

  it('lists no aurelia 2 definition bindable that has a class accessor', () => {
    const el = v2Card(new Card());
    (el as any).$au['au:resource:custom-element'].definition.bindables = { home: { name: 'home' } };
    expect(hooks.getComputedProperties('user-card').map((row: any) => row.name)).toEqual(['displayName', 'initials']);
  });


  it('keeps the debug lookup bounded over repeated reads', () => {
    const lookup: Record<number, unknown> = {};
    hooks = install(lookup).hooks;
    v2Card(new Card());
    hooks.getComputedProperties('user-card');
    const size = Object.keys(lookup).length;
    for (let i = 0; i < 100; i++) hooks.getComputedProperties('user-card');
    expect(Object.keys(lookup).length).toBe(size);
  });
});
