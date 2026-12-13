import { describe, it, expect, mock } from 'bun:test';
import { i18nPlugin, restoreI18nWatch } from '@/hook/plugins/i18n';
import { dialogPlugin } from '@/hook/plugins/dialog';
import { validationPlugin, findValidationController } from '@/hook/plugins/validation';
import { registeredInstance } from '@/hook/di';
import type { PluginContext } from '@/hook/plugins';
import type { AppRecord } from '@/hook/apps';
import { builtInPlugins } from '@/hook/plugins/builtins';
import { isV1DialogService, isV1I18n, isV1Validator } from '@/hook/v1';

function fakeI18n(locale = 'en') {
  return {
    locale,
    getLocale() { return this.locale; },
    setLocale: mock(function (this: any, next: string) { this.locale = next; return Promise.resolve(); }),
    i18next: { options: { supportedLngs: ['en', 'de', 'cimode'], fallbackLng: ['en'], ns: ['translation'] }, store: { data: { en: {}, de: {}, fr: {} } } },
  };
}

describe('i18n built-in', () => {
  it('shows locale rows and a Change locale action', () => {
    const plugin = i18nPlugin(fakeI18n())!;
    expect(plugin).toMatchObject({ id: 'au:i18n', label: 'i18n', api: 2 });
    expect(plugin.panel!()).toEqual({
      sections: [{
        title: 'Locale',
        rows: [
          { label: 'Current locale', value: 'en' },
          { label: 'Available locales', value: 'en, de' },
          { label: 'Fallback', value: 'en' },
          { label: 'Namespaces', value: 'translation' },
        ],
      }],
      actions: [{ id: 'locale', label: 'Change locale', choices: ['en', 'de'], value: 'en' }, { id: 'watch', label: 'Watch missing keys' }],
    });
  });

  it('falls back to the loaded resources for the locales', () => {
    const i18n = fakeI18n();
    (i18n.i18next.options as any).supportedLngs = false;
    expect(i18nPlugin(i18n)!.panel!()!.actions![0].choices).toEqual(['en', 'de', 'fr']);
  });

  it('lists a namespace once when i18next repeats it', () => {
    const i18n = fakeI18n();
    i18n.i18next.options.ns = ['translation', 'translation'];
    expect(i18nPlugin(i18n)!.panel!()!.sections![0].rows![3]).toEqual({ label: 'Namespaces', value: 'translation' });
  });

  it('changes the locale', () => {
    const i18n = fakeI18n();
    i18nPlugin(i18n)!.onAction!('locale', 'de', null);
    expect(i18n.setLocale).toHaveBeenCalledWith('de');
    expect(() => i18nPlugin(i18n)!.onAction!('locale', undefined, null)).toThrow('Pick a locale');
  });

  it('is skipped when the service does not have the expected shape', () => {
    expect(i18nPlugin(undefined)).toBeNull();
    expect(i18nPlugin({ getLocale: () => 'en' })).toBeNull();
  });
});

