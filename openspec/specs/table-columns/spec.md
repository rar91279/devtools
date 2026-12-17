# table-columns Specification

## Purpose

Lets the user change the width and visibility of the columns of the panel tables (Timeline, Services, Profiler ranked list, waterfall name column, Profiler compare table, Memory table), saved per table.

## Requirements

### Requirement: Resizable columns
The Timeline, Services, Profiler ranked list, Profiler compare table and Memory snapshot table SHALL offer a resize handle on each resizable column edge of their header, and the Profiler waterfall SHALL offer one for its name column. A width change SHALL set a CSS custom property on the table container and SHALL NOT re-render rows; the Timeline's row height SHALL stay unchanged. Aurelia 1 and Aurelia 2.

#### Scenario: Drag sets one property [unit]
- **WHEN** the user drags the Timeline's Type handle 40 px to the right
- **THEN** the container's `--col-type` grows by 40 px and the rendered row count and row height are unchanged

#### Scenario: Drag in Chrome [e2e]
- **WHEN** the user drags a column edge in each listed table of the Aurelia panel
- **THEN** the column's header and cells change width and no row content overlaps

### Requirement: Keyboard resize
Each resize handle SHALL be a `role="separator"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and a label naming the column. ArrowLeft and ArrowRight SHALL step the width, Home SHALL reset it to the default.

#### Scenario: Arrow keys and Home [unit]
- **WHEN** the Type handle has focus and the user presses ArrowRight twice and then Home
- **THEN** `aria-valuenow` grows by two steps and then returns to the default width

### Requirement: Column menu
Each listed table except the Profiler waterfall SHALL offer a "Columns" button in its header and the same menu on right-click of the header, with a checkbox per column and "Reset columns". The main column SHALL be shown checked and SHALL NOT be hideable. A hidden column SHALL stay hidden at every container width.

#### Scenario: Hide and show [unit]
- **WHEN** the user unchecks Duration in the Timeline's Columns menu and checks it again
- **THEN** the Duration header and cells are hidden and then shown, without re-rendering rows

#### Scenario: Main column cannot be hidden [unit]
- **WHEN** the Timeline's Columns menu is open
- **THEN** Event is checked and disabled

#### Scenario: Menu in Chrome [e2e]
- **WHEN** the user right-clicks the Services header and unchecks Lifetime
- **THEN** the Lifetime column is hidden in the header and in every row

### Requirement: Saved columns
Widths and hidden columns SHALL be saved per table and restored when DevTools opens again. "Reset columns" SHALL restore the table's default widths and show every column. An unreadable saved value SHALL fall back to the defaults.

#### Scenario: Restore after reopening [e2e]
- **WHEN** the user widens the Timeline's Component column, hides Type, closes DevTools and opens it again
- **THEN** the Component column keeps its width and Type stays hidden

#### Scenario: Bad saved value [unit]
- **WHEN** the saved value for `timeline` is not valid JSON or hides the main column
- **THEN** the table shows its default widths and the main column

#### Scenario: Reset columns [unit]
- **WHEN** the user picks "Reset columns" after changing widths and hiding a column
- **THEN** every column shows at its default width and the saved value is the default
