## ADDED Requirements

### Requirement: Published from
The Messaging message detail SHALL show a section "Published from" after "Payload", listing the stack's frames as links (click opens Sources, Shift+click the editor) with the first app frame first. Without a stack it SHALL say "Published from the Messaging tab.", "Turn on Record where actions and messages come from in Settings to see the code that published this message." with "Open Settings", or "No stack trace: this message was recorded before the setting was on.".

#### Scenario: Published from the counter [e2e]
- **WHEN** the setting is on, Messaging records and the user clicks + on Main Counter
- **THEN** the `counter:changed` message's "Published from" lists a `counter.ts` frame

#### Scenario: Own publish [unit]
- **WHEN** a message with `origin: 'messaging-tab'` is selected
- **THEN** the section says "Published from the Messaging tab."
