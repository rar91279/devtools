## Why

Feature R99/5 (group 2, audit 1 and 2, M). Depends on no other change of this round.

A selected row of the Waterfall cannot be read after scrolling sideways, because the bars run through its name. After a reload two rows look selected in the Timeline, because the page counts its rows from 1 again.

## What Changes

- The name column of the Waterfall keeps its solid background; hover and selection lie on top.
- In high contrast the frame of the row has four sides.
- The panel adds the number of the page to the id of a Timeline row. The same for Router History, if its ids repeat.

**Aurelia 1:** same.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `timeline-tab-ui`: Rows of two pages stay apart
- `profiler-tab-ui`: Names stay readable in a scrolled Waterfall

## Impact

- `src/panel/tabs/profiler-waterfall.css`, `timeline-tab.ts`, `router-tab.ts`, links by row id (`showTimelineRow`)
- Bytes: 0 in the hook files.
