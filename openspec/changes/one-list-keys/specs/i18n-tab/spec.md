## MODIFIED Requirements

### Requirement: i18n list keyboard
The Keys list SHALL be a keyboard listbox like the Plugins list: one Tab stop, Up and Down, Home and End, PageUp and PageDown move the selection, Enter goes to the detail and Esc comes back, and it fills the pane width.

#### Scenario: i18n list keyboard [unit]
- **WHEN** the Keys list has focus on its first row and the user presses Down, then End
- **THEN** the second row is selected, then the last row, and only the selected row has `tabindex="0"`

#### Scenario: Uses at rest [unit]
- **WHEN** ArrowDown is held down over three keys
- **THEN** each key is selected at once, and the uses are read only for the last one
