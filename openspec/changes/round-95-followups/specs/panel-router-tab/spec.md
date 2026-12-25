## MODIFIED Requirements

### Requirement: Why a navigation was cancelled
On Aurelia 2 a cancelled navigation SHALL say "cancelled: canLoad or canUnload returned false", "redirected by a guard" or "cancelled: no route matches". It SHALL say "redirected by a guard" only when the router's text holds a route. When the same navigation failed before, or the router gives no known reason, and on Aurelia 1, it SHALL say "cancelled". The router's own text SHALL NOT be shown.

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

#### Scenario: Unknown reason [unit]
- **WHEN** a cancel event has the reason "guardsResult is [object Object]"
- **THEN** it reads "cancelled"
