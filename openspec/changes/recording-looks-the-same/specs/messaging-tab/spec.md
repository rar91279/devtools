## MODIFIED Requirements

### Requirement: Record origins from Messaging
"Record where they come from" (title "Record where actions and messages come from. Makes dispatch and publish slightly slower.") SHALL turn the setting on like the Store's button, and the section SHALL then read "Origin not recorded · Publish again to record it"; the section SHALL NOT link to Settings.

#### Scenario: Record origins [unit]
- **WHEN** a message without a stack is selected while the setting is off and the user presses "Record where they come from"
- **THEN** the debug host calls `setOriginCapture(true)` and the section says "Origin not recorded · Publish again to record it"

### Requirement: Published from
The message detail SHALL show a section "Published from" after "Payload", listing the stack's frames, each with a Sources link and an Editor icon (`nav-action`), first app frame first. Without a stack and a cause the section SHALL stay collapsed with one header line from the helper Store "Dispatched from without a stack" uses: "Published from the Messaging tab", "Published from an AI agent", "Origin not recorded" while the setting is on, or only "Record where they come from" while it is off.

#### Scenario: Published from the counter [e2e]
- **WHEN** the setting is on, Messaging records and the user clicks + on Main Counter
- **THEN** the `counter:changed` message's "Published from" lists a `counter.ts` frame

#### Scenario: Own publish [unit]
- **WHEN** a message with `origin: 'messaging-tab'` is selected
- **THEN** the section header reads "Published from the Messaging tab"

#### Scenario: Not recorded [unit]
- **WHEN** a message without a stack is selected while the setting is off
- **THEN** the section shows only the button "Record where they come from"
