# Design

## Context

HEAD `6ef4acb` (product code as `bc19273`; names binding, lines not). `testV2` (`router.ts:422-438`) asks the root `routeConfigContext.recognize(path)` and returns only `rest`. `testV1` (:441-453) asks the open route's child router and fills `child`. The panel (`router-tab.ts` `levelsOf` :79-83, `describeTest` :88-) already renders levels and "open <route> to check <rest>" for both versions. The Router snapshot reads each `routeTree` node's `context.routeConfigContext` (`router.ts:220-227`); `RouteContext.recognize(path)` is public (`route-context.ts:1198`). The v1 fixture has `reports/:quarter` (`report-page.js:11`); the v2 fixture has no child routes.

## Decisions

**D1 Descent.** After the root recognizer matches, `testV2` looks for the open `routeTree` node whose route config is the matched one (walked from `router.routeTree.root`, as `buildTree` walks it). If found and `rest` is not empty, it calls that node's `context.routeConfigContext.recognize(rest)` and builds the child level the way the root level is built (`route`, `params`, `query`, `redirectTo`, its own `rest`), then repeats with the child's open node. If the route is not open, `rest` stays and `child` is absent. If the root recognizer already consumed the whole path (eagerly configured children), nothing changes.

**D2 Errors.** A recognizer that throws on a child level gives that level's error in the result (the shape the root level already uses), never a thrown call. All page-facing code stays inside `try` and rethrows the page's own error unchanged where the existing code does.

**D3 Types and panel.** `RouteTestResult.child`'s comment drops "Aurelia 1:". `describeTest` and `levelsOf` need no change unless a v2-only branch assumes no `child` (the first unit test of the panel shows it).

**D4 Fixture.** v2 `report-page` gains `static routes = [{ path: ':quarter', component: ReportQuarter }]` and an `<au-viewport>`; new `report-quarter` shows the quarter; one hint line in `report-page.html` says Check match `/reports/q2` here. The first task greps the e2e suite for tests that count routes, rows or components on `/reports` and for Router screenshots; they move in the same commit group (ASK USER default: the fixture gains the routes).

## Build notes

- The risk held: after navigation the open `reports` node keeps `context.routeConfigContext`, and its `recognize('q2')` answers `:quarter` (e2e 4c).
- The open node is found by path, not by config identity: an rc.2 route node with child routes has the path `reports/*$$residue`, the router's residue route. The Router snapshot now strips that suffix too; before, the tree row read `reports/*$$residue` and its child `reports/*$$residue/:quarter`, so Check match could not select it.
- D2: the child error goes on the child level as `error` (a new optional `RouteTestResult` field); the panel reads "Matches reports · reports could not check q2: boom".
- 2.1: no e2e counted routes or rows on `/reports`; `router.png` came out identical (the inactive `reports` lists no children), `router-history.png` differed only in timestamps and was not committed.

## Risks

That `routeTree` nodes keep `context.routeConfigContext` on a child route after navigation in rc.2 is read from source; the e2e on the fixture decides, and if the context is missing the level falls back to `rest` (no wrong answer).
