## ADDED Requirements

### Requirement: Aurelia 1 signal listener owners
On Aurelia 1, each signal listener row SHALL carry its kind and, when its binding sits in a rendered view, the owning component's id and name: the component whose template holds the binding (a binding into a child's bindable belongs to the template around the child). The kind SHALL be `vc` for a binding whose expression uses a value converter, `interp` for a part of an attribute interpolation, else `text`. The owner index SHALL be built for the read only and not kept.

#### Scenario: Refresh signal on the Aurelia 1 fixture [unit]
- **GIVEN** `home-page` has `${tick() & signal:'refresh'}` and `title="t ${msg & signal:'refresh'}"`
- **WHEN** listeners of `refresh` are read
- **THEN** one row has kind `text` and one kind `interp`, both with `ownerName` `home-page` and its id

#### Scenario: Value converter signal on Aurelia 1 [unit]
- **WHEN** listeners of `locale` are read for `${msg | probeLocale & signal:'locale'}`
- **THEN** the row has kind `vc` and the owner `home-page`

#### Scenario: Binding outside a rendered view [unit]
- **WHEN** a v1 signal binding is not in any rendered view
- **THEN** its row has its label and kind, no owner fields, and the read does not fail

#### Scenario: Select the owner [e2e]
- **WHEN** Messaging › Subscribers › Signals › `refresh` is opened on the Aurelia 1 fixture and Alt+C is pressed on a row
- **THEN** each row shows `<home-page>` and Components selects `home-page`
