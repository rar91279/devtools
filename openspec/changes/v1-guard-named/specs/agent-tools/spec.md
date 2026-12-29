## MODIFIED Requirements

### Requirement: Cancelled navigations in the panel's words
A cancelled navigation in the rows of `aurelia_timeline` SHALL carry the words the Router tab uses for it, and not the router's own text. A redirect SHALL say "by a guard" there: the name the Router tab may add is not in the row, and area `router` lists the hooks. On Aurelia 1 the payload SHALL hold `guard` when it is known.

#### Scenario: Redirect [unit]
- **WHEN** a guard redirects to `orders` while an agent records on Aurelia 2
- **THEN** the row says "redirected to orders by a guard" and holds no "guardsResult"

#### Scenario: Guard on Aurelia 1 [unit]
- **WHEN** the only `canActivate` redirects while an agent records on Aurelia 1
- **THEN** the payload of the row has `guard: "canActivate of InvoiceList"`

### Requirement: Ten debugging jobs
An agent SHALL be able to solve each of ten seeded faults with at most 5 calls and at most 20,000 characters of answers, on Aurelia 2 and, where the version has the feature, on Aurelia 1: a stale value, the writer of a wrong value, a missing component, a dead click, a page that hangs, a wrong or cancelled navigation, a wrong store state, a slow click or start, growing memory, and a form or text that does not work. On Aurelia 1 the guard is named when only one can have stopped the navigation.

#### Scenario: Ideal sequences [e2e]
- **WHEN** the ideal calls of each job run against the fixture with its fault
- **THEN** the last answer names the component, property or place and the reason, within both limits

#### Scenario: Guard of a route on Aurelia 1 [e2e]
- **WHEN** the only guard redirects on Aurelia 1 while an agent records and it reads the `navigation` rows
- **THEN** a row names the guard and its class, and the job is solved within both limits

#### Scenario: Faults are off [e2e]
- **WHEN** the fixtures open without the parameter
- **THEN** `aurelia_issues` is empty and there is no Problems tab

#### Scenario: Faults inside a large script [e2e]
- **WHEN** the fixtures are built
- **THEN** each of the ten faults is in the fixture's main script of more than 200,000 bytes and in no other script
