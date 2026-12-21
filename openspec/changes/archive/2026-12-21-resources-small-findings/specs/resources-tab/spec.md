## MODIFIED Requirements

### Requirement: Resources tab content
The panel SHALL offer a Resources tab listing the registered resources in four groups, "Custom elements (n)", "Custom attributes (n)", "Value converters (n)" and "Binding behaviors (n)". Each row SHALL show the name; a template controller SHALL be marked `tc`; a resource local to one component SHALL show "local", titled "local to <component>"; the On page column SHALL show the count as a number, nothing for 0, the words staying in the row's accessible text.

#### Scenario: v2 fixture [e2e]
- **WHEN** the Resources tab opens on the v2 fixture
- **THEN** Custom elements lists `user-card` with its rendered count and Value converters is a group

#### Scenario: v1 fixture [e2e]
- **WHEN** the Resources tab opens on the v1 fixture
- **THEN** Custom elements lists the fixture's elements

#### Scenario: Number only [unit]
- **WHEN** `user-card` has 2 rendered and `role-chip` none
- **THEN** the On page cells read "2" and nothing, and the rows' accessible text contains "2 rendered" and "not rendered"

### Requirement: Resource detail header summary
The resource detail header SHALL show, after the resource name, one muted summary: the kind in words ("custom element", "custom attribute", "value converter", "binding behavior") and the count when it is known, "2 rendered" or "not rendered" for custom elements and attributes, "used 1 time", "used 3 times" or "not used" for converters and behaviors, joined with " · ".

#### Scenario: Rendered element [unit]
- **WHEN** `user-card` is selected and two are rendered
- **THEN** the header reads "user-card" and "custom element · 2 rendered"

#### Scenario: Converter [unit]
- **WHEN** a value converter used by one binding is selected
- **THEN** the summary reads "value converter · used 1 time"

## ADDED Requirements

### Requirement: On page column title and filter target
The On page column header SHALL have the title "Rendered now (elements and attributes) or bindings that use it now (converters and behaviors)", and the filter field SHALL name the resource tree in `aria-controls`.

#### Scenario: Header and filter [unit]
- **WHEN** the Resources tab shows its list
- **THEN** the On page header has that title and the filter's `aria-controls` is the tree's id
