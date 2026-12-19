import type { AppRecord } from '../hook/apps';
import { i18nService } from '../hook/plugins/i18n';
import type { I18nLocales, I18nMissingAnswer, I18nMissingRow } from '../shared/types';

export const MAX_MISSING = 200;
export const MAX_MORE = 1000;

const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : typeof value === 'string' ? [value] : []);

/** One recording per page; the rows outlive Stop until Clear */
let wrapped: { service: any; own: boolean; original: unknown } | null = null;
const rows = new Map<string, I18nMissingRow>();
const more = new Set<string>();

function note(i18next: any, key: unknown, options: any): void {
  if (typeof key !== 'string') return;
  const separator = i18next.options?.nsSeparator ?? ':';
  const at = separator ? key.indexOf(separator) : -1;
  const ns = at > 0 ? key.slice(0, at) : String(options?.ns ?? i18next.options?.defaultNS ?? 'translation');
  const bare = at > 0 ? key.slice(at + separator.length) : key;
  const locale = String(options?.lng ?? i18next.language);
  let kind = 'missing';
  if (i18next.exists(key, options)) {
    if (i18next.getResource(locale, ns, bare) !== undefined) return;
    const chain: string[] = i18next.services?.languageUtils?.toResolveHierarchy?.(locale) ?? i18next.languages ?? [];
    // shortcut: plural and context keys (items_one) are not found by their base key, so they are never recorded as fallen back
    const by = chain.find((lng) => lng !== locale && i18next.getResource(lng, ns, bare) !== undefined);
    if (!by) return;
    kind = `fell back to ${by}`;
  }
  const id = JSON.stringify([bare, ns, locale]);
  const row = rows.get(id);
  if (row) row.count++;
  else if (rows.size < MAX_MISSING) rows.set(id, { key: bare, ns, locale, kind, count: 1 });
  else if (more.size < MAX_MORE) more.add(id);
}

/** Wraps this service's tr while recording; null stops and leaves tr exactly as it was. clear also drops the rows */
export function recordI18n(service: any, clear = false): void {
  if (wrapped) {
    if (wrapped.own) wrapped.service.tr = wrapped.original;
    else delete wrapped.service.tr;
    wrapped = null;
  }
  if (clear) {
    rows.clear();
    more.clear();
  }
  if (!service) return;
  const original = service.tr;
  wrapped = { service, own: Object.hasOwn(service, 'tr'), original };
  service.tr = function (this: any, key: unknown, options?: unknown) {
    const result = original.call(this, key, options);
    try {
      note(service.i18next, key, options);
    } catch {}
    return result;
  };
}

export const missingAnswer = (): I18nMissingAnswer => ({ recording: !!wrapped, rows: [...rows.values()].map((row) => ({ ...row })), more: more.size, moreCapped: more.size >= MAX_MORE });

export function i18nTools(appRecords: () => AppRecord[]) {
  const find = () => i18nService(appRecords());
  const relocale = (locale?: unknown): boolean => {
    const service = find();
    if (!service) return false;
    void Promise.resolve(service.setLocale(locale === undefined ? service.getLocale() : String(locale))).catch(() => {});
    return true;
  };
  return {
    i18nSnapshot: (): I18nLocales | null => {
      const service = find();
      if (!service) return null;
      const supported = list(service.i18next?.options?.supportedLngs).filter((lng) => lng !== 'cimode');
      return { locale: String(service.getLocale()), locales: supported.length ? supported : Object.keys(service.i18next?.store?.data ?? {}) };
    },
    i18nRecord: (on: boolean): I18nMissingAnswer => {
      recordI18n(on ? find() : null);
      return missingAnswer();
    },
    i18nMissing: missingAnswer,
    i18nClear: (): I18nMissingAnswer => {
      recordI18n(wrapped?.service, true);
      return missingAnswer();
    },
    i18nRetranslate: () => relocale(),
    i18nSetLocale: (locale: string) => relocale(locale),
  };
}
