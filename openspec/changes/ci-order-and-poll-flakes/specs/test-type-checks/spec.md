## ADDED Requirements

### Requirement: Spies and recordings end with their test
A unit test that starts a recording through `install()` (an armed start included) SHALL stop it before it ends. A spy on a method that `document` inherits SHALL leave no own property on `document` after the test. The suite SHALL pass with the spec files in the order of the Linux runner too.

#### Scenario: Armed start and the v1 router patch [unit]
- **WHEN** `bun test ./tests/hook-app-events.spec.ts ./tests/hook-instance-registry.spec.ts` runs
- **THEN** it reports 0 failures

#### Scenario: Overlay spies and the leak check [unit]
- **WHEN** `bun test ./tests/hook-overlay.spec.ts ./tests/hook-leaks.spec.ts` runs
- **THEN** it reports 0 failures
