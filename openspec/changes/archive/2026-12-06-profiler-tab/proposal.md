## Why

Users asking "which component is slow" today have two partial answers: the Timeline lists lifecycle rows with durations, and the opt-in Performance panel track draws Aurelia spans inside Chrome's profiler, which needs a Chrome recording and "Show custom tracks". Neither ranks components or shows a whole activation at a glance inside the Aurelia panel. React, Preact and Angular DevTools ship an in-panel profiler with a flame graph and a ranked chart. The user picked `profiler-tab` as item 2 of round 6.

Roadmap feature id: `profiler-tab` (roadmap "Next: round 6", item 2; Angular analysis A6; deferred-analysis "A6 profiler-tab"; backlog next-round #34).
Dependencies: `timeline-recording` (the `activate`/`deactivate` wrapper and its gate in `src/hook/timeline.ts`), `component-update-highlighting` (the `updateTarget` patch and `binding-owners` in `src/hook/updates.ts`), `devtools-panel` (tab list), `hook-event-stream` is not used (pull only).

## What Changes

- New hook module `src/hook/profiler.ts` and hook methods `startProfiling()`, `stopProfiling()` and `getProfilingStatus()`. While profiling, the existing lifecycle wrapper records custom element `activate`/`deactivate` spans with their parent component, and the existing `updateTarget` patch records, per component, how many binding updates ran and how long they took. Records are grouped into frames (one animation frame each). While not profiling the patches cost one flag check, as today.
- New panel tab **Profiler** after Timeline: Record/Stop (Ctrl+E while the tab is active), Clear, a frame strip, a **Flame graph** view and a **Ranked** view of the selected frame, both hand-rolled SVG, and a detail line with "Show in Components".
- Recording stops by itself at 500 frames or 20,000 spans and says so. Closing DevTools stops it.
- Aurelia 1: the tab shows "Not supported in this version" (there is no v1 lifecycle patch).

Out of scope: profiles of Aurelia 1, export and import of profiles, comparing two profiles, per-binding breakdown ("why did this update" is next-round #2), recording from page start (Reload and record), CPU-only time, live charts while recording, showing profiles in the Timeline.

## Capabilities

### New Capabilities
- `profiler-recording`: hook contract, what is recorded, frame grouping, caps, cost while off, stop on DevTools close.
- `profiler-tab-ui`: the Profiler tab, its toolbar, frame strip, flame graph, ranked chart, detail line, states and copy.

### Modified Capabilities
- `devtools-panel`: "Feature tab list" gains Profiler between Timeline and Router.

## Impact

- Hook: new `src/hook/profiler.ts`; `src/hook/timeline.ts` (lifecycle gate also opens for the profiler, wrapper reports spans); `src/hook/updates.ts` (the `record` gate gets a second consumer and times `orig` only while profiling); `src/hook/install.ts` (methods, devtools-closed stop).
- Shared: `src/shared/types.ts` profiler block; `src/shared/profile.ts` (pure: self time, ranking, flame layout).
- UI: `src/panel/tabs/profiler-tab.ts|html|css`, registered in `src/panel/main.ts` and the tab table in `panel-app.ts`; `src/sidebar/sidebar-debug-host.ts` methods.
- Tests: `tests/hook-profiler.spec.ts`, `tests/profile.spec.ts`, `tests/profiler-tab.spec.ts`, additions to `tests/hook-timeline.spec.ts`, `tests/hook-updates.spec.ts`, `tests/panel-app.spec.ts`; e2e `e2e/tests/profiler.spec.ts`. The tab-list e2e assertions move from six to seven tabs.
- No new dependencies, permissions or tokens beyond what D8 allows.
