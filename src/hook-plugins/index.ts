import { agentTools } from './agent';
import { creationTools } from './creations';
import { i18nTools, recordI18n } from './i18n';
import type { PluginKit } from './kit';
import { timelineTools } from './timeline';
import { validationTools } from './validation';
import { isFunction } from '../hook/natives';

/** Adds the on-demand methods of the plugin tabs and Record creations to the installed hook, once per build; a second evaluation changes nothing */
export function installPlugins(win: any): void {
  const hook = win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  if (!isFunction(hook?.pluginKit) || hook.__au_plugins__ === __HOOK_BUILD__) return;
  const kit: PluginKit = hook.pluginKit();
  // the hook of an older build hands over less; the panel asks for a reload of that page
  if (!kit.namesSecret) return;
  // a newer build keeps the rows of a recording the older one served
  const rows = hook.pluginRowsOn?.();
  hook.pluginTimeline?.(false);
  const validation = validationTools(kit);
  const timeline = timelineTools({ ...kit, controllers: validation.validationControllers });
  Object.assign(hook, i18nTools(kit), validation, timeline, agentTools(hook, kit), { __au_plugins__: __HOOK_BUILD__ });
  // methods already there may be recording, so an older build's stay
  if (!hook.startCreations) Object.assign(hook, creationTools(kit));
  if (rows) timeline.pluginTimeline(true);
  kit.listen(win, 'message', (event: MessageEvent) => {
    if (event.source !== win || event.data?.source !== 'aurelia-devtools-content' || event.data.type !== 'devtools-closed') return;
    hook.stopCreations();
    recordI18n(null);
    timeline.pluginTimeline(false);
  });
}

installPlugins(window);