describe('i18n missing keys watch', () => {
  const resources: Record<string, Record<string, string>> = { en: { hello: 'Hello', onlyEn: 'Only English' }, de: { hello: 'Hallo' } };
  class Service {
    locale = 'de';
    getLocale() { return this.locale; }
    setLocale() { return Promise.resolve(); }
    i18next = {
      language: 'de',
      options: { fallbackLng: ['en'], ns: ['translation'], defaultNS: 'translation' },
      store: { data: {} },
      exists: (key: string, options?: any) => {
        const lng = options?.lng ?? this.i18next.language;
        return [lng, 'en'].some((l) => key in (resources[l] ?? {}));
      },
    };
    tr(key: string) { return resources[this.i18next.language]?.[key] ?? resources.en[key] ?? key; }
  }
  const missingSection = (i18n: any) => i18nPlugin(i18n)!.panel!()!.sections!.find((section) => section.title === 'Missing keys');
  const watchAction = (i18n: any) => i18nPlugin(i18n)!.panel!()!.actions!.find((action) => action.id === 'watch');

  it('offers Watch missing keys, then Stop watching while it runs', () => {
    const i18n = new Service();
    expect(watchAction(i18n)).toEqual({ id: 'watch', label: 'Watch missing keys' });
    expect(missingSection(i18n)).toBeUndefined();
    i18nPlugin(i18n)!.onAction!('watch', undefined, null);
    expect(watchAction(i18n)).toEqual({ id: 'watch', label: 'Stop watching' });
    expect(missingSection(i18n)).toEqual({ title: 'Missing keys', rows: [{ label: 'No missing keys yet', value: '' }] });
    i18nPlugin(i18n)!.onAction!('watch', undefined, null);
    expect(watchAction(i18n)).toEqual({ id: 'watch', label: 'Watch missing keys' });
  });

  it('records a missing key once, ignores present and fallback-only keys, and keeps the translation', () => {
    const i18n = new Service();
    i18nPlugin(i18n)!.onAction!('watch', undefined, null);
    expect(i18n.tr('hello')).toBe('Hallo');
    expect(i18n.tr('onlyEn')).toBe('Only English');
    expect(i18n.tr('gone')).toBe('gone');
    i18n.tr('gone');
    i18n.tr('shop:cart');
    expect(missingSection(i18n)).toEqual({
      title: 'Missing keys',
      table: { columns: ['Key', 'Namespace', 'Locale'], rows: [['gone', 'translation', 'de'], ['cart', 'shop', 'de']] },
    });
    restoreI18nWatch();
  });

  it('keeps at most 200 keys and counts the rest', () => {
    const i18n = new Service();
    i18nPlugin(i18n)!.onAction!('watch', undefined, null);
    for (let i = 0; i < 205; i++) i18n.tr(`missing${i}`);
    i18n.tr('missing204');
    const sections = i18nPlugin(i18n)!.panel!()!.sections!;
    expect(missingSection(i18n)!.table!.rows.length).toBe(200);
    expect(sections.at(-1)).toEqual({ title: '', rows: [{ label: 'and 5 more', value: '' }] });
    restoreI18nWatch();
  });

  it('stops remembering keys past 1000 more so page memory stays bounded', () => {
    const i18n = new Service();
    i18nPlugin(i18n)!.onAction!('watch', undefined, null);
    for (let i = 0; i < 1500; i++) i18n.tr(`missing${i}`);
    expect(i18nPlugin(i18n)!.panel!()!.sections!.at(-1)).toEqual({ title: '', rows: [{ label: 'and at least 1000 more', value: '' }] });
    restoreI18nWatch();
  });

  it('keeps one watch per page and shows it only on the app it watches', () => {
    const a = new Service();
    const b = new Service();
    i18nPlugin(a)!.onAction!('watch', undefined, null);
    a.tr('gone');
    expect(watchAction(b)!.label).toBe('Watch missing keys');
    expect(missingSection(b)).toBeUndefined();
    i18nPlugin(b)!.onAction!('watch', undefined, null);
    expect(Object.hasOwn(a, 'tr')).toBe(false);
    expect(Object.hasOwn(b, 'tr')).toBe(true);
    expect(watchAction(a)!.label).toBe('Watch missing keys');
    expect(watchAction(b)!.label).toBe('Stop watching');
    restoreI18nWatch();
  });

  it('leaves the exact original tr on Stop and on restoreI18nWatch', () => {
    const i18n = new Service();
    i18nPlugin(i18n)!.onAction!('watch', undefined, null);
    expect(Object.hasOwn(i18n, 'tr')).toBe(true);
    i18nPlugin(i18n)!.onAction!('watch', undefined, null);
    expect(Object.hasOwn(i18n, 'tr')).toBe(false);

    const own = function tr() { return 'own'; };
    const withOwn: any = new Service();
    withOwn.tr = own;
    i18nPlugin(withOwn)!.onAction!('watch', undefined, null);
    expect(withOwn.tr === own).toBe(false);
    restoreI18nWatch();
    expect(withOwn.tr === own).toBe(true);
    expect(watchAction(withOwn)!.label).toBe('Watch missing keys');
  });
});

