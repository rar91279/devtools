import type {
  AvailableService,
  ContainerLookup,
  HookCallError,
  Property,
  RegistrationConsumer,
  ServiceContainerInfo,
  ServiceKeyKind,
  ServiceLifetime,
  ServiceOrigin,
  ServiceRegistration,
  SetPropertyResult,
} from '../shared/types';
import type { AppRecord } from './apps';
import { walkV1Controllers, type WalkedController } from './tree';
import { FRAMEWORK_NAMES } from './framework-names';
import { isInstanceProvider, isResolver, isV1Resolver, isV2Resolver, providedInstance, skippedFields, strategyOf, v2InjectKeys } from './di';
import { componentName, isV1ResourceName, v1ComponentType, v1InjectKeys, v1ResolverKey, V1_FRAMEWORK_NAMES } from './v1';
import { errorOf } from './error-text';
import { writeProperty } from './own-write';
import { getProto, isArray, isFunction, isObject, isString } from './natives';

type Controller = any;

export interface ServicesDeps {
  getAppRecords: () => AppRecord[];
  walkControllers: (roots: Controller[]) => Iterable<WalkedController>;
  getInstanceId: (controller: Controller) => string;
  getControllerByInstanceId: (id: string) => Controller | null;
  toProperties: (target: ServiceTarget) => Property[];
  di: {
    listRegistrations: (container: unknown) => Array<{ key: unknown; resolver: any }>;
    resolverInstance: (resolver: unknown) => unknown;
  };
}

/** A created service as the hook reads a component: an object with a name. id: service#<container>#<name> */
export interface ServiceTarget {
  service: true;
  viewModel: any;
  container: any;
  definition?: { name: string };
  behavior?: { elementName: string };
  /** Of the component that owns the container */
  readonly isActive?: boolean;
}

export interface DescribedRegistration {
  row: ServiceRegistration;
  key: unknown;
  resolver: any;
}

export interface OwnInstance {
  appIndex: number;
  containerId: string;
  owner: string;
  instance: object;
}

interface ListedContainer {
  info: ServiceContainerInfo;
  controller: Controller | null;
}

const LIFETIMES: ServiceLifetime[] = ['instance', 'singleton', 'transient', 'callback', 'array', 'alias'];
const SERVICE_TYPES: Record<ServiceKeyKind, AvailableService['type']> = { interface: 'interface', class: 'service', string: 'token', other: 'unknown' };
const RESOURCE_PREFIX = 'au:resource:';


function safeString(value: unknown): string {
  try {
    return String(value);
  } catch {
    return '(unnamed)';
  }
}

const ANONYMOUS = '(anonymous)';
// Same rule as the Messaging tab: bundlers shorten class names to one or two characters
const looksMinified = (name: string): boolean => name.length <= 2;

interface KeyName {
  name: string;
  keyKind: ServiceKeyKind;
  minified?: true;
}

// A minified resource class still carries its definition name in the static $au
function className(type: any): Pick<KeyName, 'name' | 'minified'> | undefined {
  const name = isFunction(type) ? type.name : undefined;
  if (!isString(name) || !name) return undefined;
  if (!looksMinified(name)) return { name };
  const defined = type.$au?.name;
  return isString(defined) && defined ? { name: defined } : { name, minified: true };
}

// The class a resolver builds or has built
function resolvedClass(resolver: any): unknown {
  const strategy = strategyOf(resolver);
  const state = stateOf(resolver);
  if (strategy === 0 && typeof state === 'object' && state !== null && state.constructor !== Object) return state.constructor;
  return strategy === 1 || strategy === 2 ? state : undefined;
}

const aliasName = (named: KeyName): string => (named.minified ? `${named.name} (minified)` : named.name);

// A key without a name of its own (a plain object, an anonymous class) is named after what its resolver holds
function resolvedName(resolver: any): string | undefined {
  const strategy = strategyOf(resolver);
  const state = stateOf(resolver);
  if (strategy === 0 && typeof state === 'object' && state?.constructor?.name && state.constructor !== Object) return `instance of ${state.constructor.name}`;
  if (strategy === 3 && isFunction(state) && state.name) return `callback ${state.name}`;
  return undefined;
}

