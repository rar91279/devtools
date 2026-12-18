## ADDED Requirements

### Requirement: Action payload under Changes
The state pane SHALL show, in this order, Changes, Action payload (open by default), the state and Dispatched from.

#### Scenario: Order [unit]
- **WHEN** a row with a payload and a previous state is selected
- **THEN** the sections are Changes, Action payload (expanded), the state tree and Dispatched from, in this order

## MODIFIED Requirements

### Requirement: State changes per action
Each row whose record has a nonzero `changes` count SHALL show the bare count N in the Changes column (title "N state paths changed"; singular for 1; the row's accessible name contains "N changes"). For a selected row that has `prev`, the state pane SHALL show a "Changes" section above the state, open by default and collapsible. Row 0 SHALL have no section. An omitted previous state SHALL be fetched with `getStoreState` once.

#### Scenario: Previous state dropped
- **WHEN** the selected record's `prev` is no longer in the log
- **THEN** the Changes section says "Changes unavailable: the previous state was not kept."

### Requirement: Current row in words
The row whose state the page holds SHALL have `aria-current="true"` and its accessible name SHALL contain "current state"; it SHALL show a visible "current" label only when it is not the newest row (after a jump). Rows after it SHALL be muted, named "after current state", and stay in the log. Show in Timeline SHALL not be rendered for `@init`.

#### Scenario: After a jump back [unit]
- **WHEN** the page is at row 1 of 3
- **THEN** row 1 shows "current", rows 2 and 3 are muted and named "after current state"

#### Scenario: No time travel [unit]
- **WHEN** the newest row is current
- **THEN** no row shows the "current" label and the newest row has `aria-current="true"`
