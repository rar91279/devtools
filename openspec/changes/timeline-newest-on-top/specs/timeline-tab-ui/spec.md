## MODIFIED Requirements

### Requirement: Dropped events notice
The settings SHALL keep the buffer size (default 500, 50-5000, step 50) and the UI SHALL keep at most that many rows, dropping the oldest. Only while rows have been dropped, the end of the list SHALL show "Showing the last <B> events. Older ones were dropped." with a "Change limit" button that opens Settings with focus on the buffer field. A dropped selected row SHALL show "This event was dropped from the buffer.".

#### Scenario: Notice after drops [unit]
- **GIVEN** the buffer size is 50
- **WHEN** 60 rows are pushed
- **THEN** 50 rows are shown and the notice reads "Showing the last 50 events. Older ones were dropped."

#### Scenario: No drops [unit]
- **WHEN** fewer rows than the buffer size were pushed
- **THEN** no notice is shown

### Requirement: Stick to newest row
The newest row SHALL be on top. At the top, new rows SHALL keep the list there. Scrolled down, the rows in view SHALL stay put and a "Show N new" button at the top of the list SHALL jump back to the top, as Home does. Up/Down/Home/End SHALL follow the order on screen, and selection and focus SHALL stay on their row when newer rows arrive. Scrolling SHALL be instant when reduced motion is requested.

#### Scenario: Scrolled down
- **GIVEN** the user scrolled the list down
- **WHEN** 3 rows arrive
- **THEN** the rows in view stay in place and a "Show 3 new" button is shown at the top of the list

#### Scenario: Selection stays on its row [unit]
- **GIVEN** the second row is selected and focused
- **WHEN** 2 newer rows arrive
- **THEN** the same row is selected and focused, now fourth, and Up selects the row above it

### Requirement: Show new rows button words
While new rows arrived above the visible part of the list, the button SHALL read "Show <n> new" with `aria-label` "Show <n> new events".

#### Scenario: Three new rows [unit]
- **WHEN** three rows arrive while the list is scrolled down
- **THEN** the button reads "Show 3 new"

### Requirement: Timeline event list
The list SHALL be a `listbox` named "Timeline events" with one `option` per visible row, newest first. Each option's accessible name SHALL be `"<HH:MM:SS.mmm>, <chip name>, <title>, <component or ->"`. Each row SHALL show its type word (see "Row type words"). Rows SHALL have no duration column.

#### Scenario: Pushed row appears
- **WHEN** the host delivers a `timeline` HookEvent with `{ layer: 'events', title: 'click', componentName: 'counter' }`
- **THEN** an option named like `"12:01:03.120, Events, click, counter"` with the type text `Event` is added at the top

