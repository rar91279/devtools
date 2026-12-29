import type { BindingModeName, DataFlowChain, DataFlowHop, DataFlowListener, DataFlowSnapshot, ElementBinding, TemplateBinding } from '../shared/types';
import { HIDDEN, stringifyHidden } from '../shared/hide-secrets';
import { originalOf } from './vm-hooks';
import { framesOf, isRepeat, itemPosition, scopeOf, whereIs } from './scope-chain';
import { elementOf, v1WithSlots, viewsOf } from './tree';
import { componentName, fieldState, observersOn, v1Declaration, v1TemplateController, bindableNames } from './v1';
import { DETACHED, errorOf } from './error-text';
import { astKind, unparseExpression } from './expression';
import { assign, entriesOf, getProto, isArray, isCustomElement, isFunction, isString, keysOf, levelsOf, ownDesc, ownDescs, valuesOf } from './natives';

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
  return isString(name) && name.endsWith('Binding') && name !== 'Binding' ? name.slice(0, -'Binding'.length).toLowerCase() : 'binding';
}

export function classifyBinding(binding: Obj, ast: Obj): TemplateBinding['type'] {
  const kind = astKind(ast) || 'unknown';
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
  /** Agent tools: hides these keys in the key notes of repeats */
  secret?: RegExp | null;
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
const nameOf = (controller: Obj): string => componentName(controller) || '?';
/** Aurelia 1: a view and the default content its slots show, which comes last so that the binding ids of the view stay */
const v1Shown = (view: Obj | undefined, owner: Obj): Array<Obj | undefined> => [view, ...v1WithSlots(view, owner).slice(1)];
const viewBindings = (view: Obj, tc: Obj): Obj[] => v1Shown(view, tc).flatMap((shown) => shown?.bindings ?? []);
const v1Controllers = (view: Obj | undefined, owner: Obj): Obj[] => v1Shown(view, owner).flatMap((shown) => shown?.controllers ?? []);
export const bindingsOf = (controller: Obj): Obj[] => (versionOf(controller) === 1 ? viewBindings(controller.view, controller) : controller.bindings ?? []);
export const bindablesOf = (controller: Obj): string[] =>
  bindableNames(controller);
const kindOf = (node: Obj): string | undefined => node.$kind ?? node.kind ?? node.type ?? node.constructor?.name;
const kebab = (name: string) => name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
const isPath = (ast: Obj | undefined): ast is Obj => !!ast && kindOf(ast) === 'AccessScope' && !ast.ancestor;
const readAst = (binding: Obj): unknown => bindingAst(binding) ?? (isArray(binding.parts) ? binding.parts : undefined);
const unwrap = (ast: Obj | undefined): Obj | undefined => (ast && kindOf(ast) === 'BindingBehavior' ? unwrap(ast.expression) : ast);

/** Root names of `AccessScope` nodes at ancestor 0 */
function rootsOf(ast: unknown, into = new Set<string>(), depth = 0): Set<string> {
  if (!ast || typeof ast !== 'object' || depth > 40) return into;
  if (isPath(ast as Obj)) into.add((ast as Obj).name);
  for (const child of valuesOf(ast)) rootsOf(child, into, depth + 1);
  return into;
}

const observersOf = (obj: Obj): Obj | null => (obj && typeof obj === 'object' && obj.$observers && typeof obj.$observers === 'object' ? obj.$observers : null);
const isGetterObserver = (observer: Obj) => !!observer?.$get && !!observer.obs;
/** An Aurelia 2 getter tells its subscribers from the task queue, unless its flush is 'sync' */
const reportsLate = (observer: Obj) => !!(observer?.$get || observer?.getter) && observer.flush !== 'sync';
const readsOf = (reader: Obj): Obj[] => [...(reader?.obs?.o instanceof Map ? reader.obs.o.keys() : [])];
const bindingReads = (binding: Obj): Obj[] => (binding.partBindings ? (binding.partBindings as Obj[]).flatMap(readsOf) : readsOf(binding));
const objOf = (observer: Obj): unknown => observer?.o ?? observer?._obj;

function keyOf(obj: Obj, observer: Obj): string | null {
  const observers = observersOf(obj);
  if (observers) {
    for (const key of keysOf(observers)) if (observers[key] === observer) return key;
  }
  const key = observer.k ?? observer._key;
  return isString(key) ? key : null;
}

const observes = (observers: Obj[], obj: unknown, key: string) => observers.some((o) => objOf(o) === obj && keyOf(objOf(o) as Obj, o) === key);

function descriptorOf(vm: Obj, key: string): PropertyDescriptor | undefined {
  for (const owner of levelsOf(vm)) {
    const descriptor = ownDesc(owner, key);
    if (descriptor) return descriptor;
  }
  return undefined;
}

const isPlainProperty = (vm: Obj, key: string) => {
  const descriptor = descriptorOf(vm, key);
  return !!descriptor && !key.startsWith('$') && !isFunction(descriptor.value) && (!descriptor.get || !!descriptor.set);
};

const watchReads = (controller: Obj, watch: Obj, key: string): boolean => {
  const { expression } = watch;
  if (isString(expression)) return new RegExp(`(^|[^.\\w$])${key.replace(/\$/g, '\\$')}(?![\\w$])`).test(expression);
  if (isFunction(expression)) return bindingsOf(controller).some((b) => b?.$get === expression && observes(readsOf(b), controller.viewModel, key));
  return String(expression) === key;
};

/** Root names of an Aurelia 1 getter's @computedFrom; aurelia-binding swaps the list for a parsed ComputedExpression once the getter is observed */
const computedFromRoots = (get: Obj | undefined): string[] | undefined => {
  const declared = get?.dependencies;
  const deps = isArray(declared) ? declared : declared?.dependencies;
  return isArray(deps) ? deps.flatMap((d) => (isString(d) ? [d.split('.')[0]] : [...rootsOf(d)])) : undefined;
};

/** What runs in the component when `key` changes: callbacks, then watchers, then getters */
function reactsOf(controller: Obj, key: string, obj: unknown = controller.viewModel): DataFlowListener[] {
  const vm = controller.viewModel;
  const own = obj === vm;
  const out: DataFlowListener[] = [];
  if (own && isFunction(vm[`${key}Changed`])) out.push({ kind: 'changed', label: `${key}Changed()`, member: `${key}Changed` });
  if (own && isFunction(vm.propertyChanged) && bindablesOf(controller).includes(key)) out.push({ kind: 'property-changed', label: 'propertyChanged()', member: 'propertyChanged' });
  if (own) {
    for (const watch of (controller.definition?.watches ?? []) as Obj[]) {
      const member = isFunction(watch.callback) ? watch.callback.name : String(watch.callback);
      if (watchReads(controller, watch, key) && !out.some((l) => l.kind === 'watch' && l.member === member)) out.push({ kind: 'watch', label: `@watch ${member}()`, member });
    }
  }
  const observers = observersOf(vm) ?? {};
  for (const name of keysOf(observers)) {
    if (isGetterObserver(observers[name]) && observes(readsOf(observers[name]), obj, key)) out.push({ kind: 'getter', label: `get ${name}`, member: name });
  }
  if (own && versionOf(controller) === 1) {
    for (const owner of levelsOf(getProto(vm))) {
      for (const [name, descriptor] of entriesOf(ownDescs(owner))) {
        if (computedFromRoots(descriptor.get)?.includes(key)) out.push({ kind: 'getter', label: `get ${name}`, member: name });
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

/** Aurelia 1: the component whose view-model is `context`, or that owns the repeat or `with` holding it */
function v1OwnerOf(context: unknown, from: Node | null, deps: DataFlowDeps): Obj | null {
  for (let depth = 0; context && depth < 20; depth++) {
    const controller = v1ControllerOf(context, from, deps);
    if (controller) return controller;
    const vm = v1TemplateController(context, from, deps.refs)?.tc.viewModel;
    context = vm?.scope?.bindingContext ?? vm?.parentOverrideContext?.bindingContext;
  }
  return null;
}

/** The binding that sets `key` of the component from its parent's template, and the component that owns that template */
export function parentBinding(controller: Obj, key: string, deps: DataFlowDeps, from: Node | null = hostOf(controller)): { binding: Obj; owner: Obj | null } | null {
  if (versionOf(controller) === 1) {
    const binding = ((controller.boundProperties ?? []) as Obj[]).map((p) => p.binding).find((b) => b?.targetProperty === key);
    return binding ? { binding, owner: v1OwnerOf(scopeOf(binding)?.bindingContext, from, deps) } : null;
  }
  const parent = controller.parent;
  // virtual-repeat's binding names no target property
  const binding = ((parent?.bindings ?? []) as Obj[]).find((b) => b && b.target === controller.viewModel && (b.targetProperty ?? (b.ast?.iterable && 'items')) === key);
  if (!binding) return null;
  return { binding, owner: elementOf(parent) ?? null };
}

/** Whether the code that wrote `value` is off the stack when its observer reports it: Aurelia 1, a getter, or a bindable that got a getter's value */
export function writerGone(controller: Obj, key: string, value: unknown, observer: Obj, deps: DataFlowDeps): boolean {
  if (!controller.definition || reportsLate(observer)) return true;
  const binding = parentBinding(controller, key, deps)?.binding;
  try {
    return !!binding && bindingReads(binding).some((read) => reportsLate(read) && read.getValue() === value);
  } catch {
    return false;
  }
}

const CONTEXTUAL = new Set(['$index', '$first', '$last', '$middle', '$even', '$odd', '$length', '$previous']);
const PRIMITIVES = new Set(['PrimitiveLiteral', 'LiteralPrimitive', 'LiteralString']);
const LITERALS = new Set([...PRIMITIVES, 'ArrayLiteral', 'ObjectLiteral', 'LiteralArray', 'LiteralObject']);
const unwrapItems = (ast: Obj | undefined): Obj | undefined => (ast && (kindOf(ast) === 'BindingBehavior' || kindOf(ast) === 'ValueConverter') ? unwrapItems(ast.expression) : ast);

/** The root name of an `AccessScope`, `AccessMember` or literal-keyed `AccessKeyed` chain */
function rootOf(ast: Obj | undefined): string | null {
  const kind = ast && kindOf(ast);
  if (kind === 'AccessScope') return ast!.ancestor ? null : ast!.name;
  if (kind === 'AccessMember' || (kind === 'AccessKeyed' && PRIMITIVES.has(kindOf(ast!.key ?? {}) ?? ''))) return rootOf(ast!.object);
  return null;
}

const json = (value: unknown, secret: RegExp | null = null): string => {
  try {
    return stringifyHidden(value, secret, 0) ?? String(value);
  } catch {
    return String(value);
  }
};

/** A repeat or `with` that supplies the name a binding reads */
interface Through {
  tc: Obj;
  note: string;
  index?: number;
  /** `with`: the path read inside it, for "read through with" */
  withPath?: string;
  ends?: boolean;
}

type Resolved = Through | 'owner' | null;

/** Destructured position of `name`: 0 is a Map entry's key */
const positionOf = (declaration: Obj, name: string): number => {
  const leaf = ((declaration.list ?? []) as Obj[]).find((l) => l.target?.name === name);
  return leaf ? leaf.source?.key?.value : ((declaration.elements ?? []) as Obj[]).findIndex((e) => e?.name === name);
};

function repeatNote(vm: Obj, index: number, count: number, name: string, local: { isKey: boolean | null; item: unknown }, secret?: RegExp | null): Pick<Through, 'note' | 'index' | 'ends'> {
  const item = `item ${index + 1} of ${count}`;
  if (CONTEXTUAL.has(name)) return { note: `${name} of ${item}`, ends: true };
  if (vm.items instanceof Map) return { note: local.isKey ? `key of ${item}` : `${item}, key ${json([...vm.items.keys()][index], secret)}` };
  if (local.isKey !== null) return { note: `${name} of ${item}` };
  return { note: isString(vm.key) ? `${item}, key ${secret?.test(vm.key) ? HIDDEN : json((local.item as Obj)?.[vm.key], secret)}` : item, index: isArray(vm.items) ? index : undefined };
}

function throughV2(holder: Obj, binding: Obj, root: string, path: string, owner: Obj, secret?: RegExp | null): Resolved {
  const scope = scopeOf(binding);
  if (!scope) return 'owner';
  const hit = whereIs(scope, root)!;
  const frame = framesOf(scope)[hit.frame];
  for (let view = holder; view && !isCustomElement(view); view = view.parent) {
    const tc = view.vmKind === 'synthetic' ? view.parent : null;
    const name = tc?.definition?.name;
    if (isRepeat(name) && (view.scope === frame || CONTEXTUAL.has(root))) {
      const vm = tc.viewModel;
      const views: Obj[] = vm.views ?? [];
      const declaration = vm.forOf?.declaration;
      const pattern = !!declaration && kindOf(declaration) !== 'BindingIdentifier';
      const local = { isKey: pattern ? positionOf(declaration, root) === 0 : null, item: view.scope?.bindingContext?.[declaration?.name ?? vm.local] };
      return { tc, ...repeatNote(vm, ...itemPosition(name, vm, views, views.findIndex((v) => v.scope === view.scope)), root, local, secret) };
    }
    if (name === 'with' && hit.context === tc.viewModel?.value) return { tc, note: '', withPath: path };
  }
  return hit.context === owner.viewModel ? 'owner' : null;
}

function throughV1(binding: Obj, root: string, path: string, owner: Obj, from: Node | null, deps: DataFlowDeps): Resolved {
  const scope = scopeOf(binding);
  if (!scope) return 'owner';
  const hit = whereIs(scope, root)!;
  if (hit.context === owner.viewModel) return 'owner';
  const found = v1TemplateController(hit.context, from, deps.refs);
  if (!found) return null;
  if (found.index === -1) return { tc: found.tc, note: '', withPath: path };
  const vm = found.tc.viewModel;
  const local = { isKey: vm.items instanceof Map ? root === vm.key : null, item: found.views[found.index].bindingContext?.[vm.local] };
  return { tc: found.tc, ...repeatNote({ items: vm.items }, ...itemPosition(nameOf(found.tc), vm, found.views, found.index), root, local, deps.secret) };
}

function upstream(controller: Obj, key: string, deps: DataFlowDeps): { from: DataFlowHop[]; more: number } {
  const from: DataFlowHop[] = [];
  const start = hostOf(controller);
  let more = 0;
  let through: Through | null = null;
  for (let current = controller, property = key; more < MAX_MORE; ) {
    const link = parentBinding(current, property, deps, start);
    if (!link) break;
    const version = versionOf(current);
    const tcName = through ? nameOf(through.tc) : null;
    const inRepeat = isRepeat(tcName);
    const written = bindingAst(link.binding);
    const source = inRepeat && version === 2 ? written?.iterable : written;
    const ast = inRepeat ? unwrapItems(source) : unwrap(source);
    const path = isPath(ast);
    const literal = inRepeat && LITERALS.has(kindOf(ast ?? {}) ?? '');
    const root = rootOf(ast);
    if (from.length === MAX_HOPS) more++;
    else {
      const expression = deps.unparse(inRepeat ? source : ast) ?? '';
      const mode = modeName(link.binding.mode, version) ?? 'toView';
      const declaration = inRepeat && version === 1 ? `${v1Declaration(through!.tc.viewModel)} of ${expression}` : deps.unparse(written);
      const hop: DataFlowHop = {
        componentId: link.owner && !literal ? deps.idOf(link.owner) : null,
        componentName: literal ? tcName! : link.owner ? nameOf(link.owner) : '',
        property: path ? ast.name : '',
        expression,
        mode,
        binding: inRepeat ? `${tcName}.for="${declaration}"` : `${tcName ?? kebab(property)}.${COMMANDS[mode]}="${expression}"`,
        listeners: [],
      };
      if (through) {
        hop.note = through.withPath !== undefined ? `read through with: ${expression}.${through.withPath}` : through.note;
        hop.index = through.index;
      }
      from.push(hop);
    }
    if (through?.ends || literal || !link.owner || root === null) break;
    const pathText = deps.unparse(ast) ?? root;
    const next = version === 1 ? throughV1(link.binding, root, pathText, link.owner, start, deps) : throughV2(current.parent, link.binding, root, pathText, link.owner, deps.secret);
    if (next === null) break;
    if (next === 'owner') {
      if (!path || !bindablesOf(link.owner).includes(ast.name)) break;
      current = link.owner;
      property = ast.name;
      through = null;
    } else {
      through = next;
      current = next.tc;
      property = isRepeat(nameOf(next.tc)) ? 'items' : 'value';
    }
  }
  return { from, more };
}

function elementPart(target: Obj): Pick<DataFlowHop, 'componentName' | 'mark'> {
  const element = isTextNode(target) ? target.parentElement : target;
  return { componentName: element?.localName ?? 'element', mark: element?.id ? `#${element.id}` : element?.classList?.[0] };
}

/** `frames`: inside template-controller views, the scope frames the followed controllers added; null at the component's own level */
type Reads = (binding: Obj, frames: Set<unknown> | null) => boolean;

const VIEW_CAP = 200;
const CARRIES = new Set(['repeat', 'virtual-repeat', 'with']);

interface Flow {
  reads: Reads;
  deps: DataFlowDeps;
  owner: Obj;
  /** Views read so far, against VIEW_CAP */
  views: number;
  /** Aurelia 1: children listed inside views, which the DOM walk of v1Children skips */
  listed: Set<Obj>;
}

interface FlowNode {
  hop: DataFlowHop;
  count: number;
  children: Map<string, FlowNode> | null;
  more: number;
}

const isTemplateController = (c: Obj | undefined): c is Obj => !!c && (versionOf(c) === 1 ? !!c.behavior?.liftsContent : c.vmKind === 'customAttribute' && !!c.definition?.isTemplateController);

/** Does a view binding read a name from a frame a followed controller added, or the owner's `property` itself */
function readsThrough(binding: Obj, frames: Set<unknown>, vm: unknown, property: string | null): boolean {
  const scope = scopeOf(binding);
  if (!scope) return false;
  const chain = framesOf(scope);
  for (const root of rootsOf(readAst(binding))) {
    const hit = whereIs(scope, root);
    if (hit && (frames.has(chain[hit.frame]) || (root === property && hit.context === vm))) return true;
  }
  return false;
}

function renderedViews(tc: Obj): Obj[] {
  if (versionOf(tc) === 2) return [...new Set(viewsOf(tc))].filter((view) => view.isActive !== false);
  const vm = tc.viewModel ?? {};
  if (isRepeat(nameOf(tc))) return vm.viewSlot?.children ?? [];
  return vm.view && vm.showing !== false ? [vm.view] : [];
}

/** Adds the roots that bindings inside the rendered template-controller views read from `vm` itself (not from a view local or `let`) */
function viewReads(controller: Obj, vm: unknown, own: Set<string>) {
  eachViewBinding(controller, (binding) => {
    const ast = binding && readAst(binding);
    const scope = ast && scopeOf(binding);
    if (!scope || classifyBinding(binding!, ast as Obj) === 'listener') return;
    for (const root of rootsOf(ast)) if (whereIs(scope, root)?.context === vm) own.add(root);
  });
}

/** The selected element's own bindings in `controller`'s template: on it, its style, a text node child or a custom attribute it hosts, own list first, then rendered views */
export function bindingsOn(node: Obj, controller: Obj): ElementBinding[] {
  const v1 = versionOf(controller) === 1;
  const own = bindingsOf(controller);
  const ids = templateBindingIds(own);
  const out: ElementBinding[] = [];
  const add = (binding: Obj | undefined) => {
    const ast = binding && bindingAst(binding);
    if (!ast) return;
    const target = binding!.target;
    const attr: string | undefined = !target || target.nodeType ? undefined
      : v1 ? keysOf(node.au ?? {}).find((key) => node.au[key]?.viewModel === target)
      : target.$controller?.host === node ? target.$controller.definition.name : undefined;
    if (target !== node && target !== node.style && !(isTextNode(target) && target.parentNode === node) && !attr) return;
    const type = classifyBinding(binding!, ast);
    const id = ids.get(binding);
    const mode = modeName(binding!.mode, v1 ? 1 : 2);
    out.push({ ...(id && { id }), type, expression: unparseExpression(ast) ?? '', target: bindingTarget(binding!, type), ...(mode && { mode }), ...(attr && { attr }) });
  };
  own.forEach(add);
  if (v1) for (const child of v1Controllers(controller.view, controller)) for (const bound of child.boundProperties ?? []) add(bound?.binding);
  eachViewBinding(controller, add);
  return out;
}

/** Calls `add` for each binding in the rendered template-controller views below `controller`, Aurelia 1 child bindables included, up to VIEW_CAP views */
function eachViewBinding(controller: Obj, add: (binding: Obj | undefined) => void) {
  const v1 = versionOf(controller) === 1;
  let views = 0;
  const controllersIn = (bindings: Obj[], children: Obj[]): Obj[] => (v1 ? children : [...new Set(bindings.map((b) => b?.target?.$controller))]).filter(isTemplateController);
  const visit = (tcs: Obj[]) => {
    for (const tc of tcs) {
      for (const view of renderedViews(tc)) {
        if (++views > VIEW_CAP) return;
        const bindings = viewBindings(view, tc);
        const children = v1 ? v1Controllers(view, tc) : [];
        bindings.forEach(add);
        for (const child of children) for (const bound of (child.boundProperties ?? []) as Obj[]) add(bound?.binding);
        visit(controllersIn(bindings, children));
      }
    }
  };
  visit(controllersIn(bindingsOf(controller), v1Controllers(controller.view, controller)));
}

const leaf = (hop: DataFlowHop): FlowNode => ({ hop, count: 1, children: null, more: 0 });

function childHop(child: Obj, binding: Obj, expression: string, mode: BindingModeName, deps: DataFlowDeps): DataFlowHop {
  return { componentId: deps.idOf(child), componentName: nameOf(child), property: binding.targetProperty, expression, mode, listeners: reactsOf(child, binding.targetProperty).map((l) => l.label) };
}

/** `read`: the controller's own binding reads the value, so its frame carries it into the views */
function tcNode(tc: Obj, binding: Obj, read: boolean, frames: Set<unknown> | null, flow: Flow): FlowNode {
  const v1 = versionOf(tc) === 1;
  const expression = flow.deps.unparse(v1 ? bindingAst(binding) : readAst(binding)) ?? '';
  return controllerNode(tc, binding, v1 && isRepeat(nameOf(tc)) ? `${v1Declaration(tc.viewModel)} of ${expression}` : expression, modeName(binding.mode, v1 ? 1 : 2) ?? 'toView', read, frames, flow);
}

/** The hops of one binding list (a component's own template or one view), in binding order; template controllers that do not read the value are entered last and kept only with an inner hop */
function hopsIn(controller: Obj, bindings: Obj[], children: Obj[] | null, frames: Set<unknown> | null, flow: Flow): FlowNode[] {
  const version = versionOf(controller);
  const out: FlowNode[] = [];
  const entered = new Set<Obj>();
  const unread = new Map<Obj, Obj>();
  for (const binding of bindings) {
    const ast = binding && readAst(binding);
    if (!ast) continue;
    const type = classifyBinding(binding, ast as Obj);
    if (type === 'listener' || type === 'ref' || type === 'let') continue;
    const child = binding.target?.$controller;
    if (!flow.reads(binding, frames)) {
      if (isTemplateController(child) && !unread.has(child)) unread.set(child, binding);
      continue;
    }
    if (isTemplateController(child)) {
      entered.add(child);
      out.push(tcNode(child, binding, true, frames, flow));
      continue;
    }
    const mode = modeName(binding.mode, version) ?? 'toView';
    const expression = flow.deps.unparse(ast) ?? '';
    if (child && child !== controller) out.push(leaf(childHop(child, binding, expression, mode, flow.deps)));
    else out.push(leaf({ componentId: null, ...elementPart(binding.target), property: isTextNode(binding.target) ? 'text' : bindingTarget(binding, type), expression, mode, listeners: [] }));
  }
  // Aurelia 1 keeps the bindings into template controllers and children on their controllers (boundProperties)
  for (const child of children ?? []) {
    const tc = isTemplateController(child);
    for (const { binding } of (child.boundProperties ?? []) as Obj[]) {
      if (!binding) continue;
      if (!flow.reads(binding, frames) || (!frames && binding.source?.bindingContext !== flow.owner.viewModel)) {
        if (tc && !unread.has(child)) unread.set(child, binding);
        continue;
      }
      if (tc) {
        entered.add(child);
        out.push(tcNode(child, binding, true, frames, flow));
      } else if (frames) {
        flow.listed.add(child);
        out.push(leaf(childHop(child, binding, flow.deps.unparse(bindingAst(binding)) ?? '', modeName(binding.mode, 1) ?? 'toView', flow.deps)));
      }
    }
  }
  for (const [tc, binding] of unread) {
    if (entered.has(tc)) continue;
    const node = tcNode(tc, binding, false, frames, flow);
    if (node.children!.size) out.push(node);
  }
  return out;
}

const groupKey = ({ hop }: FlowNode) => [hop.controller ? 'tc' : '', hop.componentName, hop.property, hop.expression, hop.mode].join('\u0000');

/** Adds `node` to `into`; `counted` holds the keys already counted for the view being merged */
function merge(into: Map<string, FlowNode>, node: FlowNode, counted?: Set<string>) {
  const key = groupKey(node);
  const found = into.get(key);
  if (!found) {
    into.set(key, node);
    counted?.add(key);
    return;
  }
  if (!counted?.has(key)) found.count += node.count;
  counted?.add(key);
  // One line stands for all of them, so it names only what they share
  if (found.hop.mark !== node.hop.mark) found.hop.mark = '';
  found.more += node.more;
  if (node.children) for (const child of node.children.values()) merge((found.children ??= new Map()), child);
}

/** A template controller's hop, with the hops of its rendered views grouped under it */
function controllerNode(tc: Obj, binding: Obj, expression: string, mode: BindingModeName, read: boolean, frames: Set<unknown> | null, flow: Flow): FlowNode {
  const node: FlowNode = { hop: { componentId: null, componentName: nameOf(tc), property: '', expression, mode, listeners: [], controller: true }, count: 1, children: new Map(), more: 0 };
  const v1 = versionOf(tc) === 1;
  for (const view of renderedViews(tc)) {
    if (flow.views >= VIEW_CAP) {
      node.more++;
      continue;
    }
    flow.views++;
    const frame = read && CARRIES.has(nameOf(tc)) ? (v1 ? view.overrideContext : view.scope) : null;
    const inner = new Set(frames);
    if (frame) inner.add(frame);
    const counted = new Set<string>();
    for (const hop of hopsIn(tc, viewBindings(view, tc), v1 ? v1Controllers(view, tc) : null, inner, flow)) merge(node.children!, hop, counted);
  }
  return node;
}

function flatten(nodes: Iterable<FlowNode>, depth: number, out: DataFlowHop[]): DataFlowHop[] {
  for (const { hop, count, children, more } of nodes) {
    out.push({ ...hop, ...(depth ? { depth } : {}), ...(count > 1 ? { note: `in each of ${count} items` } : {}) });
    if (children) flatten(children.values(), depth + 1, out);
    if (more) out.push({ componentId: null, componentName: '', property: '', expression: '', mode: hop.mode, listeners: [], depth: depth + 1, more });
  }
  return out;
}

function downstream(controller: Obj, reads: Reads, deps: DataFlowDeps, v1List: () => Obj[]): DataFlowHop[] {
  const v1 = versionOf(controller) === 1;
  const flow: Flow = { reads, deps, owner: controller, views: 0, listed: new Set() };
  const to = flatten(hopsIn(controller, bindingsOf(controller), v1 ? v1Controllers(controller.view, controller).filter(isTemplateController) : null, null, flow), 0, []);
  if (v1) to.push(...v1Children(controller, v1List(), reads, deps, flow.listed));
  return to;
}

// Aurelia 1 keeps the bindings into a child on the child's controller (boundProperties)
function v1Children(controller: Obj, children: Obj[], reads: Reads, deps: DataFlowDeps, listed: Set<Obj>): DataFlowHop[] {
  const hops: DataFlowHop[] = [];
  for (const child of children) {
    if (listed.has(child)) continue;
    for (const { binding } of (child.boundProperties ?? []) as Obj[]) {
      if (binding?.source?.bindingContext !== controller.viewModel || !reads(binding, null)) continue;
      const mode = modeName(binding.mode, 1) ?? 'toView';
      hops.push({ componentId: deps.idOf(child), componentName: nameOf(child), property: binding.targetProperty, expression: deps.unparse(bindingAst(binding)) ?? '', mode, listeners: reactsOf(child, binding.targetProperty).map((l) => l.label) });
    }
  }
  return hops;
}

/** Aurelia 1: the child controllers in the component's view, in document order, walked once per build */
function collectV1Children(controller: Obj, deps: DataFlowDeps): Obj[] {
  const seen = new Set<Obj>();
  const visit = (element: Element) => {
    const child = deps.refs(element)?.controller;
    if (child && child !== controller) seen.add(child);
  };
  const last = controller.view?.lastChild;
  for (let node: Node | null = controller.view?.firstChild ?? null; node; node = node === last ? null : node.nextSibling) {
    if (node.nodeType !== 1) continue;
    visit(node as Element);
    (node as Element).querySelectorAll('*').forEach(visit);
  }
  return [...seen];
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
  for (const name of keysOf(observers)) if (isGetterObserver(observers[name])) readsOf(observers[name]).forEach((o) => add(o));
  return [...found.values()].sort((a, b) => (a.label < b.label ? -1 : 1));
}

function findPath(ast: unknown, key: string, deps: DataFlowDeps, depth = 0): string | null {
  if (!ast || typeof ast !== 'object' || depth > 40) return null;
  const node = ast as Obj;
  if (kindOf(node) === 'AccessMember' && node.name === key) return deps.unparse(node) || null;
  for (const child of valuesOf(node)) {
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
    if (version === 1) {
      for (const child of v1Controllers(controller.view, controller)) {
        for (const { binding } of (child.boundProperties ?? []) as Obj[]) if (binding?.source?.bindingContext === vm) rootsOf(readAst(binding), own);
      }
    }
    viewReads(controller, vm, own);
    for (const watch of (controller.definition?.watches ?? []) as Obj[]) {
      const root = isString(watch.expression) ? watch.expression.match(/^\s*([\w$]+)/)?.[1] : null;
      if (root) own.add(root);
    }
    const observers = observersOf(vm) ?? {};
    for (const name of keysOf(observers)) {
      if (isGetterObserver(observers[name])) readsOf(observers[name]).filter((o) => objOf(o) === vm).forEach((o) => own.add(keyOf(vm, o) ?? '$'));
    }
    let children: Obj[] | undefined;
    const v1List = () => (children ??= collectV1Children(controller, deps));
    // A getter: an Aurelia 2 getter observer (reads: the view-model keys it observes) or a dirty-checked one, an Aurelia 1 get-only accessor (reads: its @computedFrom roots)
    const getterReads = (key: string): string[] | null => {
      const o = observers[key];
      if (isGetterObserver(o)) return readsOf(o).filter((r) => objOf(r) === vm).map((r) => keyOf(vm, r)!);
      const d = descriptorOf(vm, key);
      if (!d?.get || d.set) return null;
      if (version === 2) return o?.isDirty ? [] : null;
      return computedFromRoots(d.get) ?? [];
    };
    const getters = new Map<string, string[]>();
    const ownKeys: string[] = [];
    // The Set grows while it is walked, so what only getters read is listed too
    for (const key of own) {
      if (bindables.includes(key)) continue;
      const reads = getterReads(key);
      if (reads) getters.set(key, [...new Set(reads)].filter((read) => read && own.add(read)));
      else if (isPlainProperty(vm, key)) ownKeys.push(key);
    }
    ownKeys.sort();

    const fieldObserve = fieldState(controller, vm);
    const chains: DataFlowChain[] = [...bindables, ...ownKeys, ...[...getters.keys()].sort()].map((property) => {
      const { from, more } = upstream(controller, property, deps);
      const reads: Reads = (binding, frames) => (frames ? readsThrough(binding, frames, vm, property) : rootsOf(readAst(binding)).has(property));
      const chain: DataFlowChain = {
        property,
        bindable: bindables.includes(property),
        mode: from[0]?.mode ?? null,
        expression: from[0]?.expression ?? null,
        from,
        reacts: reactsOf(controller, property),
        to: downstream(controller, reads, deps, v1List),
      };
      if (more) chain.more = more;
      if (getters.has(property)) assign(chain, { getter: true, reads: getters.get(property) });
      const observe = !property.startsWith('_') && fieldObserve(property, observersOn(controller, vm)?.[property]);
      if (observe) chain.observe = observe;
      return chain;
    });
    if (version === 2) {
      for (const { obj, key, label } of foreignKeys(controller, deps)) {
        const reads: Reads = (binding, frames) => observes(bindingReads(binding), obj, key) || (!!frames && readsThrough(binding, frames, vm, null));
        chains.push({ property: label, bindable: false, mode: null, expression: null, from: [], reacts: reactsOf(controller, key, obj), to: downstream(controller, reads, deps, v1List) });
      }
    }
    return version === 1 ? { chains, v1Note: true } : { chains };
  } catch (error) {
    return errorOf(error);
  }
}

/** A method, getter or (without a getter) setter of the component, for Open in Sources */
export function memberSource(controller: Obj | null, member: string): Function | { error: string } {
  if (!controller) return DETACHED;
  const { value, get, set }: Obj = descriptorOf(controller.viewModel, member) ?? {};
  let fn: Function | undefined;
  try {
    // An observed getter of Aurelia 2 is an instance accessor; its observer keeps the class's getter and setter.
    // @computed asks for an observer and keeps it for the object: an empty one here, so the app still gets its own
    const { $get, $set } = get?.getObserver ? get.getObserver({}, { getComputedObserver: (_object: unknown, _key: unknown, own: PropertyDescriptor) => ({ $get: own.get }) }) : { $get: get, $set: set };
    fn = isFunction(value) ? value : $get ?? $set;
  } catch {}
  return fn ? originalOf(fn) : { error: `${member} is not a method or getter of this component` };
}

/** The callback of an Aurelia 2 `@watch`, for Open in Sources */
export function watchSource(controller: Obj | null, index: number): Function | { error: string } {
  if (!controller) return DETACHED;
  const watch = controller.definition?.watches?.[index];
  if (!watch) return { error: 'Watch not found' };
  return isFunction(watch.callback) ? originalOf(watch.callback) : memberSource(controller, String(watch.callback));
}

/** The view-model method a listener expression calls, e.g. `save` for `save()` */
export function calledMember(ast: Obj | undefined, vm: Obj | undefined): string | null {
  const call = unwrap(ast);
  return call && kindOf(call) === 'CallScope' && !call.ancestor && isFunction(vm?.[call.name]) ? call.name : null;
}
