# Design

## Context

`finishLeakCheck` in `src/sidebar/sidebar-debug-host.ts` loops `collectLeakGarbage` up to `LEAK_GC_ROUNDS` (5) times while it returns a number above 0, then evaluates `LEAK_FINISH` (`queryObjects` and the hook's `finishLeakCheck`). Round 20 tried, measured and dropped: `queryObjects` per round, a 100 ms pause between rounds (4/550), old-generation arrays, a growing ballast. A forced full collection needs `chrome.debugger` (out).

## Decisions

**D1 One recheck (built, measured, reverted).** After the loop, if the last count was above 0, wait 1000 ms and run the loop once more. Commit `9be134b`, reverted in `6feb9c8` after the measurements below.

**D2 No product copy.** No "Check again" button: one place per action, and Start again already exists.

**D3 Fallback (built).** The guide's Check for leaks text gains: "Rarely, mostly when the computer is busy, Chrome keeps a removed component until a later, deeper garbage collection, and it shows with "No reason the extension can see". Press **Start again** and repeat the round trips to confirm." Known limitations and Antora Troubleshooting gain a one-line version. The test stays without retry.

## Measurements

All on the Aurelia 1 route round trip (`leak-check-devtools.spec.ts`), `--repeat-each` with 4 workers, headless real DevTools.

| Build | Runs | False reports |
| --- | --- | --- |
| D1 (one 1 s recheck) | 50, then 80 | 1, then 2 |
| D1 rounds logged | 40 | 2: count the same in all 10 rounds (`[1 x10]`, `[3 x10]`) |
| Rechecks after 1, 2, 4 and 8 s | 60 | 2: count the same in all 25 rounds, components "removed 18 s ago" |
| Old loop, plus an empty page task after each count (clears WeakRef kept objects) | 100 | 5 |
| Heap snapshot of the page before Check, every run | 60 | 0 |

- In a failing run a heap snapshot taken after the report no longer contains the reported components; the only path to a page component is the live `HomePage` through the hook's value lookup (`AppRouter` row), which is expected.
- A heap snapshot before Check frees them in every run and finds no strong path from a root.
- So it is not timing: Chrome keeps them until a memory-reducing collection (as a heap snapshot runs), which `queryObjects` and allocation do not start. Only `chrome.debugger` (`HeapProfiler.collectGarbage`) could, and it is out.

## Copy

D3 sentence above; Known limitations: "Check for leaks can rarely list a removed component with "No reason the extension can see" that Chrome frees only in a later, deeper garbage collection; press Start again to confirm."

## Risks

- The RC1 suite runs on one worker and did not show it this round; under parallel load the v1 round trip can still fail about 2-5 in 100. The test keeps no retry, so a failure shows the limit instead of hiding it.
