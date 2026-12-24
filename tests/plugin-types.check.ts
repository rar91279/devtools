import type * as Author from '../docs/antora/modules/ROOT/attachments/aurelia-devtools-plugin';
import type * as Hook from '@/hook/plugins';
import type * as Shared from '@/shared/types';

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/** Assigning true fails to compile for the first type that differs; `truncated` is written by the hook, never by a plugin */
export const same: [
  Equal<Author.PluginRow, Shared.PluginRow>,
  Equal<Author.PluginTable, Shared.PluginTable>,
  Equal<Author.PluginSection, Shared.PluginSection>,
  Equal<Author.PluginAction, Shared.PluginAction>,
  Equal<Author.PluginContent, Omit<Shared.PluginContent, 'truncated'>>,
  Equal<Author.PluginContext, Hook.PluginContext>,
  Equal<Author.PluginTimelineRow, Hook.PluginTimelineRow>,
  Equal<Author.PluginRegistration, Hook.PluginRegistration>,
] = [true, true, true, true, true, true, true, true];
