## MODIFIED Requirements

### Requirement: Show an injected dependency in Services
In the Aurelia panel, the name of each dependency in the Dependency injection section's "Injected" group (Aurelia 1 and Aurelia 2) SHALL be a link (title and `aria-label` "Show <name> in Services") that opens the Services tab at the component's container with that registration selected and focused; the row SHALL have no separate "Show in Services" button. The Elements pane SHALL show the name as plain text.

#### Scenario: Injected service selected [e2e]
- **WHEN** the user selects the fixture component that injects a service and activates the dependency's name on its row
- **THEN** the Services tab is active and the selected registration row names that service

#### Scenario: Name link calls Show in Services [unit]
- **WHEN** the inspector renders an injected dependency with `registrationName` `ScopedCounter` and name `NewInstance.of(ScopedCounter)` in the panel and the user clicks the name
- **THEN** `showRegistration` receives `ScopedCounter`, the row has one tab stop and no `dep-show` button exists

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane
- **THEN** the dependency name is plain text and no "Show <name> in Services" control exists
