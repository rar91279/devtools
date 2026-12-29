import type { PluginContext, PluginRegistration } from '../plugins';
import { isArray, isFunction, keysOf } from '../natives';
import { resultOf } from '../updates';
import { NOT_VALIDATED } from '../../shared/validation-text';

export const isValidationController = (value: any): boolean =>
  !!value && typeof value === 'object' && isFunction(value.validate) && isFunction(value.addObject) && isArray(value.results);

export function findValidationController(viewModel: object): any {
  for (const key of keysOf(viewModel)) {
    const value = resultOf(viewModel, key);
    if (isValidationController(value)) return value;
  }
  return undefined;
}

const sizeOf = (objects: any): number => (objects instanceof Map ? objects.size : isArray(objects) ? objects.length : 0);

export function validationPlugin(): PluginRegistration {
  return {
    id: 'au:validation',
    label: 'Validation',
    api: 2,
    order: 102,
    inspector: (ctx: PluginContext) => {
      const controller = findValidationController(ctx.viewModel);
      if (!controller) return null;
      const errors = controller.results.filter((result: any) => result && result.valid === false);
      // the valid results are in the list too
      const validated = controller.results.length > 0;
      return {
        summary: validated ? undefined : NOT_VALIDATED,
        sections: [{
          title: 'Validation',
          rows: [
            ...(validated ? [{ label: 'Errors', value: errors.length }] : []),
            ...errors.map((result: any) => ({ label: String(result.propertyName ?? ''), value: String(result.message ?? '') })),
            { label: 'Objects', value: sizeOf(controller.objects) },
          ],
        }],
        actions: [{ id: 'validate', label: 'Validate now' }],
      };
    },
    onAction: (_actionId, _value, ctx) => {
      const controller = ctx && findValidationController(ctx.viewModel);
      if (!controller) throw new Error('No validation controller on this component');
      void controller.validate();
    },
  };
}
