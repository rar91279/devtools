## MODIFIED Requirements

### Requirement: Single choices and detail headers
Pressed chips (`aria-pressed`) SHALL be used only for choices that can be combined; a single choice SHALL be a segmented group like Waterfall/Ranked, and an on/off option in a toolbar SHALL be one toggle button. A detail SHALL start with its title, then a muted "time · type" line, then one action row, with no generic heading such as "Selected row".

#### Scenario: Profiler detail [unit]
- **WHEN** a Profiler row is selected
- **THEN** the detail's first heading is the row's name, no element reads "Selected row", and the region's accessible name is "Selected row"

#### Scenario: By component or by instance [unit]
- **WHEN** Ranked is shown
- **THEN** "By component" and "By instance" are a segmented group in the toolbar, one of them pressed, and no checkbox for it exists
