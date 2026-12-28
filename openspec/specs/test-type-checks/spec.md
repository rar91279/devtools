# test-type-checks Specification

## Purpose

Keeps the unit tests on the supported @aurelia/testing fixture API and type-checks the e2e code in lint, using only installed types.

## Requirements

### Requirement: Unit fixtures without deprecated teardown
Unit tests SHALL end `@aurelia/testing` fixtures with `stop(true)` and SHALL NOT call the deprecated `tearDown`.

#### Scenario: No deprecated teardown [unit]
- **WHEN** `tests/` is searched for `tearDown`
- **THEN** there is no match and every fixture is stopped with `stop(true)`, so its container is disposed

### Requirement: Type-checked e2e code
The e2e code SHALL have its own `e2e/tsconfig.json` built only on installed types, and `bun run lint` SHALL type-check it with zero errors.

#### Scenario: e2e type check [unit]
- **WHEN** `bun x tsc -p e2e --noEmit` runs
- **THEN** it reports no error, and `bun run typecheck` includes the same check

### Requirement: Repeatable unit suite
The full unit suite (`bun run test`, which gives every file its own global object) SHALL pass in five full runs in a row on the same commit. A unit test SHALL NOT depend on the order of test files, on state another file left behind (running fixtures, listeners on `window` or `document`, fake timers, changed `chrome.*` mocks) or on garbage collection timing; it SHALL NOT be hidden by a retry.

#### Scenario: Five full runs [unit]
- **WHEN** `bun run test` runs five times in a row on one commit
- **THEN** every run reports 0 failures

### Requirement: Spies and recordings end with their test
A unit test that starts a recording through `install()` (an armed start included) SHALL stop it before it ends. A spy on a method that `document` inherits SHALL leave no own property on `document` after the test. The suite SHALL pass with the spec files in the order of the Linux runner too.

#### Scenario: Armed start and the v1 router patch [unit]
- **WHEN** `bun test ./tests/hook-app-events.spec.ts ./tests/hook-instance-registry.spec.ts` runs
- **THEN** it reports 0 failures

#### Scenario: Overlay spies and the leak check [unit]
- **WHEN** `bun test ./tests/hook-overlay.spec.ts ./tests/hook-leaks.spec.ts` runs
- **THEN** it reports 0 failures
