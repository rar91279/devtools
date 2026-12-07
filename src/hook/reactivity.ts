import type { BindingModeName, DataFlowChain, DataFlowHop, DataFlowListener, DataFlowSnapshot, TemplateBinding } from '../shared/types';
import { originalOf } from './vm-hooks';
import { scopeOf } from './scope-chain';

type Obj = Record<string, any>;

export const bindingAst = (binding: Obj): Obj | undefined => binding.ast || binding.sourceExpression || binding.expression;

export function templateBindingIds(bindings: unknown[]): Map<unknown, string> {
  const ids = new Map<unknown, string>();
  for (const binding of bindings) {
    if (binding && bindingAst(binding as Obj)) ids.set(binding, `binding-${ids.size}`);
  }
  return ids;
}

const isTextNode = (target: unknown): boolean => (target as Node | null)?.nodeType === 3;

/** What a binding writes to: property, attribute (`class.x` / `style.x`), event, text node or ref; falls back to the binding class. */
export function bindingTarget(binding: Obj, type?: TemplateBinding['type']): string {
  const { targetAttribute, targetProperty, targetEvent } = binding;
  if (targetAttribute === 'class' || targetAttribute === 'style') return targetProperty ? `${targetAttribute}.${targetProperty}` : targetAttribute;
  if (targetEvent) return targetEvent;
  if (type === 'ref' || targetProperty === '$ref') return 'ref';
  if (targetProperty || targetAttribute) return targetProperty || targetAttribute;
  if (isTextNode(binding.target)) return 'text';
  const name: unknown = binding.constructor?.name;
  return typeof name === 'string' && name.endsWith('Binding') && name !== 'Binding' ? name.slice(0, -'Binding'.length).toLowerCase() : 'binding';
}

export function classifyBinding(binding: Obj, ast: Obj): TemplateBinding['type'] {
  const kind = ast.$kind || ast.kind || ast.type || (ast.constructor && ast.constructor.name) || 'unknown';
  if (kind === 'Interpolation' || kind === 'InterpolationBinding' || isTextNode(binding.target)) return 'interpolation';
  if (binding.targetEvent || kind === 'ListenerBinding' || kind === 'Listener') return 'listener';
  if (kind === 'RefBinding' || binding.targetProperty === '$ref') return 'ref';
  if (kind === 'LetBinding') return 'let';
  if (binding.targetAttribute || kind === 'AttributeBinding') return 'attribute';
  return 'property';
}

export interface DataFlowDeps {
  unparse: (ast: unknown) => string | undefined;
  idOf: (controller: Obj) => string;
  /** Aurelia 1: the `au` refs of an element */
  refs: (element: Element) => Obj | undefined;
}

const MAX_HOPS = 8;
const MAX_MORE = 50;

// Values of the runtimes' BindingMode enums: @aurelia/template-compiler BindingMode and aurelia-binding bindingMode
const MODES: Record<1 | 2, Record<number, BindingModeName>> = {
  2: { 1: 'oneTime', 2: 'toView', 4: 'fromView', 6: 'twoWay' },
  1: { 0: 'oneTime', 1: 'toView', 2: 'twoWay', 3: 'fromView' },
};
const COMMANDS: Record<BindingModeName, string> = { oneTime: 'one-time', toView: 'bind', fromView: 'from-view', twoWay: 'two-way' };

export const modeName = (mode: unknown, version: 1 | 2): BindingModeName | null => (typeof mode === 'number' ? MODES[version][mode] ?? null : null);

const versionOf = (controller: Obj): 1 | 2 => (controller.behavior && !controller.definition ? 1 : 2);
const nameOf = (controller: Obj): string => controller.definition?.name ?? controller.behavior?.elementName ?? controller.behavior?.attributeName ?? '?';
const bindingsOf = (controller: Obj): Obj[] => (versionOf(controller) === 1 ? controller.view?.bindings : controller.bindings) ?? [];
const bindablesOf = (controller: Obj): string[] =>
  versionOf(controller) === 1 ? (controller.behavior.properties ?? []).map((p: Obj) => p.name) : Object.keys(controller.definition?.bindables ?? {});
const kindOf = (node: Obj): string | undefined => node.$kind ?? node.kind ?? node.type ?? node.constructor?.name;
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const isPath = (ast: Obj | undefined): ast is Obj => !!ast && kindOf(ast) === 'AccessScope' && !ast.ancestor;
const readAst = (binding: Obj): unknown => bindingAst(binding) ?? (Array.isArray(binding.parts) ? binding.parts : undefined);
const unwrap = (ast: Obj | undefined): Obj | undefined => (ast && kindOf(ast) === 'BindingBehavior' ? unwrap(ast.expression) : ast);

