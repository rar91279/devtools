## MODIFIED Requirements

### Requirement: A guard is named only when it is sure
The sentence of a redirect SHALL name `canLoad` and its owner only when one owner alone can have redirected on the way to the route. On Aurelia 1 it SHALL name the `guard` of the event. Otherwise it SHALL say "by a guard". When a hook of Aurelia 2 returned false, no component SHALL be named.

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
- **THEN** the line reads "/invoices redirected to orders by canActivate of InvoiceList"

#### Scenario: Aurelia 1 without a sure guard [unit]
- **WHEN** the event of a redirect has no `guard`
- **THEN** the line says "by a guard"

### Requirement: Why a navigation was cancelled
On Aurelia 2 a cancelled navigation SHALL say "cancelled: canLoad or canUnload returned false", "redirected to <path> by a guard" (or by its name) or "cancelled: no route matches". It SHALL speak of a redirect only when the router's text holds a route, and say "redirected by a guard" when the target cannot be read. Without a known reason it SHALL say "cancelled", on Aurelia 1 "cancelled by <guard>" when it is known. The router's own text SHALL NOT be shown.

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

#### Scenario: Aurelia 1 guard says no [unit]
- **WHEN** a cancel event of Aurelia 1 has `guard: "canActivate of UserDetail"`
- **THEN** Details read "cancelled by canActivate of UserDetail"
