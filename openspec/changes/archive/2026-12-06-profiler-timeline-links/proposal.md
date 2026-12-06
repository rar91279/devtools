## Why

The Timeline's Lifecycle layer writes one row per `activate`/`deactivate` with its duration; the Profiler draws the same calls. Two surfaces show the same durations, and neither leads to the other. The user chose to remove the Lifecycle layer and link both tabs both ways (`profiler-rethink.md` §3.6, §11 answer 2). Startup activations and early requests can only be profiled from a reload, which the Timeline already does with "Reload and record".

Roadmap feature id: `profiler-timeline-links` (roadmap "Next: round 11", item 4; architecture §17 R11-4).
Dependencies: `profiler-waterfall`.

## What Changes

- The Timeline Lifecycle layer is removed: chip, row kind, type word, the `lifecycle` layer id, its hook recording; stored settings that still contain it load and drop it.
- The Profiler gets "Show in Timeline" on activities and navigation rows.
- The Timeline gets "Show in Profiler" on rows whose time falls inside an activity of the shown profile.
- The Profiler gets "Reload and profile", reusing the record-on-start injection with `{ profile: true }`.
- The Performance track keeps its Components track.

Out of scope: merging the two tabs; a Timeline row for activities.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-recording`: REMOVED "Lifecycle layer rows", "Record from startup"; MODIFIED "Timeline control contract", "App roots from getAppRecords"; ADDED "Record from startup flag", "Startup controller trap", "Reload and record injection".
- `timeline-tab-ui`: MODIFIED "Timeline toolbar", "Row type words", "Timeline empty text", "Aurelia 1 chips", "Hook config synced on show"; REMOVED "Event list"; ADDED "Timeline event list", "Show in Profiler", "Stored Lifecycle layer dropped".
- `profiler-tab-ui`: ADDED "Show in Timeline from the Profiler", "Reload and profile".
- `profiler-recording`: ADDED "Profile from startup".

## Impact

- `src/hook/timeline.ts` (no lifecycle rows; the `activate` wrapper stays for the profiler, Performance track, errors and pending activations), `src/hook/startup.ts`, `src/hook/install.ts`, `src/shared/types.ts` (`TimelineLayer`), `src/shared/preferences.ts` (drop `lifecycle` on load), `src/panel/tabs/timeline-tab.*`, `src/panel/tabs/profiler-tab.*`, `src/sidebar/sidebar-debug-host.ts` (`reloadAndRecord` with `profile`), `src/panel/panel-app.ts` (cross-tab show).
- Tests: `tests/hook-timeline.spec.ts`, `tests/hook-startup.spec.ts`, `tests/preferences.spec.ts`, `tests/timeline-tab.spec.ts`, `tests/profiler-tab.spec.ts`; e2e `timeline.spec.ts`, `reload-and-record-devtools.spec.ts`, `profiler.spec.ts`; user guide and Antora Timeline and Profiler pages.
- No new dependency, permission or pre-hook byte.
