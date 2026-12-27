## ADDED Requirements

### Requirement: Rows of two pages stay apart
Rows of the page before a reload and rows of the new page SHALL never share an id in the panel: exactly one row SHALL be selected, and a link to a row SHALL find the row of its own page. Router History SHALL behave alike.

#### Scenario: Same number twice [unit]
- **WHEN** the row 4 of the old page is selected and the new page sends its row 4
- **THEN** one option has `aria-selected="true"`

#### Scenario: Cause link [unit]
- **WHEN** an action of the new page names the row 4 as its cause and the link is pressed
- **THEN** the row 4 of the new page is selected

#### Scenario: Reload in Chrome [e2e]
- **WHEN** the user records, selects a row, reloads and records again on both fixtures
- **THEN** one row is selected
