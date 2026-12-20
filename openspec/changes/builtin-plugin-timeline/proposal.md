## Why

User decision of 2026-12-20 (A3 yes, round 75 items 2 and 3): the built-in i18n and Validation plugins add their own Timeline rows, i18n locale changes (old and new locale) and validation runs (which controller or object, how many rules, how many errors), on the existing plugin Timeline layer from round 42 (#85), recording only while the Timeline records and restoring every patch on Stop, with Aurelia 1 parity.

Today the built-ins have no Timeline rows: `builtInPlugins` (`src/hook/plugins/builtins.ts`) gives i18n and Validation no `timeline`, `createPlugins.syncTimeline` hands `record` only to registered page plugins (`src/hook/plugins.ts:224-231`), and the i18n and Validation page code lives in the on-demand `build/hook-plugins.js`, which the panel evaluates only when the i18n or Validation tab is shown.

Feature id: `builtin-plugin-timeline` (A3, round 75 items 2 and 3). Dependencies: round 42 plugin Timeline layer (`plugin-api` "Plugin Timeline rows", `timeline-tab-ui` "Plugins chip"); round 75 item 1 touches the same i18n tab files but not this code.

Aurelia 1: both rows work on Aurelia 1. aurelia-i18n uses i18next (fixture 21.10.0) and `setLocale` calls `i18next.changeLanguage`, so the same `languageChanged` listener sees it; aurelia-validation's `ValidationController.prototype.validate(instruction)` resolves to `{ valid, results, instruction }` like Aurelia 2's, and `validateBinding` goes through it on both versions.

## What Changes

- `build/hook-plugins.js` gets `pluginTimeline(on)`. On: it listens to the page's i18next `languageChanged` (no patch; `off` on Stop) and wraps `validate` on the prototype of each validation controller class it finds (restored on Stop). Off: removes the listener and puts every `validate` back. Rows go through the hook's existing plugin row path (`timeline.recordPlugin`, Plugins layer, `Plugin: <label>` detail, title, detail and duration), which drops them unless the Timeline records with the Plugins layer on.
- i18n row: title "Locale en → de", detail `Old`, `New`. Validation row: title "Validated <component>.<property>" (or the validated object's class name when the controller's owner is unknown), detail `Object`, `Property` ("all" for a whole run), `Rules` (results evaluated), `Errors`, and the run's duration.
- The hook's read-only plugin entry point (`pluginKit`) also hands out the plugin row function; nothing else in `build/hook.js` changes (+22 bytes measured).
- The panel loads `build/hook-plugins.js` and turns `pluginTimeline` on when the Timeline records with the Plugins layer on and the page lists the built-in i18n or Validation plugin; it turns it off when recording stops or the layer goes off (only if the script is already in the page). The Plugins chip is shown when the page lists the built-in i18n or Validation plugin too.

## Capabilities

### Modified Capabilities
- `plugin-api`: built-in i18n and Validation Timeline rows; the plugin entry point hands out the row function.
- `i18n-tab`: the on-demand script also loads for Timeline recording.
- `timeline-tab-ui`: the Plugins chip is shown for the built-ins.

## Impact

`src/hook/install.ts` (`pluginKit` adds `record`), `src/hook-plugins/index.ts`, a new `src/hook-plugins/timeline.ts` (or the two halves in `i18n.ts` and `validation.ts`), `src/sidebar/sidebar-debug-host.ts` (`pluginTimeline(on)` sharing the script load with `evalPlugin`), `src/panel/tabs/timeline-tab.ts` (call it after each configure), `src/panel/panel-app.ts` (`hasTimelinePlugins`); unit `tests/hook-plugin-kit.spec.ts`, `tests/hook-plugins-i18n.spec.ts`, `tests/hook-plugins-validation.spec.ts`, `tests/timeline-tab.spec.ts`; e2e (written, QA runs) in `e2e/tests/plugins-devtools.spec.ts` and `e2e/tests/aurelia1-devtools.spec.ts`; `docs/user-guide.md` (Timeline Plugins layer, i18n, Validation), Antora `timeline`, `i18n`, `validation`, `plugins`. Hook bytes: `build/hook.js` +22 (249,689 to about 249,711 of 249,800); `build/hook-plugins.js` about +970 (14,632 to about 15,600 of 16,000), both measured with prototypes on HEAD. No new dependency, permission or manifest change; pre-hook unchanged.
