## ADDED Requirements

### Requirement: Routes says how the last navigation ended
When the last navigation was redirected, cancelled or failed, Routes SHALL show its sentence in one line under the Navigate field, as a link to its History row, until the next normal navigation; the router's own way back to the old route SHALL NOT count as one. When a redirect's target did not arrive either, the line SHALL tell that. It SHALL NOT show while the field has a line of its own. A redirect that the app's routes ask for SHALL NOT show it. Aurelia 1 and Aurelia 2.

#### Scenario: Redirect [unit]
- **WHEN** `/invoices` was redirected to `orders` by the only `canLoad` on the way, of `invoice-list`
- **THEN** the line reads "/invoices redirected to orders by canLoad of invoice-list" and leads to its History row

#### Scenario: Next navigation [unit]
- **WHEN** a normal navigation follows
- **THEN** the line is gone

#### Scenario: Way back after a failure [e2e]
- **WHEN** `/users/fail` failed or `/nope` matched no route, and @aurelia/router went back to `/users/1`
- **THEN** the line still reads "/users/fail failed: User fail could not be loaded" or "/nope cancelled: no route matches"

#### Scenario: Target of a redirect fails [unit]
- **WHEN** a guard redirected `/invoices` to `orders` and `orders` failed
- **THEN** the line tells the failure of `/orders`

#### Scenario: Page load [unit]
- **WHEN** the address `/invoices` was opened and the page went to `/orders` before DevTools could listen, without a redirect route
- **THEN** the line reads "/invoices redirected to orders" and names nobody

#### Scenario: Redirect in Chrome [e2e]
- **WHEN** a guard redirects on both fixtures while Router is open on Routes
- **THEN** the line stands there without another click

### Requirement: The check follows the text
The check in the Navigate field SHALL run once typing rests. An answer to an older text, and one that comes after Go, SHALL be dropped. A line of the check SHALL stay until the next answer, so that the view below does not jump.

#### Scenario: Late answer [unit]
- **WHEN** the answer to `/us` comes after the one to `/users/2`
- **THEN** the line keeps the answer to `/users/2`

### Requirement: A guard is named only when it is sure
The sentence of a redirect SHALL name `canLoad` and its owner only when one owner alone can have redirected on the way to the route. Otherwise, and always on Aurelia 1, where the page that was left can redirect too, it SHALL say "by a guard". When a hook returned false, no component SHALL be named.

#### Scenario: Two guards [unit]
- **WHEN** the route and its parent both have a `canLoad` of their own
- **THEN** the sentence says "by a guard"

#### Scenario: Hook the tree does not list [unit]
- **WHEN** the component registers a hook class with `canLoad`, sets `canLoad` on the instance, or has child routes
- **THEN** the sentence says "by a guard"

#### Scenario: Returned false [unit]
- **WHEN** a hook returned false
- **THEN** no component is named

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the `canActivate` of `invoices` redirects to `orders`
- **THEN** the line reads "/invoices redirected to orders by a guard"

## MODIFIED Requirements

### Requirement: History opens on what happened last
When History is shown with rows and none is selected, the newest navigation SHALL be selected. When the newest one is only the target of a redirect that arrived, or the router's own way back after a failure, the redirected or failed navigation just before it SHALL be selected. A new navigation SHALL NOT change the selection. When the user chose no row, the Routes view SHALL have its own selection back.

#### Scenario: After a guard redirect [unit]
- **WHEN** `/admin` was redirected by a guard to `/orders`, which has its own row, and the user opens History
- **THEN** the row of `/admin` is selected and the first line of the detail tells the reason

#### Scenario: After a failure [unit]
- **WHEN** `/users/fail` failed, @aurelia/router went back to `/users/2`, and the user opens History
- **THEN** the row of `/users/fail` is selected

#### Scenario: Plain navigation [unit]
- **WHEN** the newest navigation is `/about`
- **THEN** its row is selected

#### Scenario: Back to Routes without a choice [unit]
- **WHEN** the user opens History, chooses no row and goes back to Routes
- **THEN** the route selected before is selected again, and without one Routes follows the open page

### Requirement: Why a navigation was cancelled
On Aurelia 2 a cancelled navigation SHALL say "cancelled: canLoad or canUnload returned false", "redirected to <path> by a guard" (or by its name, see "A guard is named only when it is sure") or "cancelled: no route matches". It SHALL speak of a redirect only when the router's text holds a route, and say "redirected by a guard" when the target cannot be read. When the router gives no known reason, and on Aurelia 1, it SHALL say "cancelled". The router's own text SHALL NOT be shown.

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

