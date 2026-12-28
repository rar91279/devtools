import type { HookCallError, ValidationControllerRow, ValidationErrorRow, ValidationOrphanRow, ValidationRuleRow, ValidationSnapshot } from '../shared/types';
import { isArray, isString, METADATA } from '../hook/natives';
import { v2Roots, type PluginKit } from './kit';

export const MAX_CONTROLLERS = 200;
export const MAX_FIELDS = 500;

const propertyOf = (rule: any): string => String(rule?.property?.name ?? '(object)');
const ruleName = (rule: any): string => String(rule?.messageKey ?? 'custom');

const RULES_KEY = 'au:annotation:validation-rules:__default';
// aurelia-validation validateTrigger: manual 0, blur 1, change 2, changeOrBlur 3, focusout 4, changeOrFocusout 6
const V1_TRIGGERS = ['manual', 'blur', 'change', 'changeOrBlur', 'focusout', '', 'changeOrFocusout'];

/** The binding behavior and value converter names of an expression, outermost first, and the expression they wrap */
function unwrap(ast: any): { names: string[]; inner: any } {
  const names: string[] = [];
  while (ast && isArray(ast.args) && isString(ast.name) && ast.expression) {
    names.push(ast.name);
    ast = ast.expression;
  }
  return { names, inner: ast };
}

/** v2: rules metadata on the object or its class; v1: __rules__ on the object or its prototype. Rule sequences, each a list */
function rulesOf(object: any): Array<{ property: string; rules: any[][] }> {
  if (!object || typeof object !== 'object') return [];
  const v1 = object.__rules__;
  if (isArray(v1)) {
    const byProperty = new Map<string, any[][]>();
    v1.forEach((sequence: any[], n: number) => {
      for (const rule of sequence ?? []) {
        const property = propertyOf(rule);
        if (!byProperty.has(property)) byProperty.set(property, []);
        (byProperty.get(property)![rule.sequence ?? n] ??= []).push(rule);
      }
    });
    return [...byProperty].map(([property, rules]) => ({ property, rules }));
  }
  const v2 = object[METADATA]?.[RULES_KEY] ?? object.constructor?.[METADATA]?.[RULES_KEY];
  return isArray(v2) ? v2.map((rule: any) => ({ property: propertyOf(rule), rules: isArray(rule?.$rules) ? rule.$rules : [] })) : [];
}

const typeName = (value: any): string => String(value?.$controller?.definition?.name ?? value?.constructor?.name ?? 'Object');

interface Found { id: string; componentId: string; component: string; property: string; viewModel: any; controller: any; version: 1 | 2 }

type ValidationKit = Pick<PluginKit, 'appRecords' | 'componentName' | 'elementLabel' | 'getInstanceId' | 'isValidationController' | 'v1Roots' | 'valueText' | 'viewsOf' | 'walkRendered' | 'walkV1Controllers'>;

