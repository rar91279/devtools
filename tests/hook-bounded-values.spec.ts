import { describe, it, expect, beforeEach, afterEach, jest } from 'bun:test';
import { install } from '@/hook/install';
import { serializePropertyValue } from '@/hook/property-watchers';

const big = () => Array.from({ length: 10000 }, (_, n) => ({ n }));
const cyclic = () => {
  const node: any = { name: 'root' };
  node.self = node;
  return node;
};

function mount(vm: Record<string, unknown>) {
  const el = document.createElement('my-item');
  const controller: any = { definition: { name: 'my-item', key: 'au:resource:custom-element:my-item', bindables: {} }, viewModel: { ...vm }, host: el };
  (el as any).$au = { 'au:resource:custom-element': controller };
  document.body.appendChild(el);
  return el;
}

describe('bounded property values', () => {
  let hooks: ReturnType<typeof install>['hooks'];
  let id: string;

  beforeEach(() => {
    jest.useFakeTimers();
    document.body.innerHTML = '';
    hooks = install(undefined as any).hooks;
    const el = mount({ items: big(), tree: cyclic(), label: 'one' });
    id = hooks.getCustomElementInfo(el, false).customElementInfo.instanceId;
  });

  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('serializePropertyValue keeps 50 items with the more mark and marks cycles', () => {
    const items = serializePropertyValue(big());
    expect(items.type).toBe('array');
    expect((items.value as unknown[]).length).toBe(51);
    expect((items.value as unknown[]).at(-1)).toBe('[...9950 more]');
    expect(serializePropertyValue(cyclic())).toEqual({ value: { name: 'root', self: '[Circular]' }, type: 'object' });
    expect(serializePropertyValue('a')).toEqual({ value: 'a', type: 'string' });
  });

  it('getPropertySnapshot answers bounded values', () => {
    const snapshot = hooks.getPropertySnapshot(id)!;
    const value = (name: string) => snapshot.properties.find((p) => p.name === name)!;
    expect(snapshot.componentKey).toBe(id);
    expect(String(value('items').value)).toStartWith('Array(10000)');
    expect(JSON.stringify(snapshot).length).toBeLessThan(2000);
    expect(value('label')).toEqual({ name: 'label', value: 'one', type: 'string' });
    expect(hooks.getPropertySnapshot('aui-missing')).toBeNull();
  });

  it('evaluateInComponentContext answers bounded values and keeps primitives as before', () => {
    const items = hooks.evaluateInComponentContext(id, 'this.items');
    expect(items.success).toBe(true);
    expect(items.type).toBe('array');
    expect(items.value.length).toBe(51);
    expect(hooks.evaluateInComponentContext(id, 'this.tree')).toEqual({ success: true, value: { name: 'root', self: '[Circular]' }, type: 'object' });
    expect(hooks.evaluateInComponentContext(id, 'this.label')).toEqual({ success: true, value: 'one', type: 'string' });
    expect(hooks.evaluateInComponentContext(id, 'null')).toEqual({ success: true, value: null, type: 'null' });
    expect(hooks.evaluateInComponentContext(id, 'undefined')).toEqual({ success: true, value: undefined, type: 'undefined' });
    expect(hooks.evaluateInComponentContext(id, 'function named() {}')).toEqual({ success: true, value: '[Function: named]', type: 'function' });
  });
});
