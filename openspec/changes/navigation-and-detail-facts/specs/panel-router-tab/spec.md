## MODIFIED Requirements

### Requirement: Navigation history
The History sub tab SHALL list one row per navigation id in start order, updated in place when the navigation ends. Each row SHALL show the time, the path and Details: "Navigating…" while it runs; when it ended the duration, "redirected from <path>" and "by <trigger>" ("link or code", "back or forward"), joined by " · "; "cancelled" or "failed: <message>" otherwise. There SHALL be no Id or Kind column. The sub-tab label SHALL show the number of rows.

#### Scenario: Start and end rows
- **WHEN** the page navigates to `/users/2`
- **THEN** the History list has one row for `users/2` whose Details start with a duration in ms and end with "by link or code"

#### Scenario: Error row
- **WHEN** a navigation to `/users/fail` fails
- **THEN** the History list has one row whose Details read "failed: <message>"

#### Scenario: Page load first
- **GIVEN** the user typed `/old-users` into the address bar, with or without DevTools open
- **WHEN** the History list fills
- **THEN** it has a `page load` row with path `/users/1` and Details "page load · redirected from /old-users"; without a redirect Details read "page load". The hook sends this `page-load` navigation event once, when streaming is on and the pre-hook's `pageLoad` exists, with the page load's time

#### Scenario: In-app redirect on the end row
- **GIVEN** an in-app navigation to `/old-users`, which a redirect route moves to `/users/1`
- **WHEN** the `end` event arrives
- **THEN** the navigation's row shows path `users/1` and Details "<n> ms · redirected from /old-users · by link or code". On Aurelia 2 the router tap reads it from `navigation-end`, whose `finalInstructions` differ from `instructions`; on Aurelia 1 from `router:navigation:success`, whose instruction differs from the router's `currentInstruction` (aurelia-router reports a redirect's success on the original instruction)

#### Scenario: Empty history
- **WHEN** no navigation events have arrived
- **THEN** the History sub tab shows "No navigations yet. Navigate in the page or use the Navigate field."

#### Scenario: Running navigation [unit]
- **WHEN** a `start` event for id 4 arrives and no end yet
- **THEN** the row for id 4 reads "Navigating…" in Details, and after the `end` event the same row shows the duration

### Requirement: Route detail
Selecting a route SHALL show its details in read-only facts lists (see `devtools-panel` "Detail facts"): Route (path; finalPath only when it differs from path; component; title only when it differs from the header name; each only when set), Params, Query params and Data, each section only when it has entries, values without quotes. With no manual selection, the deepest active route SHALL be selected automatically after each navigation.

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

#### Scenario: No repeated route facts [unit]
- **WHEN** a route with path `about`, finalPath `about` and title equal to its header name is selected
- **THEN** the Route facts have no finalPath and no title row
