## ADDED Requirements

### Requirement: Console line
The inspector header SHALL show "In the Console: $auN" (title "Type $auN in the Console to use this component") for the inspected component's slot. In the panel tree, the selected row and a hovered or focused row SHALL show that row's own slot as "$auN". Rows without a slot and slots the page owns SHALL show nothing; with nothing selected there is no line.

#### Scenario: Selected row and header [unit]
- **WHEN** the user selects `counter` in the panel tree
- **THEN** its row shows "$au0" and the header shows "In the Console: $au0"

## REMOVED Requirements

### Requirement: Console reference hints
**Reason**: Replaced by "Console line" ("==" was read as code, not as a hint).
**Migration**: None.
