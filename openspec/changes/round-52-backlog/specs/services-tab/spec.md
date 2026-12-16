## ADDED Requirements

### Requirement: Container tree fits its rows
Until the user moves the divider, the Services container tree SHALL be as tall as its rows and header, at most 35 % of the column; a moved divider SHALL keep its stored size. Aurelia 1 and Aurelia 2.

#### Scenario: Few containers [e2e]
- **WHEN** Services opens on the v1 fixture with no stored divider position
- **THEN** the container tree is no taller than its rows plus its header

#### Scenario: Stored position [unit]
- **WHEN** a divider ratio is stored for `services-start`
- **THEN** the container tree uses that ratio
