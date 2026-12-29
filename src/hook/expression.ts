import { scopeOf, whereIs } from './scope-chain';
import { isArray, isFunction, isObject, isString, keysOf } from './natives';

export const astKind = (ast: any): string | undefined => ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name);

// Kinds and fields only forEachResourceUse follows
const UNNAMED = /^(Literal|Chain|PrefixNot|ArrowFunction|New)/;

export function extractReferencedNames(ast) {
  const names = new Set<string>();
  const visit = (node) => {
    if (!node) return;
    const kind = astKind(node);
    if (/^(Access|Call)Scope$/.test(kind) && node.name && !node.ancestor) names.add(node.name);
    if (UNNAMED.test(kind)) return;
    for (const field of AST_CHILDREN[kind] ?? []) if (field !== 'func' || kind === 'CallFunction') [node[field]].flat().forEach(visit);
  };
  visit(ast);
  return [...names];
}

export function isBindingLike(value) {
  if (!isObject(value)) {
    return false;
  }

  const ctorName = value.constructor && value.constructor.name;
  const looksLikeCtor = isString(ctorName) && ctorName.toLowerCase().includes('binding');
  const hasAst = !!(value && (value.ast || value.sourceExpression || value.expression));
  const hasTargetMeta = 'targetProperty' in value || 'target' in value;
  const hasBindMethods = isFunction(value.updateTarget) || isFunction(value.callSource) || isFunction(value.updateSource);
  const hasInstructionShape = 'from' in value && 'to' in value && 'mode' in value && isString(value.type);

  return hasInstructionShape || (hasAst && (hasBindMethods || hasTargetMeta)) || (looksLikeCtor && (hasAst || hasBindMethods));
}

function extractBindingExpression(binding) {
  try {
    const candidate = binding && (binding.ast || binding.sourceExpression || binding.expression || binding.from);
    if (!candidate) return undefined;

    if (isString(candidate)) {
      return candidate;
    }

    const unparsed = unparseExpression(candidate);
    if (unparsed) return unparsed;

    if (isString(candidate.expression)) return candidate.expression;
    if (isString(candidate.name)) return candidate.name;
    if (isString(binding.from)) return binding.from;
    if (isFunction(candidate.toString)) {
      const str = candidate.toString();
      if (str && isString(str) && str !== '[object Object]') {
        return str;
      }
    }
  } catch {}
  return undefined;
}

export function unparseExpression(expr: any): string {
  try {
    const withExpressions = (parts: string[], exprs: any[]): string => {
      let text = parts[0] || '';
      for (let i = 0; i < exprs.length; i++) text += '${' + visit(exprs[i]) + '}' + (parts[i + 1] || '');
      return text;
    };
    const list = (nodes) => (nodes || []).map(visit).join(', ');
    const visit = (node) => {
      if (!node) return '';
      const kind = astKind(node);
      switch (kind) {
        case 'AccessThis':
          if (node.ancestor === 0) return '$this';
          return Array(node.ancestor).fill('$parent').join('.');
        case 'AccessScope': {
          const parents = node.ancestor ? Array(node.ancestor).fill('$parent.').join('') : '';
          return parents + node.name;
        }
        case 'AccessMember':
          return `${visit(node.object)}${node.optional ? '?.' : '.'}${node.name}`;
        case 'AccessKeyed':
          return `${visit(node.object)}${node.optional ? '?.' : ''}[${visit(node.key)}]`;
        case 'CallScope':
          return `${visit({ $kind: 'AccessScope', name: node.name, ancestor: node.ancestor || 0 })}${node.optional ? '?.' : ''}(${list(node.args)})`;
        case 'CallMember':
          return `${visit(node.object)}${node.optionalMember ? '?.' : '.'}${node.name}${node.optionalCall ? '?.' : ''}(${list(node.args)})`;
        case 'CallFunction':
          return `${visit(node.func)}${node.optional ? '?.' : ''}(${list(node.args)})`;
        case 'PrimitiveLiteral':
        case 'LiteralPrimitive':
        case 'LiteralString':
          if (isString(node.value)) return `'${String(node.value).replace(/'/g, "\\'")}'`;
          return String(node.value);
        case 'ArrayLiteral':
        case 'LiteralArray':
          return `[${list(node.elements)}]`;
        case 'ObjectLiteral':
        case 'LiteralObject':
          return `{${(node.keys || []).map((k, i) => `'${k}':${visit(node.values[i])}`).join(',')}}`;
        case 'Binary':
          return `(${visit(node.left)}${node.operation.charCodeAt && node.operation.charCodeAt(0) === 105 ? ' ' + node.operation + ' ' : node.operation}${visit(node.right)})`;
        case 'Unary':
          return `(${node.operation}${node.operation.charCodeAt && node.operation.charCodeAt(0) >= 97 ? ' ' : ''}${visit(node.expression)})`;
        case 'Conditional':
          return `(${visit(node.condition)}?${visit(node.yes)}:${visit(node.no)})`;
        case 'Assign':
          return `(${visit(node.target)}=${visit(node.value)})`;
        case 'ValueConverter':
        case 'BindingBehavior':
          return `${visit(node.expression)}${kind === 'ValueConverter' ? '|' : '&'}${node.name}${(node.args || []).map((a) => ':' + visit(a)).join('')}`;
        case 'Template':
        case 'TaggedTemplate':
          return (kind === 'Template' ? '' : visit(node.func)) + '`' + withExpressions(node.cooked || [], node.expressions || []) + '`';
        case 'Interpolation':
          return withExpressions(node.parts || [], node.expressions || []);
        case 'ForOfStatement':
          return `${visit(node.declaration)} of ${visit(node.iterable)}`;
        case 'BindingIdentifier':
          return node.name;
        case 'ArrayBindingPattern':
          return `[${list(node.elements)}]`;
        case 'ObjectBindingPattern':
          return `{${(node.keys || []).map((k, i) => `${k}:${visit(node.values[i])}`).join(',')}}`;
        case 'ArrayDestructuring':
          return `[${(node.list || []).map((leaf) => leaf.target?.name ?? '').join(', ')}]`;
        case 'ObjectDestructuring':
          return `{${(node.list || []).map((leaf) => leaf.target?.name ?? '').join(', ')}}`;
        default:
          return '';
      }
    };

    const result = visit(expr);
    return result || undefined;
  } catch {
    return undefined;
  }
}

