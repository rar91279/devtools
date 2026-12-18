## ADDED Requirements

### Requirement: Router counts in the status bar
The status bar SHALL show "N routes" on the Routes sub tab and "N navigations" on the History sub tab, and the route search match item ("N matches", then "k of N" after a step) while Find route has text. The Router toolbar's Refresh SHALL show only on the Routes sub tab.

#### Scenario: Routes [unit]
- **WHEN** the Routes sub tab shows a tree of 6 routes
- **THEN** the status bar reads "6 routes" and Refresh is shown; on History it is not

## MODIFIED Requirements

### Requirement: No-router empty state
When no app of the inspected frame has a router, the Router tab SHALL NOT be in the tab list (see `devtools-panel` "Tabs the page can use"). When the tab is still shown while that is unknown and the snapshot status is `no-router`, the tab SHALL show the normal notice "No router registered", not an error, without header, Navigate bar, sub tabs or tree.

#### Scenario: Fixture without router
- **WHEN** the fixture is loaded with `?noRouter`
- **THEN** the panel has no Router tab

#### Scenario: Snapshot says no router [unit]
- **WHEN** the Router tab is active and `getRouterSnapshot` answers `no-router`
- **THEN** the text "No router registered" is visible, there is no `role=tree` and no `role=alert`

### Requirement: Route search
While the Routes sub tab is shown, a search row under the sub tabs SHALL hold a search box (`aria-label` and placeholder "Find route", `aria-describedby="status-match"`) and, while it has text, previous and next buttons; the match count SHALL be in the status bar. Typing SHALL filter the tree in place, case-insensitively, after 150 ms, on path text, component name and badge words, keeping ancestors of matches visible.

#### Scenario: Filter by text
- **WHEN** the user types `user` in "Find route" on `/users/1` (bridged panel e2e)
- **THEN** the treeitem `users/:id` is visible, `about` is not, and the status bar match item shows the number of matches

#### Scenario: No match
- **WHEN** the user types `xyz`
- **THEN** the tree area shows `No routes match "xyz".` with a "Clear search" button, previous and next have `aria-disabled="true"`, and the detail keeps the selected route

#### Scenario: Snapshot refresh keeps the filter
- **WHEN** a filter is applied and a navigation refreshes the snapshot (unit test with a fake host)
- **THEN** the filter stays applied and the match item reflects the new tree

### Requirement: Route detail
Selecting a route SHALL show its details in read-only facts lists (see `devtools-panel` "Detail facts"): Route (path, finalPath, component, title, each only when set), Params, Query params and Data, each section only when it has entries, values without quotes. With no manual selection, the deepest active route SHALL be selected automatically after each navigation.

#### Scenario: Params of the selected route
- **WHEN** the page is on `/users/2` and the user selects the `users/:id` treeitem
- **THEN** the region "Params" lists `id` with the value `2` without quotes, and the region "Route" contains `users/2` and `user-detail`

#### Scenario: No empty sections [unit]
- **WHEN** a route without params, query or data is selected
- **THEN** there is no "Params", "Query params" or "Data" region and no "No params" text

#### Scenario: Read-only values
- **WHEN** the route detail is shown
- **THEN** no value in it is editable

#### Scenario: Stale selection
- **WHEN** the user selected `users/:id` and the page then navigates to `/about`
- **THEN** the detail keeps the last values, shows "Route is no longer active" and a "Select current route" button that selects `about`
