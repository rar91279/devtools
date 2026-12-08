## ADDED Requirements

### Requirement: Message-logged notice
While recording, the hook SHALL emit one `message-logged` stream event with the newest seq when it records a message and no notice is pending since the last `getMessageLog` call. `getMessageLog` SHALL clear the pending notice.

#### Scenario: Burst [unit]
- **WHEN** 100 messages are published before the panel reads the log
- **THEN** one `message-logged` event is emitted, and the next publish after the read emits one more
