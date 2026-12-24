## MODIFIED Requirements
### Requirement: Property filter
The inspector SHALL show a filter field above its sections on both surfaces (placeholder and `aria-label` "Filter properties", the shared search row of `ui-theme`, with the number of kept rows as its count). A non-empty filter SHALL keep only rows whose property name or shown one-line value contains the text, case-insensitively, in Bindables, Properties, Repeat context, Controller, Custom attributes and Computed. Computed rows match by name only.

#### Scenario: Filter by name
- **WHEN** a component has bindables `value` and `label` and property `count`, and the user types `val`
- **THEN** only the `value` row is shown, the Bindables header shows `1 of 2` and the Properties section is hidden

#### Scenario: Filter by value [unit]
- **WHEN** a component has properties `name` = `"Alice"` and `count` = `3`, and the user types `alic`
- **THEN** only the `name` row is shown and the match in its value is marked

#### Scenario: Panel on the fixture
- **WHEN** the user selects `counter` in the panel, presses Ctrl+F inside the inspector and types `val`
- **THEN** the field has focus, Bindables shows `1 of 2`, `label` is hidden and `value` keeps updating live
