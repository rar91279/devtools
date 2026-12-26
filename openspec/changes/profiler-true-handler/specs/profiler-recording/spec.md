## ADDED Requirements

### Requirement: Handlers of an activity
While the Profiler records, an activity with more than one handled event SHALL list them with start and "<event> → <handler>", at most 100, and the longest script of a frame SHALL carry its start. Nothing SHALL be kept outside a recording. A saved profile without these fields SHALL load, and one with wrong types in them SHALL be rejected.

#### Scenario: Two clicks [unit]
- **WHEN** `increment()` and 60 ms later `slowClick()` run in one activity
- **THEN** it lists both with their starts

#### Scenario: Older file [unit]
- **WHEN** a saved profile has neither field
- **THEN** it loads
