## MODIFIED Requirements

### Requirement: Container tree
The tree SHALL show the containers from the hook nested by `parentId`, label component containers with the component name, show per row the count of own registrations that match the active categories and the text filter, expand to depth 2, and select the root by default. While the text filter is set, containers without a match SHALL be hidden, except the parents of matches and the selected container.

#### Scenario: Component container appears
- **WHEN** the fixture's `service-scope` element owns a registration
- **THEN** the tree contains an item named "service-scope, 1 services" under "Root container"

#### Scenario: Selection kept across refresh
- **WHEN** the user selects the `service-scope` container and the tab refreshes
- **THEN** the same tree item stays selected

#### Scenario: Selected container removed
- **WHEN** the selected container is no longer returned by the hook
- **THEN** its nearest listed ancestor is selected and the live region says "Container removed, showing <parent>"

#### Scenario: Counts follow the text filter [unit]
- **WHEN** the root is selected and the user types a text that matches 1 own row of `service-scope` and 2 of the root
- **THEN** the root row reads 2 services and the `service-scope` row reads 1 service

#### Scenario: Counts follow the text filter in Chrome [e2e]
- **WHEN** on the v2 and the v1 fixture the user types `zzz` in Filter services
- **THEN** only the selected container row is left, it reads 0 services, and the empty message sits under the list header

#### Scenario: Containers without a match [unit]
- **WHEN** the text matches rows of one nested container only
- **THEN** the tree lists that container, its parents and the selected container
