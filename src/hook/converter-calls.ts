import type { ConverterCall, ConverterCalls, PausedConverter } from '../shared/types';
import { forEachResourceUse } from './expression';
import { methodOwner, wrapOnce } from './patch';
import { bindingTarget } from './reactivity';
import { createV1BindingOwners } from './v1-bindings';

type Controller = any;
type Mode = ConverterCall['mode'];
type Calls = { calls: ConverterCall[]; more: number; keys: WeakMap<object, Record<string, ConverterCall | null>> };

export interface ConverterCallsDeps {
  /** Aurelia 2 controllers whose bindings can call a converter: the added ones, or the whole app */
  hosts: (added?: Controller[]) => Iterable<Controller>;
  ownerOf: (binding: object) => Controller | undefined;
  componentOf: (controller: Controller) => { componentId?: string; componentName?: string };
  unparse?: (ast: unknown) => string | undefined;
  v1Roots: () => Controller[];
}

/** While the Timeline records: which binding (Aurelia 2) or component and expression (Aurelia 1) called each value converter */
export function createConverterCalls(deps: ConverterCallsDeps) {
  let on = false;
  let byName = new Map<string, Calls>();
  let current: PausedConverter | undefined;
  let v1Patched = false;
  let v1Owners = new WeakMap<object, Controller>();
  let v1Stale = true;

  // key: the expression node, shared by the bindings a repeat makes; callers of one key are told apart by component
  const wrap = (name: string, self: any, key: object, who: () => Controller | undefined, make: () => Pick<ConverterCall, 'expression' | 'target'>, mode: Mode, orig: Function, args: IArguments) => {
    const outer = current;
    try {
      const component = deps.componentOf(who());
      let calls = byName.get(name);
      if (!calls && byName.size < 100) byName.set(name, (calls = { calls: [], more: 0, keys: new WeakMap() }));
      if (calls) {
        let slot = calls.keys.get(key);
        if (!slot) calls.keys.set(key, (slot = {}));
        const k = mode + (component.componentId ?? '');
        // null: a caller past the cap, counted in more once
        if (!(k in slot)) {
          slot[k] = calls.calls.length < 50 ? { ...component, ...make(), mode, count: 0 } : null;
          if (slot[k]) calls.calls.push(slot[k]!);
          else calls.more++;
        }
        const call = slot[k];
        if (call) {
          call.count++;
          current = { name, ...call };
        }
      }
    } catch {}
    try {
      return orig.apply(self, args);
    } finally {
      current = outer;
    }
  };

  const v2Wrapper = (orig: (...args: any[]) => any) =>
    function (this: any, name: string, mode: Mode) {
      if (!on) return orig.apply(this, arguments as any);
      // an interpolation part's owner is the InterpolationBinding the controller lists
      return wrap(name, this, this.ast ?? this, () => deps.ownerOf(this.owner ?? this), () => ({ expression: deps.unparse?.(this.ast) ?? '', target: bindingTarget(this) }), mode, orig, arguments);
    };

  // Aurelia 1: the scope's view-model, or for a repeat item the first parent context that is one; indexed again on the first miss after a tree change
  function v1Owner(scope: any): Controller | undefined {
    for (let context = scope?.overrideContext; context; context = context.parentOverrideContext) {
      const owner = v1Owners.get(context.bindingContext);
      if (owner) return owner;
    }
    if (v1Stale) {
      v1Index();
      return v1Owner(scope);
    }
  }

  const v1Wrapper = (mode: Mode) => (orig: (...args: any[]) => any) =>
    function (this: any, scope: any) {
      if (!on) return orig.apply(this, arguments as any);
      return wrap(this.name, this, this, () => v1Owner(scope), () => ({ expression: String(this) }), mode, orig, arguments);
    };

  function v1Index(): any[] {
    const index = createV1BindingOwners();
    const bindings = index.index(deps.v1Roots());
    v1Owners = new WeakMap();
    v1Stale = false;
    for (const binding of bindings) {
      const owner = index.holderOf(binding)?.owner;
      if (owner?.viewModel) v1Owners.set(owner.viewModel, owner);
    }
    return bindings;
  }

  // aurelia-binding's ValueConverter node, found by shape since app bundles mangle its class name
  function patchV1(): void {
    v1Stale = true;
    for (const binding of v1Patched ? [] : v1Index()) {
      forEachResourceUse(binding.sourceExpression, (kind, _name, node) => {
        if (kind !== 'value-converter' || v1Patched) return;
        const proto = methodOwner(node, 'evaluate');
        wrapOnce(proto, 'evaluate', v1Wrapper('toView'));
        wrapOnce(proto, 'assign', v1Wrapper('fromView'));
        v1Patched = true;
      });
    }
  }

  return {
    /** Starts or stops counting; a start clears the earlier counts */
    set(recording: boolean): void {
      if (recording && !on) byName = new Map();
      on = recording;
    },
    patch(version: 1 | 2 | null, added?: Controller[]): void {
      if (on && version === 1) patchV1();
      if (on && version === 2) {
        for (const controller of deps.hosts(added)) {
          for (const binding of controller.bindings ?? []) {
            for (const b of binding?.partBindings ?? [binding]) {
              const proto = methodOwner(b, 'useConverter');
              if (proto) wrapOnce(proto, 'useConverter', v2Wrapper);
            }
          }
        }
      }
    },
    read(name: string): ConverterCalls {
      const calls = byName.get(name);
      return { recording: on, calls: [...(calls?.calls ?? [])].sort((a, b) => b.count - a.count), more: calls?.more ?? 0 };
    },
    /** The call the page runs (or is paused in) now */
    paused: (): PausedConverter | null => current ?? null,
  };
}

export type ConverterCallsRecorder = ReturnType<typeof createConverterCalls>;
