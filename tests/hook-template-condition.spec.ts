import { describe, it, expect } from 'bun:test';
import { createTemplateSnapshots } from '@/hook/template-snapshot';

const { extractTemplateSnapshot } = createTemplateSnapshots({ detectControllerVersion: () => 2, formatPreview: (value) => JSON.stringify(value) }) as any;

const scope = (name: string) => ({ $kind: 'AccessScope', name, ancestor: 0 });
const tc = (name: string, viewModel: object) => ({ vmKind: 'customAttribute', definition: { name }, viewModel, children: [] });

describe('Template controller condition expression', () => {
  it('reads the value binding of if, else, switch and case', () => {
    const ifVm = { value: true };
    const switchVm = { value: 'a' };
    const caseVm = { value: 'a' };
    const bindings = [
      { ast: scope('other'), target: {}, targetProperty: 'value' },
      { ast: scope('isEditing'), target: ifVm, targetProperty: 'value' },
      { ast: scope('mode'), target: switchVm, targetProperty: 'value' },
      { ast: { $kind: 'PrimitiveLiteral', value: 'a' }, target: caseVm, targetProperty: 'value' }
    ];
    const children = [tc('if', ifVm), tc('else', {}), tc('switch', switchVm), tc('case', caseVm)];
    const rows = extractTemplateSnapshot({ vmKind: 'customElement', definition: { name: 'app' }, bindings, children }).controllers;
    expect(rows.map((row: any) => [row.type, row.expression])).toEqual([
      ['if', 'isEditing'],
      ['else', 'isEditing'],
      ['switch', 'mode'],
      ['case', "'a'"]
    ]);
    expect(rows.slice(0, 2).map((row: any) => row.isActive)).toEqual([true, false]);
  });

  it('leaves the expression empty without a value binding and shows else active when if is not', () => {
    const rows = extractTemplateSnapshot({ vmKind: 'customElement', definition: { name: 'app' }, bindings: [], children: [tc('if', { value: false }), tc('else', {})] }).controllers;
    expect(rows.map((row: any) => [row.expression, row.isActive])).toEqual([['', false], ['', true]]);
  });
});
