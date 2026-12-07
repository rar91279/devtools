## ADDED Requirements

### Requirement: Nested Check match result
Check match SHALL join nested patterns with "/" and list the params of every level ("Matches reports/:quarter · quarter = q1"), say "Matches <route> · open <route> to check <rest>" when the route is not open, "Matches <route> · <rest> is ignored: <route> has no child routes" when it has none, and "Matches <route> · no route in <route> matches <rest>" when the child router has no match. It SHALL select the deepest matching row in the tree.

#### Scenario: Result lines [unit]
- **WHEN** `describeTest` gets a nested result, a `rest` result for a closed route, for an open route without child router, and a child result with `route: null`
- **THEN** the four lines above are produced

#### Scenario: Check from the child route [e2e]
- **WHEN** the v1 fixture is on `/reports/q1` and Check match runs for `/reports/q2`
- **THEN** the line reads "Matches reports/:quarter · quarter = q2" and the `:quarter` row is selected

#### Scenario: Check from another route [e2e]
- **WHEN** the v1 fixture is on `/about` and Check match runs for `/reports/q2`
- **THEN** the line reads "Matches reports · open reports to check q2"
