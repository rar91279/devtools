import type { AureliaComponentTreeNode, ComponentNode, ComponentTreeSnapshot, HookCallError, TreeChangedPayload } from '../shared/types';
import { componentName, isV1DialogService, observersOf, observeState, v1HostTag, v1Instance, v2HostTag } from './v1';
import { registeredInstance } from './di';
import { errorOf } from './error-text';
import { astKind, unparseExpression } from './expression';
import { entriesOf, isArray, isCustomElement, keysOf, timeNow, valuesOf } from './natives';

// Public Aurelia 2 controller API only (architecture §1.4): children, viewModel, definition, vmKind, host, location, isActive, parent
type Controller = any;

export interface WalkedController {
  controller: Controller;
  parent: Controller | null;
  appIndex: number;
  inactive?: Inactive;
  /** The component an open dialog shows */
  dialog?: true;
}

type Inactive = NonNullable<ComponentNode['inactive']>;

/** The custom element a controller or one of its views belongs to */
export const elementOf = (owner: Controller) => {
  while (owner && !isCustomElement(owner)) owner = owner.parent;
  return owner;
};

/** Aurelia 2: the controller a binding holds; its field name is mangled, so it is matched by the root controller's class */
export const controllerIn = (binding: object, rootCtor: unknown) => valuesOf(binding).find((value) => value?.constructor === rootCtor);

const isActive = (c: Controller) => c?.isActive !== false;
const isControllerLike = (v: unknown) => typeof v === 'object' && v !== null && 'vmKind' in v;

// Template controllers keep their views in own fields (If.view/ifView/elseView, Repeat.views, ...)
export function viewsOf(controller: Controller): Controller[] {
  const vm = controller.viewModel;
  if (controller.vmKind !== 'customAttribute' || !controller.definition?.isTemplateController || !vm) return [];
  const views: Controller[] = [];
  for (const key of keysOf(vm)) {
    const value = vm[key];
    if (value === controller || value === controller.parent) continue;
    if (isControllerLike(value)) views.push(value);
    else if (isArray(value)) views.push(...value.filter(isControllerLike));
  }
  return views;
}

/** Aurelia 2: child controllers and the views of a template controller */
export const controllersIn = (controller: Controller): Controller[] => [...(controller.children ?? []), ...viewsOf(controller)];

/** Aurelia 2: the innermost synthetic view below `component` whose nodes hold `node`, not entering child custom elements */
export function innermostViewHolding(node: Node, component: Controller): Controller | null {
  const holds = (view: Controller) => (view.nodes?.childNodes ?? []).some((n: Node) => n === node || n.contains?.(node));
  let innermost: Controller | null = null;
  const visit = (controller: Controller) => {
    for (const child of controllersIn(controller)) {
      if (isCustomElement(child)) continue;
      if (child.vmKind === 'synthetic' && !holds(child)) continue;
      if (child.vmKind === 'synthetic') innermost = child;
      visit(child);
    }
  };
  visit(component);
  return innermost;
}

// Template controllers whose hidden view stays cached, ready to show again (if/else, switch, promise branches); an if with cache false still holds its old view but never shows it again
const KEEPERS = new Set(['if', 'case', 'default-case', 'pending', 'then', 'catch']);

// cached: also yield what a keeper holds in a deactivated view, marked inactive, with everything under it; inside it other template controllers add only the views they show
function* walk(controller: Controller, parent: Controller | null, appIndex: number, seen: Set<Controller>, cached = false, inactive: Inactive | false = false): Generator<WalkedController> {
  if (!controller || seen.has(controller) || (!inactive && !isActive(controller))) return;
  seen.add(controller);
  const synthetic = controller.vmKind === 'synthetic';
  if (!synthetic) yield inactive ? { controller, parent, appIndex, inactive } : { controller, parent, appIndex };
  const logicalParent = synthetic ? parent : controller;
  for (const child of controller.children ?? []) yield* walk(child, logicalParent, appIndex, seen, cached, inactive);
  const vm = controller.viewModel;
  const keeps = cached && KEEPERS.has(controller.definition?.name) && vm?.cache !== false;
  const views = inactive && !keeps ? viewsOf(controller).filter((view) => view === vm.view || vm.views?.includes(view)) : viewsOf(controller);
  for (const view of views) yield* walk(view, logicalParent, appIndex, seen, cached, inactive || (keeps && !isActive(view) ? (view === vm.elseView ? 'else' : true) : false));
}

