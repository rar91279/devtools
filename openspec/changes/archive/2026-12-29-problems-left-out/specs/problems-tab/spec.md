## MODIFIED Requirements

### Requirement: Filter by errors or warnings
With both kinds present the tab SHALL show chips "All", "Errors" and "Warnings" with their counts in parentheses, one pressed at a time, and always the search row "Filter problems". The Warnings view, and All below the list, SHALL read "Aurelia warnings appear here while the Timeline records." with a button to the Timeline, only while it does not record, in All also only without a listed warning or filter text.

#### Scenario: Only errors [unit]
- **WHEN** the list holds two errors and no warning
- **THEN** no chips are shown

#### Scenario: Warnings view [unit]
- **WHEN** the Timeline does not record and "Warnings" is pressed
- **THEN** the line and the button to the Timeline are shown

#### Scenario: Counts [unit]
- **WHEN** the list holds two errors and one warning
- **THEN** the chips read "All (3)", "Errors (2)" and "Warnings (1)"

#### Scenario: Line in All [unit]
- **WHEN** the list holds one error, nothing records and All is shown
- **THEN** the line and its button stand below the list; they are gone once the Timeline records, a warning is listed or the filter has text
