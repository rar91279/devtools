## ADDED Requirements

### Requirement: Version label only when known
The panel and pane headers SHALL show "Aurelia <n>" when the Aurelia version is known and no version label before that. The detection announcement SHALL stay "Aurelia <n> app detected", or "Aurelia app detected" when the version is unknown.

#### Scenario: Unknown version [unit]
- **WHEN** the shell is detected without a version
- **THEN** the header has no version label and "Aurelia app detected" is announced

## MODIFIED Requirements

### Requirement: One Clear shortcut
Ctrl+L (Cmd+L on macOS) SHALL clear the active tab's recording in the Timeline, Store, Messaging (Messages view) and Profiler (when not recording), outside text fields, through one `isClearShortcut` check in `src/shared/shortcuts.ts`. Inside a text field the key SHALL keep its default. The Store SHALL NOT clear on Ctrl+K. Clear buttons SHALL name Ctrl+L in their titles ("Clear timeline (Ctrl+L)", "Clear action log (Ctrl+L)", "Clear the message log (Ctrl+L)", "Clear the profile (Ctrl+L)").

#### Scenario: Store Ctrl+L [unit]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+L
- **THEN** the action log is cleared

#### Scenario: Messaging Ctrl+L [e2e]
- **WHEN** the Messages view lists messages and the user presses Ctrl+L outside the filter
- **THEN** the list is empty and "Messages cleared" is announced; Ctrl+L inside the filter clears nothing

#### Scenario: Store Ctrl+K [e2e]
- **WHEN** the Store tab is active with actions and the user presses Ctrl+K
- **THEN** the action log keeps its actions
