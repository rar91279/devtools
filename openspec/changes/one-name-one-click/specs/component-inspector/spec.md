## ADDED Requirements

### Requirement: Interpolated attribute names its property
On Aurelia 2 an update of an interpolated attribute SHALL name the properties of the interpolation before its target: "doubled in span.title: "Doubled: 2" → "Doubled: 4"", at most two plain names or paths, then "…" when more was left out. An interpolation without a readable name SHALL read as before.

#### Scenario: One name [unit]
- **WHEN** `title="Doubled: ${doubled}"` of a `span` changes
- **THEN** the row starts with "doubled in span.title: "

#### Scenario: Three names [unit]
- **WHEN** the attribute reads `first`, `last` and `age`
- **THEN** the row starts with "first, last, … in "

#### Scenario: A name and an expression [unit]
- **WHEN** the attribute reads `first` and `age | years`
- **THEN** the row starts with "first, … in "

## MODIFIED Requirements

### Requirement: Updates count
The Updates section's count slot SHALL read "off" while the update-tracking setting is off. With the setting on it SHALL hold, closed, the number of the component's tree row and nothing at zero, in the Elements and Sources panes too, and expanded the number of listed updates or "none". Aurelia 1 and Aurelia 2.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off
- **THEN** the Updates header count reads "off"

#### Scenario: Count of listed updates [unit]
- **WHEN** the setting is on and the expanded section lists two updates
- **THEN** the header count reads "2"; with no update it reads "none"

#### Scenario: Closed with updates [unit]
- **WHEN** the setting is on, the section closed and the tree row of the component shows 6
- **THEN** the header reads "Updates (6)"; without an update it reads "Updates"

#### Scenario: Shown again [unit]
- **WHEN** the panel or pane was hidden while the component updated and is shown again
- **THEN** the number is read again

### Requirement: Updates section
The inspector SHALL show a section "Updates" (collapsed by default) on Aurelia 1 and Aurelia 2. While the update-tracking setting is on it SHALL show its rows by cause, as "Updates by cause" says, with the refresh and the empty text of the former "Recent updates" section. While the setting is off its body SHALL be "Track updates is off. Turn it on, then repeat the action." and a button "Turn on" (aria-label "Turn on Track updates") that turns the setting on like Alt+U.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off on Aurelia 2 and the user expands "Updates"
- **THEN** it says "Track updates is off. Turn it on, then repeat the action." and shows the "Turn on" button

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
The text "Track updates is off. Turn it on, then repeat the action." and its "Turn on" button SHALL stand side by side, the button's vertical centre within 2 px of the text's; in a narrow pane the text wraps beside the button. Pressing "Turn on" SHALL at once show the update rows or, until another component is selected or tracking ends, "Repeat the action to see its updates.", on the panel, the Elements pane and the Sources pane.

#### Scenario: Aligned [e2e]
- **WHEN** the Updates section is expanded with Track updates off in the panel at 600 px and in the Elements pane at 300 px
- **THEN** the centre of the button's box and the centre of the text differ by at most 2 px

#### Scenario: Turn on shows the result [e2e]
- **WHEN** the user presses "Turn on" in the panel, in the Elements pane and in the Sources pane at a pause, on the v2 and the v1 fixture
- **THEN** that section shows "Repeat the action to see its updates." or update rows, and Settings shows Track updates on

#### Scenario: Another component [unit]
- **WHEN** the user pressed "Turn on" and then selects a component without updates
- **THEN** the section says "No updates yet. They appear here when a binding of this component writes to the page."
