## Why

"Which click felt slow, and why" is the question React Scan answers best and that Chrome's INP work made common. Our Profiler shows what Aurelia did in an activity, but not how long the user waited for the next paint or which script held the frame. Checked against the code (2026-12-06): the hook uses `PerformanceObserver` only for resource timing (`src/hook/requests.ts`); there is no Event Timing (`event`) or Long Animation Frames (`long-animation-frame`) observer anywhere.

Roadmap feature id: `slow-interactions` (roadmap "Next: round 14", item 6; architecture §20 R14-6; backlog round-14 candidate 5 folded in).
Dependencies: item 1 `round-13-leftovers` (the profile file check must accept the new optional field).

## What Changes

- While recording, the hook observes Event Timing entries of 200 ms or more and Long Animation Frames, and adds `interactions` to the profile: event type, target, owning component, input delay, processing, presentation, and the longest script of the frame.
- The Activities list gets a last option "Slow interactions (<n>)" when there are any; it lists them with their three phases, and the Selected row region says what was clicked, how the time splits, which script took longest (with Open in Sources), which components updated, and "Show activity".
- Saved profiles carry the interactions; older files load without them.

Aurelia 1: same behaviour (Event Timing is framework independent; components that updated come from the activity, so on Aurelia 1 only activations are listed).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Slow interactions".
- `profiler-tab-ui`: ADDED "Slow interactions list", "Slow interaction detail".

## Impact

New `src/hook/interactions.ts`, `src/hook/profiler.ts` (start/stop), `src/shared/types.ts` (`SlowInteraction`, optional `ProfileSnapshotV3.interactions`), `src/panel/profile-file.ts`, `src/panel/tabs/profiler-tab.ts|html|css`, `src/panel/tabs/profiler-waterfall.*`, v2 fixture (`slow-click-btn` in `app.html`), `e2e/tests/profiler.spec.ts`, specs, user guide "Profiler tab", Antora `profiler.adoc` and its screenshot.
