## ADDED Requirements

### Requirement: Rows of two pages stay apart
Rows of the page before a reload and rows of the new page SHALL never share an id in the panel: exactly one row SHALL be selected, and a link to a row SHALL find the row of its own page. Router History SHALL behave alike.

#### Scenario: Same number twice [unit]
- **WHEN** the row 4 of the old page is selected and the new page sends its row 4
- **THEN** one option has `aria-selected="true"`

#### Scenario: Cause link [unit]
- **WHEN** an action of the new page names the row 4 as its cause and the link is pressed
- **THEN** the row 4 of the new page is selected

#### Scenario: Link from a kept record [unit]
- **WHEN** "Caused by" is pressed on a Store action, message or activity from before the reload
- **THEN** the row of that earlier page is selected

#### Scenario: Saved file [unit]
- **WHEN** a Timeline with rows of two pages is saved and loaded
- **THEN** the file has the ids of the page script, and one row is selected

#### Scenario: Element of an old row [unit]
- **WHEN** Elements is pressed on a row from before the reload
- **THEN** the note says "This element is no longer on the page." and no other element is revealed

#### Scenario: Component of an old row [unit]
- **WHEN** a Change row from before the reload is selected
- **THEN** "Restore old value" is not offered and "Select in Components" is disabled

#### Scenario: Events before the reported navigation [unit]
- **WHEN** the new page sends events before Chrome reports the navigation
- **THEN** they count as events of the new page, and a navigation has one row

#### Scenario: Reload in Chrome [e2e]
- **WHEN** the user records, selects a row, reloads and records again on both fixtures
- **THEN** one row is selected
