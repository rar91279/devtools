## MODIFIED Requirements

### Requirement: Chip counts follow the text filter
Each layer chip SHALL show its count in parentheses behind its name, and nothing at 0. While a text filter is set, the count SHALL count only the rows that pass the text filter, and its title SHALL say "N shown with the current filter".

#### Scenario: Filtered counts [unit]
- **GIVEN** 12 event rows of which 2 match `click`
- **WHEN** the filter is `click`
- **THEN** the Events chip reads "Events (2)", a chip that is off counts its matching rows the same way, and the list shows the matching rows of the chips that are on

#### Scenario: Filtered counts on the fixture [e2e]
- **WHEN** three counter clicks are recorded on the v2 fixture and the filter is `click`
- **THEN** the Events chip reads "Events (3)", its title ends with "3 shown with the current filter", and the Messages chip shows no count
