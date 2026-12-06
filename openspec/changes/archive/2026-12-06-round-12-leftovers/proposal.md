## Why

The round 12 QA pass found three small defects: the Timeline's "Show subscribers" button has no own style and sits flush against the pane edge, unlike "Show in Router" and "Show in Profiler"; a few positioned controls still use raw px offsets the spacing check does not read; and in the narrow Profiler layout the "Selected row" lines end in an ellipsis, so the detail the user selected is cut.

Roadmap feature id: `round-12-leftovers` (roadmap "Next: round 13", item 1; architecture §19 R13-1).
Dependencies: none.

## What Changes

- "Show subscribers" becomes a text button and the first button of the Event section's links line.
- "Show <n> new", waterfall bars and the Regex toggle are positioned with `--space-*`; the spacing check also reads `top`, `right`, `bottom` and `left`.
- Below 480 px the Selected row lines wrap.

Aurelia 1: same behaviour (the Timeline's Messages rows exist on both).

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-tab-ui`: MODIFIED "Show subscribers from a message row" (place and style).
- `ui-theme`: ADDED "Offsets use the spacing scale".
- `profiler-tab-ui`: MODIFIED "Profiler narrow layout" (Selected row wraps).

## Impact

`src/panel/tabs/timeline-tab.html|css`, `src/panel/tabs/profiler-waterfall.css`, `src/panel/tabs/profiler-tab.css`, `src/sidebar/sidebar-app.css`, `tests/spacing.spec.ts`; specs; user guide and Antora only if a screenshot shows the button (regenerate `timeline` shots).
