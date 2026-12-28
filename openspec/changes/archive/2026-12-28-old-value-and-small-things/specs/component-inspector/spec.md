## ADDED Requirements

### Requirement: Validation only where something is validated
The Validation section of the inspector SHALL show only when the view-model holds a validation controller or a binding of its template has a behavior whose name starts with `validate`. When the page cannot say, the section SHALL show.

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

### Requirement: Updates notice on one line
The "Track updates is off." text and its "Turn on" button SHALL share one line, the button's vertical centre within 2 px of the text's, wrapping together in a narrow pane. Pressing "Turn on" SHALL at once show the update rows or, until another component is selected or tracking ends, "Repeat the action to see its updates.", on the panel, the Elements pane and the Sources pane.

#### Scenario: Aligned [e2e]
- **WHEN** the Updates section is expanded with Track updates off in the panel at 600 px and in the Elements pane at 300 px
- **THEN** the centre of the button's box and the centre of the text line differ by at most 2 px

#### Scenario: Turn on shows the result [e2e]
- **WHEN** the user presses "Turn on" in the panel, in the Elements pane and in the Sources pane at a pause, on the v2 and the v1 fixture
- **THEN** that section shows "Repeat the action to see its updates." or update rows, and Settings shows Track updates on

#### Scenario: Another component [unit]
- **WHEN** the user pressed "Turn on" and then selects a component without updates
- **THEN** the section says "No updates yet. They appear here when a binding of this component writes to the page."
