import { describe, it, expect, mock, afterEach } from 'bun:test';
import { i18nTools, recordI18n, missingAnswer, MAX_MISSING, MAX_MORE, MAX_KEYS, MAX_VALUE } from '@/hook-plugins/i18n';
import { installPlugins } from '@/hook-plugins/index';
import type { AppRecord } from '@/hook/apps';
import { importFresh } from './helpers';
import { KIT_HELPERS } from './plugin-kit';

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

  it('leaves the original tr when a newer build records over a recording an older build left behind', async () => {
    const older = await importFresh<typeof import('@/hook-plugins/i18n')>('@/hook-plugins/i18n');
    const i18n = new Service();
    older.recordI18n(i18n);
    recordI18n(i18n);
    older.recordI18n(null);
    recordI18n(null);
    expect(Object.hasOwn(i18n, 'tr')).toBe(false);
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
    const tools = i18nTools({ ...KIT_HELPERS, appRecords: () => [v2Record(i18n)] });
    expect(tools.i18nSnapshot()).toMatchObject({ locale: 'de', locales: ['en', 'de'] });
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
    const tools = i18nTools({ ...KIT_HELPERS, appRecords: () => [] });
    expect(tools.i18nSnapshot()).toBeNull();
    expect(tools.i18nRetranslate()).toBe(false);
    expect(tools.i18nRecord(true)).toMatchObject({ recording: false });
  });
});

