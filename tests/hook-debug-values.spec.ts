import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';

function component(name: string, vmProps: Record<string, unknown>) {
  const el = document.createElement(name);
  const controller: any = {
    definition: { name, key: `au:resource:custom-element:${name}`, bindables: {} },
    viewModel: { ...vmProps },
    host: el,
    isActive: true,
  };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return { el, controller };
}

describe('hook debug value lookup', () => {
  let lookup: Record<number, any>;
  let hooks: ReturnType<typeof install>['hooks'];
  const read = (el: Element) => hooks.getCustomElementInfo(el, false).customElementInfo;
  const row = (el: Element, name: string) => read(el).properties.find((p: any) => p.name === name);
  const size = () => Object.keys(lookup).length;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    lookup = {};
    hooks = install(lookup).hooks;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('keeps the lookup size constant over 1000 re-reads of one component', () => {
    const { el } = component('re-read', { user: { name: 'Ann' }, count: 1 });
    read(el);
    const after = size();
    for (let i = 0; i < 1000; i++) read(el);
    expect(size()).toBe(after);
    expect(row(el, 'user').debugId).toBe(row(el, 'user').debugId);
  });

  it('keeps the entries of the last 16 components read only', () => {
    const els = Array.from({ length: 20 }, (_, i) => component(`comp-${i}`, { value: { i } }).el);
    const ids = els.map((el) => row(el, 'value').debugId);
    expect(hooks.getExpandedDebugValueForId(ids[0])).toBeNull();
    expect(hooks.getExpandedDebugValueForId(ids[3])).toBeNull();
    expect(hooks.getExpandedDebugValueForId(ids[4])!.properties.map((p: any) => p.name)).toEqual(['i']);
    expect(hooks.getExpandedDebugValueForId(ids[19])!.properties.map((p: any) => p.name)).toEqual(['i']);
  });

  it('keeps an expanded child expandable after 10 re-reads', () => {
    const { el } = component('deep', { user: { address: { city: 'Bern' } } });
    const user = hooks.getExpandedDebugValueForId(row(el, 'user').debugId)!;
    const address = user.properties.find((p: any) => p.name === 'address');
    for (let i = 0; i < 10; i++) read(el);
    expect(hooks.getExpandedDebugValueForId(address.debugId)!.properties.map((p: any) => p.name)).toEqual(['city']);
  });

  it('drops the entries of a removed component when Check collects', () => {
    const { el, controller } = component('gone-soon', { user: { name: 'Ann' } });
    const { el: kept } = component('stays', { user: { name: 'Bo' } });
    const goneId = row(el, 'user').debugId;
    const keptId = row(kept, 'user').debugId;
    controller.isActive = false;
    hooks.collectLeakGarbage();
    expect(lookup[goneId]).toBeUndefined();
    expect(lookup[keptId]).toBeDefined();
  });

  it('expands and copies an unknown id to null', () => {
    expect(hooks.getExpandedDebugValueForId(123456)).toBeNull();
    expect(hooks.copyValueForId(123456)).toBeNull();
  });
});