/** Root names of `AccessScope` nodes at ancestor 0 */
function rootsOf(ast: unknown, into = new Set<string>(), depth = 0): Set<string> {
  if (!ast || typeof ast !== 'object' || depth > 40) return into;
  if (isPath(ast as Obj)) into.add((ast as Obj).name);
  for (const child of Object.values(ast)) rootsOf(child, into, depth + 1);
  return into;
}

const observersOf = (obj: Obj): Obj | null => (obj && typeof obj === 'object' && obj.$observers && typeof obj.$observers === 'object' ? obj.$observers : null);
const isGetterObserver = (observer: Obj) => !!observer?.$get && !!observer.obs;
const readsOf = (reader: Obj): Obj[] => [...(reader?.obs?.o instanceof Map ? reader.obs.o.keys() : [])];
const bindingReads = (binding: Obj): Obj[] => (binding.partBindings ? (binding.partBindings as Obj[]).flatMap(readsOf) : readsOf(binding));
const objOf = (observer: Obj): unknown => observer?.o ?? observer?._obj;

function keyOf(obj: Obj, observer: Obj): string | null {
  const observers = observersOf(obj);
  if (observers) {
    for (const key of Object.keys(observers)) if (observers[key] === observer) return key;
  }
  const key = observer.k ?? observer._key;
  return typeof key === 'string' ? key : null;
}

const observes = (observers: Obj[], obj: unknown, key: string) => observers.some((o) => objOf(o) === obj && keyOf(objOf(o) as Obj, o) === key);

function descriptorOf(vm: Obj, key: string): PropertyDescriptor | undefined {
  for (let owner = vm; owner && owner !== Object.prototype; owner = Object.getPrototypeOf(owner)) {
    const descriptor = Object.getOwnPropertyDescriptor(owner, key);
    if (descriptor) return descriptor;
  }
  return undefined;
}

const isPlainProperty = (vm: Obj, key: string) => {
  const descriptor = descriptorOf(vm, key);
  return !!descriptor && !key.startsWith('$') && typeof descriptor.value !== 'function' && (!descriptor.get || !!descriptor.set);
};

const watchReads = (controller: Obj, watch: Obj, key: string): boolean => {
  const { expression } = watch;
  if (typeof expression === 'string') return new RegExp(`(^|[^.\\w$])${key.replace(/\$/g, '\\$')}(?![\\w$])`).test(expression);
  if (typeof expression === 'function') return bindingsOf(controller).some((b) => b?.$get === expression && observes(readsOf(b), controller.viewModel, key));
  return String(expression) === key;
};

/** What runs in the component when `key` changes: callbacks, then watchers, then getters */
function reactsOf(controller: Obj, key: string, obj: unknown = controller.viewModel): DataFlowListener[] {
  const vm = controller.viewModel;
  const own = obj === vm;
  const out: DataFlowListener[] = [];
  if (own && typeof vm[`${key}Changed`] === 'function') out.push({ kind: 'changed', label: `${key}Changed()`, member: `${key}Changed` });
  if (own && typeof vm.propertyChanged === 'function' && bindablesOf(controller).includes(key)) out.push({ kind: 'property-changed', label: 'propertyChanged()', member: 'propertyChanged' });
  if (own) {
    for (const watch of (controller.definition?.watches ?? []) as Obj[]) {
      const member = typeof watch.callback === 'function' ? watch.callback.name : String(watch.callback);
      if (watchReads(controller, watch, key) && !out.some((l) => l.kind === 'watch' && l.member === member)) out.push({ kind: 'watch', label: `@watch ${member}()`, member });
    }
  }
  const observers = observersOf(vm) ?? {};
  for (const name of Object.keys(observers)) {
    if (isGetterObserver(observers[name]) && observes(readsOf(observers[name]), obj, key)) out.push({ kind: 'getter', label: `get ${name}`, member: name });
  }
  if (own && versionOf(controller) === 1) {
    for (let owner = Object.getPrototypeOf(vm); owner && owner !== Object.prototype; owner = Object.getPrototypeOf(owner)) {
      for (const [name, descriptor] of Object.entries(Object.getOwnPropertyDescriptors(owner))) {
        const declared = (descriptor.get as Obj | undefined)?.dependencies;
        // aurelia-binding swaps the @computedFrom list for a parsed ComputedExpression once the getter is observed
        const deps = Array.isArray(declared) ? declared : declared?.dependencies;
        if (Array.isArray(deps) && deps.some((d) => (typeof d === 'string' ? d.split('.')[0] === key : rootsOf(d).has(key)))) out.push({ kind: 'getter', label: `get ${name}`, member: name });
      }
    }
  }
  return out;
}

