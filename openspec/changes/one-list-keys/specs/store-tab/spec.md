## MODIFIED Requirements

### Requirement: Keyboard
The action log SHALL be a single tab stop with roving tabindex. Down SHALL move to the next older row and Up to the next newer one, Home SHALL select the newest row and End row 0, PageUp/PageDown SHALL move by one visible page, and Enter SHALL move the focus to the state of the selected row. No key of the log SHALL change the page. Shortcuts of the log SHALL apply only while focus is inside the Store tab; Ctrl+L follows "One Clear shortcut".

#### Scenario: Arrow navigation
- **WHEN** the newest row (index 2) is focused and the user presses Down then End
- **THEN** row 1 and then row 0 become selected, and exactly one `option` has `tabindex="0"`

#### Scenario: Shortcut scope
- **WHEN** another tab is shown and the user presses Ctrl+L
- **THEN** the action log is not cleared
