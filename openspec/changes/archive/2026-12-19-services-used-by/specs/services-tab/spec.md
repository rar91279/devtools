## ADDED Requirements

### Requirement: Used by
The registration detail SHALL show a "Used by" section after "Registered in", read once when the registration is selected, listing the consumers the hook answers, each a link "Select <name> in Components" followed by "declared" or "field <name>". With none it SHALL say "No component uses it." Aurelia 1 and Aurelia 2.

#### Scenario: Used by in Chrome [e2e]
- **WHEN** `IEventAggregator` in the v2 root container is selected, and the same on the v1 fixture
- **THEN** "Used by" lists `counter` with "field ea", and the link selects `counter` in Components

#### Scenario: No consumers [unit]
- **WHEN** the consumers answer is empty
- **THEN** the section says "No component uses it."

#### Scenario: Read once [unit]
- **WHEN** a registration is selected and the Services list refreshes twice
- **THEN** the consumers are read once
