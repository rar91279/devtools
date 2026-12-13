import { scopeOf, whereIs } from './scope-chain';

export function extractReferencedNames(ast) {
  const names = [];
  if (!ast) return names;

  const visit = (node) => {
    if (!node) return;
    const kind = node.$kind || node.kind || node.type || (node.constructor && node.constructor.name);

    switch (kind) {
      case 'AccessScope':
        if (node.name && !node.ancestor) {
          names.push(node.name);
        }
        break;
      case 'AccessMember':
        if (node.object) {
          const objKind = node.object.$kind || node.object.kind || node.object.type || (node.object.constructor && node.object.constructor.name);
          if (objKind === 'AccessScope' && node.object.name && !node.object.ancestor) {
            names.push(node.object.name);
          }
          visit(node.object);
        }
        break;
      case 'AccessKeyed':
        if (node.object) visit(node.object);
        if (node.key) visit(node.key);
        break;
      case 'CallScope':
        if (node.name && !node.ancestor) {
          names.push(node.name);
        }
        if (node.args) node.args.forEach(visit);
        break;
      case 'CallMember':
        if (node.object) visit(node.object);
        if (node.args) node.args.forEach(visit);
        break;
      case 'CallFunction':
        if (node.func) visit(node.func);
        if (node.args) node.args.forEach(visit);
        break;
      case 'Binary':
        if (node.left) visit(node.left);
        if (node.right) visit(node.right);
        break;
      case 'Unary':
        if (node.expression) visit(node.expression);
        break;
      case 'Conditional':
        if (node.condition) visit(node.condition);
        if (node.yes) visit(node.yes);
        if (node.no) visit(node.no);
        break;
      case 'Assign':
        if (node.target) visit(node.target);
        if (node.value) visit(node.value);
        break;
      case 'ValueConverter':
      case 'BindingBehavior':
        if (node.expression) visit(node.expression);
        if (node.args) node.args.forEach(visit);
        break;
      case 'Template':
      case 'TaggedTemplate':
      case 'Interpolation':
        if (node.expressions) node.expressions.forEach(visit);
        break;
      case 'ArrayLiteral':
        if (node.elements) node.elements.forEach(visit);
        break;
      case 'ObjectLiteral':
        if (node.values) node.values.forEach(visit);
        break;
      case 'ForOfStatement':
        if (node.iterable) visit(node.iterable);
        break;
    }
  };

  visit(ast);
  return [...new Set(names)];
}

export function isBindingLike(value) {
  if (!value || (typeof value !== "object" && typeof value !== "function")) {
    return false;
  }

  const ctorName = value.constructor && value.constructor.name;
  const looksLikeCtor = typeof ctorName === 'string' && ctorName.toLowerCase().includes('binding');
  const hasAst = !!(value && (value.ast || value.sourceExpression || value.expression));
  const hasTargetMeta = 'targetProperty' in value || 'target' in value;
  const hasBindMethods = typeof value.updateTarget === 'function' || typeof value.callSource === 'function' || typeof value.updateSource === 'function';
  const hasInstructionShape = 'from' in value && 'to' in value && 'mode' in value && typeof value.type === 'string';

  return hasInstructionShape || (hasAst && (hasBindMethods || hasTargetMeta)) || (looksLikeCtor && (hasAst || hasBindMethods));
}

function extractBindingExpression(binding) {
  try {
    const candidate = binding && (binding.ast || binding.sourceExpression || binding.expression || binding.from);
    if (!candidate) return undefined;

    if (typeof candidate === 'string') {
      return candidate;
    }

    const unparsed = unparseExpression(candidate);
    if (unparsed) return unparsed;

    if (typeof candidate.expression === 'string') return candidate.expression;
    if (typeof candidate.name === 'string') return candidate.name;
    if (typeof binding.from === 'string') return binding.from;
    if (typeof candidate.toString === 'function') {
      const str = candidate.toString();
      if (str && typeof str === 'string' && str !== '[object Object]') {
        return str;
      }
    }
  } catch {}
  return undefined;
}

