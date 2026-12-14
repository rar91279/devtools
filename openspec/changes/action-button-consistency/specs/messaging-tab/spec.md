## MODIFIED Requirements

### Requirement: Published from
The Messaging message detail SHALL show a section "Published from" after "Payload", listing the stack's frames, each with a Sources link and an icon-only Editor button (`nav-action`), with the first app frame first. Without a stack it SHALL say "Published from the Messaging tab.", "No stack trace: this message was recorded before the setting was on." while the setting is on, or "Where this message came from was not recorded." with a button "Record origins" while it is off.

#### Scenario: Published from the counter [e2e]
- **WHEN** the setting is on, Messaging records and the user clicks + on Main Counter
- **THEN** the `counter:changed` message's "Published from" lists a `counter.ts` frame

#### Scenario: Own publish [unit]
- **WHEN** a message with `origin: 'messaging-tab'` is selected
- **THEN** the section says "Published from the Messaging tab."