export function keyName(key: any, resolver?: unknown): KeyName {
  if (key?.friendlyName === ANONYMOUS) return { name: ANONYMOUS, ...className(resolvedClass(resolver)), keyKind: 'interface' };
  if (isString(key?.friendlyName)) return { name: key.friendlyName, keyKind: 'interface' };
  if (isFunction(key) && key.name) return { ...className(key)!, keyKind: 'class' };
  if (isString(key)) return { name: key, keyKind: 'string' };
  if (typeof key === 'symbol') return { name: key.description || String(key), keyKind: 'other' };
  const resolved = resolvedName(resolver);
  if (isFunction(key)) return { name: resolved ?? 'Anonymous', keyKind: 'class' };
  return { name: resolved ?? safeString(key), keyKind: 'other' };
}

const stateOf = (resolver: any): unknown => (isV2Resolver(resolver) ? resolver._state : resolver?.state);

const hasCachedFactory = (resolver: any): boolean =>
  Object.keys(resolver).some((k) => k !== '_state' && isFunction(resolver[k]?.construct));

// Aurelia 1 turns a resolved singleton into strategy 0, so an instance of its own key class counts as a singleton
const isV1Singleton = (resolver: any, key: unknown): boolean => isV1Resolver(resolver) && isFunction(key) && resolver.state instanceof key;

// Same rule as getServiceSource: a literal object, array or primitive has no class to open
const isPlainValue = (value: any): boolean => !isFunction(value) && (value == null || typeof value !== 'object' || value.constructor === Object || value.constructor === Array || getProto(value) === null);

export function lifetimeOf(resolver: any, key?: unknown): Pick<ServiceRegistration, 'lifetime' | 'instantiated' | 'aliasOf' | 'count' | 'noClass'> {
  if (isInstanceProvider(resolver)) return { lifetime: 'instance', instantiated: providedInstance(resolver) != null };
  const strategy = strategyOf(resolver);
  const lifetime = strategy === undefined ? 'unknown' : LIFETIMES[strategy];
  switch (lifetime) {
    case 'instance':
      if (hasCachedFactory(resolver) || isV1Singleton(resolver, key)) return { lifetime: 'singleton', instantiated: true };
      return { lifetime, instantiated: true, ...(isPlainValue(stateOf(resolver)) && { noClass: true as const }) };
    case 'singleton':
      return { lifetime, instantiated: false };
    case 'array':
      return { lifetime, instantiated: null, count: isArray(stateOf(resolver)) ? (stateOf(resolver) as unknown[]).length : 0 };
    case 'alias':
      return { lifetime, instantiated: null, aliasOf: aliasName(keyName(stateOf(resolver))) };
    default:
      return { lifetime, instantiated: null };
  }
}

function originOf(key: any, named: KeyName, resolver: any, row: Pick<ServiceRegistration, 'aliasOf'>): ServiceOrigin {
  // Keyless rows are named after their instance or callback (resolvedName), so match the class name underneath
  const name = named.name.replace(/^(instance of|callback) /, '');
  if (isString(key) && key.startsWith(RESOURCE_PREFIX)) return 'resource';
  if (row.aliasOf?.startsWith(RESOURCE_PREFIX)) return 'resource';
  if (isString(key) && key.startsWith('au:')) return 'framework';
  // Registration.* always creates a Resolver; other resolver classes (InstanceProvider, ...) come from the framework
  if (!isResolver(resolver) && !isScopedInstance(key, resolver)) return 'framework';
  // shortcut: Aurelia's own unnamed interfaces (IModuleLoader, ICacheService, ...) differ from an app's only by a readable class name; revisit if app rows show up as framework
  if (key?.friendlyName === ANONYMOUS) return named.minified || name === ANONYMOUS || FRAMEWORK_NAMES.has(name) ? 'framework' : 'app';
  if (isV1Resolver(resolver)) return V1_FRAMEWORK_NAMES.has(name) ? 'framework' : isV1ResourceName(name) ? 'resource' : 'app';
  return FRAMEWORK_NAMES.has(name) ? 'framework' : 'app';
}

// newInstanceForScope names its provider String(key); the framework's own providers carry fixed names such as 'IController'
const isScopedInstance = (key: unknown, resolver: any): boolean => isInstanceProvider(resolver) && resolver.friendlyName === safeString(key);

const isReference = (value: unknown): value is object => isObject(value);

