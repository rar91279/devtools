import { describe, it, expect, beforeEach, afterEach, jest, mock, spyOn } from 'bun:test';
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
  const properties = (): Array<[string, unknown]> => hooks.getComponentByKey('user-card').properties.map((row: any) => [row.name, row.value]);

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install({}).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('gives an observed setter accessor a typed, editable row and an unread getter none', () => {
    const vm: any = new Card();
    vm.$observers = { displayName: {} };
    v2Card(vm);
    const row = computed('displayName').row;
    expect([row.name, row.type, row.value, row.canEdit]).toEqual(['displayName', 'string', 'Ann Lee', true]);
    expect(computed('initials').row).toBeUndefined();
    expect(computed('initials').pending).toBe(true);
  });

  it('makes a setter row holding an object not editable', () => {
    const el = v2Card(new Card());
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    const row = hooks.readComputed(id, 'home').row;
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
    expect(hooks.readComputed(id, 'displayName').row.value).toBe('Ada');
  });

  it('returns the message of a throwing setter and keeps the value', () => {
    const vm = new Card();
    const el = v2Card(vm);
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    expect(hooks.setPropertyPath(id, ['displayName'], 'boom')).toEqual({ error: 'read only now' });
    expect(hooks.readComputed(id, 'displayName').row.value).toBe('Ann Lee');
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

  it('lists an aurelia 2 class-level observable under Properties, not Computed', () => {
    class V2Card extends Card {}
    const get = Object.assign(function (this: any) { return this._status ?? 'active'; }, { getObserver: () => null });
    Object.defineProperty(V2Card.prototype, 'status', { get, set(this: any, v: string) { this._status = v; }, configurable: true });
    v2Card(new V2Card());
    expect(computed('status')).toBeUndefined();
    expect(properties().filter(([name]) => name === 'status')).toEqual([['status', 'active']]);
  });

  it('lists an aurelia 2 field-form observable once under Properties', () => {
    const vm: any = new Card();
    const get = Object.assign(function (this: any) { return this._step ?? 1; }, { getObserver: () => null });
    Object.defineProperty(vm, 'step', { get, set(this: any, v: number) { this._step = v; }, enumerable: true, configurable: true });
    v2Card(vm);
    expect(properties().filter(([name]) => name === 'step')).toEqual([['step', 1]]);
    expect(computed('step')).toBeUndefined();
  });

  describe('aurelia 1 @observable', () => {
    // the shape aurelia-binding observable() leaves on the prototype under tsc legacy decorators
    function observableCard() {
      class V1Card extends Card {
        stepChanges = 0;
        stepChanged() { this.stepChanges++; }
      }
      Reflect.defineProperty(V1Card.prototype, '_step', { configurable: true, enumerable: false, writable: true, value: undefined });
      const get = Object.assign(function (this: any) { return this._step; }, { dependencies: ['_step'] as unknown });
      Object.defineProperty(V1Card.prototype, 'step', {
        enumerable: true,
        configurable: true,
        get,
        set(this: any, value: number) {
          const old = this._step;
          if (value === old) return;
          this._step = value;
          Reflect.defineProperty(this, '_step', { enumerable: false });
          this.stepChanged(value, old);
        },
      });
      const vm: any = new V1Card();
      vm.step = 1;
      return { vm, get };
    }

    it('lists it under Properties with its value and not under Computed', () => {
      v1Card(observableCard().vm);
      const rows = properties();
      expect(rows.filter(([name]) => name.endsWith('step'))).toEqual([['step', 1]]);
      expect(hooks.getComputedProperties('user-card').map((row: any) => row.name)).toEqual(['displayName', 'initials', 'home']);
    });

    it('still lists it after a binding replaced get.dependencies', () => {
      const { vm, get } = observableCard();
      get.dependencies = { evaluate: () => 1 };
      v1Card(vm);
      expect(properties().filter(([name]) => name === 'step')).toEqual([['step', 1]]);
      expect(computed('step')).toBeUndefined();
    });

    it('edits it through the setter, so stepChanged runs', () => {
      const { vm } = observableCard();
      const el = v1Card(vm);
      const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
      expect(hooks.setPropertyPath(id, ['step'], 5)).toEqual({ ok: true });
      expect([vm.step, vm.stepChanges]).toEqual([5, 2]);
    });

    it('keeps a computedFrom getter with a setter and no twin under Computed', () => {
      class V1 { first = 'Ann'; }
      const get = Object.assign(function (this: any) { return this.first; }, { dependencies: ['first'] });
      Object.defineProperty(V1.prototype, 'fullName', { get, set() {}, configurable: true });
      v1Card(new V1());
      expect(properties().map(([name]) => name)).not.toContain('fullName');
      expect(computed('fullName').row.value).toBe('Ann');
    });

    it('runs no other getter to tell it apart', () => {
      let reads = 0;
      const { vm } = observableCard();
      Object.defineProperty(Object.getPrototypeOf(vm), 'expensive', { get() { reads++; return 1; }, configurable: true });
      v1Card(vm);
      properties();
      expect(reads).toBe(0);
    });
  });

  it('runs no getter-only and no unobserved getter on a section read', () => {
    let reads = 0;
    class Lazy {
      get report() { reads++; return 1; }
      get draft() { reads++; return 'x'; }
      set draft(_v: string) {}
    }
    v2Card(new Lazy());
    const rows = hooks.getComputedProperties('user-card');
    expect(reads).toBe(0);
    expect(rows.map((row: any) => [row.name, !!row.row, !!row.pending])).toEqual([['report', false, true], ['draft', false, true]]);
  });

  it('Observed getter: reads an observed getter-only accessor on a section read, as a row that cannot be edited', () => {
    const vm: any = new Card();
    vm.$observers = { initials: {} };
    v2Card(vm);
    const row = computed('initials');
    expect([row.value, row.type, row.pending, row.hasSetter]).toEqual(['"A"', 'string', undefined, false]);
    expect([row.row.value, row.row.canEdit]).toEqual(['A', false]);
  });

  it('gives the JSON of an object that a getter without a setter returns', () => {
    class Part {
      get total() { return { net: 1, items: [2] }; }
    }
    const id = hooks.getCustomElementInfo(v2Card(new Part()), false).customElementInfo.instanceId;
    const { row } = hooks.readComputed(id, 'total');
    expect([row.canExpand, row.canEdit]).toEqual([true, false]);
    expect(JSON.parse(hooks.copyValueForId(row.debugId)!)).toEqual({ net: 1, items: [2] });
  });

  it('Observed getter: reads an aurelia 1 computedFrom getter without a setter', () => {
    class V1 { first = 'Ann'; }
    const get = Object.assign(function (this: any) { return this.first.length; }, { dependencies: ['first'] });
    Object.defineProperty(V1.prototype, 'size', { get, configurable: true });
    v1Card(new V1());
    expect([computed('size').value, computed('size').type]).toEqual(['3', 'number']);
  });

  it('reads an observed accessor once on a section read', () => {
    let reads = 0;
    class Observed {
      get displayName() { reads++; return 'Ann'; }
      set displayName(_v: string) {}
    }
    const vm: any = new Observed();
    vm.$observers = { displayName: {} };
    v2Card(vm);
    expect(computed('displayName').row.value).toBe('Ann');
    expect(reads).toBe(1);
  });

  it('reads an aurelia 1 computedFrom getter and an aurelia 1 observed accessor', () => {
    class V1 {
      first = 'Ann';
      get plain() { return 'p'; }
      set plain(_v: string) {}
    }
    const get = Object.assign(function (this: any) { return this.first + ' Lee'; }, { dependencies: ['first'] });
    Object.defineProperty(V1.prototype, 'fullName', { get, set() {}, configurable: true });
    const vm: any = new V1();
    v1Card(vm);
    expect(computed('fullName').row.value).toBe('Ann Lee');
    expect(computed('plain').pending).toBe(true);
    vm.__observers__ = { plain: {} };
    expect(computed('plain').row.value).toBe('p');
  });

  it('reads one getter on request as a typed row', () => {
    let reads = 0;
    class Lazy {
      get draft() { reads++; return 'x'; }
      set draft(_v: string) {}
    }
    const el = v2Card(new Lazy());
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
    const entry = hooks.readComputed(id, 'draft');
    expect([entry.name, entry.type, entry.pending, entry.row.value, entry.row.canEdit, reads]).toEqual(['draft', 'string', undefined, 'x', true, 1]);
    expect(hooks.readComputed(id, 'missing')).toBeNull();
  });

  it('answers a stale instance id without scanning the page', () => {
    v2Card(new Card());
    const scan = spyOn(document, 'querySelectorAll');
    try {
      expect(hooks.getComputedProperties('aui-999')).toEqual([]);
      expect(scan).not.toHaveBeenCalled();
    } finally {
      scan.mockRestore();
      delete (document as any).querySelectorAll;
    }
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
