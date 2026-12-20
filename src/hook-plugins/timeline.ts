import type { AppRecord } from '../hook/apps';
import { i18nService } from '../hook/plugins/i18n';

/** The built-in plugins' Timeline rows; the hook drops them unless it records with the Plugins layer, so they only cost a listener while on */
export function timelineTools({ appRecords, record }: { appRecords: () => AppRecord[]; record: (label: string, row: unknown) => void }) {
  let off: Array<() => void> = [];
  return {
    pluginTimeline(on: boolean): boolean {
      for (const stop of off) stop();
      off = [];
      if (!on) return false;
      const i18next = i18nService(appRecords())?.i18next;
      if (typeof i18next?.on === 'function') {
        let prev = String(i18next.language);
        const changed = (lng: unknown) => {
          const now = String(lng);
          record('i18n', { title: `Locale ${prev} → ${now}`, detail: { Old: prev, New: now } });
          prev = now;
        };
        i18next.on('languageChanged', changed);
        off.push(() => i18next.off('languageChanged', changed));
      }
      return off.length > 0;
    },
  };
}
