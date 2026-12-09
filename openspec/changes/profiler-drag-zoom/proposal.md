## Why

To look at one burst inside a long activity the user zooms step by step and scrolls; in Chrome's Performance panel they drag over the time range instead. The Profiler has every zoom but that one. Closes backlog #82 (its re-layout half already holds and gets an e2e).

Roadmap feature id: `profiler-drag-zoom` (roadmap "Next: round 30", item 5). Dependencies: `store-action-as-test` first (build order only).

## What Changes

- Drag across the waterfall's ruler to zoom to that range: a translucent band follows the pointer; on release the waterfall zooms so the band fills the visible track (up to the existing 64x) and scrolls its start to the left edge.
- Esc while dragging cancels; a drag under 4 px does nothing. Fit (`0`) goes back as today.
- The ruler's title says "Drag to zoom to a range"; buttons, keys and Ctrl/Cmd+wheel stay.
- An e2e pins that a panel resize keeps the bars' share of the track.
- Aurelia 1 and Aurelia 2 alike (panel code only).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `profiler-tab-ui`: ADDED "Drag on the ruler to zoom", "Bars follow a panel resize".

## Impact

`src/panel/tabs/profiler-waterfall.ts|html|css`, unit tests, e2e on both fixtures, guide Profiler ("Zoom"), Antora `profiler.adoc`. No hook change, no permission, dependency or pre-hook byte. Not a recording path.
