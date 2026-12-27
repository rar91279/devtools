## ADDED Requirements

### Requirement: Mark of a dialog row
The row of a component that a dialog shows SHALL have the muted word "dialog" beside its name. Its children SHALL NOT have it.

#### Scenario: Dialog row [unit]
- **WHEN** the snapshot holds `fixture-dialog` with `dialog: true`
- **THEN** its row shows the muted word "dialog", and the accessible name holds it
