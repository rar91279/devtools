import { applyDevtoolsOptOutState } from '../shared/devtools-optout';
import { install } from './install';
import { assign } from './natives';

(function installGlobalHook() {
  const w = window as any;

  if (applyDevtoolsOptOutState(w)) {
    return;
  }

  const pre = w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  if (pre?.__au_devtools_installed__) {
    return;
  }

  const installedData = install(w.__AURELIA_DEVTOOLS_DEBUG_LOOKUP__, pre);
  w.__AURELIA_DEVTOOLS_GLOBAL_HOOK__ = assign(pre ?? {}, installedData.hooks, { __au_devtools_installed__: __HOOK_BUILD__ });
  w.__AURELIA_DEVTOOLS_DEBUG_LOOKUP__ = installedData.debugValueLookup;
})();
