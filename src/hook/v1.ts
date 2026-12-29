import type { AppRecord } from './apps';
import { forEachResourceUse } from './expression';
import { methodOwner } from './patch';
import { v1Views, walkV1Controllers, withDialogs } from './tree';
import type { Patches } from './vm-hooks';
import { entriesOf, getProto, hasOwn, isArray, isCustomElement, isFunction, levelsOf, ownDesc, ownDescs } from './natives';

type Obj = Record<string, any>;

export const v1Records = (records: AppRecord[]): AppRecord[] => records.filter((record) => record.version === 1 && record.aurelia?.root?.behavior);
/** Each app root followed by the components its open dialogs show, which are roots of their own */
export const v1Roots = (records: AppRecord[]): any[] => v1Records(records).flatMap(({ aurelia: { root } }) => withDialogs(root));

// aurelia-dependency-injection keeps a public `_resolvers` Map of StrategyResolver {strategy, state}; services are found by shape, so renamed classes still match
export const v1Resolvers = (container: any): Map<unknown, any> | undefined => (container?._resolvers instanceof Map ? container._resolvers : undefined);

export function v1Instance(container: any, test: (value: any) => boolean): any {
  for (let c = container; c; c = c.parent) {
    for (let resolver of v1Resolvers(c)?.values() ?? []) {
      // a key registered twice holds a list, and the container answers with its first
      if (resolver?.strategy === 4) resolver = resolver.state[0];
      const state = resolver?.strategy === 0 ? resolver.state : undefined;
      if (state && typeof state === 'object' && test(state)) return state;
    }
  }
  return undefined;
}

export const isEventAggregator = (value: any): boolean =>
  isFunction(value.publish) && isFunction(value.subscribe) && !!value.eventLookup && isArray(value.messageHandlers);
const isSignaler = (value: any): boolean => isFunction(value.signal) && !!value.signals && typeof value.signals === 'object';

type GetByName = (container: any, name: string) => any;

export const eventAggregatorOf = (record: AppRecord, getByName: GetByName): any =>
  record.version === 2 ? getByName(record.container, 'IEventAggregator') : v1Instance(record.container, isEventAggregator);

export const signalerOf = (record: AppRecord, getByName: GetByName): any =>
  record.version === 2 ? getByName(record.container, 'ISignaler') : v1Instance(record.container, isSignaler);

// A class subscription: v2 keeps {type, cb}, v1's Handler keeps {messageType, callback}
export const handlerType = (handler: any): unknown => handler?.type ?? handler?.messageType;
export const handlerCallback = (handler: any): unknown => handler?.cb ?? handler?.callback;

// Classes and keys that aurelia-framework, -templating, -binding, -router and -event-aggregator register in an app's root container
export const V1_FRAMEWORK_NAMES: ReadonlySet<string> = new Set(`
Animator ActivateNextStep AppRouter AttributeMap Aurelia BindingEngine BindingLanguage BindingSignaler
BuildNavigationPlanStep CanActivateNextStep CanDeactivatePreviousStep CommitChangesStep CompositionEngine
CompositionTransaction Container DeactivatePreviousStep DirtyChecker Element EventAggregator EventManager History
HTMLSanitizer LinkHandler Loader LoadRouteStep ModuleAnalyzer ObserverLocator Parser PipelineProvider PipelineSlot
RepeatStrategyLocator RouteLoader Router SVGAnalyzer SyntaxInterpreter TaskQueue TemplatingBindingLanguage
TemplatingEngine ViewCompiler ViewEngine ViewLocator ViewResources aurelia-dom-boundary
`.trim().split(/\s+/));
// HtmlBehaviorResource.prototype.aliases is a method that throws; only an own array holds aliases
export const v1Aliases = (behavior: any): string[] => {
  const value = behavior ? ownDesc(behavior, 'aliases')?.value : undefined;
  return isArray(value) ? value.map(String) : [];
};

export const isV1ResourceName = (name: string): boolean => /(?:BindingBehavior|ValueConverter)$/.test(name);

/** Observers the framework already created on an object: `$observers` on Aurelia 2, `__observers__` on Aurelia 1 */
export const observersOn = (controller: any, obj: any): Record<string, any> | null => {
  if (controller?.definition) return obj?.$observers ?? null;
  return controller?.behavior ? (obj?.__observers__ ?? null) : null;
};

// How many of our own listeners an observer has; the view does not follow a property because DevTools does
const ours = new WeakMap<object, number>();

/** Bindings and watchers on an observer (v1 hasSubscribers() and its contexts, v2 subs.count), without our own */
function readers(o: any): number {
  const all = o.subs ? o.subs.count : o.hasSubscribers() && ([0, 1, 2].filter((i) => o['_context' + i]).length + (o._contextsRest?.length ?? 0) || 1);
  return all - (ours.get(o) ?? 0);
}

