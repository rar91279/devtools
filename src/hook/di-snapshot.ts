import { resolverMap, resolverInstance, existingInstance, isInstanceProvider, strategyOf } from './di';
import { componentName, v1ComponentType, v1InjectKeys, v1Resolvers, v1ResolverKey } from './v1';
import type { createOverlay } from './overlay';
import { keyName, lifetimeOf, type createServices } from './services';

interface DISnapshotDeps {
  detectControllerVersion: (controller: any) => number;
  getInstanceId: (controller: any) => string;
  overlay: Pick<ReturnType<typeof createOverlay>, 'getComponentHost'>;
  services: Pick<ReturnType<typeof createServices>, 'availableServices'>;
  errorMessage: (error: unknown) => string;
}

const V1_RESOLVER_TEXT = {
  NewInstance: 'a new instance for this component',
  Lazy: 'resolved when first used',
  Optional: 'undefined when not registered',
  All: 'every registration',
  Factory: 'a factory',
  Parent: 'from the parent container'
};
const V2_RESOLVER = 'a resolver (lazy, all, optional, factory or a new instance), not a registration';
const OWN_CONTAINER = "this component's container";
const NOT_REGISTERED_CLASS = 'not registered: Aurelia registers a class in the root container on first use';
const isClassKey = (key) => typeof key === 'function' && !key.$isInterface && !key.$isResolver;

