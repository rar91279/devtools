## Why

Round 82, user decision 2026-12-21: top finding 2.3 and the remaining Router small finding 3.49 of `docs/team/tab-review-2026-12-21.md` (3.48 and 3.50 were built in round 81), plus the noise-pass result NR1 (`docs/team/backlog.md` "Round 82").

## What Changes

- 2.3 Selecting an older History row shows the route that navigation went to. Today `selectHistory` matches only active nodes, so the detail stays on the current route. When no active node has the item's path, it falls back to the existing `routeForPath()` (a Check-match dry run, no navigation); with no match it announces "No route matches this navigation now." and leaves the detail as it is.
- 3.49 / NR1 The Path header row goes. The Navigate row starts with the current path button (same action, "Select the current route"); the URL and the title (without quotes) go into that button's title; the "navigating" dot follows it while a navigation runs. One row less, nothing new visible.

## Capabilities

### Modified Capabilities
- `panel-router-tab`: History selection and the current-route header.

## Impact

`src/panel/tabs/router-tab.*`, unit specs, e2e selectors that read `.router-header`, `.router-title`, `.router-url` or "Title …" text, docs lines and Antora Router page. 0 hook bytes (`testRoute` exists). Aurelia 1 and 2 alike (both have `testRoute`).
