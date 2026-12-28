# table-columns Specification

## Purpose

Lets the user change the width and visibility of the columns of the panel tables (Timeline, Services, Profiler ranked list, waterfall name column, Profiler compare table, Memory table, Store log, Messaging messages and subscribers, Router history, Resources tree), saved per table.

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
Each resize handle SHALL be a `role="separator"` with `aria-valuenow`, `aria-valuemin`, `aria-valuemax` and a label naming the column. ArrowLeft and ArrowRight SHALL step the width, Enter SHALL reset it to the default and Home SHALL set the smallest width, as on the divider of two panes.

#### Scenario: Arrow keys, Enter and Home [unit]
- **WHEN** the Type handle has focus and the user presses ArrowRight twice, then Enter, then Home
- **THEN** `aria-valuenow` grows by two steps, returns to the default width, and then equals `aria-valuemin`

### Requirement: Column menu
Each listed table except the Profiler waterfall SHALL offer a "Columns" button in its header and the same menu on right-click of the header, with a checkbox per column and "Reset columns". The main column SHALL be shown checked and SHALL NOT be hideable. A hidden column SHALL stay hidden at every container width.

#### Scenario: Hide and show [unit]
- **WHEN** the user unchecks Duration in the Timeline's Columns menu and checks it again
- **THEN** the Duration header and cells are hidden and then shown, without re-rendering rows

#### Scenario: Main column cannot be hidden [unit]
- **WHEN** the Timeline's Columns menu is open
- **THEN** Name is checked and disabled

#### Scenario: Menu in Chrome [e2e]
- **WHEN** the user right-clicks the Services header and unchecks Registration
- **THEN** the Registration column is hidden in the header and in every row

### Requirement: Saved columns
Widths and hidden columns SHALL be saved per table and restored when DevTools opens again. "Reset columns" SHALL restore the table's default widths and show every column except those that are off at first (Start and Average in the Profiler's Ranked list). A column that is off at first SHALL be off until the user shows it, also with settings saved before the column existed. An unreadable saved value SHALL fall back to the defaults.

#### Scenario: Restore after reopening [e2e]
- **WHEN** the user widens the Timeline's Component column, hides Type, closes DevTools and opens it again
- **THEN** the Component column keeps its width and Type stays hidden

#### Scenario: Bad saved value [unit]
- **WHEN** the saved value for `timeline` is not valid JSON or hides the main column
- **THEN** the table shows its default widths and the main column

#### Scenario: Reset columns [unit]
- **WHEN** the user picks "Reset columns" after changing widths and hiding a column
- **THEN** every column that is not off at first shows at its default width and the saved value is the default

### Requirement: List columns
The Store log, Messaging messages, Messaging subscribers and Router history lists SHALL have a header row with a label, a resize handle and a Columns menu per the existing table-columns requirements, saved per table as `store`, `messaging-messages`, `messaging-subscribers` and `router-history`. Their main columns SHALL be Action, Message, Subscriber and Path. A width change SHALL NOT re-render rows or change a virtual row height. Aurelia 1 and Aurelia 2.

#### Scenario: Store header [unit]
- **WHEN** the Store tab shows a log
- **THEN** the header reads #, Action, Changes and Time, and the Columns menu shows Action checked and disabled

#### Scenario: Hide a Messaging column [unit]
- **WHEN** the user unchecks Preview in the Messaging messages Columns menu
- **THEN** the Preview header and cells are hidden and the saved value for `messaging-messages` hides `preview`

#### Scenario: Router history width [unit]
- **WHEN** the user presses ArrowRight on the Router history Time handle
- **THEN** the history container's `--col-time` grows by one step and no row re-renders, and the Columns menu lists Time, Path and Details only

#### Scenario: Lists in Chrome [e2e]
- **WHEN** the user drags a column edge and hides a column in Store, Messaging and Router history on both fixtures, then closes and reopens DevTools
- **THEN** the widths and hidden columns are kept and "Reset columns" restores them

### Requirement: Resources columns
The Resources tree SHALL have a header row with a Name column (main) and an "In use" column showing the count, whose edge sets how much room Name gets and which can be hidden, saved as `resources` under the column id `count`; the Components tree SHALL look and behave as before.

