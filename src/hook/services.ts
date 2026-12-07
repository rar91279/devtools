import type {
  AvailableService,
  ContainerLookup,
  HookCallError,
  Property,
  ServiceContainerInfo,
  ServiceKeyKind,
  ServiceLifetime,
  ServiceOrigin,
  ServiceRegistration,
  SetPropertyResult,
} from '../shared/types';
import type { AppRecord } from './apps';
import type { WalkedController } from './tree';
import { FRAMEWORK_NAMES } from './framework-names';
import { isInstanceProvider, providedInstance } from './di';
import { isV1ResourceName, V1_FRAMEWORK_NAMES } from './v1';

type Controller = any;

export interface ServicesDeps {
  getAppRecords: () => AppRecord[];
  walkControllers: (roots: Controller[]) => Iterable<WalkedController>;
  getInstanceId: (controller: Controller) => string;
  getControllerByInstanceId: (id: string) => Controller | null;
  toProperties: (value: unknown) => Property[];
  di: {
    listRegistrations: (container: unknown) => Array<{ key: unknown; resolver: any }>;
    resolverInstance: (resolver: unknown) => unknown;
  };
}

export interface DescribedRegistration {
  row: ServiceRegistration;
  key: unknown;
  resolver: any;
}

interface ListedContainer {
  info: ServiceContainerInfo;
  controller: Controller | null;
}

const LIFETIMES: ServiceLifetime[] = ['instance', 'singleton', 'transient', 'callback', 'array', 'alias'];
const SERVICE_TYPES: Record<ServiceKeyKind, AvailableService['type']> = { interface: 'interface', class: 'service', string: 'token', other: 'unknown' };
const RESOURCE_PREFIX = 'au:resource:';

const errorOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));
const has = (obj: object, prop: string) => Object.prototype.hasOwnProperty.call(obj, prop);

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
  const name = typeof type === 'function' ? type.name : undefined;
  if (typeof name !== 'string' || !name) return undefined;
  if (!looksMinified(name)) return { name };
  const defined = type.$au?.name;
  return typeof defined === 'string' && defined ? { name: defined } : { name, minified: true };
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
  if (strategy === 3 && typeof state === 'function' && state.name) return `callback ${state.name}`;
  return undefined;
}

export function keyName(key: any, resolver?: unknown): KeyName {
  if (key?.friendlyName === ANONYMOUS) return { name: ANONYMOUS, ...className(resolvedClass(resolver)), keyKind: 'interface' };
  if (typeof key?.friendlyName === 'string') return { name: key.friendlyName, keyKind: 'interface' };
  if (typeof key === 'function' && key.name) return { ...className(key)!, keyKind: 'class' };
  if (typeof key === 'string') return { name: key, keyKind: 'string' };
  if (typeof key === 'symbol') return { name: key.description || String(key), keyKind: 'other' };
  const resolved = resolvedName(resolver);
  if (typeof key === 'function') return { name: resolved ?? 'Anonymous', keyKind: 'class' };
  return { name: resolved ?? safeString(key), keyKind: 'other' };
}

// Only Aurelia's Resolver keeps the reserved _state; its class name and other fields are minified in production builds
const isV2Resolver = (resolver: any): boolean => !!resolver && typeof resolver === 'object' && has(resolver, '_state');
// Aurelia 1's StrategyResolver keeps public, unmangled strategy and state
const isV1Resolver = (resolver: any): boolean => !!resolver && typeof resolver === 'object' && typeof resolver.strategy === 'number' && has(resolver, 'state');
const isResolver = (resolver: any): boolean => isV2Resolver(resolver) || isV1Resolver(resolver);
const stateOf = (resolver: any): unknown => (isV2Resolver(resolver) ? resolver._state : resolver?.state);

function strategyOf(resolver: any): number | undefined {
  if (!isResolver(resolver)) return undefined;
  if (!isV2Resolver(resolver)) return resolver.strategy;
  if (typeof resolver._strategy === 'number') return resolver._strategy;
  const candidates = Object.keys(resolver).filter((k) => k !== '_state' && Number.isInteger(resolver[k]) && resolver[k] >= 0 && resolver[k] <= 5);
  return candidates.length === 1 ? resolver[candidates[0]] : undefined;
}

