## MODIFIED Requirements

### Requirement: Guard of an Aurelia 1 navigation
On Aurelia 1 the event of a cancelled or redirected navigation SHALL carry `guard`, "<hook or slot> of <class>", when exactly one can have done it: the `authorize` step reached last, or the only `canActivate` or `canDeactivate` asked. After several redirects it SHALL be the guard that led to the page shown or that stopped the last navigation. Else, also for a later step or a redirect route, it SHALL have none. No route module SHALL be loaded for it.

#### Scenario: canActivate redirects [unit]
- **WHEN** an `authorize` step passed and only `InvoiceList` has a `canActivate`, which returns a redirect
- **THEN** the event has `guard: "canActivate of InvoiceList"`

#### Scenario: Step says no [unit]
- **WHEN** the second of two `authorize` steps cancels
- **THEN** the event names the second step

#### Scenario: canDeactivate says no [unit]
- **WHEN** `Home`, the only page that leaves with a `canDeactivate`, returns false from it
- **THEN** the event has `guard: "canDeactivate of Home"`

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
- **WHEN** the guard of `/bills` redirects to `/invoices` and `canActivate` of `InvoiceList` redirects to `/orders` or returns false
- **THEN** the event has `guard: "canActivate of InvoiceList"`

#### Scenario: Guard navigates itself [unit]
- **WHEN** the only `canActivate` calls `router.navigate` and returns false
- **THEN** the cancelled navigation names it

#### Scenario: Two pages leave [unit]
- **WHEN** a parent page and its child both leave with a `canDeactivate` and one returns false
- **THEN** the event has no `guard`

#### Scenario: Leaving pages that count [unit]
- **WHEN** a child page leaves and its parent stays, or a page stays and its hooks run again
- **THEN** only the page whose `canDeactivate` the router asks counts

#### Scenario: Redirect route before a guard [unit]
- **WHEN** a redirect route leads to `/invoices`, whose guard redirects to `/orders`
- **THEN** the event names that guard

#### Scenario: Redirect route after a guard [unit]
- **WHEN** a guard redirects to a redirect route, which leads to `/orders`
- **THEN** the event has no `guard`

#### Scenario: Later step after a redirect [unit]
- **WHEN** a guard redirects and a `preActivate` or `postRender` step stops the second navigation
- **THEN** the event has no `guard`
