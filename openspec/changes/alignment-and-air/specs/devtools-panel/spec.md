## ADDED Requirements

### Requirement: One edge and one field style
The text of every list SHALL start 10px from its pane, all search fields including the one of the command palette SHALL show the same focus line, and all form fields SHALL have one style. In a narrow detail head the state SHALL be cut before the name.

#### Scenario: Left edge [e2e]
- **WHEN** the lists of all tabs are measured on both fixtures
- **THEN** their text starts at the same distance from the pane

#### Scenario: Narrow head [e2e]
- **WHEN** the detail pane is 240px wide and the head has a long state
- **THEN** the name is shown in full while the state is cut

### Requirement: One name for Record
The record button of every tab SHALL have its visible word "Record" as the start of its accessible name.

#### Scenario: Timeline [unit]
- **WHEN** the Timeline does not record
- **THEN** the accessible name of the button starts with "Record"
