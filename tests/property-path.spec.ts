import { describe, it, expect, mock } from 'bun:test';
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

    it('answers a detached component', () => {
      const { paths } = setup(null);
      expect(paths.setPropertyPath('aui-1', ['a', 'b'], 1)).toEqual({ error: 'Component is detached' });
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

    it('refuses a Map target and names a missing target', () => {
      const { paths } = setup({ lookup: new Map() });
      expect(paths.addPropertyEntry('aui-1', ['lookup'], 'a', 1)).toEqual({ error: 'This value cannot be changed here' });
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
});
