# Design

## Context

The Timeline records five layers (`events`, `event-bus`, `lifecycle`, `navigation`, `errors`); the `lifecycle` layer uses the `Controller.prototype.activate/deactivate` wrapper, which also feeds the Profiler, the Performance track, error capture and pending activations. "Reload and record" injects `__AURELIA_DEVTOOLS_RECORD_ON_START__` with the pre-hook and hook sources through `inspectedWindow.reload({ injectedScript })`. Cross-tab jumps use the panel's existing show-in-tab path (`showTimelineAt(t)` for the Store and Router).

## Decisions

**D1 Remove the Lifecycle layer.** `TimelineLayer` loses `lifecycle`; the `activate` wrapper stops writing Timeline rows but stays for its other users. The chip, the type word "Lifecycle", the duration column and its slow style go. `configureTimeline` ignores an unknown `lifecycle` entry. Stored settings (`timelineLayers`) drop `lifecycle` on load without an error and keep the rest. The Timeline empty text becomes "Press Record, use the app, then press Stop. Events, messages and navigations show up here."; on Aurelia 1 it stays "Press Record, use the app, then press Stop. Messages, navigations and errors show up here." The Timeline Errors chip hint keeps "failed lifecycle hooks" (errors are still recorded).

**D2 Show in Timeline.** The Profiler's activity detail (shown when an activity is selected and no row) and navigation rows get a text button "Show in Timeline" (`aria-label` "Show <activity or navigation> in Timeline"), calling the existing `showTimelineAt(timeOrigin + start)`. When the Timeline has no row at that time it selects the nearest row after it, as the Store does today.

**D3 Show in Profiler.** A Timeline row whose time `t` (Timeline clock) lies inside an activity of the profile currently shown in the Profiler (`timeOrigin + activity.start <= t <= timeOrigin + activity.end`) gets a text button "Show in Profiler" in its detail (`aria-label` "Show <title> in Profiler"). It switches to the Profiler, selects that activity and the deepest row whose span contains `t` (the navigation row for navigation rows). Otherwise nothing is rendered (no disabled button). The Timeline learns the shown profile's activity ranges from the panel, not from the hook.

**D4 Reload and profile.** A Profiler toolbar button "Reload and profile" (title "Reload the page and record from the start", next to Record, hidden on Aurelia 1 like the tab). It calls `reloadAndRecord({ profile: true })`; the injected flag gets `profile: true` and the hook starts profiling at install, before the app's first activation and before `IFetchFn` captures `fetch` (so the app keeps our pass-through wrapper, architecture §17.5). The Profiler shows the recording state and the user stops it with Stop. The Timeline is not started by `profile: true` alone.

## Copy

| Where | Before | After |
|---|---|---|
| Timeline Layers | Events, Messages, Lifecycle, Navigation, Errors | Events, Messages, Navigation, Errors |
| Timeline empty (v2) | "… Events, messages, lifecycle hooks and navigations show up here." | "… Events, messages and navigations show up here." |
| Timeline row detail | nothing | "Show in Profiler" (only inside a shown activity) |
| Profiler activity / navigation | nothing | "Show in Timeline" |
| Profiler toolbar | Record, Clear | Record, Reload and profile, Clear |

## Aurelia 1 and 2

Aurelia 1 never had the Lifecycle chip; its chips stay Messages, Navigation, Errors. The Profiler and its buttons are Aurelia 2 only.

## Risks

- Users who read activation durations in the Timeline: the user guide points to the Profiler; Show in Profiler appears on rows of a profiled time.
- e2e and unit tests that use the `lifecycle` layer are rewritten to use the Profiler or another layer in the same group.

## Implementation notes

- The `lifecycle` id is dropped by the existing layer parser (`parseLayers` in the Timeline tab), not by a separate preferences step. The layer keys are now 1 to 4.
- The Timeline row duration column, its 16 ms warn style and the `--layer-lifecycle` token are gone.
- "Show in Timeline" is one detail button: it names the selected navigation row when one is selected in the waterfall, otherwise the selected activity. It also shows for hook, request and other rows, pointing at the activity start.
- "Show in Profiler" matches a row to an activity with 1 ms of slack: the Timeline stamps a row just after the profiler saw the same call, so a `navigation-end` row can lie a hair past the activity end. The Timeline reads the shown profile from the panel's `profilerTab`, so the button appears without reselecting the row once a profile is shown.
- Reload and profile calls `profiler.start()` at install and `profiler.adopt(controller)` from the startup trap, which installs the compile, render and `Controller.$el` wrappers from the first controller's container. The root template compile can come before the trap, so it may be missing from the first activity.
- Change from the plan: the first activity of a reload is named "app activate", not "Navigation to /". The router starts its first navigation after the root activation, and the activity is opened by the root template compile or render. An activity still named "Updates" now takes the name of the first activation or navigation recorded in it (profiler-recording "Activity names").
