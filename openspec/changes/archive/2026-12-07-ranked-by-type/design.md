# Design

## Context

`rankActivity(spans)` (`src/shared/profile.ts`) returns one `RankedComponent` per component instance (`key` = `componentId`, or `name:<name>` when there is no id) with `own`, `update`, `waiting` (union of that instance's waiting intervals) and `requests`. The Ranked view (`profiler-tab.html`) is a `role=listbox` "Ranked components" with the header "Component", "Own time", "Waiting", "Requests". Filter fields elsewhere use the `filter-field` markup and a 150 ms debounce. Contracts: architecture §4; no `types.ts` change.

## Decisions

**D1 Grouping.** `groupRanked(spans)` in `profile.ts` groups by component name: `own`, `update` and `requests` are summed; `waiting` is the union of all instances' waiting intervals (overlapping waits count once); `count` is the number of instances. Sorted by own plus update time, as today.

**D2 Toolbar.** A row above the Ranked list (only while Ranked is shown): checkbox "Group by component" (title "Add up all instances of each component"), stored as `au-devtools.profiler.group` with `readPref`; then the field "Filter components" (placeholder and aria-label "Filter components"). Ctrl/Cmd+F focuses the field while Ranked is shown; Escape clears it.

**D3 Grouped list.** Header "Component", "Count", "Own time", "Waiting", "Requests". Option names "<name>, <n> instances, own <ms> ms, waiting <ms> ms, <n> requests" with zero parts left out ("1 instance" singular).

**D4 Grouped row details.** "<n> instances of <name> in this activity." (singular "1 instance of …") and the text button "Show instances" (title "List each instance of <name>"), which unchecks Group by component and sets the filter to the name.

**D5 Filter.** Case-insensitive substring of the name, in both modes, kept when another activity is selected, cleared by Clear. With no match the list body says "No component matches "<text>"." Loaded profiles work the same; the Compare table is not filtered.

## Copy

- "Group by component" (title "Add up all instances of each component")
- "Filter components"
- Header "Count"; option "<name>, <n> instances, own <ms> ms, waiting <ms> ms, <n> requests"
- "<n> instances of <name> in this activity." / "1 instance of <name> in this activity."
- "Show instances" (title "List each instance of <name>")
- "No component matches "<text>"."

## Risks

Two different components with the same name (two packages) are summed together; their instances stay apart when the box is unchecked.
