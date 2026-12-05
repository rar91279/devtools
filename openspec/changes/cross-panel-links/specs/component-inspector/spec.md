## MODIFIED Requirements

### Requirement: Show an injected dependency in Services
In the Aurelia panel, each row of the Dependency injection section's "Injected" group (Aurelia 2) SHALL have a button "Show in Services" (`aria-label` "Show <key> in Services") that opens the Services tab at the component's container with that registration selected and focused. When the registration is only in an ancestor container, that container SHALL be selected instead; the registration's category chip SHALL be turned on and a text filter that hides it cleared; when none has it, the container stays selected and "<key> is not registered in this container or its parents." is announced. The Elements pane SHALL not show the button.

#### Scenario: Injected service selected [e2e]
- **WHEN** the user selects the fixture component that injects a service and activates "Show in Services" on its row
- **THEN** the Services tab is active and the selected registration row names that service

#### Scenario: Pane has no button [unit]
- **WHEN** the inspector renders in the Elements pane
- **THEN** no "Show in Services" button exists
