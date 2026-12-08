## MODIFIED Requirements

### Requirement: Inspector links to Services
In the panel, the inspector SHALL reach the Services tab through the `⋯` menu item "Show in Services" and the injected dependencies' name links only; it SHALL not list available services.

#### Scenario: No available services list [unit]
- **WHEN** the inspector shows DI data for `<app>` on the fixture
- **THEN** there is no "Available services" list and no footer "Show in Services" button