describe('i18n catalog', () => {
  const CATALOG = {
    en: { translation: { forms: { title: 'Forms', name: 'Name', subtitle: 'Fill it in', long: 'x'.repeat(300) } } },
    de: { translation: { forms: { title: 'Formulare', name: 'Name', long: 'y' } } },
  };
  const catalogService = (locale = 'de', data: any = CATALOG) => ({
    getLocale: () => locale,
    setLocale: async () => {},
    options: { skipTranslationOnMissingKey: true },
    i18next: { language: locale, languages: [locale, 'en'], options: { supportedLngs: ['en', 'de'], fallbackLng: ['en'], defaultNS: 'translation', keySeparator: '.', nsSeparator: ':', saveMissing: false }, store: { data } },
  });
  const tools = (service: object) => i18nTools({ ...KIT_HELPERS, appRecords: () => [v2Record(service)] });

  it('lists one row per key with a value per locale, cut at 120 characters, and counts what the active locale lacks', () => {
    const snapshot = tools(catalogService()).i18nSnapshot()!;
    expect(snapshot).toMatchObject({ locale: 'de', loaded: ['en', 'de'], chain: ['de', 'en'], namespaces: ['translation'], total: 4, matched: 4, untranslated: 1 });
    expect(snapshot.keys.map((row) => row.key)).toEqual(['forms.title', 'forms.name', 'forms.subtitle', 'forms.long']);
    expect(snapshot.keys[2]).toEqual({ key: 'forms.subtitle', ns: 'translation', values: { en: 'Fill it in' } });
    expect(snapshot.keys[3].values.en.length).toBe(MAX_VALUE);
  });

  it('filters by key text, namespace and untranslated in the active locale', () => {
    const tool = tools(catalogService());
    expect(tool.i18nSnapshot({ filter: 'NAME' })!).toMatchObject({ matched: 1, total: 4, keys: [{ key: 'forms.name' }] });
    expect(tool.i18nSnapshot({ untranslated: true })!.keys.map((row) => row.key)).toEqual(['forms.subtitle']);
    const keys = (filter: string, regex?: boolean) => tool.i18nSnapshot({ filter, regex })!.keys.map((row) => row.key);
    expect([keys('S.SUB'), keys('s.*title$'), keys('^FORMS\\.sub', true)]).toEqual([['forms.subtitle'], [], ['forms.subtitle']]);
    expect(tool.i18nSnapshot({ ns: 'other' })!.matched).toBe(0);
  });

  describe('the keys aurelia-i18n brings on Aurelia 1', () => {
    const BUNDLES: Record<string, Record<string, string>> = { en: { now: 'now', day_ago: '{{count}} day ago' }, de: { now: 'jetzt', day_ago: 'vor {{count}} Tag' } };
    // as in aurelia-i18n 4: the base locale first, then the locale itself
    class RelativeTime {
      service = {};
      setup(this: any) {
        const key: string = this.service.getLocale();
        const base = key.split('-')[0];
        if (base !== key && BUNDLES[base]) this.addTranslationResource(base, BUNDLES[base]);
        if (BUNDLES[key]) this.addTranslationResource(key, BUNDLES[key]);
      }
      addTranslationResource() { throw new Error('writes to the page'); }
    }
    const v1Tools = (data: object, relative: object | null = new RelativeTime()) => {
      const container = { _resolvers: new Map([catalogService('en', data), relative].filter(Boolean).map((state) => [{}, { strategy: 0, state }])) };
      return i18nTools({ ...KIT_HELPERS, appRecords: () => [{ version: 1, aurelia: { root: { behavior: {}, controllers: [] } }, container } as any] });
    };
    const APP = { title: 'Title', hint: 'Hint' };

    it('are left out for the tab and counted, and stay in an answer that asks for every key', () => {
      const tool = v1Tools({ en: { translation: { ...APP, ...BUNDLES.en } }, de: { translation: { title: 'Titel', ...BUNDLES.de } } });
      expect(tool.i18nSnapshot({ app: true })).toMatchObject({ total: 2, matched: 2, untranslated: 0, library: 2, keys: [{ key: 'title' }, { key: 'hint' }] });
      expect(tool.i18nSnapshot()).toMatchObject({ total: 4, matched: 4, library: 2 });
    });

    it('are the keys of the app when it defines or translates one', () => {
      const shown = (data: object) => v1Tools(data).i18nSnapshot({ app: true })!.keys.map((row) => row.key);
      expect(shown({ en: { translation: { ...BUNDLES.en, now: 'just now' } } })).toEqual(['now']);
      expect(shown({ en: { translation: BUNDLES.en }, fr: { translation: { now: 'maintenant' } } })).toEqual(['now']);
      expect(shown({ en: { translation: BUNDLES.en, app: { now: 'now' } } })).toEqual(['now']);
    });

    it('are none without RelativeTime on the page, and a RelativeTime that throws hides nothing', () => {
      const data = { en: { translation: { ...APP, ...BUNDLES.en } } };
      expect(v1Tools(data, null).i18nSnapshot({ app: true })).toMatchObject({ total: 4, library: 0 });
      expect(v1Tools(data, { addTranslationResource() {}, setup() { throw new Error('other version'); } }).i18nSnapshot({ app: true })).toMatchObject({ total: 4, library: 0 });
    });
  });

  it('adds a row with no values for a literal key the page uses that no locale has', () => {
    const service = catalogService();
    const input = document.createElement('input');
    const binding = (value: string) => ({ isBound: true, i18n: service, target: input, ast: { $kind: 'Custom', value } });
    const controller = { vmKind: 'customElement', bindings: [binding('[title]forms.nameHint'), binding('forms.title'), binding('shop:cart.total')] };
    const record = { version: 2, aurelia: { root: { controller }, container: v2Record(service).aurelia.container } } as any;
    const snapshot = i18nTools({ ...KIT_HELPERS, appRecords: () => [record] }).i18nSnapshot()!;
    expect(snapshot).toMatchObject({ total: 6, untranslated: 1, missing: 2 });
    expect(snapshot.keys.slice(4)).toEqual([{ key: 'forms.nameHint', ns: 'translation', values: {} }, { key: 'cart.total', ns: 'shop', values: {} }]);
    expect(snapshot.namespaces).toEqual(['translation', 'shop']);
  });

  it('lists the config with "not set" for an absent option', () => {
    const config = tools(catalogService()).i18nSnapshot()!.config;
    const value = (label: string) => config.find((row) => row.label === label)?.value;
    expect(value('Language')).toBe('de');
    expect(value('Resolved chain')).toBe('de → en');
    expect(value('Supported locales')).toBe('en, de');
    expect(value('Namespaces')).toBe('not set');
    expect(value('Skip missing keys')).toBe('true');
    expect(value('Loaded')).toBe('en: translation; de: translation');
  });

  it(`lists at most ${MAX_KEYS} keys and reads a ${MAX_KEYS}-key catalog in under 50 ms`, () => {
    const big: Record<string, string> = {};
    for (let i = 0; i < MAX_KEYS + 10; i++) big[`key${i}`] = `value ${i}`;
    const tool = tools(catalogService('en', { en: { translation: big }, de: { translation: {} } }));
    tool.i18nSnapshot();
    const start = performance.now();
    const snapshot = tool.i18nSnapshot()!;
    const ms = performance.now() - start;
    expect(snapshot.keys.length).toBe(MAX_KEYS);
    expect(snapshot.matched).toBe(MAX_KEYS + 10);
    if (process.env.HOOK_MEASURE) console.info(`i18nSnapshot of ${MAX_KEYS + 10} keys: ${ms.toFixed(1)} ms`);
    expect(ms).toBeLessThan(50);
  });
});

