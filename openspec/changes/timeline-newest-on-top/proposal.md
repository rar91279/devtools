## Why

The user asked during round 14: "revert sorting of Timeline - newest Events on top". The Timeline listed the oldest event first, while Messaging and the Store log already list the newest on top, so the newest event was always at the far end of a long list.

Roadmap feature id: `timeline-newest-on-top` (round 14, extra item 7, user request).
Dependencies: none.

## What Changes

- The Timeline list shows the newest row on top. The buffer still drops the oldest rows.
- While the list is scrolled to the top, new rows keep it there, also with a row selected, and no "Show N new" button appears. After scrolling down, the rows in view stay in place and "Show N new" sits at the top of the list and jumps back to the top; Home does the same.
- The dropped-rows notice moves to the end of the list, next to the oldest rows.
- Up/Down/Home/End follow the visual order; selection and focus stay on the same row when newer rows arrive.

Aurelia 1: same behaviour.

## Capabilities

### New Capabilities
None.

### Modified Capabilities
- `timeline-tab-ui`: MODIFIED "Dropped events notice", "Stick to newest row", "Show new rows button words", "Timeline event list".

## Impact

`src/panel/tabs/timeline-tab.ts|html|css`, `tests/timeline-tab.spec.ts`, `e2e/tests/timeline.spec.ts`, `e2e/tests/timeline-navigation-devtools.spec.ts`, `e2e/tests/aurelia1-devtools.spec.ts`, user guide "Timeline", Antora `timeline.adoc`, screenshots `timeline.png` and `timeline-errors.png`.
