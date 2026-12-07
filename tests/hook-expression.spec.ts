import { describe, it, expect } from 'bun:test';
import { extractReferencedNames, getBindingDetails, unparseExpression } from '@/hook/expression';

const scope = (name: string, ancestor = 0) => ({ $kind: 'AccessScope', name, ancestor });
const member = (object: unknown, name: string) => ({ $kind: 'AccessMember', object, name });
const literal = (value: unknown) => ({ $kind: 'PrimitiveLiteral', value });

describe('hook expression', () => {
  it('unparses an access member chain', () => {
    expect(unparseExpression(member(member(scope('user'), 'address'), 'city'))).toBe('user.address.city');
    expect(unparseExpression(member(scope('item', 1), 'name'))).toBe('$parent.item.name');
  });

  it('unparses value converters and binding behaviours with their arguments', () => {
    const converted = { $kind: 'ValueConverter', expression: scope('price'), name: 'currency', args: [literal('EUR')] };
    const throttled = { $kind: 'BindingBehavior', expression: converted, name: 'throttle', args: [literal(200)] };
    expect(unparseExpression(throttled)).toBe("price|currency:'EUR'&throttle:200");
  });

  it('unparses calls with arguments', () => {
    expect(unparseExpression({ $kind: 'CallScope', name: 'save', args: [scope('user'), literal(true)] })).toBe('save(user, true)');
    expect(unparseExpression({ $kind: 'CallMember', object: scope('store'), name: 'load', args: [literal(1)] })).toBe('store.load(1)');
  });

  it('unparses an interpolation', () => {
    expect(unparseExpression({ $kind: 'Interpolation', parts: ['Hello ', '!'], expressions: [scope('name')] })).toBe('Hello ${name}!');
  });

  it('answers undefined for an unknown node', () => {
    expect(unparseExpression({ $kind: 'Unknown' })).toBeUndefined();
  });

  it('lists the scope names an expression reads', () => {
    const ast = {
      $kind: 'Binary',
      operation: '+',
      left: member(scope('a'), 'b'),
      right: { $kind: 'CallScope', name: 'c', args: [scope('d')] },
    };
    expect(extractReferencedNames(ast)).toEqual(['a', 'c', 'd']);
  });

  it('evaluates the member owner of a binding against the override context first, as Aurelia does', () => {
    const owner = { b: 2 };
    const binding = {
      ast: member(scope('a'), 'b'),
      s: { parent: null, isBoundary: true, bindingContext: { a: { b: 1 } }, overrideContext: { a: owner } },
      updateTarget() {},
    };
    const details = getBindingDetails(binding);
    expect(details.expression).toBe('a.b');
    expect(details.member).toBe(owner);
  });

  it('gives no details for a value that is not a binding', () => {
    expect(getBindingDetails({ x: 1 })).toBeNull();
  });
});
