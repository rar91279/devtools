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
