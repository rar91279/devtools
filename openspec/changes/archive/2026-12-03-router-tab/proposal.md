# Proposal: router-tab

Roadmap feature: **6. `router-tab` (P2)** in `docs/team/roadmap.md`. Vue equivalent: the Vue Router tab.

Depends on:
- `main-world-early-hook` (feature 1): `getAppRecords()` roots in `src/hook/apps.ts`, `src/hook/di.ts` `getByName`. `controller-component-tree` (feature 3): `stream.ts` push of `HookEvent`s, `setStreaming`, `walkControllers`.
- `aurelia-panel-shell` (feature 2): `panel.html`, `tab-bar`, `split-pane`, `state-notice`, the Router tab placeholder `src/panel/tabs/router-tab.*`.
- `controller-component-tree` (feature 3): `aui-N` component ids and selection in the Components tab.
- `overlay-highlight-and-reveal` (feature 4): the shared `highlight-source.bind="componentId"` attribute on active route rows for hover/focus highlight (its requirement "One shared highlight helper"; no direct `highlight` call).
- `app-timeline-tab` (feature 5): it deletes the dead `installRouterEventTap`, and its `EventAggregator.publish` patch is the only source of Timeline Navigation rows (its D5). This change writes no Timeline rows.

## Why

Route information today is guesswork. `extractRouteInfo` in `src/hook/install.ts` reads v1-style view-model props (`$params`, `routeConfig`) that `@aurelia/router` never sets. `installRouterEventTap` is dead code: it reads `hooks.Aurelia`, which is never assigned, and uses a DI key that does not exist (capabilities §4, §12 defect 2). `@aurelia/router` exposes everything a Vue-Router-class tab needs through public, mangling-safe members: `IRouter.routeTree`, `isNavigating`, `currentTr`, `load()`, `ICurrentRoute`, `IRouteConfigContext.childRoutes` and the `au:router:*` event channels (capabilities §5).

## What Changes

- New hook module `src/hook/router.ts`. It finds `IRouter` by `friendlyName` and returns a JSON `RouterSnapshot`: status, current-route header, `RouteNodeInfo` tree with active and configured-but-inactive routes, and `isNavigating`. It also exposes `routerLoad(path)`.
- `install.ts` gets a new call `router.installRouterTaps(getAppRecords(), emit)` at install and on `app-started`, so the tap also works without a pre-hook. The tap subscribes to the `au:router:navigation-start|end|cancel|error` channels through the real `IEventAggregator` and only pushes `navigation` `HookEvent`s for Router History. It writes no Timeline rows: those come from `app-timeline-tab`'s `publish` patch.
- Additions to the `types.ts` contract: `RouteNodeInfo.componentId?`, `RouteNodeInfo.id`, and the `getRouterSnapshot` / `routerLoad` hook members. All of them are additive. History durations use the `HookEvent.t` every pushed event already carries.
- `SidebarDebugHost` gains `getRouterSnapshot()` and `routerLoad(path)` eval wrappers.
- The panel Router tab (`src/panel/tabs/router-tab.*`) is implemented per `docs/team/ux/router-tab.md`. It has a current-route header, a Navigate bar, Routes/History sub tabs, the route tree, route detail, "Select in Components", and the no-router, unsupported, loading, error, stale and narrow states.
- The e2e fixture gains `@aurelia/router` with routes `''` (home), `about` and `users/:id`, plus a `?noRouter` query flag that skips router registration.
- Not changed: the old sidebar `getRouteInfo` / `extractRouteInfo` path and the `history` wrap that the Timeline uses for v1.

**v1 behaviour:** the Router tab shows "Not supported in this version". Navigation is still recorded in the Timeline Navigation layer through the `history` wrap that `app-timeline-tab` owns. **`router-direct`:** same "Not supported in this version" state. The v1 sidebar keeps working as before.

## Capabilities

### New Capabilities
- `router-inspection`: page-side hook contract for the router. It covers snapshot of the route tree and current route, the navigation event stream, and programmatic navigation.
- `panel-router-tab`: the Router tab UI in the Aurelia panel. It covers the header, Navigate bar, route tree, history, route detail, the link to Components, and the empty, error and unsupported states.

### Modified Capabilities
- None. There are no specs in `openspec/specs/` yet. The Timeline Navigation layer and its rows belong entirely to `app-timeline-tab` (requirement "Navigation layer rows"). The shell method `selectComponent(componentId)` is specified by `controller-component-tree`.

## Impact

- Code: + `src/hook/router.ts`. In `src/hook/install.ts`, new call sites for `installRouterTap`, `getRouterSnapshot` and `routerLoad`. `src/shared/types.ts` gets a router block. `src/sidebar/sidebar-debug-host.ts` gets two methods. `src/panel/tabs/router-tab.{ts,html,css}` is filled in. There is a small shared CSS addition for history rows if the timeline row class is not shared yet.
- Fixture: `e2e/fixtures/aurelia-app` adds the dependency `@aurelia/router@2.0.0-rc.2` (same version as `aurelia`), three route components and `<au-viewport>`. The fixture's existing components and selectors stay on the home route, so existing e2e stays green.
- Tests: unit `tests/hook-router.spec.ts` and `tests/router-tab.spec.ts`. Playwright `e2e/tests/router.spec.ts`.
- No new permissions, no new tokens, no new dependencies in the extension itself.
