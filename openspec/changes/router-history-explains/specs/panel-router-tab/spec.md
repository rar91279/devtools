## ADDED Requirements

### Requirement: Parameter ready to type in Navigate
"Use in Navigate" SHALL have the title "Put this route in Navigate, then press Enter". When it puts a pattern into the field, the first parameter SHALL be selected, so typing replaces it.

#### Scenario: Parameter [unit]
- **WHEN** the inactive route `users/:id` is selected and the user activates "Use in Navigate"
- **THEN** the field holds `/users/:id` with `:id` selected, and typing 2 gives `/users/2`

### Requirement: Selected navigation explains itself
Selecting a History row that failed, was cancelled or was redirected SHALL show "<path> <Details>" as the first line of the route detail, wrapped and never cut. Final path, Params, Query params and Data SHALL be hidden unless the selected navigation is the current one; Component, Hooks, Open in Sources and Open in editor SHALL stay. The result line of another navigation SHALL go.

#### Scenario: Failed on the open pattern [e2e]
- **WHEN** `users/1` is open, a navigation to `users/fail` failed and the user selects its row
- **THEN** the first line reads "users/fail failed: User fail could not be loaded", and neither `users/1` nor the id 1 is shown

#### Scenario: Current navigation [unit]
- **WHEN** the user selects the row of the navigation that led to the open page
- **THEN** its Final path and Params are shown and there is no such line

#### Scenario: Picked in the tree [unit]
- **WHEN** the user selects the active route in the Routes tree
- **THEN** all its values are shown

## MODIFIED Requirements

### Requirement: Navigation history
The History sub tab SHALL list one row per navigation id, newest first, updated in place when it ends. Each row SHALL show the time, the path and Details: "Navigating…" while it runs; when it ended the duration, "redirected from <path>" and "by <trigger>" ("link or code", "back or forward"), joined by " · "; "cancelled", with the reason when it is known, or "failed: <message>" otherwise. There SHALL be no Id or Kind column. The sub-tab label SHALL read "History", without a count.

#### Scenario: Start and end rows
- **WHEN** the page navigates to `/users/2`
- **THEN** the History list has one row for `users/2` whose Details start with a duration in ms and end with "by link or code"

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
- **THEN** the navigation's row shows path `users/1` and Details "<n> ms · redirected from /old-users · by link or code". On Aurelia 2 the router tap reads it from `navigation-end`, whose `finalInstructions` differ from `instructions`; on Aurelia 1 from `router:navigation:success`, whose instruction differs from the router's `currentInstruction` (aurelia-router reports a redirect's success on the original instruction)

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

### Requirement: Why a navigation was cancelled
On Aurelia 2 a cancelled navigation SHALL say "cancelled: canLoad or canUnload returned false", "redirected to <path> by a guard" or "cancelled: no route matches". It SHALL speak of a redirect only when the router's text holds a route, and say "redirected by a guard" when the target cannot be read. When the router gives no known reason, and on Aurelia 1, it SHALL say "cancelled". The router's own text SHALL NOT be shown.

#### Scenario: Guard says no [e2e]
- **WHEN** a `canLoad` returns false
- **THEN** Details read "cancelled: canLoad or canUnload returned false"

#### Scenario: Guard redirects [e2e]
- **WHEN** a `canLoad` returns another route, which the router reports as "guardsResult is [VPI(c:'about')]"
- **THEN** Details read "redirected to about by a guard" and the new navigation has its own row

#### Scenario: Target not readable [unit]
- **WHEN** the router's text holds a route whose path cannot be read
- **THEN** it reads "redirected by a guard"

#### Scenario: Unknown route [e2e]
- **WHEN** the user navigates to `/nope`
- **THEN** Details read "cancelled: no route matches"

#### Scenario: Old route restored after an error [unit]
- **WHEN** a cancel event with "guardsResult is true" follows an error event with the same id
- **THEN** no row says "no route matches" and the failed row stays as it was

#### Scenario: Unknown reason [unit]
- **WHEN** a cancel event has the reason "guardsResult is [object Object]"
- **THEN** it reads "cancelled"
