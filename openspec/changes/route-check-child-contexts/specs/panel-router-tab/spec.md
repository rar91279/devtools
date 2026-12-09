## ADDED Requirements

### Requirement: Check match on an Aurelia 2 child route
On Aurelia 2, Check match SHALL name every level of an open child route the way it does on Aurelia 1, and SHALL say "open <route> to check <rest>" when the parent route is not open.

#### Scenario: Open parent [e2e]
- **WHEN** the v2 fixture is on `/reports/q1` and the user checks `/reports/q2`
- **THEN** the line reads "Matches reports/:quarter · quarter = q2" and the `:quarter` row is selected

#### Scenario: Closed parent [e2e]
- **WHEN** the v2 fixture is on `/about` and the user checks `/reports/q2`
- **THEN** the line reads "Matches reports · open reports to check q2"

#### Scenario: Child level error [unit]
- **WHEN** the child level of a route test carries `error: 'boom'` for the rest `q2` of `reports`
- **THEN** the line reads "Matches reports · reports could not check q2: boom"
