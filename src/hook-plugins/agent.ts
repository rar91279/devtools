import { isArray } from '../hook/natives';

const unknown = (what: string, list: string[]) => ({ error: `Unknown ${what}. See ${what}s.`, [`${what}s`]: list });
const shows = (result: any, area: string, id?: string) => (result.error ? result : { area, id });

/** What aurelia_act runs beside force and restore, once the hook found the setting on; answers the area that shows the effect. hook: the hook on the page with this script's methods */
export const agentTools = (hook: any) => ({
  agentChange({ action, id, app = 0, channel, store, name, payload, locale }: Record<string, any>) {
    const json = JSON.stringify(payload);
    if (action === 'publish') {
      const channels = hook.getMessagingSnapshot().apps?.[app]?.channels;
      if (isArray(channels) && !channels.some((known) => known.name === channel)) return unknown('channel', channels.filter((known) => !known.framework).map((known) => known.name));
      return shows(hook.publishMessage(app, channel, json, undefined, 'agent'), 'messages', channel);
    }
    if (action === 'dispatch') {
      // reading a store starts its log, so the action is in it
      const { actionNames } = hook.getStoreSnapshot(store);
      const result = hook.storeDispatch(store, json, name, 'agent');
      return result.error ? { ...result, actionNames } : shows(result, 'store', store);
    }
    if (action === 'validate') return shows(hook.validationRun(id, action), 'forms', String(id).split(':')[0]);
    const { locales = [], loaded = [] } = hook.i18nSnapshot() ?? {};
    return [...locales, ...loaded].includes(locale) ? shows(hook.i18nSetLocale(locale), 'i18n') : unknown('locale', locales);
  },
});
