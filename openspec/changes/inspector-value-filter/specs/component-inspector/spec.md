## MODIFIED Requirements

### Requirement: Property filter
The inspector SHALL show a filter field above its sections on both surfaces (placeholder and `aria-label` "Filter properties", the shared `search-input filter-input` look). A non-empty filter SHALL keep only rows whose property name or shown one-line value contains the text, case-insensitively, in Bindables, Properties, Repeat context, Controller, Custom attributes and Computed.

#### Scenario: Filter by name
- **WHEN** a component has bindables `value` and `label` and property `count`, and the user types `val`
- **THEN** only the `value` row is shown, the Bindables header shows `1 of 2` and the Properties section is hidden

#### Scenario: Filter by value [unit]
- **WHEN** a component has properties `name` = `"Alice"` and `count` = `3`, and the user types `alic`
- **THEN** only the `name` row is shown and the match in its value is marked


#### Scenario: Panel on the fixture
- **WHEN** the user selects `counter` in the panel, presses Ctrl+F inside the inspector and types `val`
- **THEN** the field has focus, Bindables shows `1 of 2`, `label` is hidden and `value` keeps updating live

## ADDED Requirements

### Requirement: Property filter on loaded children
Loaded children of an expanded row SHALL match the filter the same way and keep their parent row, which then shows only its matching children. Values that were never loaded SHALL NOT be fetched for the filter.

#### Scenario: Loaded child keeps its parent [unit]
- **WHEN** the expanded `user` row has a loaded child `email` = `"a@b.c"` and the user types `a@b`
- **THEN** the `user` row is shown with only its `email` child

#### Scenario: Nothing fetched [unit]
- **WHEN** the user types into the filter
- **THEN** the debug host is not called