#### Scenario: Hide In use [unit]
- **WHEN** the user unchecks In use in the Resources Columns menu
- **THEN** no count shows in the Resources tree and the Components tree is unchanged

### Requirement: i18n Missing columns
The i18n Missing table SHALL have resize handles and the Columns menu per the existing table-columns requirements, with Key as the main column and Namespace, Locale, Kind and Count as the others, saved as `i18n-missing`. Aurelia 1 and Aurelia 2.

#### Scenario: Missing columns [unit]
- **WHEN** the Missing view shows rows and the user unchecks Kind in its Columns menu
- **THEN** the Kind header and cells are hidden and the saved value for `i18n-missing` hides `kind`, and Key is checked and disabled

### Requirement: i18n Keys columns
The i18n Keys table SHALL have resize handles and the Columns menu, with Key as the main column and Namespace (only with two or more namespaces), one column per loaded locale and Untranslated in as the others, saved as `i18n-keys`. The column list SHALL come from the snapshot's loaded locales and SHALL be built again only when that list changes. A hidden locale column SHALL leave the header and every row.

#### Scenario: Keys locale columns [unit]
- **WHEN** the snapshot's loaded locales are `en` and `de`
- **THEN** the Keys Columns menu lists Key, Namespace, en, de and Untranslated in

#### Scenario: Hide a locale [unit]
- **WHEN** the user unchecks `de` in the Keys Columns menu
- **THEN** no `de` header or cell is rendered and the `en` cells are unchanged

#### Scenario: Same locales keep the columns [unit]
- **WHEN** the snapshot is read again with the same loaded locales after the user widened the Key column
- **THEN** the Keys table keeps the same column object and the Key width

#### Scenario: i18n columns in Chrome [e2e]
- **WHEN** the user drags the Key edge and hides a column in both i18n tables on the v2 `/forms?plugins` and v1 `/plugin-demo?plugin` pages, then closes and reopens DevTools
- **THEN** the width and hidden column are kept and "Reset columns" restores them

### Requirement: Header and row cells start at the same width
In the Store log, Messaging messages, Messaging subscribers and Router history lists, a header cell and the row cells of the same column SHALL resolve the same default and saved width on every font, so a drag that starts from the header moves the rows by the drag distance. Aurelia 1 and Aurelia 2.

#### Scenario: Router history Time on another font [e2e]
- **WHEN** the Router history list shows a navigation on the Linux CI runner or locally
- **THEN** the Time header cell and the first row's Time cell have the same width before a drag, and after a 30px drag the row cell is 30px wider (one pixel of rounding allowed)

#### Scenario: Router history Time in the row font [unit]
- **WHEN** the Router history list is styled
- **THEN** its Time header and row cells default to 12ch (8ch in a narrow panel) in the code font, the row cells may shrink below their text, and the header label keeps the UI font

### Requirement: Space around column dividers
Every table header with resizable columns SHALL keep at least 5 px between a divider and the header labels on both sides, for left-aligned, centred and right-aligned columns. A header cell and the row cells under it SHALL start on the same line. The space SHALL come from one shared value, and dragging, saved widths and hidden columns SHALL work as before. In a narrow Services list the Registration column SHALL give way before the service name becomes unreadable.

#### Scenario: One shared value [unit]
- **WHEN** the panel styles are read
- **THEN** the header and rows of every list with column handles take their gap from the one shared `--col-gap`

#### Scenario: Clear of the divider [e2e]
- **WHEN** the headers of Timeline, Services, Resources, Store log, Messaging (messages and subscribers), Router history, Profiler (ranked list, waterfall, compare table), Memory and i18n (Keys, Missing) show at their default widths on the fixtures
- **THEN** no label is closer than 5 px to a divider (half a pixel of rounding allowed), and header and row cells start within 1 px of each other

#### Scenario: Narrow Services list [e2e]
- **WHEN** the Services list is 250 px wide with the default column widths
- **THEN** the service name keeps at least 80 px, and header and row cells still start within 1 px of each other
