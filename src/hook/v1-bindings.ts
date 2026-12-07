import { v1Views } from './tree';

type Controller = any;

const ownsTemplate = (c: Controller): boolean => !c.behavior.liftsContent && !(c.behavior.attributeName && !c.behavior.elementName);

// A multi-part interpolation keeps its parts as child bindings (aurelia-templating-binding childBinding<n>), created on bind
const childBindings = (binding: any): object[] => Object.values(binding).filter((value: any) => value?.parent === binding) as object[];

// aurelia-templating: binding -> the custom element whose template holds it (own view, template-controller views, or a child's attribute bindings)
export function createV1BindingOwners() {
  const owners = new WeakMap<object, Controller>();

  function index(roots: Controller[]): object[] {
    const bindings: object[] = [];
    const seen = new Set<Controller>();
    const add = (binding: any, owner: Controller) => {
      if (!binding || typeof binding !== 'object') return;
      owners.set(binding, owner);
      bindings.push(binding);
      for (const child of childBindings(binding)) add(child, owner);
    };
    const visit = (controller: Controller, owner: Controller | null) => {
      if (!controller?.behavior || seen.has(controller)) return;
      seen.add(controller);
      // if.bind and repeat.for feed a template controller, which renders views rather than updating the DOM
      if (owner && !controller.behavior.liftsContent) for (const property of controller.boundProperties ?? []) add(property?.binding, owner);
      const own = ownsTemplate(controller) ? controller : owner;
      for (const view of v1Views(controller)) {
        if (view.controller && view.controller !== controller) {
          visit(view.controller, own);
          continue;
        }
        if (own) for (const binding of view.bindings ?? []) add(binding, own);
        for (const child of view.controllers) visit(child, own);
      }
    };
    for (const root of roots) visit(root, null);
    return bindings;
  }

  const ownerOf = (binding: any): Controller | undefined => owners.get(binding) ?? (binding?.parent ? owners.get(binding.parent) : undefined);

  return { index, ownerOf };
}
