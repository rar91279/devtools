## ADDED Requirements

### Requirement: Guard of an Aurelia 1 navigation
On Aurelia 1 the event of a cancelled or redirected navigation SHALL carry `guard`, "<hook or slot> of <class>", when exactly one guard can have done it: the `authorize` step the router reached last, or the only `canActivate` it asked. Else it SHALL have none, also when a `canDeactivate`, a later step or a second redirect can have done it. No route module SHALL be loaded for it.

#### Scenario: canActivate redirects [unit]
- **WHEN** an `authorize` step passed and only `InvoiceList` has a `canActivate`, which returns a redirect
- **THEN** the event has `guard: "canActivate of InvoiceList"`

#### Scenario: Step says no [unit]
- **WHEN** the second of two `authorize` steps cancels
- **THEN** the event names the second step

#### Scenario: canDeactivate says no [unit]
- **WHEN** the page that leaves returns false from `canDeactivate`
- **THEN** the event has no `guard`

#### Scenario: Two guards [unit]
- **WHEN** a parent page and its child both come with a `canActivate` and one returns false
- **THEN** the event has no `guard`

#### Scenario: Page that stays [unit]
- **WHEN** a parent route with a `canActivate` does not change
- **THEN** it does not count

#### Scenario: Redirect route [unit]
- **WHEN** a route with `redirect` leads elsewhere
- **THEN** the event has no `guard`

#### Scenario: Two redirects [unit]
- **WHEN** a guard redirects to a page whose guard redirects again or returns false
- **THEN** the event has no `guard`

#### Scenario: Guard navigates itself [unit]
- **WHEN** the only `canActivate` calls `router.navigate` and returns false
- **THEN** the cancelled navigation names it
