import { modeName, parentBinding, type DataFlowDeps } from './reactivity';
import { innermostViewHolding } from './tree';
import { v1HostTag, v2HostTag } from './v1';
import { FRAMEWORK_ELEMENTS } from '../shared/framework-elements';

export function detectControllerVersion(controller) {
  if (!controller) return 2;
  if (controller.definition && controller.definition.key) return 2;
  if (controller.behavior) return 1;
  return 2;
}

interface ComponentInfoDeps {
  convertObjectToDebugInfo: (value: any, ignore?: any) => any;
  dataFlowDeps: DataFlowDeps;
  denyListProps: string[];
  errorMessage: (error: unknown) => string;
  extractInterpolationMap: (controller: any) => any;
  getControllerBindings: (controller: any) => any;
  getControllerByInstanceId: (instanceId: any) => any;
  getControllerInstructions: (controller: any) => any;
  getInstanceId: (controller: any) => string;
  getNextDebugId: () => number;
  hooks: { getNodeBindingInfo?: (node: any) => any };
  propertyWatch: { annotate: (instanceId: string, controller: any, rows: any) => void };
  scopeChain: { itemContextOf: (controller: any) => Record<string, unknown> | null; itemContextOfScope: (scope: any, controller?: any) => Record<string, unknown> | null };
  setValueOnDebugInfo: (debugInfo: any, value: any, parent: any, options?: any) => any;
  v1Refs: (element: any) => any;
}

