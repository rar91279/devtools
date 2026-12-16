import type { ComputedPropertyInfo, LifecycleHookInfo } from '../shared/types';
import { getAppRecords } from './apps';
import { resolverMap } from './di';
import { V1_LIFECYCLE_HOOKS, V2_LIFECYCLE_HOOKS } from './lifecycle';
import * as router from './router';
import { observableNames, observersOn } from './v1';
import { ROUTER_HOOKS, V1_ROUTER_HOOKS } from './vm-hooks';

interface ComponentExtrasDeps {
  detectControllerVersion: (controller: any) => number;
  formatPreview: (value: any) => any;
  getInstanceId: (controller: any) => string;
  pre: any;
  routerDeps: router.SnapshotDeps;
  setValueOnDebugInfo: (debugInfo: any, value: any, instance: any) => any;
}

// The router renders a routed component in a child of its route context's container, which owns IRouteContext; the root context belongs to the app, whose router hooks never run
function isRouted(controller: any): boolean {
  const parent = controller.container?.parent;
  for (const key of resolverMap(parent)?.keys() ?? []) {
    if ((key as any)?.friendlyName === 'IRouteContext') return !!parent.get(key)?.parent;
  }
  return false;
}

export function createComponentExtras({ detectControllerVersion, formatPreview, getInstanceId, pre, routerDeps, setValueOnDebugInfo }: ComponentExtrasDeps) {
  function extractLifecycleHooks(controller) {
    if (!controller) return null;

    try {
      const version = detectControllerVersion(controller);
      const hookNames = version === 1 ? V1_LIFECYCLE_HOOKS : V2_LIFECYCLE_HOOKS;
      const viewModel = controller.viewModel || controller.bindingContext || controller;

      if (!viewModel) return null;

      const hookInfo = (name: string) => {
        const fn = viewModel[name];
        const implemented = typeof fn === 'function';
        let isAsync = false;

        if (implemented) {
          try {
            const fnStr = fn.toString();
            isAsync = fnStr.startsWith('async') || fnStr.includes('return new Promise') || fnStr.includes('.then(');
          } catch {}
        }

        return { name, implemented, isAsync };
      };
      const lookup = version === 2 ? controller.lifecycleHooks : undefined;
      const withClasses = (hook: LifecycleHookInfo): LifecycleHookInfo => {
        const entries = lookup?.[hook.name];
        return entries?.length ? { ...hook, classes: entries.map((entry, index) => ({ name: String(entry?.definition?.Type?.name || '?'), index })) } : hook;
      };
      const hooks: LifecycleHookInfo[] = hookNames.map((name) => withClasses(hookInfo(name)));
      const routed = !!lookup && isRouted(controller);
      for (const name of version === 1 ? V1_ROUTER_HOOKS : ROUTER_HOOKS) {
        const own: LifecycleHookInfo = { ...hookInfo(name), router: true };
        const hook = routed ? withClasses(own) : own;
        if (hook.implemented || hook.classes) hooks.push(hook);
      }

      return { version, hooks };
    } catch {
      return null;
    }
  }

  const viewModelOf = (controller) => controller.viewModel || controller.bindingContext || controller;

  /** Class accessors that are not bindables or @observable (those are Properties), nearest class first; on Aurelia 1 an accessor with get.getObserver is a bindable */
  function computedAccessors(controller, viewModel) {
    const accessors: Array<[string, PropertyDescriptor]> = [];
    const bindables = new Set([...Object.keys(controller.definition?.bindables ?? {}), ...(controller.behavior?.properties ?? []).map((p) => p.name), ...observableNames(controller, viewModel)]);
    for (let proto = Object.getPrototypeOf(viewModel); proto && proto !== Object.prototype; proto = Object.getPrototypeOf(proto)) {
      for (const [name, desc] of Object.entries(Object.getOwnPropertyDescriptors(proto))) {
        if (name === 'constructor' || name.startsWith('_') || name.startsWith('$')) continue;
        if (typeof desc.get !== 'function' || bindables.has(name)) continue;
        if (controller.behavior && typeof (desc.get as { getObserver?: unknown }).getObserver === 'function') continue;
        accessors.push([name, desc]);
      }
    }
    return accessors;
  }

  function readAccessor(viewModel, name: string, desc: PropertyDescriptor): ComputedPropertyInfo {
    let value, type = 'unknown', row;
    try {
      value = viewModel[name];
      type = value === null ? 'null' : value === undefined ? 'undefined' : Array.isArray(value) ? 'array' : typeof value;
      if (desc.set) row = setValueOnDebugInfo({ name }, value, viewModel);
      value = formatPreview(value);
    } catch {
      value = '[Error]';
      type = 'error';
    }
    return { name, value, type, hasGetter: true, hasSetter: !!desc.set, ...(row && { row }) };
  }

  /** Runs a getter only when Aurelia already runs it: @computedFrom or an observed accessor; other setter rows wait for a click */
  function extractComputedProperties(controller): ComputedPropertyInfo[] {
    if (!controller) return [];

    try {
      const viewModel = viewModelOf(controller);
      if (!viewModel) return [];
      const observers = observersOn(controller, viewModel);
      return computedAccessors(controller, viewModel).map(([name, desc]) => {
        if (!desc.set) return { name, hasGetter: true, hasSetter: false };
        const get = desc.get as { dependencies?: unknown; getObserver?: unknown };
        const eager = !!get.dependencies || typeof get.getObserver === 'function' || !!observers?.[name];
        return eager ? readAccessor(viewModel, name, desc) : { name, hasGetter: true, hasSetter: true, pending: true };
      });
    } catch {
      return [];
    }
  }

  function readComputedProperty(controller, name: string) {
    const viewModel = controller && viewModelOf(controller);
    const desc = viewModel && computedAccessors(controller, viewModel).find(([accessor]) => accessor === name)?.[1];
    return desc ? readAccessor(viewModel, name, desc) : null;
  }

  function extractRouteInfo(controller) {
    if (!controller) return null;

    try {
      const viewModel = controller.viewModel || controller.bindingContext;
      const info = {
        currentRoute: null,
        params: [],
        queryParams: [],
        navigationId: null,
        isNavigating: false
      };

      if (viewModel) {
        if (viewModel.$params && typeof viewModel.$params === 'object') {
          Object.entries(viewModel.$params).forEach(([k, v]) => {
            info.params.push({ name: k, value: String(v) });
          });
        }

        if (viewModel.activationParams && typeof viewModel.activationParams === 'object') {
          Object.entries(viewModel.activationParams).forEach(([k, v]) => {
            info.params.push({ name: k, value: String(v) });
          });
        }

        if (viewModel.routeConfig) {
          info.currentRoute = viewModel.routeConfig.route || viewModel.routeConfig.name || null;
        }
      }

      // View-models carry no route; the router's tree knows which component each route renders
      if (!info.currentRoute) {
        const routed = router.componentRoute(router.getRouterSnapshot(getAppRecords(window, pre), routerDeps), getInstanceId(controller));
        if (routed) {
          info.currentRoute = routed.path;
          if (!info.params.length) info.params = routed.params;
        }
      }

      try {
        const urlParams = new URLSearchParams(window.location.search);
        urlParams.forEach((v, k) => {
          info.queryParams.push({ name: k, value: v });
        });
      } catch {}

      return info;
    } catch {
      return null;
    }
  }

  return { extractLifecycleHooks, extractComputedProperties, readComputedProperty, extractRouteInfo };
}