// App bundlers minify framework class names: a class that a framework or resource row aliases, implements or shares an instance with takes its origin
function inheritOrigins(described: DescribedRegistration[]): void {
  const origins = new Map<unknown, ServiceOrigin>();
  const claim = (resolver: any, origin: ServiceOrigin) => {
    const state = stateOf(resolver);
    if (!isReference(state)) return;
    origins.set(state, origin);
    const type = resolvedClass(resolver);
    if (type !== state && isFunction(type)) origins.set(type, origin);
  };
  for (const { row, resolver } of described) {
    if (row.origin === 'app' || !isResolver(resolver)) continue;
    claim(resolver, row.origin);
    // an array registration (IAttributePattern, IRenderer, ...) holds one resolver per item
    const items = stateOf(resolver);
    if (isArray(items)) for (const item of items) if (isResolver(item)) claim(item, row.origin);
  }
  for (const { row, key, resolver } of described) {
    if (row.origin !== 'app') continue;
    row.origin = origins.get(key) ?? (isReference(stateOf(resolver)) ? origins.get(stateOf(resolver)) : undefined) ?? 'app';
  }
}

export function createServices(deps: ServicesDeps) {
  function namesOf(described: DescribedRegistration[]): ServiceContainerInfo['ownNames'] {
    const names: ServiceContainerInfo['ownNames'] = { app: [], framework: [] };
    for (const { row } of described) if (row.origin !== 'resource') names[row.origin].push(row.name);
    return names;
  }

  // Services hides resource rows, so a container holding only resources (its own key, local dependencies) is not listed: Resources shows those.
  // A framework row counts when the app registered it (a feature's own event aggregator); per-component providers and instances (route context, shadow boundary) do not
  const ownsRegistrations = (described: DescribedRegistration[]): boolean =>
    described.some(({ row, resolver }) => row.origin === 'app' || (row.origin === 'framework' && isResolver(resolver) && row.lifetime !== 'instance'));

  // Aurelia 1 controllers have no parent link: the component tree walk reaches routed and containerless ones, which have no host element
  function collectV1(record: AppRecord, rootId: string, listed: ListedContainer[], nearest: Map<Controller, string>): void {
    for (const { controller, parent } of walkV1Controllers([record.aurelia?.root])) {
      const parentId = (parent && nearest.get(parent)) || rootId;
      nearest.set(controller, parentId);
      const own = controller.container;
      if (!controller.behavior.elementName || !own || own === record.container) continue;
      const described = api.describeContainer(own);
      if (!ownsRegistrations(described)) continue;
      const id = deps.getInstanceId(controller);
      nearest.set(controller, id);
      listed.push({ info: { containerId: id, label: controller.behavior.elementName, componentId: id, parentId, ownNames: namesOf(described) }, controller });
    }
  }

  // nearest maps each walked v1 controller to its own listed container or its nearest listed ancestor's
  function collect(nearestV1 = new Map<Controller, string>()): ListedContainer[] {
    const listed: ListedContainer[] = [];
    deps.getAppRecords().forEach((record, index) => {
      if (!record.container) return;
      const rootId = `root:${index}`;
      listed.push({
        info: { containerId: rootId, label: index ? `Root container (app ${index + 1})` : 'Root container', componentId: null, parentId: null, ownNames: namesOf(api.describeContainer(record.container)) },
        controller: null,
      });
      if (record.version === 1) {
        collectV1(record, rootId, listed, nearestV1);
        return;
      }
      const nearest = new Map<Controller, string>();
      const root = record.aurelia?.root?.controller;
      for (const { controller, parent } of deps.walkControllers(root ? [root] : [])) {
        let owner = (parent && nearest.get(parent)) || rootId;
        const own = controller.container;
        if (controller.vmKind === 'customElement' && own && own !== (parent ? parent.container : record.container)) {
          const described = api.describeContainer(own);
          if (ownsRegistrations(described)) {
            const id = deps.getInstanceId(controller);
            listed.push({ info: { containerId: id, label: controller.definition?.name ?? id, componentId: id, parentId: owner, ownNames: namesOf(described) }, controller });
            owner = id;
          }
        }
        nearest.set(controller, owner);
      }
    });
    return listed;
  }

  // Reads only what a resolver already holds, so nothing is resolved or created
  function instanceIn(container: unknown, test: (value: object) => boolean): object | null {
    for (const { resolver } of deps.di.listRegistrations(container)) {
      const value = deps.di.resolverInstance(resolver);
      if (value !== null && typeof value === 'object' && test(value)) return value;
    }
    return null;
  }

  function* componentContainers(record: AppRecord): Iterable<{ controller: Controller; owner: string }> {
    if (record.version === 1) {
      for (const { controller } of walkV1Controllers([record.aurelia?.root])) {
        if (controller.behavior.elementName && controller.container && controller.container !== record.container) yield { controller, owner: controller.behavior.elementName };
      }
      return;
    }
    const root = record.aurelia?.root?.controller;
    for (const { controller, parent } of deps.walkControllers(root ? [root] : [])) {
      const own = controller.container;
      if (controller.vmKind === 'customElement' && own && own !== (parent ? parent.container : record.container)) yield { controller, owner: controller.definition?.name ?? '' };
    }
  }

  // root:<index> names an app record, any other id a component controller; both carry the container
  function containerOwner(containerId: string): any {
    const root = /^root:(\d+)$/.exec(containerId);
    return root ? deps.getAppRecords()[Number(root[1])] : deps.getControllerByInstanceId(containerId);
  }

  const resolveContainer = (containerId: string): unknown => containerOwner(containerId)?.container ?? null;

  function lookup(containerId: string, name: string): DescribedRegistration | HookCallError {
    const container = resolveContainer(containerId);
    if (!container) return { error: 'container-not-found' };
    return api.describeContainer(container).find((entry) => entry.row.name === name) ?? { error: 'service-not-found' };
  }

  function target(containerId: string, name: string): ServiceTarget | HookCallError {
    try {
      const found = lookup(containerId, name);
      if ('error' in found) return found;
      if (!found.row.instantiated) return { error: 'not-instantiated' };
      const owner = containerOwner(containerId);
      return {
        service: true,
        viewModel: deps.di.resolverInstance(found.resolver),
        container: owner.container,
        ...(owner.version === 1 || owner.behavior ? { behavior: { elementName: name } } : { definition: { name } }),
        get isActive() {
          return owner.isActive;
        },
      };
    } catch (error) {
      return errorOf(error);
    }
  }

  const api = {
    describeContainer(container: unknown): DescribedRegistration[] {
      const described: DescribedRegistration[] = [];
      const copies = new Map<string, number>();
      for (const { key, resolver } of deps.di.listRegistrations(container)) {
        const named = keyName(key, resolver);
        const life = lifetimeOf(resolver, key);
        const copy = (copies.get(named.name) ?? 0) + 1;
        copies.set(named.name, copy);
        const name = copy > 1 ? `${named.name}#${copy}` : named.name;
        described.push({ row: { name, keyKind: named.keyKind, ...life, origin: originOf(key, named, resolver, life), ...(named.minified && { minified: true as const }) }, key, resolver });
      }
      inheritOrigins(described);
      return described;
    },

    /** Instances in the own registrations of component containers that pass test, such as a feature's own event aggregator */
    ownInstances(test: (value: object) => boolean): OwnInstance[] {
      const found: OwnInstance[] = [];
      deps.getAppRecords().forEach((record, appIndex) => {
        if (!record.container) return;
        for (const { controller, owner } of componentContainers(record)) {
          const instance = instanceIn(controller.container, test);
          if (instance) found.push({ appIndex, containerId: deps.getInstanceId(controller), owner, instance });
        }
      });
      return found;
    },

    ownInstance(containerId: string, test: (value: object) => boolean): object | null {
      const container = deps.getControllerByInstanceId(containerId)?.container;
      return container ? instanceIn(container, test) : null;
    },

    listContainers(): ServiceContainerInfo[] | HookCallError {
      try {
        return collect().map((entry) => entry.info);
      } catch (error) {
        return errorOf(error);
      }
    },

    listRegistrations(containerId: string): ServiceRegistration[] | HookCallError {
      try {
        const container = resolveContainer(containerId);
        if (!container) return { error: 'container-not-found' };
        return api.describeContainer(container).map((entry) => entry.row);
      } catch (error) {
        return errorOf(error);
      }
    },

    getServiceState(containerId: string, name: string): Property[] | HookCallError {
      try {
        const found = target(containerId, name);
        return 'error' in found ? found : deps.toProperties(found);
      } catch (error) {
        return errorOf(error);
      }
    },
    target,

    serviceRoot(containerId: string, name: string): { root: unknown } | HookCallError {
      const found = target(containerId, name);
      return 'error' in found ? { error: 'not-found' } : { root: found.viewModel };
    },

    /** The class or factory a registration builds from, or the class of its instance; never constructs */
    getServiceSource(containerId: string, name: string): Function | HookCallError {
      try {
        const found = lookup(containerId, name);
        if ('error' in found) return found;
        const state = isInstanceProvider(found.resolver) ? providedInstance(found.resolver) : stateOf(found.resolver);
        const source = isFunction(state) ? state : typeof state === 'object' && state ? state.constructor : undefined;
        return isFunction(source) && !(source as any).$isInterface && source !== Object && source !== Array ? source : { error: 'no-class' };
      } catch (error) {
        return errorOf(error);
      }
    },

    setServiceProperty(containerId: string, name: string, property: string, value: unknown): SetPropertyResult {
      const found = target(containerId, name);
      return 'error' in found ? found : writeProperty(found.viewModel, property, value);
    },

    /** Components under the container that declare the key or hold its existing instance in an own field; nothing is resolved */
    getRegistrationConsumers(containerId: string, name: string): RegistrationConsumer[] | HookCallError {
      try {
        const found = lookup(containerId, name);
        if ('error' in found) return found;
        const owner = containerOwner(containerId);
        // An alias holds only its target key; the target's registration has the instance
        const target = found.row.lifetime === 'alias' ? stateOf(found.resolver) : found.key;
        let resolver = found.resolver;
        for (let c = owner?.container; target !== found.key && c; c = c.parent) {
          const hit = deps.di.listRegistrations(c).find((entry) => entry.key === target);
          if (hit) {
            resolver = hit.resolver;
            break;
          }
        }
        const held = deps.di.resolverInstance(resolver);
        // A singleton nobody created holds its class, not an object; a fresh object matches no field
        const instance = held && typeof held === 'object' ? held : {};
        // An Aurelia 2 app root holds its controller, an Aurelia 1 app root is the controller
        const root = owner.aurelia?.root;
        const top = root?.controller ?? root ?? owner;
        const consumers: RegistrationConsumer[] = [];
        for (const { controller } of top.behavior ? walkV1Controllers([top]) : deps.walkControllers([top])) {
          const vm = controller.viewModel;
          if (!vm) continue;
          const skip = skippedFields(controller);
          const field = Object.keys(vm).find((f) => !skip.includes(f) && [].concat(vm[f]).includes(instance as never));
          const keys = controller.behavior ? v1InjectKeys(v1ComponentType(controller)) : v2InjectKeys(controller.definition?.Type ?? {});
          if (field || keys.some((key) => [found.key, target].some((k) => key === k || v1ResolverKey(key)?.inner === k))) {
            consumers.push({ componentId: deps.getInstanceId(controller), name: componentName(controller), how: field ? 'field' : 'declared', field });
          }
        }
        return consumers;
      } catch (error) {
        return errorOf(error);
      }
    },

    findContainerId(componentId: string): ContainerLookup | HookCallError {
      try {
        const controller = deps.getControllerByInstanceId(componentId);
        if (!controller) return { error: 'component-not-found' };
        const nearestV1 = new Map<Controller, string>();
        const listed = new Map(collect(nearestV1).filter((entry) => entry.controller).map((entry) => [entry.controller, entry.info.containerId]));
        if (controller.behavior) {
          const containerId = nearestV1.get(controller) ?? 'root:0';
          return { containerId, own: containerId === componentId };
        }
        let top = controller;
        for (let c = controller; c; c = c.parent) {
          const id = listed.get(c);
          if (id) return { containerId: id, own: id === componentId };
          top = c;
        }
        const index = deps.getAppRecords().findIndex((record) => record.aurelia?.root?.controller === top);
        return { containerId: `root:${Math.max(index, 0)}`, own: false };
      } catch (error) {
        return errorOf(error);
      }
    },

    // The inspector asks what a component can inject, so it walks the whole chain; the tab shows own registrations only
    availableServices(container: any): AvailableService[] {
      const services: AvailableService[] = [];
      const seen = new Set<string>();
      for (let current = container, depth = 0; current; current = current.parent, depth++) {
        let described: DescribedRegistration[] = [];
        try {
          described = api.describeContainer(current);
        } catch {
          // an unreadable ancestor hides only its own rows
        }
        for (const { row, key } of described) {
          if (row.origin === 'resource' || seen.has(row.name)) continue;
          seen.add(row.name);
          services.push({
            name: row.name,
            key: safeString(key),
            type: SERVICE_TYPES[row.keyKind],
            isFromAncestor: depth > 0,
            lifetime: row.lifetime,
            origin: row.origin,
            instantiated: row.instantiated,
            ...(row.minified && { minified: true as const }),
          });
        }
      }
      return services;
    },
  };
  return api;
}