/** What the open dialogs of an app show: roots of their own outside its host, so no other walk meets them. Undefined without a dialog service */
export const dialogsOf = (root: Controller): Controller[] | undefined => {
  const service: any = root?.behavior ? v1Instance(root.container, isV1DialogService) : registeredInstance(root?.container, 'IDialogService');
  return isArray(service?.controllers) ? service.controllers.map((dialog: any) => dialog.controller) : undefined;
};

export const withDialogs = (root: Controller): Controller[] => [root, ...(dialogsOf(root) ?? [])];

export function* walkControllers(roots: Controller[], seen = new Set<Controller>(), cached = false): Generator<WalkedController> {
  for (let i = 0; i < roots.length; i++) yield* walk(roots[i], null, i, seen, cached);
}

/** Where an added controller's bindings live: itself, its template-controller views and the view it sits in */
export function* bindingHosts(added: Controller[]): Generator<Controller> {
  const seen = new Set<Controller>();
  for (const controller of added) {
    for (const c of [controller, controller.parent, ...viewsOf(controller)]) {
      if (!c || seen.has(c)) continue;
      seen.add(c);
      yield c;
    }
  }
}

function kindOf(controller: Controller): ComponentNode['kind'] {
  if (isCustomElement(controller)) return 'custom-element';
  if (controller.vmKind === 'customAttribute') return controller.definition?.isTemplateController ? 'template-controller' : 'custom-attribute';
  return 'synthetic';
}

function inShadowRoot(controller: Controller): boolean {
  const node = controller.host ?? controller.location;
  return typeof ShadowRoot !== 'undefined' && node?.getRootNode?.() instanceof ShadowRoot;
}

// Calls visit for every element and comment under root, descending into attached shadow roots
function scanDom(root: Node, visit: (node: any) => void, shadowRoots: Node[]) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_COMMENT);
  for (let node: Node | null = root; node; node = walker.nextNode()) {
    visit(node);
    const shadow = (node as Element).shadowRoot;
    if (shadow) {
      shadowRoots.push(shadow);
      scanDom(shadow, visit, shadowRoots);
    }
  }
}

const isRendered = (branch: any) => !!branch?.view?.isActive;

// promise.bind keeps its branch view-models in public fields (runtime-html PromiseTemplateController)
function branchOf(controller: Controller): ComponentNode['branch'] {
  if (controller.vmKind !== 'customAttribute' || controller.definition?.name !== 'promise') return undefined;
  const vm = controller.viewModel;
  if (isRendered(vm?.fulfilled)) return 'resolved';
  if (isRendered(vm?.rejected)) return 'rejected';
  if (isRendered(vm?.pending)) return 'pending';
  return undefined;
}

// A comment (the anchor of a containerless element) has no localName
const nameHost = (node: ComponentNode, element: any) => {
  if (node.kind === 'custom-attribute' && element?.localName) node.hostTag = element.localName;
};

// View model of an if or switch -> its condition, which never changes, so only the first read of a tree looks it up
const conditions = new WeakMap<object, string>();

const conditionText = (ast: any): string | undefined => {
  const text = unparseExpression(ast);
  // unparseExpression puts Binary, Unary and Conditional whole in parentheses
  return (/nary|nal/.test(astKind(ast)!) ? text?.slice(1, -1) : text)?.slice(0, 200);
};

// aurelia-templating keeps the bindings into an attribute on its own controller
const v1ConditionOf = ({ viewModel, boundProperties }: Controller): string | undefined => {
  if (!viewModel || conditions.has(viewModel)) return conditions.get(viewModel);
  const ast = boundProperties?.find((p: any) => p.binding?.targetProperty === 'condition')?.binding.sourceExpression;
  const condition = ast && conditionText(ast);
  if (condition) conditions.set(viewModel, condition);
  return condition;
};

export type Annotate = (controller: Controller, node: ComponentNode) => void;

export interface CollectedTree {
  apps: ComponentNode[];
  controllers: Controller[];
  ids: string[];
  /** Shadow roots and the hosts of open dialogs, which an observer of the app host does not reach */
  outside: Node[];
  /** Rendered promise branches, so a branch swap without added or removed controllers still counts as a change */
  branches: string;
}