export function createComponentInfo({ convertObjectToDebugInfo, dataFlowDeps, denyListProps, errorMessage, extractInterpolationMap, getControllerBindings, getControllerByInstanceId, getControllerInstructions, getInstanceId, getNextDebugId, hooks, propertyWatch, scopeChain, setValueOnDebugInfo, v1Refs }: ComponentInfoDeps) {
  function getDomPath(element) {
    if (!element || element.nodeType !== 1) {
      return '';
    }

    const segments = [];
    let current = element;

    while (current && current.nodeType === 1 && current !== document) {
      const tag = current.tagName ? current.tagName.toLowerCase() : 'unknown';
      let index = 1;
      let sibling = current;

      while ((sibling = sibling.previousElementSibling)) {
        if (sibling.tagName === current.tagName) {
          index++;
        }
      }

      segments.push(`${tag}:nth-of-type(${index})`);
      current = current.parentElement;
    }

    segments.push('html');
    return segments.reverse().join(' > ');
  }

  function createNodeId(info, domPath) {
    const elementKey = info && info.customElementInfo ? (info.customElementInfo.key || info.customElementInfo.name || '') : '';
    const attrKeys = (info && info.customAttributesInfo ? info.customAttributesInfo.map((attr) => attr && (attr.key || attr.name || '')).join('|') : '');
    return `${domPath}::${elementKey}::${attrKeys}`;
  }

  function findControllerByKey(componentKey) {
    if (!componentKey) return null;

    const registered = getControllerByInstanceId(componentKey);
    if (registered) return registered;
    // A registry miss for an instance id means the component is gone; definition keys never look like one
    if (/^aui-\d+$/.test(componentKey)) return null;

    // Fallback: definition key/name lookup, which resolves to the first
    // matching instance in the document
    const allElements = document.querySelectorAll('*');

    for (const element of allElements) {
      const auV2 = element['$au'];
      if (auV2) {
        const ce = auV2['au:resource:custom-element'];
        if (ce) {
          const key = ce.definition?.key || ce.definition?.name;
          const name = ce.definition?.name;
          if (key === componentKey || name === componentKey) {
            return ce;
          }
        }

        const attrKeys = Object.getOwnPropertyNames(auV2).filter(k =>
          k.includes('custom-attribute') || (k.startsWith('au:resource:') && k !== 'au:resource:custom-element')
        );
        for (const attrKey of attrKeys) {
          const attr = auV2[attrKey];
          if (attr && attr.definition) {
            const key = attr.definition.key || attr.definition.name;
            if (key === componentKey) {
              return attr;
            }
          }
        }
      }

      const auV1 = v1Refs(element);
      if (auV1) {
        if (auV1.controller) {
          const ctrl = auV1.controller;
          const key = ctrl.behavior?.elementName || ctrl.behavior?.attributeName;
          if (key === componentKey) {
            return ctrl;
          }
        }

        const tagName = element.tagName ? element.tagName.toLowerCase() : null;
        for (const attrKey in auV1) {
          if (attrKey !== 'controller' && attrKey !== tagName) {
            const attr = auV1[attrKey];
            if (attr && attr.behavior) {
              const key = attr.behavior.attributeName || attr.behavior.elementName;
              if (key === componentKey) {
                return attr;
              }
            }
          }
        }
      }
    }

    return null;
  }

  function resolveOverrideContextFromNode(node) {
    try {
      if (!node) return null;

      const toDebug = (ctx) =>
        ctx
          ? convertObjectToDebugInfo(ctx, {
              bindingContext: true,
              parentOverrideContext: true,
              $this: true,
            })
          : null;

      // 0) Binding-targeted scope (most precise for repeat items)
      try {
        const bindingInfo: any = hooks.getNodeBindingInfo ? hooks.getNodeBindingInfo(node) : null;
        if (bindingInfo && bindingInfo.overrideContext && bindingInfo.overrideContext.properties?.length) {
          return bindingInfo.overrideContext;
        }
      } catch {}

      // Aurelia 2 keeps repeat views on the anchor comment, so an unbound element finds its item through the view holding it
      let host = node.nodeType === 1 ? node : node.parentElement;
      while (host && !host['$au']?.['au:resource:custom-element']) host = host.parentElement;
      const repeatView = host ? innermostViewHolding(node, host['$au']['au:resource:custom-element']) : null;
      const viewItem = repeatView?.scope ? scopeChain.itemContextOfScope(repeatView.scope, repeatView) : null;
      if (viewItem) return toDebug(viewItem);

      // The nearest repeat or with frame, as Repeat context reads it
      const tryControllerContext = (ctrl) => (ctrl ? scopeChain.itemContextOf(ctrl) : null);

      // 1) Direct node controllers (AU1 & AU2)
      if (node.au) {
        // AU1: element.au entries
        const au = node.au;
        // controller
        const ctx = tryControllerContext(au.controller);
        if (ctx) return toDebug(ctx);
        // any other controllers on the element (custom attributes, repeat/if/with)
        for (const key of Object.keys(au)) {
          const maybe = tryControllerContext(au[key]);
          if (maybe) return toDebug(maybe);
        }
      }
      if (node['$au']) {
        // AU2: $au resource bag
        const au2 = node['$au'];
        const ce = au2['au:resource:custom-element'];
        const ctx = tryControllerContext(ce);
        if (ctx) return toDebug(ctx);
        // other resources (custom attributes/template controllers)
        for (const key of Object.keys(au2)) {
          const maybe = tryControllerContext(au2[key]);
          if (maybe) return toDebug(maybe);
        }
      }

      // 2) Owning view (AU1) discovered via DOM anchors
      const view = typeof findOwningViewOfNode === 'function' ? findOwningViewOfNode(node) : null;
      if (view && view.overrideContext) {
        return toDebug(scopeChain.itemContextOfScope(view.overrideContext, { host: node }) ?? view.overrideContext);
      }

      // 3) Walk up DOM to find any parent with controllers/scopes
      let el = node.nodeType === 1 ? node : node.parentElement;
      while (el && el !== document.body) {
        if (el.au) {
          const au = (el as any).au;
          if (au.controller) {
            const ctx = tryControllerContext(au.controller);
            if (ctx) return toDebug(ctx);
          }
          for (const key of Object.keys(au)) {
            const maybe = tryControllerContext(au[key]);
            if (maybe) return toDebug(maybe);
          }
        }

        if (el['$au']) {
          const au2 = el['$au'];
          const ce = au2['au:resource:custom-element'];
          const ctx = tryControllerContext(ce);
          if (ctx) return toDebug(ctx);
          for (const key of Object.keys(au2)) {
            const maybe = tryControllerContext(au2[key]);
            if (maybe) return toDebug(maybe);
          }
        }

        el = el.parentElement;
      }
    } catch {}

    return null;
  }

  function extractOverrideContext(controller) {
    try {
      const values = scopeChain.itemContextOf(controller);
      if (!values) return null;
      const ctxInfo = convertObjectToDebugInfo(values);
      if (!ctxInfo || !ctxInfo.properties || !ctxInfo.properties.length) return null;

      return ctxInfo.properties.map((prop) => {
        prop.canEdit = false;
        if (['string', 'number', 'boolean', 'null', 'undefined', 'bigint'].includes(prop.type)) {
          prop.type = 'context-' + prop.type;
        }
        return prop;
      });
    } catch {
      return null;
    }
  }

  function extractControllerInfo(controller) {
    const info: any = extractControllerInfoCore(controller);
    if (info) {
      info.instanceId = getInstanceId(controller);
      if (controller.definition || controller.behavior) [info.bindables, info.properties].forEach((rows) => propertyWatch.annotate(info.instanceId, controller, rows));
      annotateBindingModes(controller, info.bindables);
      const declaring = declaringComponent(controller);
      if (declaring) info.declaredIn = { componentId: getInstanceId(declaring), name: declaring.definition.name };
      const tag = controller.behavior ? v1HostTag(controller) : v2HostTag(controller);
      if (tag) info.tag = tag;
    }
    return info;
  }

  // Projected content is rendered in the outer scope (au-slot), so the scope chain, not the controller tree, leads to the template that declared it
  function declaringComponent(controller) {
    if (controller.vmKind !== 'customElement') return null;
    try {
      const isComponent = (c) => c?.vmKind === 'customElement' && !FRAMEWORK_ELEMENTS.has(c.definition?.name);
      let scope = controller.parent?.scope;
      while (scope && !isComponent(scope.bindingContext?.$controller)) scope = scope.parent;
      let ancestor = controller.parent;
      while (ancestor && !isComponent(ancestor)) ancestor = ancestor.parent;
      const declaring = scope?.bindingContext.$controller;
      return declaring && declaring !== ancestor ? declaring : null;
    } catch {
      return null;
    }
  }

  function annotateBindingModes(controller, rows) {
    for (const row of rows ?? []) {
      try {
        const link = parentBinding(controller, row.name, dataFlowDeps);
        const mode = link && modeName(link.binding.mode, detectControllerVersion(controller) === 1 ? 1 : 2);
        if (mode) row.bindingMode = mode;
      } catch {}
    }
  }

  function extractControllerInfoCore(controller) {
    if (!controller) return null;

    try {
      // Handle Aurelia v2 (both custom elements and custom attributes)
      if (controller.definition && controller.viewModel) {
        const interpolationMap = extractInterpolationMap(controller);
        const bindableKeys = Object.keys(controller.definition.bindables || {});
        const overrideContext = extractOverrideContext(controller);
        const properties = Object.keys(controller.viewModel)
          .filter((x) => !bindableKeys.some((y) => y === x))
          .filter((x) => !x.startsWith("$"))
          .map((y) => {
            const debugInfo = setValueOnDebugInfo(
              { name: y },
              controller.viewModel[y],
              controller.viewModel,
            );
            if (interpolationMap[y] && interpolationMap[y].length) {
              debugInfo.expression = interpolationMap[y].join(' | ');
            }
            return debugInfo;
          });

        const bindingList = getControllerBindings(controller);
        if (bindingList && bindingList.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'bindings', canEdit: false },
              bindingList,
              controller,
              { canEdit: false }
            )
          );
        }

        const instructions = getControllerInstructions(controller);
        if (instructions && instructions.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'instructions', canEdit: false },
              instructions,
              controller,
              { canEdit: false }
            )
          );
        }

        return {
          bindables: bindableKeys.map((y) => {
            const debugInfo = setValueOnDebugInfo(
              { name: y },
              controller.viewModel[y],
              controller.viewModel,
            );
            if (interpolationMap[y] && interpolationMap[y].length) {
              debugInfo.expression = interpolationMap[y].join(' | ');
            }
            return debugInfo;
          }),
          properties,
          name: controller.definition.name,
          aliases: controller.definition.aliases || [],
          key: controller.definition.key,
          overrideContext: overrideContext || [],
          // Expose controller internals for inspection (exclude viewModel to avoid duplication)
          controller: convertObjectToDebugInfo(controller, { viewModel: true })
        };
      }
      // Handle Aurelia v1 (both custom elements and custom attributes)
      else if (controller.behavior && controller.viewModel) {
        const interpolationMap = extractInterpolationMap(controller);
        const behavior = controller.behavior;
        const viewModel = controller.viewModel;
        const bindableProperties = behavior.properties || [];
        const bindableKeys = bindableProperties.map(prop => prop.name);
        const overrideContext = extractOverrideContext(controller);
        const properties = Object.keys(viewModel)
          .filter((x) => !bindableKeys.some((y) => y === x))
          .filter((x) => !x.startsWith("$") && !denyListProps.includes(x))
          .map((y) => {
            const debugInfo = setValueOnDebugInfo(
              { name: y },
              viewModel[y],
              viewModel,
            );
            if (interpolationMap[y] && interpolationMap[y].length) {
              debugInfo.expression = interpolationMap[y].join(' | ');
            }
            return debugInfo;
          });

        const bindingList = getControllerBindings(controller);
        if (bindingList && bindingList.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'bindings', canEdit: false },
              bindingList,
              controller,
              { canEdit: false }
            )
          );
        }

        const instructions = getControllerInstructions(controller);
        if (instructions && instructions.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'instructions', canEdit: false },
              instructions,
              controller,
              { canEdit: false }
            )
          );
        }

        return {
          bindables: bindableProperties.map((prop) => {
            const debugInfo = setValueOnDebugInfo(
              { name: prop.name, attribute: prop.attribute },
              viewModel[prop.name],
              viewModel,
            );
            if (interpolationMap[prop.name] && interpolationMap[prop.name].length) {
              debugInfo.expression = interpolationMap[prop.name].join(' | ');
            }
            return debugInfo;
          }),
          properties,
          name: behavior.elementName || behavior.attributeName,
          aliases: [],
          key: behavior.elementName || behavior.attributeName,
          overrideContext: overrideContext || [],
          controller: convertObjectToDebugInfo(controller, { viewModel: true })
        };
      }
      // Handle edge cases where controller has different structure
      else if (controller.viewModel || controller.bindingContext) {
        const viewModel = controller.viewModel || controller.bindingContext;
        const name = controller.name || controller.constructor?.name || 'unknown';
        const overrideContext = extractOverrideContext(controller);
        const properties = Object.keys(viewModel)
          .filter((x) => !x.startsWith("$") && !denyListProps.includes(x))
          .map((y) => {
            return setValueOnDebugInfo(
              { name: y },
              viewModel[y],
              viewModel,
            );
          });

        const bindingList = getControllerBindings(controller);
        if (bindingList && bindingList.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'bindings', canEdit: false },
              bindingList,
              controller,
              { canEdit: false }
            )
          );
        }

        const instructions = getControllerInstructions(controller);
        if (instructions && instructions.length) {
          properties.unshift(
            setValueOnDebugInfo(
              { name: 'instructions', canEdit: false },
              instructions,
              controller,
              { canEdit: false }
            )
          );
        }

        return {
          bindables: [],
          properties,
          name: name,
          aliases: [],
          key: name,
          overrideContext: overrideContext || [],
        };
      }
      // Handle cases where controller itself is the viewModel
      else if (typeof controller === 'object' && controller.constructor) {
        const name = controller.constructor.name || 'unknown';
        return {
          bindables: [],
          properties: Object.keys(controller)
            .filter((x) => !x.startsWith("$") && !denyListProps.includes(x))
            .map((y) => {
              return setValueOnDebugInfo(
                { name: y },
                controller[y],
                controller,
              );
            }),
          name: name,
          aliases: [],
          key: name,
          overrideContext: [],
        };
      }
    } catch (error) {
      // If extraction fails, return a basic error info object
      return {
        bindables: [],
        properties: [{
          name: 'extraction_error',
          value: errorMessage(error) || 'Failed to extract controller info',
          type: 'string',
          canEdit: false,
          debugId: getNextDebugId()
        }],
        name: 'error',
        aliases: [],
        key: 'error',
      };
    }

    return null;
  }

  function findOwningViewOfNode(node) {
    function moveUp(n) {
      let current = n.parentNode;

      if (current) {
        return (
          findComposingView(current) ||
          findSiblingRepeaterView(current) ||
          findImmediateControllerOwningView(current) ||
          moveUp(current)
        );
      }

      return null;
    }

    return (
      attachedOwner(node) ||
      findSiblingRepeaterView(node) ||
      findImmediateControllerOwningView(node) ||
      moveUp(node)
    );
  }


  function attachedOwner(node) {
    let ownerView = node.auOwnerView;

    if (ownerView && ownerView.viewFactory) {
      return ownerView;
    }

    return null;
  }

  function nodeIsImmediateChildOfView(view, node) {
    let currentChild = view.firstChild;
    let lastChild = view.lastChild;
    let nextChild;

    while (currentChild) {
      nextChild = currentChild.nextSibling;

      if (currentChild === node) {
        return true;
      }

      if (currentChild === lastChild) {
        break;
      }

      currentChild = nextChild;
    }

    return false;
  }

  function findSiblingRepeaterView(node) {
    if (!node) {
      return null;
    }

    let current = node.nextSibling;

    while (current) {
      if (
        current.nodeType === 8 &&
        current.viewSlot &&
        current.data === "anchor"
      ) {
        let children = current.viewSlot.children;

        for (let i = 0, ii = children.length; i < ii; ++i) {
          let view = children[i];

          if (nodeIsImmediateChildOfView(view, node)) {
            return view;
          }
        }
      }

      current = current.nextSibling;
    }

    return null;
  }

  function findImmediateControllerOwningView(node) {
    let parent = node.parentNode;

    if (
      parent &&
      parent.au &&
      parent.au.controller &&
      parent.au.controller.view &&
      nodeIsImmediateChildOfView(parent.au.controller.view, node)
    ) {
      return parent.au.controller.view;
    }

    return null;
  }

  function findComposingView(node) {
    if (!node) {
      return null;
    }

    if (node.aurelia) {
      return node.aurelia.root.view;
    } else if (attachedOwner(node)) {
      return attachedOwner(node);
    } else if (node.au) {
      var au = node.au;

      if (au.controller) {
        //custom element
        var controller = au.controller;
        var tagName = node.tagName ? node.tagName.toLowerCase() : null;

        if (tagName === "router-view") {
          return controller.viewModel.view;
        } else if (tagName === "compose") {
          return controller.viewModel.currentController.view;
        } else if (controller["with"]) {
          return controller["with"].viewModel.view;
        }
      }
    }

    return null;
  }

  return { getDomPath, createNodeId, findControllerByKey, resolveOverrideContextFromNode, extractControllerInfo };
}
