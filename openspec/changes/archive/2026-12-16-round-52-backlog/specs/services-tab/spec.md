## ADDED Requirements

### Requirement: Container tree fits its rows
While the left column stacks the container tree above the services list and until the user moves that divider, the Services container tree SHALL be as tall as its rows, at most the default share of the column (40 %); a moved divider SHALL keep its stored size. Aurelia 1 and Aurelia 2.

#### Scenario: Few containers [e2e]
- **WHEN** Services opens on the v1 fixture with no stored divider position
- **THEN** the container tree is as tall as its rows, up to 40 % of the column

#### Scenario: Stored position [unit]
- **WHEN** a divider ratio is stored for `services-start`
- **THEN** the container tree uses that ratio
