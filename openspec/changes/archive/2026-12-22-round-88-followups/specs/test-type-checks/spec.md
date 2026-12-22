## ADDED Requirements

### Requirement: Repeatable unit suite
The full unit suite (`bun test`) SHALL pass in five full runs in a row on the same commit. A unit test SHALL NOT depend on the order of test files, on state another file left behind (running fixtures, listeners on `window` or `document`, fake timers, changed `chrome.*` mocks) or on garbage collection timing; it SHALL NOT be hidden by a retry.

#### Scenario: Five full runs [unit]
- **WHEN** `bun test` runs five times in a row on one commit
- **THEN** every run reports 0 failures
