## ADDED Requirements

### Requirement: Recording never breaks the page's publish
The hook's wrapper around an event aggregator's `publish` SHALL run all of its own work (the publish tap, the Event bus row and the Aurelia 1 navigation row) inside one `try`, and SHALL call the page's original `publish` exactly once outside it. A throw in the hook's work SHALL drop that row only. An Aurelia 1 navigation error whose reason cannot be turned into text SHALL be recorded with the error "Navigation failed".

#### Scenario: Reason without a prototype [unit]
- **GIVEN** the Timeline records the Navigation layer on an Aurelia 1 app
- **WHEN** the router publishes `router:navigation:error` with `{ result: { output: Object.create(null) } }`
- **THEN** `publish` does not throw, the original `publish` was called once and the error row says "Navigation failed"

#### Scenario: Throw in our row [unit]
- **WHEN** building the row throws
- **THEN** `publish` does not throw and the original `publish` was called once
