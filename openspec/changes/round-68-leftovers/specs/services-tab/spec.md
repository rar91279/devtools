## MODIFIED Requirements

### Requirement: Counts with units
Container tree rows SHALL show their count as "<n> services", except a container whose own registrations are all framework ones, which SHALL read "framework only" while the Framework chip is off and the filter is empty. The status bar SHALL show "<n> services" for the selected container and, while the Framework chip hides some, "<m> hidden"; the list SHALL have no header row.

#### Scenario: Filtered root [unit]
- **WHEN** the root container has 185 registrations, 11 of them app ones, and Framework is off
- **THEN** the status bar items are "11 services" and "174 hidden", and no `.services-header` exists

#### Scenario: Framework only [unit]
- **WHEN** a component container holds only a framework event aggregator, Framework is off and the filter is empty
- **THEN** its tree row reads "framework only", and with Framework on it reads "1 service"

### Requirement: Used by
The registration detail SHALL show a "Used by" section after "Registered in", read once when the registration is selected, listing the consumers the hook answers, each a link "Select <name> in Components" followed by "declared" or "field <name>". With none it SHALL say "No component uses it." A read error SHALL show as an error notice with Retry, aligned under the section header like every section body. Aurelia 1 and Aurelia 2.

#### Scenario: Used by in Chrome [e2e]
- **WHEN** `IEventAggregator` in the v2 root container is selected, and the same on the v1 fixture
- **THEN** "Used by" lists `counter` with "field ea", and the link selects `counter` in Components

#### Scenario: No consumers [unit]
- **WHEN** the consumers answer is empty
- **THEN** the section says "No component uses it."

#### Scenario: Read once [unit]
- **WHEN** a registration is selected and the Services list refreshes twice
- **THEN** the consumers are read once

#### Scenario: Error notice under the header [e2e]
- **WHEN** the Used by read fails and the section shows its error notice
- **THEN** the services section-indent check finds the notice's left edge at the section body's inset, not 16 px further
