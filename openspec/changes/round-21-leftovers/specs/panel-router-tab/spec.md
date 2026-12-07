## ADDED Requirements

### Requirement: Check match splits by what the parent matched
Check match SHALL take the part of the path a parent route matched as the path without the `rest` that parent passed to its child router, not by counting pattern segments, so optional and star params in a parent route do not move the split. The hook SHALL keep `rest` on an Aurelia 1 level that also has a `child`. Without a parent `rest`, the segment count SHALL apply as before.

#### Scenario: Optional param in the parent [unit]
- **GIVEN** a test result with parent route `reports/:quarter?`, `rest` `missing`, and a child with `route: null`
- **WHEN** the path `/reports/missing` is described
- **THEN** the line ends with "no route in reports/:quarter? matches missing"

#### Scenario: Redirect under an optional param [unit]
- **GIVEN** a test result with parent route `reports/:quarter?`, `rest` `old`, and a child that redirects to `summary`
- **WHEN** the path `/reports/old` is described
- **THEN** the line reads "Redirects to /reports/summary"

#### Scenario: Aurelia 1 rest kept [unit]
- **WHEN** `testRoute` runs on an Aurelia 1 router whose open child router answers the rest `q2`
- **THEN** the result has `rest: "q2"` and the child's answer