describe('dialog built-in', () => {
  it('lists open dialogs', () => {
    const service = {
      controllers: [
        { controller: { definition: { name: 'confirm-dialog' } }, settings: { options: { modal: true } } },
        { settings: { component: function EditUser() {}, options: { lock: false } } },
      ],
    };
    expect(dialogPlugin(service)!.panel!()).toEqual({
      sections: [{
        title: 'Open dialogs',
        table: { columns: ['Component', 'Modal', 'Lock', 'Order'], rows: [['confirm-dialog', true, '', 0], ['EditUser', '', false, 1]] },
      }],
      actions: [{ id: 'close', label: 'Close dialog', choices: ['0. confirm-dialog', '1. EditUser'], value: '1. EditUser' }],
    });
  });

  it('closes the picked dialog through its cancel', () => {
    const first = { cancel: mock(() => Promise.resolve()), settings: { component: function First() {} } };
    const second = { cancel: mock(() => Promise.resolve()), settings: { component: function Second() {} } };
    const plugin = dialogPlugin({ controllers: [first, second] })!;
    plugin.onAction!('close', '0. First', null);
    expect(first.cancel).toHaveBeenCalledTimes(1);
    expect(second.cancel).not.toHaveBeenCalled();
  });

  it('answers that a dialog closed meanwhile is already closed', () => {
    const controllers: any[] = [{ cancel: mock(() => Promise.resolve()), settings: { component: function Only() {} } }];
    const plugin = dialogPlugin({ controllers })!;
    controllers.length = 0;
    expect(() => plugin.onAction!('close', '0. Only', null)).toThrow('That dialog is already closed');
  });

  it('rethrows a page error from cancel unchanged', () => {
    const error = new Error('page broke');
    const plugin = dialogPlugin({ controllers: [{ cancel: () => { throw error; }, settings: { component: function Only() {} } }] })!;
    let thrown: unknown;
    try { plugin.onAction!('close', '0. Only', null); } catch (e) { thrown = e; }
    expect(thrown === error).toBe(true);
  });

  it('says when no dialog is open', () => {
    expect(dialogPlugin({ controllers: [] })!.panel!()).toEqual({
      sections: [{ title: 'Open dialogs', rows: [{ label: 'No open dialogs', value: '' }] }],
    });
  });

  it('says no dialog is open while the registered service is not created yet', () => {
    expect(dialogPlugin(undefined, true)!.panel!()).toEqual({
      sections: [{ title: 'Open dialogs', rows: [{ label: 'No open dialogs', value: '' }] }],
    });
  });

  it('is skipped without a controllers list', () => {
    expect(dialogPlugin({})).toBeNull();
    expect(dialogPlugin(undefined)).toBeNull();
  });
});

describe('validation built-in', () => {
  const controller = (results: unknown[] = []) => ({
    results,
    objects: new Map([[{}, undefined]]),
    addObject() {},
    validate: mock(() => Promise.resolve()),
  });
  const ctx = (viewModel: object): PluginContext => ({ componentId: 'aui-1', name: 'my-form', viewModel, host: null, version: 2 });

  it('finds the controller by shape among own properties', () => {
    const vc = controller();
    expect(findValidationController({ other: { results: [] }, vc })).toBe(vc);
    expect(findValidationController({ results: [] })).toBeUndefined();
  });

  it('shows the error count, one row per invalid result and the object count', () => {
    const vc = controller([
      { valid: false, propertyName: 'name', message: 'Name is required.' },
      { valid: true, propertyName: 'email' },
    ]);
    expect(validationPlugin().inspector!(ctx({ vc }))).toEqual({
      sections: [{
        title: 'Validation',
        rows: [
          { label: 'Errors', value: 1 },
          { label: 'name', value: 'Name is required.' },
          { label: 'Objects', value: 1 },
        ],
      }],
      actions: [{ id: 'validate', label: 'Validate now' }],
    });
  });

  it('returns null for a component without a controller', () => {
    expect(validationPlugin().inspector!(ctx({ name: 'x' }))).toBeNull();
  });

  it('validates now', () => {
    const vc = controller();
    validationPlugin().onAction!('validate', undefined, ctx({ vc }));
    expect(vc.validate).toHaveBeenCalled();
    expect(() => validationPlugin().onAction!('validate', undefined, ctx({}))).toThrow('No validation controller');
  });
});

