## ADDED Requirements

### Requirement: Validation only where something is validated
The Validation section of the inspector SHALL show only when the component has a validation controller or a validated binding.

#### Scenario: Component without validation [unit]
- **WHEN** `nav-bar` is selected on the page with plugins
- **THEN** there is no Validation heading

## MODIFIED Requirements

### Requirement: Updates section
The inspector SHALL show a section "Updates" (collapsed by default) on Aurelia 1 and Aurelia 2. While the update-tracking setting is on it SHALL show its rows by cause, as "Updates by cause" says, with the refresh and the empty text of the former "Recent updates" section. While the setting is off its body SHALL be "Track updates is off." and a button "Turn on" (aria-label "Turn on Track updates") that turns the setting on like Alt+U.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off on Aurelia 2 and the user expands "Updates"
- **THEN** it says "Track updates is off." and shows the "Turn on" button

#### Scenario: Turn on [unit]
- **WHEN** the user presses "Turn on"
- **THEN** the shell's Track updates toggle was called once and "Track updates on" is announced

#### Scenario: Aurelia 1 [unit]
- **WHEN** the shell reports Aurelia 1
- **THEN** the "Updates" section exists

#### Scenario: Rows after an update [e2e]
- **WHEN** the setting is on, Main Counter is selected and the user clicks the fixture's + button
- **THEN** the expanded Updates section lists a row that starts with "value in text: "

#### Scenario: Aurelia 1 rows [e2e]
- **WHEN** the setting is on, `counter` is selected on the v1 fixture and the user clicks Increment
- **THEN** the expanded Updates section lists a row that starts with "value in text: "

#### Scenario: After Turn on [unit]
- **WHEN** the user pressed "Turn on" and nothing was updated since
- **THEN** the section says "Repeat the action to see its updates."
