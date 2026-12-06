# Design

## Context

Hook modules take timers through deps fed from `install.ts` (`timers.setTimeout`, used by `profiler.ts`, `tree.ts`, `updates.ts`, `stream.ts`). `TimelineDeps` (architecture §4, `timeline.ts:16`) has `now` but no `setTimeout`. No `types.ts` addition. The round 14 tests use `jest.useFakeTimers()` or a local clock (`hook-profiler.spec.ts` `s.tick`), per `CLAUDE.md`.

## Decisions

**D1 Timeline timers.** `TimelineDeps.setTimeout: (fn: () => void, ms: number) => unknown` (required, like `now`). The two calls in `timeline.ts` (v1 `complete` clears `v1Navigating` one task later; the held history rows flush one task later) use it. `install.ts` passes `timers.setTimeout`. After the change `grep -n setTimeout src/hook/timeline.ts` shows only the deps field and `deps.setTimeout` calls.

**D2 Unit tests.** `tests/hook-timeline.spec.ts` passes a fake `setTimeout` that queues callbacks and a `run()` that drains them; every `await macrotask()` becomes `run()` (or `jest.advanceTimersByTime(0)` where the test already uses fake timers). `macrotask` is deleted. `tests/hook-profiler.spec.ts:558`: the `activate` promise is created with an exposed `resolve`, the test ticks the clock 30 and resolves it.

**D3 E2E waits.** Replace each `waitForTimeout` by the condition it stood in for:
- `prehook.spec.ts` stand-down: `await expect.poll(() => page.evaluate(patched), { timeout: 6000 }).toEqual({ trap: false, redux: false })`. The 500 ms "no console messages on a plain page" wait: poll `hookState` until the hook exists, then assert `messages` is empty (the stand-down poll in the next test covers the later window).
- `profiler.spec.ts`: before Stop, poll the status "Recording… N activities" (or the activity count the test then asserts) until it shows what the test clicked; after a click that must land in the recording, wait for that count, not for time. The slow-click case (500 ms before Stop, because Event Timing reports the click late): poll the status until it counts the click's activity, then Stop; if the status never shows it before Stop, keep the wait with a comment that says so.
- "Nothing more arrived" (`aurelia1-devtools.spec.ts` lines 314, 327, 459, 589; `store-devtools.spec.ts` line 165): a helper `stable(read)` in `e2e/helpers` that polls `read()` every 100 ms until two reads in a row are equal and at least 300 ms passed, then returns the value; the test asserts on it.
- `store-devtools.spec.ts` 156 and 161 ("the page gets the setting through an async eval"): poll the panel or page for the applied state where one exists; if the paused flag cannot be read from the page without a new hook method, keep the wait with a one-line comment that says so (no product code for tests).
- `aurelia1-devtools.spec.ts:280`: the condition the following assert reads, polled.

**D4 Proof.** The four e2e files pass `--repeat-each=5`; the full e2e run is not slower than round 15's (time from the round 15 QA report).

## Copy

None.

## Risks

A poll hides a real slowdown by waiting longer. Mitigation: polls keep Playwright's default timeout (or the 6 s stated above), not longer.
