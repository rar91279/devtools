import { v1Resolvers } from './v1';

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

export function getByName(container: any, name: string): any {
  for (let x = container; x; x = x.parent) {
    const map = resolverMap(x);
    if (!map) continue;
    for (const key of map.keys()) {
      if ((key as any)?.friendlyName === name || (key as any)?.name === name) return x.get(key);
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

export function protoOf(obj: any, ctorName: string): any {
  for (let p = obj && Object.getPrototypeOf(obj); p; p = Object.getPrototypeOf(p)) {
    if (p.constructor?.name === ctorName) return p;
  }
  return undefined;
}

// The kernel's InstanceProvider (newInstanceForScope, IController, INode, ...): its class and fields are mangled, its methods are not
export const isInstanceProvider = (resolver: any): boolean =>
  resolver?.$isResolver === true && typeof resolver.prepare === 'function' && 'friendlyName' in resolver;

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
