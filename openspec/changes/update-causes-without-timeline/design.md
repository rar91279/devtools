## Context
`timeline.ts` opens its patches through `gateFor` per recorded layer and `followCause` holds the cause. `updates.ts` reads it for each binding write. The hint is in `inspector-view.ts:915` and `inspector-view.html:292`, and quoted in the Components page, three e2e specs and `tests/inspector-view.spec.ts:1077-1098`. architecture.md section 4: `getRecentUpdates` keeps its shape; the cause's `rowId` becomes optional in `src/shared/types.ts`; no new type.

## Verify first
- Red test: Track updates on, Timeline off, click, write: the update has the cause and `getTimeline` holds no row.
- Unit benchmark for one event dispatch and one binding write with Track updates off, on, and on with the Timeline. Off must be unchanged. The page-level measurement (`HOOK_MEASURE`) is QA's.
- Measure `build/hook.js`; stop and report over 900 bytes.

## Decisions
- A `why` flag on the recorder opens the gates for events, messages and navigation. `note(layer, title, target)` runs `followCause` without a row id and never stores or emits.
- `timeline.causes(on)` is called from `enableUpdateHighlight` and off on the DevTools-closed message.
- Exclude rules apply: an excluded event is no cause.
- `timeline.cause()` for Profiler, Store and Messaging still returns only causes with a row id, since their links need a row. Only updates take causes without one.
- "Record the Timeline to see which bindings call it." in Resources is another feature and stays.

- `RecentUpdatesResult.recording` served only the hint. It goes if nothing else reads it.

## Noise review
One line less (the hint). The cause words stand where they stand today.

## Risks
Overhead for every handled event while Track updates is on: bounded by the same depth counter, no stack is taken.
