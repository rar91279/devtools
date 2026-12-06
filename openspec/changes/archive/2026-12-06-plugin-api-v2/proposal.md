## Why

The hook still accepts the old `aurelia-devtools-panel-data` events, but nothing shows them (user guide, Known limitations). Plugins and apps have no way to add their own state to the inspector, and the first-party plugins people ask about (i18n, validation, dialog) have no view at all. The user picked Plugin API v2 with i18n, validation and dialog sections as item 4 of round 6. Delivering the three built-ins through the same API proves the API on real plugins.

Roadmap feature id: `plugin-api-v2` (roadmap "Next: round 6", item 4; roadmap "Rejected or deferred" Plugin API v2 and i18n/validation/dialog tabs; capabilities §7 and §11; backlog next-round #36).
Dependencies: `devtools-panel` (tab list, after `profiler-tab` added Profiler), `component-inspector` (inspector sections, `property-list`), `hook-event-stream` (one new event kind), `di-introspection` (`getByName`, `resolverInstance`).

## What Changes

- **Page API, version 2** (framework-neutral window events, works on Aurelia 1 and 2): `aurelia-devtools-plugin-register` with `{ id, label, api: 2, order?, panel?, inspector?, actions?, onAction? }` where `panel` and `inspector` are functions the hook calls when the panel asks; `aurelia-devtools-plugin-unregister` with `{ id }`. The hook keeps dispatching `aurelia-devtools-ready` so plugins that loaded first can register again. The old `aurelia-devtools-panel-data|remove|clear` events feed the same registry as static panels, so they become visible.
- **Hook**: `getPluginPanels()`, `getPluginSections(componentId)`, `runPluginAction(pluginId, actionId, value?, componentId?)`, and a `plugins-changed` stream event. Provider calls are wrapped in try/catch and timed; results are sanitized and capped.
- **Built-ins (Aurelia 2)**, registered through the same registry from `src/hook/plugins/`: **i18n** panel (current locale, available locales, fallback, namespaces; action "Change locale"); **Dialog** panel (open dialogs: component, modal, lock, order); **Validation** inspector section (per component: errors with property and message, rule count; action "Validate now").
- **UI**: plugin inspector sections in both surfaces after the built-in sections, collapsed by default, header with the plugin label and a `plugin` badge. A **Plugins** panel tab, last, shown only while at least one plugin panel exists, with a list of panels and the selected panel's content, Refresh and actions.
- **Fixture**: the v2 fixture adds `@aurelia/i18n`, `@aurelia/validation`, `@aurelia/validation-html` and `@aurelia/dialog`, a `/forms` route with a validated form, a locale switcher and an "Open dialog" button, and a tiny third-party style plugin registered through the page API.
- Aurelia 1: the page API and the Plugins tab work; the three built-ins are "Not supported in this version" (no v1 plugin sources in the fixture beyond `aurelia-store`).

Out of scope: plugin Timeline layers (`aurelia-devtools-timeline-event`), an npm helper package, editing plugin values, HTML or custom rendering, i18n missing-key tracking, closing dialogs from the panel, v1 `aurelia-i18n`/`aurelia-validation`/`aurelia-dialog` built-ins.

## Capabilities

### New Capabilities
- `plugin-api`: page events, registry, provider calls, limits, legacy events, built-in providers.
- `plugin-ui`: inspector plugin sections, the Plugins tab and its states and copy.

### Modified Capabilities
- `devtools-panel`: "Feature tab list" gains the conditional Plugins tab after Messaging.

## Impact

- Hook: new `src/hook/plugins.ts` (registry, events, calls) and `src/hook/plugins/{i18n,dialog,validation}.ts`; `src/hook/install.ts` replaces the external panel bridge with the registry and exposes the methods; `src/hook/stream.ts` kind `plugins-changed`.
- Shared: `src/shared/types.ts` `plugin-api-v2` block; the old `PluginDevtoolsResult`/`ExternalPanel*` types are replaced where their last user goes.
- UI: `src/sidebar/components/inspector-view.ts|html` (plugin sections), new `src/sidebar/components/plugin-content.ts|html` (rows, table, actions; used by both the inspector and the tab), new `src/panel/tabs/plugins-tab.ts|html|css`, `panel-app.ts` (conditional tab), `src/sidebar/main.ts` and `src/panel/main.ts` registration, `sidebar-debug-host.ts` methods.
- Fixture: `e2e/fixtures/aurelia-app/package.json` and `bun.lock` (normalised), `src/main.ts`, new `src/pages/forms.ts|html`, `src/fixture-plugin.ts`. Router e2e that count routes are updated for `/forms`.
- Docs: new user guide and Antora page "Plugin API" with a copy-paste snippet.
- No new extension dependencies or permissions.
