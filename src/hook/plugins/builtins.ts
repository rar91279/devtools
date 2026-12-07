import type { AppRecord } from '../apps';
import type { PluginRegistration } from '../plugins';
import { findResolver, registeredInstance } from '../di';
import { isV1DialogService, isV1I18n, isV1Validator, v1Instance, v1Records } from '../v1';
import { i18nPlugin } from './i18n';
import { dialogPlugin } from './dialog';
import { validationPlugin } from './validation';

export function builtInPlugins(records: AppRecord[]): PluginRegistration[] {
  const v2 = records.filter((record) => record.version === 2).map((record) => record.aurelia?.container).filter(Boolean);
  const v1 = v1Records(records).map((record) => record.container).filter(Boolean);
  const instance = (name: string) => v2.map((container) => registeredInstance(container, name)).find(Boolean);
  const v1Find = (test: (value: any) => boolean) => v1.map((container) => v1Instance(container, test)).find(Boolean);
  const v2Dialog = instance('IDialogService');
  const v2DialogRegistered = v2.some((container) => findResolver(container, 'IDialogService'));
  return [
    i18nPlugin(instance('I18N') ?? v1Find(isV1I18n)),
    v2Dialog || v2DialogRegistered ? dialogPlugin(v2Dialog, v2DialogRegistered) : dialogPlugin(v1Find(isV1DialogService), false, 1),
    v2.some((container) => findResolver(container, 'IValidator')) || v1Find(isV1Validator) ? validationPlugin() : null,
  ].filter((plugin) => plugin !== null);
}
