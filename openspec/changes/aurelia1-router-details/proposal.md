## Why

Aurelia 1 router exploration (`docs/team/explore-round-21.md` §7):

- Bug (read from the code): on any v1 URL with a child segment, the Router tab shows no active route and drops the child router's rows. aurelia-router recognizes such a path through `_childRecognizer`, whose entry is a JSON clone (`route: '<path>/*childRoute'`, `hasChildRouter: true`, aurelia-router.js:716-728), and stores that clone as `currentInstruction.config` (:868); `routeNodes` compares `instruction.config === cfg` (`src/hook/router-v1.ts:64`). The unit test fakes the original config and the v1 fixture has no child router.
- Check match asks the app router only and drops the rest of the path: `reports/q1` answers "Matches reports" on v1 (`testV1`, `router.ts:439-446`), and `users/2/posts` answers "Matches users/:id" on v2 (`testV2` drops `residue`).
- On Chrome's Performance track, v1 Router entries are zero-width `pushState`/`replaceState`/`popstate` marks (`timeline.ts:569-576`) while v2 has one span per navigation, and the v1 `router:navigation:*` publishes appear on the Messages track (`timeline.ts:355-358`), against spec "Messages track" ("non-router channel"). `recordV1Navigation` already builds the v2-shaped events.

Roadmap feature id: `aurelia1-router-details` (roadmap "Next: round 21", item 4; round 19 "Candidates after round 19": child-router Check match on v1, v1 Router spans; architecture R21-4).

## What Changes

- The v1 snapshot marks a route active under a child URL and nests its child router; the wildcard param is not listed.
- `testRoute` returns `child` (v1, the active child router's answer) and `rest` (the part no router checked; v1 and v2).
- The Router tab's Check match line names nested matches and the unchecked rest, and selects the deepest matching row.
- v1 Performance track: one Router span per aurelia-router navigation; no Router marks for history calls; no Messages entries for router channels.
- v1 fixture: `report-page` gets a child router (`''`, `:quarter`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `router-inspection`: ADDED "Aurelia 1 active route under a child URL", "Child routes in the route test".
- `panel-router-tab`: ADDED "Nested Check match result".
- `performance-track`: MODIFIED "Aurelia 1 tracks".

## Impact

`src/hook/router.ts`, `src/hook/router-v1.ts`, `src/hook/timeline.ts`, `src/shared/types.ts` (`RouteTestResult`), `src/panel/tabs/router-tab.ts`; tests `hook-router.spec.ts`, `router-tab.spec.ts`, `hook-timeline.spec.ts`, `hook-instance-registry.spec.ts`; v1 fixture (`report-page` child router, two small pages); `e2e/tests/aurelia1-devtools.spec.ts`; `docs/user-guide.md`, roadmap parity table. No new permission, dependency or pre-hook bytes.
