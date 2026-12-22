## Context

HEAD `776f2ae2`. Round 88 QA: `bun test` 4,645 pass, 3 skip; one run of four ended with 1 failure, unnamed, not seen again in three reruns. Earlier unit flakes of the same kind and their causes, for the search:
- round 85: a v1 leak-check test that depended on GC (`9574dd6d`);
- round 85 follow-up: the hook-leaks unit flake (`9cb18d86`);
- round 88: `tests/memory-tab.spec.ts` left fixtures running that took Ctrl+E and Ctrl+L from the Profiler and Timeline specs in a combined run (archived `window-shortcuts-capture`, Results).

Bytes at HEAD (`dist/` built after `9202a050`, later commits are docs only): `build/hook.js` 254,598 of 260,000, `hook-plugins.js` 16,707 of 20,000, pre-hook 3,714 of 4,096.

## Verify first

1. Run `bun test` in full at least five times, each with its output saved to a file in the scratchpad, and grep each for `(fail)` and the error lines. Note pass, skip and fail counts per run.
2. If a test fails: rerun its file alone ten times, then its file together with the files that ran just before it (bun runs files in one process; order follows the file list), to tell an order or shared-state cause from a timing cause.
3. Look for the usual causes in that test and its neighbours: fixtures not stopped (`stop(true)`), `window` or `document` listeners left attached, fake timers not restored (`jest.useRealTimers()`), `chrome.*` mocks changed and not reset, module state kept between files without `importFresh()`, wall-clock or `performance.now()` thresholds, GC-dependent `WeakRef` or `FinalizationRegistry` checks.

## Decisions

**D1 Fix where the cause is.** A test that leaks state into another file is fixed in that test (stop the fixture, remove the listener, restore the timers). A product bug that the test caught is fixed in the code with the failing test first. A wall-clock threshold gets a margin only if the measured value is far from it; otherwise the check moves to a condition.

**D2 Stop rule.** If no failure shows in five full runs, the design Results list the five runs and their counts and the task is done; no speculative change is made.

**D3 No new retries.** No retry flag or `test.retry` is added to hide the flake.

## Copy

None.

## Risks

- A flake that needs more than five runs to show: the Results say so, and round 89 QA's own full runs are the next look.

## Results

Six full `bun test` runs on `8adc0b88` (bun 1.4.2, Windows), each saved to its own file and searched for `(fail)`:

| Run | Pass | Skip | Fail | Time |
| --- | --- | --- | --- | --- |
| 1 | 4,646 | 3 | 0 | 56.1 s |
| 2 | 4,646 | 3 | 0 | 56.1 s |
| 3 | 4,646 | 3 | 0 | 56.8 s |
| 4 | 4,646 | 3 | 0 | 55.7 s |
| 5 | 4,646 | 3 | 0 | 57.7 s |
| 6 | 4,646 | 3 | 0 | 62.0 s |

4,649 tests in 178 files per run. The round 88 failure did not come back, so no test is named and, per D2, no change is made. Round 88 QA saw it once in four full runs and not in its three reruns; round 89 QA's three full runs are the next look (Risks).