describe('i18n key uses', () => {
  const service = { getLocale: () => 'en', setLocale: async () => {}, i18next: { language: 'en', options: { defaultNS: 'translation', nsSeparator: ':', attributes: ['t', 'i18n'] }, store: { data: {} } }, tr: () => '' };
  const element = (html: string) => {
    document.body.innerHTML = html;
    return document.body.firstElementChild!;
  };

  it('lists v2 literal keys with their attribute, expressions whose key matches, and reveals the element', () => {
    const input = element('<input class="forms-name">');
    const span = document.createElement('span');
    const translation = (target: Element, ast: object, extra: object = {}) => ({ isBound: true, i18n: service, target, ast, ...extra });
    const controller = {
      vmKind: 'customElement',
      bindings: [
        translation(input, { $kind: 'Custom', value: '[title]forms.nameHint;forms.other' }),
        translation(span, { $kind: 'AccessScope', name: 'key' }, { V: 'forms.nameHint' }),
        translation(span, { $kind: 'Custom', value: 'forms.title' }),
        { target: input, ast: { $kind: 'Custom', value: 'forms.nameHint' } },
      ],
    };
    const root = { controller };
    const record = { version: 2, host: document.body, aurelia: { root, container: v2Record(service).aurelia.container } } as any;
    const tool = i18nTools({ ...KIT_HELPERS, appRecords: () => [record] });
    expect(tool.i18nUses('forms.nameHint', 'translation')).toEqual([
      { n: 0, label: 'input.forms-name [title]' },
      { n: 1, label: 'span (expression)' },
    ]);
    expect(tool.i18nElement(0) === input).toBe(true);
    expect(tool.i18nElement(5)).toBeNull();
  });

  it('lists v1 elements whose t or i18n attribute names the key', () => {
    const container = { _resolvers: new Map([['I18N', { strategy: 0, state: service }]]) };
    element('<div><p class="greeting" t="greeting"></p><b i18n="[title]greeting"></b><i t="other"></i></div>');
    const record = { version: 1, aurelia: { root: { behavior: {} }, container }, container, host: document.body } as any;
    const tool = i18nTools({ ...KIT_HELPERS, appRecords: () => [record] });
    expect(tool.i18nUses('greeting', 'translation').map((use) => use.label)).toEqual(['p.greeting', 'b [title]']);
  });
});

describe('on-demand script install', () => {
  const pageWith = (hook: any) => {
    const listeners: Array<(event: any) => void> = [];
    const win: any = { __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hook };
    hook.pluginKit = () => ({ ...KIT_HELPERS, appRecords: () => [v2Record(win.service)], listen: (_t: unknown, _type: string, fn: any) => listeners.push(fn) });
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
