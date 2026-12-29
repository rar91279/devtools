import { describe, it, expect, mock, spyOn } from 'bun:test';
import { runInNewContext } from 'node:vm';
import { createFixture } from '@aurelia/testing';
import { tasksSettled } from '@aurelia/runtime';
import { IPlatform, PLATFORM, Registration } from 'aurelia';
import { createPropertyPaths } from '@/hook/property-path';

function setup(viewModel: Record<string, any> | null) {
  const setPropertyById = mock((_id: string, name: string, value: unknown) => {
    viewModel![name] = value;
    return { ok: true as const };
  });
  const paths = createPropertyPaths({ getController: (id) => (id === 'aui-1' && viewModel ? { viewModel } : null), setPropertyById });
  return { paths, setPropertyById };
}

describe('hook property paths', () => {
  describe('setPropertyPath', () => {
    it('changes an array item through splice', () => {
      const tags = ['a', 'x'];
      const splice = mock(Array.prototype.splice);
      Object.defineProperty(tags, 'splice', { value: splice });
      const { paths } = setup({ tags });
      expect(paths.setPropertyPath('aui-1', ['tags', 1], 'b')).toEqual({ ok: true });
      expect(splice).toHaveBeenCalledWith(1, 1, 'b');
      expect(tags).toEqual(['a', 'b']);
    });

    it('assigns an object key', () => {
      const vm = { users: [{ name: 'A' }] };
      const { paths } = setup(vm);
      expect(paths.setPropertyPath('aui-1', ['users', 0, 'name'], 'Ann')).toEqual({ ok: true });
      expect(vm.users[0].name).toBe('Ann');
    });

    it('delegates a top-level name to setPropertyById', () => {
      const { paths, setPropertyById } = setup({ count: 1 });
      expect(paths.setPropertyPath('aui-1', ['count'], 2)).toEqual({ ok: true });
      expect(setPropertyById).toHaveBeenCalledWith('aui-1', 'count', 2);
    });

    it('names the missing step with the dotted path', () => {
      const { paths } = setup({ users: [{ name: 'A' }, { name: 'B' }] });
      expect(paths.setPropertyPath('aui-1', ['users', 5, 'name'], 'x')).toEqual({ error: 'The value at users[5].name is no longer there' });
    });

    it('refuses a Map parent', () => {
      const { paths } = setup({ lookup: new Map([['a', 1]]) });
      expect(paths.setPropertyPath('aui-1', ['lookup', 'a'], 2)).toEqual({ error: 'This value cannot be changed here' });
    });

    it('refuses a Set, a getter-only property and a frozen parent', () => {
      const withGetter = Object.defineProperty({}, 'total', { get: () => 1, enumerable: true });
      const { paths } = setup({ items: new Set([1]), withGetter, frozen: Object.freeze({ a: 1 }) });
      const refused = { error: 'This value cannot be changed here' };
      expect(paths.setPropertyPath('aui-1', ['items', 0], 2)).toEqual(refused);
      expect(paths.setPropertyPath('aui-1', ['withGetter', 'total'], 2)).toEqual(refused);
      expect(paths.setPropertyPath('aui-1', ['frozen', 'a'], 2)).toEqual(refused);
    });

    it('changes a value of a sealed object, a sealed array and one that only cannot grow', () => {
      const vm = { sealed: Object.seal({ a: 1 }), list: Object.seal(['a', 'b']), closed: Object.preventExtensions({ a: 1 }) };
      const { paths } = setup(vm);
      expect(paths.setPropertyPath('aui-1', ['sealed', 'a'], 2)).toEqual({ ok: true });
      expect(paths.setPropertyPath('aui-1', ['list', 0], 'x')).toEqual({ ok: true });
      expect(paths.setPropertyPath('aui-1', ['closed', 'a'], 2)).toEqual({ ok: true });
      expect(vm).toEqual({ sealed: { a: 2 }, list: ['x', 'b'], closed: { a: 2 } });
    });

    it('adds and deletes nothing in a sealed or frozen value, and leaves its items as they are', () => {
      for (const close of [Object.seal, Object.freeze]) {
        const vm = { data: close({ a: 1 }), list: close(['a', 'b', 'c']) };
        const { paths } = setup(vm);
        const refused = { error: 'This value cannot be changed here' };
        expect(paths.deletePropertyEntry('aui-1', ['data', 'a'])).toEqual(refused);
        expect(paths.deletePropertyEntry('aui-1', ['list', 0])).toEqual(refused);
        expect(paths.addPropertyEntry('aui-1', ['data'], 'b', 2)).toEqual(refused);
        expect(paths.addPropertyEntry('aui-1', ['list'], null, 'd')).toEqual(refused);
        expect(vm).toEqual({ data: { a: 1 }, list: ['a', 'b', 'c'] });
      }
    });

    it('deletes a field of an object that only cannot grow', () => {
      const vm = { closed: Object.preventExtensions({ a: 1, b: 2 }) };
      expect(setup(vm).paths.deletePropertyEntry('aui-1', ['closed', 'a'])).toEqual({ ok: true });
      expect(vm.closed).toEqual({ b: 2 } as any);
    });

    it('answers a detached component', () => {
      const { paths } = setup(null);
      expect(paths.setPropertyPath('aui-1', ['a', 'b'], 1)).toEqual({ error: 'This component is no longer on the page.' });
    });

    it('turns a throwing setter into an error', () => {
      const target = Object.defineProperty({}, 'v', { get: () => 1, set: () => { throw new Error('nope'); } });
      const { paths } = setup({ target });
      expect(paths.setPropertyPath('aui-1', ['target', 'v'], 2)).toEqual({ error: 'nope' });
    });
  });

  describe('addPropertyEntry', () => {
    it('pushes onto an array and ignores the key', () => {
      const vm = { tags: ['a'] as unknown[] };
      const { paths } = setup(vm);
      expect(paths.addPropertyEntry('aui-1', ['tags'], null, 42)).toEqual({ ok: true });
      expect(vm.tags).toEqual(['a', 42]);
    });

    it('adds a new key to a plain object', () => {
      const vm: Record<string, any> = { user: { name: 'A' } };
      const { paths } = setup(vm);
      expect(paths.addPropertyEntry('aui-1', ['user'], 'role', 'admin')).toEqual({ ok: true });
      expect(vm.user.role).toBe('admin');
    });

    it('refuses an existing key', () => {
      const { paths } = setup({ user: { role: 'x' } });
      expect(paths.addPropertyEntry('aui-1', ['user'], 'role', 'y')).toEqual({ error: 'A property named role already exists' });
    });

    it('names a missing target', () => {
      const { paths } = setup({});
      expect(paths.addPropertyEntry('aui-1', ['gone', 0], null, 1)).toEqual({ error: 'The value at gone[0] is no longer there' });
    });
  });

  describe('deletePropertyEntry', () => {
    it('splices an array item', () => {
      const vm = { users: ['a', 'b', 'c'] };
      const { paths } = setup(vm);
      expect(paths.deletePropertyEntry('aui-1', ['users', 1])).toEqual({ ok: true });
      expect(vm.users).toEqual(['a', 'c']);
    });

    it('deletes an object key', () => {
      const vm: Record<string, any> = { user: { name: 'A', role: 'x' } };
      const { paths } = setup(vm);
      expect(paths.deletePropertyEntry('aui-1', ['user', 'role'])).toEqual({ ok: true });
      expect('role' in vm.user).toBe(false);
    });

    it('splices on an Aurelia 1 view-model double', () => {
      const items = ['a', 'b'];
      const splice = mock(Array.prototype.splice);
      Object.defineProperty(items, 'splice', { value: splice });
      const behaviorController = { behavior: { properties: [] }, viewModel: { items } };
      const paths = createPropertyPaths({ getController: () => behaviorController, setPropertyById: mock() });
      expect(paths.deletePropertyEntry('aui-1', ['items', 0])).toEqual({ ok: true });
      expect(splice).toHaveBeenCalledWith(0, 1);
    });

    it('refuses a top-level name and a frozen parent', () => {
      const { paths } = setup({ count: 1, frozen: Object.freeze({ a: 1 }) });
      expect(paths.deletePropertyEntry('aui-1', ['count'])).toEqual({ error: 'This value cannot be changed here' });
      expect(paths.deletePropertyEntry('aui-1', ['frozen', 'a'])).toEqual({ error: 'This value cannot be changed here' });
    });
  });

  describe('Map and Set entries', () => {
    function entries(viewModel: Record<string, any>) {
      const shown = new Map<number, { owner: unknown; key: unknown }>();
      const paths = createPropertyPaths({ getController: () => ({ viewModel }), setPropertyById: mock(), resolveEntry: (id) => shown.get(id) ?? null });
      const show = (id: number, owner: unknown, key: unknown) => shown.set(id, { owner, key });
      return { paths, show };
    }

    it('edits a Map entry value through Map.prototype.set with the original key', () => {
      const roleCounts = new Map([['user', 1], ['admin', 2]]);
      const set = spyOn(roleCounts, 'set');
      const { paths, show } = entries({ roleCounts });
      show(7, roleCounts, 'admin');
      expect(paths.setPropertyPath('aui-1', ['roleCounts', { entry: 1, id: 7 }, 'value'], 5)).toEqual({ ok: true });
      expect(set).toHaveBeenCalledWith('admin', 5);
      expect([...roleCounts]).toEqual([['user', 1], ['admin', 5]]);
    });

    it('matches object keys by identity', () => {
      const a = { id: 1 };
      const b = { id: 1 };
      const byKey = new Map([[a, 'x'], [b, 'y']]);
      const { paths, show } = entries({ byKey });
      show(3, byKey, b);
      expect(paths.setPropertyPath('aui-1', ['byKey', { entry: 1, id: 3 }, 'value'], 'z')).toEqual({ ok: true });
      expect(byKey.get(a)).toBe('x');
      expect(byKey.get(b)).toBe('z');
    });

    it('answers no longer there and writes nothing when the key is gone, the id is unknown or belongs to another Map', () => {
      const roleCounts = new Map([['user', 1], ['admin', 2], ['guest', 3]]);
      const other = new Map([['guest', 9]]);
      const { paths, show } = entries({ roleCounts });
      show(4, roleCounts, 'owner');
      show(5, other, 'guest');
      const gone = { error: 'The value at roleCounts[2].value is no longer there' };
      expect(paths.setPropertyPath('aui-1', ['roleCounts', { entry: 2, id: 4 }, 'value'], 0)).toEqual(gone);
      expect(paths.setPropertyPath('aui-1', ['roleCounts', { entry: 2, id: 99 }, 'value'], 0)).toEqual(gone);
      expect(paths.setPropertyPath('aui-1', ['roleCounts', { entry: 2, id: 5 }, 'value'], 0)).toEqual(gone);
      expect(paths.deletePropertyEntry('aui-1', ['roleCounts', { entry: 2, id: 4 }])).toEqual({ error: 'The value at roleCounts[2] is no longer there' });
      expect([...roleCounts.values()]).toEqual([1, 2, 3]);
    });

    it('refuses a plain step into a Map or Set, and an edited key or Set item', () => {
      const lookup = new Map([['a', 1]]);
      const items = new Set(['x']);
      const { paths, show } = entries({ lookup, items });
      show(1, lookup, 'a');
      show(2, items, 'x');
      const refused = { error: 'This value cannot be changed here' };
      expect(paths.setPropertyPath('aui-1', ['lookup', 'a'], 2)).toEqual(refused);
      expect(paths.setPropertyPath('aui-1', ['items', 0], 2)).toEqual(refused);
      expect(paths.setPropertyPath('aui-1', ['lookup', { entry: 0, id: 1 }, 'key'], 'b')).toEqual(refused);
      expect(paths.setPropertyPath('aui-1', ['items', { entry: 0, id: 2 }], 'y')).toEqual(refused);
      expect(paths.deletePropertyEntry('aui-1', ['lookup', 'a'])).toEqual(refused);
    });

    it('changes a frozen Map and a frozen Set, which can still change', () => {
      const lookup = Object.freeze(new Map([['a', 1], ['b', 2]]));
      const items = Object.freeze(new Set(['x']));
      const { paths, show } = entries({ lookup, items });
      show(1, lookup, 'a');
      show(2, lookup, 'b');
      expect(paths.setPropertyPath('aui-1', ['lookup', { entry: 0, id: 1 }, 'value'], 5)).toEqual({ ok: true });
      expect(paths.deletePropertyEntry('aui-1', ['lookup', { entry: 1, id: 2 }])).toEqual({ ok: true });
      expect(paths.addPropertyEntry('aui-1', ['lookup'], 'c', 3)).toEqual({ ok: true });
      expect(paths.addPropertyEntry('aui-1', ['items'], null, 'y')).toEqual({ ok: true });
      expect([[...lookup], [...items]]).toEqual([[['a', 5], ['c', 3]], ['x', 'y']] as any);
    });

    it('edits inside an object value of a Map entry and of a Set item', () => {
      const user = { name: 'A' };
      const users = new Map([['u1', user]]);
      const picked = new Set([user]);
      const { paths, show } = entries({ users, picked });
      show(1, users, 'u1');
      show(2, picked, user);
      expect(paths.setPropertyPath('aui-1', ['users', { entry: 0, id: 1 }, 'value', 'name'], 'B')).toEqual({ ok: true });
      expect(paths.setPropertyPath('aui-1', ['picked', { entry: 0, id: 2 }, 'name'], 'C')).toEqual({ ok: true });
      expect(user.name).toBe('C');
    });

    it('adds a Map entry through set, replacing the value of an existing key', () => {
      const roleCounts = new Map([['admin', 2]]);
      const set = spyOn(roleCounts, 'set');
      const { paths } = entries({ roleCounts });
      expect(paths.addPropertyEntry('aui-1', ['roleCounts'], 'owner', 1)).toEqual({ ok: true });
      expect(paths.addPropertyEntry('aui-1', ['roleCounts'], 'admin', 7)).toEqual({ ok: true });
      expect(set.mock.calls).toEqual([['owner', 1], ['admin', 7]]);
      expect([...roleCounts]).toEqual([['admin', 7], ['owner', 1]]);
    });

    it('deletes a Map entry by its original key', () => {
      const key = { id: 1 };
      const byKey = new Map<unknown, number>([[{ id: 1 }, 1], [key, 2]]);
      const remove = spyOn(byKey, 'delete');
      const { paths, show } = entries({ byKey });
      show(8, byKey, key);
      expect(paths.deletePropertyEntry('aui-1', ['byKey', { entry: 1, id: 8 }])).toEqual({ ok: true });
      expect(remove).toHaveBeenCalledWith(key);
      expect(byKey.size).toBe(1);
      expect(byKey.has(key)).toBe(false);
    });

    it('adds and deletes a Set item through add and delete', () => {
      const tags = new Set(['a']);
      const add = spyOn(tags, 'add');
      const remove = spyOn(tags, 'delete');
      const { paths, show } = entries({ tags });
      expect(paths.addPropertyEntry('aui-1', ['tags'], null, 'x')).toEqual({ ok: true });
      show(2, tags, 'x');
      expect(paths.deletePropertyEntry('aui-1', ['tags', { entry: 1, id: 2 }])).toEqual({ ok: true });
      expect(add).toHaveBeenCalledWith('x');
      expect(remove).toHaveBeenCalledWith('x');
      expect([...tags]).toEqual(['a']);
    });
  });
  describe('setDatePath', () => {
    it('hands a new Date to setPropertyById and leaves the old one unchanged', () => {
      const old = new Date(Date.UTC(2026, 11, 7, 10));
      const { paths, setPropertyById } = setup({ createdAt: old });
      expect(paths.setDatePath('aui-1', ['createdAt'], 0)).toEqual({ ok: true });
      const written = setPropertyById.mock.calls[0][2] as Date;
      expect(written).toBeInstanceOf(Date);
      expect(written.getTime()).toBe(0);
      expect(written === old).toBe(false);
      expect(old.getTime()).toBe(Date.UTC(2026, 11, 7, 10));
    });

    it('replaces a nested array item through splice', () => {
      const dates = [new Date(1), new Date(2)];
      const splice = mock(Array.prototype.splice);
      Object.defineProperty(dates, 'splice', { value: splice });
      const { paths } = setup({ dates });
      expect(paths.setDatePath('aui-1', ['dates', 1], 0)).toEqual({ ok: true });
      expect(splice.mock.calls[0][0]).toBe(1);
      expect(splice.mock.calls[0][1]).toBe(1);
      expect((splice.mock.calls[0][2] as Date).getTime()).toBe(0);
    });

    it('builds the Date in the realm of the old value and keeps a subclass', () => {
      class Deadline extends Date {}
      const framed = runInNewContext('new Date(5)');
      const vm = { framed, due: new Deadline(5), holder: { at: new Date(5) } };
      const { paths } = setup(vm);
      expect(paths.setDatePath('aui-1', ['framed'], 0)).toEqual({ ok: true });
      expect(paths.setDatePath('aui-1', ['due'], 0)).toEqual({ ok: true });
      expect(paths.setDatePath('aui-1', ['holder', 'at'], 7)).toEqual({ ok: true });
      expect(vm.framed instanceof Date).toBe(false);
      expect(Object.getPrototypeOf(vm.framed)).toBe(Object.getPrototypeOf(framed));
      expect(vm.framed.getTime()).toBe(0);
      expect(vm.due).toBeInstanceOf(Deadline);
      expect(vm.due.getTime()).toBe(0);
      expect(vm.holder.at.getTime()).toBe(7);
    });

    it('updates a rendered binding that reads the date', async () => {
      const { appHost, component, tearDown } = createFixture('<time>${createdAt.toISOString()}</time>', class { createdAt = new Date(0); }, [Registration.instance(IPlatform, PLATFORM)]);
      const { paths } = setup(component as any);
      expect(paths.setDatePath('aui-1', ['createdAt'], Date.UTC(2026, 11, 8, 10))).toEqual({ ok: true });
      await tasksSettled();
      expect(appHost.textContent).toBe('2026-12-08T10:00:00.000Z');
      await tearDown();
    });

    it('refuses a bad time and a value that is no longer a date, writing nothing', () => {
      const { paths, setPropertyById } = setup({ createdAt: new Date(0), note: 'x', nested: { note: 'x' } });
      expect(paths.setDatePath('aui-1', ['createdAt'], NaN)).toEqual({ error: 'Enter a valid date' });
      expect(paths.setDatePath('aui-1', ['createdAt'], 9e15)).toEqual({ error: 'Enter a valid date' });
      expect(paths.setDatePath('aui-1', ['note'], 0)).toEqual({ error: 'This value is no longer a date' });
      expect(paths.setDatePath('aui-1', ['nested', 'note'], 0)).toEqual({ error: 'This value is no longer a date' });
      expect(paths.setDatePath('aui-1', ['gone', 'x'], 0)).toEqual({ error: 'The value at gone.x is no longer there' });
      expect(setPropertyById).not.toHaveBeenCalled();
    });
  });
});
