## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: Resources columns
The Resources tree SHALL have a header row with a Name column (main) and an "In use" column showing the count, whose edge sets how much room Name gets and which can be hidden, saved as `resources` under the column id `count`; the Components tree SHALL look and behave as before.

#### Scenario: Hide In use [unit]
- **WHEN** the user unchecks In use in the Resources Columns menu
- **THEN** no count shows in the Resources tree and the Components tree is unchanged
