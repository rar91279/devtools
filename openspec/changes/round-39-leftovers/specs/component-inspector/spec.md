## ADDED Requirements

### Requirement: No made-up bindings row on Aurelia 2
The Properties section of an Aurelia 2 component SHALL NOT show a synthetic `bindings` row built from the controller's bindings. Aurelia 1 components SHALL keep their `bindings` row. Aurelia 2 property rows SHALL keep their template expression hints.

#### Scenario: Aurelia 2 component [unit]
- **WHEN** the info of an Aurelia 2 component whose controller has `bindings` is read
- **THEN** its properties hold no row named `bindings`, and a property shown as `${firstName}` in its view still has the expression hint `firstName`

#### Scenario: Aurelia 1 component [unit]
- **WHEN** the info of an Aurelia 1 component whose view has bindings is read
- **THEN** its properties start with the `bindings` row as before

#### Scenario: Docs screenshots [e2e]
- **WHEN** the docs screenshots are taken
- **THEN** `components.png`, `components-dark.png`, `cached-*.png`, `more-actions.png`, `elements-pane.png` and `sources-pane.png` are unchanged against round 38, and `force-branch.png` differs only in that the promise has no `bindings` row
