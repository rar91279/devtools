# Tasks

Developers run only the unit tests they touch, `bun run lint` and `bun run build`; this item's own work is the full unit suite, run repeatedly. They never run Playwright. TDD for any product fix. Commit each finished task.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3: at least five full `bun test` runs with per-test failure output; counts per run in design.md Results.

## 2. Build

- [x] 2.1 If a test failed: name it, find the cause (shared state, listener, timers, order, wall clock, GC) and fix it in the test or the code (D1); its file alone ten times and the full suite five more times pass. If none failed: record the runs and stop (D2).

## 3. QA

- [x] 3.1 QA: the full `bun test` at least three times in the round 89 gate, 0 failures; the named test (if any) in its file ten times.
