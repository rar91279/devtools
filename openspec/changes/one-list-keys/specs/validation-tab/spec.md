## MODIFIED Requirements

### Requirement: Validation list keyboard
The controllers list SHALL be a keyboard listbox like the Plugins list: one Tab stop, Up and Down, Home and End, PageUp and PageDown move the selection, Enter goes to the detail and Esc comes back, and it fills the pane width.

#### Scenario: Validation list keyboard [unit]
- **WHEN** the list holds two controllers, the first has focus and the user presses Down
- **THEN** the second controller is selected and shown, and only it has `tabindex="0"`
