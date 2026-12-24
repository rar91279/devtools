## ADDED Requirements

### Requirement: Why a navigation was cancelled
On Aurelia 2 a cancelled navigation SHALL say "cancelled: canLoad or canUnload returned false", "redirected by a guard" or "cancelled: no route matches". When the same navigation failed before, or the router gives no known reason, and on Aurelia 1, it SHALL say "cancelled". The router's own text SHALL NOT be shown.

#### Scenario: Guard says no [e2e]
- **WHEN** a `canLoad` returns false
- **THEN** Details read "cancelled: canLoad or canUnload returned false"

#### Scenario: Guard redirects [e2e]
- **WHEN** a `canLoad` returns another route, which the router reports as "guardsResult is [VPI(c:'about')]"
- **THEN** Details read "redirected by a guard" and the new navigation has its own row

#### Scenario: Unknown route [e2e]
- **WHEN** the user navigates to `/nope`
- **THEN** Details read "cancelled: no route matches"

#### Scenario: Old route restored after an error [unit]
- **WHEN** a cancel event with "guardsResult is true" follows an error event with the same id
- **THEN** it reads "cancelled"

## MODIFIED Requirements

### Requirement: Navigation history
The History sub tab SHALL list one row per navigation id in start order, updated in place when the navigation ends. Each row SHALL show the time, the path and Details: "Navigating…" while it runs; when it ended the duration, "redirected from <path>" and "by <trigger>" ("link or code", "back or forward"), joined by " · "; "cancelled", with the reason when it is known, or "failed: <message>" otherwise. There SHALL be no Id or Kind column. The sub-tab label SHALL read "History", without a count.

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

### Requirement: Navigate result line
After a Navigate call, a navigation that is cancelled SHALL show the muted line "Navigation to <path> was cancelled" under the input, followed by the reason when it is known (": no route matches"), or "Navigation to <path> was redirected by a guard". A failed navigation SHALL show "Navigation to <path> failed: <message>" with `role=alert`. The line SHALL clear on the next edit.

#### Scenario: Failed navigation via input
- **WHEN** the user navigates to `/users/fail` through the input
- **THEN** an alert line containing "Navigation to /users/fail failed" is shown under the input

#### Scenario: Cancelled navigation via input [e2e]
- **WHEN** the user navigates to `/nope` through the input on Aurelia 2
- **THEN** the muted line reads "Navigation to /nope was cancelled: no route matches", and "Navigation cancelled: no route matches" is announced

#### Scenario: Line clears on edit
- **WHEN** a result line is shown and the user types in the input
- **THEN** the result line is removed
