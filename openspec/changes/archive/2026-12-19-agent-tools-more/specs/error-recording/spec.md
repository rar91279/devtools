## ADDED Requirements

### Requirement: Entry causes
When a recorded error has a `cause`, its entry SHALL carry `causes`, the messages of up to 5 linked causes in order (the error's `cause`, then that one's `cause`); an error without a cause SHALL have no `causes`.

#### Scenario: Entry causes [unit]
- **WHEN** `new Error('save failed', { cause: new Error('network down') })` is recorded
- **THEN** the entry's `causes` is `['network down']`
