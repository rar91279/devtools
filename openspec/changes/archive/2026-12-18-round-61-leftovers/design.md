## Context

Code read on HEAD `41896d26`.

- `src/hook/timeline.ts`: `depth` counts the recorded event and publish handlers running now; `followCause` makes a cause-layer row pushed at `depth > 0` with a held cause a nested cause, and at `depth > 0` without a held cause a new cause that is not ended by `endCauseWithTask`. `enterHandler()` clears the cause at depth 0 and returns it; `leaveHandler(outer)` does `--depth` and restores `outer` unless back at depth 0.
- `eventWrapper` runs its general path when `gate.events` is open (`rec.events || rec.warnings || track.on`) or the profiler records. Since `0f37c7a8` a fast path skips `enterHandler`, `depth` and `leaveHandler` when only warnings open the gate. With `track.on` and `rec.events` off, the general path still does `depth++` and `leaveHandler(undefined)` although no row was pushed.
- The publish wrapper (`patchBusOf`) always records its row when it runs past the gate, so its own `depth++` is right.
- Panel: `messaging-tab.ts:525`, `store-tab.ts:560`, `timeline-tab.ts:452` each build `` ` ← ${parent}` ``; `showCause()` differs per tab only in the selected record.

## Decisions

**D1 Verify first.** A unit test in `tests/hook-timeline.spec.ts` that fails on HEAD: record `['event-bus']` with the performance track on (inject a `track` with `on: true`, or the way the existing Track updates tests turn it on), a click handler that publishes `saved` and then makes a write that is pushed as a row (or reads `timeline.cause()` after the handler): the cause is the publish row. Also keep the round 61 test "keeps the publish cause of an unrecorded handler while only bus and warnings record" green.

**D2 Fix.** In `eventWrapper`: call `enterHandler()` as now; push the Events row as now; `if (row) depth++`; in `finally`, `if (row) leaveHandler(outer)`. An excluded row (`push` returns an id-less copy) still counts as a row; the "Excluded row is no cause" test shows the publish gets no cause either way. Then delete the warnings-only fast path and check the warning-owner tests stay green (the general path sets `current` when `rec.warnings`). Rule: no new state, no new flag.

**D3 Helper.** `export const causeParent = (cause?: { parent?: string }) => cause?.parent ? ` ← ${cause.parent}` : '';` in `origin-note.ts`; the three `causeParentText` getters return `causeParent(...)` (the getters stay so templates keep reading a getter, per CLAUDE.md). `showCause()` and the template lines stay per tab: a shared custom element for one line costs more than the copy. Shortcut accepted, recorded here.

No `types.ts` addition.

## Results

- D1: `tests/hook-timeline.spec.ts` "keeps the publish cause after the publish in an unrecorded handler while the track is on" (Event bus recorded, Performance track on via `configurePerformanceTrack`). On HEAD it failed: `cause()` read after the publish was `undefined` instead of `{ rowId: "tl-1", label: "publish saved" }`.
- D2 and the fast-path removal: the test passes; all 1378 tests in `tests/hook-*.spec.ts` pass, including every warning-owner test. No test relied on the old fast path.
- `build/hook.js`: 247,110 bytes before, 247,015 after (-95).

## Risks

- Removing the fast path makes a warnings-only handler clear a cause held from earlier in the same task at depth 0. That matches the rule "a top-level handler starts without a cause"; the round 61 tests show whether anything relied on the old behaviour.
