## ADDED Requirements

### Requirement: Copy an action as a test
The action detail pane SHALL offer **Copy as test**, which copies a test body with a comment naming the store, index and label, the state before, the action and the state after as JSON, and one `toEqual` assertion (`handler(before, action)` for Aurelia 2, `await <name>(before, ...params)` for Aurelia 1), with no imports and with secrets hidden as in other copies.

#### Scenario: Aurelia 2 text [unit]
- **WHEN** a v2 record has action `{ type: 'add', amount: 2 }`, before `{ total: 1 }` and after `{ total: 3 }`
- **THEN** the text holds both states, the action and `expect(handler(before, action)).toEqual(after);`

#### Scenario: Aurelia 1 text [unit]
- **WHEN** a v1 record has name `increment` and params `[2]`
- **THEN** the assertion is `expect(await increment(before, 2)).toEqual(after);`

#### Scenario: Secrets hidden [unit]
- **WHEN** a state key matches the Settings hide pattern
- **THEN** its value is hidden in both states

#### Scenario: Aurelia 1 clipboard [e2e]
- **WHEN** the user selects the second action on the Aurelia 1 fixture and presses Copy as test
- **THEN** the clipboard holds the label, both states and the assertion

#### Scenario: Aurelia 2 clipboard [e2e]
- **WHEN** the user selects the second action on the Aurelia 2 fixture and presses Copy as test
- **THEN** the clipboard holds the label, both states, the action and `expect(handler(before, action)).toEqual(after);`

#### Scenario: Cut at 1 MB [unit]
- **WHEN** the text is longer than 1 MB
- **THEN** it is cut at 1 MB and ends with the line `// cut at 1 MB`

### Requirement: Copy as test needs both states
Copy as test SHALL fetch states the panel does not hold yet, SHALL not be shown for `@init`, and SHALL be disabled with the title "The state before or after this action was not kept" when either state was dropped or the row is from before a reload.

#### Scenario: Dropped state [unit]
- **WHEN** the selected record's before state was dropped by the budget
- **THEN** Copy as test is disabled with that title

#### Scenario: Before state no longer in the log [unit]
- **WHEN** the selected record has no `prev`, or its `prev` record is no longer in the log
- **THEN** Copy as test is disabled with that title

#### Scenario: Row from before a reload [unit]
- **WHEN** the selected row is from before a reload
- **THEN** Copy as test is disabled with that title
