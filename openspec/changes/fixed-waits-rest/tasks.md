# Tasks

Developers write and update e2e specs but never run Playwright; they run `bun run lint` (which type-checks `e2e/`) and `bun run build`. QA runs the specs.

## 1. Verify

- [x] 1.1 Design "Verify first" 1-3: the call table with its class (a), (b) or (c), in design.md Results.

## 2. Build

- [x] 2.1 Profiler and Performance track specs.
- [x] 2.2 Update highlighting specs.
- [x] 2.3 Panel, detection, content script and reload-and-record specs.
- [x] 2.4 The remaining files; every kept wait has a comment; count before and after in the Results.
- [x] 2.5 Unit check in `tests/devex.spec.ts`: every `waitForTimeout` under `e2e/tests` has a comment on the line before (written first, failing, then green after 2.1-2.4).

## 3. QA

- [x] 3.1 QA: every touched file headless, `HEADED=1` and `SLOW=4` (both fixtures where the file runs both); full suite in the round run. Round 88 QA 2026-12-22: every touched file passes headless (full suite 966 passed, 0 failed) and HEADED=1 (set of 568: 555 passed, 13 skipped); SLOW=4 552 passed, 3 failed, all test-side and fixed in 23eb52ee (aurelia1-devtools:881/:922 label without the longest frame suffix, resources-devtools:163), 12 of 12 on SLOW=4 --repeat-each=3; profiler-own-update-time and the profiler-hook Ada Lovelace test passed in all three modes; 36 `waitForTimeout` left under e2e/tests, each with a comment.