/** 'none' when no binding or watcher subscribes (an observer without subscribers to count is read), 'dirty' for a subscribed dirty-check property, which is what the dirty checker tracks */
export const observeState = (o: any): 'none' | 'dirty' | undefined =>
  !o || ((o.subs || isFunction(o.hasSubscribers)) && readers(o) <= 0) ? 'none' : isFunction(o.isDirty) ? 'dirty' : undefined;

export const observersOf = (controller: any): Record<string, any> | null => observersOn(controller, controller?.viewModel);

export const bindableNames = (controller: any): string[] => [...Object.keys(controller?.definition?.bindables ?? {}), ...(controller?.behavior?.properties ?? []).map((p: any) => p.name)];

/** observeState of a component field; an unsubscribed bindable or @observable is 'unread': its change callback still runs, the view just does not read it */
export const fieldState = (controller: any, viewModel: any) => {
  let declared: string[] | undefined;
  return (name: string, o: any): 'none' | 'dirty' | 'unread' | undefined => {
    const state = observeState(o);
    return state === 'none' && o && (declared ??= [...bindableNames(controller), ...observableNames(controller, viewModel)]).includes(name) ? 'unread' : state;
  };
};

/** Aurelia 1: @observable keeps the value of an accessor beside it, not enumerable, under _name */
export const isV1Observable = (proto: any, name: string, get: any): boolean => {
  // shortcut: a hand-written @computedFrom('_x') getter and setter with a non-enumerable _x on the prototype also counts, upgrade on a user report
  const twin = get.dependencies && ownDesc(proto, `_${name}`);
  return !!twin && 'value' in twin && !twin.enumerable;
};

/** @observable class accessors that are not bindables, nearest class first; reads descriptors only, runs no getter */
export function observableNames(controller: any, viewModel: any): string[] {
  const v1 = !!controller?.behavior;
  const bindables = new Set(bindableNames(controller));
  const names: string[] = [];
  for (const proto of levelsOf(viewModel && getProto(viewModel))) {
    for (const [name, desc] of entriesOf(ownDescs(proto))) {
      if (name === 'constructor' || name[0] === '_' || name[0] === '$' || bindables.has(name) || names.includes(name)) continue;
      const get: any = desc.get;
      if (!isFunction(get) || !isFunction(desc.set)) continue;
      if (v1 ? isV1Observable(proto, name, get) : isFunction(get.getObserver)) names.push(name);
    }
  }
  return names;
}

const CONTEXT = 'aurelia-devtools';

/** Subscribes to one observer; v1 calls callable.call(context, newValue, oldValue), v2 subscriber.handleChange(newValue, oldValue). */
export function listen(controller: any, observer: any, listener: (newValue: unknown, oldValue: unknown) => void): () => void {
  const args = controller?.definition
    ? [{ handleChange: listener }]
    : [CONTEXT, { call: (_context: unknown, newValue: unknown, oldValue: unknown) => listener(newValue, oldValue) }];
  const count = (by: number) => ours.set(observer, (ours.get(observer) ?? 0) + by);
  observer.subscribe(...args);
  count(1);
  return () => {
    count(-1);
    observer.unsubscribe(...args);
  };
}

export const observerLocatorOf = (controller: any, getByName: GetByName): any =>
  controller.definition
    ? getByName(controller.container, 'IObserverLocator')
    : v1Instance(controller.container, (value) => isFunction(value.getArrayObserver));

export function v1ComponentType(controller: any): Function | null {
  const Type = controller?.behavior?.target ?? controller?.viewModel?.constructor;
  return isFunction(Type) && Type !== Object ? Type : null;
}

export const componentName = (controller: any): string => {
  const name = String(controller?.definition?.name ?? controller?.behavior?.elementName ?? controller?.behavior?.attributeName ?? '');
  // aurelia-templating calls every composed class without a name of its own the same; a minified class name says less than that
  const own = name === 'dynamic-element' && kebab(v1ComponentType(controller)?.name ?? '');
  return own && own.length > 2 ? own : name;
};

// The tag a template wrote (<require as>, Aurelia 2 aliases or import as) when it is not the registered name; as-element hosts have no hyphen and keep the name
const writtenTag = (host: any, name: string): string | undefined =>
  host?.nodeType === 1 && host.localName !== name && host.localName.includes('-') ? host.localName : undefined;

// Roots and routed or composed content sit in an element whose au.controller is another one, so only an owned host counts
export function v1HostTag(controller: any): string | undefined {
  const element = controller?.container?.element;
  return element?.au?.controller === controller ? writtenTag(element, componentName(controller)) : undefined;
}

