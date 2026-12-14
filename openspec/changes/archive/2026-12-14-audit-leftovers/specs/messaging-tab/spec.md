## ADDED Requirements

### Requirement: Publish statistics are bounded and cleared
The message log SHALL keep publish statistics for at most 1000 names per page, dropping the least recently published name first, and Clear SHALL empty them together with the log.

#### Scenario: Cap [unit]
- **WHEN** 1001 different channel names are published
- **THEN** the statistics hold 1000 names and the first name published is not among them

#### Scenario: Clear [unit]
- **WHEN** `user:saved` was published 3 times and the log is cleared
- **THEN** `statsFor` has no entry for `user:saved`

## MODIFIED Requirements

### Requirement: Published badges on name rows
A channel or type published since the panel opened or the message log was last cleared SHALL add a badge "N published" (title with the last publish time); one published with 0 subscribers SHALL get a warning badge spoken "published with no subscribers" instead of the muted "disposed" style.

#### Scenario: Publish counts (unit)
- **GIVEN** `user:saved` with 2 subscribers published 14 times and `counter:changed` with 0 subscribers published 9 times
- **WHEN** the Subscribers view renders
- **THEN** the accessible names are "user:saved, 2 subscribers, 14 published" and "counter:changed, 0 subscribers, 9 published, published with no subscribers"
