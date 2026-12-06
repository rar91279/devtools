## ADDED Requirements

### Requirement: Single click edits a value
A click on the value of an editable primitive row SHALL start editing, with the title "Click to edit" on the value. Double-click, Enter and F2 SHALL keep starting it. A click on the key, the row gap or an object or array value SHALL not start editing.

#### Scenario: Click edits [e2e]
- **WHEN** the user clicks the value of Main Counter's `label` once
- **THEN** the value editor is open with the current value

#### Scenario: Object value expands [unit]
- **WHEN** the user clicks an object value once
- **THEN** the row expands and no editor opens