const hasCachedFactory = (resolver: any): boolean =>
  Object.keys(resolver).some((k) => k !== '_state' && typeof resolver[k]?.construct === 'function');

// Aurelia 1 turns a resolved singleton into strategy 0, so an instance of its own key class counts as a singleton
const isV1Singleton = (resolver: any, key: unknown): boolean => isV1Resolver(resolver) && typeof key === 'function' && resolver.state instanceof key;

function lifetimeOf(resolver: any, key?: unknown): Pick<ServiceRegistration, 'lifetime' | 'instantiated' | 'aliasOf' | 'count'> {
  if (isInstanceProvider(resolver)) return { lifetime: 'instance', instantiated: providedInstance(resolver) != null };
  const strategy = strategyOf(resolver);
  const lifetime = strategy === undefined ? 'unknown' : LIFETIMES[strategy];
  switch (lifetime) {
    case 'instance':
      return { lifetime: hasCachedFactory(resolver) || isV1Singleton(resolver, key) ? 'singleton' : 'instance', instantiated: true };
    case 'singleton':
      return { lifetime, instantiated: false };
    case 'array':
      return { lifetime, instantiated: null, count: Array.isArray(stateOf(resolver)) ? (stateOf(resolver) as unknown[]).length : 0 };
    case 'alias':
      return { lifetime, instantiated: null, aliasOf: aliasName(keyName(stateOf(resolver))) };
    default:
      return { lifetime, instantiated: null };
  }
}

function originOf(key: any, named: KeyName, resolver: any, row: Pick<ServiceRegistration, 'aliasOf'>): ServiceOrigin {
  // Keyless rows are named after their instance or callback (resolvedName), so match the class name underneath
  const name = named.name.replace(/^(instance of|callback) /, '');
  if (typeof key === 'string' && key.startsWith(RESOURCE_PREFIX)) return 'resource';
  if (row.aliasOf?.startsWith(RESOURCE_PREFIX)) return 'resource';
  if (typeof key === 'string' && key.startsWith('au:')) return 'framework';
  // Registration.* always creates a Resolver; other resolver classes (InstanceProvider, ...) come from the framework
  if (!isResolver(resolver) && !isScopedInstance(key, resolver)) return 'framework';
  // shortcut: Aurelia's own unnamed interfaces (IModuleLoader, ICacheService, ...) differ from an app's only by a readable class name; revisit if app rows show up as framework
  if (key?.friendlyName === ANONYMOUS) return named.minified || name === ANONYMOUS || FRAMEWORK_NAMES.has(name) ? 'framework' : 'app';
  if (isV1Resolver(resolver)) return V1_FRAMEWORK_NAMES.has(name) ? 'framework' : isV1ResourceName(name) ? 'resource' : 'app';
  return FRAMEWORK_NAMES.has(name) ? 'framework' : 'app';
}

// newInstanceForScope names its provider String(key); the framework's own providers carry fixed names such as 'IController'
const isScopedInstance = (key: unknown, resolver: any): boolean => isInstanceProvider(resolver) && resolver.friendlyName === safeString(key);

const isReference = (value: unknown): value is object => (typeof value === 'object' || typeof value === 'function') && value !== null;

// App bundlers minify framework class names: a class that a framework or resource row aliases, implements or shares an instance with takes its origin
function inheritOrigins(described: DescribedRegistration[]): void {
  const origins = new Map<unknown, ServiceOrigin>();
  const claim = (resolver: any, origin: ServiceOrigin) => {
    const state = stateOf(resolver);
    if (!isReference(state)) return;
    origins.set(state, origin);
    const type = resolvedClass(resolver);
    if (type !== state && typeof type === 'function') origins.set(type, origin);
  };
  for (const { row, resolver } of described) {
    if (row.origin === 'app' || !isResolver(resolver)) continue;
    claim(resolver, row.origin);
    // an array registration (IAttributePattern, IRenderer, ...) holds one resolver per item
    const items = stateOf(resolver);
    if (Array.isArray(items)) for (const item of items) if (isResolver(item)) claim(item, row.origin);
  }
  for (const { row, key, resolver } of described) {
    if (row.origin !== 'app') continue;
    row.origin = origins.get(key) ?? (isReference(stateOf(resolver)) ? origins.get(stateOf(resolver)) : undefined) ?? 'app';
  }
}

