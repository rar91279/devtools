## ADDED Requirements

### Requirement: Keep the Store log on reload
The Store log toolbar SHALL offer a "Keep on reload" checkbox, off by default and remembered; when it is on, a page reload or navigation SHALL keep the current log in panel memory under a divider row "Page reloaded at HH:MM:SS" with the new page's actions after it; when it is off, a reload SHALL empty the log as before.

#### Scenario: Kept under a divider [unit]
- **WHEN** the option is on, the log has two actions and the page navigates and dispatches once
- **THEN** the rows are the two earlier actions, a divider, then the new action

#### Scenario: Option off [unit]
- **WHEN** the option is off and the page navigates
- **THEN** the log is emptied

#### Scenario: Aurelia 1 reload [e2e]
- **WHEN** the user ticks Keep on reload on the Aurelia 1 fixture, dispatches twice, reloads and dispatches once
- **THEN** the log shows the two earlier rows, the divider and the new row

### Requirement: Rows from before a reload
A row from before a reload SHALL be read-only: it SHALL show its action, changes, pinned value and any state already fetched, SHALL offer no Jump to state or Dispatch again, SHALL carry the title "From before the reload", and SHALL show "State not kept (page reloaded)" for a state never fetched; its fetched state SHALL not be mixed with a new row of the same index.

#### Scenario: Earlier row [unit]
- **WHEN** the user selects an earlier row with index 3 while a new row also has index 3
- **THEN** each shows its own fetched state and Jump to state is disabled on the earlier one

#### Scenario: Earlier row selected [e2e]
- **WHEN** the user selects an earlier row after a reload on the Aurelia 1 fixture
- **THEN** its changes show and Jump to state is not offered

### Requirement: Kept log within the buffer
Earlier rows and dividers SHALL count toward the Timeline buffer size, the oldest dropped first, and Clear SHALL empty earlier and current rows.

#### Scenario: Cap and Clear [unit]
- **WHEN** the kept rows plus the new rows exceed the buffer size, and then the user presses Clear
- **THEN** the oldest earlier rows go first, and Clear leaves an empty log
