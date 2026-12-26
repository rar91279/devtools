## ADDED Requirements

### Requirement: Place of a change the user watches
A row of `aurelia_timeline` for a change of a property the user watches SHALL carry `site`, the url, line and column the panel's "Set from" uses, when the writer is known. A row of the agent's own watch SHALL keep its `stack` as before.

#### Scenario: Both watches [unit]
- **WHEN** the rows hold a change with a place and no stack, and one with both
- **THEN** the first has `site` and the second only its `stack`
