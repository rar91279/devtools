## MODIFIED Requirements

### Requirement: Empty sections close with none
A collapsible detail section with nothing to show SHALL render only its closed header with "none" (or "off" for a switched-off recorder) in the count slot and no body, as the inspector's Dependency injection section does; a reason, when one is needed, SHALL be in the header's title. A section with items SHALL show their count in the slot. The inspector's Updates section keeps its body, which offers Turn on or says how updates arrive. Services > Used by is one line instead.

#### Scenario: Service nobody injects [unit]
- **WHEN** a registration no component injects is selected in Services
- **THEN** one line replaces the section, as "Used by" says

#### Scenario: Idle page [unit]
- **WHEN** the Overview has no error and nothing records
- **THEN** no "This page" section and no "No router, no store" text is rendered

#### Scenario: Payload with only its type [unit]
- **WHEN** a Store action whose payload is `{ type: 'increment' }` and whose row label is "increment" is selected
- **THEN** no Action payload section is shown
