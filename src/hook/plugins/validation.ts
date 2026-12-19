import type { PluginContext, PluginRegistration } from '../plugins';
import { isArray } from '../natives';

export const isValidationController = (value: any): boolean =>
  !!value && typeof value === 'object' && typeof value.validate === 'function' && typeof value.addObject === 'function' && isArray(value.results);

export function findValidationController(viewModel: object): any {
  for (const key of Object.keys(viewModel)) {
    const value = (viewModel as Record<string, unknown>)[key];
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
      return {
        sections: [{
          title: 'Validation',
          rows: [
            { label: 'Errors', value: errors.length },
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
