## MODIFIED Requirements

### Requirement: Used by
The registration detail SHALL show a "Used by" section after "Registered in", read once when the registration is selected, listing the consumers the hook answers, each a link "Select <name> in Components" followed by "declared" or "field <name>". Its count slot SHALL show the consumer count, or "none" as in "Empty sections close with none". A read error SHALL show as an error notice with Retry, aligned under the section header like every section body. Aurelia 1 and Aurelia 2.

#### Scenario: Used by in Chrome [e2e]
- **WHEN** `IEventAggregator` in the v2 root container is selected, and the same on the v1 fixture
- **THEN** "Used by" lists `counter` with "field ea", and the link selects `counter` in Components

#### Scenario: No consumers [unit]
- **WHEN** the consumers answer is empty
- **THEN** the Used by header shows "none", has no body and its title says "No component injects it. Service-to-service injection is not tracked."

#### Scenario: Read once [unit]
- **WHEN** a registration is selected and the Services list refreshes twice
- **THEN** the consumers are read once

#### Scenario: Error notice under the header [e2e]
- **WHEN** the Used by read fails and the section shows its error notice
- **THEN** the services section-indent check finds the notice's left edge at the section body's inset, not 16 px further
