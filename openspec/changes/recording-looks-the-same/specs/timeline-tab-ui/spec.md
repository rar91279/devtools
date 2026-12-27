## MODIFIED Requirements

### Requirement: Dropped events notice
The settings SHALL keep the limit (default 500, 50-5000, step 50) and the UI SHALL keep at most that many rows, dropping the oldest. Only while rows have been dropped, the end of the list SHALL show "Showing the last <B> events. Older ones were dropped." with a "Change limit" button that opens Settings with focus on the buffer field. A dropped selected row SHALL show "This event was dropped from the buffer.".

#### Scenario: Notice after drops [unit]
- **GIVEN** the limit is 50
- **WHEN** 60 rows are pushed
- **THEN** 50 rows are shown and the notice reads "Showing the last 50 events. Older ones were dropped."

#### Scenario: No drops [unit]
- **WHEN** fewer rows than the limit were pushed
- **THEN** no notice is shown
