import { describe, it, expect } from 'bun:test';
import { createBindingOwners } from '@/hook/binding-owners';
import { walkControllers } from '@/hook/tree';

// Mangled-shaped fakes: short class names, the owner stored under an unknown field
class q {
  children: q[] = [];
  bindings: object[] = [];
  viewModel: any = {};
  definition: { name: string; isTemplateController?: boolean };
  constructor(public vmKind: string, name: string, public parent: q | null = null, isTemplateController = false) {
    this.definition = { name, isTemplateController };
    parent?.children.push(this);
  }
}
class b {
  constructor(public x: unknown) {}
}

function tree() {
  const app = new q('customElement', 'app');
  const ifAttr = new q('customAttribute', 'if', app, true);
  const view = new q('synthetic', '', ifAttr);
  ifAttr.viewModel = { view };
  const counter = new q('customElement', 'counter', app);
  const appBinding = new b(app);
  const viewBinding = new b(view);
  const counterBinding = new b(counter);
  app.bindings = [appBinding];
  view.bindings = [viewBinding];
  counter.bindings = [counterBinding];
  return { app, ifAttr, view, counter, appBinding, viewBinding, counterBinding };
}

describe('binding owners', () => {
  it('indexes bindings of walked controllers and template-controller views', () => {
    const t = tree();
    const owners = createBindingOwners({ walk: walkControllers });
    owners.index([t.app]);
    const unrelated = function () {};
    expect(owners.ownerOf(t.appBinding, unrelated)).toBe(t.app);
    expect(owners.ownerOf(t.viewBinding, unrelated)).toBe(t.view);
    expect(owners.ownerOf(t.counterBinding, unrelated)).toBe(t.counter);
  });

  it('falls back to an own value with the root constructor and caches it', () => {
    const t = tree();
    const owners = createBindingOwners({ walk: walkControllers });
    const late = new b(t.counter);
    expect(owners.ownerOf(late, q)).toBe(t.counter);
    late.x = null;
    expect(owners.ownerOf(late, q)).toBe(t.counter);
  });

  it('returns undefined for a binding without a controller value', () => {
    const owners = createBindingOwners({ walk: walkControllers });
    expect(owners.ownerOf(new b({}), q)).toBeUndefined();
  });

  it('resolves a synthetic view to its nearest custom element', () => {
    const t = tree();
    const owners = createBindingOwners({ walk: walkControllers });
    expect(owners.componentOf(t.view)).toBe(t.app);
    expect(owners.componentOf(t.counter)).toBe(t.counter);
    expect(owners.componentOf(null)).toBeNull();
  });
});
