## Why

A Profiler activity says "user-card · 340 binding updates · 12 ms" but not which binding; the user guesses or bisects the template. The recorder already keeps time and count per binding and throws the split away at Stop. And nothing outside the Profiler tab shows that it is recording, so a forgotten recording keeps costing; the Timeline tab already has a recording dot. Closes backlog #81.

Roadmap feature id: `profiler-binding-detail` (roadmap "Next: round 31", item 2). Dependencies: `round-30-leftovers` (f) (hook build).

## What Changes

- The update detail of a component lists its bindings by time, at most 10, each with its expression text, its target property when known, its count and time; "and N more" when cut.
- Built at Stop from the per-binding stats the recorder keeps today; no new work while recording.
- Saved and imported profiles carry the binding lines; older profiles load without them.
- The Profiler tab label shows the recording dot while the Profiler records; each dot's title names its tab.
- Aurelia 1 and Aurelia 2 (v1 expressions through `v1-bindings.ts`).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-recording`: ADDED "Per-binding stats in update spans".
- `profiler-tab-ui`: ADDED "Bindings in the update detail", "Profiler recording dot on the tab".

## Impact

`src/hook/profiler.ts` (`updateSpans`), `src/shared/types.ts` (`WaterfallSpan.bindings`), `src/hook/v1-bindings.ts` (expression text), `src/panel/tabs/profiler-tab.ts` (update detail, recording calls), `src/panel/panel-app.ts` (`setTimelineRecording` becomes per tab), `src/sidebar/components/tab-bar.html|ts`, `src/shared/profile.ts` (saved profiles), unit tests, e2e on both fixtures, guide Profiler, Antora `profiler.adoc`. Stop-time work only; the recording cost is measured to show no change. No permission, dependency or pre-hook byte.
