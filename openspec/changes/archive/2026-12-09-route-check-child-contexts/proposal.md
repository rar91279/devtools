## Why

On Aurelia 1, Check match on `/reports/q2` names every level ("Matches reports/:quarter · quarter = q2"); on Aurelia 2 the same check stops at `reports` and leaves the rest unchecked, so the v2 Router tab answers less than the v1 one. Closes backlog #54.

Roadmap feature id: `route-check-child-contexts` (roadmap "Next: round 29", item 3). Dependencies: none (build order after `inactive-components`).

## What Changes

- Aurelia 2 `testRoute` follows the Aurelia 1 rule: when the matched route is open, the open route node's child config context checks the rest and its answer becomes `child`, level by level; when it is not open, `rest` stays and the panel says "open reports to check q2", as on Aurelia 1.
- Recognizers only: no navigation, no load, no new router created.
- The v2 fixture's `report-page` gains `:quarter` child routes and a viewport, mirroring the v1 fixture.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `router-inspection`: MODIFIED "Child routes in the route test" (Aurelia 2 joins).
- `panel-router-tab`: ADDED "Check match on an Aurelia 2 child route".

## Impact

`src/hook/router.ts` (`testV2`), `src/shared/types.ts` (`RouteTestResult.child` comment), `src/panel/tabs/router-tab.ts` only if a branch assumes no v2 `child`, unit tests, v2 fixture `pages/report-page.ts|html` and new `pages/report-quarter.ts|html`, Router e2e, Router docs screenshots, guide Router "Check match", Antora `router.adoc`. No permission, dependency or pre-hook byte; not a recording path.
