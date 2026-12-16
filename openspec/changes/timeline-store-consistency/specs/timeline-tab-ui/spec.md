## ADDED Requirements

### Requirement: Duration column header
The Timeline list header SHALL label the duration column "Duration".

#### Scenario: Header [unit]
- **WHEN** the Timeline tab renders rows
- **THEN** the list header contains "Duration"

### Requirement: Chip counts follow the text filter
While a text filter is set, each layer chip's count SHALL count only the rows that pass the text filter, and its title SHALL say "N shown with the current filter".

#### Scenario: Filtered counts [unit]
- **GIVEN** 12 event rows of which 2 match `click`
- **WHEN** the filter is `click`
- **THEN** the Events chip shows 2

### Requirement: One value pair in a change detail
The detail of a watched-change row SHALL show the typed payload values and SHALL NOT repeat them as `from` and `to` strings.

#### Scenario: Number change [unit]
- **WHEN** a watched change from 7 to 8 is selected
- **THEN** the detail shows `oldValue: 7` and `newValue: 8` as numbers and no `from` or `to` row