export function hostOf(controller: Obj): Node | null {
  return controller.host ?? controller.view?.firstChild?.parentNode ?? null;
}

/** Walks up from `from` to the Aurelia 1 controller whose view-model is `vm` */
export function v1ControllerOf(vm: unknown, from: Node | null, deps: DataFlowDeps): Obj | null {
  for (let node = from; node; node = node.parentNode) {
    const controller = node.nodeType === 1 ? deps.refs(node as Element)?.controller : null;
    if (controller?.viewModel === vm) return controller;
  }
  return null;
}

/** The binding that sets `key` of the component from its parent's template, and the component that owns that template */
export function parentBinding(controller: Obj, key: string, deps: DataFlowDeps): { binding: Obj; owner: Obj | null } | null {
  if (versionOf(controller) === 1) {
    const binding = ((controller.boundProperties ?? []) as Obj[]).map((p) => p.binding).find((b) => b?.targetProperty === key);
    return binding ? { binding, owner: v1ControllerOf(scopeOf(binding)?.bindingContext, hostOf(controller), deps) } : null;
  }
  const parent = controller.parent;
  const binding = ((parent?.bindings ?? []) as Obj[]).find((b) => b && b.target === controller.viewModel && b.targetProperty === key);
  if (!binding) return null;
  let owner = parent;
  while (owner && owner.vmKind !== 'customElement') owner = owner.parent;
  return { binding, owner: owner ?? null };
}

function upstream(controller: Obj, key: string, deps: DataFlowDeps): { from: DataFlowHop[]; more: number } {
  const from: DataFlowHop[] = [];
  let more = 0;
  for (let current = controller, property = key; more < MAX_MORE; ) {
    const link = parentBinding(current, property, deps);
    if (!link) break;
    const ast = unwrap(bindingAst(link.binding));
    const path = isPath(ast);
    if (from.length === MAX_HOPS) more++;
    else {
      const expression = deps.unparse(ast) ?? '';
      const mode = modeName(link.binding.mode, versionOf(current)) ?? 'toView';
      from.push({
        componentId: link.owner ? deps.idOf(link.owner) : null,
        componentName: link.owner ? nameOf(link.owner) : '?',
        property: path ? ast.name : '',
        expression,
        mode,
        binding: `${kebab(property)}.${COMMANDS[mode]}="${expression}"`,
        listeners: [],
      });
    }
    if (!link.owner || !path || !bindablesOf(link.owner).includes(ast.name)) break;
    current = link.owner;
    property = ast.name;
  }
  return { from, more };
}

function elementName(target: Obj): string {
  const element = target?.nodeType === 3 ? target.parentElement : target;
  return element?.localName ?? 'element';
}

type Reads = (binding: Obj) => boolean;

function downstream(controller: Obj, reads: Reads, deps: DataFlowDeps): DataFlowHop[] {
  const version = versionOf(controller);
  const to: DataFlowHop[] = [];
  for (const binding of bindingsOf(controller)) {
    const ast = binding && readAst(binding);
    if (!ast) continue;
    const type = classifyBinding(binding, ast as Obj);
    if (type === 'listener' || type === 'ref' || type === 'let' || !reads(binding)) continue;
    const child = binding.target?.$controller;
    const mode = modeName(binding.mode, version) ?? 'toView';
    const expression = deps.unparse(ast) ?? '';
    if (child && child !== controller) {
      to.push({ componentId: deps.idOf(child), componentName: nameOf(child), property: binding.targetProperty, expression, mode, listeners: reactsOf(child, binding.targetProperty).map((l) => l.label) });
    } else {
      to.push({ componentId: null, componentName: elementName(binding.target), property: binding.target?.nodeType === 3 ? 'text' : bindingTarget(binding, type), expression, mode, listeners: [] });
    }
  }
  if (version === 1) to.push(...v1Children(controller, reads, deps));
  return to;
}

// Aurelia 1 keeps the bindings into a child on the child's controller (boundProperties)
function v1Children(controller: Obj, reads: Reads, deps: DataFlowDeps): DataFlowHop[] {
  const hops: DataFlowHop[] = [];
  const seen = new Set<Obj>();
  const visit = (element: Element) => {
    const child = deps.refs(element)?.controller;
    if (!child || child === controller || seen.has(child)) return;
    seen.add(child);
    for (const { binding } of (child.boundProperties ?? []) as Obj[]) {
      if (binding?.source?.bindingContext !== controller.viewModel || !reads(binding)) continue;
      const mode = modeName(binding.mode, 1) ?? 'toView';
      hops.push({ componentId: deps.idOf(child), componentName: nameOf(child), property: binding.targetProperty, expression: deps.unparse(bindingAst(binding)) ?? '', mode, listeners: reactsOf(child, binding.targetProperty).map((l) => l.label) });
    }
  };
  const last = controller.view?.lastChild;
  for (let node: Node | null = controller.view?.firstChild ?? null; node; node = node === last ? null : node.nextSibling) {
    if (node.nodeType !== 1) continue;
    visit(node as Element);
    (node as Element).querySelectorAll('*').forEach(visit);
  }
  return hops;
}

