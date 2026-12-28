## ADDED Requirements

### Requirement: One edge and one field style
The text of every list that fills its pane, and of its header, SHALL start 10px from the pane. All search fields, the one of the command palette included, SHALL show the same focus line. Text fields and choices SHALL have one style, except the fields inside a search row or a value row. In a narrow detail head the state SHALL be cut before the name.

#### Scenario: Left edge [e2e]
- **WHEN** the lists of the tabs are measured on both fixtures
- **THEN** their text starts at the same distance from the pane

#### Scenario: Narrow head [e2e]
- **WHEN** a detail head is 200px wide and has a long state
- **THEN** the name is shown in full while the state is cut

#### Scenario: Fields [e2e]
- **WHEN** a text field and a choice in Settings and the choice of the locale in i18n are shown
- **THEN** their height, border and background are equal

### Requirement: One name for Record
The record button of every tab SHALL have its visible word "Record" as the start of its accessible name, and "Stop" while it records.

#### Scenario: Timeline [unit]
- **WHEN** the Timeline does not record
- **THEN** the accessible name of the button starts with "Record"

### Requirement: Component header like the other heads
The header of the inspector SHALL have the gaps, the right edge and the font of the detail heads.

#### Scenario: Measures [unit]
- **WHEN** the styles of the component header are read
- **THEN** its gaps and its padding are those of a detail head, and its name is in the normal font
