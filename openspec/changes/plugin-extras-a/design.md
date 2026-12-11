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

## Changes while building

- D2: the picked choice is looked up in the current choice list, so a dialog whose order moved because another one closed also answers "That dialog is already closed" instead of closing a different dialog. `cancel()` is not awaited; a rejected cancel (`rejectOnCancel`) reaches the app's own `open()` promise.
- D3: the "and N more" row is a second, untitled section under the table, so it shows below the table rather than above it. The fixtures translate a `title` key their resources lack (`forms.nameHint` on the v2 Forms page, `demo.nameHint` on the v1 plugin demo) and keep their i18n service on `window.__fixtureI18n` for the page-side restore checks.

## Measurements

Median of 7, starting build (`039da552`) and this change interleaved, two runs each (`HOOK_MEASURE=1`, `HOOK_FILE`):

| | Starting build | This change |
| --- | --- | --- |
| `hook.js` | 232 991 bytes | 234 361 bytes (+1 370) |
| Install time v2 / v1 | 20.2-21.6 / 20.4-20.5 ms | 20.1-20.3 / 20.4-21.0 ms |
| Page heap v2 / v1 | 4.87 / 4.35 MB | 4.87 / 4.35 MB |
| Pre-hook | 3753 bytes | 3753 bytes |

Recording cost, 500 counter clicks (the measure runs the extension's own `dist` hook, so both runs are this change; the watch adds no listener and no patch while off): v2 idle 2.9-4.8 ms, Timeline 8.8-9.3 ms; v1 idle 2.9-3.3 ms, Timeline 6.3-6.5 ms, within run noise of earlier rounds.

`tr` cost, 1 000 calls of a present key, median of 7 (`measure tr cost` in `hook-size.spec.ts`): v2 1.4-1.5 ms with the watch off, 2.1-2.3 ms on; v1 2.7-2.9 ms off, 4.2-4.3 ms on. About 1 µs per call while watching (one `i18next.exists`), nothing while off.

## Risks / Trade-offs

- [Close dialog runs app code] That is its point; errors reach the Plugins tab's action error line.
- [Another script also patches `tr`] The watch patches the instance, not the prototype, and restores exactly what was there.
- [`tr` cost while watching] One `exists` call per `tr`; measured in `tasks.md`.
