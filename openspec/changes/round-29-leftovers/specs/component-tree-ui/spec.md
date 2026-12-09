## ADDED Requirements

### Requirement: Cached switch and promise branches
With "Show hidden (cached) components" on, a component in an inactive `switch` case or `promise` branch view that Aurelia keeps SHALL show as a muted cached row, as an inactive `if` view does.

#### Scenario: Inactive switch case [e2e]
- **WHEN** the setting is on and the Aurelia 2 fixture's `switch` moves to another case
- **THEN** a component of the case it left shows as a cached row, if Aurelia kept that view
