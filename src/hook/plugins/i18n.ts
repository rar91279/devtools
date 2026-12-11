import type { PluginRegistration } from '../plugins';

const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : typeof value === 'string' ? [value] : []);

const MAX_MISSING = 200;
const MAX_MORE = 1000;

interface Watch { service: any; own: boolean; original: unknown; missing: Map<string, string[]>; more: Set<string> }
let watch: Watch | null = null;

function record(i18next: any, key: unknown, options: any): void {
  if (typeof key !== 'string' || i18next.exists(key, options)) return;
  const separator = i18next.options?.nsSeparator ?? ':';
  const at = separator ? key.indexOf(separator) : -1;
  const ns = at > 0 ? key.slice(0, at) : String(options?.ns ?? i18next.options?.defaultNS ?? 'translation');
  const row = [at > 0 ? key.slice(at + separator.length) : key, ns, String(options?.lng ?? i18next.language)];
  const id = JSON.stringify(row);
  if (watch!.missing.has(id)) return;
  if (watch!.missing.size < MAX_MISSING) watch!.missing.set(id, row);
  else if (watch!.more.size < MAX_MORE) watch!.more.add(id);
}

function startWatch(service: any): void {
  const original = service.tr;
  watch = { service, own: Object.hasOwn(service, 'tr'), original, missing: new Map(), more: new Set() };
  service.tr = function (this: any, key: unknown, options?: unknown) {
    const result = original.call(this, key, options);
    try {
      record(service.i18next, key, options);
    } catch {}
    return result;
  };
}

export function restoreI18nWatch(): void {
  if (!watch) return;
  if (watch.own) watch.service.tr = watch.original;
  else delete watch.service.tr;
  watch = null;
}

function missingSections(service: any) {
  if (watch?.service !== service) return [];
  if (!watch.missing.size) return [{ title: 'Missing keys', rows: [{ label: 'No missing keys yet', value: '' }] }];
  const table = { title: 'Missing keys', table: { columns: ['Key', 'Namespace', 'Locale'], rows: [...watch.missing.values()] } };
  const more = watch.more.size < MAX_MORE ? `and ${watch.more.size} more` : `and at least ${MAX_MORE} more`;
  return watch.more.size ? [table, { title: '', rows: [{ label: more, value: '' }] }] : [table];
}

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
        }, ...missingSections(i18n)],
        actions: [{ id: 'locale', label: 'Change locale', choices: available, value: current }, { id: 'watch', label: watch?.service === i18n ? 'Stop watching' : 'Watch missing keys' }],
      };
    },
    onAction: (actionId, value) => {
      if (actionId === 'watch') {
        const mine = watch?.service === i18n;
        restoreI18nWatch();
        if (!mine) startWatch(i18n);
        return;
      }
      if (!value) throw new Error('Pick a locale');
      void i18n.setLocale(value);
    },
  };
}
