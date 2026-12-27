## ADDED Requirements

### Requirement: Dialog names are links
In Plugins > Dialogs the name of an open dialog's component SHALL be a link with the title "Select <name> in Components" that selects its tree row. While the tree does not hold the dialog the name SHALL be text. This is an exception to "Plain table cells".

#### Scenario: Open dialog [e2e]
- **WHEN** the fixture dialog is open and the user presses its name in Dialogs
- **THEN** Components is shown and `fixture-dialog` is selected
