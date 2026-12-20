import { describe, it, expect, mock } from 'bun:test';
import { timelineTools } from '@/hook-plugins/timeline';
import { installPlugins } from '@/hook-plugins/index';
import type { AppRecord } from '@/hook/apps';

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
  return { i18next, record: rows, kit: { appRecords: () => [record], record: rows } };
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
    expect(timelineTools({ appRecords: () => [], record: () => {} }).pluginTimeline(true)).toBe(false);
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
});
