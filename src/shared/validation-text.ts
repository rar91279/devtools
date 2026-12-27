import type { ValidationControllerRow } from './types';

export const NOT_VALIDATED = 'Not validated yet.';

/** What an empty list of errors means. A run without a rule that always applies leaves no result, so there it cannot be told from no run */
export function noErrorsText({ validated, rules, fields, objects }: ValidationControllerRow): string {
  if (validated) return 'No errors.';
  const checks = rules.length ? rules.some((rule) => !rule.when) : fields.some((field) => field.rules) || objects.some((object) => object.rules);
  return checks ? NOT_VALIDATED : 'No errors reported.';
}
