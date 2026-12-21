## MODIFIED Requirements

### Requirement: Pinned value on log rows
While a path is pinned, the log's column header row SHALL show a column named after the path (title "Value of <path> after each action"), and each log row SHALL show in it, as plain muted text, the path's value after that action, "–" when the path did not exist, or "not kept" when no value could be taken, with the full preview as its tooltip.

#### Scenario: Row value [unit]
- **WHEN** the log has rows with `pinned` "all", "–" and none for a dropped state
- **THEN** the rows show "all", "–" and "not kept"

#### Scenario: Column header [unit]
- **WHEN** the path `filter` is pinned
- **THEN** the column header row has a column "filter", and with no pin it has none

#### Scenario: Aurelia 1 values per action [e2e]
- **WHEN** the user pins `filter` on the Aurelia 1 fixture and clicks the button that dispatches `toggleFilter` twice
- **THEN** the two new log rows show the two filter values

#### Scenario: Aurelia 2 values per action [e2e]
- **WHEN** the user pins a state path on the Aurelia 2 fixture and dispatches twice
- **THEN** the two new log rows show the two values