### Requirement: Navigate result line
After a Navigate call, a navigation that is cancelled SHALL show the muted line "Navigation to <path> was cancelled" under the input, followed by the reason when it is known (": no route matches"), or "Navigation to <path> was " with the redirect sentence of History. A failed navigation SHALL show "Navigation to <path> failed: <message>" with `role=alert`. The next edit SHALL clear the line; the check of the new text takes its place.

#### Scenario: Failed navigation via input
- **WHEN** the user navigates to `/users/fail` through the input
- **THEN** an alert line containing "Navigation to /users/fail failed" is shown under the input

#### Scenario: Cancelled navigation via input [e2e]
- **WHEN** the user navigates to `/nope` through the input on Aurelia 2
- **THEN** the muted line reads "Navigation to /nope was cancelled: no route matches", and "Navigation cancelled: no route matches" is announced

#### Scenario: Line clears on edit
- **WHEN** a result line is shown and the user types in the input
- **THEN** the result line is removed, and the check of the new text shows its own line

### Requirement: Check match
While the user types in the Navigate field, a check SHALL call the hook's `testRoute` with the trimmed value and show the existing result lines ("Matches …", "Redirects to …", "No route matches …", "Could not check …") under the field. An empty field SHALL show nothing. There SHALL be no button and no key for it. Checking SHALL NOT navigate and SHALL NOT change the selection of the tree.

#### Scenario: Check /users/2 [e2e]
- **WHEN** the user types `/users/2?tab=info`
- **THEN** the line reads "Matches users/:id · id = 2 · query tab = info" and the page URL and `history.length` are unchanged

### Requirement: Nested Check match result
Check match SHALL join nested patterns with "/" and list the params of every level, say "Matches <route> · open <route> to check <rest>" when the route is not open, "Matches <route> · <rest> is ignored: <route> has no child routes" when it has none (Aurelia 1 only), and "Matches <route> · no route in <route> matches <rest>" when the child router has no match (on Aurelia 2 also for a route without child routes).

#### Scenario: Result lines [unit]
- **WHEN** `describeTest` gets a nested result, a `rest` result for a closed route, for an open route without child router, and a child result with `route: null`
- **THEN** the four lines above are produced

#### Scenario: Check from the child route [e2e]
- **WHEN** the v1 fixture is on `/reports/q1` and Check match runs for `/reports/q2`
- **THEN** the line reads "Matches reports/:quarter · quarter = q2"

#### Scenario: Check from another route [e2e]
- **WHEN** the v1 fixture is on `/about` and Check match runs for `/reports/q2`
- **THEN** the line reads "Matches reports · open reports to check q2"

### Requirement: Check match on an Aurelia 2 child route
On Aurelia 2, Check match SHALL name every level of an open child route the way it does on Aurelia 1, and SHALL say "open <route> to check <rest>" when the parent route is not open.

#### Scenario: Open parent [e2e]
- **WHEN** the v2 fixture is on `/reports/q1` and the user checks `/reports/q2`
- **THEN** the line reads "Matches reports/:quarter · quarter = q2"

#### Scenario: Closed parent [e2e]
- **WHEN** the v2 fixture is on `/about` and the user checks `/reports/q2`
- **THEN** the line reads "Matches reports · open reports to check q2"

#### Scenario: Child level error [unit]
- **WHEN** the child level of a route test carries `error: 'boom'` for the rest `q2` of `reports`
- **THEN** the line reads "Matches reports · reports could not check q2: boom"

### Requirement: Selected navigation explains itself
Selecting a History row that failed, was cancelled or was redirected SHALL show its sentence (see "Routes says how the last navigation ended") as the first line of the route detail, wrapped and never cut. Final path, Params, Query params and Data SHALL be hidden unless the selected navigation is the current one; Component, Hooks, Open in Sources and Open in editor SHALL stay. The result line of another navigation SHALL go.

#### Scenario: Failed on the open pattern [e2e]
- **WHEN** `users/1` is open, a navigation to `users/fail` failed and the user selects its row
- **THEN** the first line reads "/users/fail failed: User fail could not be loaded", and neither `users/1` nor the id 1 is shown

#### Scenario: Current navigation [unit]
- **WHEN** the user selects the row of the navigation that led to the open page
- **THEN** its Final path and Params are shown and there is no such line

#### Scenario: Picked in the tree [unit]
- **WHEN** the user selects the active route in the Routes tree
- **THEN** all its values are shown
