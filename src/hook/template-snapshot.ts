import { bindingAst, bindingTarget, calledMember, classifyBinding, modeName, templateBindingIds } from './reactivity';
import { astKind, extractReferencedNames, unparseExpression } from './expression';
import { scopeOf, whereIs } from './scope-chain';
import { definitionInfo } from './definition';
import { isArray } from './natives';

interface TemplateSnapshotDeps {
  detectControllerVersion: (controller: any) => number;
  formatPreview: (value: any) => any;
}

export function createTemplateSnapshots({ detectControllerVersion, formatPreview }: TemplateSnapshotDeps) {
  function extractTemplateSnapshot(controller) {
    if (!controller) return null;

    try {
      const version = detectControllerVersion(controller);
      const componentKey = controller.definition?.key || controller.definition?.name ||
                          controller.behavior?.elementName || controller.behavior?.attributeName || 'unknown';
      const componentName = controller.definition?.name ||
                           controller.behavior?.elementName || controller.behavior?.attributeName || 'unknown';

      const bindings = extractTemplateBindings(controller, version);
      const controllers = extractTemplateControllers(controller, version);

      const def = definitionInfo(controller);
      const hasSlots = !!def?.hasSlots;
      const shadowMode = def?.shadow ?? 'none';
      const isContainerless = !!def?.containerless;

      return {
        componentKey,
        componentName,
        bindings,
        controllers,
        instructions: [],
        hasSlots,
        shadowMode,
        isContainerless
      };
    } catch {
      return null;
    }
  }

  function extractTemplateBindings(controller, version) {
    const bindings = [];

    try {
      let bindingList = [];

      if (version === 2) {
        bindingList = controller.bindings || [];
      } else {
        const view = controller.view;
        bindingList = view?.bindings || [];
      }

      const ids = templateBindingIds(bindingList);
      for (const binding of bindingList) {
        const id = ids.get(binding);
        if (!id) continue;

        const ast = bindingAst(binding);
        const expr = unparseExpression(ast);
        const type = classifyBinding(binding, ast);

        const mode = modeName(binding.mode, version === 1 ? 1 : 2) ?? 'toView';

        let value = undefined;
        let valueType = 'unknown';
        try {
          if (binding._value !== undefined) {
            value = binding._value;
          } else if (binding.value !== undefined) {
            value = binding.value;
          } else if (scopeOf(binding) && ast) {
            const propName = ast.name || (ast.object && ast.object.name);
            const hit = propName ? whereIs(scopeOf(binding), propName, ast.ancestor || 0) : null;
            if (hit && hit.context != null) value = hit.context[propName];
          }
          valueType = value === null ? 'null' : value === undefined ? 'undefined' :
                     isArray(value) ? 'array' : typeof value;
          if (valueType === 'object' || valueType === 'array') {
            value = formatPreview(value);
          }
        } catch {}

        const target = bindingTarget(binding, type);
        const member = type === 'listener' ? calledMember(ast, controller.viewModel) : null;

        bindings.push({
          id,
          type,
          expression: expr,
          target,
          value,
          valueType,
          mode,
          ...(binding.target?.$controller ? { toComponent: true } : {}),
          ...(member ? { member } : {}),
          isBound: binding.isBound !== false
        });
      }
    } catch {}

    return bindings;
  }

  function extractTemplateControllers(controller, version) {
    const controllers = [];
    let controllerId = 0;
    let ifExpression = '';
    let ifActive = true;

    try {
      const children = controller.children || [];

      for (const child of children) {
        if (!child) continue;

        const defName = child.definition?.name || child.vmKind || '';
        const vmKind = child.vmKind;

        if (vmKind === 'synthetic' || defName === 'if' || defName === 'else' ||
            defName === 'repeat' || defName === 'with' || defName === 'switch' ||
            defName === 'case' || defName === 'au-slot' || defName === 'portal') {

          const vm = child.viewModel;
          let type = defName || 'other';
          let expression = '';
          let isActive = child.isActive !== false;
          let condition = undefined;
          let items = undefined;
          let itemCount = undefined;
          let localVariable = undefined;
          let cachedViews = undefined;

          if (type === 'if' || type === 'switch' || type === 'case') {
            const ast = bindingAst(controller.bindings?.find?.((binding) => binding?.target === vm && binding.targetProperty === 'value') || {});
            expression = ast ? unparseExpression(ast) : '';
          }

          if (type === 'if' || type === 'else') {
            condition = vm?.value;
            isActive = type === 'if' ? !!condition : !ifActive;
            if (type === 'if') { ifExpression = expression; ifActive = isActive; } else expression = ifExpression;
            if (vm?.ifView) cachedViews = 1;
            if (vm?.elseView) cachedViews = (cachedViews || 0) + 1;
          }

          if (type === 'repeat') {
            const repeatVm = vm;
            localVariable = repeatVm?.local;

            if (repeatVm?.forOf) {
              expression = unparseExpression(repeatVm.forOf);
            }

            const maxItems = 10;
            items = [];
            const source = repeatVm?.items;
            const normalizedItems = isArray(source) ? source : source instanceof Map || source instanceof Set ? [...source] : typeof source === 'number' ? Array.from({ length: Math.min(source, maxItems + 1) }, (_, i) => i) : [];
            const total = typeof source === 'number' ? source : normalizedItems.length;
            itemCount = total;
            const count = Math.min(normalizedItems.length, maxItems);

            for (let i = 0; i < count; i++) {
              const itemValue = normalizedItems[i];
              items.push({
                index: i,
                value: formatPreview(itemValue),
                isFirst: i === 0,
                isLast: i === total - 1,
                isEven: i % 2 === 0,
                isOdd: i % 2 === 1
              });
            }

            if (total > maxItems) {
              items.push({
                index: maxItems,
                value: `... and ${total - maxItems} more`,
                isFirst: false,
                isLast: true,
                isEven: false,
                isOdd: false
              });
            }
          }

          controllers.push({
            id: `tc-${controllerId++}`,
            type,
            name: defName,
            expression,
            isActive,
            condition,
            items,
            itemCount,
            localVariable,
            cachedViews
          });
        }

        const nestedControllers = extractTemplateControllers(child, version);
        controllers.push(...nestedControllers);
      }
    } catch {}

    return controllers;
  }

  // Never the view-model's own view or $view: they can be app getters
  const viewOf = (controller) => controller && (controller.view || controller.viewCache?.peek?.());

  function getControllerBindings(controller) {
    try {
      const bindings = controller?.definition && isArray(controller.bindings) ? controller.bindings : viewOf(controller)?.bindings;
      return isArray(bindings) && bindings.length ? bindings : null;
    } catch {
      return null;
    }
  }

  function extractInterpolationMap(controller) {
    const map = {};
    try {
      const bindings = getControllerBindings(controller);
      if (!bindings) return map;

      for (const binding of bindings) {
        if (!binding) continue;

        const ast = binding.ast || binding.sourceExpression || binding.expression;
        if (!ast) continue;

        const kind = astKind(ast);
        if (kind === 'Interpolation') {
          const fullExpr = unparseExpression(ast);
          const referencedNames = extractReferencedNames(ast);
          for (const name of referencedNames) {
            if (!map[name]) {
              map[name] = [];
            }
            map[name].push(fullExpr);
          }
        } else {
          const referencedNames = extractReferencedNames(ast);
          if (referencedNames.length) {
            const fullExpr = unparseExpression(ast);
            for (const name of referencedNames) {
              if (!map[name]) {
                map[name] = [];
              }
              if (fullExpr && !map[name].includes(fullExpr)) {
                map[name].push(fullExpr);
              }
            }
          }
        }
      }
    } catch {}
    return map;
  }

  function getControllerInstructions(controller) {
    try {
      const view = viewOf(controller);
      const instructions = view && isArray(view.instructions) ? view.instructions : null;
      if (instructions && instructions.length && isArray(instructions[0])) {
        // Flatten instruction rows if needed
        return instructions.flat().filter((x) => x);
      }
      return instructions && instructions.length ? instructions : null;
    } catch {
      return null;
    }
  }

  return { extractTemplateSnapshot, getControllerBindings, extractInterpolationMap, getControllerInstructions };
}
