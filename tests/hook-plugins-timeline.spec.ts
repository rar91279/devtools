import { describe, it, expect, mock } from 'bun:test';
import { timelineTools } from '@/hook-plugins/timeline';
import { installPlugins } from '@/hook-plugins/index';
import type { AppRecord } from '@/hook/apps';
import { KIT_HELPERS } from './plugin-kit';

class I18next {
  language = 'en';
  observers = new Map<string, Set<(...args: unknown[]) => void>>();
  on(event: string, fn: (...args: unknown[]) => void) {
    if (!this.observers.has(event)) this.observers.set(event, new Set());
    this.observers.get(event)!.add(fn);
  }
  off(event: string, fn: (...args: unknown[]) => void) {
    this.observers.get(event)?.delete(fn);
  }
  changeLanguage(lng: string) {
    this.language = lng;
    for (const fn of this.observers.get('languageChanged') ?? []) fn(lng);
  }
  get listeners() {
    return this.observers.get('languageChanged')?.size ?? 0;
  }
}

const pageWith = () => {
  const i18next = new I18next();
  const service = { i18next, getLocale: () => i18next.language, setLocale: async () => {} };
  const record = {
    version: 2,
    aurelia: { container: { resolvers: new Map<object, object>([[{ friendlyName: 'IContainer' }, { $isResolver: true }], [{ friendlyName: 'I18N' }, { $isResolver: true, _state: service }]]) } },
  } as unknown as AppRecord;
  const rows = mock((_label: string, _row: unknown) => {});
  return { i18next, record: rows, kit: { ...KIT_HELPERS, appRecords: () => [record], record: rows } };
};

describe('built-in plugin Timeline rows', () => {
  it('Locale change: one i18n row with the old and new locale', () => {
    const { i18next, record, kit } = pageWith();
    const tools = timelineTools(kit);
    expect(tools.pluginTimeline(true)).toBe(true);
    i18next.changeLanguage('de');
    expect(record.mock.calls).toEqual([['i18n', { title: 'Locale en → de', detail: { Old: 'en', New: 'de' } }]]);
    i18next.changeLanguage('fr');
    expect(record.mock.calls[1][1]).toEqual({ title: 'Locale de → fr', detail: { Old: 'de', New: 'fr' } });
    i18next.changeLanguage('fr');
    expect(record).toHaveBeenCalledTimes(2);
    tools.pluginTimeline(false);
  });

  it('Off removes the listener', () => {
    const { i18next, record, kit } = pageWith();
    const tools = timelineTools(kit);
    tools.pluginTimeline(true);
    tools.pluginTimeline(true);
    expect(i18next.listeners).toBe(1);
    expect(tools.pluginTimeline(false)).toBe(false);
    i18next.changeLanguage('de');
    expect(record).not.toHaveBeenCalled();
    expect(i18next.listeners).toBe(0);
  });

  it('hooks nothing without an i18n service', () => {
    expect(timelineTools({ ...KIT_HELPERS, appRecords: () => [], record: () => {} }).pluginTimeline(true)).toBe(false);
  });

  it('leaves the hook of an older build, which hands over less, as it is', () => {
    const pluginTimeline = mock((_on: boolean) => true);
    // round 97 handed over the view helper, but not the ones for hidden names
    for (const helpers of [{}, { ...KIT_HELPERS, namesSecret: undefined }]) {
      const hook = { __au_plugins__: 'older', pluginTimeline, pluginRowsOn: () => true, pluginKit: () => ({ ...helpers, appRecords: () => [], record: () => {}, listen: () => {} }) };
      installPlugins({ __AURELIA_DEVTOOLS_GLOBAL_HOOK__: hook });
      expect(pluginTimeline).not.toHaveBeenCalled();
      expect(hook.pluginTimeline === pluginTimeline).toBe(true);
    }
  });

  it('turns off when DevTools closes and when a newer build installs', () => {
    const { i18next, kit } = pageWith();
    const listeners: Array<(event: any) => void> = [];
    const older = mock((_on: boolean) => false);
    const win: any = { __AURELIA_DEVTOOLS_GLOBAL_HOOK__: { __au_plugins__: 'older', pluginTimeline: older, pluginKit: () => ({ ...kit, listen: (_t: unknown, _type: string, fn: any) => listeners.push(fn) }) } };
    installPlugins(win);
    expect(older.mock.calls).toEqual([[false]]);
    win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginTimeline(true);
    expect(i18next.listeners).toBe(1);
    listeners[0]({ source: win, data: { source: 'aurelia-devtools-content', type: 'devtools-closed' } });
    expect(i18next.listeners).toBe(0);
  });

  it('a newer build keeps the rows on when the older one recorded', () => {
    const { i18next, kit } = pageWith();
    const win: any = { __AURELIA_DEVTOOLS_GLOBAL_HOOK__: { __au_plugins__: 'older', pluginTimeline: () => false, pluginRowsOn: () => true, pluginKit: () => ({ ...kit, listen: () => {} }) } };
    installPlugins(win);
    expect(i18next.listeners).toBe(1);
    expect(win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__.pluginRowsOn()).toBe(true);
  });
});

