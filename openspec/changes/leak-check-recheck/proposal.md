## Why

Check for leaks can report a component that was removed a moment ago as "still in memory". Round 20 `round-19-leftovers` (a) measured it at 7 of about 350 runs of the Aurelia 1 route round trip under load: garbage collection timing, the components were freed about 1 s later, with no retaining path. A user gets a false leak, and the RC1 suite flakes on that test.

Roadmap feature id: `leak-check-recheck` (roadmap "Next: round 22", item 2; architecture §28 R22-2; `closeout-round-22.md` #2; `backlog.md` cross-cutting "Flaky v1 leak check", now closed there).

## What Changes

- `SidebarDebugHost.finishLeakCheck`: when the collection rounds end with a count above 0, wait 1 s and run the rounds once more before the final `finishLeakCheck`.
- No wait when the first rounds end at 0; no new hook method, no new button, no new copy.
- Only if the e2e still flakes after the change: one sentence in the user guide's Memory limits.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `leak-check`: ADDED "Recheck after a wait".

## Impact

`src/sidebar/sidebar-debug-host.ts`, its leak unit test, spec `leak-check`; `docs/user-guide.md` and Antora `memory.adoc` only in the fallback case. No permission, no dependency, no pre-hook bytes.
