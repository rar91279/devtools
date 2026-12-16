## ADDED Requirements

### Requirement: Resource target from Resources
When Show in Services comes from the Resources tab, Services SHALL select the resource's registration in its container and list it even though no category shows resources, with the line "<name> is a resource; shown because you came from Resources." under the header, where <name> is the resource name without the `au:resource:<kind>:` prefix (for example `local-tag`). The row SHALL stay listed until another container is selected or the tab is left.

#### Scenario: Pinned resource [unit]
- **WHEN** `showRegistration` finds the target row with origin `resource` while only App is on
- **THEN** that row is listed and selected, the note line names it, and after another container is selected and the first one again it is no longer listed

### Requirement: Hidden count without resources
The list header's "N hidden by the filters" SHALL count only rows that a category or the text filter hides; resource rows SHALL NOT be counted.

#### Scenario: Resource rows not hidden [unit]
- **WHEN** a container has 2 app, 3 framework and 4 resource rows and only App is on
- **THEN** the header reads "2 services shown, 3 hidden by the filters"

### Requirement: Empty filter message under the header
When no row of the selected container passes the filters, the empty message and its Clear filter or Show framework services button SHALL sit directly under the list header, where the first row would be.

#### Scenario: Message position [unit]
- **WHEN** the text filter matches no row
- **THEN** the element after the list header is the message `No services match "<text>".` with Clear filter

## MODIFIED Requirements

### Requirement: Container tree
The tree SHALL show the containers from the hook nested by `parentId`, label component containers with the component name, show per row the count of own registrations that match the active categories and the text filter, expand to depth 2, and select the root by default.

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
- **THEN** every container row reads 0 services and the empty message sits under the list header
