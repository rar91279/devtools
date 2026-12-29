import { v1Views } from './tree';
import { valuesOf } from './natives';

type Controller = any;

const ownsTemplate = (c: Controller): boolean => !c.behavior.liftsContent && !(c.behavior.attributeName && !c.behavior.elementName);

// A multi-part interpolation keeps its parts as child bindings (aurelia-templating-binding childBinding<n>), created on bind
const childBindings = (binding: any): object[] => valuesOf(binding).filter((value: any) => value?.parent === binding) as object[];

export interface V1BindingHolder {
  owner: Controller;
  /** The view the binding sits in; a cached if view binds again before it is attached */
  view: any;
  /** The component or custom attribute whose bindable the binding writes */
  child?: Controller;
}

// aurelia-templating: binding -> the custom element whose template holds it (own view, template-controller views, or a child's attribute bindings)
export function createV1BindingOwners() {
  const holders = new WeakMap<object, V1BindingHolder>();

  function index(roots: Controller[]): object[] {
    const bindings: object[] = [];
    const seen = new Set<Controller>();
    const add = (binding: any, holder: V1BindingHolder) => {
      if (!binding || typeof binding !== 'object') return;
      holders.set(binding, holder);
      bindings.push(binding);
      for (const child of childBindings(binding)) add(child, holder);
    };
    const visit = (controller: Controller, owner: Controller | null, hostView: any) => {
      if (!controller?.behavior || seen.has(controller)) return;
      seen.add(controller);
      // if.bind and repeat.for feed a template controller, which renders views rather than updating the DOM
      if (owner && !controller.behavior.liftsContent) for (const property of controller.boundProperties ?? []) add(property?.binding, { owner, view: hostView, child: controller });
      const own = ownsTemplate(controller) ? controller : owner;
      for (const view of v1Views(controller)) {
        if (view.controller && view.controller !== controller) {
          visit(view.controller, own, view);
          continue;
        }
        if (own) for (const binding of view.bindings ?? []) add(binding, { owner: own, view });
        for (const child of view.controllers) visit(child, own, view);
      }
    };
    for (const root of roots) visit(root, null, null);
    return bindings;
  }

  const holderOf = (binding: any): V1BindingHolder | undefined => holders.get(binding) ?? (binding?.parent ? holders.get(binding.parent) : undefined);

  return { index, holderOf };
}
