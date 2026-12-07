## ADDED Requirements

### Requirement: Message log stops when DevTools closes
When the hook receives the DevTools-closed message, it SHALL turn message recording off, so publishes do no recording work while DevTools is closed. The Messaging tab SHALL turn it back on when it reads the log again and is not paused.

#### Scenario: Close stops recording [unit]
- **GIVEN** the message log is recording
- **WHEN** the DevTools-closed message arrives and a message is published
- **THEN** `getMessageLog()` reports `recording: false` and no new entry
