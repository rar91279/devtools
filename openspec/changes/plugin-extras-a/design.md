# Design

## Context

HEAD `10409a92` (names binding). Contracts: the plugin API (`docs/team/architecture.md` section 4); `PluginRow.hint` (`types.ts:92`) and `PluginAction` with `choices` (`types.ts:95`) already exist, so `types.ts` does not change.

- Hints: the hook keeps `hint` (`plugins.ts` `rows`, :47-55); `PluginContent.sections` (`plugin-content.ts:44-51`) maps a row to `{ name, value, type }` and drops it. `Property.title` is the hover text the property list binds (`property-list.html:38`).
- Dialogs: `dialogPlugin` (`plugins/dialog.ts:13-35`, wired in `plugins/builtins.ts:18`) shows a table and has no `onAction`. `@aurelia/dialog` rc.2 `DialogController.cancel(value)` and `DialogService.controllers`; `aurelia-dialog` `DialogController.cancel(output)`.
- i18n: `i18nPlugin` (`plugins/i18n.ts:10-38`, wired in `builtins.ts:17`) shows locale rows and "Change locale". Both services expose `tr(key, options)` and `i18next.exists(key, options)`. i18next emits `missingKey` only with `saveMissing` (off by default).
- The hook's DevTools-closed handler is `install.ts:463-480`.

## Decisions

**D1 Hints.** `title: row.hint` on the mapped property in `sections`. One line, no template change.

**D2 Close dialog.** `panel()` adds the action `{ id: 'close', label: 'Close dialog', choices, value }` when `service.controllers` is not empty, with choices `<order>. <Component>` and the last (topmost) as value. `onAction('close', value)` takes the order from the choice, finds that controller and calls `cancel()`; a missing controller throws `That dialog is already closed`. Page errors from `cancel()` are rethrown unchanged.

**D3 Missing keys.** A module-level `watch: { service, original, missing: Map<string, {key, ns, locale}>, more }`. Start sets an own `tr` on the found service instance that calls the original, then `i18next.exists(key, options)` and records a miss once per `ns:key:locale`, up to 200, then counts `more`. Stop deletes the own property (or restores an own original). `restoreI18nWatch()` is exported and called from the DevTools-closed handler next to `forceBranches.restoreAll()`. A reload drops the page and the watch with it. The panel shows "Missing keys" (Key, Namespace, Locale) from the normal `panel()` read; no stream event. A key present only in the fallback language counts as present (`exists` follows the fallback).

**D4 Recorded defaults (user 2026-12-11).** Missing keys come from a watch the user starts, restored on Stop and when DevTools closes; editing plugin values and Timeline layers are not built.

## Risks / Trade-offs

- [Close dialog runs app code] That is its point; errors reach the Plugins tab's action error line.
- [Another script also patches `tr`] The watch patches the instance, not the prototype, and restores exactly what was there.
- [`tr` cost while watching] One `exists` call per `tr`; measured in `tasks.md`.
