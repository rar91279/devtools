## Context
`timeline.ts` opens its patches through `gateFor` per recorded layer and `followCause` holds the cause. `updates.ts` reads it for each binding write. The hint is in `inspector-view.ts:915` and `inspector-view.html:292`, and quoted in the Components page, three e2e specs and `tests/inspector-view.spec.ts:1077-1098`. architecture.md section 4: `getRecentUpdates` keeps its shape; the cause's `rowId` becomes optional in `src/shared/types.ts`; no new type.

## Verify first
- Red test: Track updates on, Timeline off, click, write: the update has the cause and `getTimeline` holds no row.
- Unit benchmark for one event dispatch and one binding write with Track updates off, on, and on with the Timeline. Off must be unchanged. The page-level measurement (`HOOK_MEASURE`) is QA's.
- Measure `build/hook.js`; stop and report over 900 bytes.

## Decisions
- A `why` flag on the recorder opens the gates for events, messages and navigation. `note(layer, title, target)` runs `followCause` without a row id and never stores or emits.
- Built as a second follower: `createCauses` in `timeline.ts` exists twice, once for causes with a row (`timeline.cause()`) and once for updates (`timeline.updateCause()`). One shared holder would let a cause without a row hide the recorded one from Store, Messaging and the Profiler when the Timeline leaves a layer out. A wrapper that is open only for `why` never touches the recorded holder, so an unrecorded publish or event does not clear it.
- `timeline.causes(on)` is called from `enableUpdateHighlight` and off on the DevTools-closed message.
- Exclude rules apply: an excluded event is no cause.
- `timeline.cause()` for Profiler, Store and Messaging still returns only causes with a row id, since their links need a row. Only updates take causes without one.
- "Record the Timeline to see which bindings call it." in Resources is another feature and stays.

- `RecentUpdatesResult.recording` served only the hint and is gone; the result keeps its `{ updates }` shape.
- A navigation during the page load is named "Navigated to …", not "Page loaded at …", so a later recording still gets its page load row.
- Aurelia 1: `pushState` outside the router is no cause without a recording; it is recorded one task later, when its writes are done.

## Measured
`CAUSES_BENCH=1 bun test tests/hook-causes-bench.spec.ts` (Bun, happy-dom, median of 15 runs of 20,000 calls, two runs each):

| State | Event before | Event after | Write before | Write after |
|---|---|---|---|---|
| All off | 0.20 µs | 0.19 to 0.20 µs | 0.12 µs | 0.10 to 0.11 µs |
| Track updates on | 0.15 to 0.16 µs | 0.45 to 0.47 µs | 0.28 to 0.29 µs | 0.27 µs |
| Track updates and Timeline on | 2.36 to 2.42 µs | 2.40 to 2.44 µs | 0.29 to 0.31 µs | 0.30 µs |
| Timeline on | 2.34 to 2.49 µs | 2.41 to 2.45 µs | 0.14 to 0.16 µs | 0.13 to 0.14 µs |

The page-level figure (`HOOK_MEASURE`) is QA's. hook.js grew by 676 bytes.

## Noise review
One line less (the hint). The cause words stand where they stand today.

## Risks
Overhead for every handled event while Track updates is on: bounded by the same depth counter, no stack is taken.
