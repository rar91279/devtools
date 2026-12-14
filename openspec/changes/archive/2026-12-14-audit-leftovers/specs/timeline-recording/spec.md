## ADDED Requirements

### Requirement: Repeated warnings and trims cost constant time
Raising the count of a repeated warning and dropping the oldest row from a full buffer SHALL each take constant time, independent of the buffer size. The repeated warning SHALL still become the newest row. A warning row dropped from the buffer SHALL be forgotten, so the same text later starts a new row with `count: 1`.

#### Scenario: Repeat in a full buffer [unit]
- **GIVEN** a buffer of 5000 rows with one warning row first
- **WHEN** the same warning is printed again
- **THEN** that row is the last one returned by `get()`, with `count: 2`, and no array search or splice over the buffer runs (the buffer is keyed by row id)

#### Scenario: Trimmed warning starts again [unit]
- **GIVEN** a buffer size of 50 (the smallest) and the warning `[DEV:aurelia] x` pushed out by 50 newer rows
- **WHEN** `[DEV:aurelia] x` is printed again
- **THEN** a new warnings row with `count: 1` is added