function emptyCount(): Record<ServiceOrigin, number> {
  return { app: 0, framework: 0, resource: 0 };
}

export function createServices(deps: ServicesDeps) {
  function countOf(described: DescribedRegistration[]): Record<ServiceOrigin, number> {
    const count = emptyCount();
    for (const { row } of described) count[row.origin]++;
    return count;
  }

  // Every element container holds its own resource key, which says nothing about what the component registered
  const ownsRegistrations = (described: DescribedRegistration[], ownKey: unknown): boolean =>
    described.some(({ row, key }) => row.origin === 'app' || (row.origin === 'resource' && key !== ownKey));

  // Aurelia 1 controllers have no parent link: custom elements are found on their hosts (`el.au.controller`) and nested by the DOM
  function collectV1(record: AppRecord, rootId: string, listed: ListedContainer[]): void {
    const owners = new Map<Element, string>();
    for (const el of Array.from(record.host?.querySelectorAll('*') ?? []) as any[]) {
      const controller = el.au?.controller;
      const own = controller?.container;
      if (!controller?.behavior?.elementName || !own || own === record.container) continue;
      const described = api.describeContainer(own);
      if (!described.some(({ row }) => row.origin === 'app')) continue;
      let owner = rootId;
      for (let up = el.parentElement; up; up = up.parentElement) {
        if (owners.has(up)) {
          owner = owners.get(up)!;
          break;
        }
      }
      const id = deps.getInstanceId(controller);
      owners.set(el, id);
      listed.push({ info: { containerId: id, label: controller.behavior.elementName, componentId: id, parentId: owner, ownCount: countOf(described) }, controller });
    }
  }

  function collect(): ListedContainer[] {
    const listed: ListedContainer[] = [];
    deps.getAppRecords().forEach((record, index) => {
      if (!record.container) return;
      const rootId = `root:${index}`;
      listed.push({
        info: { containerId: rootId, label: index ? `Root container (app ${index + 1})` : 'Root container', componentId: null, parentId: null, ownCount: countOf(api.describeContainer(record.container)) },
        controller: null,
      });
      if (record.version === 1) {
        collectV1(record, rootId, listed);
        return;
      }
      const nearest = new Map<Controller, string>();
      const root = record.aurelia?.root?.controller;
      for (const { controller, parent } of deps.walkControllers(root ? [root] : [])) {
        let owner = (parent && nearest.get(parent)) || rootId;
        const own = controller.container;
        if (controller.vmKind === 'customElement' && own && own !== (parent ? parent.container : record.container)) {
          const described = api.describeContainer(own);
          if (ownsRegistrations(described, controller.definition?.key)) {
            const id = deps.getInstanceId(controller);
            listed.push({ info: { containerId: id, label: controller.definition?.name ?? id, componentId: id, parentId: owner, ownCount: countOf(described) }, controller });
            owner = id;
          }
        }
        nearest.set(controller, owner);
      }
    });
    return listed;
  }

  // Same DOM nesting as collectV1: the host element and its ancestors, nearest listed container first
  function v1ContainerId(controller: Controller, listed: Map<Controller, string>, componentId: string): ContainerLookup {
    const records = deps.getAppRecords();
    for (let index = 0; index < records.length; index++) {
      const host = Array.from(records[index].host?.querySelectorAll('*') ?? []).find((el: any) => el.au?.controller === controller);
      if (!host) continue;
      for (let up: any = host; up; up = up.parentElement) {
        const id = up.au?.controller && listed.get(up.au.controller);
        if (id) return { containerId: id, own: id === componentId };
      }
      return { containerId: `root:${index}`, own: false };
    }
    return { containerId: 'root:0', own: false };
  }

  function resolveContainer(containerId: string): unknown {
    const root = /^root:(\d+)$/.exec(containerId);
    if (root) {
      return deps.getAppRecords()[Number(root[1])]?.container ?? null;
    }
    return deps.getControllerByInstanceId(containerId)?.container ?? null;
  }

  function findRegistration(containerId: string, name: string): DescribedRegistration | HookCallError {
    const container = resolveContainer(containerId);
    if (!container) return { error: 'container-not-found' };
    const found = api.describeContainer(container).find((entry) => entry.row.name === name);
    if (!found) return { error: 'service-not-found' };
    return found.row.instantiated === true ? found : { error: 'not-instantiated' };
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

    listContainers(): ServiceContainerInfo[] | HookCallError {
      try {
        return collect().map((entry) => entry.info);
      } catch (error) {
        return { error: errorOf(error) };
      }
    },

    listRegistrations(containerId: string): ServiceRegistration[] | HookCallError {
      try {
        const container = resolveContainer(containerId);
        if (!container) return { error: 'container-not-found' };
        return api.describeContainer(container).map((entry) => entry.row);
      } catch (error) {
        return { error: errorOf(error) };
      }
    },

    getServiceState(containerId: string, name: string): Property[] | HookCallError {
      try {
        const found = findRegistration(containerId, name);
        return 'error' in found ? found : deps.toProperties(deps.di.resolverInstance(found.resolver));
      } catch (error) {
        return { error: errorOf(error) };
      }
    },

    serviceRoot(containerId: string, name: string): { root: unknown } | HookCallError {
      const found = findRegistration(containerId, name);
      return 'error' in found ? { error: 'not-found' } : { root: deps.di.resolverInstance(found.resolver) };
    },

    /** The class or factory a registration builds from, or the class of its instance; never constructs */
    getServiceSource(containerId: string, name: string): Function | HookCallError {
      try {
        const container = resolveContainer(containerId);
        if (!container) return { error: 'container-not-found' };
        const found = api.describeContainer(container).find((entry) => entry.row.name === name);
        if (!found) return { error: 'service-not-found' };
        const state = isInstanceProvider(found.resolver) ? providedInstance(found.resolver) : stateOf(found.resolver);
        const source = typeof state === 'function' ? state : typeof state === 'object' && state ? state.constructor : undefined;
        return typeof source === 'function' && !(source as any).$isInterface && source !== Object && source !== Array ? source : { error: 'no-class' };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },

    setServiceProperty(containerId: string, name: string, property: string, value: unknown): SetPropertyResult {
      try {
        const found = findRegistration(containerId, name);
        if ('error' in found) return found;
        const instance = deps.di.resolverInstance(found.resolver) as any;
        const observer = instance?.$observers?.[property];
        if (observer && typeof observer.setValue === 'function') observer.setValue(value);
        else instance[property] = value;
        return { ok: true };
      } catch (error) {
        return { error: errorOf(error) };
      }
    },

    findContainerId(componentId: string): ContainerLookup | HookCallError {
      try {
        const controller = deps.getControllerByInstanceId(componentId);
        if (!controller) return { error: 'component-not-found' };
        const listed = new Map(collect().filter((entry) => entry.controller).map((entry) => [entry.controller, entry.info.containerId]));
        if (controller.behavior) return v1ContainerId(controller, listed, componentId);
        let top = controller;
        for (let c = controller; c; c = c.parent) {
          const id = listed.get(c);
          if (id) return { containerId: id, own: id === componentId };
          top = c;
        }
        const index = deps.getAppRecords().findIndex((record) => record.aurelia?.root?.controller === top);
        return { containerId: `root:${Math.max(index, 0)}`, own: false };
      } catch (error) {
        return { error: errorOf(error) };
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
