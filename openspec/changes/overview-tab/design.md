## Context

Code read on HEAD `b5792b35`.

- Hook: `getApps: () => getApps(window, pre)` exists (`src/hook/install.ts:558`) and returns `AppSummary { version, host, startedAt }` per app record; no panel code calls it yet.
- Per-app readers already exist: `findRouter(records)` (`src/hook/router.ts`, takes any record list), `builtInPlugins(records)` (`src/hook/plugins/builtins.ts`, i18n, dialog, validation), the store discovery loop in `createStoreInspector().discover()` with the private `storesOf(registry)` (`src/hook/store.ts`).
- `getComponentTreeV2` returns one top-level node per app, built from the same records in the same order.
- Panel: `PANEL_TABS` in `src/panel/panel-app.ts`; the last active tab is remembered with Components as the fallback; `selectComponent(id)`, `showTab(id)` and the cross-tab entry points exist.

## Decisions

**D1 Verify first.** On the `?twoApps` page (item 1), check in a unit or the e2e that `getApps()` and `getComponentTreeV2().apps` list the apps in the same order with the same count, on both fixtures (v1 only if item 1 built its second app). If they differ, the counts come from matching `host` instead of the index; record in Results.

**D2 Hook growth, measure first.** Record `build/hook.js` before. `getApps` adds per record:
- `router: boolean` = `!('status' in findRouter([record]))`;
- `stores: string[]` from a per-record helper split out of `discover()` (the loop body moves into an exported `appStores(record, getByName)`; `discover()` calls it, so no logic is copied);
- `plugins: string[]` = `builtInPlugins([record]).map(...)` with the plugin's shown name.
Budget 350 bytes; over it, drop `plugins` from the hook and read the Plugins tab's page-wide list instead, recorded in Results.

**D3 Panel side.** `OverviewTab` reads `getApps`, `getComponentTreeV2` (cached: the Components tab's read is reused if the debug host already caches it; otherwise one read) and `getRouterSnapshot` (route count of the one router, shown on the app whose `router` is true) when shown and on `tree-changed`. Counts walk the app's node once: custom elements and custom attributes by `kind`. Getters prepare every shown string (CLAUDE.md: no complex template expressions).

**D4 Layout.** A plain list of app cards in the tab's own scroll area, labels and values in a two-column `dl` (tokens only, `--space-*`, container queries if it needs to wrap). Buttons: "Show root" (text-btn, Components-header style) on each card; router and store values as text-btn links to their tabs when present. With no app the tab shows the shared "No Aurelia app" empty state.

**D5 Tab position.** `{ id: 'overview', label: 'Overview', title: 'Overview: each Aurelia app on this page, with its version, router, store, plugins and component counts (Alt+[ / Alt+] to switch tabs)' }` first in `PANEL_TABS`. The remembered tab and the Components fallback stay, so existing users and tests still open on their tab. Whether the panel should open on Overview by default is a user question (roadmap ASK USER), not built.

**D6 Docs.** Guide section "Overview tab", Antora `overview.adoc` added to the nav before Components, one screenshot from `e2e/docs/screenshots.spec.ts` on `?twoApps`.

## Results

- D1: `getApps()` and `getComponentTreeV2().apps` list the apps in the same order and count on `?twoApps` on both fixtures; the e2e "Overview (Aurelia 2|1)" finds `second-app` on App 2 and Show root selects it. Cards match tree roots by index.
- D2: `build/hook.js` 247,964 bytes before, 248,068 after (+104, budget 350); `plugins` stays in the hook. `getApps` takes an optional per-record callback that `install.ts` fills, so `apps.ts` imports nothing new; `appStores` is exported from `store.ts` and `discover()` calls it.
- D3: plugins show the Plugins tab's labels (i18n, Dialogs, Validation). The route count goes on the first app with a router, the one `getRouterSnapshot` reads; `getRouterSnapshot` is read only when some app has a router. Template controllers are not counted as custom attributes.
- D4: card values use `text-btn` for Show root and the router and store links; no "No Aurelia app" state-notice inside the tab (the panel shows its own notice and no tabs without an app), only a plain "No Aurelia app on this page" line for an empty list.
- D6: `docs/antora/modules/ROOT/images/overview.png` from `e2e/docs/screenshots.spec.ts` ("overview"), on `/?twoApps`; `getApps` added to the e2e panel bridge.

## Risks

- One more tab can push a tab into the "More tabs" menu at the default width; the "Default width" e2e covers it.
- `getApps` growth touches the store module; the store tests run with it.
