# Design

## Context

- `src/hook/install.ts` (`registerExternalPanelBridge`) listens to `aurelia-devtools-panel-data|remove|clear`, normalises the detail into `ExternalPanelDefinition` (sections of rows or a table) and exposes `getExternalPanelsSnapshot()`. No UI reads it.
- Runtime facts (verified in `tmp/aurelia/packages`, to be rechecked on the production fixture in task 1.1): `I18N = DI.createInterface('I18N')` with public `getLocale()`, `setLocale()` and `i18next`; `IDialogService` (`createInterface('IDialogService')`) with the public getter `controllers`, each controller with public `settings`; `IValidationController` (`createInterface('IValidationController')`) with public `results`, `objects`, `addObject()` and `validate()`.
- Rules: mangling-safe access only (architecture §1.4), never `container.get` from the hook (it can create instances), pull for state and push only for events (§1.2).

## Goals / Non-Goals

**Goals:** a small stable page API that plugins and apps can use without importing anything; inspector sections and app-level panels; three useful built-ins on the same API; the old events finally visible.

**Non-Goals:** Timeline layers, an npm package, editing, custom rendering, v1 built-ins.

## Decisions

**D1 Registration by window event with functions.** The plugin dispatches `new CustomEvent('aurelia-devtools-plugin-register', { detail })` in the page's MAIN world; `detail` may carry functions because the hook runs in the same world. Plugins register at startup and again on `aurelia-devtools-ready`, so either load order works; the hook keeps the last registration per `id`. No pre-hook change (4 KB budget): a plugin that registers before the hook simply registers again on `ready`.

```ts
interface PluginRegistration {
  id: string; label: string; api: 2; order?: number;
  panel?: () => PluginContent | null;                                  // app-level panel
  inspector?: (ctx: PluginContext) => PluginContent | null;            // per selected component
  onAction?: (actionId: string, value: string | undefined, ctx: PluginContext | null) => unknown;
}
interface PluginContext { componentId: string; name: string; viewModel: object; host: Element | null; version: 1 | 2 }
```

**D2 Content shape.** `PluginContent = { summary?: string; sections: PluginSection[]; actions?: PluginAction[] }`, `PluginSection = { title: string; rows?: { label: string; value: unknown; hint?: string }[]; table?: { columns: string[]; rows: unknown[][] } }`, `PluginAction = { id: string; label: string; choices?: string[]; value?: string }` (a choice list renders as a select plus a button). Values go through `sanitizeForTransport`; text is always rendered as text. Limits: 20 sections, 200 rows per section, 200 table rows, 64 KB per plugin per pull (beyond: content cut and `truncated: true`).

**D3 Calls on pull, never on a timer.** `getPluginPanels()` calls every `panel()`; `getPluginSections(componentId)` builds the context from the controller registry and calls every `inspector()`. Each call is in try/catch and timed with `performance.now()`; a throw gives `{ error }` for that plugin only; a call over 50 ms adds `slowMs` so the UI can say so. The inspector pulls plugin sections only when the inspector shows a component, and plugin sections start collapsed, so `inspector()` runs only for an expanded section (the section header shows "plugin" until expanded).

**D4 Push only the list.** Registry changes (register, unregister, legacy events) emit `plugins-changed` with `{ ids: string[] }` through `stream.ts`; the UI then re-pulls. Plugin content itself is never pushed. A "Refresh" button re-pulls on demand.

**D5 Legacy events.** `aurelia-devtools-panel-data` details are normalised as today into a static `panel` returning the stored content (`rows`/`sections`/`table` map onto D2). `panel-remove` and `panel-clear` unregister. The old normaliser code moves to `plugins.ts` unchanged in behaviour.

**D6 Built-ins.** Registered by the hook itself with ids `au:i18n`, `au:dialog`, `au:validation`, only when the service exists:
- i18n: `resolverInstance` of `getByName(root container, 'I18N')` (no `get`). Panel rows: Current locale, Available locales (`i18next.options.supportedLngs` without `cimode`, else `Object.keys(i18next.store.data)`), Fallback (`i18next.options.fallbackLng`), Namespaces (`i18next.options.ns`). Action "Change locale" with the locales as choices calls `setLocale(value)` (promise not awaited; the panel re-pulls on the `i18n:locale:changed` message seen by the existing publish patch, else after the action returns).
- dialog: `IDialogService` instance; panel table "Open dialogs" columns Component, Modal, Lock, Order (array index); empty: "No open dialogs".
- validation: inspector only. The controller is found as an own property of the view-model whose value has `validate` (function), `addObject` (function) and `results` (array), all public names. Section rows: Errors (count), one row per invalid result "property: message", Objects (count of `objects`). Action "Validate now" calls `validate()`.
Each built-in is a small module with a pure function from a fake service to `PluginContent`, unit-tested without Aurelia.

**D7 Inspector UI.** After the last built-in inspector section, one section per plugin that has `inspector`, title = label, a muted `plugin` badge, collapsed by default, remembered with the existing section-expansion pref. Content renders through a new shared `<plugin-content>` element: rows as read-only `<property-list>`, tables as a plain `<table>` with `scope=col` headers, actions as text buttons (and a `<select>` for choices). Errors use `<state-notice>` with Retry: "<label> failed: <message>". Slow: muted "Took <n> ms".

