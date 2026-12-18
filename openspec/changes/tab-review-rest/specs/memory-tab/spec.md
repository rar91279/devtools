## ADDED Requirements

### Requirement: Memory notes only where they apply
The creations explanation SHALL show only as the creations empty state; the "Page memory is only reported on cross-origin isolated pages…" text SHALL be the title of the Page memory row, not a paragraph. While the leak check is open the Memory toolbar SHALL NOT be rendered.

#### Scenario: Visit after recording [unit]
- **WHEN** the Memory tab shows recorded creations on a page that is not cross-origin isolated
- **THEN** neither explanation paragraph is rendered and the Page memory row carries the isolation text as its title

### Requirement: Creation flame labels
The creation flame SHALL leave out the creator line when the creator is the selected frame, and SHALL render no label in a cell too narrow for it (the title keeps the name).

#### Scenario: Narrow cell [unit]
- **WHEN** a cell is narrower than the label minimum
- **THEN** it has no text and its title names the frame

## MODIFIED Requirements

### Requirement: Counts table
Each "Take snapshot" SHALL add a column "Snapshot <n>" to a table with the rows Components, Views, Bindings, Message subscribers, Signal subscribers, DOM nodes and Window and document listeners, and a last column "Change" comparing the last two snapshots as "+<n>" or "−<n>", or "–" when the values are equal or either is unknown; rows without a change SHALL be muted. At most 10 snapshot columns SHALL be kept.

#### Scenario: One more card [unit]
- **WHEN** two snapshots differ by one `user-card`
- **THEN** "Components" shows "+1" under Change and a row with equal values shows "–"

### Requirement: Memory states
Before the first snapshot the tab SHALL say "Take a snapshot to count what the app keeps in memory. Use the app, then take another to see what changed." On Aurelia 1 the tab SHALL show the same rows and actions as on Aurelia 2, with no version line.

#### Scenario: Aurelia 1 [e2e]
- **WHEN** the user takes a snapshot on the v1 fixture, presses Add User and takes another
- **THEN** "Components" shows "+1" under Change and no line mentions Aurelia 2