// A root's host is any element the app was started on
export const v2HostTag = (controller: any): string | undefined =>
  controller?.parent && isCustomElement(controller) ? writtenTag(controller.host, componentName(controller)) : undefined;

// Same walk as aurelia-dependency-injection's _createInvocationHandler: own `inject` (array or function) of the class and each base class,
// or the class's own design:paramtypes when no class in the chain has `inject` (@autoinject and parameter decorators set `inject`)
export function v1InjectKeys(Type: unknown): unknown[] {
  if (isFunction(Type) && (Type as any).inject === undefined) {
    try {
      const meta = isFunction((Reflect as any).getOwnMetadata) ? (Reflect as any).getOwnMetadata('design:paramtypes', Type) : undefined;
      return isArray(meta) ? meta.slice() : [];
    } catch {
      return [];
    }
  }
  const keys: unknown[] = [];
  for (let ctor: any = Type; isFunction(ctor); ctor = getProto(ctor)) {
    if (!hasOwn(ctor, 'inject')) continue;
    try {
      const own = isFunction(ctor.inject) ? ctor.inject() : ctor.inject;
      if (isArray(own)) keys.push(...own);
    } catch {
      // a throwing inject() lists nothing, as Aurelia would fail to create the component
    }
  }
  return keys;
}

// Lazy, All, Optional, Parent, Factory keep `_key`; NewInstance keeps `key`
export function v1ResolverKey(key: any): { kind: string; inner: unknown } | null {
  if (!key || typeof key !== 'object' || !isFunction(key.get)) return null;
  const inner = 'key' in key ? key.key : '_key' in key ? key._key : undefined;
  return inner === undefined ? null : { kind: String(key.constructor?.name ?? ''), inner };
}

// aurelia-i18n I18N, aurelia-dialog DialogService and aurelia-validation Validator, matched by the members the built-in panels read
export const isV1I18n = (value: any): boolean =>
  isFunction(value?.getLocale) && isFunction(value.setLocale) && !!value.i18next && typeof value.i18next === 'object';
export const isV1DialogService = (value: any): boolean =>
  isArray(value?.controllers) && isFunction(value.open) && typeof value.hasOpenDialog === 'boolean';
export const isV1Validator = (value: any): boolean => isFunction(value?.validateProperty) && isFunction(value.validateObject);

const isCompositionEngine = (value: any): boolean => isFunction(value.ensureViewModel) && isFunction(value.createController);
const kebab = (name: string): string => name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').replace(/([A-Z])([A-Z][a-z])/g, '$1-$2').toLowerCase();

/** aurelia-templating sets viewModelResource to a ResourceDescription or `{ metadata, value }`; both keep the HtmlBehaviorResource in metadata */
export const routeViewModelName = ({ viewModel, viewModelResource: resource }: any): string =>
  componentName({ behavior: resource?.metadata ?? resource, viewModel }) || kebab(viewModel.constructor?.name ?? '');

/** The router creates a routed view model through the engine and calls canActivate and activate before its controller exists */
export function wrapV1RouteViewModels(patches: Patches, container: unknown, onViewModel: (viewModel: object, name: string) => void): void {
  const engine = v1Instance(container, isCompositionEngine);
  const proto = engine && methodOwner(engine, 'ensureViewModel');
  if (!proto) return;
  const report = (context: any): void => {
    try {
      if (context?.viewModel && typeof context.viewModel === 'object') onViewModel(context.viewModel, routeViewModelName(context));
    } catch {
      // our callback never changes what the page gets
    }
  };
  patches.wrap(proto, 'ensureViewModel', (orig, self, args) => {
    const result = orig.apply(self, args);
    if (result && isFunction(result.then)) result.then(report, () => undefined);
    else report(args[0]);
    return result;
  });
}

export interface V1Item {
  tc: Obj;
  views: Obj[];
  index: number;
}

const v1RepeatOf = (au: any): any => au?.repeat ?? au?.['virtual-repeat'];

/** Aurelia 1: the repeat or `with` whose view holds `context`, found through the comment anchors after `from` and its ancestors */
export function v1TemplateController(context: unknown, from: Node | null, refs: (node: Element) => any): V1Item | null {
  for (let node = from; node; node = node.parentNode) {
    for (let sibling = node.nextSibling; sibling; sibling = sibling.nextSibling) {
      const au = sibling.nodeType === 8 ? refs(sibling as unknown as Element) : undefined;
      const tc = v1RepeatOf(au);
      if (tc) {
        const views: Obj[] = tc.viewModel?.viewSlot?.children ?? [];
        const index = views.findIndex((view) => view.bindingContext === context || view.overrideContext === context);
        if (index !== -1) return { tc, views, index };
      }
      if (au?.with && au.with.viewModel?.value === context) return { tc: au.with, views: [], index: -1 };
    }
  }
  return null;
}