class Controller {
  constructor(public results: Array<{ valid: boolean }>) {}
  async validate(instruction?: { object?: object; propertyName?: string }) {
    return { valid: this.results.every((r) => r.valid), results: this.results, instruction };
  }
}
const original = Controller.prototype.validate;

describe('built-in validation Timeline rows', () => {
  const setup = (results: Array<{ valid: boolean }>) => {
    const controller = new Controller(results);
    const record = mock((_label: string, _row: unknown) => {});
    const tools = timelineTools({ ...KIT_HELPERS, appRecords: () => [], record, controllers: () => [{ controller, component: 'form', property: 'validation' }] });
    return { controller, record, tools };
  };

  it('Run counted: one Validation row with rules, errors and a duration', async () => {
    const { controller, record, tools } = setup([{ valid: true }, { valid: false }, { valid: true }]);
    expect(tools.pluginTimeline(true)).toBe(true);
    const result = await controller.validate();
    expect(result.results.length).toBe(3);
    await Promise.resolve();
    expect(record.mock.calls.length).toBe(1);
    const [label, row] = record.mock.calls[0] as [string, any];
    expect(label).toBe('Validation');
    expect(row.title).toBe('Validated form.validation');
    expect(row.detail).toEqual({ Object: 'all', Property: 'all', Rules: 3, Errors: 1 });
    expect(typeof row.duration).toBe('number');
    tools.pluginTimeline(false);
  });

  it('names the object and property of a single run', async () => {
    const { controller, record, tools } = setup([{ valid: false }]);
    tools.pluginTimeline(true);
    class Person {}
    await controller.validate({ object: new Person(), propertyName: 'name' });
    await Promise.resolve();
    expect((record.mock.calls[0][1] as any).detail).toEqual({ Object: 'Person', Property: 'name', Rules: 1, Errors: 1 });
    tools.pluginTimeline(false);
  });

  it('Failed run: one Validation failed row and the caller still sees the rejection', async () => {
    const { controller, record, tools } = setup([]);
    tools.pluginTimeline(true);
    Object.defineProperty(controller, 'results', { get: () => { throw new Error('rule crashed'); } });
    const error = await controller.validate().catch((e: Error) => e);
    expect((error as Error).message).toBe('rule crashed');
    await Promise.resolve();
    expect(record.mock.calls.length).toBe(1);
    const [label, row] = record.mock.calls[0] as [string, any];
    expect(label).toBe('Validation');
    expect(row.title).toBe('Validation failed: rule crashed');
    expect(row.detail).toEqual({ Object: 'all', Property: 'all' });
    expect(typeof row.duration).toBe('number');
    tools.pluginTimeline(false);
  });

  it('Restored on off: the original validate and construct are back and a run records nothing', async () => {
    const controller = new Controller([{ valid: true }]);
    const factory = { construct: () => new Controller([]) };
    const construct = factory.construct;
    const record = mock((_label: string, _row: unknown) => {});
    const app = { version: 2, aurelia: {}, container: { R: new Map([[{ friendlyName: 'IValidationController' }, factory]]) } } as unknown as AppRecord;
    const tools = timelineTools({ ...KIT_HELPERS, appRecords: () => [app], record, controllers: () => [{ controller, component: 'form', property: 'validation' }] });
    tools.pluginTimeline(true);
    tools.pluginTimeline(true);
    expect(Controller.prototype.validate).not.toBe(original);
    expect(factory.construct).not.toBe(construct);
    expect(tools.pluginTimeline(false)).toBe(false);
    expect(Controller.prototype.validate).toBe(original);
    expect(factory.construct).toBe(construct);
    await controller.validate();
    await factory.construct().validate();
    await Promise.resolve();
    expect(record).not.toHaveBeenCalled();
  });

  it('Restored on off: a construct from the factory class leaves no own property', () => {
    class Factory { construct() { return new Controller([]); } }
    const factory = new Factory();
    const app = { version: 2, aurelia: {}, container: { R: new Map([[{ friendlyName: 'IValidationController' }, factory]]) } } as unknown as AppRecord;
    const tools = timelineTools({ ...KIT_HELPERS, appRecords: () => [app], record: () => {}, controllers: () => [] });
    tools.pluginTimeline(true);
    expect(Object.hasOwn(factory, 'construct')).toBe(true);
    tools.pluginTimeline(false);
    expect(Object.hasOwn(factory, 'construct')).toBe(false);
  });

  it('Controller created after Record on Aurelia 2: the factory wraps its class on first construct', async () => {
    class ValidationController extends Controller {}
    const made: Controller[] = [];
    const factory = { construct: () => made[made.push(new ValidationController([{ valid: true }])) - 1] };
    const record = mock((_label: string, _row: unknown) => {});
    const app = { version: 2, aurelia: {}, container: { R: new Map<object, unknown>([[{ friendlyName: 'IContainer' }, {}], [{ friendlyName: 'IValidationController' }, factory]]) } } as unknown as AppRecord;
    const controllers = mock(() => made.map((controller) => ({ controller, component: 'form', property: 'validation' })));
    const tools = timelineTools({ ...KIT_HELPERS, appRecords: () => [app], record, controllers });
    expect(tools.pluginTimeline(true)).toBe(true);
    const controller = factory.construct();
    await controller.validate();
    await controller.validate();
    await Promise.resolve();
    expect(record.mock.calls.map(([, row]) => (row as any).title)).toEqual(['Validated form.validation', 'Validated form.validation']);
    expect(controllers).toHaveBeenCalledTimes(2);
    tools.pluginTimeline(false);
    expect(Controller.prototype.validate).toBe(original);
  });

  it('Controller created after Record on Aurelia 1: the validation-errors attribute names the class', async () => {
    class ValidationController {
      async validate() {
        return { valid: true, results: [] };
      }
    }
    const v1Original = ValidationController.prototype.validate;
    const attribute = { target: { inject: () => [Object, { _key: ValidationController }] } };
    const app = { version: 1, aurelia: { resources: { getAttribute: (name: string) => (name === 'validation-errors' ? attribute : null) } }, container: null } as unknown as AppRecord;
    const record = mock((_label: string, _row: unknown) => {});
    const tools = timelineTools({ ...KIT_HELPERS, appRecords: () => [app], record, controllers: () => [] });
    expect(tools.pluginTimeline(true)).toBe(true);
    await new ValidationController().validate();
    await Promise.resolve();
    expect((record.mock.calls[0][1] as any).title).toBe('Validated ValidationController');
    tools.pluginTimeline(false);
    expect(ValidationController.prototype.validate).toBe(v1Original);
  });
});
