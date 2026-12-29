import type { I18nKeyRow, I18nMissingAnswer, I18nMissingRow, I18nQuery, I18nSnapshot, I18nUse } from '../shared/types';
import { isArray, isFunction, isString } from '../hook/natives';
import { v2Roots, type PluginKit } from './kit';

export const MAX_MISSING = 200;
export const MAX_MORE = 1000;
export const MAX_KEYS = 5000;
export const MAX_VALUE = 120;
const MAX_USES = 200;

const list = (value: unknown): string[] => (isArray(value) ? value.map(String) : isString(value) ? [value] : []);
/** Without the i18next locale that shows the keys */
const locales = (value: unknown): string[] => list(value).filter((lng) => lng !== 'cimode');
const cut = (value: unknown): string => {
  const text = isString(value) ? value : String(value);
  return text.length > MAX_VALUE ? `${text.slice(0, MAX_VALUE - 1)}…` : text;
};
const shown = (value: unknown): string => (value === undefined || value === null ? 'not set' : cut(isArray(value) ? value.join(', ') : typeof value === 'object' ? JSON.stringify(value) : value));

/** Every key in store.data, nested objects flattened with the key separator; values stay raw until listed */
function catalog(data: Record<string, any>, separator: string): Map<string, { key: string; ns: string; values: Record<string, unknown> }> {
  const rows = new Map<string, { key: string; ns: string; values: Record<string, unknown> }>();
  for (const lng of Object.keys(data)) {
    if (lng === 'cimode') continue;
    for (const ns of Object.keys(data[lng] ?? {})) {
      const add = (node: Record<string, unknown>, prefix: string) => {
        for (const name of Object.keys(node)) {
          const value = node[name];
          const key = prefix + name;
          if (separator && value && typeof value === 'object' && !isArray(value)) {
            add(value as Record<string, unknown>, key + separator);
            continue;
          }
          const id = `${ns}\u0000${key}`;
          let row = rows.get(id);
          if (!row) rows.set(id, (row = { key, ns, values: {} }));
          row.values[lng] = value;
        }
      };
      if (data[lng][ns] && typeof data[lng][ns] === 'object') add(data[lng][ns], '');
    }
  }
  return rows;
}

/** The keys a t value names: "[title,placeholder]key;other" */
const namedKeys = (value: string): Array<{ attr: string; key: string }> =>
  value.split(';').map((part) => /^\s*(?:\[([^\]]*)\])?\s*(.*?)\s*$/.exec(part)!).map((m) => ({ attr: m[1] ?? '', key: m[2] }));

/** The namespace a key names before the separator, else the given one, and the key without it */
const split = (key: string, options: any, ns: string): [ns: string, key: string] => {
  const separator = options?.nsSeparator ?? ':';
  const at = separator ? key.indexOf(separator) : -1;
  return at > 0 ? [key.slice(0, at), key.slice(at + separator.length)] : [ns, key];
};
const defaultNsOf = (options: any): string => list(options?.defaultNS)[0] ?? 'translation';

/** One recording per page; the rows outlive Stop until Clear */
let wrapped: { service: any } | null = null;
const rows = new Map<string, I18nMissingRow>();
const more = new Set<string>();

