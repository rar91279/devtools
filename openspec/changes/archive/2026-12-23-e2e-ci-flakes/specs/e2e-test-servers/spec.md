## ADDED Requirements

### Requirement: Reads after reopening wait for the state
Real-DevTools specs SHALL wait with a poll for state a reopened panel restores, and SHALL wait for a control to exist before they write to it or click it, because the CDP `eval` helper returns `undefined` instead of failing when the expression throws.

#### Scenario: Columns kept after reopening [e2e]
- **WHEN** the Table columns spec reopens the panel on a new page
- **THEN** the Messaging subscriber detail and the Router history columns are each checked with a poll

#### Scenario: Router Go after the routes are read [e2e]
- **WHEN** an Aurelia 1 Router spec types a path and clicks Go
- **THEN** it first waits until the Navigate field is shown, which happens only after the tab has read the router