describe('registeredInstance', () => {
  const iface = (friendlyName: string) => ({ friendlyName });
  const resolver = (state: unknown) => ({ $isResolver: true, _strategy: 0, _state: state });
  const container = (entries: Array<[unknown, unknown]>, parent: any = null) => {
    const map = new Map<unknown, unknown>([[iface('IContainer'), resolver(null)], ...entries.map(([k, v]) => [k, resolver(v)] as [unknown, unknown])]);
    return { parent, _r: map, get: mock(() => { throw new Error('get must not be called'); }) };
  };

  it('reads a resolved singleton without calling get', () => {
    const i18n = { locale: 'en' };
    const root = container([[iface('I18N'), i18n]]);
    expect(registeredInstance(container([], root), 'I18N')).toBe(i18n);
  });

  it('follows an alias to the registered instance', () => {
    class DialogService {}
    const service = new DialogService();
    const root = container([[iface('IDialogService'), DialogService], [DialogService, service]]);
    expect(registeredInstance(root, 'IDialogService')).toBe(service);
  });

  it('gives undefined for an unresolved singleton or a missing key', () => {
    class I18nService {}
    expect(registeredInstance(container([[iface('I18N'), I18nService]]), 'I18N')).toBeUndefined();
    expect(registeredInstance(container([]), 'I18N')).toBeUndefined();
  });
});