export function collectTree(roots: Controller[], getId: (c: Controller) => string, annotate?: Annotate, cached = false): CollectedTree {
  const seen = new Set<Controller>();
  const nodes = new Map<Controller, ComponentNode>();
  const apps: ComponentNode[] = [];
  const ids: string[] = [];
  const controllers: Controller[] = [];
  const outside: Node[] = [];
  let branches = '';

  // View model -> expression of its value binding, and expression -> text, which every copy of a template shares
  const values = new Map<unknown, any>();
  // The binding is in the list of the controller the if was created in. A hidden if no longer knows it, so the parent row and its views are read instead. Each list is read once, so many ifs in one view stay cheap
  const conditionOf = (viewModel: object, parent: Controller): string | undefined => {
    const known = conditions.get(viewModel);
    if (known) return known;
    if (!values.has(parent)) {
      values.set(parent, 0);
      for (const b of [parent, ...viewsOf(parent)].flatMap((host) => host.bindings ?? [])) if (b.targetProperty === 'value') values.set(b.target, b.ast);
    }
    const ast = values.get(viewModel);
    if (ast && !values.has(ast)) values.set(ast, conditionText(ast));
    const condition = values.get(ast);
    if (condition) conditions.set(viewModel, condition);
    return condition;
  };

  const add = ({ controller, parent, appIndex, inactive }: WalkedController) => {
    const node: ComponentNode = {
      componentId: getId(controller),
      name: String(controller.definition?.name ?? ''),
      kind: kindOf(controller),
      containerless: !!controller.definition?.containerless,
      inShadowRoot: inShadowRoot(controller),
      appIndex,
      children: [],
    };
    if (inactive) node.inactive = inactive;
    const tag = v2HostTag(controller);
    if (tag) node.tag = tag;
    nameHost(node, controller.host);
    const branch = branchOf(controller);
    if (branch) {
      node.branch = branch;
      branches += `${node.componentId}:${branch} `;
    }
    const condition = node.kind === 'template-controller' && /^(if|switch)$/.test(node.name) && conditionOf(controller.viewModel, controller.parent ?? parent);
    if (condition) node.condition = condition;
    annotate?.(controller, node);
    nodes.set(controller, node);
    controllers.push(controller);
    ids.push(node.componentId);
    (parent && nodes.get(parent) ? nodes.get(parent)!.children : apps).push(node);
  };

  for (const walked of walkControllers(roots, seen, cached)) add(walked);
  scanLate(roots, seen, outside, (found, root, appIndex, dialog) => {
    let parent = found.parent;
    while (parent && !nodes.has(parent)) parent = parent.parent;
    for (const walked of walk(found, parent ?? root, appIndex, seen, cached)) add(walked);
    if (dialog) nodes.get(found)!.dialog = true;
  });

  return { apps, controllers, ids, outside, branches };
}

// Controllers composed late (routed views, compose) are reachable only through the DOM, those of open dialogs through their service
function scanLate(roots: Controller[], seen: Set<Controller>, outside: Node[], visit: (found: Controller, root: Controller, appIndex: number, dialog?: boolean) => void) {
  roots.forEach((root, appIndex) => {
    const check = (found: Controller, dialog?: boolean) => {
      if (isControllerLike(found) && !seen.has(found) && isActive(found)) visit(found, root, appIndex, dialog);
    };
    const scan = (host: Node | undefined) => host && scanDom(host, ({ $au }) => $au && valuesOf($au).forEach((found) => check(found)), outside);
    for (const dialog of dialogsOf(root) ?? []) {
      check(dialog, true);
      if (dialog?.host) outside.push(dialog.host);
      scan(dialog?.host);
    }
    scan(root?.host);
  });
}

/** Every rendered non-synthetic controller in tree order, routed and composed ones and open dialogs included, each after its parent */
export function walkRendered(roots: Controller[]): WalkedController[] {
  const seen = new Set<Controller>();
  const out = [...walkControllers(roots, seen)];
  const listed = new Set(out.map((w) => w.controller));
  scanLate(roots, seen, [], (found, root, appIndex) => {
    let parent = found.parent;
    while (parent && !listed.has(parent)) parent = parent.parent;
    for (const walked of walk(found, parent ?? root, appIndex, seen)) {
      out.push(walked);
      listed.add(walked.controller);
    }
  });
  return out;
}

