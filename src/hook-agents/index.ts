import { isFunction } from '../hook/natives';
import { issues } from './issues';
import { memory } from './memory';
import { messages } from './messages';
import { profile } from './profile';
import { reactivity } from './reactivity';
import { forms, i18n, scope, template } from './rest';
import { store } from './store';

/** Gives the installed hook's agent tools the panel's judgement, once per build */
export function installAgents(win: any): void {
  const hook = win.__AURELIA_DEVTOOLS_GLOBAL_HOOK__;
  if (!isFunction(hook?.provideAgents) || hook.__au_agents__ === __HOOK_BUILD__) return;
  hook.__au_agents__ = __HOOK_BUILD__;
  hook.provideAgents({ issues, memory, profile, reactivity, messages, store, forms, i18n, scope, template });
}

installAgents(window);
