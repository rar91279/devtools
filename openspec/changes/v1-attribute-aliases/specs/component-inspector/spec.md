## ADDED Requirements

### Requirement: Aurelia 1 definition aliases
On Aurelia 1, Internals › Definition SHALL list a custom attribute's aliases and SHALL show "–" for a custom element's; Dependencies SHALL count a `<require>`d aliased resource once.

#### Scenario: Attribute and element [unit]
- **WHEN** `definitionInfo` reads a v1 attribute controller whose behaviour has `aliases` `['hl']` and a v1 element controller
- **THEN** the attribute gives `['hl']` and the element `null`

#### Scenario: Aliased require counted once [unit]
- **WHEN** a v1 element's own view resources hold an attribute under `highlight` and `hl`
- **THEN** its Dependencies list `highlight` once
