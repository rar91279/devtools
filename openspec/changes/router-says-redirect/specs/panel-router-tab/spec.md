## ADDED Requirements

### Requirement: Routes says how the last navigation ended
When the last navigation was redirected, cancelled or failed, Routes SHALL show its History sentence in one line under the Navigate field, as a link to that History row, until the next normal navigation or while the field has text. Aurelia 1 and Aurelia 2.

#### Scenario: Redirect [unit]
- **WHEN** `/invoices` was redirected to `orders` by the only `canLoad` on the way, of `invoice-list`
- **THEN** the line reads "/invoices redirected to orders by canLoad of invoice-list" and leads to its History row

#### Scenario: Next navigation [unit]
- **WHEN** a normal navigation follows
- **THEN** the line is gone

#### Scenario: Redirect in Chrome [e2e]
- **WHEN** a guard redirects on both fixtures and Router is opened
- **THEN** the line stands on Routes without another click

### Requirement: A guard is named only when it is sure
The sentence of a redirect SHALL name the hook and its component only when exactly one hook of the route and its parents can have redirected. Otherwise, and when a hook returned false, it SHALL say "by a guard" as before.

#### Scenario: Two guards [unit]
- **WHEN** the route and its parent both have a `canLoad`
- **THEN** the sentence says "by a guard"

#### Scenario: Returned false [unit]
- **WHEN** a hook returned false
- **THEN** no component is named

## MODIFIED Requirements

### Requirement: Check match
While the user types in the Navigate field, a check SHALL call the hook's `testRoute` with the trimmed value and show the existing result lines ("Matches …", "Redirects to …", "No route matches …", "Could not check …"). under the field. An empty field SHALL show nothing. There SHALL be no button for it. Checking SHALL NOT navigate.

#### Scenario: Check /users/2 [e2e]
- **WHEN** the user types `/users/2?tab=info`
- **THEN** the line reads "Matches users/:id · id = 2 · query tab = info" and the page URL and `history.length` are unchanged

#### Scenario: Late answer [unit]
- **WHEN** the answer to `/us` comes after the one to `/users/2`
- **THEN** the line keeps the answer to `/users/2`

### Requirement: Nested Check match result
Check match SHALL join nested patterns with "/" and list the params of every level, say "Matches <route> · open <route> to check <rest>" when the route is not open, "Matches <route> · <rest> is ignored: <route> has no child routes" when it has none (Aurelia 1 only), and "Matches <route> · no route in <route> matches <rest>" when the child router has no match (on Aurelia 2 also for a route without child routes). It SHALL NOT change the selection of the tree.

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
