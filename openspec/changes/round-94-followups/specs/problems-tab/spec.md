## MODIFIED Requirements

### Requirement: Filter by errors or warnings
With both kinds present the tab SHALL show chips "All", "Errors" and "Warnings" with their counts in parentheses, as behind section titles, one pressed at a time, and always the search row "Filter problems". The Warnings view SHALL say that Aurelia warnings appear while the Timeline records, with a button to the Timeline.

#### Scenario: Only errors [unit]
- **WHEN** the list holds two errors and no warning
- **THEN** no chips are shown

#### Scenario: Warnings view [unit]
- **WHEN** the Timeline does not record and "Warnings" is pressed
- **THEN** the line and the button to the Timeline are shown

#### Scenario: Counts [unit]
- **WHEN** the list holds two errors and one warning
- **THEN** the chips read "All (3)", "Errors (2)" and "Warnings (1)"
