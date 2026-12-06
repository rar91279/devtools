## MODIFIED Requirements

### Requirement: Updates section
On Aurelia 2 the inspector SHALL show a section "Updates" (collapsed by default). While the update-tracking setting is on it SHALL show the rows, refresh and empty text of the former "Recent updates" section unchanged. While the setting is off its body SHALL be "Track updates is off." and a button "Turn on" (aria-label "Turn on Track updates") that turns the setting on like Alt+U. On Aurelia 1 the section SHALL not be rendered.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off on Aurelia 2 and the user expands "Updates"
- **THEN** it says "Track updates is off." and shows the "Turn on" button

#### Scenario: Turn on [unit]
- **WHEN** the user presses "Turn on"
- **THEN** the shell's Track updates toggle was called once and "Track updates on" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the shell reports Aurelia 1
- **THEN** no "Updates" section exists

#### Scenario: Rows after an update [e2e]
- **WHEN** the setting is on, Main Counter is selected and the user clicks the fixture's + button
- **THEN** the expanded Updates section lists a row with "text ← value"
