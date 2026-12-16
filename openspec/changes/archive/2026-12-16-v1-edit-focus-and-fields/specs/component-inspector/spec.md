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
On Aurelia 1, the controller's own view bindings SHALL NOT be listed among Properties (the measurement found that the `bindings: Array(n)` row was not a view-model field but a row the hook built from `controller.view.bindings`; they stay under Internals › Controller and Internals › Template). A view-model's own field named `bindings` SHALL be listed.

#### Scenario: Aurelia 1 fixture [e2e]
- **WHEN** `counter` is selected in the panel on the v1 fixture
- **THEN** Properties has no `bindings` row

#### Scenario: Framework field [unit]
- **WHEN** the info of an Aurelia 1 component whose view has bindings is read
- **THEN** Properties has no `bindings` row built from the controller's `view.bindings`, and a property shown as `${firstName}` in its view still has that expression hint

#### Scenario: App field with the same name [unit]
- **WHEN** an Aurelia 1 view-model has its own `bindings` array
- **THEN** Properties lists `bindings` once, with the view-model's own value

## MODIFIED Requirements

### Requirement: No made-up bindings row on Aurelia 2
The Properties section of an Aurelia 2 component SHALL NOT show a synthetic `bindings` row built from the controller's bindings. Aurelia 2 property rows SHALL keep their template expression hints. Aurelia 1 follows "Aurelia 1 framework bindings are not properties".

#### Scenario: Aurelia 2 component [unit]
- **WHEN** the info of an Aurelia 2 component whose controller has `bindings` is read
- **THEN** its properties hold no row named `bindings`, and a property shown as `${firstName}` in its view still has the expression hint `firstName`

#### Scenario: Aurelia 1 component [unit]
- **WHEN** the info of an Aurelia 1 component whose view has bindings is read
- **THEN** its properties hold no `bindings` row built from those bindings (changed in round 52, was: start with the `bindings` row)

#### Scenario: Docs screenshots [e2e]
- **WHEN** the docs screenshots are taken
- **THEN** `components.png`, `components-dark.png`, `cached-*.png`, `more-actions.png`, `elements-pane.png` and `sources-pane.png` are unchanged against round 38, `force-branch.png` differs only in that the promise has no `bindings` row, and `aurelia1-components.png` differs only in that `counter` has no `bindings` row
