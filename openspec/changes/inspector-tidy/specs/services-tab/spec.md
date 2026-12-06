## ADDED Requirements

### Requirement: Inspector links to Services
In the panel, the inspector SHALL reach the Services tab through the `⋯` menu item "Show in Services" and the per-dependency "Show in Services" buttons only; it SHALL not list available services.

#### Scenario: No available services list [unit]
- **WHEN** the inspector shows DI data for `<app>` on the fixture
- **THEN** there is no "Available services" list and no footer "Show in Services" button

## REMOVED Requirements

### Requirement: Inspector DI rows
**Reason**: Three routes to Services from one component (H8); the Services tab is the place for the list.
**Migration**: "More actions" > "Show in Services".
