import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';

class Base {
  baseField = 1;
  save(): void {}
}

class Page extends Base {
  title = 'x';
  get total(): number {
    throw new Error('getters are not read');
  }
  load(): void {}
}

describe('getMemberNames', () => {
  let hooks: ReturnType<typeof install>['hooks'];

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('lists own fields, getters and the methods of the class chain, without reading getters', () => {
    const el = document.createElement('my-page');
    const controller: any = { definition: { name: 'my-page', key: 'au:resource:custom-element:my-page', bindables: {} }, viewModel: new Page(), host: el };
    (el as any).$au = { 'au:resource:custom-element': controller };
    document.body.appendChild(el);
    const id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;

    expect(hooks.getMemberNames(id)).toEqual([
      { name: 'baseField', fn: false },
      { name: 'load', fn: true },
      { name: 'save', fn: true },
      { name: 'title', fn: false },
      { name: 'total', fn: false },
    ]);
    expect(hooks.getMemberNames('aui-missing')).toEqual([]);

    controller.viewModel.user = { address: { city: 'Bonn' }, tags: ['a', 'b'] };
    expect(hooks.getMemberNames(id, ['user', 'address'])).toEqual([{ name: 'city', fn: false }]);
    const tags = hooks.getMemberNames(id, ['user', 'tags']);
    expect(tags.some((m: { name: string }) => m.name === '0')).toBe(false);
    expect(tags).toContainEqual({ name: 'map', fn: true });
    expect(hooks.getMemberNames(id, ['total'])).toEqual([]);
    expect(hooks.getMemberNames(id, ['nope', 'deeper'])).toEqual([]);
  });
});
