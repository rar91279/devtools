import type { AppRecord } from '../hook/apps';
import { i18nService } from '../hook/plugins/i18n';
import { errorText } from '../hook/error-text';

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
      if (typeof i18next?.on === 'function') {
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
      // shortcut: only controllers on the page at Record are wrapped, so a form opened later adds rows only after the Timeline restarts; upgrade by watching new controllers if users ask
      const labels = new WeakMap<object, string>();
      const wrapped = new Set<object>();
      for (const { controller, component, property } of controllers?.() ?? []) {
        labels.set(controller, `${component}.${property}`);
        let proto = Object.getPrototypeOf(controller);
        while (proto && !Object.hasOwn(proto, 'validate')) proto = Object.getPrototypeOf(proto);
        if (!proto || wrapped.has(proto)) continue;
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
            row(`Validated ${labels.get(this) ?? object ?? 'controller'}`, { Rules: results.length, Errors: results.filter((r) => r?.valid === false).length });
          }, (error) => row(`Validation failed: ${errorText(error)}`));
          return run;
        };
        wrapper.__auWrapped = original;
        proto.validate = wrapper;
        off.push(() => (proto.validate = original));
      }
      return off.length > 0;
    },
  };
}
