import { describe, it, expect } from 'bun:test';
import { extractReferencedNames, getBindingDetails, isBindingLike, unparseExpression } from '@/hook/expression';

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

  it('unparses template literals, tagged or not', () => {
    const template = { cooked: ['a', 'b', ''], expressions: [scope('x'), scope('y')] };
    expect(unparseExpression({ $kind: 'Template', ...template })).toBe('`a${x}b${y}`');
    expect(unparseExpression({ $kind: 'TaggedTemplate', func: scope('tag'), ...template })).toBe('tag`a${x}b${y}`');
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

  it('names what an expression reads in the order of its parts, and nothing of the kinds it does not follow', () => {
    const names = (ast: object) => extractReferencedNames(ast).join();
    const [a, b, c] = [scope('a'), scope('b'), scope('c')];
    expect(names({ $kind: 'AccessKeyed', object: a, key: b })).toBe('a,b');
    expect(names({ $kind: 'AccessMember', object: { $kind: 'CallScope', name: 'f', ancestor: 0, args: [a, null] }, name: 'x' })).toBe('f,a');
    expect(names({ $kind: 'CallScope', name: 'f', ancestor: 1, args: [a] })).toBe('a');
    expect(names({ $kind: 'CallMember', object: a, name: 'x', args: [b, c] })).toBe('a,b,c');
    expect(names({ $kind: 'CallFunction', func: a, args: [b] })).toBe('a,b');
    expect(names({ $kind: 'Conditional', condition: a, yes: b, no: c })).toBe('a,b,c');
    expect(names({ $kind: 'Assign', target: a, value: { $kind: 'Unary', operation: '!', expression: b } })).toBe('a,b');
    expect(names({ $kind: 'ValueConverter', name: 'v', expression: { $kind: 'BindingBehavior', name: 'w', expression: a, args: [b] }, args: [c] })).toBe('a,b,c');
    for (const $kind of ['Template', 'TaggedTemplate', 'Interpolation']) expect(names({ $kind, func: a, expressions: [b, c] })).toBe('b,c');
    expect(names({ $kind: 'ArrayLiteral', elements: [a, { $kind: 'ObjectLiteral', keys: ['k'], values: [b] }] })).toBe('a,b');
    expect(names({ $kind: 'ForOfStatement', declaration: a, iterable: b })).toBe('b');
    expect(names({ $kind: 'Binary', operation: '+', left: scope('up', 1) })).toBe('');
    for (const [$kind, field] of [['LiteralArray', 'elements'], ['LiteralObject', 'values'], ['LiteralTemplate', 'expressions'], ['Chain', 'expressions'], ['PrefixNot', 'expression'], ['ArrowFunction', 'body'], ['New', 'func']]) expect(names({ $kind, [field]: a })).toBe('');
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

  it('evaluates Aurelia 1 literal keys, so items[0].name has the member items[0]', () => {
    class AccessScope { constructor(readonly name: string, readonly ancestor = 0) {} }
    class LiteralPrimitive { constructor(readonly value: unknown) {} }
    class LiteralString { constructor(readonly value: string) {} }
    class AccessKeyed { constructor(readonly object: unknown, readonly key: unknown) {} }
    class AccessMember { constructor(readonly object: unknown, readonly name: string) {} }
    const first = { name: 'Ann' };
    const context = { items: [first], user: { name: 'Bo' } };
    const v1Binding = (sourceExpression: unknown) => ({ sourceExpression, source: { bindingContext: context, overrideContext: { bindingContext: context } }, updateTarget() {} });
    expect(getBindingDetails(v1Binding(new AccessMember(new AccessKeyed(new AccessScope('items'), new LiteralPrimitive(0)), 'name'))).member).toBe(first);
    expect(getBindingDetails(v1Binding(new AccessMember(new AccessKeyed(new AccessScope('items'), new LiteralString('0')), 'name'))).member).toBe(first);
  });

  it('gives no details for a value that is not a binding', () => {
    expect(getBindingDetails({ x: 1 })).toBeNull();
  });
});

describe('isBindingLike', () => {
  it('does not count look-alikes as bindings', () => {
    class KeyBindingService {}
    expect(isBindingLike({ from: 'a', to: 'b' })).toBe(false);
    expect(isBindingLike(new KeyBindingService())).toBe(false);
  });

  it('counts Aurelia 1 and 2 bindings and an Aurelia 2 instruction', () => {
    class PropertyBinding {
      ast = scope('name');
      updateTarget() {}
    }
    class Binding {
      sourceExpression = scope('name');
      updateTarget() {}
    }
    expect(isBindingLike(new PropertyBinding())).toBe(true);
    expect(isBindingLike(new Binding())).toBe(true);
    expect(isBindingLike({ from: scope('name'), to: 'value', mode: 2, type: 'rg' })).toBe(true);
  });
});
