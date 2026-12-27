## MODIFIED Requirements

### Requirement: Open the service class
The Services detail header SHALL show, after the service name, two icon buttons: `aria-label` "Open <name> in Sources" with title "Open the <name> class in Sources", and `aria-label` "Open <name> in editor" with title "Open the <name> class in <program>". Open in Sources SHALL reveal the registration's class or factory function in Sources (`inspect()`, so the workspace or original file opens); Open in editor SHALL open the same function's file and line, with no name fallback.

#### Scenario: Service class in Sources [e2e]
- **WHEN** the user selects the fixture's `ScopedCounter` registration and activates "Open ScopedCounter in Sources"
- **THEN** Sources shows a file ending in `src/services.ts`

### Requirement: Used by
The registration detail SHALL show a "Used by components" section after "Registered in", read once when the registration is selected, listing the consumers the hook answers in groups as "Used by groups" says. Its count slot SHALL show the consumer count (instances), or "none" as in "Empty sections close with none". A read error SHALL show as an error notice with Retry, aligned under the section header like every section body. Aurelia 1 and Aurelia 2.

#### Scenario: Used by in Chrome [e2e]
- **WHEN** `IEventAggregator` in the v2 root container is selected, and the same on the v1 fixture
- **THEN** "Used by" lists `counter` with "field ea", and the link selects `counter` in Components

#### Scenario: No consumers [unit]
- **WHEN** the consumers answer is empty
- **THEN** the Used by header shows "none", has no body and its title says "No component injects it. Services that inject it are not listed."

#### Scenario: Read once [unit]
- **WHEN** a registration is selected and the Services list refreshes twice
- **THEN** the consumers are read once

#### Scenario: Error notice under the header [e2e]
- **WHEN** the Used by read fails and the section shows its error notice
- **THEN** the services section-indent check finds the notice's left edge at the section body's inset, not 16 px further

#### Scenario: Title with consumers [unit]
- **WHEN** one component injects the selected registration
- **THEN** the header reads "Used by components" with the count 1 and the title "Services that inject it are not listed."
