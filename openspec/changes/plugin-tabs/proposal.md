## Why

User request 2026-12-18: "explore separate tabs for registered plugins like i18n (message catalog, missing translations) and validation (as pretty confusable plugin configuration)".

Today i18n is one Plugins-tab panel with four text rows (Current locale, Available locales, Fallback, Namespaces), "Change locale" and an opt-in "Watch missing keys" table that ignores keys the active locale lacks but the fallback has. Validation is one inspector section on the component that holds a controller: an error count, error rows, an object count and "Validate now". Neither shows the catalog per locale, which keys are untranslated in a locale, where a key is used, the i18next configuration, which rules apply to which property, which controller a field belongs to, its trigger, its renderers, or why a field never validates. All of that is readable at runtime on both versions (design.md, evidence with file:line).

Feature id: user request 2026-12-18 (plugin tabs). Dependencies: `panel-tab-groups` archived first (this change modifies its synced "Tab groups" text); `overview-tab` archived (it lists plugins per app through `getApps().plugins`, which this change keeps).

## What Changes

User decisions 2026-12-18 (not weighed again here):

- One dedicated tab per detected plugin: **i18n** and **Validation**, shown only while the page registers that plugin, never as an empty tab.
- They join the App state group after Router and Store. **Messaging moves** from App state to Performance, between Timeline and Profiler. New order: Overview | Components · Services · Resources | Timeline · Messaging · Profiler · Memory | Router · Store · i18n · Validation | Plugins.

Built in this change:

- **i18n tab**: views Keys (catalog: one row per key, one column per loaded locale, untranslated cells marked, filter, namespace and "Untranslated only"), Missing (record missing and fallen-back keys while recording, zero cost otherwise), Config (resolved i18next options and the fallback chain). Detail: values per locale, which locale answers for the active one, the elements that use the key with Reveal in Elements. Locale picker in the toolbar.
- **Validation tab**: list of validation controllers by owning component; detail with trigger, renderers, bindings (property, element, trigger, rules, validated yet), objects, rules per property (rule, sequence, tag, `when`), current errors; Validate and Reset. A notice for fields with `& validate` that no controller registered (Aurelia 2 drops them silently).
- The i18n panel and its missing-keys watch leave the Plugins tab (the tab keeps Dialogs and page plugins). The inspector "Validation" section stays as it is.
- Page code for both tabs lives in a new on-demand script `build/hook-plugins.js`, evaluated into the inspected frame only when one of the two tabs first opens. The main hook loses the i18n panel code: about −1,850 bytes net against the 249,800 bar.

Aurelia 1 and 2: both, with the differences named in the specs (Aurelia 1 has no silent "no controller" case: aurelia-validation throws; Aurelia 1 "used on page" reads the `t`/`i18n` attributes).

Not built: editing translations, exporting the catalog, a tab for other plugins (dialog stays a Plugins panel), store or router changes, a Validation link from the inspector section.

## Capabilities

### New Capabilities
- `i18n-tab`: the i18n panel tab, its catalog, missing capture and config.
- `validation-tab`: the Validation panel tab, controllers, bindings, rules and errors.

### Modified Capabilities
- `devtools-panel`: tab order, groups (Messaging moves), plugin tabs shown on detection, fallback when they go.
- `plugin-api`: the built-in i18n panel and its watch are removed from the plugin registry (moved to `i18n-tab`); a detection-only i18n entry stays.
- `plugin-ui`: the fixtures' Plugins tab lists Cart and Dialogs only.

## Impact

- New: `src/hook-plugins/` (entry, `i18n.ts`, `validation.ts`, reusing `src/hook/apps.ts`, `di.ts`, `v1.ts`), `vite.config.mjs` mode `hook-plugins` with its own size bar, `src/panel/tabs/i18n-tab.*`, `src/panel/tabs/validation-tab.*`, `src/shared/types.ts` (snapshot types).
- Changed: `src/hook/plugins/i18n.ts` (detection stub only), `src/hook/install.ts` (drop `restoreI18nWatch` teardown), `src/panel/panel-app.ts` (`PANEL_TABS` order, groups, visibility), `src/sidebar/sidebar-debug-host.ts` (load and call the on-demand script).
- Tests: unit for both page modules and both tabs, `tests/panel-app.spec.ts` tab order; e2e on both fixtures; screenshot run.
- Docs: user guide, Antora pages `i18n.adoc`, `validation.adoc`, `plugins.adoc`, nav, shots.
- No new dependency, permission, manifest entry or `chrome.debugger`; the pre-hook is unchanged.
