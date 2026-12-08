## ADDED Requirements

### Requirement: Long sessions stay within the caps
With the panel open on a page that updates, publishes and dispatches every 50 ms for ten minutes, with Timeline recording, Track updates and the Performance track on, the panel SHALL answer a Components refresh within 2 s every minute, and the Timeline buffer, Messaging log, profiler activities and interactions SHALL stay at or under their caps. The check SHALL run only when `SOAK=1` is set.

#### Scenario: Soak run [e2e]
- **WHEN** `SOAK=1 SOAK_MINUTES=10` runs `e2e/tests/soak.spec.ts` on the v2 fixture with `?soak`
- **THEN** every minute the tree refresh renders within 2 s and each buffer is at or under its cap

#### Scenario: Skipped by default [e2e]
- **WHEN** the default Playwright suite runs without `SOAK`
- **THEN** the soak spec is skipped
