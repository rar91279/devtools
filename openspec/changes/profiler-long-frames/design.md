# Design

## Context

HEAD `d4e7f20` (names binding, lines not). `createInteractions` observes `event` and `long-animation-frame` between `start` and `stop`; `onFrames` keeps frames with scripts; `longestScript` names an interaction's script; `stop` returns interactions only. `profiler.ts` `halt` calls `slow?.stop()`; `stop` snapshots activities. `Activity` has no frames. `profile-file.ts` checks activities and interactions. The v2 fixture has `?slowscript` (a plain click listener `busyScript`); the v1 fixture has none.

## Decisions

**D1 Keep frames.** `onFrames` keeps every frame as `{ start, end, blocking, scripts }` (`blockingDuration` when present, else 0); when the list passes 400 it drops the shortest half (amortised, no sort per frame). `stop` returns `{ interactions, frames }` with the 200 longest frames, each with its longest script (the `longestScript` shape: name, url, charPosition, duration) or none.

**D2 Attach per activity.** `profiler.stop` sorts frames by start once and, per activity in start order, takes those overlapping `[act.start, act.end]`; up to five, longest first, as `frames?: LongFrame[]`; `LongFrame { start: number; duration: number; blocking: number; script?: InteractionScript }`. Activities with none get no field.

**D3 Detail.** The activity detail gains a "Long frames" group: one line per frame "frame 180 ms (blocking 130 ms) · longest script renderChart 150 ms", **Open in Sources** and **Open in editor** at the right end in `open-actions` (the slow-interaction script line's code reused), or "no script attribution" with no actions. Hidden when the activity has no frames.

**D4 Saved profiles.** `isActivity` accepts `frames` when it is an array of objects with numeric `start`, `duration`, `blocking` and an optional valid script; anything else is "not a profile".

**D5 v1 fixture.** `?slowscript` on the v1 fixture adds the same Slow script click button with a plain click listener that busy-waits, built in code so the tree stays the same.

**D6 Decided defaults** (roadmap ASK USER): no frames on the waterfall axis; frames without scripts are kept and say "no script attribution".

## Measurement

The recording-cost run with the Profiler recording (500 counter clicks), before and after, within run noise: the observer already runs while recording; the new work is a push per frame and one pass at Stop.

Result (`MEASURE=1` in `e2e/tests/profiler-own-update-time.spec.ts`, median of 7, two runs each, same hour):

| Fixture | Before (149ff78) | After |
|---|---|---|
| Aurelia 2 | 3.6 ms, 3.3 ms | 3.4 ms, 3.4 ms |
| Aurelia 1 | 2.6 ms, 2.8 ms | 2.8 ms, 3.0 ms |

Within run noise: these clicks make no long frame, so the new code does not run while they are measured.

## Notes from the build

- `stop()` still returns the interactions, so its callers and tests are unchanged; the frames come from a new `frames()` read after `stop()`, which also drops the raw frame list and the event map so nothing stays alive between recordings.
- Frames are attached with one filter per activity over at most 200 frames, which is cheaper to read than a sorted sweep and costs nothing measurable at Stop.
- A plain click listener opens no Profiler activity, so on both fixtures Slow script click also adds 1 to the counter in a second listener; the update opens an Updates activity that the frame overlaps. busyScript stays the frame's longest script.
- The Aurelia 2 e2e fixture is minified, so its function name is matched loosely; the Aurelia 1 build keeps names and the docs build is not minified, so both read `busyScript`.
- Open in editor turns the script's character position into a line and column with the new `scriptSiteAt`, which `openScriptAt` now uses too.

## Risks

- LoAF attribution differs between Chrome versions; the e2e skips with a reason when `long-animation-frame` is unsupported.
