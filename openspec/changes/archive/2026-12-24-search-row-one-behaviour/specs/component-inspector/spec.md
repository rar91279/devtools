## MODIFIED Requirements

### Requirement: Property filter keys and reset
Escape SHALL clear the field and, when it is empty, move the focus to the first row. Ctrl/Cmd+F while focus is inside the inspector SHALL focus the field and SHALL NOT reach the Components tab's own Ctrl/Cmd+F. Selecting a different component SHALL clear the filter; a refresh of the same component SHALL keep it.

#### Scenario: Reset on a new selection
- **WHEN** the filter is `val` and another component is selected
- **THEN** the filter is empty