describe('Aurelia 1 built-ins', () => {
  const get = () => mock(() => { throw new Error('get must not be called'); });
  const v1Container = (instances: unknown[], parent: any = null) => ({
    parent,
    _resolvers: new Map(instances.map((state, i) => [`key${i}`, { strategy: 0, state }])),
    get: get(),
  });
  const v1Record = (container: any): AppRecord => ({ version: 1, aurelia: { root: { behavior: {} }, container }, container, host: null });
  const labels = (plugins: Array<{ label: string }>) => plugins.map((p) => p.label);
  const i18n = () => ({ getLocale: () => 'en', setLocale: () => Promise.resolve(), i18next: { options: {}, store: { data: { en: {}, de: {} } } } });
  const dialogService = (controllers: unknown[] = []) => ({ controllers, hasOpenDialog: controllers.length > 0, open() {} });
  const validator = () => ({ validateProperty() {}, validateObject() {} });

  it('offers i18n from an existing I18N instance without calling get', () => {
    const container = v1Container([{ other: true }, i18n()]);
    const plugins = builtInPlugins([v1Record(container)]);
    expect(labels(plugins)).toEqual(['i18n']);
    expect(plugins[0].panel!()!.sections![0].rows!.slice(0, 2)).toEqual([
      { label: 'Current locale', value: 'en' },
      { label: 'Available locales', value: 'en, de' },
    ]);
    expect(container.get).not.toHaveBeenCalled();
  });

  it('does not list Dialogs while no DialogService exists', () => {
    expect(labels(builtInPlugins([v1Record(v1Container([]))]))).toEqual([]);
  });

  it('lists an open dialog with the columns Component, Lock and Order', () => {
    class FixtureDialog {}
    const service = dialogService([{ settings: { lock: true, viewModel: FixtureDialog } }]);
    const plugins = builtInPlugins([v1Record(v1Container([service]))]);
    expect(labels(plugins)).toEqual(['Dialogs']);
    expect(plugins[0].panel!()).toEqual({
      sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'Lock', 'Order'], rows: [['FixtureDialog', true, 0]] } }],
      actions: [{ id: 'close', label: 'Close dialog', choices: ['0. FixtureDialog'], value: '0. FixtureDialog' }],
    });
  });

  it('closes a v1 dialog through its cancel', () => {
    const controller = { cancel: mock(() => Promise.resolve()), settings: { viewModel: 'components/edit-user' } };
    dialogPlugin(dialogService([controller]), false, 1)!.onAction!('close', '0. components/edit-user', null);
    expect(controller.cancel).toHaveBeenCalledTimes(1);
  });

  it('names a v1 dialog after its composed controller, else its module id', () => {
    const service = dialogService([
      { controller: { behavior: { elementName: 'fixture-dialog' } }, settings: { lock: false } },
      { settings: { viewModel: 'components/edit-user' } },
      { settings: {} },
    ]);
    expect(dialogPlugin(service, false, 1)!.panel!()!.sections![0].table!.rows).toEqual([
      ['fixture-dialog', false, 0],
      ['components/edit-user', '', 1],
      ['anonymous', '', 2],
    ]);
  });

  it('offers Validation when a Validator instance exists, and the section reads a v1 ValidationController', () => {
    const plugins = builtInPlugins([v1Record(v1Container([validator()]))]);
    expect(labels(plugins)).toEqual(['Validation']);
    const controller = { results: [{ valid: false, propertyName: 'name', message: 'Name is required.' }], objects: new Map([[{}, []]]), validate() {}, addObject() {} };
    const ctx: PluginContext = { componentId: 'aui-1', name: 'plugin-demo', viewModel: { controller }, host: null, version: 1 };
    expect(plugins[0].inspector!(ctx)!.sections![0].rows!.slice(0, 2)).toEqual([
      { label: 'Errors', value: 1 },
      { label: 'name', value: 'Name is required.' },
    ]);
  });

  it('finds the services in a parent container, all three together', () => {
    const root = v1Container([i18n(), dialogService(), validator()]);
    expect(labels(builtInPlugins([v1Record(v1Container([], root))]))).toEqual(['i18n', 'Dialogs', 'Validation']);
  });

  it('rejects objects that miss one member of the shape', () => {
    const { i18next: _i18next, ...noI18next } = i18n();
    const { open: _open, ...noOpen } = dialogService();
    const { validateObject: _validateObject, ...noValidateObject } = validator();
    expect(isV1I18n(noI18next)).toBe(false);
    expect(isV1DialogService(noOpen)).toBe(false);
    expect(isV1DialogService({ ...dialogService(), hasOpenDialog: undefined })).toBe(false);
    expect(isV1Validator(noValidateObject)).toBe(false);
    expect(labels(builtInPlugins([v1Record(v1Container([noI18next, noOpen, noValidateObject]))]))).toEqual([]);
  });

  it('keeps the Aurelia 2 built-ins', () => {
    const iface = (friendlyName: string) => ({ friendlyName });
    const resolver = (state: unknown) => ({ $isResolver: true, _strategy: 0, _state: state });
    const container = { parent: null, _r: new Map<unknown, unknown>([[iface('IContainer'), resolver(null)], [iface('I18N'), resolver(i18n())], [iface('IDialogService'), resolver(null)], [iface('IValidator'), resolver(null)]]), get: get() };
    const record: AppRecord = { version: 2, aurelia: { container }, container, host: null };
    const plugins = builtInPlugins([record]);
    expect(labels(plugins)).toEqual(['i18n', 'Dialogs', 'Validation']);
    expect(plugins[1].panel!()).toEqual({ sections: [{ title: 'Open dialogs', rows: [{ label: 'No open dialogs', value: '' }] }] });
    expect(container.get).not.toHaveBeenCalled();
  });
});

describe('i18n watch through the hook', () => {
  it('restores tr when DevTools closes', async () => {
    await import('./setup');
    const { install } = await import('@/hook/install');
    install({});
    const tr = function tr(key: string) { return key; };
    const service = { getLocale: () => 'en', setLocale: () => Promise.resolve(), i18next: { language: 'en', options: {}, exists: () => false }, tr };
    i18nPlugin(service)!.onAction!('watch', undefined, null);
    expect(service.tr === tr).toBe(false);
    window.dispatchEvent(new MessageEvent('message', { data: { source: 'aurelia-devtools-content', type: 'devtools-closed' }, source: window }));
    expect(service.tr === tr).toBe(true);
  });
});