**D8 Plugins tab.** Tab "Plugins", last, rendered only when `getPluginPanels()` returns at least one panel; added or removed on `plugins-changed`. A removed tab that was active falls back to Components with the announcement "Plugins tab closed: no plugin panels on this page.". Inside: `<split-pane>` with a `role=listbox` "Plugin panels" (label, sorted by `order` then label) and the selected panel's `<plugin-content>`, a "Refresh" button (title "Ask the plugin for fresh data").

Answered by the user 2026-12-04: the Plugins tab is always shown, last. With no plugin panel it shows "No plugin panels on this page", what plugin panels are, a register example and a "Plugin API documentation" link (the GitHub user guide, Plugin API section). The show/hide logic, its retry and the "Plugins tab closed" announcement are gone; the tab reloads itself when it becomes active, after detection, on `plugins-changed`/`app-started` and after navigation.

**D9 Security.** Plugin functions are page code and already run in the page; the extension only calls them when the user looks. Action ids and values come from the UI as JSON-embedded strings (eval rules §4.1). Nothing plugin-provided is evaluated in the extension.

## Contracts (`src/shared/types.ts`, block `// plugin-api-v2`)

```ts
export interface PluginRow { label: string; value: unknown; hint?: string }
export interface PluginTable { columns: string[]; rows: unknown[][] }
export interface PluginSection { title: string; rows?: PluginRow[]; table?: PluginTable }
export interface PluginAction { id: string; label: string; choices?: string[]; value?: string }
export interface PluginContent { summary?: string; sections: PluginSection[]; actions?: PluginAction[]; truncated?: true }
export interface PluginResult { id: string; label: string; order: number; builtIn: boolean; content?: PluginContent; error?: string; slowMs?: number }
export type PluginActionResult = { ok: true } | { error: string };
// HookEventKind gains 'plugins-changed' (payload { ids: string[] })
```

Hook methods: `getPluginPanels(): PluginResult[] | { error }`, `getPluginSections(componentId): PluginResult[] | { error }`, `runPluginAction(pluginId, actionId, value?, componentId?): PluginActionResult`.

## Data flow

Page plugin -> `aurelia-devtools-plugin-register` -> hook registry -> (`plugins-changed` push) -> UI pulls `getPluginPanels` / `getPluginSections` -> `<plugin-content>`; actions: UI -> `runPluginAction` -> plugin `onAction` -> UI re-pulls.

## Aurelia 1 vs 2

Page API, legacy events, inspector sections and the Plugins tab work on both (the context carries `version`). Built-ins register only on Aurelia 2; on an Aurelia 1 page they are absent (no "not supported" text, because nothing would be shown).

## Performance budget

| Item | Budget | Check |
|---|---|---|
| No plugin registered | zero calls; one event listener pair | unit |
| Provider call | reported when > 50 ms; never called on a timer | unit with a slow fake |
| Payload per plugin per pull | ≤ 64 KB, else cut with `truncated` | unit |
| Inspector selection with plugin sections collapsed | no provider call | unit |

## Risks / Trade-offs

- [A public API is hard to change] -> `api: 2` in every registration; unknown fields ignored; documented as experimental in the guide until a plugin author confirms it.
- [Plugin code throws or is slow] -> per-plugin error and slow notes; other sections unaffected.
- [Fixture packages ripple into router and tree e2e] -> the new route is opt-in (`/forms`) and the plugin elements render only there; route-count assertions are updated in the same commit.
- [Built-ins rely on public names that a future Aurelia version might rename] -> each built-in checks shapes and is skipped silently when they do not match.

## Open Questions

- Visibility of the Plugins tab when nothing registered: see roadmap round 6 ASK USER; the default is "only when a panel exists".

## Changes while building

- **`getPlugins()` added.** Collapsed inspector headers and the Plugins tab decision need the plugin list without running plugin code, so the hook lists `{ id, label, order, builtIn, hasPanel, hasInspector }` without calling anything. `getPluginSections(componentId, ids?)` calls only the expanded plugins. The Plugins tab shows when a plugin has a panel, even if its `panel()` later returns `null` ("Nothing to show.").
- **The tab check.** The panel asks for the list after detection (up to five more times, one second apart, while the hook is not installed yet), on `plugins-changed` and `app-started` and after navigation. The Plugins tab pulls panels only while it is shown.
- **Built-in service access.** A new `registeredInstance(container, name)` in `src/hook/di.ts` reads the created instance from the resolver map and follows one alias (`IDialogService` is an alias of the `DialogService` singleton). `IValidationController` is registered with `registerFactory` and is not in the resolver map, so Validation is offered when an `IValidator` registration exists. `objects` is a Map in rc.2.
- **Legacy events.** The old normaliser is replaced by a small mapping (`rows|entries|items`, `sections|blocks|groups`, `label|name`, `value|text|details`, top-level `table`) into D2 content, which then goes through the same caps and sanitizing; `icon`, `status`, `data` and `raw` are dropped because nothing shows them.
- **Fixture behind `?plugins`.** The packages are installed, but i18n, validation, dialog, the `/forms` route and the Cart plugin are registered only with `?plugins`, so no existing e2e or route count changed.
- **Row hints** are carried in the contract but not shown yet (backlog #36).
- **The inspector header badge** uses the existing muted `section-count` style; plugin sections are not shown in a stale (read-only) inspector.
