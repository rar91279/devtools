## Why

Two round 17 answers are wrong for the user, as found by the round 17 Senior Engineer review: Show instances of `user-card` also lists `user-card-list` (against the `ranked-by-type` scenario "only `user-card` instances are listed"), and Find in state drops the other children of a row whose key matched once one of its children matches too, so they cannot be opened while the field has text.

Roadmap feature id: `round-17-leftovers` (roadmap "Next: round 18", item 6; architecture §24 R18-6). Leftover (a), the eager State tree build, stays in `backlog.md` ("round-18 candidates" 5).
Dependencies: round 17 `ranked-by-type`, `find-in-state`.

## What Changes

- After Show instances, Ranked lists only rows whose name equals the component's name, until the filter text changes.
- In Find in state, a row that matches by key keeps all its children: those holding a match are expanded to it, the others are kept collapsed.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: ADDED "Show instances lists one component".
- `store-tab`: ADDED "Find keeps a key match's children".

## Impact

`src/panel/tabs/profiler-tab.ts` (`showInstances`, `rankedItems`), `src/sidebar/store-format.ts` (`findInState`), `tests/profiler-tab.spec.ts`, `tests/store-format.spec.ts`. No docs change (the guide already describes the intended behaviour).
