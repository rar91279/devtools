## Why
Bars and rows repeat what is in view: the Aurelia major on every tab, the number of rows just listed, the word "Regex" beside ".*". Feature: rulings 1, 7, 9 and 10 and the Resources leftover, round 95 item 6. Depends on: `overview-quieter` (the exact version stands there).

## What Changes
- No "Aurelia 2" label in the panel bar and the Elements toolbar.
- The regex switch shows only ".*".
- Status bar: no counts of what is in view in Plugins, Memory snapshots, Profiler and Validation; the bar hides when it has neither items nor Refresh.
- "68 hidden" moves into the tooltip of the Framework chip in Services and Resources.
- Resources: "Not in use" keeps its words while there is room.

Aurelia 1 and 2 alike.

## Capabilities
### Modified Capabilities
- `devtools-panel`, `ui-states`, `ui-theme`, `plugin-ui`, `validation-tab`, `profiler-tab-ui`, `services-tab`, `resources-tab`, `component-tree-ui`.

## Impact
`panel-app.*`, `sidebar-app.html`, `search-row.html`, `src/sidebar/styles/search.css`, `status.ts`, the five tabs. 0 hook bytes.
