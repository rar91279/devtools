## ADDED Requirements

### Requirement: Look of History rows
The path of a navigation SHALL start with a slash, "/" for the home route. Details SHALL get the free width and Path as much as the longest path needs, at most half of the row, unless the user set a width for Details or hid it. A path that is cut SHALL be readable on hover. A failed row SHALL be in the error colour, a redirected or cancelled one SHALL NOT.

#### Scenario: Failed navigation [unit]
- **WHEN** the navigation to `users/fail` failed
- **THEN** its row shows "/users/fail" and has the class of a failed row

#### Scenario: Home route [unit]
- **WHEN** the page navigates to the home route
- **THEN** its row shows the path "/"

### Requirement: History opens on what happened last
When History is shown with rows and none is selected, the newest navigation SHALL be selected. When the newest one is only the target of a redirect of the navigation just before it, that redirected navigation SHALL be selected. A new navigation SHALL NOT change the selection. When the user chose no row, the Routes view SHALL have its own selection back.

#### Scenario: After a guard redirect [unit]
- **WHEN** `/admin` was redirected by a guard to `/orders`, which has its own row, and the user opens History
- **THEN** the row of `/admin` is selected and the first line of the detail tells the reason

#### Scenario: Plain navigation [unit]
- **WHEN** the newest navigation is `/about`
- **THEN** its row is selected

#### Scenario: Back to Routes without a choice [unit]
- **WHEN** the user opens History, chooses no row and goes back to Routes
- **THEN** the route selected before is selected again, and without one Routes follows the open page

## MODIFIED Requirements

### Requirement: Navigation history
The History sub tab SHALL list one row per navigation id, newest first, updated in place when it ends. Each row SHALL show the time, the path and Details: "Navigating…" while it runs; when it ended the duration, "redirected from <path>" and "by <trigger>" ("link or code", "back or forward"), joined by " · "; "cancelled", with the reason when it is known, or "failed: <message>" otherwise. There SHALL be no Id or Kind column. The sub-tab label SHALL read "History", without a count.

#### Scenario: Start and end rows
- **WHEN** the page navigates to `/users/2`
- **THEN** the History list has one row for `/users/2` whose Details start with a duration in ms and end with "by link or code"

#### Scenario: Error row
- **WHEN** a navigation to `/users/fail` fails
- **THEN** the History list has one row whose Details read "failed: <message>"

#### Scenario: Page load first
- **GIVEN** the user typed `/old-users` into the address bar, with or without DevTools open
- **WHEN** the History list fills
- **THEN** it has a `page load` row with path `/users/1` and Details "Page loaded · redirected from /old-users"; without a redirect Details read "Page loaded" (the row kind word stays `page load`). The hook sends this `page-load` navigation event once, when streaming is on and the pre-hook's `pageLoad` exists, with the page load's time

#### Scenario: In-app redirect on the end row
- **GIVEN** an in-app navigation to `/old-users`, which a redirect route moves to `/users/1`
- **WHEN** the `end` event arrives
- **THEN** the navigation's row shows path `/users/1` and Details "<n> ms · redirected from /old-users · by link or code". On Aurelia 2 the router tap reads it from `navigation-end`, whose `finalInstructions` differ from `instructions`; on Aurelia 1 from `router:navigation:success`, whose instruction differs from the router's `currentInstruction` (aurelia-router reports a redirect's success on the original instruction)

#### Scenario: Empty history
- **WHEN** no navigation events have arrived
- **THEN** the History sub tab shows "No navigations yet. Navigate in the page or use the Navigate field."

#### Scenario: Running navigation [unit]
- **WHEN** a `start` event for id 4 arrives and no end yet
- **THEN** the row for id 4 reads "Navigating…" in Details, and after the `end` event the same row shows the duration

#### Scenario: One failure, one row [unit]
- **WHEN** an error event and then a cancel event arrive for the same id
- **THEN** the list has one row for it, which reads "failed: <message>"

#### Scenario: Focus stays [unit]
- **WHEN** a row has focus and a new navigation starts
- **THEN** the same navigation's row still has focus

### Requirement: Selected navigation explains itself
Selecting a History row that failed, was cancelled or was redirected SHALL show "<path> <Details>" as the first line of the route detail, wrapped and never cut. Final path, Params, Query params and Data SHALL be hidden unless the selected navigation is the current one; Component, Hooks, Open in Sources and Open in editor SHALL stay. The result line of another navigation SHALL go.

#### Scenario: Failed on the open pattern [e2e]
- **WHEN** `users/1` is open, a navigation to `users/fail` failed and the user selects its row
- **THEN** the first line reads "/users/fail failed: User fail could not be loaded", and neither `users/1` nor the id 1 is shown

#### Scenario: Current navigation [unit]
- **WHEN** the user selects the row of the navigation that led to the open page
- **THEN** its Final path and Params are shown and there is no such line

#### Scenario: Picked in the tree [unit]
- **WHEN** the user selects the active route in the Routes tree
- **THEN** all its values are shown

### Requirement: Hooks section
The route detail SHALL show a Hooks section after Config, with a count in its header. Each implemented hook SHALL be a row with the hook name, its owner (`<ClassName> (lifecycle)` for lifecycle hooks) and an Open in Sources button. With no hooks the section SHALL NOT be rendered. For a lazy route that has not loaded it SHALL show "Hooks are known after the route loads.", and for a redirect route "Redirect routes have no component".

#### Scenario: Hooks of users/:id
- **WHEN** the user selects `users/:id` (bridged panel e2e)
- **THEN** the region "Hooks" contains a `canLoad` row with owner `user-detail` and a row whose owner ends in `(lifecycle)`

#### Scenario: Lazy not loaded
- **WHEN** the user selects `reports` before visiting it
- **THEN** the region "Route" shows `(lazy, not loaded)` and the region "Hooks" shows "Hooks are known after the route loads."

#### Scenario: No hooks
- **WHEN** the selected node has `hooks: []` (unit test with a fake host)
- **THEN** there is no Hooks section

### Requirement: Config section
The route detail SHALL show a read-only Config section after the Route section, as a list of names and plain values (no quotes), with the settings that differ from the router's defaults plus `id`, `redirectTo` and `fallback` when the snapshot carries them. A setting without a value SHALL be left out. With nothing to list and no read error the section SHALL NOT be rendered. For a redirect route, the Route section SHALL omit the `component` row.

#### Scenario: Setting without a value [unit]
- **WHEN** a route has an empty `id`, no `fallback` and otherwise defaults
- **THEN** there is no region "Config"

#### Scenario: Config of users/:id
- **WHEN** the user selects `users/:id` (bridged panel e2e), whose settings are all defaults
- **THEN** there is no region "Config"

#### Scenario: Config of a redirect
- **WHEN** the user selects `old-users`
- **THEN** the region "Config" contains `redirectTo` with `users/1` and no `viewport` row, and the region "Route" has no `component` row
