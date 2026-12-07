import { resolverMap, resolverInstance, existingInstance } from './di';
import { componentName, v1ComponentType, v1InjectKeys, v1Resolvers, v1ResolverKey } from './v1';
import type { createOverlay } from './overlay';
import type { createServices } from './services';

interface DISnapshotDeps {
  detectControllerVersion: (controller: any) => number;
  getInstanceId: (controller: any) => string;
  overlay: Pick<ReturnType<typeof createOverlay>, 'getComponentHost'>;
  services: Pick<ReturnType<typeof createServices>, 'availableServices'>;
  errorMessage: (error: unknown) => string;
}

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
      if (c.container && c.vmKind !== 'synthetic' && c.vmKind !== 'customAttribute' && !owners.has(c.container)) owners.set(c.container, getInstanceId(c));
      top = c;
    }
    const root = top.container?.root;
    if (root && !owners.has(root)) owners.set(root, getInstanceId(top));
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
          ownerName: getContainerOwnerName(current),
          ...(depthCounter > 0 && owners.has(current) ? { ownerId: owners.get(current) } : {})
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

  function findProvidingContainerDepth(container, key) {
    let current = container;
    let depth = 0;

    while (current) {
      try {
        if (typeof current.has === 'function' && current.has(key, false)) {
          return typeof current.depth === 'number' ? current.depth : depth;
        }
      } catch {}
      current = current.parent;
      depth++;
    }

    return -1;
  }

  function findProvidingContainer(container, key) {
    let current = container;
    let depthCounter = 0;

    while (current) {
      try {
        if (typeof current.has === 'function' && current.has(key, false)) {
          return {
            id: typeof current.id === 'number' ? current.id : depthCounter,
            depth: typeof current.depth === 'number' ? current.depth : depthCounter,
            isRoot: current.parent === null,
            registrationCount: getRegistrationCount(current)
          };
        }
      } catch {}
      current = current.parent;
      depthCounter++;
    }

    return null;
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
  function v1Dependency(container, key) {
    const resolverKey = v1ResolverKey(key);
    const lookup = resolverKey ? resolverKey.inner : key;
    const keyName = extractKeyName(lookup) || 'unknown';
    const dep = {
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
    let depth = 0;
    for (let c = container; c; c = c.parent, depth++) {
      const resolver = v1Resolvers(c)?.get(lookup);
      if (!resolver) continue;
      dep.containerDepth = depth;
      dep.containerInfo = v1ContainerInfo(c);
      const instance = resolverInstance(resolver);
      if (instance !== undefined) describeResolved(dep, instance);
      break;
    }
    return dep;
  }

  // Aurelia 1 controllers have no parent link, so the chain follows the DOM: own container, each ancestor element's, then the root
  function v1ContainerHierarchy(controller) {
    const own = controller.container;
    if (!own) return null;
    const chain = [{ container: own, owner: controller }];
    const host = overlay.getComponentHost(getInstanceId(controller));
    for (let up = host?.parentElement; up; up = up.parentElement) {
      const owner = (up as any).au?.controller;
      if (owner?.container && !chain.some((entry) => entry.container === owner.container)) chain.push({ container: owner.container, owner });
    }
    let root = own;
    while (root.parent) root = root.parent;
    if (!chain.some((entry) => entry.container === root)) chain.push({ container: root, owner: null });
    const infos = chain.map(({ container, owner }, index) => v1ContainerInfo(container, {
      ownerName: owner ? componentName(owner) : 'Root',
      ...(index > 0 && owner ? { ownerId: getInstanceId(owner) } : {})
    }));
    return { current: infos[0], ancestors: infos.slice(1) };
  }

  function extractV1DISnapshot(controller) {
    const container = controller.container;
    return {
      version: 1,
      dependencies: container ? v1InjectKeys(v1ComponentType(controller)).map((key) => v1Dependency(container, key)) : [],
      containerHierarchy: v1ContainerHierarchy(controller),
      availableServices: container ? services.availableServices(container) : []
    };
  }

  function extractEnhancedDependencies(controller) {
    const version = detectControllerVersion(controller);
    if (version !== 2) return null;

    const container = controller.container;
    const Type = controller.definition && controller.definition.Type;
    if (!Type || !Type.inject || !container) return null;

    try {
      const deps = [];
      const injectKeys = Array.isArray(Type.inject) ? Type.inject : [Type.inject];

      injectKeys.forEach(function(key) {
        const dep = {
          name: extractKeyName(key) || 'unknown',
          key: String(key),
          type: inferDependencyType(key),
          containerDepth: findProvidingContainerDepth(container, key),
          containerInfo: findProvidingContainer(container, key),
          resolvedValue: null,
          resolvedType: null,
          instanceName: null,
          instancePreview: null
        };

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
        containerHierarchy: null,
        availableServices: [],
        unavailableReason: resolverMap(controller.container) ? undefined : 'build'
      };

      try {
        result.dependencies = extractEnhancedDependencies(controller) || [];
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
