import { getProto, isFunction } from './natives';
export const VM_HOOKS = ['binding', 'bound', 'attaching', 'attached', 'detaching', 'unbinding'];
export const ROUTER_HOOKS = ['canLoad', 'loading', 'loaded', 'canUnload', 'unloading'];
const ALL_HOOKS = ['hydrating', 'hydrated', 'created', ...VM_HOOKS, ...ROUTER_HOOKS];
export const V1_ROUTER_HOOKS = ['canActivate', 'activate', 'canDeactivate', 'deactivate'];
export const V1_CONTROLLER_HOOKS = ['bind', 'attached', 'detached', 'unbind'];
export const V1_HOOKS = ['created', ...V1_CONTROLLER_HOOKS, ...V1_ROUTER_HOOKS];

export type Around = (orig: (...args: any[]) => any, self: any, args: any[], key: string) => any;

const originals = new WeakMap<Function, Function>();

/** The function a profiler wrapper replaced, so Open in Sources lands on the user's code while recording. */
export function originalOf<T>(fn: T): T {
  let current: any = fn;
  while (isFunction(current) && originals.has(current)) current = originals.get(current);
  return current;
}

const ownerOf = (obj: any, key: string): any => {
  for (let p = obj && getProto(obj); p && p !== Object.prototype; p = getProto(p)) {
    if (Object.hasOwn(p, key)) return p;
  }
  return undefined;
};

/** Wrappers installed for one recording; restore puts back every one the target still holds and turns the rest into pass-throughs. */
export function createPatches() {
  let installed: Array<{ target: any; key: string; wrapper: Function; live: { on: boolean } }> = [];
  let seen = new WeakMap<object, Set<string>>();
  let seenTypes = new WeakSet<object>();

  const wrap = (target: any, key: string, around: Around): void => {
    const keys = seen.get(target) ?? new Set<string>();
    const orig = target?.[key];
    if (keys.has(key) || !isFunction(orig)) return;
    seen.set(target, keys.add(key));
    const live = { on: true };
    const wrapper = function (this: any, ...args: any[]) {
      return live.on ? around(orig, this, args, key) : orig.apply(this, args);
    };
    originals.set(wrapper, orig);
    target[key] = wrapper;
    installed.push({ target, key, wrapper, live });
  };

  return {
    wrap,
    /** Hooks on the view model's prototype chain, once per class; instance fields (arrow functions) are left alone. */
    wrapHooks(viewModel: any, around: Around, hooks = ALL_HOOKS): void {
      const type = viewModel?.constructor;
      if (!type || seenTypes.has(type)) return;
      seenTypes.add(type);
      for (const hook of hooks) {
        const proto = ownerOf(viewModel, hook);
        if (proto) wrap(proto, hook, around);
      }
    },
    restore(): void {
      for (const { target, key, wrapper, live } of installed) {
        live.on = false;
        if (target[key] === wrapper) target[key] = originals.get(wrapper);
      }
      installed = [];
      seen = new WeakMap();
      seenTypes = new WeakSet();
    },
    size: () => installed.length,
  };
}

export type Patches = ReturnType<typeof createPatches>;
