## ADDED Requirements

### Requirement: Missing actions from store indices only
The Store tab SHALL show "N actions not recorded" only when a new record's index skips the last record's index, with N the size of that gap; dropped stream events of other kinds SHALL NOT count.

#### Scenario: Consecutive indices with stream drops [unit]
- **WHEN** records with index 4 and 5 arrive and the stream reports 3 dropped events
- **THEN** no "actions not recorded" note is shown

### Requirement: Notes trimmed with records
When the Store tab trims old records, it SHALL also drop notes older than the first kept record.

#### Scenario: Trim [unit]
- **WHEN** the record cap is exceeded and a note sits before the first kept record
- **THEN** that note is gone
