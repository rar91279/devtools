## Why

Tests that wait a fixed time are slow and flaky; round 14 QA saw one flake (review S4, S6). The Timeline hook calls the page's global `setTimeout` (`timeline.ts:295` and `:485`) while every other hook module takes timers from its deps, so `tests/hook-timeline.spec.ts` waits for real macrotasks (`macrotask()`, 6 uses). `tests/hook-profiler.spec.ts:558` uses a real 30 ms timer in a test that otherwise ticks a fake clock. The e2e suite sleeps with `waitForTimeout`: `prehook.spec.ts` 500 ms and 4000 ms, `profiler.spec.ts` 13 times (200-600 ms; round 15 `compare-profiles` added some), `aurelia1-devtools.spec.ts` 5 times, `store-devtools.spec.ts` 3 times (300 ms, the round 14 QA "Store Pause e2e" limit).

Roadmap feature id: `deterministic-timers` (roadmap "Next: round 16", item 3; architecture §22 R16-3).
Dependencies: build after `aurelia1-lookups-and-download` and `save-page-and-ide-refusal`, which touch `profiler.spec.ts` too.

## What Changes

- `TimelineDeps` gets `setTimeout`; `install.ts` passes `timers.setTimeout`; `timeline.ts` calls only `deps.setTimeout`.
- `tests/hook-timeline.spec.ts` drives the Timeline with a fake clock and has no `macrotask()`.
- `tests/hook-profiler.spec.ts` resolves the 30 ms `activate` promise itself.
- The four e2e files wait on conditions (`expect.poll`, `toHaveText`, `toHaveAttribute`) instead of `waitForTimeout`; a fixed wait stays only with a comment that says why no condition can be read.
- No product behaviour changes; no visible text changes.

Aurelia 1: works as before (the v1 navigation timers are the ones being injected).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: ADDED "Timeline timers come from the hook's deps".

## Impact

`src/hook/timeline.ts`, `src/hook/install.ts`; `tests/hook-timeline.spec.ts`, `tests/hook-profiler.spec.ts`; `e2e/tests/prehook.spec.ts`, `e2e/tests/profiler.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`, `e2e/tests/store-devtools.spec.ts`. No user guide change.
