## ADDED Requirements

### Requirement: Ten debugging jobs
An agent SHALL be able to solve each of ten seeded faults with at most 5 calls and at most 20,000 characters of answers, on Aurelia 2 and, where the version has the feature, on Aurelia 1: a stale value, the writer of a wrong value, a missing component, a dead click, a page that hangs, a wrong or cancelled navigation, a wrong store state, a slow click or start, growing memory, and a form or text that does not work.

#### Scenario: Ideal sequences [e2e]
- **WHEN** the ideal calls of each job run against the fixture with its fault
- **THEN** the last answer names the component, property or place and the reason, within both limits

#### Scenario: Faults are off [e2e]
- **WHEN** the fixtures open without the parameter
- **THEN** `aurelia_issues` is empty and there is no Problems tab
