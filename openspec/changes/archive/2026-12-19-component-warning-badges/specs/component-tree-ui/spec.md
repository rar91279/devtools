## ADDED Requirements

### Requirement: Warning badge
A component with recorded Aurelia warnings SHALL get a "N warnings" badge ("1 warning" for one) in the warning colour after its error badge, titled "N Aurelia warnings recorded by the Timeline" ("1 Aurelia warning recorded by the Timeline"), with "N warnings" in the row's accessible name. Counts SHALL be read with `getWarningCounts()` when the Components tab attaches, follow pushed Timeline warning rows, and be dropped on Timeline Clear and page navigation. Badge words are not searchable.

#### Scenario: Two warnings [unit]
- **WHEN** a pushed `warnings` row for component `a2` has `count: 2`
- **THEN** the row of `a2` shows "2 warnings" with that title and its accessible name contains "2 warnings"

#### Scenario: Repeat raises the count [unit]
- **WHEN** the same row id is pushed again with `count: 3`
- **THEN** the badge reads "3 warnings", not "5 warnings"

#### Scenario: Timeline Clear [unit]
- **WHEN** the user clears the Timeline
- **THEN** no row shows a warning badge

#### Scenario: Warning badge in Chrome [e2e]
- **WHEN** the Timeline records on the v2 and v1 fixtures and the user presses "Warn twice", then opens Components
- **THEN** the `app` row shows "2 warnings"
