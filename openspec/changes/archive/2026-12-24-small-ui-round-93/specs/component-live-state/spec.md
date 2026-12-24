## ADDED Requirements

### Requirement: Checkbox in the boolean editor
The open editor of a boolean value SHALL show a checkbox with the current value next to the text field. Toggling it SHALL write the new value and close the editor. Typing `true` or `false`, Enter and Escape SHALL work as in the text field alone, and moving focus between the field and the checkbox SHALL NOT commit; leaving both, or Enter on the checkbox, SHALL commit the text of the field. A row that is not being edited SHALL show no checkbox.

#### Scenario: Toggle [unit]
- **WHEN** the user opens the editor of `active` (`true`) and clicks the checkbox
- **THEN** `false` is written once and the editor closes with focus on the row

#### Scenario: Keyboard [unit]
- **WHEN** the user presses Tab in the field and then Space
- **THEN** the value toggles once, and Escape instead of Space closes without a write

#### Scenario: Both fixtures [e2e]
- **WHEN** a boolean property is toggled by the checkbox on the Aurelia 2 and the Aurelia 1 fixture
- **THEN** the page shows the new value