/** Aurelia 1 keeps only the parts of `repeat.for`: the local, or the key and value of `[key, value] of` */
export function v1Declaration(vm: Obj): string {
  const first = vm.viewSlot?.children?.[0]?.bindingContext;
  return first && !hasOwn(first, vm.local) ? `[${vm.key}, ${vm.value}]` : vm.local;
}

const viewHolds = (view: Obj, node: Node): boolean => {
  for (let child: Node | null = view.firstChild; child; child = child.nextSibling) {
    if (child === node) return true;
    if (child === view.lastChild) break;
  }
  return false;
};

/** Aurelia 1: the innermost repeat or `with` view holding `node`, searched up to `stop` (the owning component's host) */
export function v1ViewHolding(node: Node, stop: Node, refs: (node: Element) => any): Obj | null {
  for (let current: Node | null = node; current && current !== stop; current = current.parentNode) {
    for (let sibling = current.nextSibling; sibling; sibling = sibling.nextSibling) {
      const au = sibling.nodeType === 8 ? refs(sibling as unknown as Element) : undefined;
      const views: Obj[] = (v1RepeatOf(au) ?? au?.with)?.viewModel?.viewSlot?.children ?? [];
      const view = views.find((v) => viewHolds(v, current!));
      if (view) return view;
    }
  }
  return null;
}

export interface V1Owned { controller: any; outer: any | null; owned: Array<[binding: any, owner: any | null]>; views: Array<[view: any, owner: any | null]> }

/** Aurelia 1: each rendered controller with the element around it, and the bindings and views it renders with the element whose template holds them */
export function* walkV1Owned(roots: any[]): Generator<V1Owned> {
  const inner = new Map<any, any>();
  const views = new Set<unknown>();
  for (const { controller, parent } of walkV1Controllers(roots)) {
    const outer = parent ? (inner.get(parent) ?? null) : null;
    inner.set(controller, controller.behavior.elementName ? controller : outer);
    // the bindings into a child's bindables sit on the child (boundProperties) but belong to the template around it
    const owned: V1Owned['owned'] = (controller.boundProperties ?? []).map((property: any) => [property?.binding, outer]);
    const rendered: V1Owned['views'] = [];
    for (const view of v1Views(controller)) {
      if (views.has(view)) continue;
      views.add(view);
      const owner = view.controller?.behavior?.elementName ? view.controller : inner.get(controller);
      rendered.push([view, owner]);
      for (const binding of view.bindings ?? []) owned.push([binding, owner]);
    }
    yield { controller, outer, owned, views: rendered };
  }
}

/** Aurelia 1: tells the routed, composed or containerless component that rendered a node; nothing on the node leads to those */
export function v1Places(roots: any[]): (node: any) => any {
  const places = new Map<any, any>();
  for (const { controller } of walkV1Controllers(roots)) {
    const { firstChild, lastChild, bindings } = controller.view ?? {};
    // a view that stands in a slot has lost its ends, blank text that Aurelia leaves behind; its bindings still know its elements
    if (firstChild && !firstChild.isConnected) {
      for (const { target } of bindings ?? []) places.set(target?.nodeType === 3 && !target.auAssignedSlot ? target.parentNode : target, controller);
    }
    for (let node = firstChild; node && node.parentNode === lastChild.parentNode; node = node === lastChild ? null : node.nextSibling) places.set(node, controller);
  }
  return (node) => {
    const place = places.get(node);
    const layout = node.auAssignedSlot?.ownerView;
    // what stands in a slot belongs to the page, not to the layout around it; a routed view is a direct child of the layout's view, the shown one the last
    return place && place.view !== layout ? place : (layout?.children.at(-1)?.controller ?? place);
  };
}

export function v1BindingOwners(roots: any[]): Map<object, any> {
  const owners = new Map<object, any>();
  for (const { owned } of walkV1Owned(roots)) for (const [binding, owner] of owned) if (binding && owner) owners.set(binding, owner);
  return owners;
}

/** aurelia-templating-binding: a part of a longer interpolation points to it as parent; a one-part interpolation keeps left and right on its own target */
export function v1SignalKind(binding: any): 'vc' | 'interp' | 'text' {
  let vc = false;
  forEachResourceUse(binding.sourceExpression, (kind) => (vc ||= kind === 'value-converter'));
  if (vc) return 'vc';
  return binding.parent || ('left' in binding && binding.targetProperty !== 'textContent') ? 'interp' : 'text';
}
