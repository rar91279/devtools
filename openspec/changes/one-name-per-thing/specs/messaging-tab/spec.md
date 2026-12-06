## ADDED Requirements

### Requirement: Subscribers in every label
Messaging SHALL call receivers "subscribers" in every visible label, empty text and accessible name: "No subscribers.", "Received by", "No subscribers received it.", "Loading subscribers…", "<n> subscribers". The words "listener" and "Delivered to" SHALL not appear.

#### Scenario: Message detail [unit]
- **WHEN** a message delivered to two subscribers is selected
- **THEN** the detail has a section "Received by" with two rows

#### Scenario: Nobody subscribed [unit]
- **WHEN** a message with no subscribers is selected
- **THEN** the detail says "No subscribers received it."
