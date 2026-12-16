## ADDED Requirements

### Requirement: Duration column header
The Timeline list header SHALL label the duration column "Duration"; the column SHALL have a fixed width so the header lines up with the duration cells.

#### Scenario: Header [unit]
- **WHEN** the Timeline tab renders rows
- **THEN** the list header contains "Duration"

### Requirement: Chip counts follow the text filter
While a text filter is set, each layer chip's count SHALL count only the rows that pass the text filter, and its title SHALL say "N shown with the current filter".

#### Scenario: Filtered counts [unit]
- **GIVEN** 12 event rows of which 2 match `click`
- **WHEN** the filter is `click`
- **THEN** the Events chip shows 2, a chip that is off counts its matching rows the same way, and the list shows the matching rows of the chips that are on

#### Scenario: Filtered counts on the fixture [e2e]
- **WHEN** three counter clicks are recorded on the v2 fixture and the filter is `click`
- **THEN** the Events chip reads "Events 3", its title ends with "3 shown with the current filter", and the Messages chip shows no count

### Requirement: One value pair in a change detail
The detail of a watched-change row SHALL show the typed payload values and SHALL NOT repeat them as `from` and `to` strings; a change whose payload has no `oldValue` and `newValue` SHALL keep `from` and `to`.

#### Scenario: Number change [unit]
- **WHEN** a watched change from 7 to 8 is selected
- **THEN** the detail shows `oldValue: 7` and `newValue: 8` as numbers and no `from` or `to` row