export function unparseExpression(expr: any): string {
  try {
    const visit = (node) => {
      if (!node) return '';
      const kind = node.$kind || node.kind || node.type || (node.constructor && node.constructor.name);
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
          return `${visit({ $kind: 'AccessScope', name: node.name, ancestor: node.ancestor || 0 })}${node.optional ? '?.' : ''}(${(node.args || []).map(visit).join(', ')})`;
        case 'CallMember':
          return `${visit(node.object)}${node.optionalMember ? '?.' : '.'}${node.name}${node.optionalCall ? '?.' : ''}(${(node.args || []).map(visit).join(', ')})`;
        case 'CallFunction':
          return `${visit(node.func)}${node.optional ? '?.' : ''}(${(node.args || []).map(visit).join(', ')})`;
        case 'PrimitiveLiteral':
        case 'LiteralPrimitive':
        case 'LiteralString':
          if (typeof node.value === 'string') return `'${String(node.value).replace(/'/g, "\\'")}'`;
          return String(node.value);
        case 'ArrayLiteral':
        case 'LiteralArray':
          return `[${(node.elements || []).map(visit).join(', ')}]`;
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
          return `${visit(node.expression)}|${node.name}${(node.args || []).map((a) => ':' + visit(a)).join('')}`;
        case 'BindingBehavior':
          return `${visit(node.expression)}&${node.name}${(node.args || []).map((a) => ':' + visit(a)).join('')}`;
        case 'Template': {
          const parts = node.cooked || [];
          const exprs = node.expressions || [];
          let text = '`' + (parts[0] || '');
          for (let i = 0; i < exprs.length; i++) {
            text += '${' + visit(exprs[i]) + '}' + (parts[i + 1] || '');
          }
          text += '`';
          return text;
        }
        case 'TaggedTemplate': {
          const parts = node.cooked || [];
          const exprs = node.expressions || [];
          let text = visit(node.func) + '`' + (parts[0] || '');
          for (let i = 0; i < exprs.length; i++) {
            text += '${' + visit(exprs[i]) + '}' + (parts[i + 1] || '');
          }
          text += '`';
          return text;
        }
        case 'Interpolation': {
          const parts = node.parts || [];
          const exprs = node.expressions || [];
          let text = parts[0] || '';
          for (let i = 0; i < exprs.length; i++) {
            text += '${' + visit(exprs[i]) + '}' + (parts[i + 1] || '');
          }
          return text;
        }
        case 'ForOfStatement':
          return `${visit(node.declaration)} of ${visit(node.iterable)}`;
        case 'BindingIdentifier':
          return node.name;
        case 'ArrayBindingPattern':
          return `[${(node.elements || []).map(visit).join(', ')}]`;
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
  const kind = ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name);
  return kind === 'AccessMember' || kind === 'CallMember' || kind === 'AccessKeyed';
}

function getFromScope(scope: any, name: any, ancestor?: number) {
  const hit = whereIs(scope, name, ancestor || 0);
  return hit && hit.context != null ? hit.context[name] : undefined;
}

function evaluateAstNode(expr, scope) {
  try {
    if (!expr) return undefined;
    const kind = expr.$kind || expr.kind || expr.type || (expr.constructor && expr.constructor.name);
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
export function forEachResourceUse(ast: any, add: (kind: 'value-converter' | 'binding-behavior', name: string) => void): void {
  if (!ast || typeof ast !== 'object') return;
  if (Array.isArray(ast)) {
    for (const node of ast) forEachResourceUse(node, add);
    return;
  }
  const kind = ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name);
  const fields = AST_CHILDREN[kind];
  if (fields) {
    if (kind === 'ValueConverter') add('value-converter', ast.name);
    else if (kind === 'BindingBehavior') add('binding-behavior', ast.name);
    for (const field of fields) forEachResourceUse(ast[field], add);
    return;
  }
  // Minified Aurelia 1 bundles rename the node classes: aurelia-binding's ValueConverter and BindingBehavior are the only nodes with expression, name and args, and only BindingBehavior has bind
  if ('expression' in ast && typeof ast.name === 'string' && Array.isArray(ast.args)) {
    add(typeof ast.bind === 'function' ? 'binding-behavior' : 'value-converter', ast.name);
    forEachResourceUse(ast.expression, add);
    forEachResourceUse(ast.args, add);
    return;
  }
  if (ast.$kind !== undefined) return;
  for (const key of Object.keys(ast)) {
    const value = ast[key];
    if (value && typeof value === 'object') forEachResourceUse(value, add);
  }
}
