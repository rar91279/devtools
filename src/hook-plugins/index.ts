import { i18nTools, recordI18n } from './i18n';
import { timelineTools } from './timeline';
import { validationTools } from './validation';

/** Adds the plugin tabs' methods to the installed hook, once per build; a second evaluation changes nothing */
export function installPlugins(win: any): void {
  const hook = win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  if (typeof hook?.pluginKit !== 'function' || hook.__au_plugins__ === __HOOK_BUILD__) return;
  // a newer build keeps the rows of a recording the older one served
  const rows = hook.pluginRowsOn?.();
  hook.pluginTimeline?.(false);
  const kit = hook.pluginKit();
  const validation = validationTools(kit);
  const timeline = timelineTools({ ...kit, controllers: validation.validationControllers });
  Object.assign(hook, i18nTools(kit), validation, timeline, { __au_plugins__: __HOOK_BUILD__ });
  if (rows) timeline.pluginTimeline(true);
  kit.listen(win, 'message', (event: MessageEvent) => {
    if (event.source !== win || event.data?.source !== 'aurelia-devtools-content' || event.data.type !== 'devtools-closed') return;
    recordI18n(null);
    timeline.pluginTimeline(false);
  });
}

installPlugins(window);