/** Foreign paths: keys of other objects that the component's bindings and getters observe (Aurelia 2) */
function foreignKeys(controller: Obj, deps: DataFlowDeps): Array<{ obj: unknown; key: string; label: string }> {
  const vm = controller.viewModel;
  const found = new Map<string, { obj: unknown; key: string; label: string }>();
  const add = (observer: Obj, ast?: unknown) => {
    const obj = objOf(observer);
    if (!obj || typeof obj !== 'object' || obj === vm) return;
    const key = keyOf(obj as Obj, observer);
    if (key === null) return;
    const ctor = (obj as Obj).constructor?.name;
    const label = findPath(ast, key, deps) ?? (ctor && ctor !== 'Object' ? `${ctor}.${key}` : key);
    if (!found.has(label)) found.set(label, { obj, key, label });
  };
  for (const binding of bindingsOf(controller)) if (binding) bindingReads(binding).forEach((o) => add(o, bindingAst(binding)));
  const observers = observersOf(vm) ?? {};
  for (const name of Object.keys(observers)) if (isGetterObserver(observers[name])) readsOf(observers[name]).forEach((o) => add(o));
  return [...found.values()].sort((a, b) => (a.label < b.label ? -1 : 1));
}

function findPath(ast: unknown, key: string, deps: DataFlowDeps, depth = 0): string | null {
  if (!ast || typeof ast !== 'object' || depth > 40) return null;
  const node = ast as Obj;
  if (kindOf(node) === 'AccessMember' && node.name === key) return deps.unparse(node) || null;
  for (const child of Object.values(node)) {
    const found = findPath(child, key, deps, depth + 1);
    if (found) return found;
  }
  return null;
}

/** Per property of the component: where its value comes from, what reacts to it here and where it goes */
export function buildDataFlow(controller: Obj, deps: DataFlowDeps): DataFlowSnapshot | { error: string } {
  try {
    const vm = controller.viewModel as Obj;
    const version = versionOf(controller);
    const bindables = bindablesOf(controller);
    const own = new Set<string>();
    for (const binding of bindingsOf(controller)) {
      const ast = binding && readAst(binding);
      if (ast && classifyBinding(binding, ast as Obj) !== 'listener') rootsOf(ast, own);
    }
    for (const watch of (controller.definition?.watches ?? []) as Obj[]) {
      const root = typeof watch.expression === 'string' ? watch.expression.match(/^\s*([\w$]+)/)?.[1] : null;
      if (root) own.add(root);
    }
    const observers = observersOf(vm) ?? {};
    for (const name of Object.keys(observers)) {
      if (isGetterObserver(observers[name])) readsOf(observers[name]).filter((o) => objOf(o) === vm).forEach((o) => own.add(keyOf(vm, o) ?? '$'));
    }
    const ownKeys = [...own].filter((key) => !bindables.includes(key) && isPlainProperty(vm, key)).sort();

    const chains: DataFlowChain[] = [...bindables, ...ownKeys].map((property) => {
      const { from, more } = upstream(controller, property, deps);
      const reads: Reads = (binding) => rootsOf(readAst(binding)).has(property);
      const chain: DataFlowChain = {
        property,
        bindable: bindables.includes(property),
        mode: from[0]?.mode ?? null,
        expression: from[0]?.expression ?? null,
        from,
        reacts: reactsOf(controller, property),
        to: downstream(controller, reads, deps),
      };
      if (more) chain.more = more;
      return chain;
    });
    if (version === 2) {
      for (const { obj, key, label } of foreignKeys(controller, deps)) {
        const reads: Reads = (binding) => observes(bindingReads(binding), obj, key);
        chains.push({ property: label, bindable: false, mode: null, expression: null, from: [], reacts: reactsOf(controller, key, obj), to: downstream(controller, reads, deps) });
      }
    }
    return version === 1 ? { chains, v1Note: true } : { chains };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

/** A method or getter of the component, for Open in Sources */
export function memberSource(controller: Obj | null, member: string): Function | { error: string } {
  if (!controller) return { error: 'Component not found' };
  const descriptor = descriptorOf(controller.viewModel, member);
  const fn = typeof descriptor?.value === 'function' ? descriptor.value : descriptor?.get;
  return fn ? originalOf(fn) : { error: `${member} is not a method or getter of this component` };
}
