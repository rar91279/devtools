import type { HookCallError } from '../shared/types';
import { componentNotFound } from './error-text';
import { originalOf, ROUTER_HOOKS, V1_ROUTER_HOOKS } from './vm-hooks';
import { getProto, ownDesc } from './natives';

type Controller = any;

export const V2_LIFECYCLE_HOOKS = ['define', 'hydrating', 'hydrated', 'created', 'binding', 'bound', 'attaching', 'attached', 'detaching', 'unbinding', 'dispose'];
export const V1_LIFECYCLE_HOOKS = ['created', 'bind', 'attached', 'detached', 'unbind'];

export const isV1Controller = (controller: Controller): boolean => !controller?.definition?.key && !!controller?.behavior;

/** The hook function itself (own instance property, then the prototype chain), so inherited hooks open in the base class; never a profiler wrapper. */
export function lifecycleHookSource(controller: Controller, hook: string, classIndex?: number): Function | HookCallError {
  if (!controller) return componentNotFound();
  if (!(isV1Controller(controller) ? [...V1_LIFECYCLE_HOOKS, ...V1_ROUTER_HOOKS] : [...V2_LIFECYCLE_HOOKS, ...ROUTER_HOOKS]).includes(hook)) return { error: `Unknown lifecycle hook ${hook}` };
  if (classIndex !== undefined) {
    const fn = controller.lifecycleHooks?.[hook]?.[classIndex]?.instance?.[hook];
    return typeof fn === 'function' ? originalOf(fn) : { error: 'Hook class not found' };
  }
  const viewModel = controller.viewModel;
  for (let owner = viewModel; owner && owner !== Object.prototype; owner = getProto(owner)) {
    const fn = ownDesc(owner, hook)?.value;
    if (typeof fn === 'function') return originalOf(fn);
  }
  return { error: 'Hook not implemented' };
}
