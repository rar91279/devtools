## MODIFIED Requirements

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

#### Scenario: Aurelia 1 page refuses to leave [unit]
- **WHEN** a cancel event of Aurelia 1 has `guard: "canDeactivate of Home"`
- **THEN** the line reads "cancelled by canDeactivate of Home"
