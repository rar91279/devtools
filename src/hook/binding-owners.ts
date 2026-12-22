import { controllerIn, elementOf, viewsOf, type WalkedController } from './tree';

type Controller = any;

export interface BindingOwnersDeps {
  walk: (roots: Controller[]) => Iterable<WalkedController>;
}

export type BindingOwners = ReturnType<typeof createBindingOwners>;

// binding -> owning controller (a custom element or a template-controller view), filled from the tree walk
export function createBindingOwners({ walk }: BindingOwnersDeps) {
  const owners = new WeakMap<object, Controller>();

  // Returns every binding it saw, so callers can find prototypes in the same pass
  function index(roots: Controller[]): object[] {
    const bindings: object[] = [];
    const seen = new Set<Controller>();
    for (const { controller } of walk(roots)) {
      for (const c of [controller, ...viewsOf(controller)]) {
        if (seen.has(c)) continue;
        seen.add(c);
        for (const binding of c.bindings ?? []) {
          if (!binding || typeof binding !== 'object') continue;
          owners.set(binding, c);
          bindings.push(binding);
        }
      }
    }
    return bindings;
  }

  // Bindings created after the walk
  function ownerOf(binding: object, rootCtor: unknown): Controller | undefined {
    let owner = owners.get(binding);
    if (owner) return owner;
    owner = controllerIn(binding, rootCtor);
    if (owner) owners.set(binding, owner);
    return owner;
  }

  const componentOf = (controller: Controller): Controller | null => elementOf(controller) ?? null;

  return { index, ownerOf, componentOf };
}
