# Design

## Context

`finishLeakCheck` in `src/sidebar/sidebar-debug-host.ts` loops `collectLeakGarbage` up to `LEAK_GC_ROUNDS` (5) times while it returns a number above 0, then evaluates `LEAK_FINISH` (`queryObjects` and the hook's `finishLeakCheck`). Round 20 tried, measured and dropped: `queryObjects` per round, a 100 ms pause between rounds (4/550), old-generation arrays, a growing ballast. On failing runs the weak references were empty about 1 s later. A forced full collection needs `chrome.debugger` (out).

## Decisions

**D1 One recheck.** After the loop, if the last count is above 0, `await` 1000 ms through the host's injected timer (the same seam the host's other waits use; add one if none exists, defaulting to `setTimeout`) and run the loop once more. Then `LEAK_FINISH` as today. Worst case: 2 x 5 rounds and one second.

**D2 No product copy.** The guide's "Collecting garbage and counting…" stays on screen for the longer wait. No "Check again" button: one place per action, and Check already exists.

**D3 Fallback.** If the e2e still fails under load after D1 (task 2.2), add to the guide's Memory limits: "Rarely, a component removed less than a second before Check is still reported. Press Check again to confirm." The test stays without retry.

## Copy

None (fallback sentence in D3 only).

## Risks

- One more second on pages that really leak; acceptable for a check the user starts.
- Allocation on a page near its heap limit runs twice; the 40 MB steps stay.
