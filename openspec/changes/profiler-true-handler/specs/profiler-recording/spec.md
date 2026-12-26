## ADDED Requirements

### Requirement: Handlers of an activity
While the Profiler records, an activity SHALL list its handled DOM events in `events` with start and "<event> → <handler>", at most 100, and the longest script of a frame or slow interaction SHALL carry its start. An activity without a handled event SHALL have no `events`. Nothing SHALL be kept outside a recording. A saved profile without these fields SHALL load, and one with wrong types in them SHALL be rejected.

#### Scenario: Two clicks [unit]
- **WHEN** `increment()` and 60 ms later `slowClick()` run in one activity
- **THEN** it lists both with their starts

#### Scenario: Many events [unit]
- **WHEN** 150 events are handled in one activity
- **THEN** it lists the first 100

#### Scenario: Older file [unit]
- **WHEN** a saved profile has neither field
- **THEN** it loads