export function validationTools({ appRecords, componentName, elementLabel, getInstanceId, isValidationController, v1Roots, valueText, viewsOf, walkRendered, walkV1Controllers }: ValidationKit) {
  let revealed: WeakRef<Element>[] = [];
  // what the tab last read, so a poll compares the results without a walk through the app
  let known: WeakRef<object>[] = [];
  let shown = '[]';

  /** The results hold the valid ones too, so none means that nothing was validated or the results were reset */
  function outcomeOf(controller: any): { errors: ValidationErrorRow[]; validated: boolean } {
    const results: any[] = isArray(controller?.results) ? controller.results : [];
    return {
      errors: results
        .filter((result) => result?.valid === false)
        .map(({ propertyName, object, message, rule }) => {
          const property = String(propertyName ?? '');
          // Aurelia 1 keeps the value of an observed property on its observer
          return { property, message: String(message ?? ''), rule: String(rule?.messageKey ?? ''), value: valueText?.(object, property) ?? valueText?.(object?.__observers__?.[property], 'currentValue') };
        }),
      validated: !!results.length,
    };
  }

  function find(): { version: 1 | 2; found: Found[]; owners: any[] } {
    const records = appRecords();
    const v2 = v2Roots(records);
    const v1 = v1Roots(records);
    const found: Found[] = [];
    const owners: any[] = [];
    const walked = [...walkRendered(v2).map((walk) => ({ ...walk, version: 2 as const })), ...[...walkV1Controllers(v1)].map((walk) => ({ ...walk, version: 1 as const }))];
    for (const { controller: owner, version } of walked) {
      owners.push(owner);
      const viewModel = owner.viewModel;
      if (!viewModel || typeof viewModel !== 'object') continue;
      for (const property of Object.keys(viewModel)) {
        const controller = viewModel[property];
        if (!isValidationController(controller)) continue;
        const componentId = getInstanceId(owner);
        found.push({ id: `${componentId}:${property}`, componentId, component: componentName(owner), property, viewModel, controller, version });
      }
    }
    return { version: v1.length && !v2.length ? 1 : 2, found, owners };
  }

  function row(item: Found, budget: { fields: number }): ValidationControllerRow {
    const { controller, version } = item;
    const connectors = version === 2 ? [...(controller.subscribers ?? [])].filter((s: any) => s && 'propertyBinding' in s) : [];
    const renderers = version === 2 ? [...(controller.subscribers ?? [])].filter((s: any) => s && !('propertyBinding' in s)) : [...(controller.renderers ?? [])];
    const defaultTrigger = version === 2 ? String(connectors[0]?.defaultTrigger ?? '') : (V1_TRIGGERS[controller.validateTrigger] ?? '');
    const objects = new Set<any>([item.viewModel]);
    const fields: ValidationControllerRow['fields'] = [];
    const bindings = controller.bindings instanceof Map ? controller.bindings : new Map();
    const read = [...bindings].map(([binding, info]: [any, any]) => {
      const { names, inner } = unwrap(version === 2 ? binding.ast : binding.sourceExpression);
      const object = info?.propertyInfo?.object ?? info?.scope?.bindingContext ?? item.viewModel;
      objects.add(object);
      return { binding, info, names, property: String(info?.propertyInfo?.propertyName ?? inner?.name ?? '(expression)'), object };
    });
    for (const key of controller.objects instanceof Map ? controller.objects.keys() : []) objects.add(key);
    const rules: ValidationRuleRow[] = [];
    const byProperty = new Map<string, string[]>();
    for (const object of objects) {
      for (const { property, rules: sequences } of rulesOf(object)) {
        sequences.forEach((sequence, n) => {
          for (const rule of sequence ?? []) {
            const name = ruleName(rule);
            rules.push({ property, rule: name, sequence: n + 1, tag: String(rule?.tag ?? ''), when: version === 2 ? !!rule && Object.hasOwn(rule, 'canExecute') : rule?.when != null });
            if (!byProperty.has(property)) byProperty.set(property, []);
            byProperty.get(property)!.push(name);
          }
        });
      }
    }
    for (const { binding, info, names, property } of read) {
      if (budget.fields <= 0) break;
      budget.fields--;
      const target: any = info?.target;
      const connector = connectors.find((c: any) => c.propertyBinding === binding);
      const behavior = names.find((name) => name.startsWith('validate')) ?? '';
      const v1Trigger = behavior === 'validateManually' ? 'manual' : behavior.startsWith('validateOn') ? behavior[10].toLowerCase() + behavior.slice(11) : defaultTrigger;
      const own = isArray(info?.rules) ? info.rules.flatMap((rule: any) => (isArray(rule?.$rules) ? rule.$rules.flat() : [rule])).map(ruleName) : null;
      let n = -1;
      if (target?.nodeType === 1) n = revealed.push(new WeakRef(target)) - 1;
      fields.push({
        n,
        property,
        element: target?.nodeType === 1 ? elementLabel(target) : '',
        trigger: version === 2 ? String(connector?.trigger ?? defaultTrigger) : v1Trigger,
        rules: (own ?? byProperty.get(property) ?? []).join(', '),
      });
    }
    const added = controller.objects instanceof Map ? [...controller.objects] : [];
    return {
      id: item.id,
      componentId: item.componentId,
      component: item.component,
      property: item.property,
      trigger: defaultTrigger,
      renderers: renderers.map(typeName),
      fieldCount: bindings.size,
      fields,
      objects: added.map(([object, own]: [any, any]) => ({ name: typeName(object), rules: isArray(own) ? own.length : rulesOf(object).reduce((sum, p) => sum + p.rules.flat().length, 0) })),
      rules,
      ...outcomeOf(controller),
    };
  }

  /** agent: the elements the Validation tab can reveal, and the errors it shows, stay as its own read left them */
  function snapshot(agent?: boolean): ValidationSnapshot {
    const page = find();
    const before = revealed;
    revealed = [];
    const budget = { fields: MAX_FIELDS };
    const controllers = page.found.slice(0, MAX_CONTROLLERS).map((item) => row(item, budget));
    const orphans: ValidationOrphanRow[] = [];
    // Aurelia 2 only: aurelia-validation throws for a field without a controller
    const registered = new Set<unknown>(page.found.filter((item) => item.version === 2).flatMap((item) => [...(item.controller.bindings?.keys?.() ?? [])]));
    const seen = new Set<object>();
    for (const owner of page.owners) {
      if (!('vmKind' in owner)) continue;
      for (const view of [owner, ...viewsOf(owner)]) {
        if (seen.has(view)) continue;
        seen.add(view);
        for (const binding of view.bindings ?? []) {
          if (orphans.length >= MAX_FIELDS || registered.has(binding) || binding?.isBound === false || binding?.target?.nodeType !== 1) continue;
          if (!unwrap(binding.ast).names.includes('validate')) continue;
          orphans.push({ n: revealed.push(new WeakRef(binding.target)) - 1, element: elementLabel(binding.target), component: componentName(owner) });
        }
      }
    }
    if (agent) revealed = before;
    else {
      known = page.found.slice(0, MAX_CONTROLLERS).map(({ controller }) => new WeakRef(controller));
      shown = JSON.stringify(controllers.map(({ errors, validated }) => ({ errors, validated })));
    }
    return { version: page.version, controllers, more: Math.max(0, page.found.length - MAX_CONTROLLERS), orphans };
  }

  function run(id: string, action: 'validate' | 'reset'): true | HookCallError {
    const item = find().found.find((f) => f.id === id);
    if (!item) return { error: 'This controller is no longer on the page.' };
    if (action === 'reset') item.controller.reset();
    else void Promise.resolve(item.controller.validate()).catch(() => {});
    return true;
  }

  return {
    validationSnapshot: snapshot,
    /** Whether the errors, or the first result, of the controllers the tab last read differ from what it shows; no value leaves the page */
    validationChanged: () => JSON.stringify(known.map((ref) => outcomeOf(ref.deref()))) !== shown,
    validationControllers: () => find().found,
    validationRun: run,
    validationElement: (n: number): Element | null => revealed[n]?.deref() ?? null,
  };
}
