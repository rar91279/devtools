import { describe, it, expect } from 'bun:test';
import { createTemplateSnapshots } from '@/hook/template-snapshot';

const { extractTemplateSnapshot } = createTemplateSnapshots({ detectControllerVersion: () => 2, formatPreview: (value) => JSON.stringify(value) }) as any;

const repeatOf = (items: unknown) => {
  const forOf = { $kind: 'ForOfStatement', declaration: { $kind: 'BindingIdentifier', name: 'x' }, iterable: { $kind: 'AccessScope', name: 'xs', ancestor: 0 } };
  const repeat = { vmKind: 'customAttribute', definition: { name: 'repeat' }, viewModel: { local: 'x', forOf, items }, children: [] };
  return extractTemplateSnapshot({ vmKind: 'customElement', definition: { name: 'app' }, bindings: [], children: [repeat] }).controllers[0];
};

describe('Template section repeat items', () => {
  it('reads arrays, Maps, Sets and numbers from the public items', () => {
    const letters = repeatOf(['a', 'b']);
    expect(letters.itemCount).toBe(2);
    expect(letters.items).toEqual([{ index: 0, value: '"a"' }, { index: 1, value: '"b"' }]);
    expect(repeatOf(new Map([['k', 1]]))).toMatchObject({ itemCount: 1, items: [{ value: '["k",1]' }] });
    expect(repeatOf(new Set([7]))).toMatchObject({ itemCount: 1, items: [{ value: '7' }] });
    const numbers = repeatOf(1000);
    expect(numbers.itemCount).toBe(1000);
    expect(numbers.items).toHaveLength(11);
    expect(numbers.items[10]).toEqual({ index: 10, value: '... and 990 more' });
  });
});
