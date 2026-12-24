import type { AppRecord } from '../hook/apps';
import { i18nService } from '../hook/plugins/i18n';
import { errorText } from '../hook/error-text';
import { isFunction } from '../hook/natives';

type Controllers = () => Array<{ controller: any; component: string; property: string }>;

/** The built-in plugins' Timeline rows; the hook drops them unless it records with the Plugins layer, so they only cost a listener and a wrapper while on */
export function timelineTools({ appRecords, record, controllers }: { appRecords: () => AppRecord[]; record: (label: string, row: unknown) => void; controllers?: Controllers }) {
  let off: Array<() => void> = [];
  let rows = false;
  return {
    pluginRowsOn: () => rows,
    pluginTimeline(on: boolean): boolean {
      for (const stop of off) stop();
      off = [];
      if (!(rows = on)) return false;
      const i18next = i18nService(appRecords())?.i18next;
      if (isFunction(i18next?.on)) {
        let prev = String(i18next.language);
        const changed = (lng: unknown) => {
          const now = String(lng);
          if (now === prev) return;
          record('i18n', { title: `Locale ${prev} → ${now}`, detail: { Old: prev, New: now } });
          prev = now;
        };
        i18next.on('languageChanged', changed);
        off.push(() => i18next.off('languageChanged', changed));
      }
      const labels = new WeakMap<object, string>();
      const wrapped = new Set<object>();
      const label = (controller: any) => {
        let name = labels.get(controller);
        if (name === undefined) {
          const found = controllers?.().find((entry) => entry.controller === controller);
          labels.set(controller, (name = found ? `${found.component}.${found.property}` : controller?.constructor?.name || 'controller'));
        }
        return name;
      };
      const wrap = (proto: any) => {
        while (proto && !Object.hasOwn(proto, 'validate')) proto = Object.getPrototypeOf(proto);
        if (!proto || wrapped.has(proto)) return;
        wrapped.add(proto);
        const original = proto.validate.__auWrapped ?? proto.validate;
        const wrapper = function (this: any, instruction?: any) {
          const start = performance.now();
          const run = original.apply(this, arguments);
          const object = instruction?.object?.constructor?.name;
          const row = (title: string, more?: object) =>
            record('Validation', { title, duration: performance.now() - start, detail: { Object: object ?? 'all', Property: instruction?.propertyName ?? 'all', ...more } });
          Promise.resolve(run).then((result: any) => {
            const results: any[] = result?.results ?? [];
            row(`Validated ${label(this)}`, { Rules: results.length, Errors: results.filter((r) => r?.valid === false).length });
          }, (error) => row(`Validation failed: ${errorText(error)}`));
          return run;
        };
        wrapper.__auWrapped = original;
        proto.validate = wrapper;
        off.push(() => (proto.validate = original));
      };
      for (const { controller } of controllers?.() ?? []) wrap(Object.getPrototypeOf(controller));
      for (const app of appRecords()) {
        // Aurelia 1: the global validation-errors attribute injects Lazy.of(ValidationController)
        wrap(app.aurelia?.resources?.getAttribute?.('validation-errors')?.target?.inject?.()?.[1]?._key?.prototype);
        // Aurelia 2: the factory map every child container shares holds the IValidationController factory
        for (const map of Object.values(app.container ?? {})) {
          if (!(map instanceof Map)) continue;
          for (const [key, factory] of map) {
            if (key?.friendlyName !== 'IValidationController' || !isFunction(factory?.construct) || wrapped.has(factory)) continue;
            wrapped.add(factory);
            const own = Object.hasOwn(factory, 'construct');
            const construct = factory.construct.__auWrapped ?? factory.construct;
            const wrapper = function (this: any) {
              const controller = construct.apply(this, arguments);
              wrap(Object.getPrototypeOf(controller));
              return controller;
            };
            wrapper.__auWrapped = construct;
            factory.construct = wrapper;
            off.push(() => (own ? (factory.construct = construct) : delete factory.construct));
          }
        }
      }
      return off.length > 0;
    },
  };
}
