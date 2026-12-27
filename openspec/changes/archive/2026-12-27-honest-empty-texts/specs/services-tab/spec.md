## MODIFIED Requirements

### Requirement: Used by
The registration detail SHALL show a "Used by components" section after "Registered in", read once when the registration is selected, listing the consumers as "Used by groups" says. Its count slot SHALL show the consumer count (instances). Without a consumer one muted line SHALL replace the section: "No component injects it. Services are not checked." A read error SHALL show as an error notice with Retry, aligned under the section header like every section body. Aurelia 1 and Aurelia 2.

#### Scenario: Used by in Chrome [e2e]
- **WHEN** `IEventAggregator` in the v2 root container is selected, and the same on the v1 fixture
- **THEN** "Used by" lists `counter` with "field ea", and the link selects `counter` in Components

#### Scenario: No consumers [unit]
- **WHEN** the consumers answer is empty
- **THEN** there is no Used by header and the line "No component injects it. Services are not checked." is shown

#### Scenario: Read once [unit]
- **WHEN** a registration is selected and the Services list refreshes twice
- **THEN** the consumers are read once

#### Scenario: Error notice under the header [e2e]
- **WHEN** the Used by read fails and the section shows its error notice
- **THEN** the services section-indent check finds the notice's left edge at the section body's inset, not 16 px further

#### Scenario: Title with consumers [unit]
- **WHEN** one component injects the selected registration
- **THEN** the header reads "Used by components" with the count 1 and the title "Services that inject it are not listed."
