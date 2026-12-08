# Design

## Context

HEAD `f4d8913` (names binding, lines not).

- `router-v1.ts` `routeNodes` (:68-93) builds one `RouteNodeInfo` per configured route; for the active one it reads the viewport instruction's `component.viewModel` (:73) but sets no `componentId`. Child routers recurse through `vpi.childRouter` (:89).
- `buildV1Snapshot(router, roots, deps, sources)` (:107) gets `deps = { sanitize, win }`; `router.ts` calls it at :276 (sources) and :296 (snapshot) with the shared `SnapshotDeps`, which already hold `getInstanceId` (used for v2 at :225).
- `component-extras.ts` `extractRouteInfo` (:82-130) reads `viewModel.routeConfig` (:108) and only on Aurelia 2 asks `router.componentRoute(getRouterSnapshot(...), getInstanceId(controller))` (:114-119).
- `router-tab.ts` `showComponentRoute` (:608-619) selects the node whose `componentId` matches, else the current route with the announcement.

## Decisions

**D1 Node id.** In `routeNodes`, for an active node take the first viewport instruction's `controller` (aurelia-router sets `viewPortInstruction.controller` once the route's component is created; `v1RoutedComponents` reads the same field) and set `componentId: deps.getInstanceId(controller)` when there is a controller. Inactive nodes and an active node before its controller exists get none. `Deps` gains `getInstanceId?: (controller) => string`; both call sites pass it.

**D2 Route section.** `extractRouteInfo` keeps `routeConfig` first (an app that sets it keeps its answer, ASK USER default yes); otherwise it calls `componentRoute` on both versions (the `detectControllerVersion(controller) === 2` check goes). Params fill only when `$params`/`activationParams` gave none, as today.

**D3 Panel.** No panel change: Show in Router already matches `componentId`.

## ASK USER (recorded default)

- `routeConfig` set by the app still wins over the router tree. Default: yes.

## Measurement

Not a recording path: one `getInstanceId` per active node per snapshot. No measurement.

## Risks

- A route whose viewport instruction has no `controller` yet (navigation in flight) shows no id until the next snapshot; the Route section then reads as before.
