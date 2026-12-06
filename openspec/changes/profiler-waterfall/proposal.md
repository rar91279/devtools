## Why

The Profiler draws one animation frame at a time as a flame graph of `activate`/`deactivate` bars. With activities, typed spans and requests (items 1 and 2) the user can finally see a navigation, its router hooks, the request a hook waited for and the template it compiled, but only as one waterfall per activity. The user chose: the Waterfall replaces the Flame graph and Ranked stays; request rows show the path, the full URL is in the detail with Copy URL; after Stop the longest activity is selected (`profiler-rethink.md` §3.5, §11 answers 1, 6, 7).

Roadmap feature id: `profiler-waterfall` (roadmap "Next: round 11", item 3; architecture §17 R11-3).
Dependencies: `profiler-activities`, `profiler-requests`.

## What Changes

- Activities list (left) and Waterfall tree (right) replace the frame strip and the Flame graph.
- Typed rows with a shared time axis; own time solid, waiting hatched; colours `--wf-*` per type, light and dark.
- Legend under the waterfall with a word per type; each type toggles.
- "Zoom in", "Zoom out", "Fit" buttons and `+`, `-`, `0` keys.
- 1,000 rows drawn, then "Show 500 more".
- A detail line per row kind, with "Select in Components", "Open in Sources", "Open in editor" and, for requests, the full URL and "Copy URL".
- Ranked columns "Component", "Own time", "Waiting", "Requests".
- "Other requests (<n>)" entry at the end of the list.
- New state texts; narrow layout stacks the list above the waterfall.
- The v2 snapshot types, the adapter, `ProfileFrame` math and the Flame graph code are deleted.

Out of scope: Show in Timeline / Show in Profiler and Reload and profile (item 4), drag-to-zoom (round 12), Aurelia 1.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: REMOVED "Profiler toolbar with words", "Profiler states and copy", "Frame strip", "Flame graph", "Update bars", "Ranked chart", "Detail line and navigation", "Awaited time apart from work", "Open the profiled component's code"; ADDED the toolbar, states, activities, waterfall, legend, zoom, row cap, detail, Ranked, code links and narrow layout requirements.
- `ui-theme`: ADDED "Waterfall colours".

## Impact

- `src/panel/tabs/profiler-tab.ts|html`, new `src/panel/tabs/profiler-waterfall.ts|html` (custom element, registered in `src/panel/main.ts`), `src/shared/profile.ts` (waterfall layout and ranked math on v3), `src/shared/types.ts` (v2 types removed), `src/sidebar/tokens.css`, `src/sidebar/sidebar-app.css`.
- Tests: `tests/profiler-tab.spec.ts`, `tests/profile.spec.ts`; e2e `profiler.spec.ts`; Antora `profiler.adoc` and its screenshot.
- No new dependency or permission.