/** collectTree without building nodes: what the tree observer needs on every mutation burst */
export function collectIds(roots: Controller[], getId: (c: Controller) => string): Omit<CollectedTree, 'apps'> {
  const seen = new Set<Controller>();
  const ids: string[] = [];
  const controllers: Controller[] = [];
  const outside: Node[] = [];
  let branches = '';
  const add = ({ controller }: WalkedController) => {
    const id = getId(controller);
    const branch = branchOf(controller);
    if (branch) branches += `${id}:${branch} `;
    controllers.push(controller);
    ids.push(id);
  };
  for (const walked of walkControllers(roots, seen)) add(walked);
  scanLate(roots, seen, outside, (found, _root, appIndex) => {
    for (const walked of walk(found, null, appIndex, seen)) add(walked);
  });
  return { controllers, ids, outside, branches };
}

export function buildTree(roots: Controller[], getId: (c: Controller) => string, annotate?: Annotate, cached = false): ComponentTreeSnapshot | HookCallError {
  try {
    return { version: 2, apps: collectTree(roots, getId, annotate, cached).apps, generatedAt: timeNow() };
  } catch (error) {
    return errorOf(error);
  }
}

/** aurelia-templating: a view and the default content that its slots show, each a view of its own; none for what is no view.
    A slot that hands its content on (destinationSlots) also makes its default content, but does not show it at first; only `held` brings it in.
    The view of a routed or composed component comes without its slots: that component lists them itself */
export const v1WithSlots = (view: any, owner: Controller, held = false): any[] =>
  isArray(view?.controllers) ? [view, ...valuesOf<any>((v1Children(view, owner) === view.controllers && view.slots) || {}).flatMap((slot) => v1WithSlots((held || !slot.destinationSlots) && slot.contentView, owner, held))] : [];

/** aurelia-templating: a controller's own view plus the views in the ViewSlot of its element container (if, repeat, router-view, compose).
    A layout with view-cache keeps its earlier pages among the children of its view, unbound and before the one it shows; only `held` brings them in */
export const v1Views = (c: Controller, held = false): any[] => [c.view, c.view?.children?.filter((view: any, i: number, all: any[]) => held || view.isBound !== false || !all[i + 1]), c.container?.viewSlot?.children].flat().flatMap((view) => v1WithSlots(view, c, held));

/** The controllers a view brings in: the component of a routed or composed view, else those of its template */
export const v1Children = (view: any, owner: Controller): Controller[] => (view.controller && view.controller !== owner ? [view.controller] : view.controllers);

// A containerless element is replaced by a comment anchor, which its element container keeps
export const isV1Containerless = (c: Controller): boolean => !!c.behavior?.elementName && c.container?.element?.nodeType === 8;

// aurelia-templating-resources IfCore: a bound if keeps its hidden view while cache is on
const v1CachedView = (c: Controller): any => (c.isBound && c.behavior.liftsContent && c.viewModel?.showing === false && isArray(c.viewModel.view?.controllers) ? c.viewModel.view : null);

function* walkV1(controller: Controller, parent: Controller | null, appIndex: number, seen: Set<Controller>, cached = false, inactive = false): Generator<WalkedController> {
  if (!controller?.behavior || seen.has(controller)) return;
  seen.add(controller);
  yield inactive ? { controller, parent, appIndex, inactive } : { controller, parent, appIndex };
  for (const view of v1Views(controller)) {
    for (const child of v1Children(view, controller)) yield* walkV1(child, controller, appIndex, seen, cached, inactive);
  }
  const kept = cached && !inactive ? v1CachedView(controller) : null;
  for (const view of v1WithSlots(kept, controller)) for (const child of view.controllers) yield* walkV1(child, controller, appIndex, seen, cached, true);
}

export function* walkV1Controllers(roots: Controller[], cached = false, dialogs = false): Generator<WalkedController> {
  const seen = new Set<Controller>();
  const live = roots.filter((root) => root?.behavior);
  for (let appIndex = 0; appIndex < live.length; appIndex++) {
    const root = live[appIndex];
    yield* walkV1(root, null, appIndex, seen, cached);
    for (const dialog of (dialogs && dialogsOf(root)) || []) {
      for (const walked of walkV1(dialog, root, appIndex, seen, cached)) yield walked.controller === dialog ? { ...walked, dialog: true } : walked;
    }
  }
}

const v1KindOf = (behavior: any): ComponentNode['kind'] => {
  if (behavior.liftsContent) return 'template-controller';
  return behavior.attributeName && !behavior.elementName ? 'custom-attribute' : 'custom-element';
};

