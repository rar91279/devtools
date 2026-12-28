## ADDED Requirements

### Requirement: Interpolated attribute names its property
On Aurelia 2 an update of an interpolated attribute SHALL name the properties of the interpolation before its target: "doubled in span.title: "Doubled: 2" → "Doubled: 4"", at most two names, then "…". An interpolation without a readable name SHALL read as before.

#### Scenario: One name [unit]
- **WHEN** `title="Doubled: ${doubled}"` of a `span` changes
- **THEN** the row starts with "doubled in span.title: "

#### Scenario: Three names [unit]
- **WHEN** the attribute reads `first`, `last` and `age`
- **THEN** the row starts with "first, last, … in "

## MODIFIED Requirements

### Requirement: Updates count
The Updates section's count slot SHALL read "off" while the update-tracking setting is off. With the setting on it SHALL hold, closed, the number of the component's tree row and nothing at zero, and expanded the number of listed updates or "none". Aurelia 1 and Aurelia 2.

#### Scenario: Setting off [unit]
- **WHEN** the setting is off
- **THEN** the Updates header count reads "off"

#### Scenario: Count of listed updates [unit]
- **WHEN** the setting is on and the expanded section lists two updates
- **THEN** the header count reads "2"; with no update it reads "none"

#### Scenario: Closed with updates [unit]
- **WHEN** the setting is on, the section closed and the tree row of the component shows 6
- **THEN** the header reads "Updates (6)"; without an update it reads "Updates"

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
