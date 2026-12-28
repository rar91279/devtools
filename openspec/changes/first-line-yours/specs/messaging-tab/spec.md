## MODIFIED Requirements

### Requirement: Published from
The message detail SHALL show a section "Published from" after "Payload", listing the stack's frames (none with an event and no app frame), each with a Sources link and an Editor icon (`nav-action`), first app frame first. Without a stack and a cause the section SHALL stay collapsed with one header line, as in the Store: "Published from the Messaging tab", "Published from an AI agent", "Origin not recorded" while the setting is on, or only "Record where they come from" while it is off.

#### Scenario: Published from the counter [e2e]
- **WHEN** the setting is on, Messaging records and the user clicks + on Main Counter
- **THEN** the `counter:changed` message's "Published from" lists a `counter.ts` frame

#### Scenario: Own publish [unit]
- **WHEN** a message with `origin: 'messaging-tab'` is selected
- **THEN** the section header reads "Published from the Messaging tab"

#### Scenario: Not recorded [unit]
- **WHEN** a message without a stack is selected while the setting is off
- **THEN** the section shows only the button "Record where they come from"
