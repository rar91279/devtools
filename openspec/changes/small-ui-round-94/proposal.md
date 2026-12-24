## Why
Three small requests of the round: a filter for resources that are not in use (item 4), one order for the Sources and Editor buttons (item 5), and narrow toolbars of Timeline and Profiler (item 6). Feature: panel basics. Depends on: `search-row-one-behaviour`.

## What Changes
- Resources: a chip "Not in use" next to "Framework" in the search row.
- Every Sources and Editor pair stands in the same order and at the same end of its action row, kept by a test.
- Timeline and Profiler: Save, Load and, in the Profiler, Compare move into a "More actions" menu when the toolbar has no room.

Aurelia 1 and 2: the same.

## Capabilities
### Modified Capabilities
- `resources-tab`, `devtools-panel`, `timeline-tab-ui`, `profiler-tab-ui`.

## Impact
`resources-tab.*`, `timeline-tab.*`, `profiler-tab.*`, `more-menu`. 0 hook bytes: `rendered` is already in each resource row.
