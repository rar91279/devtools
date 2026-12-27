import { describe, it, expect, mock } from 'bun:test';
import { i18nPlugin } from '@/hook/plugins/i18n';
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
  it('is listed without a panel, so the i18n tab and the Plugins link show it', () => {
    const plugin = i18nPlugin(fakeI18n())!;
    expect(plugin).toEqual({ id: 'au:i18n', label: 'i18n', api: 2, order: 100 });
  });

  it('is skipped when the service does not have the expected shape', () => {
    expect(i18nPlugin(undefined)).toBeNull();
    expect(i18nPlugin({ getLocale: () => 'en' })).toBeNull();
  });
});

describe('dialog built-in', () => {
  it('lists open dialogs', () => {
    const service = {
      controllers: [
        { controller: { definition: { name: 'confirm-dialog' } }, settings: { options: { modal: true, lock: true } } },
        { settings: { component: function EditUser() {}, options: { lock: false } } },
      ],
    };
    expect(dialogPlugin(service)!.panel!()).toEqual({
      sections: [{
        title: 'Open dialogs',
        table: { columns: ['Component', 'State'], rows: [['confirm-dialog', 'modal, locked'], ['EditUser', '']] },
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

  it('offers no choices with one dialog open and closes it', () => {
    const only = { cancel: mock(() => Promise.resolve()), settings: { component: function Only() {}, options: { lock: true } } };
    const plugin = dialogPlugin({ controllers: [only] })!;
    expect(plugin.panel!()!.actions).toEqual([{ id: 'close', label: 'Close dialog' }]);
    expect(plugin.panel!()!.sections![0].table!.rows).toEqual([['Only', 'locked']]);
    plugin.onAction!('close', undefined, null);
    expect(only.cancel).toHaveBeenCalledTimes(1);
  });

  it('closes the topmost dialog when no choice is given', () => {
    const first = { cancel: mock(() => Promise.resolve()), settings: { component: function First() {} } };
    const second = { cancel: mock(() => Promise.resolve()), settings: { component: function Second() {} } };
    dialogPlugin({ controllers: [first, second] })!.onAction!('close', undefined, null);
    expect(second.cancel).toHaveBeenCalledTimes(1);
    expect(first.cancel).not.toHaveBeenCalled();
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
    expect(dialogPlugin({ controllers: [] })!.panel!()).toEqual({ summary: 'No dialog is open.', sections: [] });
  });

  it('says no dialog is open while the registered service is not created yet', () => {
    expect(dialogPlugin(undefined, true)!.panel!()).toEqual({ summary: 'No dialog is open.', sections: [] });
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

  it('says that nothing was validated while there is no result, and shows no count', () => {
    const shown = (results: unknown[]) => validationPlugin().inspector!(ctx({ vc: controller(results) }))!;
    expect(shown([])).toMatchObject({ summary: 'Not validated yet.', sections: [{ rows: [{ label: 'Objects', value: 1 }] }] });
    expect(shown([{ valid: true, propertyName: 'name' }])).toMatchObject({ summary: undefined, sections: [{ rows: [{ label: 'Errors', value: 0 }, { label: 'Objects', value: 1 }] }] });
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
    expect(plugins[0].panel).toBeUndefined();
    expect(container.get).not.toHaveBeenCalled();
  });

  it('does not list Dialogs while no DialogService exists', () => {
    expect(labels(builtInPlugins([v1Record(v1Container([]))]))).toEqual([]);
  });

  it('lists an open dialog with the columns Component and State', () => {
    class FixtureDialog {}
    const service = dialogService([{ settings: { lock: true, viewModel: FixtureDialog } }]);
    const plugins = builtInPlugins([v1Record(v1Container([service]))]);
    expect(labels(plugins)).toEqual(['Dialogs']);
    expect(plugins[0].panel!()).toEqual({
      sections: [{ title: 'Open dialogs', table: { columns: ['Component', 'State'], rows: [['FixtureDialog', 'locked']] } }],
      actions: [{ id: 'close', label: 'Close dialog' }],
    });
  });

  it('closes a v1 dialog through its cancel', () => {
    const controller = { cancel: mock(() => Promise.resolve()), settings: { viewModel: 'components/edit-user' } };
    dialogPlugin(dialogService([controller]), false, 1)!.onAction!('close', undefined, null);
    expect(controller.cancel).toHaveBeenCalledTimes(1);
  });

  it('names a v1 dialog after its composed controller, else its module id', () => {
    const service = dialogService([
      { controller: { behavior: { elementName: 'fixture-dialog' } }, settings: { lock: false } },
      { settings: { viewModel: 'components/edit-user' } },
      { settings: {} },
    ]);
    expect(dialogPlugin(service, false, 1)!.panel!()!.sections![0].table!.rows).toEqual([
      ['fixture-dialog', ''],
      ['components/edit-user', ''],
      ['anonymous', ''],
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
    expect(plugins[1].panel!()).toEqual({ summary: 'No dialog is open.', sections: [] });
    expect(container.get).not.toHaveBeenCalled();
  });
});
