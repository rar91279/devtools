## ADDED Requirements

### Requirement: Focus stays on the edited row
After a value edit is committed with the keyboard (Enter), the edited row SHALL have focus, also when a tree refresh or a value push replaces the property list in between. Aurelia 1 and Aurelia 2, in the panel and both panes.

#### Scenario: Keyboard edit on Aurelia 1 [e2e]
- **WHEN** the user focuses a number row of a component on the v1 fixture, presses Enter, types a new value and presses Enter
- **THEN** the value is written and the same row has focus

#### Scenario: List replaced during the commit [unit]
- **WHEN** an edit is committed with Enter while the parent passes a new properties array with the same names
- **THEN** the row with the edited name has focus

### Requirement: Aurelia 1 framework bindings are not properties
On Aurelia 1, a view-model field whose value is the controller's own view bindings SHALL NOT be listed among Properties; a field of the same name with any other value SHALL be listed.

#### Scenario: Framework field [unit]
- **WHEN** an Aurelia 1 view-model has `bindings` set to its controller's `view.bindings`
- **THEN** Properties has no `bindings` row

#### Scenario: App field with the same name [unit]
- **WHEN** an Aurelia 1 view-model has its own `bindings` array
- **THEN** Properties lists `bindings`