/** Every rendered controller of the page with those of open dialogs, Aurelia 2 first */
export const walkAll = (v2Roots: Controller[], v1Roots: Controller[]): WalkedController[] => [...walkRendered(v2Roots), ...walkV1Controllers(v1Roots, false, true)];

/** Rendered components with a property Aurelia polls, by the observers it already created, so no getter runs; $ and _ names are not marked in the inspector either */
export const dirtyCheckedIds = (v2Roots: Controller[], v1Roots: Controller[], getId: (c: Controller) => string): string[] =>
  walkAll(v2Roots, v1Roots)
    .filter(({ controller }) => entriesOf(observersOf(controller) ?? {}).some(([name, o]) => observeState(o) === 'dirty' && !/^[$_]/.test(name)))
    .map(({ controller }) => getId(controller));

// null when no root is a v1 controller
export function buildV1Tree(roots: Controller[], getId: (c: Controller) => string, cached = false): ComponentTreeSnapshot | null {
  if (!roots.some((root) => root?.behavior)) return null;
  const nodes = new Map<Controller, ComponentNode>();
  const apps: ComponentNode[] = [];
  for (const { controller, parent, appIndex, inactive, dialog } of walkV1Controllers(roots, cached, true)) {
    const node: ComponentNode = {
      componentId: getId(controller),
      name: componentName(controller),
      kind: v1KindOf(controller.behavior),
      containerless: isV1Containerless(controller),
      inShadowRoot: controller.container?.element?.getRootNode?.() instanceof ShadowRoot,
      appIndex,
      children: [],
    };
    if (inactive) node.inactive = true;
    if (dialog) node.dialog = true;
    const tag = v1HostTag(controller);
    if (tag) node.tag = tag;
    nameHost(node, controller.container?.element);
    const condition = node.kind === 'template-controller' && node.name === 'if' && v1ConditionOf(controller);
    if (condition) node.condition = condition;
    nodes.set(controller, node);
    (parent ? nodes.get(parent)!.children : apps).push(node);
  }
  return { version: 1, apps, generatedAt: timeNow() };
}

export function inactiveIds(nodes: ComponentNode[], out = new Set<string>()): Set<string> {
  for (const node of nodes) {
    if (node.inactive) out.add(node.componentId);
    inactiveIds(node.children, out);
  }
  return out;
}

export function markForced(nodes: ComponentNode[], forced: Set<string>): void {
  if (!forced.size) return;
  for (const node of nodes) {
    if (forced.has(node.componentId)) node.forced = true;
    markForced(node.children, forced);
  }
}

export function adaptV1Tree(roots: AureliaComponentTreeNode[], fallbackId: (node: AureliaComponentTreeNode) => string): ComponentTreeSnapshot {
  const convert = (node: AureliaComponentTreeNode, appIndex: number): ComponentNode => {
    const info = node.customElementInfo ?? node.customAttributesInfo[0];
    return {
      componentId: info?.instanceId ?? fallbackId(node),
      name: info?.name ?? node.tagName ?? '',
      kind: node.customElementInfo ? 'custom-element' : 'custom-attribute',
      containerless: false,
      inShadowRoot: false,
      appIndex,
      children: node.children.map((child) => convert(child, appIndex)),
    };
  };
  return { version: 1, apps: roots.map(convert), generatedAt: timeNow() };
}

export function diffIds(prev: string[], next: string[]): TreeChangedPayload {
  const before = new Set(prev);
  const after = new Set(next);
  return { added: next.filter((id) => !before.has(id)), removed: prev.filter((id) => !after.has(id)) };
}

export interface TreeObserverOptions {
  getRoots: () => Controller[];
  getV1Roots?: () => { roots: Controller[]; hosts: Node[] } | null;
  getId: (c: Controller) => string;
  /** added: the controllers the burst added (Aurelia 2 only), so the binding patches need not walk the whole app */
  emit: (kind: 'tree-changed', payload: TreeChangedPayload, added: Controller[] | undefined) => void;
  setTimeout: (fn: () => void, ms: number) => unknown;
  clearTimeout: (handle: any) => void;
  MutationObserver?: typeof MutationObserver;
}

const DEBOUNCE = 100;

