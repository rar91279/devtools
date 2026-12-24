import type { AppRecord } from '../apps';
import type { PluginRegistration } from '../plugins';
import { registeredInstance } from '../di';
import { isV1I18n, v1Instance, v1Records } from '../v1';
import { isFunction } from '../natives';

/** The app's existing i18n service on either version; never creates one */
export function i18nService(records: AppRecord[]): any {
  for (const record of records) {
    const service = record.version === 2 && record.aurelia?.container ? registeredInstance(record.aurelia.container, 'I18N') : undefined;
    if (service) return service;
  }
  return v1Records(records).map((record) => record.container && v1Instance(record.container, isV1I18n)).find(Boolean);
}

/** Detection only: the i18n tab's page code is in the on-demand build/hook-plugins.js */
export function i18nPlugin(i18n: any): PluginRegistration | null {
  if (!i18n || !isFunction(i18n.getLocale) || !isFunction(i18n.setLocale) || !i18n.i18next) return null;
  return { id: 'au:i18n', label: 'i18n', api: 2, order: 100 };
}
