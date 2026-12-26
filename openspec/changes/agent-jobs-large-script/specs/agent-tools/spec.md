## MODIFIED Requirements

### Requirement: Ten debugging jobs
An agent SHALL be able to solve each of ten seeded faults with at most 5 calls and at most 20,000 characters of answers, on Aurelia 2 and, where the version has the feature, on Aurelia 1: a stale value, the writer of a wrong value, a missing component, a dead click, a page that hangs, a wrong or cancelled navigation, a wrong store state, a slow click or start, growing memory, and a form or text that does not work. The guard of a route on Aurelia 1 is a known gap.

#### Scenario: Ideal sequences [e2e]
- **WHEN** the ideal calls of each job run against the fixture with its fault
- **THEN** the last answer names the component, property or place and the reason, within both limits

#### Scenario: Guard of a route on Aurelia 1 [e2e]
- **WHEN** a guard redirects on Aurelia 1 and the agent reads the area `router`
- **THEN** the answer names the route's component without its hooks, and the job is reported as not solved

#### Scenario: Faults are off [e2e]
- **WHEN** the fixtures open without the parameter
- **THEN** `aurelia_issues` is empty and there is no Problems tab

#### Scenario: Faults inside a large script [unit]
- **WHEN** the fixtures are built
- **THEN** each of the ten faults is in the fixture's main script of more than 200,000 bytes and in no other script
