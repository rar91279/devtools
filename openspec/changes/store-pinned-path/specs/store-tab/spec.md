## ADDED Requirements

### Requirement: Pin a state path
Each state row's More actions menu SHALL offer **Pin in log**, labelled "Pin <path> in the log"; pinning SHALL replace the store's previous pin, and the log toolbar SHALL show "Pinned" and the path with an **Unpin** button labelled "Unpin <path>".

#### Scenario: Row action and chip [unit]
- **WHEN** the user presses Pin in log on the state row `filter`
- **THEN** the toolbar shows the chip "filter" with an Unpin button labelled "Unpin filter"

### Requirement: Pinned value on log rows
While a path is pinned, each log row SHALL show the path's value after that action, "–" when the path did not exist, or "not kept" when no value could be taken, with the full preview as its tooltip.

#### Scenario: Row value [unit]
- **WHEN** the log has rows with `pinned` "all", "–" and none for a dropped state
- **THEN** the rows show "all", "–" and "not kept"

#### Scenario: Aurelia 1 values per action [e2e]
- **WHEN** the user pins `filter` on the Aurelia 1 fixture and clicks the button that dispatches `toggleFilter` twice
- **THEN** the two new log rows show the two filter values

#### Scenario: Aurelia 2 values per action [e2e]
- **WHEN** the user pins a state path on the Aurelia 2 fixture and dispatches twice
- **THEN** the two new log rows show the two values

### Requirement: Pin kept per site
The pin SHALL be kept per inspected origin and store name in the extension's local storage and SHALL be restored when DevTools opens again.

#### Scenario: Reopen DevTools [e2e]
- **WHEN** the user pins `filter` on the Aurelia 1 fixture, closes and reopens DevTools
- **THEN** the chip shows "filter" and new log rows show its value
