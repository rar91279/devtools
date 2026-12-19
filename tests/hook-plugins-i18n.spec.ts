import { describe, it, expect, mock, afterEach } from 'bun:test';
import { i18nTools, recordI18n, missingAnswer, MAX_MISSING, MAX_MORE } from '@/hook-plugins/i18n';
import { installPlugins } from '@/hook-plugins/index';
import type { AppRecord } from '@/hook/apps';

const RESOURCES: Record<string, Record<string, string>> = { en: { hello: 'Hello', onlyEn: 'Only English' }, de: { hello: 'Hallo' } };

class Service {
  locale = 'de';
  getLocale() { return this.locale; }
  setLocale = mock(async (next: string) => { this.locale = next; });
  i18next = {
    language: 'de',
    languages: ['de', 'en'],
    options: { supportedLngs: ['en', 'de', 'cimode'], fallbackLng: ['en'], ns: ['translation'], defaultNS: 'translation' },
    store: { data: RESOURCES },
    getResource: (lng: string, _ns: string, key: string) => RESOURCES[lng]?.[key],
    exists: (key: string, options?: any) => [options?.lng ?? this.i18next.language, 'en'].some((l) => key in (RESOURCES[l] ?? {})),
  };
  tr(key: string) { return RESOURCES[this.i18next.language]?.[key] ?? RESOURCES.en[key] ?? key; }
}

const v2Record = (service: object): AppRecord => ({
  version: 2,
  aurelia: { container: { resolvers: new Map<object, object>([[{ friendlyName: 'IContainer' }, { $isResolver: true }], [{ friendlyName: 'I18N' }, { $isResolver: true, _state: service }]]) } },
} as any);

afterEach(() => recordI18n(null, true));

describe('i18n Missing recording', () => {
  it('records missing and fell-back keys once with a count, and keeps the translation', () => {
    const i18n = new Service();
    recordI18n(i18n);
    expect(i18n.tr('hello')).toBe('Hallo');
    expect(i18n.tr('onlyEn')).toBe('Only English');
    i18n.tr('onlyEn');
    expect(i18n.tr('gone')).toBe('gone');
    i18n.tr('shop:cart');
    expect(missingAnswer()).toEqual({
      recording: true,
      rows: [
        { key: 'onlyEn', ns: 'translation', locale: 'de', kind: 'fell back to en', count: 2 },
        { key: 'gone', ns: 'translation', locale: 'de', kind: 'missing', count: 1 },
        { key: 'cart', ns: 'shop', locale: 'de', kind: 'missing', count: 1 },
      ],
      more: 0,
      moreCapped: false,
    });
  });

  it('keeps no own tr when it never recorded or after Stop, and the exact own tr it had', () => {
    const i18n = new Service();
    recordI18n(i18n);
    expect(Object.hasOwn(i18n, 'tr')).toBe(true);
    recordI18n(null);
    expect(Object.hasOwn(i18n, 'tr')).toBe(false);
    const own = function tr() { return 'own'; };
    const withOwn: any = new Service();
    withOwn.tr = own;
    recordI18n(withOwn);
    expect(withOwn.tr === own).toBe(false);
    recordI18n(null);
    expect(withOwn.tr === own).toBe(true);
  });

  it('keeps 200 rows, then counts up to 1000 more', () => {
    const i18n = new Service();
    recordI18n(i18n);
    for (let i = 0; i < MAX_MISSING + 5; i++) i18n.tr(`missing${i}`);
    i18n.tr(`missing${MAX_MISSING + 4}`);
    expect(missingAnswer().rows.length).toBe(MAX_MISSING);
    expect(missingAnswer().more).toBe(5);
    for (let i = 0; i < 1500; i++) i18n.tr(`x${i}`);
    expect(missingAnswer()).toMatchObject({ more: MAX_MORE, moreCapped: true });
  });

  it('moves recording to another app and restores the first', () => {
    const a = new Service();
    const b = new Service();
    recordI18n(a);
    recordI18n(b);
    expect(Object.hasOwn(a, 'tr')).toBe(false);
    a.tr('gone');
    expect(missingAnswer().rows).toEqual([]);
    b.tr('gone');
    expect(missingAnswer().rows.length).toBe(1);
  });

  it('keeps the rows after Stop until Clear', () => {
    const i18n = new Service();
    recordI18n(i18n);
    i18n.tr('gone');
    recordI18n(null);
    expect(missingAnswer()).toMatchObject({ recording: false, rows: [{ key: 'gone' }] });
    recordI18n(null, true);
    expect(missingAnswer().rows).toEqual([]);
  });
});

describe('i18n hook methods', () => {
  it('reads the locale and locales, re-translates with the current locale and sets a locale', () => {
    const i18n = new Service();
    const tools = i18nTools(() => [v2Record(i18n)]);
    expect(tools.i18nSnapshot()).toEqual({ locale: 'de', locales: ['en', 'de'] });
    expect(tools.i18nRetranslate()).toBe(true);
    expect(i18n.setLocale).toHaveBeenLastCalledWith('de');
    expect(tools.i18nSetLocale('en')).toBe(true);
    expect(i18n.setLocale).toHaveBeenLastCalledWith('en');
    expect(tools.i18nRecord(true)).toMatchObject({ recording: true });
    expect(Object.hasOwn(i18n, 'tr')).toBe(true);
    expect(tools.i18nRecord(false)).toMatchObject({ recording: false });
    expect(Object.hasOwn(i18n, 'tr')).toBe(false);
  });

  it('answers null and false without an i18n service', () => {
    const tools = i18nTools(() => []);
    expect(tools.i18nSnapshot()).toBeNull();
    expect(tools.i18nRetranslate()).toBe(false);
    expect(tools.i18nRecord(true)).toMatchObject({ recording: false });
  });
});

describe('on-demand script install', () => {
  const pageWith = (hook: any) => {
    const listeners: Array<(event: any) => void> = [];
    const win: any = { __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hook };
    hook.pluginKit = () => ({ appRecords: () => [v2Record(win.service)], listen: (_t: unknown, _type: string, fn: any) => listeners.push(fn) });
    return { win, listeners };
  };

  it('installs once per build: a second evaluation keeps the recording and wraps tr once', () => {
    const { win, listeners } = pageWith({});
    win.service = new Service();
    installPlugins(win);
    const first = win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.i18nRecord;
    expect(win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.__au_plugins__).toBe(__HOOK_BUILD__);
    first(true);
    const wrapped = win.service.tr;
    installPlugins(win);
    expect(win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.i18nRecord === first).toBe(true);
    expect(win.service.tr === wrapped).toBe(true);
    expect(listeners.length).toBe(1);
  });

  it('restores tr when DevTools closes', () => {
    const { win, listeners } = pageWith({});
    win.service = new Service();
    installPlugins(win);
    win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.i18nRecord(true);
    listeners[0]({ source: win, data: { source: 'aurelia-devtools-content', type: 'other' } });
    expect(Object.hasOwn(win.service, 'tr')).toBe(true);
    listeners[0]({ source: win, data: { source: 'aurelia-devtools-content', type: 'devtools-closed' } });
    expect(Object.hasOwn(win.service, 'tr')).toBe(false);
  });

  it('does nothing without the hook', () => {
    const win: any = {};
    installPlugins(win);
    expect(win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__).toBeUndefined();
  });
});
