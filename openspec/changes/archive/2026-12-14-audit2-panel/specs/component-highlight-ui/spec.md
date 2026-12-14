## ADDED Requirements

### Requirement: Alt shortcuts ignore typing
Alt+P, Alt+H and Alt+U in the shell and Alt+E, Alt+O and Alt+S in the inspector SHALL do nothing, and SHALL NOT prevent the key's default, while focus is in a text field, text area, select or editable element, so a character typed with Option on a Mac reaches the field.

#### Scenario: Alt+U in a text field [unit]
- **WHEN** Alt+U is pressed while the Evaluate field has focus
- **THEN** Track updates does not toggle and the event is not default-prevented

#### Scenario: Alt+E in a text field [unit]
- **WHEN** Alt+E is pressed while a value editor has focus
- **THEN** Reveal in Elements does not run and the event is not default-prevented
