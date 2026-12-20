import { i18nTools, recordI18n } from './i18n';
import { timelineTools } from './timeline';
import { validationTools } from './validation';

/** Adds the plugin tabs' methods to the installed hook, once per build; a second evaluation changes nothing */
export function installPlugins(win: any): void {
  const hook = win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  if (typeof hook?.pluginKit !== 'function' || hook.__au_plugins__ === __HOOK_BUILD__) return;
  hook.pluginTimeline?.(false);
  const kit = hook.pluginKit();
  const timeline = timelineTools(kit);
  Object.assign(hook, i18nTools(kit), validationTools(kit), timeline, { __au_plugins__: __HOOK_BUILD__ });
  kit.listen(win, 'message', (event: MessageEvent) => {
    if (event.source !== win || event.data?.source !== 'aurelia-devtools-content' || event.data.type !== 'devtools-closed') return;
    recordI18n(null);
    timeline.pluginTimeline(false);
  });
}

installPlugins(window);