// One MutationObserver per app host, shadow root and open dialog, attached only while active; mutations are debounced and diffed by id
export function createTreeObserver({ getRoots, getV1Roots, getId, emit, setTimeout, clearTimeout, MutationObserver: Observer = globalThis.MutationObserver }: TreeObserverOptions) {
  const observed = new Map<Node, MutationObserver>();
  let lastIds: string[] = [];
  let branches = '';
  let timer: unknown = null;
  let active = false;
  // Of the last read: looking for apps searches the whole page
  let appRoots: Controller[] = [];
  let shownDialogs: string | undefined;
  let dialogTimer: unknown = null;

  const later = () => {
    if (timer === null) timer = setTimeout(recollect, DEBOUNCE);
  };

  // Undefined without a dialog service
  const openDialogs = () => {
    const lists = appRoots.map(dialogsOf).filter((list) => list);
    return lists.length ? lists.flat().filter((c) => c && isActive(c)).map(getId).join() : undefined;
  };

  // The body also changes for toasts and tooltips, so the components are read only when other dialogs are open.
  // A dialog puts its host into the body first; its service lists it once it has loaded and its transition is over, and that changes no node
  const checkDialogs = (ms: number) => {
    const open = openDialogs();
    if (open === undefined) return;
    if (open !== shownDialogs) later();
    if (dialogTimer !== null) clearTimeout(dialogTimer);
    dialogTimer = ms < 9000 ? setTimeout(() => checkDialogs(ms * 3), ms) : null;
  };

  const sync = (targets: Node[], roots: Controller[]) => {
    appRoots = roots;
    const wanted = new Set(targets);
    // only its direct children, where dialogs put their hosts
    if (targets.length) {
      wanted.add(document.body);
      shownDialogs = openDialogs();
    }
    for (const [target, observer] of observed) {
      if (!wanted.has(target)) {
        observer.disconnect();
        observed.delete(target);
      }
    }
    for (const target of wanted) {
      if (observed.has(target)) continue;
      const subtree = targets.includes(target);
      const observer = new Observer(() => {
        if (subtree) later();
        if (target === document.body) checkDialogs(300);
      });
      observer.observe(target, { childList: true, subtree });
      observed.set(target, observer);
    }
  };

  const collectV1 = ({ roots, hosts }: { roots: Controller[]; hosts: Node[] }) => {
    const ids: string[] = [];
    const outside = new Set<Node>();
    for (const { controller, dialog } of walkV1Controllers(roots, false, true)) {
      ids.push(getId(controller));
      const rootNode = dialog ? controller.view?.firstChild?.parentNode : controller.container?.element?.getRootNode?.();
      if (dialog ? rootNode : rootNode instanceof ShadowRoot) outside.add(rootNode);
    }
    sync([...hosts, ...outside], roots);
    return { ids, controllers: undefined };
  };

  const collect = () => {
    const roots = getRoots();
    const v1 = roots.length ? null : getV1Roots?.();
    branches = '';
    if (v1) return collectV1(v1);
    const collected = collectIds(roots, getId);
    branches = collected.branches;
    sync([...roots.map((root) => root?.host).filter(Boolean), ...collected.outside], roots);
    return collected;
  };

  function recollect() {
    timer = null;
    if (!active) return;
    try {
      const before = branches;
      const { ids, controllers } = collect();
      const diff = diffIds(lastIds, ids);
      lastIds = ids;
      if (!diff.added.length && !diff.removed.length && branches === before) return;
      const added = new Set(diff.added);
      // a swapped promise branch can hold lazily created bindings outside any added controller, so walk everything
      emit('tree-changed', diff, branches === before ? controllers?.filter((_, i) => added.has(ids[i])) : undefined);
    } catch {
      // a page mid-update can throw; the next mutation re-collects
    }
  }

  return {
    // An app that composes after activation has no observed host yet
    refresh: later,
    // A read mid-burst sees a state the burst may undo (a hide and show), so the burst is diffed against what it saw
    flush() {
      if (timer === null) return;
      clearTimeout(timer);
      recollect();
    },
    setActive(on: boolean) {
      if (on === active) return;
      active = on;
      if (timer !== null) clearTimeout(timer);
      timer = null;
      if (dialogTimer !== null) clearTimeout(dialogTimer);
      dialogTimer = null;
      if (on) {
        try {
          lastIds = collect().ids;
        } catch {
          lastIds = [];
        }
      } else {
        sync([], []);
      }
    },
  };
}
