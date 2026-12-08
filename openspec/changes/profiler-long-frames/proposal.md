## Why

An activity that takes 300 ms with little Aurelia time leaves the user guessing what else ran. Chrome's Long Animation Frames say which script ran long in each frame; the Profiler already observes them while it records, but uses them only to name the script behind a slow interaction and then throws them away.

Roadmap feature id: `profiler-long-frames` (roadmap "Next: round 28", item 4; backlog #98). Dependencies: none (after `profiler-waits-for`, which touches the same detail code).

## What Changes

- The recording keeps the long animation frames it saw (at most 200, the longest), with their longest script.
- Each activity gets the frames that overlap it, up to five, longest first.
- The activity detail lists "Long frames": "frame 180 ms (blocking 130 ms) · longest script renderChart 150 ms" with Open in Sources and Open in editor, or "no script attribution".
- Saved profiles accept the optional frames. Aurelia 1 and 2.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Long animation frames per activity".
- `profiler-tab-ui`: ADDED "Long frames in the activity detail".

## Impact

`src/hook/interactions.ts` (`onFrames`, `stop`), `src/hook/profiler.ts` (`halt`, `stop`), `src/shared/types.ts` (`Activity`, `LongFrame`), `src/panel/profile-file.ts` (`isActivity`), `src/panel/tabs/profiler-tab.ts|html`, the v1 fixture (`?slowscript` like v2's), unit and e2e specs, guide Profiler, Antora `profiler.adoc`. No permission, dependency or pre-hook byte; no new observer.
