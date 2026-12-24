## RENAMED Requirements
- FROM: `### Requirement: On page column title and filter target`
- TO: `### Requirement: In use column title and filter target`

## MODIFIED Requirements

### Requirement: Resources tab content
The panel SHALL offer a Resources tab listing the registered resources in four groups, "Custom elements (n)", "Custom attributes (n)", "Value converters (n)" and "Binding behaviors (n)". Each row SHALL show the resource name; a template controller SHALL be marked `tc`; a resource local to one component SHALL show "local", titled "local to <component>"; the In use column SHALL show the count as a number, nothing for 0, the words staying in the row's accessible text.

#### Scenario: v2 fixture [e2e]
- **WHEN** the Resources tab opens on the v2 fixture
- **THEN** Custom elements lists `user-card` with its rendered count and Value converters is a group

#### Scenario: v1 fixture [e2e]
- **WHEN** the Resources tab opens on the v1 fixture
- **THEN** Custom elements lists the fixture's elements

#### Scenario: Number only [unit]
- **WHEN** `user-card` has 2 rendered and `role-chip` none
- **THEN** the In use cells read "2" and nothing, and the rows' accessible text contains "2 rendered" and "not rendered"

### Requirement: In use column title and filter target
The In use column header SHALL have the title "How often each one is used right now: rendered instances of elements and attributes, bindings for converters and behaviors.", and the filter field SHALL name the resource tree in `aria-controls`.

#### Scenario: Header and filter [unit]
- **WHEN** the Resources tab shows its list
- **THEN** the In use header has that title and the filter's `aria-controls` is the tree's id
