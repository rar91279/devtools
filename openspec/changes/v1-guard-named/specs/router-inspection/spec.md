## ADDED Requirements

### Requirement: Guard of an Aurelia 1 navigation
On Aurelia 1 the event of a cancelled or redirected navigation SHALL carry `guard`, "<hook or slot> of <class>", when exactly one guard can have done it: an `authorize` step while the `authorize` slot has not passed, a `canActivate` of the pages that come after it passed. Else, and when the page was not loaded yet, it SHALL have none. No route module SHALL be loaded for it.

#### Scenario: canActivate redirects [unit]
- **WHEN** an `authorize` step passed and only `InvoiceList` has a `canActivate`, which returns a redirect
- **THEN** the event has `guard: "canActivate of InvoiceList"`

#### Scenario: Step says no [unit]
- **WHEN** the only `authorize` step cancels
- **THEN** the event names that step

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