function isAccessMemberAst(ast) {
  if (!ast) return false;
  const kind = astKind(ast);
  return kind === 'AccessMember' || kind === 'CallMember' || kind === 'AccessKeyed';
}

function getFromScope(scope: any, name: any, ancestor?: number) {
  const hit = whereIs(scope, name, ancestor || 0);
  return hit && hit.context != null ? hit.context[name] : undefined;
}

function evaluateAstNode(expr, scope) {
  try {
    if (!expr) return undefined;
    const kind = astKind(expr);
    switch (kind) {
      case 'AccessThis':
        return scope && scope.bindingContext ? scope.bindingContext : scope;
      case 'AccessScope':
        return getFromScope(scope, expr.name, expr.ancestor || 0);
      case 'AccessMember': {
        const base = evaluateAstNode(expr.object, scope);
        return base != null ? base[expr.name] : undefined;
      }
      case 'AccessKeyed': {
        const obj = evaluateAstNode(expr.object, scope);
        const key = evaluateAstNode(expr.key, scope);
        return obj != null ? obj[key] : undefined;
      }
      case 'PrimitiveLiteral':
      case 'LiteralPrimitive':
      case 'LiteralString':
        return expr.value;
      default:
        return undefined;
    }
  } catch {
    return undefined;
  }
}

export function getBindingDetails(binding) {
  if (!isBindingLike(binding)) {
    return null;
  }

  const expression = extractBindingExpression(binding);
  const details: any = { expression };

  const ast = binding.ast || binding.sourceExpression || null;
  if (isAccessMemberAst(ast)) {
    const scope = scopeOf(binding);
    details.member = evaluateAstNode(ast.object || ast.expression || null, scope);
  }

  return details;
}

// Child fields of the Aurelia 1 and 2 expression nodes that can hold a value converter or binding behavior
const AST_CHILDREN: Record<string, string[]> = {
  ValueConverter: ['expression', 'args'],
  BindingBehavior: ['expression', 'args'],
  Interpolation: ['expressions'],
  Template: ['expressions'],
  TaggedTemplate: ['func', 'expressions'],
  LiteralTemplate: ['expressions'],
  ForOfStatement: ['iterable'],
  AccessMember: ['object'],
  AccessKeyed: ['object', 'key'],
  CallScope: ['args'],
  CallMember: ['object', 'args'],
  CallFunction: ['func', 'args'],
  New: ['func', 'args'],
  Binary: ['left', 'right'],
  Unary: ['expression'],
  PrefixNot: ['expression'],
  Conditional: ['condition', 'yes', 'no'],
  Assign: ['target', 'value'],
  ArrowFunction: ['body'],
  Chain: ['expressions'],
  ArrayLiteral: ['elements'],
  LiteralArray: ['elements'],
  ObjectLiteral: ['values'],
  LiteralObject: ['values'],
};

/** Calls add for every value converter and binding behavior an expression uses, nested ones included */
export function forEachResourceUse(ast: any, add: (kind: 'value-converter' | 'binding-behavior', name: string, node: any) => void): void {
  if (!ast || typeof ast !== 'object') return;
  if (isArray(ast)) {
    for (const node of ast) forEachResourceUse(node, add);
    return;
  }
  const kind = astKind(ast);
  const fields = AST_CHILDREN[kind];
  if (fields) {
    if (kind === 'ValueConverter') add('value-converter', ast.name, ast);
    else if (kind === 'BindingBehavior') add('binding-behavior', ast.name, ast);
    for (const field of fields) forEachResourceUse(ast[field], add);
    return;
  }
  // Minified Aurelia 1 bundles rename the node classes: aurelia-binding's ValueConverter and BindingBehavior are the only nodes with expression, name and args, and only BindingBehavior has bind
  if ('expression' in ast && isString(ast.name) && isArray(ast.args)) {
    add(isFunction(ast.bind) ? 'binding-behavior' : 'value-converter', ast.name, ast);
    forEachResourceUse(ast.expression, add);
    forEachResourceUse(ast.args, add);
    return;
  }
  if (ast.$kind !== undefined) return;
  for (const key of keysOf(ast)) {
    const value = ast[key];
    if (value && typeof value === 'object') forEachResourceUse(value, add);
  }
}
