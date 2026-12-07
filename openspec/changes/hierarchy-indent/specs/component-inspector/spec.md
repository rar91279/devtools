## ADDED Requirements

### Requirement: Nested rows start under their group header
Every nesting level SHALL indent exactly one step (`--space-4`, 12 px). In every inspector section (each top-level section, each Internals group, and any section inside another), the first visible content of each child row SHALL start one indent step right of the left edge of its header's disclosure (12 px, ± 2 px), never flush with it.

#### Scenario: Controller rows under their header [e2e]
- **GIVEN** the inspector shows a component with Internals and Controller open
- **WHEN** the first Controller row and the Controller header's disclosure are measured
- **THEN** the row's content starts one indent step right of the disclosure's left edge (12 px, ± 2 px)

#### Scenario: Every section and Internals group [e2e]
- **GIVEN** Internals is open and each section and group with rows on the fixture is open
- **WHEN** each child's first visible content and its header disclosure are measured, at sidebar width and at a wide panel width
- **THEN** each child starts 12 px (± 2 px) right of its disclosure

#### Scenario: Aurelia 1 [e2e]
- **GIVEN** the Aurelia 1 fixture and Internals > Controller open
- **THEN** the first Controller row starts one indent step right of the Controller header's disclosure

### Requirement: One indent rule per nesting level
A nesting level SHALL indent its header and its body from one rule, the same on the Elements sidebar and the Aurelia panel, at narrow and wide widths, on Aurelia 2 and Aurelia 1.

#### Scenario: Both surfaces [e2e]
- **GIVEN** Internals > Controller is open in the Elements sidebar and in the Aurelia panel for the same component
- **THEN** the offset between the Controller header disclosure and its first row is the same on both (± 1 px)

### Requirement: One indent step per property depth
Nested property rows SHALL step exactly 12 px right per depth level relative to their parent row, in every section, on both surfaces.

#### Scenario: Expanded object [e2e]
- **WHEN** the user expands an object property and one of its object children
- **THEN** the child row starts 12 px (± 1 px) right of its parent row and the grandchild 12 px (± 1 px) right of the child
