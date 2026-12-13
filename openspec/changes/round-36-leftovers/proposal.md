## Why

The round 36 QA did not pass on two defects outside the round 36 change, and the round 36 review left one open point:
1. On Aurelia 1 the inspector's Computed section gains the bindables `name`, `email` and `role` as get/set rows about 1.5-3 s after a `user-card` is selected, so `inspector-devtools` "expands the object-valued Computed setter row contact … on Aurelia 1" finds two `email` rows when it reads late (3 of 3 on HEAD, 6 of 6 on the round 35 build `29dddac3`). A bindable is not a computed property.
2. One `.notice-error` appeared after Break and resume in `property-watch-devtools` once in the round 36 full suite and in none of 17 repeats.
3. After Reload and profile, `awaitingReload` in `src/panel/tabs/profiler-tab.ts` is cleared only by a recording answer. If the new page never records (the reload fails or the hook never arms), the tab shows "Recording…" forever.

Roadmap feature id: `round-36-leftovers` (roadmap "Next: round 37", item 0). Dependencies: none.

## What Changes

- Find the cause of the late Computed bindable rows on Aurelia 1, write a failing test, and fix it: Computed lists class getters only, never a bindable of the component (Aurelia 1 and 2).
- The Break and resume check gets a diagnostic: on failure it already names the tab and text (`ad7ea709`); add the notice's source (which call failed) so the next occurrence names the cause. A product fix only if the cause is found.
- Reload and profile waits a bounded time for the new page to record: after 5 s without a recording answer, `awaitingReload` is cleared and the normal not-recording path stops the tab.

Aurelia 1 first: defect 1 is Aurelia 1 only; the Computed fix is checked on both fixtures.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `component-inspector`: Computed never lists a bindable.
- `profiler-tab-ui`: Reload and profile stops waiting for the new page after 5 s.

## Impact

`src/hook/component-extras.ts` (or the read path that adds the rows, per the cause), `src/panel/tabs/profiler-tab.ts`, `tests/component-extras*.spec.ts` or the hook spec that covers Computed, `tests/profiler-tab.spec.ts`, `e2e/tests/inspector-devtools.spec.ts`, `e2e/tests/property-watch-devtools.spec.ts`. No new dependency, permission or manifest change; the pre-hook unchanged (3753 bytes, at most 3840).
