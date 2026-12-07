import type { PluginRegistration } from '../plugins';

const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : typeof value === 'string' ? [value] : []);

function locales(i18next: any): string[] {
  const supported = list(i18next?.options?.supportedLngs).filter((lng) => lng !== 'cimode');
  return supported.length ? supported : Object.keys(i18next?.store?.data ?? {});
}

export function i18nPlugin(i18n: any): PluginRegistration | null {
  if (!i18n || typeof i18n.getLocale !== 'function' || typeof i18n.setLocale !== 'function' || !i18n.i18next) return null;
  return {
    id: 'au:i18n',
    label: 'i18n',
    api: 2,
    order: 100,
    panel: () => {
      const current = String(i18n.getLocale());
      const available = locales(i18n.i18next);
      const options = i18n.i18next.options ?? {};
      return {
        sections: [{
          title: 'Locale',
          rows: [
            { label: 'Current locale', value: current },
            { label: 'Available locales', value: available.join(', ') },
            { label: 'Fallback', value: list(options.fallbackLng).join(', ') },
            { label: 'Namespaces', value: [...new Set(list(options.ns))].join(', ') },
          ],
        }],
        actions: [{ id: 'locale', label: 'Change locale', choices: available, value: current }],
      };
    },
    onAction: (_actionId, value) => {
      if (!value) throw new Error('Pick a locale');
      void i18n.setLocale(value);
    },
  };
}
