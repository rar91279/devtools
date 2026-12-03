import { describe, it, expect, beforeEach, mock } from 'bun:test';
import { createConsoleRefs } from '@/hook/console-refs';
import type { ConsoleLogTarget } from '@/shared/types';

class A {}
class B {}

describe('createConsoleRefs', () => {
  let win: any;
  let registry: Map<string, any>;
  let pageLog: ReturnType<typeof mock>;
  let refs: ReturnType<typeof createConsoleRefs>;

  const getController = (id: string) => registry.get(id) ?? null;
  const resolveRoot = (target: ConsoleLogTarget) => {
    const vm = 'componentId' in target ? getController(target.componentId)?.viewModel : undefined;
    return vm === undefined ? { error: 'detached' } : { root: vm };
  };
  const create = () => createConsoleRefs({ win, getController, resolveRoot, pageLog });

  beforeEach(() => {
    win = {};
    pageLog = mock();
    registry = new Map();
    for (let i = 1; i <= 7; i++) {
      registry.set(`aui-${i}`, { definition: { name: `c${i}` }, viewModel: i === 1 ? new A() : i === 2 ? new B() : { n: i } });
    }
    refs = create();
  });

  describe('slots', () => {
    it('puts the latest selection in $au0 and the previous in $au1', () => {
      refs.select('aui-1');
      refs.select('aui-2');

      expect(win.$au0).toBe(registry.get('aui-2').viewModel);
      expect(win.$au1).toBe(registry.get('aui-1').viewModel);
      expect(refs.slots()).toEqual(['aui-2', 'aui-1', null, null, null]);
    });

    it('moves a re-selected component to the front without a duplicate', () => {
      refs.select('aui-1');
      refs.select('aui-2');
      const slots = refs.select('aui-1');

      expect(slots).toEqual(['aui-1', 'aui-2', null, null, null]);
      expect(win.$au0).toBe(registry.get('aui-1').viewModel);
      expect(win.$au2).toBeUndefined();
    });

    it('holds at most five, dropping the oldest', () => {
      for (let i = 1; i <= 6; i++) refs.select(`aui-${i}`);

      expect(refs.slots()).toEqual(['aui-6', 'aui-5', 'aui-4', 'aui-3', 'aui-2']);
      expect(win.$au4).toBe(registry.get('aui-2').viewModel);
    });

    it('reads a detached component as undefined and keeps the other positions', () => {
      refs.select('aui-1');
      refs.select('aui-2');
      refs.select('aui-3');
      registry.delete('aui-2');

      expect(win.$au1).toBeUndefined();
      expect(win.$au0).toBe(registry.get('aui-3').viewModel);
      expect(win.$au2).toBe(registry.get('aui-1').viewModel);
      expect(refs.slots()).toEqual(['aui-3', 'aui-2', 'aui-1', null, null]);
    });

    it('leaves a page-owned slot alone and reports it as null', () => {
      win = { $au2: 'mine' };
      refs = create();
      refs.select('aui-1');
      refs.select('aui-2');
      refs.select('aui-3');

      expect(win.$au2).toBe('mine');
      expect(refs.slots()[2]).toBeNull();
      expect(win.$au0).toBe(registry.get('aui-3').viewModel);
      expect(win.$au1).toBe(registry.get('aui-2').viewModel);
    });

    it('replaces its own getters on reinstall', () => {
      refs.select('aui-1');
      const again = create();
      again.select('aui-2');

      expect(win.$au0).toBe(registry.get('aui-2').viewModel);
      expect(again.slots()[0]).toBe('aui-2');
    });

    it('defines non-enumerable globals and never a bare $au', () => {
      refs.select('aui-1');

      expect('$au' in win).toBe(false);
      expect(Object.keys(win)).toEqual([]);
    });

    it('works with a v1-shaped controller', () => {
      const vm = { message: 'v1' };
      registry.set('aui-9', { viewModel: vm });
      refs.select('aui-9');

      expect(win.$au0).toBe(vm);
    });
  });

  describe('log', () => {
    const component = (id: string): ConsoleLogTarget => ({ kind: 'component', componentId: id });

    it('logs the label and the live value once', () => {
      registry.get('aui-3').viewModel.count = 3;

      expect(refs.log(component('aui-3'), ['count'], '<counter>.count')).toEqual({ ok: true, found: true });
      expect(pageLog.mock.calls).toEqual([['<counter>.count', 3]]);
    });

    it('logs the identical object', () => {
      const user = { name: 'x' };
      registry.get('aui-3').viewModel.user = user;
      refs.log(component('aui-3'), ['user'], 'l');

      expect(pageLog.mock.calls[0][1]).toBe(user);
    });

    it('logs the root itself for an empty path', () => {
      refs.log(component('aui-1'), [], '<a>');

      expect(pageLog.mock.calls[0][1]).toBe(registry.get('aui-1').viewModel);
    });

    it('walks objects, arrays, Maps and Sets', () => {
      const deep = { v: 1 };
      registry.get('aui-3').viewModel.data = { list: [new Map([['k', new Set(['a', deep])]])] };

      expect(refs.log(component('aui-3'), ['data', 'list', 0, 'k', 1, 'v'], 'l')).toEqual({ ok: true, found: true });
      expect(pageLog.mock.calls[0][1]).toBe(1);
    });

    it('logs undefined for a missing step and reports found: false', () => {
      expect(refs.log(component('aui-3'), ['gone', 'deeper'], '<c>.gone.deeper')).toEqual({ ok: true, found: false });
      expect(pageLog.mock.calls).toEqual([['<c>.gone.deeper', undefined]]);
    });

    it('returns detached and logs nothing for a missing root', () => {
      expect(refs.log(component('aui-99'), ['count'], 'l')).toEqual({ error: 'detached' });
      expect(pageLog).not.toHaveBeenCalled();
    });

    it('reports found: false and does not throw for a throwing getter', () => {
      Object.defineProperty(registry.get('aui-3').viewModel, 'bad', { get() { throw new Error('boom'); } });

      expect(refs.log(component('aui-3'), ['bad', 'x'], 'l')).toEqual({ ok: true, found: false });
      expect(pageLog.mock.calls).toEqual([['l', undefined]]);
    });

    it('returns an error instead of throwing when the root lookup throws', () => {
      const throwing = createConsoleRefs({ win: {}, getController, resolveRoot: () => { throw new Error('nope'); }, pageLog });

      expect(throwing.log(component('aui-1'), [], 'l')).toEqual({ error: 'nope' });
    });
  });
});
