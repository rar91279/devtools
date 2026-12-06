## Why

After round 11 the user found that the selected waterfall row's information is "not seen instantly": it is a one-line status at the very bottom, under the legend and the zoom buttons. The type legend and Zoom buttons also sit under the waterfall, where they are found last. The user also wants to zoom with the mouse wheel and a modifier key, as in Chrome's Performance panel.

Roadmap feature id: `profiler-detail-and-zoom` (roadmap "Next: round 12", item 4; architecture §18 R12-4).
Dependencies: none (builds on round 11 `profiler-waterfall`).

## What Changes

- One bar above the waterfall: the row-type legend toggles and Zoom in / Zoom out / Fit.
- A "Selected row" details region directly under the waterfall with the detail lines and the actions Select in Components, Open in Sources, Open in editor, Show in Timeline, Copy URL.
- Ctrl+wheel (Cmd+wheel on macOS) and trackpad pinch zoom around the pointer; plain wheel scrolls.
- Zoom button titles name the wheel.

Aurelia 1: the Profiler tab stays hidden on Aurelia 1 (round 11); no change.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: REMOVED "Row types legend", "Waterfall zoom"; ADDED "Legend and zoom above the waterfall", "Waterfall zoom with buttons, keys and wheel", "Selected row details under the waterfall".

## Impact

`src/panel/tabs/profiler-tab.html|ts|css`, `profiler-waterfall.html|ts|css`; specs, user guide Profiler, Antora `profiler.adoc`, Profiler screenshots (regenerated in item 6).