export function createDISnapshots({ detectControllerVersion, getInstanceId, overlay, services, errorMessage }: DISnapshotDeps) {
  function extractKeyName(key) {
    if (!key) return null;
    if (typeof key === 'string') return key;
    if (typeof key === 'function') return key.name || 'Anonymous';
    if (typeof key === 'symbol') return key.description || 'Symbol';
    if (key.key) return extractKeyName(key.key);
    if (key.friendlyName) return key.friendlyName;
    return String(key);
  }

  function inferDependencyType(key) {
    if (!key) return 'unknown';

    const keyStr = String(key);

    if (typeof key === 'function' && key.name && key.name[0] === 'I' && key.name[1] === key.name[1].toUpperCase()) {
      return 'interface';
    }

    if (keyStr.includes('Token') || keyStr.includes('KEY')) {
      return 'token';
    }

    if (typeof key === 'function' && key.prototype) {
      return 'service';
    }

    return 'unknown';
  }

  function extractDependencies(controller) {
    if (!controller) return null;

    try {
      const version = detectControllerVersion(controller);
      const deps = [];

      if (version === 2) {
        const Type = controller.definition?.Type;
        if (Type && Type.inject) {
          const injectKeys = Array.isArray(Type.inject) ? Type.inject : [Type.inject];
          injectKeys.forEach(key => {
            deps.push({
              name: extractKeyName(key) || 'unknown',
              key: String(key),
              type: inferDependencyType(key)
            });
          });
        }
      }

      if (version === 1) {
        const Type = controller.behavior?.target;
        if (Type && Type.inject) {
          const injectKeys = Array.isArray(Type.inject) ? Type.inject : [Type.inject];
          injectKeys.forEach(key => {
            deps.push({
              name: extractKeyName(key) || 'unknown',
              key: String(key),
              type: inferDependencyType(key)
            });
          });
        }
      }

      return { dependencies: deps, containerDepth: 0 };
    } catch {
      return null;
    }
  }

  function getRegistrationCount(container) {
    try {
      return resolverMap(container)?.size ?? -1;
    } catch {
      return -1;
    }
  }

  function getContainerOwnerName(container) {
    try {
      if (container.root === container) return 'Root';

      const res = container.res;
      if (res) {
        for (const key in res) {
          if (key.startsWith('au:resource:custom-element:')) {
            return key.replace('au:resource:custom-element:', '');
          }
        }
      }
    } catch {}
    return null;
  }

  // Nearest custom element on the parent chain per container; the app root owns the root container
  function containerOwners(controller) {
    const owners = new Map();
    let top = controller;
    for (let c = controller; c; c = c.parent) {
      if (c.container && c.vmKind !== 'synthetic' && c.vmKind !== 'customAttribute' && !owners.has(c.container)) owners.set(c.container, c);
      top = c;
    }
    const root = top.container?.root;
    if (root && !owners.has(root)) owners.set(root, top);
    return owners;
  }

  function extractContainerHierarchy(controller) {
    const container = controller.container;
    if (!container) return null;

    try {
      const owners = containerOwners(controller);
      const ancestors = [];
      let current = container;
      let depthCounter = 0;

      while (current) {
        ancestors.push({
          id: typeof current.id === 'number' ? current.id : depthCounter,
          depth: typeof current.depth === 'number' ? current.depth : depthCounter,
          isRoot: current.parent === null,
          registrationCount: getRegistrationCount(current),
          ownerName: current.parent && owners.get(current)?.definition?.name || getContainerOwnerName(current),
          ...(depthCounter > 0 && owners.has(current) ? { ownerId: getInstanceId(owners.get(current)) } : {})
        });
        current = current.parent;
        depthCounter++;
      }

      return {
        current: ancestors[0],
        ancestors: ancestors.slice(1)
      };
    } catch {
      return null;
    }
  }

  // One walk over own resolver maps up to the root, never container.get: the nearest registration answers, farther ones are shadowed
  function answerDependency(dep, container, key, mapOf, ownerOf, deferred = false) {
    let found = null;
    const shadowed = [];
    for (let c = container, depth = 0; c; c = c.parent, depth++) {
      const resolver = mapOf(c)?.get(key);
      if (!resolver) continue;
      const life = lifetimeOf(resolver, key);
      // A component that exists already resolved its eager singletons, so a nearer singleton nobody created cannot be what it got; Lazy and Factory resolve later
      if (found && (deferred || !(found.life.lifetime === 'singleton' && !found.life.instantiated && life.instantiated))) shadowed.push(ownerOf(c));
      else {
        if (found) shadowed.push(ownerOf(found.container));
        found = { container: c, resolver, depth, life };
      }
    }
    if (!found) {
      if (!dep.resolverText) dep.resolverText = isClassKey(key) ? NOT_REGISTERED_CLASS : 'not registered';
      return null;
    }
    dep.answeredBy = { ...ownerOf(found.container), lifetime: found.life.lifetime };
    dep.shadowed = shadowed;
    return found;
  }

  function getValueType(value) {
    if (value === null) return 'null';
    if (value === undefined) return 'undefined';
    if (Array.isArray(value)) return 'Array';
    const type = typeof value;
    if (type === 'object' && value.constructor && value.constructor.name !== 'Object') {
      return value.constructor.name;
    }
    return type;
  }


  function getInstancePreview(instance, maxProps) {
    if (!instance || typeof instance !== 'object') return null;

    try {
      const preview = {};
      const keys = Object.keys(instance);
      let count = 0;

      for (let i = 0; i < keys.length && count < maxProps; i++) {
        const key = keys[i];
        if (key.startsWith('_') || key.startsWith('$')) continue;

        const val = instance[key];
        const type = typeof val;

        if (type === 'function') continue;

        if (type === 'string' || type === 'number' || type === 'boolean' || val === null) {
          preview[key] = val;
          count++;
        } else if (Array.isArray(val)) {
          preview[key] = '[Array(' + val.length + ')]';
          count++;
        } else if (type === 'object') {
          preview[key] = '{...}';
          count++;
        }
      }

      return Object.keys(preview).length > 0 ? preview : null;
    } catch {
      return null;
    }
  }

  function describeResolved(dep, resolved) {
    dep.resolvedType = getValueType(resolved);
    if (resolved && typeof resolved === 'object') {
      const ctorName = resolved.constructor ? resolved.constructor.name : null;
      if (ctorName && ctorName !== 'Object' && ctorName.length > 1) {
        dep.instanceName = ctorName;
      }
      dep.instancePreview = getInstancePreview(resolved, 4);
    } else {
      dep.resolvedValue = resolved;
    }
  }

  const v1ContainerDepth = (container) => {
    let depth = 0;
    for (let c = container.parent; c; c = c.parent) depth++;
    return depth;
  };

  const v1ContainerInfo = (container, extra = {}) => ({
    id: v1ContainerDepth(container),
    depth: v1ContainerDepth(container),
    isRoot: !container.parent,
    registrationCount: v1Resolvers(container)?.size ?? -1,
    ...extra
  });

  // Reads only the resolver map and the state a StrategyResolver already holds: container.get would create instances
  function v1Dependency(container, key, ownerOf) {
    const resolverKey = v1ResolverKey(key);
    const lookup = resolverKey ? resolverKey.inner : key;
    const keyName = extractKeyName(lookup) || 'unknown';
    const dep: any = {
      name: resolverKey && resolverKey.kind.length > 1 ? `${resolverKey.kind}.of(${keyName})` : keyName,
      registrationName: keyName,
      key: String(lookup),
      type: inferDependencyType(lookup),
      containerDepth: -1,
      containerInfo: null,
      resolvedValue: null,
      resolvedType: null,
      instanceName: null,
      instancePreview: null
    };
    if (resolverKey) dep.resolverText = V1_RESOLVER_TEXT[resolverKey.kind] ?? 'a resolver';
    // aurelia-dependency-injection answers its Container class with the asking container itself, without a registration
    if (typeof lookup === 'function' && container instanceof lookup) {
      dep.resolverText = OWN_CONTAINER;
      return dep;
    }
    // Parent.of skips the own container and asks container.parent
    const fromParent = resolverKey?.kind === 'Parent';
    const found = answerDependency(dep, fromParent ? container.parent : container, lookup, v1Resolvers, ownerOf, resolverKey?.kind === 'Lazy' || resolverKey?.kind === 'Factory');
    if (found) {
      dep.containerDepth = found.depth + (fromParent ? 1 : 0);
      dep.containerInfo = v1ContainerInfo(found.container);
      const instance = resolverInstance(found.resolver);
      if (instance !== undefined) describeResolved(dep, instance);
    }
    return dep;
  }

  // Aurelia 1 controllers have no parent link, so the chain follows the DOM: own container, each ancestor element's, then the root
  function v1ContainerChain(controller) {
    const own = controller.container;
    const chain = [{ container: own, owner: controller }];
    const host = overlay.getComponentHost(getInstanceId(controller));
    for (let up = host?.parentElement; up; up = up.parentElement) {
      const owner = (up as any).au?.controller;
      if (owner?.container && !chain.some((entry) => entry.container === owner.container)) chain.push({ container: owner.container, owner });
    }
    let root = own;
    while (root.parent) root = root.parent;
    if (!chain.some((entry) => entry.container === root)) chain.push({ container: root, owner: null });
    return chain;
  }

  // resolve() leaves no trace but the instance itself: a field holding what a container up the parent chain already holds, nearest container first
  function heldFields(controller, ownerOf) {
    const index = new Map();
    const stateOf = (r) => r._state ?? r.state;
    for (let c = controller.container; c; c = c.parent) {
      const map = resolverMap(c) ?? v1Resolvers(c);
      for (const [key, resolver] of map ?? []) {
        const target = strategyOf(resolver) === 5 ? map.get(stateOf(resolver)) ?? resolver : resolver;
        const name = keyName(key, target).name;
        for (const r of strategyOf(target) === 4 ? stateOf(target) : [target]) {
          const instance = isInstanceProvider(r) || strategyOf(r) === 0 ? resolverInstance(r) : 0;
          if (!instance || typeof instance !== 'object') continue;
          const entry = index.get(instance);
          if (!entry) index.set(instance, { c, keys: [name], lifetime: lifetimeOf(target, key).lifetime });
          else if (entry.c === c) entry.keys.push(name);
        }
      }
    }
    const vm = controller.viewModel ?? {};
    const skip = ['$controller', ...Object.keys(controller.definition?.bindables ?? {}), ...(controller.behavior?.properties ?? []).map((p) => p.name)];
    return Object.keys(vm).flatMap((field) => {
      const value = vm[field];
      const entry = value && typeof value === 'object' && !skip.includes(field) && index.get(Array.isArray(value) && value.every((item) => index.has(item)) ? value[0] : value);
      return entry ? [{ field, keys: entry.keys, ...ownerOf(entry.c), lifetime: entry.lifetime }] : [];
    });
  }

  function extractV1DISnapshot(controller) {
    const container = controller.container;
    if (!container) return { version: 1, dependencies: [], containerHierarchy: null, availableServices: [] };
    const chain = v1ContainerChain(controller);
    const ownerOf = (c) => {
      const owner = chain.find((entry) => entry.container === c)?.owner;
      return { ownerName: c.parent ? owner && componentName(owner) : 'Root', ...(owner ? { ownerId: getInstanceId(owner) } : {}), isRoot: !c.parent };
    };
    const infos = chain.map(({ container: c, owner }, index) => v1ContainerInfo(c, {
      ownerName: owner ? componentName(owner) : 'Root',
      ...(index > 0 && owner ? { ownerId: getInstanceId(owner) } : {})
    }));
    return {
      version: 1,
      dependencies: v1InjectKeys(v1ComponentType(controller)).map((key) => v1Dependency(container, key, ownerOf)),
      containerHierarchy: { current: infos[0], ancestors: infos.slice(1) },
      held: heldFields(controller, ownerOf),
      availableServices: services.availableServices(container)
    };
  }

  // Aurelia caches what it injected (static inject, @inject, design:paramtypes, inherited) on the class's own metadata when it first constructs it
  function v2InjectKeys(Type) {
    return [].concat(Type[(Symbol as any).metadata]?.['au:annotation:di:dependencies'] ?? Type.inject ?? []);
  }

  function v2OwnerOf(controller) {
    const owners = containerOwners(controller);
    return (c) => {
      const owner = owners.get(c);
      return { ownerName: c.parent ? owner?.definition?.name ?? getContainerOwnerName(c) ?? undefined : 'Root', ...(owner ? { ownerId: getInstanceId(owner) } : {}), isRoot: !c.parent };
    };
  }

  function extractEnhancedDependencies(controller, ownerOf) {
    const container = controller.container;
    const Type = controller.definition && controller.definition.Type;
    if (!Type || !container) return null;

    try {
      const deps = [];
      const injectKeys = v2InjectKeys(Type);
      const readable = !!resolverMap(container);

      injectKeys.forEach(function(key) {
        const dep: any = {
          name: extractKeyName(key) || 'unknown',
          key: String(key),
          type: inferDependencyType(key),
          containerDepth: -1,
          containerInfo: null,
          resolvedValue: null,
          resolvedType: null,
          instanceName: null,
          instancePreview: null
        };
        // Aurelia 2 resolver keys (lazy, all, newInstanceOf, ...) keep their key in a closure, so neither the kind nor the inner key can be read
        if (key?.$isResolver === true) dep.resolverText = V2_RESOLVER;
        // Every container registers IContainer as itself
        else if (key?.friendlyName === 'IContainer') dep.resolverText = OWN_CONTAINER;
        else if (readable) {
          const found = answerDependency(dep, container, key, resolverMap, ownerOf);
          if (found) {
            dep.containerDepth = typeof found.container.depth === 'number' ? found.container.depth : found.depth;
            dep.containerInfo = { id: typeof found.container.id === 'number' ? found.container.id : found.depth, depth: dep.containerDepth, isRoot: !found.container.parent, registrationCount: getRegistrationCount(found.container) };
          }
        }

        try {
          const existing = existingInstance(container, key);
          if (existing) describeResolved(dep, existing.instance);
        } catch {}

        deps.push(dep);
      });

      return deps;
    } catch {
      return null;
    }
  }

  function extractAvailableServices(controller) {
    if (detectControllerVersion(controller) !== 2 || !controller.container) return null;
    return services.availableServices(controller.container);
  }

  function extractEnhancedDISnapshot(controller) {
    if (!controller) return null;

    const version = detectControllerVersion(controller);
    try {
      if (version === 1) return extractV1DISnapshot(controller);

      const result = {
        version: 2,
        dependencies: [],
        held: [],
        containerHierarchy: null,
        availableServices: [],
        unavailableReason: resolverMap(controller.container) ? undefined : 'build'
      };

      const ownerOf = v2OwnerOf(controller);
      try {
        result.dependencies = extractEnhancedDependencies(controller, ownerOf) || [];
      } catch {}

      try {
        result.held = heldFields(controller, ownerOf);
      } catch {}

      try {
        result.containerHierarchy = extractContainerHierarchy(controller);
      } catch {}

      try {
        result.availableServices = extractAvailableServices(controller) || [];
      } catch {}

      return result;
    } catch (error) {
      return { error: errorMessage(error) };
    }
  }

  return { extractDependencies, extractEnhancedDISnapshot };
}
