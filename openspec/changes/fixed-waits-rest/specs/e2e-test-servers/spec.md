## ADDED Requirements

### Requirement: Condition waits in every spec
Every e2e spec under `e2e/tests` SHALL wait for the state it reads next instead of waiting a fixed time. A fixed wait SHALL stay only where a test checks that something does not happen, or where it is the measured window of a measurement spec, and SHALL carry a comment that says so. `e2e/docs/screenshots.spec.ts` is outside this rule.

#### Scenario: No unexplained fixed wait [unit]
- **WHEN** the `waitForTimeout` calls under `e2e/tests` are listed
- **THEN** each one has a comment on the line before it

#### Scenario: Slow runner [e2e]
- **WHEN** QA runs the touched spec files with `SLOW=4`
- **THEN** every test passes
