## ADDED Requirements

### Requirement: A key presses the visible button
Alt+O (Sources), Alt+Shift+O (Editor), Alt+C (Select in Components), Alt+E (Elements) and Alt+L (Log to console) SHALL press the visible button of that name in the details of the shown tab, in every tab that has it, and SHALL do nothing without it, while it is disabled, or while the user types in a text field. The title of the button SHALL name the key. The key SHALL be matched by its place on the keyboard.

#### Scenario: Profiler [unit]
- **WHEN** a component is selected in the Profiler and the user presses Alt+C
- **THEN** the same happens as after a click on Select in Components

#### Scenario: While typing [unit]
- **WHEN** the cursor is in the Navigate field of the Router and the user presses Alt+C
- **THEN** nothing is selected and the key is not prevented

#### Scenario: No button [unit]
- **WHEN** the details have no Editor button and the user presses Alt+Shift+O
- **THEN** nothing happens

## MODIFIED Requirements

### Requirement: One Clear shortcut
Ctrl+L (Cmd+L on macOS) SHALL clear the active tab's recording in every tab with a Clear button (the Profiler when not recording), outside text fields, through one `isClearShortcut` check in `src/shared/shortcuts.ts`. Inside a text field the key SHALL keep its default. The Store SHALL NOT clear on Ctrl+K. Clear buttons SHALL name Ctrl+L in their titles ("Clear timeline (Ctrl+L)", "Clear action log (Ctrl+L)", "Clear the message log (Ctrl+L)", "Clear the profile (Ctrl+L)").

#### Scenario: Store Ctrl+L [unit]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+L
- **THEN** the action log is cleared

#### Scenario: Messaging Ctrl+L [e2e]
- **WHEN** the Messages view lists messages and the user presses Ctrl+L outside the filter
- **THEN** the list is empty and "Messages cleared" is announced; Ctrl+L inside the filter clears nothing

#### Scenario: Store Ctrl+K [e2e]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+K
- **THEN** the action log keeps its actions

#### Scenario: Router History [unit]
- **WHEN** History is shown with rows and the user presses Ctrl+L
- **THEN** the history is empty

### Requirement: Recording toolbar order
Recording toolbars SHALL use the order Record, Reload and…, Clear, then "More actions" with Save, Load and Compare, with the filter in the search row above the list (Memory has "Check for leaks" before them), and the shortcuts Ctrl+E (Record, also in i18n), Ctrl+Shift+E (Reload and…) and Ctrl+L (Clear), each in `aria-keyshortcuts`, the title and the Keyboard shortcuts list.

#### Scenario: Profiler and Memory keys [unit]
- **WHEN** the Profiler and the Memory tab are rendered
- **THEN** Profiler Record, Reload and profile and Clear have `Control+E`, `Control+Shift+E` and `Control+L`, and Memory Record creations and Clear have `Control+E` and `Control+L`
