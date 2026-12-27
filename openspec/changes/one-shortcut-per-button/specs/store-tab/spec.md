## MODIFIED Requirements

### Requirement: Clear log
"Clear action log" (visible text "Clear", disabled while only row 0 is there) SHALL remove the rows from the tab only and never call the page. Afterwards the log SHALL hold one row `@cleared` with the current state, and focus SHALL move to the log. Ctrl/Cmd+L SHALL do the same (button title "Clear action log (Ctrl+L)"); Ctrl/Cmd+K SHALL NOT clear the log.

#### Scenario: Clear keeps the page
- **WHEN** the user activates "Clear action log"
- **THEN** no host method is called, the log has one row `@cleared`, and the page state is unchanged

### Requirement: Keyboard
The action log SHALL be a single tab stop with roving tabindex. Down SHALL move to the next older row and Up to the next newer one, Home SHALL select the newest row and End row 0, PageUp/PageDown SHALL move by one visible page, and Enter SHALL move the focus to the state of the selected row. No key of the log SHALL change the page. Shortcuts of the log SHALL apply only while focus is inside the Store tab; Ctrl+L follows "One Clear shortcut".

#### Scenario: Arrow navigation
- **WHEN** the newest row (index 2) is focused and the user presses Down then End
- **THEN** row 1 and then row 0 become selected, and exactly one `option` has `tabindex="0"`

#### Scenario: Shortcut scope
- **WHEN** another tab is shown and the user presses Ctrl+L
- **THEN** the action log is not cleared