function note(i18next: any, key: unknown, options: any): void {
  if (!isString(key)) return;
  const [ns, bare] = split(key, i18next.options, String(options?.ns ?? defaultNsOf(i18next.options)));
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

/** The wrapper carries what it replaced, so a script from a newer build unwraps one that an older build left behind */
function unwrap(service: any): void {
  const was = service?.tr?.__auWrapped as { own: boolean; original: unknown } | undefined;
  if (!was) return;
  if (was.own) service.tr = was.original;
  else delete service.tr;
}

/** Wraps this service's tr while recording; null stops and leaves tr exactly as it was. clear also drops the rows */
export function recordI18n(service: any, clear = false): void {
  if (wrapped) unwrap(wrapped.service);
  wrapped = null;
  if (clear) {
    rows.clear();
    more.clear();
  }
  if (!service) return;
  unwrap(service);
  const original = service.tr;
  const own = Object.hasOwn(service, 'tr');
  wrapped = { service };
  service.tr = Object.assign(function (this: any, key: unknown, options?: unknown) {
    const result = original.call(this, key, options);
    try {
      note(service.i18next, key, options);
    } catch {}
    return result;
  }, { __auWrapped: { own, original } });
}

export const missingAnswer = (): I18nMissingAnswer => ({ recording: !!wrapped, rows: [...rows.values()].map((row) => ({ ...row })), more: more.size, moreCapped: more.size >= MAX_MORE });

export function i18nTools({ appRecords, elementLabel, i18nService, v1Instance, v1Records, viewsOf, walkRendered }: Pick<PluginKit, 'appRecords' | 'elementLabel' | 'i18nService' | 'v1Instance' | 'v1Records' | 'viewsOf' | 'walkRendered'>) {
  const find = () => i18nService(appRecords());
  let used: WeakRef<Element>[] = [];

  /** Aurelia 1: the texts aurelia-i18n adds for its relative times, asked from its own RelativeTime with a stand-in for the store, so nothing on the page changes */
  function libraryTexts(locales: string[]): Record<string, Record<string, unknown>> {
    const texts: Record<string, Record<string, unknown>> = {};
    for (const { container } of v1Records(appRecords())) {
      const relative = v1Instance(container, (value) => isFunction(value.addTranslationResource));
      for (const locale of locales) {
        try {
          relative?.setup.call({
            service: { i18next: { options: {} }, getLocale: () => locale },
            addTranslationResource: (lng: string, bundle: object) => (texts[lng] = { ...texts[lng], ...bundle }),
          });
        } catch {}
      }
    }
    return texts;
  }

  function snapshot(query: I18nQuery = {}): I18nSnapshot | null {
    const service = find();
    if (!service) return null;
    const i18next = service.i18next ?? {};
    const options = i18next.options ?? {};
    const data = i18next.store?.data ?? {};
    const locale = String(service.getLocale());
    const loaded = locales(Object.keys(data));
    const supported = locales(options.supportedLngs);
    const chain = list(i18next.languages);
    const rows = catalog(data, options.keySeparator === false ? '' : String(options.keySeparator ?? '.'));
    const defaultNs = defaultNsOf(options);
    const own = libraryTexts(loaded);
    // keys the page asks for that no locale has get a row with no values
    translated(service, (_el, values, expression) => {
      if (expression) return;
      for (const value of values) {
        if (!isString(value)) continue;
        for (const { key } of namedKeys(value)) {
          const [ns, bare] = split(key, options, defaultNs);
          const id = `${ns}\u0000${bare}`;
          if (bare && !rows.has(id)) rows.set(id, { key: bare, ns, values: {} });
        }
      }
    });
    const namespaces = new Set(list(options.ns));
    const filter = query.filter?.trim() ?? '';
    const pattern = new RegExp(query.regex ? filter : filter.replace(/[^\w\s]/g, '\\$&'), 'im');
    const keys: I18nKeyRow[] = [];
    let matched = 0;
    let untranslated = 0;
    let missing = 0;
    let library = 0;
    for (const row of rows.values()) {
      const locales = Object.keys(row.values);
      if (locales.length && row.ns === defaultNs && locales.every((lng) => row.values[lng] === own[lng]?.[row.key])) {
        library++;
        if (query.app) continue;
      }
      namespaces.add(row.ns);
      const nowhere = !locales.length;
      const lacks = !nowhere && !(locale in row.values);
      if (lacks) untranslated++;
      if (nowhere) missing++;
      if (!pattern.test(row.key) || (query.ns && row.ns !== query.ns) || (query.untranslated && !lacks)) continue;
      if (++matched > MAX_KEYS) continue;
      const values: Record<string, string> = {};
      for (const lng of locales) values[lng] = cut(row.values[lng]);
      keys.push({ key: row.key, ns: row.ns, values });
    }
    const config: Array<[string, unknown]> = [
      ['Language', locale],
      ['Resolved chain', chain.length ? chain.join(' → ') : undefined],
      ['Fallback', options.fallbackLng],
      ['Supported locales', supported.length ? supported : undefined],
      ['Namespaces', options.ns],
      ['Default namespace', options.defaultNS],
      ['Key separator', options.keySeparator],
      ['Namespace separator', options.nsSeparator],
      ['Save missing', options.saveMissing],
      ['Skip missing keys', service.options?.skipTranslationOnMissingKey ?? options.skipTranslationOnMissingKey],
      ['Loaded', loaded.map((lng) => `${lng}: ${Object.keys(data[lng] ?? {}).join(', ')}`).join('; ') || undefined],
    ];
    return {
      locale,
      locales: supported.length ? supported : loaded,
      loaded,
      chain,
      namespaces: [...namespaces],
      keys,
      total: query.app ? rows.size - library : rows.size,
      matched,
      untranslated,
      missing,
      library,
      config: config.map(([label, value]) => ({ label, value: shown(value) })),
    };
  }

  /** Aurelia 2: TranslationBinding-shaped bindings (a literal key, or an expression's own string values); Aurelia 1: the t and i18n attributes left in the DOM */
  function translated(service: any, visit: (el: Element, values: unknown[], expression: boolean) => void): void {
    const records = appRecords();
    const seen = new Set<object>();
    for (const { controller } of walkRendered(v2Roots(records))) {
      for (const owner of [controller, ...viewsOf(controller)]) {
        if (seen.has(owner)) continue;
        seen.add(owner);
        for (const binding of owner.bindings ?? []) {
          if (!binding?.i18n || binding.isBound === false || binding.target?.nodeType !== 1 || !binding.ast) continue;
          const ast = binding.ast;
          const literal = (ast.$kind === 'Custom' || ast.$kind === 'PrimitiveLiteral') && isString(ast.value);
          // the evaluated key's field name is mangled in production builds, so an expression offers every own value
          visit(binding.target, literal ? [ast.value] : Object.values(binding), !literal);
        }
      }
    }
    if (!records.some((record) => record.version === 1)) return;
    const configured = list(service.i18next?.options?.attributes);
    const attributes = configured.length ? configured : ['t', 'i18n'];
    for (const el of document.querySelectorAll(attributes.map((attr) => `[${CSS.escape(attr)}]`).join(','))) visit(el, attributes.map((attr) => el.getAttribute(attr)), false);
  }

  function uses(key: string, ns: string): I18nUse[] {
    used = [];
    const labels: string[] = [];
    const service = find();
    if (!service) return [];
    const options = service.i18next?.options ?? {};
    const defaultNs = defaultNsOf(options);
    translated(service, (el, values, expression) => {
      const attrs = new Set<string>();
      let hit = false;
      for (const value of values) {
        if (!isString(value)) continue;
        for (const named of namedKeys(value)) {
          const [at, bare] = split(named.key, options, defaultNs);
          if (at === ns && bare === key) {
            hit = true;
            if (named.attr) attrs.add(named.attr);
          }
        }
      }
      if (!hit || used.length >= MAX_USES) return;
      used.push(new WeakRef(el));
      labels.push(`${elementLabel(el)}${attrs.size ? ` [${[...attrs].join(',')}]` : ''}${expression ? ' (expression)' : ''}`);
    });
    return labels.map((label, n) => ({ n, label }));
  }

  const relocale = (locale?: unknown): boolean => {
    const service = find();
    if (!service) return false;
    void Promise.resolve(service.setLocale(locale === undefined ? service.getLocale() : String(locale))).catch(() => {});
    return true;
  };
  return {
    i18nSnapshot: snapshot,
    i18nUses: uses,
    i18nElement: (n: number): Element | null => used[n]?.deref() ?? null,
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
