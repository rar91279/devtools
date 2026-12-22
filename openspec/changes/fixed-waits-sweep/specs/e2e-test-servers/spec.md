## ADDED Requirements

### Requirement: Condition waits in the busiest specs
The sidebar, plugins, Aurelia 1 and console references e2e specs SHALL wait for the state they read next instead of waiting a fixed time. A fixed wait SHALL stay only where a test checks that something does not happen, with a comment that says so.

#### Scenario: Slow runner [e2e]
- **WHEN** QA runs `sidebar.spec.ts` with `SLOW=4`
- **THEN** every test passes, and the file has no fixed wait before a read of panel or page state
