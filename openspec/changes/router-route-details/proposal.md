# Proposal

## Why

The Router tab shows the route tree, params, query and data, but not how a route is configured: viewport, transition plan, redirects, fallbacks, whether it is lazy, or which router hooks (`canLoad`, `loading`, `loaded`, `canUnload`, `unloading`) run for it. Developers debugging a guard or a lazy route still have to read code to find this. Angular DevTools shows it in its Router tree (R-2..R-5 in `docs/team/angular-devtools-analysis.md`), and the Project Owner adopted it as **A7 `router-route-details`** (roadmap "Next: inspired by Angular DevTools", item 5, P2, S-M).

Dependencies: the archived `router-tab` change (capabilities `router-inspection`, `panel-router-tab`), `overlay-highlight-and-reveal` (`component-source-navigation`, `inspect()` through `inspectedWindow.eval`) and the shared `tree-view` filter. The A7 spike in `docs/team/aurelia-capabilities.md` §13 covers only A2, A3 and A5, so it does not reduce A7's scope. The UX spec is `docs/team/ux/router-route-details.md`.

## What Changes

- Hook snapshot: each `RouteNodeInfo` gains `config` (`viewport`, `transitionPlan`, `caseSensitive`, `nav`, and `id`, `redirectTo`, `fallback` when set), `lazy`, and `hooks`. `hooks` lists the router hooks that are implemented, by the component or by `@lifecycleHooks` classes. It is `null` while a lazy route has not loaded. Lazy routes that have not loaded show their configured path instead of `(lazy)`.
- New hook method `getRouteSource(routeId, target?)` and host call `openRouteSource(routeId, target?)`. They open the route component, one hook function or a function fallback in Sources through `inspect()`. The page resolves the function. The UI sends only the route id and a hook index. Reading hooks or sources never triggers a lazy import.
- Router tab, tree: a search row (find box, `n / m` count, previous and next, Enter and Shift+Enter cycle and wrap) and a "Full path" toggle stored per viewer. Rows get a `lazy` badge, a `(not loaded)` badge and a `→ target` badge for redirects.
- Router tab, detail: Config and Hooks sections, Open in Sources on the toolbar and on each hook row, an inline error when opening fails, and per-section errors with Retry.
- Router tab, keyboard: Ctrl/Cmd+F focuses route search and Alt+O opens the selected route's component in Sources. Both are bound on `window` and act only while the Router tab is visible. Alt+F, Ctrl+Shift+F, F3 and Ctrl+G stay unbound.
- Bug fix: the inspector's window-level Alt+E/O/S shortcuts no longer act while the Components tab is hidden. Today Alt+O in another tab opens the Components selection in Sources.
- The e2e fixture gets a lazy route, a redirect route, a `canLoad` hook on `UserDetail` and one `@lifecycleHooks` class.

v1 behaviour: not supported in this version. Aurelia 1 and `router-direct` keep the existing "Not supported in this version" notice. The Alt+O fix applies to both versions because it is UI-only.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `router-inspection`: the snapshot carries route config, the lazy flag and the hooks. A new source-lookup method never triggers a lazy load. Lazy routes that have not loaded keep their configured path.
- `panel-router-tab`: adds route search with cycling, the Full path toggle, row badges, the Config and Hooks sections, Open in Sources, the tab's keyboard shortcuts and the narrow-layout rules for the search row.
- `component-highlight-ui`: a new requirement says the inspector shortcuts do nothing while their tab panel is hidden.

## Impact

- `src/shared/types.ts`: `RouteConfigInfo`, `RouteHookInfo`, new `RouteNodeInfo` fields, `AureliaHooks.getRouteSource?`.
- `src/hook/router.ts` (config, lazy, hooks, source lookup) and the wiring in `src/hook/install.ts`.
- `src/sidebar/sidebar-debug-host.ts`: `openRouteSource`.
- `src/sidebar/components/tree-view.ts`: an ordered `matchIds` list, shared with A9 `tree-search-cycling`.
- `src/sidebar/components/inspector-view.ts`: the hidden-tab guard.
- `src/panel/tabs/router-tab.{ts,html,css}`.
- `e2e/fixtures/aurelia-app`, `e2e/tests/router-hook.spec.ts`, `e2e/tests/router-tab.spec.ts`, a new real-DevTools spec `e2e/tests/router-devtools.spec.ts`.
- `docs/user-guide.md` (Router tab section) and `docs/team/architecture.md` §4 and §4.1 (new contracts).
- No new dependencies and no new tokens or custom elements.
