import { v1Resolvers } from './v1';
import { getProto, isFunction } from './natives';

const has = (obj: object, prop: string) => Object.hasOwn(obj, prop);

// Mangling-safe DI access: production builds rename private container members,
// so maps and keys are found by shape and by public friendlyName/name only.
export function resolverMap(container: any): Map<unknown, any> | undefined {
  if (!container) return undefined;
  for (const prop of Object.keys(container)) {
    const value = container[prop];
    if (!(value instanceof Map)) continue;
    let hasResolver = false;
    let hasContainerKey = false;
    for (const [key, entry] of value) {
      hasResolver ||= entry?.$isResolver === true;
      hasContainerKey ||= key?.friendlyName === 'IContainer';
      if (hasResolver && hasContainerKey) return value;
    }
  }
  return undefined;
}

/** The instance already created for a key with this friendlyName or name, nearest container first; never creates one */
export function getByName(container: any, name: string): any {
  for (let x = container; x; x = x.parent) {
    const map = resolverMap(x);
    if (!map) continue;
    for (const key of map.keys()) {
      if ((key as any)?.friendlyName === name || (key as any)?.name === name) return existingInstance(x, key)?.instance;
    }
  }
  return undefined;
}

export function listRegistrations(container: any): Array<{ key: unknown; resolver: any }> {
  return [...(resolverMap(container) ?? v1Resolvers(container) ?? [])].map(([key, resolver]) => ({ key, resolver }));
}

export function resolverInstance(resolver: any): unknown {
  if (isInstanceProvider(resolver)) return providedInstance(resolver);
  // An Aurelia 1 StrategyResolver holds its instance in `state` only with strategy 0
  return resolver && '_state' in resolver ? resolver._state : resolver?.strategy === 0 ? resolver.state : undefined;
}

// Aurelia caches what it injected (static inject, @inject, design:paramtypes, inherited) on the class's own metadata when it first constructs it
export const v2InjectKeys = (Type: any): any[] => [].concat(Type[(Symbol as any).metadata]?.['au:annotation:di:dependencies'] ?? Type.inject ?? []);

/** View-model fields that are not the component's own holdings: bindables and the controller link */
export const skippedFields = (controller: any): string[] => ['$controller', ...Object.keys(controller.definition?.bindables ?? {}), ...(controller.behavior?.properties ?? []).map((p: any) => p.name)];

export function protoOf(obj: any, ctorName: string): any {
  for (let p = obj && getProto(obj); p; p = getProto(p)) {
    if (p.constructor?.name === ctorName) return p;
  }
  return undefined;
}

// The kernel's InstanceProvider (newInstanceForScope, IController, INode, ...): its class and fields are mangled, its methods are not
export const isInstanceProvider = (resolver: any): boolean =>
  resolver?.$isResolver === true && isFunction(resolver.prepare) && 'friendlyName' in resolver;

export function providedInstance(resolver: any): unknown {
  try {
    return resolver.resolve();
  } catch {
    return undefined;
  }
}

/** The resolver and its map for a key with this friendlyName or name, nearest container first; never creates an instance */
export function findResolver(container: any, name: string): { map: Map<unknown, any>; resolver: any } | undefined {
  for (let x = container; x; x = x.parent) {
    const map = resolverMap(x);
    if (!map) continue;
    for (const [key, resolver] of map) {
      if ((key as any)?.friendlyName === name || (key as any)?.name === name) return { map, resolver };
    }
  }
  return undefined;
}

/** The instance already created for a registration, following one alias (IDialogService -> DialogService) */
export function registeredInstance(container: any, name: string): object | undefined {
  const found = findResolver(container, name);
  if (!found) return undefined;
  const target = found.map.get(found.resolver?._state);
  const instance = resolverInstance(target && target !== found.resolver ? target : found.resolver);
  return instance && typeof instance === 'object' ? instance : undefined;
}

// Only Aurelia's Resolver keeps the reserved _state; its class name and other fields are minified in production builds
export const isV2Resolver = (resolver: any): boolean => !!resolver && typeof resolver === 'object' && has(resolver, '_state');
// Aurelia 1's StrategyResolver keeps public, unmangled strategy and state
export const isV1Resolver = (resolver: any): boolean => !!resolver && typeof resolver === 'object' && typeof resolver.strategy === 'number' && has(resolver, 'state');
export const isResolver = (resolver: any): boolean => isV2Resolver(resolver) || isV1Resolver(resolver);

export function strategyOf(resolver: any): number | undefined {
  if (!isResolver(resolver)) return undefined;
  if (!isV2Resolver(resolver)) return resolver.strategy;
  if (typeof resolver._strategy === 'number') return resolver._strategy;
  const candidates = Object.keys(resolver).filter((k) => k !== '_state' && Number.isInteger(resolver[k]) && resolver[k] >= 0 && resolver[k] <= 5);
  return candidates.length === 1 ? resolver[candidates[0]] : undefined;
}

function nearestResolver(container: any, key: unknown): any {
  for (let x = container; x; x = x.parent) {
    const resolver = resolverMap(x)?.get(key);
    if (resolver) return resolver;
  }
  return undefined;
}

/** The instance an Aurelia 2 container already holds for a key, following one alias; never calls get or a resolver's resolve on a strategy that creates */
export function existingInstance(container: any, key: any): { instance: unknown } | null {
  if (key?.$isResolver === true) return null;
  let resolver = nearestResolver(container, key);
  if (strategyOf(resolver) === 5) resolver = nearestResolver(container, resolver._state);
  if (isInstanceProvider(resolver)) {
    const instance = providedInstance(resolver);
    return instance === undefined ? null : { instance };
  }
  return strategyOf(resolver) === 0 ? { instance: resolverInstance(resolver) } : null;
}
