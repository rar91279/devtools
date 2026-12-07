# Design

## Context

aurelia-router 1.x (`e2e/fixtures/aurelia1-app/node_modules/aurelia-router/dist/es2015/aurelia-router.js`):
- No list of child routers; a Router knows its `parent` (:500, :633-636). A child router exists only for a loaded routed component with `configureRouter` (templating-router :180-182; :1447-1452) and is reachable through `currentInstruction.viewPortInstructions[name].childRouter` (:66, :76).
- `addRoute` pushes the original config to `routes` (:704) and `_recognizer` (:710), and for a non-empty path a JSON clone with `route: '<path>/*childRoute'`, `hasChildRouter: true` to `_childRecognizer` (:716-728). `_createNavigationInstruction` sets `config: first.config || first.handler` (:868), so after a child URL `currentInstruction.config` is the clone. Never call it (runs user `navigationStrategy`).
- The wildcard param is removed from lifecycle params (:22-27); the rest goes to the child (:85-102, :1246-1252, :1407-1420); `loadRoute` descends only when the component has a child router (:1407-1420).
- Array routes `['', 'home']` share one navModel (:302-314, :686-690): never compare by navModel.
- Events: `router:navigation:processing` with `{ instruction }` once per outer navigation (:2043); `success`/`canceled`/`error` then `complete` with the same instruction (:2104-2131); inner instructions publish only `child:complete` (:2134).
- Aurelia 2 `RouteConfigContext.recognize` returns `residue` (`@aurelia/router` index.dev.mjs:5621-5641).

Extension: `routeNodes` (`router-v1.ts:59-87`), `v1NavigationEvent` (:141-160); `testV2`, `testV1`, `testRoute` (`router.ts:417-460`); `spanNavigation` (`timeline.ts:277-303`), `recordV1Navigation` (316-341), `recordPublish` (353-387), `patchHistory` (557-588); `describeTest`, `test()`, `routeForPath` (`router-tab.ts:79-85, 807-822, 621-625`). Round 20 does not touch these files.

## Decisions

**D1 Snapshot.** A route row is active when `instruction.config === cfg`, or when `instruction.config?.hasChildRouter` and `instruction.config.route === trimSlash(cfg.route) + '/*childRoute'`. Its params drop `instruction.getWildCardName()` when `config.hasChildRouter`. Its child router nests as today.

**D2 testV1.** Recognize as today. When the match came from `_childRecognizer` (`params.childRoute` set), find the active child router: if `router.currentInstruction` is this route (D1 rule against the handler), take the first `viewPortInstructions[*].childRouter` that passes `isV1Router` and return `child: testV1(childRouter, params.childRoute)`; else return `rest: params.childRoute`. When the route is active and has no child router, also `rest`. Read `_recognizer`/`_childRecognizer` only (unmangled dist names).

**D3 testV2.** Set `rest` from `recognized.residue` when it is non-empty. No descent into child route contexts (not verified).

**D4 Result types.** `RouteTestResult` gains `child?: RouteTestResult` and `rest?: string`; `route` stays the top-level pattern, so `routeForPath` and Timeline → Router are unchanged.

**D5 Check match line and selection.** `describeTest` joins nested patterns with `/` and lists every level's params; `rest` with the route not open: "Matches <route> · open <route> to check <rest>"; open with no child router: "Matches <route> · <rest> is ignored: <route> has no child routes"; child with no match: "Matches <route> · no route in <route> matches <rest>"; child redirect: "Redirects to /<consumed>/<redirect>". `test()` selects the top-level row by `path === route`, then walks `child` through `node.children`, selecting the deepest found.

**D6 v1 Router spans.** In `recordV1Navigation`, after `v1NavigationEvent` returns an event: `if (track.on) spanNavigation(event.channel.slice(ROUTER_PREFIX.length), event)`. In `recordPublish`'s v1 branch, router channels no longer call `spanMessage`. In `patchHistory`, the `track.on` Router mark is removed; the Timeline Navigation layer keeps its rows. No `trigger` property (aurelia-router publishes none).

**D7 Fixture.** `pages/report-page.js` gets `configureRouter(config)` mapping `''` → `pages/report-summary` and `':quarter'` (name `quarter`) → `pages/report-quarter` with `PLATFORM.moduleName(…, 'reports')`; `report-page.html` gets `<router-view></router-view>` under `p.report-page`; two tiny pages. The top-level route list is unchanged.

## Copy

- `Matches reports/:quarter · quarter = q1`
- `Matches reports · open reports to check q1`
- `Matches about · x is ignored: about has no child routes`
- `Matches reports · no route in reports matches q1`
- `Redirects to /reports/<redirect>`
- Performance track: none new (`/users/1`, `/users/1 ✕`; tooltip `navigation /users/1`).
- User guide: drop "Router: Check match works on the app router only"; add the nested example and the "open … to check …" sentence; the Performance note reads "Aurelia 1: … Router entries span `router:navigation:processing` to success, canceled or error."

## Risks

- A v1 app without aurelia-router loses its Router marks on the track (as on v2): ASK USER round 21, default yes.
- `tests/hook-instance-registry.spec.ts:199-215` proves the v1 patch installs after `aurelia-composed` with a pushState Router mark; it publishes v1 router events instead. `tests/hook-timeline.spec.ts:937-944` is replaced.
- Multiple viewports with child routers: only the first is checked.
- The fixture's `reports` chunk gains rows on `/reports`; re-run `aurelia1-devtools.spec.ts` :556 and :632.
